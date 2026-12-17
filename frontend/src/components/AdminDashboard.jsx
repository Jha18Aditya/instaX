import { useEffect, useMemo, useState } from 'react'
import API_URL from '../api'
import Post from './Post'
import Topbar from './Topbar'

async function fetchAdminData(path, fallbackMessage, options = {}) {
  const response = await fetch(API_URL + path, {
    credentials: 'include',
    ...options,
  })
  const data = await response.json()

  if (!response.ok) {
    throw new Error(data.message || fallbackMessage)
  }

  return data
}

function AdminDashboard({ user, logout, onNavigate }) {
  const [overview, setOverview] = useState(null)
  const [posts, setPosts] = useState([])
  const [activeTab, setActiveTab] = useState('overview')
  const [search, setSearch] = useState('')
  const [loading, setLoading] = useState(true)
  const [busyUserId, setBusyUserId] = useState('')
  const [error, setError] = useState('')

  async function refreshOverview() {
    const data = await fetchAdminData('/admin/overview', 'Unable to refresh platform data.')
    setOverview(data)
  }

  useEffect(() => {
    async function loadDashboard() {
      try {
        const [overviewData, postsData] = await Promise.all([
          fetchAdminData('/admin/overview', 'Unable to load the admin dashboard.'),
          fetchAdminData('/admin/posts', 'Unable to load posts.'),
        ])

        setOverview(overviewData)
        setPosts(postsData.posts)
      } catch (requestError) {
        setError(requestError.message)
      } finally {
        setLoading(false)
      }
    }

    loadDashboard()
  }, [])

  const filteredUsers = useMemo(() => {
    if (!overview) return []
    const query = search.trim().toLowerCase()
    if (!query) return overview.users
    return overview.users.filter((listedUser) => (
      listedUser.name.toLowerCase().includes(query)
      || listedUser.email.toLowerCase().includes(query)
      || listedUser.role.toLowerCase().includes(query)
      || listedUser.accountStatus.toLowerCase().includes(query)
    ))
  }, [overview, search])

  async function updateUserStatus(listedUser) {
    setError('')
    setBusyUserId(String(listedUser._id))

    try {
      const accountStatus = listedUser.accountStatus === 'active' ? 'suspended' : 'active'
      await fetchAdminData(
        '/admin/users/' + listedUser._id + '/status',
        'Unable to update the user.',
        {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ accountStatus }),
        }
      )
      await refreshOverview()
    } catch (requestError) {
      setError(requestError.message)
    } finally {
      setBusyUserId('')
    }
  }

  async function deleteUser(listedUser) {
    if (!window.confirm(`Delete ${listedUser.name} and all of their posts and comments? This cannot be undone.`)) {
      return
    }

    setError('')
    setBusyUserId(String(listedUser._id))

    try {
      await fetchAdminData(
        '/admin/users/' + listedUser._id,
        'Unable to delete the user.',
        { method: 'DELETE' }
      )
      setPosts((currentPosts) => currentPosts.filter((post) => (
        String(post.author._id) !== String(listedUser._id)
      )))
      await refreshOverview()
    } catch (requestError) {
      setError(requestError.message)
    } finally {
      setBusyUserId('')
    }
  }

  async function deletePost(postId) {
    setError('')

    try {
      await fetchAdminData('/posts/' + postId, 'Unable to delete the post.', { method: 'DELETE' })
      setPosts((currentPosts) => currentPosts.filter((currentPost) => currentPost._id !== postId))
      await refreshOverview()
    } catch (requestError) {
      setError(requestError.message)
    }
  }

  async function editPost(postId, content, imageUrl) {
    setError('')

    try {
      const data = await fetchAdminData('/posts/' + postId, 'Unable to edit the post.', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ content, imageUrl }),
      })

      setPosts((currentPosts) => currentPosts.map((post) => (
        post._id === postId ? data.post : post
      )))
      return true
    } catch (requestError) {
      setError(requestError.message)
      return false
    }
  }

  const tabs = [
    { id: 'overview', label: 'Overview' },
    { id: 'users', label: 'Users' },
    { id: 'posts', label: 'Posts' },
  ]

  return (
    <main className="home-page">
      <Topbar user={user} logout={logout} currentPage="dashboard" onNavigate={onNavigate} />

      <section className="admin-dashboard">
        <div className="admin-heading">
          <div>
            <p className="eyebrow">ADMINISTRATION</p>
            <h1>Platform dashboard</h1>
            <p>Manage your community, accounts, and shared posts.</p>
          </div>
          <span className="admin-welcome">Signed in as {user.name}</span>
        </div>

        <nav className="admin-tabs" aria-label="Admin dashboard sections">
          {tabs.map((tab) => (
            <button
              key={tab.id}
              type="button"
              className={activeTab === tab.id ? 'admin-tab active' : 'admin-tab'}
              aria-current={activeTab === tab.id ? 'page' : undefined}
              onClick={() => setActiveTab(tab.id)}
            >
              {tab.label}
            </button>
          ))}
        </nav>

        {error && <p className="error admin-error" role="alert">{error}</p>}
        {loading && <p className="admin-loading">Loading platform data...</p>}

        {!loading && overview && activeTab === 'overview' && (
          <>
            <div className="admin-stat-grid">
              <article className="admin-stat-card">
                <span>All users</span>
                <strong>{overview.stats.totalUsers}</strong>
                <small>{overview.stats.activeUsers} active · {overview.stats.suspendedUsers} suspended</small>
              </article>
              <article className="admin-stat-card">
                <span>All posts</span>
                <strong>{overview.stats.totalPosts}</strong>
                <small>Across every account</small>
              </article>
              <article className="admin-stat-card">
                <span>Likes</span>
                <strong>{overview.stats.totalLikes}</strong>
                <small>On all posts</small>
              </article>
              <article className="admin-stat-card">
                <span>Comments</span>
                <strong>{overview.stats.totalComments}</strong>
                <small>Community conversations</small>
              </article>
            </div>

            <div className="admin-overview-grid">
              <section className="admin-panel">
                <div className="admin-panel-heading">
                  <div>
                    <h2>Recent users</h2>
                    <p>Account activity across the platform</p>
                  </div>
                  <button type="button" className="admin-text-button" onClick={() => setActiveTab('users')}>
                    Manage users
                  </button>
                </div>
                <div className="admin-recent-users">
                  {overview.users.slice(0, 5).map((listedUser) => (
                    <div className="admin-recent-user" key={listedUser._id}>
                      <span className="avatar">{listedUser.name.charAt(0).toUpperCase()}</span>
                      <div>
                        <strong>{listedUser.name}</strong>
                        <span>{listedUser.email}</span>
                      </div>
                      <span className={`status-pill ${listedUser.accountStatus}`}>
                        {listedUser.accountStatus}
                      </span>
                    </div>
                  ))}
                  {overview.users.length === 0 && <p className="admin-empty">No accounts found.</p>}
                </div>
              </section>

              <section className="admin-panel admin-quick-panel">
                <h2>Content at a glance</h2>
                <p>Review and moderate every post shared by your community.</p>
                <button type="button" className="submit-button" onClick={() => setActiveTab('posts')}>
                  Manage all posts
                </button>
                <div className="admin-content-total">
                  <strong>{overview.stats.totalPosts}</strong>
                  <span>{overview.stats.totalPosts === 1 ? 'post published' : 'posts published'}</span>
                </div>
              </section>
            </div>
          </>
        )}

        {!loading && overview && activeTab === 'users' && (
          <section className="admin-panel admin-users-panel">
            <div className="admin-panel-heading">
              <div>
                <h2>User management</h2>
                <p>{overview.stats.totalUsers} accounts · post counts include all published posts</p>
              </div>
              <input
                className="admin-search"
                type="search"
                aria-label="Search users"
                placeholder="Search name, email, status..."
                value={search}
                onChange={(event) => setSearch(event.target.value)}
              />
            </div>

            <div className="admin-table-scroll">
              <table className="admin-user-table">
                <thead>
                  <tr>
                    <th>User</th>
                    <th>Role</th>
                    <th>Status</th>
                    <th>Posts</th>
                    <th>Joined</th>
                    <th>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredUsers.map((listedUser) => {
                    const isAdmin = listedUser.role === 'admin'
                    const isBusy = busyUserId === String(listedUser._id)
                    return (
                      <tr key={listedUser._id}>
                        <td>
                          <strong>{listedUser.name}</strong>
                          <span className="admin-user-email">{listedUser.email}</span>
                        </td>
                        <td>{listedUser.role}</td>
                        <td>
                          <span className={`status-pill ${listedUser.accountStatus}`}>
                            {listedUser.accountStatus}
                          </span>
                        </td>
                        <td>{listedUser.postCount}</td>
                        <td>{new Date(listedUser.createdAt).toLocaleDateString()}</td>
                        <td>
                          {isAdmin ? (
                            <span className="protected-account">Protected</span>
                          ) : (
                            <div className="admin-user-actions">
                              <button
                                type="button"
                                className="admin-action-button"
                                disabled={isBusy}
                                onClick={() => updateUserStatus(listedUser)}
                              >
                                {isBusy ? 'Saving...' : listedUser.accountStatus === 'active' ? 'Suspend' : 'Reactivate'}
                              </button>
                              <button
                                type="button"
                                className="admin-action-button danger"
                                disabled={isBusy}
                                onClick={() => deleteUser(listedUser)}
                              >
                                Delete
                              </button>
                            </div>
                          )}
                        </td>
                      </tr>
                    )
                  })}
                  {filteredUsers.length === 0 && (
                    <tr><td className="admin-no-results" colSpan="6">No users match your search.</td></tr>
                  )}
                </tbody>
              </table>
            </div>
          </section>
        )}

        {!loading && overview && activeTab === 'posts' && (
          <section className="admin-posts-section">
            <div className="admin-panel-heading">
              <div>
                <h2>All community posts</h2>
                <p>Review, edit, or remove posts from any account.</p>
              </div>
              <span className="feed-count">{posts.length} {posts.length === 1 ? 'post' : 'posts'}</span>
            </div>
            {posts.length === 0 ? (
              <p className="empty-feed">There are no posts to manage yet.</p>
            ) : (
              <div className="post-list">
                {posts.map((post) => (
                  <Post key={post._id} post={post} user={user} onDelete={deletePost} onEdit={editPost} />
                ))}
              </div>
            )}
          </section>
        )}
      </section>
    </main>
  )
}

export default AdminDashboard

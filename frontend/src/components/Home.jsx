
import { useEffect, useState } from 'react'
import API_URL from '../api'
import Post from './Post'
import Topbar from './Topbar'

function Home({ user, logout, onNavigate }) {
  const [posts, setPosts] = useState([])
  const [loadingPosts, setLoadingPosts] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    async function loadPosts() {
      try {
        const response = await fetch(API_URL + '/posts', { credentials: 'include' })
        const data = await response.json()

        if (!response.ok) {
          throw new Error(data.message || 'Unable to load posts.')
        }

        setPosts(data.posts)
      } catch (requestError) {
        setError(requestError.message)
      } finally {
        setLoadingPosts(false)
      }
    }

    loadPosts()
  }, [])

  async function deletePost(postId) {
    setError('')

    try {
      const response = await fetch(API_URL + '/posts/' + postId, {
        method: 'DELETE',
        credentials: 'include',
      })

      if (!response.ok) {
        const data = await response.json()
        throw new Error(data.message || 'Unable to delete your post.')
      }

      setPosts((currentPosts) => currentPosts.filter((post) => post._id !== postId))
    } catch (requestError) {
      setError(requestError.message)
    }
  }

  async function editPost(postId, updatedContent, updatedImageUrl) {
    setError('')

    try {
      const response = await fetch(API_URL + '/posts/' + postId, {
        method: 'PUT',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ content: updatedContent, imageUrl: updatedImageUrl }),
      })
      const data = await response.json()

      if (!response.ok) {
        throw new Error(data.message || 'Unable to edit the post.')
      }

      setPosts((currentPosts) => currentPosts.map((post) => (
        post._id === postId ? data.post : post
      )))
      return true
    } catch (requestError) {
      setError(requestError.message)
      return false
    }
  }

  return (
    <main className="home-page">
      <Topbar user={user} logout={logout} currentPage="home" onNavigate={onNavigate} />

      <section className="feed" id="home">
        <div className="feed-heading">
          <div>
            <p className="eyebrow">COMMUNITY</p>
            <h1>Home</h1>
            <p>See what everyone is sharing.</p>
          </div>
          <span className="feed-count">{posts.length} {posts.length === 1 ? 'post' : 'posts'}</span>
        </div>

        {error && <p className="error" role="alert">{error}</p>}

        <div className="post-list">
          {loadingPosts && <p>Loading posts...</p>}
          {!loadingPosts && posts.length === 0 && (
            <p className="empty-feed">No posts yet. Create one from your dashboard!</p>
          )}
          {posts.map((post) => (
            <Post key={post._id} post={post} user={user} onDelete={deletePost} onEdit={editPost} />
          ))}
        </div>
      </section>
    </main>
  )
}

export default Home
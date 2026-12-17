import { useEffect, useState } from 'react'
import API_URL from '../api'
import Post from './Post'
import Topbar from './Topbar'

function Dashboard({ user, logout, onNavigate }) {
  const [posts, setPosts] = useState([])
  const [content, setContent] = useState('')
  const [imageUrl, setImageUrl] = useState('')
  const [loadingPosts, setLoadingPosts] = useState(true)
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    async function loadPosts() {
      try {
        const response = await fetch(API_URL + '/posts/mine', { credentials: 'include' })
        const data = await response.json()

        if (!response.ok) {
          throw new Error(data.message || 'Unable to load your posts.')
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

  async function createPost(event) {
    event.preventDefault()
    setError('')
    setSubmitting(true)

    try {
      const response = await fetch(API_URL + '/posts', {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ content, imageUrl }),
      })
      const data = await response.json()

      if (!response.ok) {
        throw new Error(data.message || 'Unable to create your post.')
      }

      setPosts((currentPosts) => [data.post, ...currentPosts])
      setContent('')
      setImageUrl('')
    } catch (requestError) {
      setError(requestError.message)
    } finally {
      setSubmitting(false)
    }
  }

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
      <Topbar user={user} logout={logout} currentPage="dashboard" onNavigate={onNavigate} />

      <section className="feed" id="home">
        <div className="feed-heading">
          <div>
            <p className="eyebrow">YOUR DASHBOARD</p>
            <h1>Good to see you, {user.name}.</h1>
            <p>Create a post or manage what you have shared.</p>
          </div>
          <span className="feed-count">{posts.length} {posts.length === 1 ? 'post' : 'posts'}</span>
        </div>

        <form className="create-post" onSubmit={createPost}>
          <h2>Create a post</h2>
          <label htmlFor="post-content">Caption</label>
          <textarea
            id="post-content"
            value={content}
            onChange={(event) => setContent(event.target.value)}
            maxLength={2000}
            required
            rows={3}
            placeholder="What would you like to share?"
          />
          <label htmlFor="post-image-url">Image URL</label>
          <input
            id="post-image-url"
            type="url"
            value={imageUrl}
            onChange={(event) => setImageUrl(event.target.value)}
            maxLength={2048}
            required
            placeholder="https://example.com/image.jpg"
          />
          <button className="submit-button" type="submit" disabled={submitting}>
            {submitting ? 'Posting...' : 'Share post'}
          </button>
        </form>

        {error && <p className="error" role="alert">{error}</p>}

        <div className="post-list">
          {loadingPosts && <p>Loading your posts...</p>}
          {!loadingPosts && posts.length === 0 && (
            <p className="empty-feed">You haven't shared a post yet. Create one above!</p>
          )}
          {posts.map((post) => (
            <Post key={post._id} post={post} user={user} onDelete={deletePost} onEdit={editPost} />
          ))}
        </div>
      </section>
    </main>
  )
}

export default Dashboard


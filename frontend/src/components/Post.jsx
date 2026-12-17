import { useEffect, useState } from 'react'
import { createPortal } from 'react-dom'
import API_URL from '../api'
import Comments from './Comments'

function Post({ post, user, onDelete, onEdit }) {
  const captionPreviewLength = 140
  const isOwner = String(post.author._id) === user.id
  const canManage = isOwner || user.role === 'admin'
  const [isEditing, setIsEditing] = useState(false)
  const [actionsOpen, setActionsOpen] = useState(false)
  const [captionExpanded, setCaptionExpanded] = useState(false)
  const [commentsOpen, setCommentsOpen] = useState(false)
  const [isPostOpen, setIsPostOpen] = useState(false)
  const [content, setContent] = useState(post.content)
  const [imageUrl, setImageUrl] = useState(post.imageUrl)
  const [saving, setSaving] = useState(false)
  const [liked, setLiked] = useState(
    post.likes.some((userId) => String(userId) === user.id)
  )
  const [likes, setLikes] = useState(post.likes.length)
  const [liking, setLiking] = useState(false)
  const [likeError, setLikeError] = useState('')

  useEffect(() => {
    if (!isPostOpen) {
      return undefined
    }

    function handleKeyDown(event) {
      if (event.key === 'Escape') {
        setIsPostOpen(false)
      }
    }

    const previousOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    window.addEventListener('keydown', handleKeyDown)
    return () => {
      document.body.style.overflow = previousOverflow
      window.removeEventListener('keydown', handleKeyDown)
    }
  }, [isPostOpen])

  async function savePost(event) {
    event.preventDefault()
    setSaving(true)

    const saved = await onEdit(post._id, content, imageUrl)
    if (saved) {
      setIsEditing(false)
    }

    setSaving(false)
  }

  async function toggleLike() {
    setLikeError('')
    setLiking(true)

    try {
      const response = await fetch(API_URL + '/posts/' + post._id + '/like', {
        method: 'POST',
        credentials: 'include',
      })
      const data = await response.json()

      if (!response.ok) {
        throw new Error(data.message || 'Unable to like the post.')
      }

      setLiked(data.liked)
      setLikes(data.likes)
    } catch (error) {
      setLikeError(error.message)
    } finally {
      setLiking(false)
    }
  }

  return (
    <article className="post-card">
      <header className="post-header">
        <span className="post-avatar">{post.author.name.charAt(0).toUpperCase()}</span>
        <div>
          <strong>{post.author.name}</strong>
          <span>{new Date(post.createdAt).toLocaleString()}</span>
        </div>
        <div className="post-actions">
          {canManage && (
            <>
              <button
                type="button"
                className="post-menu-trigger icon-button"
                aria-label="Post options"
                title="Post options"
                aria-haspopup="menu"
                aria-expanded={actionsOpen}
                onClick={() => setActionsOpen((open) => !open)}
              >
                <i className="fa-solid fa-ellipsis-vertical" aria-hidden="true"></i>
              </button>
              {actionsOpen && (
                <div className="post-actions-menu" role="menu">
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setContent(post.content)
                      setImageUrl(post.imageUrl)
                      setIsEditing(true)
                      setActionsOpen(false)
                    }}
                  >
                    <i className="fa-solid fa-pen-to-square" aria-hidden="true"></i>
                    Edit post
                  </button>
                  <button
                    type="button"
                    role="menuitem"
                    className="delete-menu-item"
                    onClick={() => {
                      setActionsOpen(false)
                      onDelete(post._id)
                    }}
                  >
                    <i className="fa-solid fa-trash" aria-hidden="true"></i>
                    Delete post
                  </button>
                </div>
              )}
            </>
          )}
        </div>
      </header>

      <button
        type="button"
        className="post-image-trigger"
        aria-label={`Open post by ${post.author.name}`}
        onClick={() => {
          setCommentsOpen(false)
          setIsPostOpen(true)
        }}
        disabled={isEditing}
      >
        <img className="post-image" src={isEditing ? imageUrl : post.imageUrl} alt={content} />
      </button>

      <div className="post-reactions">
        <button
          type="button"
          className={liked ? 'like-button liked' : 'like-button'}
          onClick={toggleLike}
          disabled={liking}
          aria-label={liked ? 'Unlike post' : 'Like post'}
          aria-pressed={liked}
          title={liked ? 'Unlike post' : 'Like post'}
        >
          <i className="fa-regular fa-thumbs-up" aria-hidden="true"></i>
          <span>{likes}</span>
        </button>
        {likeError && <p className="error" role="alert">{likeError}</p>}
      </div>

      {isEditing ? (
        <form className="edit-post-form" onSubmit={savePost}>
          <label htmlFor={`caption-${post._id}`}>Caption</label>
          <textarea
            id={`caption-${post._id}`}
            value={content}
            onChange={(event) => setContent(event.target.value)}
            maxLength={2000}
            required
            rows={3}
          />
          <label htmlFor={`image-${post._id}`}>Image URL</label>
          <input
            id={`image-${post._id}`}
            type="url"
            value={imageUrl}
            onChange={(event) => setImageUrl(event.target.value)}
            maxLength={2048}
            required
          />
          <div className="post-edit-buttons">
            <button className="submit-button" type="submit" disabled={saving}>
              {saving ? 'Saving...' : 'Save changes'}
            </button>
            <button type="button" className="edit-post-button" onClick={() => setIsEditing(false)}>
              Cancel
            </button>
          </div>
        </form>
      ) : (
        <div className="post-caption">
          <p className={!captionExpanded && post.content.length > captionPreviewLength ? 'caption-truncated' : ''}>
            {post.content}
          </p>
          {post.content.length > captionPreviewLength && (
            <button
              type="button"
              className="caption-toggle"
              aria-expanded={captionExpanded}
              onClick={() => setCaptionExpanded((expanded) => !expanded)}
            >
              {captionExpanded ? 'Show less' : 'Read more'}
            </button>
          )}
        </div>
      )}

      <button
        type="button"
        className="comments-toggle"
        aria-expanded={commentsOpen}
        aria-controls={`comments-${post._id}`}
        onClick={() => setCommentsOpen((open) => !open)}
      >
        {commentsOpen ? 'Hide comments' : 'View comments'}
      </button>
      <div id={`comments-${post._id}`} hidden={!commentsOpen}>
        {commentsOpen && <Comments postId={post._id} user={user} isPostOwner={isOwner} />}
      </div>

      {isPostOpen && createPortal(
        <div
          className="post-detail-backdrop"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) {
              setIsPostOpen(false)
            }
          }}
        >
          <section
            className="post-detail-dialog"
            role="dialog"
            aria-modal="true"
            aria-labelledby={`post-detail-title-${post._id}`}
          >
            <div className="post-detail-media">
              <img src={isEditing ? imageUrl : post.imageUrl} alt={content} />
            </div>
            <div className="post-detail-content">
              <header className="post-detail-header">
                <span className="post-avatar">{post.author.name.charAt(0).toUpperCase()}</span>
                <div>
                  <strong id={`post-detail-title-${post._id}`}>{post.author.name}</strong>
                  <span>{new Date(post.createdAt).toLocaleString()}</span>
                </div>
                <button
                  type="button"
                  className="icon-button post-detail-close"
                  aria-label="Close post"
                  autoFocus
                  onClick={() => setIsPostOpen(false)}
                >
                  <i className="fa-solid fa-xmark" aria-hidden="true"></i>
                </button>
              </header>
              <div className="post-detail-caption">
                <p><strong>{post.author.name}</strong> {content}</p>
              </div>
              <div className="post-reactions">
                <button
                  type="button"
                  className={liked ? 'like-button liked' : 'like-button'}
                  onClick={toggleLike}
                  disabled={liking}
                  aria-label={liked ? 'Unlike post' : 'Like post'}
                  aria-pressed={liked}
                  title={liked ? 'Unlike post' : 'Like post'}
                >
                  <i className="fa-regular fa-thumbs-up" aria-hidden="true"></i>
                  <span>{likes}</span>
                </button>
                {likeError && <p className="error" role="alert">{likeError}</p>}
              </div>
              <div className="post-detail-comments">
                <Comments postId={post._id} user={user} isPostOwner={isOwner} />
              </div>
            </div>
          </section>
        </div>,
        document.body
      )}
    </article>
  )
}

export default Post

import { useEffect, useState } from 'react'
import API_URL from '../api'

function Comments({ postId, user, isPostOwner }) {
  const commentsUrl = API_URL + '/posts/' + postId + '/comments'
  const [comments, setComments] = useState([])
  const [newComment, setNewComment] = useState('')
  const [editingId, setEditingId] = useState('')
  const [editingText, setEditingText] = useState('')
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(true)
  const [adding, setAdding] = useState(false)

  useEffect(() => {
    async function loadComments() {
      try {
        const response = await fetch(commentsUrl, { credentials: 'include' })
        const data = await response.json()

        if (!response.ok) {
          throw new Error(data.message || 'Unable to load comments.')
        }

        setComments(data.comments)
      } catch (requestError) {
        setError(requestError.message)
      } finally {
        setLoading(false)
      }
    }

    loadComments()
  }, [commentsUrl])

  async function addComment(event) {
    event.preventDefault()
    setError('')
    setAdding(true)

    try {
      const response = await fetch(commentsUrl, {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ content: newComment }),
      })
      const data = await response.json()

      if (!response.ok) {
        throw new Error(data.message || 'Unable to add your comment.')
      }

      setComments((currentComments) => [...currentComments, data.comment])
      setNewComment('')
    } catch (requestError) {
      setError(requestError.message)
    } finally {
      setAdding(false)
    }
  }

  async function editComment(event, commentId) {
    event.preventDefault()
    setError('')

    try {
      const response = await fetch(commentsUrl + '/' + commentId, {
        method: 'PUT',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ content: editingText }),
      })
      const data = await response.json()

      if (!response.ok) {
        throw new Error(data.message || 'Unable to edit your comment.')
      }

      setComments((currentComments) => currentComments.map((comment) => (
        comment._id === commentId ? data.comment : comment
      )))
      setEditingId('')
    } catch (requestError) {
      setError(requestError.message)
    }
  }

  async function deleteComment(commentId) {
    setError('')

    try {
      const response = await fetch(commentsUrl + '/' + commentId, {
        method: 'DELETE',
        credentials: 'include',
      })
      const data = await response.json()

      if (!response.ok) {
        throw new Error(data.message || 'Unable to delete the comment.')
      }

      setComments((currentComments) => currentComments.filter((comment) => comment._id !== commentId))
    } catch (requestError) {
      setError(requestError.message)
    }
  }

  return (
    <section className="post-comments">
      <h3>Comments</h3>
      {loading && <p>Loading comments...</p>}
      {!loading && comments.length === 0 && <p>No comments yet.</p>}

      {comments.map((comment) => {
        const isCommentOwner = String(comment.author._id) === user.id

        return (
          <div className="comment" key={comment._id}>
            {editingId === comment._id ? (
              <form className="comment-edit-form" onSubmit={(event) => editComment(event, comment._id)}>
                <input
                  value={editingText}
                  onChange={(event) => setEditingText(event.target.value)}
                  maxLength={500}
                  required
                  aria-label="Edit comment"
                />
                <button type="submit" className="edit-post-button">Save</button>
                <button type="button" className="edit-post-button" onClick={() => setEditingId('')}>
                  Cancel
                </button>
              </form>
            ) : (
              <>
                <p><strong>{comment.author.name}</strong> {comment.content}</p>
                <div className="comment-actions">
                  {isCommentOwner && (
                    <button
                      type="button"
                      className="edit-post-button icon-button"
                      aria-label="Edit comment"
                      title="Edit comment"
                      onClick={() => {
                        setEditingId(comment._id)
                        setEditingText(comment.content)
                      }}
                    >
                      <i className="fa-solid fa-pen-to-square" aria-hidden="true"></i>
                    </button>
                  )}
                  {(isCommentOwner || isPostOwner) && (
                    <button
                      type="button"
                      className="delete-post-button icon-button"
                      aria-label="Delete comment"
                      title="Delete comment"
                      onClick={() => deleteComment(comment._id)}
                    >
                      <i className="fa-solid fa-trash" aria-hidden="true"></i>
                    </button>
                  )}
                </div>
              </>
            )}
          </div>
        )
      })}

      <form className="add-comment-form" onSubmit={addComment}>
        <input
          value={newComment}
          onChange={(event) => setNewComment(event.target.value)}
          maxLength={500}
          required
          placeholder="Write a comment..."
          aria-label="Write a comment"
        />
        <button type="submit" className="edit-post-button" disabled={adding}>
          {adding ? 'Adding...' : 'Comment'}
        </button>
      </form>
      {error && <p className="error" role="alert">{error}</p>}
    </section>
  )
}

export default Comments

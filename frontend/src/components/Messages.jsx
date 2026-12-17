import { useEffect, useMemo, useRef, useState } from 'react'
import { io } from 'socket.io-client'
import API_URL from '../api'
import Topbar from './Topbar'

function Messages({ user, logout, onNavigate }) {
  const [users, setUsers] = useState([])
  const [conversations, setConversations] = useState([])
  const [onlineUsers, setOnlineUsers] = useState(() => new Set())
  const [activeUser, setActiveUser] = useState(null)
  const [activeConversation, setActiveConversation] = useState(null)
  const [messages, setMessages] = useState([])
  const [draft, setDraft] = useState('')
  const [search, setSearch] = useState('')
  const [loading, setLoading] = useState(true)
  const [loadingMessages, setLoadingMessages] = useState(false)
  const [sending, setSending] = useState(false)
  const [error, setError] = useState('')
  const [loadError, setLoadError] = useState('')
  const socketRef = useRef(null)
  const activeConversationIdRef = useRef(null)
  const messageEndRef = useRef(null)
  const selectionRequestRef = useRef(0)

  useEffect(() => {
    activeConversationIdRef.current = activeConversation?._id || null
  }, [activeConversation?._id])

  useEffect(() => {
    let cancelled = false

    async function loadChat() {
      try {
        const [usersResponse, conversationsResponse] = await Promise.all([
          fetch(API_URL + '/chat/users', { credentials: 'include' }),
          fetch(API_URL + '/chat/conversations', { credentials: 'include' }),
        ])

        if (!usersResponse.ok || !conversationsResponse.ok) {
          const failedResponse = !usersResponse.ok ? usersResponse : conversationsResponse
          const contentType = failedResponse.headers.get('content-type') || ''
          let message = 'Chat API is unavailable. Restart the backend and refresh this page.'

          if (contentType.includes('application/json')) {
            const data = await failedResponse.json()
            message = data.message || message
          }
          throw new Error(message)
        }

        const [usersData, conversationsData] = await Promise.all([
          usersResponse.json(),
          conversationsResponse.json(),
        ])

        if (!cancelled) {
          setUsers(usersData.users)
          setConversations(conversationsData.conversations)
          setLoadError('')
        }
      } catch (requestError) {
        if (!cancelled) {
          setLoadError(requestError.message)
          setError('')
        }
      } finally {
        if (!cancelled) setLoading(false)
      }
    }

    loadChat()
    return () => {
      cancelled = true
    }
  }, [])

  useEffect(() => {
    const socket = io(new URL(API_URL).origin, { withCredentials: true })
    socketRef.current = socket

    socket.on('presence:onlineUsers', (userIds) => setOnlineUsers(new Set(userIds)))
    socket.on('presence:userOnline', (userId) => {
      setOnlineUsers((current) => new Set(current).add(userId))
    })
    socket.on('presence:userOffline', (userId) => {
      setOnlineUsers((current) => {
        const updated = new Set(current)
        updated.delete(userId)
        return updated
      })
    })
    socket.on('disconnect', () => setOnlineUsers(new Set()))
    socket.on('chat:message', (message) => {
      setConversations((current) => current.map((conversation) => (
        conversation._id === message.conversation
          ? {
            ...conversation,
            latestMessage: {
              content: message.content,
              sender: message.sender._id,
              sentAt: message.createdAt,
            },
            updatedAt: message.createdAt,
          }
          : conversation
      )).sort((left, right) => new Date(right.updatedAt) - new Date(left.updatedAt)))
      if (message.conversation === activeConversationIdRef.current) {
        setMessages((current) => (
          current.some((existing) => existing._id === message._id)
            ? current
            : [...current, message]
        ))
      }
    })
    socket.on('connect_error', (connectionError) => {
      setError(connectionError.message === 'Authentication required.'
        ? 'Chat authentication failed. Sign out and sign in again.'
        : 'Chat server is unavailable. Restart the backend and refresh this page.')
    })
    socket.on('connect', () => setError(''))

    return () => {
      socket.disconnect()
      socketRef.current = null
    }
  }, [])

  useEffect(() => {
    messageEndRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [messages])

  const lastMessages = useMemo(() => {
    const result = new Map()
    conversations.forEach((conversation) => {
      const other = conversation.participants.find((participant) => participant._id !== user.id)
      if (other) result.set(other._id, conversation.latestMessage)
    })
    return result
  }, [conversations, user.id])

  const filteredUsers = useMemo(() => {
    const query = search.trim().toLowerCase()
    return [...users]
      .filter((contact) => contact.name.toLowerCase().includes(query))
      .sort((left, right) => {
        const leftMessage = lastMessages.get(left.id)?.sentAt
        const rightMessage = lastMessages.get(right.id)?.sentAt
        if (leftMessage && rightMessage) return new Date(rightMessage) - new Date(leftMessage)
        if (leftMessage) return -1
        if (rightMessage) return 1
        return left.name.localeCompare(right.name)
      })
  }, [lastMessages, search, users])

  async function openConversation(contact) {
    const requestId = selectionRequestRef.current + 1
    selectionRequestRef.current = requestId
    setError('')
    setActiveUser(contact)
    setActiveConversation(null)
    setMessages([])
    setLoadingMessages(true)

    try {
      let conversation = conversations.find((item) => (
        item.participants.some((participant) => participant._id === contact.id)
      ))

      if (!conversation) {
        const response = await fetch(API_URL + '/chat/conversations', {
          method: 'POST',
          credentials: 'include',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ userId: contact.id }),
        })
        const data = await response.json()
        if (!response.ok) throw new Error(data.message || 'Unable to open this conversation.')
        if (selectionRequestRef.current !== requestId) return
        conversation = data.conversation
        setConversations((current) => (
          current.some((item) => item._id === conversation._id)
            ? current
            : [conversation, ...current]
        ))
      }

      setActiveConversation(conversation)
      const response = await fetch(
        API_URL + '/chat/conversations/' + conversation._id + '/messages',
        { credentials: 'include' },
      )
      const data = await response.json()
      if (!response.ok) throw new Error(data.message || 'Unable to load messages.')
      if (selectionRequestRef.current !== requestId) return
      setMessages(data.messages)
    } catch (requestError) {
      if (selectionRequestRef.current === requestId) setError(requestError.message)
    } finally {
      if (selectionRequestRef.current === requestId) setLoadingMessages(false)
    }
  }

  async function sendMessage(event) {
    event.preventDefault()
    const content = draft.trim()
    const socket = socketRef.current
    if (!content || !activeConversation || !socket || sending) return

    setSending(true)
    setError('')
    socket.timeout(5000).emit('chat:send', {
      conversationId: activeConversation._id,
      content,
    }, (timeoutError, response) => {
      setSending(false)
      if (timeoutError) {
        setError('Message could not be sent. Check your connection and try again.')
        return
      }
      if (response.error) {
        setError(response.error)
        return
      }

      setMessages((current) => (
        current.some((message) => message._id === response.message._id)
          ? current
          : [...current, response.message]
      ))
      setConversations((current) => current.map((conversation) => (
        conversation._id === activeConversation._id
          ? {
            ...conversation,
            latestMessage: {
              content: response.message.content,
              sender: user.id,
              sentAt: response.message.createdAt,
            },
            updatedAt: response.message.createdAt,
          }
          : conversation
      )).sort((left, right) => new Date(right.updatedAt) - new Date(left.updatedAt)))
      setDraft('')
    })
  }

  function getPreview(latestMessage) {
    if (!latestMessage) return 'Start a conversation'
    const prefix = String(latestMessage.sender) === user.id ? 'You: ' : ''
    return prefix + latestMessage.content
  }

  return (
    <main className="messages-page">
      <Topbar user={user} logout={logout} currentPage="messages" onNavigate={onNavigate} />
      <section className="chat-shell" aria-label="Messages">
        <aside className="chat-sidebar">
          <div className="chat-sidebar-heading">
            <div>
              <p className="eyebrow">YOUR INBOX</p>
              <h1>Messages</h1>
            </div>
            <span className="chat-online-count">
              {users.filter((contact) => onlineUsers.has(contact.id)).length} online
            </span>
          </div>
          <label className="chat-search">
            <i className="fa-solid fa-magnifying-glass" aria-hidden="true" />
            <input
              type="search"
              placeholder="Find someone"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              aria-label="Find someone"
            />
          </label>
          {loadError && <p className="chat-error" role="alert">{loadError}</p>}
          {error && !activeUser && <p className="chat-error" role="alert">{error}</p>}
          <div className="chat-contact-list">
            {loading && <p className="chat-empty">Loading people...</p>}
            {!loading && !loadError && filteredUsers.length === 0 && (
              <p className="chat-empty">
                {users.length ? 'No people match your search.' : 'No other people have joined yet.'}
              </p>
            )}
            {filteredUsers.map((contact) => {
              const isOnline = onlineUsers.has(contact.id)
              const selected = activeUser?.id === contact.id
              return (
                <button
                  type="button"
                  className={selected ? 'chat-contact selected' : 'chat-contact'}
                  key={contact.id}
                  onClick={() => openConversation(contact)}
                >
                  <span className="chat-contact-avatar">
                    {contact.name.charAt(0).toUpperCase()}
                    <span className={isOnline ? 'presence-dot online' : 'presence-dot'} />
                  </span>
                  <span className="chat-contact-copy">
                    <span className="chat-contact-name">{contact.name}</span>
                    <span className="chat-contact-preview">
                      {isOnline ? 'Online' : getPreview(lastMessages.get(contact.id))}
                    </span>
                  </span>
                  {contact.role === 'admin' && <span className="chat-admin-label">Admin</span>}
                </button>
              )
            })}
          </div>
        </aside>

        <section className="chat-panel" aria-label="Conversation">
          {activeUser ? (
            <>
              <header className="chat-conversation-heading">
                <button
                  type="button"
                  className="chat-back-button"
                  onClick={() => {
                    selectionRequestRef.current += 1
                    setActiveUser(null)
                    setActiveConversation(null)
                    setMessages([])
                    setLoadingMessages(false)
                  }}
                  aria-label="Back to people"
                >
                  <i className="fa-solid fa-arrow-left" aria-hidden="true" />
                </button>
                <span className="chat-contact-avatar">
                  {activeUser.name.charAt(0).toUpperCase()}
                  <span className={onlineUsers.has(activeUser.id) ? 'presence-dot online' : 'presence-dot'} />
                </span>
                <div>
                  <h2>{activeUser.name}</h2>
                  <p>{onlineUsers.has(activeUser.id) ? 'Online now' : 'Offline'}</p>
                </div>
              </header>
              {error && <p className="chat-error" role="alert">{error}</p>}
              <div className="chat-message-list" aria-live="polite">
                {loadingMessages && <p className="chat-empty">Loading messages...</p>}
                {!loadingMessages && messages.length === 0 && (
                  <p className="chat-start-prompt">Say hello to {activeUser.name} to start chatting.</p>
                )}
                {messages.map((message) => {
                  const ownMessage = String(message.sender._id || message.sender) === user.id
                  return (
                    <div className={ownMessage ? 'chat-message own' : 'chat-message'} key={message._id}>
                      {!ownMessage && <span className="chat-message-author">{message.sender.name}</span>}
                      <p>{message.content}</p>
                      <time dateTime={message.createdAt}>
                        {new Date(message.createdAt).toLocaleTimeString([], {
                          hour: 'numeric',
                          minute: '2-digit',
                        })}
                      </time>
                    </div>
                  )
                })}
                <div ref={messageEndRef} />
              </div>
              <form className="chat-compose" onSubmit={sendMessage}>
                <input
                  type="text"
                  maxLength={2000}
                  placeholder="Write a message..."
                  value={draft}
                  onChange={(event) => setDraft(event.target.value)}
                  aria-label="Write a message"
                  disabled={!activeConversation || loadingMessages}
                />
                <button type="submit" disabled={!draft.trim() || sending || !activeConversation}>
                  {sending ? 'Sending...' : 'Send'}
                  <i className="fa-solid fa-paper-plane" aria-hidden="true" />
                </button>
              </form>
            </>
          ) : (
            <div className="chat-welcome">
              <span className="chat-welcome-icon"><i className="fa-regular fa-paper-plane" /></span>
              <h2>Your conversations, in real time</h2>
              <p>Choose someone from the list to start a private chat.</p>
            </div>
          )}
        </section>
      </section>
    </main>
  )
}

export default Messages

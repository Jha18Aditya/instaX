function Topbar({ user, logout, currentPage, onNavigate }) {
  return (
    <header className="topbar">
      <a
        className="wordmark"
        href="/"
        onClick={(event) => {
          event.preventDefault()
          onNavigate('home')
        }}
      >
        intaX
      </a>
      <nav className="topbar-nav" aria-label="Main navigation">
        <button
          type="button"
          className={currentPage === 'home' ? 'nav-link active' : 'nav-link'}
          aria-current={currentPage === 'home' ? 'page' : undefined}
          onClick={() => onNavigate('home')}
        >
          Home
        </button>
        <button
          type="button"
          className={currentPage === 'messages' ? 'nav-link active' : 'nav-link'}
          aria-current={currentPage === 'messages' ? 'page' : undefined}
          onClick={() => onNavigate('messages')}
        >
          Messages
        </button>
        <button
          type="button"
          className={currentPage === 'dashboard' ? 'nav-link active' : 'nav-link'}
          aria-current={currentPage === 'dashboard' ? 'page' : undefined}
          onClick={() => onNavigate('dashboard')}
        >
          Dashboard
        </button>
      </nav>
      <div className="topbar-user">
        <span className="avatar">{user.name.charAt(0).toUpperCase()}</span>
        <span>{user.name}</span>
        {user.role === 'admin' && <span className="admin-badge">Admin</span>}
        <button type="button" className="logout-button" onClick={logout}>Log out</button>
      </div>
    </header>
  )
}

export default Topbar

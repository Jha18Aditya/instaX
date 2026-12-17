import { useEffect, useState } from 'react'
import './App.css'
import API_URL from './api'
import AdminDashboard from './components/AdminDashboard'
import Dashboard from './components/Dashboard'
import Home from './components/Home'
import Login from './components/Login'
import Messages from './components/Messages'

function pageFromPath(pathname) {
  const path = pathname.replace(/\/+$/, '') || '/'
  if (path === '/messages') return 'messages'
  if (path === '/dashboard') return 'dashboard'
  return 'home'
}

function App() {
  const [user, setUser] = useState(null)
  const [loading, setLoading] = useState(true)
  const [page, setPage] = useState(() => pageFromPath(window.location.pathname))

  useEffect(function () {
    async function checkUser() {
      try {
        const response = await fetch(API_URL + '/auth/me', {
          credentials: 'include'
        })

        if (response.ok) {
          const data = await response.json()
          setUser(data.user)
        }
      } catch (error) {
        console.log(error)
      }

      setLoading(false)
    }

    checkUser()
  }, [])

  useEffect(() => {
    function handlePopState() {
      setPage(pageFromPath(window.location.pathname))
    }

    if (window.location.hash === '#home') {
      window.history.replaceState(null, '', window.location.pathname + window.location.search)
    }

    window.addEventListener('popstate', handlePopState)
    return () => window.removeEventListener('popstate', handlePopState)
  }, [])

  function navigate(nextPage) {
    const pagePaths = {
      home: '/',
      messages: '/messages',
      dashboard: '/dashboard',
    }
    const nextPath = pagePaths[nextPage] || '/'

    if (window.location.pathname !== nextPath || window.location.hash) {
      window.history.pushState(null, '', nextPath)
    }
    setPage(nextPage)
  }

  async function logout() {
    try {
      const response = await fetch(API_URL + '/auth/logout', {
        method: 'POST',
        credentials: 'include'
      })

      if (!response.ok) {
        throw new Error('Could not log out')
      }

      navigate('home')
      setUser(null)
    } catch (error) {
      console.log(error)
    }
  }

  if (loading) {
    return <p className="loading">Loading...</p>
  }

  if (user) {
    const sharedProps = { user, logout, onNavigate: navigate }
    if (page === 'messages') {
      return <Messages {...sharedProps} />
    }
    if (page === 'dashboard') {
      return user.role === 'admin'
        ? <AdminDashboard {...sharedProps} />
        : <Dashboard {...sharedProps} />
    }
    return <Home {...sharedProps} />
  }

  return <Login login={setUser} />
}

export default App

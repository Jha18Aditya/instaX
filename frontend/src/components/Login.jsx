import { useState } from 'react'
import API_URL from '../api'

function Login({ login }) {
  const [isSignUp, setIsSignUp] = useState(false)
  const [showPassword, setShowPassword] = useState(false)
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)

  async function handleSubmit(event) {
    event.preventDefault()
    setError('')
    setLoading(true)

    try {
      const response = await fetch(API_URL + '/auth/' + (isSignUp ? 'signup' : 'login'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({
          name: name,
          email: email,
          password: password
        })
      })
      const data = await response.json()

      if (!response.ok) {
        throw new Error(data.message || `${isSignUp ? 'Sign up' : 'Login'} failed.`)
      }

      login(data.user)
    } catch (error) {
      setError(error.message)
    } finally {
      setLoading(false)
    }
  }

  return (
    <main className="page">
      <section className="auth-layout">
        <div className="auth-intro">
          <span className="brand-mark">iX</span>
          <p>Share your moments.<br />Find your people.</p>
        </div>
        <form className="card" onSubmit={handleSubmit}>
          <h1>intaX</h1>
          <p>{isSignUp ? 'Create an account to get started' : 'Log in to your account'}</p>

          {isSignUp && (
            <>
              <label htmlFor="name">Name</label>
              <input
                id="name"
                type="text"
                autoComplete="name"
                value={name}
                onChange={(event) => setName(event.target.value)}
                required
              />
            </>
          )}

          <label htmlFor="email">Email</label>
          <input
            id="email"
            type="email"
            autoComplete="email"
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            required
          />

          <label htmlFor="password">Password</label>
          <div className="password-field">
            <input
              id="password"
              type={showPassword ? 'text' : 'password'}
              autoComplete={isSignUp ? 'new-password' : 'current-password'}
              minLength={isSignUp ? 8 : undefined}
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              required
            />
            <button
              className="password-toggle"
              type="button"
              aria-label={showPassword ? 'Hide password' : 'Show password'}
              aria-pressed={showPassword}
              onClick={() => setShowPassword(!showPassword)}
            >
              <svg viewBox="0 0 24 24" aria-hidden="true">
                <path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12Z" />
                <circle cx="12" cy="12" r="3" />
              </svg>
            </button>
          </div>
          {isSignUp && <span className="field-hint">Use at least 8 characters.</span>}

          {error && <p className="error" role="alert">{error}</p>}

          <button className="submit-button" type="submit" disabled={loading}>
            {loading ? (isSignUp ? 'Creating account...' : 'Logging in...') : (isSignUp ? 'Sign up' : 'Log in')}
          </button>
          <p className="auth-switch">
            {isSignUp ? 'Already have an account?' : 'New to intaX?'}
            <button
              type="button"
              onClick={() => {
                setIsSignUp(!isSignUp)
                setError('')
              }}
            >
              {isSignUp ? 'Log in' : 'Create an account'}
            </button>
          </p>
        </form>
      </section>
    </main>
  )
}

export default Login
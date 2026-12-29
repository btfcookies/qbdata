import { type FormEvent, useState } from 'react'
import { Link, Navigate, useSearchParams } from 'react-router'
import { logIn, signUp, USERNAME_PATTERN, useUser } from '../auth'

function AuthForm({ mode }: { mode: 'login' | 'signup' }) {
  const user = useUser()
  const [params] = useSearchParams()
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const next = params.get('next') ?? ''
  const signingUp = mode === 'signup'

  // Only same-site paths, so ?next= cannot send people elsewhere.
  if (user) return <Navigate to={/^\/(?![/\\])/.test(next) ? next : '/'} replace />

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const form = new FormData(event.currentTarget)
    // Phone keyboards and autofill like to add a trailing space.
    const username = String(form.get('username')).trim()
    const password = String(form.get('password'))
    if (signingUp) {
      if (password !== form.get('confirm')) return setError('Passwords do not match.')
      if (password.toLowerCase() === username.toLowerCase()) return setError('Password cannot be your username.')
    }
    setBusy(true)
    setError('')
    try {
      await (signingUp ? signUp : logIn)(username, password)
    } catch (reason) {
      setError((reason as Error).message)
      setBusy(false)
    }
  }

  return (
    <form className="auth mx-auto" onSubmit={submit}>
      <h3>{signingUp ? 'Sign up' : 'Log in'}</h3>
      {error && <div className="alert" role="alert">{error}</div>}
      <label className="form-label" htmlFor="username">Username</label>
      <input
        className="form-control mb-3"
        id="username"
        name="username"
        autoComplete="username"
        pattern={signingUp ? USERNAME_PATTERN : undefined}
        title="3 to 20 letters, numbers or underscores"
        required
      />
      <label className="form-label" htmlFor="password">Password</label>
      <input
        className="form-control mb-3"
        id="password"
        name="password"
        type="password"
        autoComplete={signingUp ? 'new-password' : 'current-password'}
        minLength={signingUp ? 8 : undefined}
        required
      />
      {signingUp && (
        <>
          <label className="form-label" htmlFor="confirm">Confirm password</label>
          <input
            className="form-control mb-3"
            id="confirm"
            name="confirm"
            type="password"
            autoComplete="new-password"
            required
          />
        </>
      )}
      <button className="btn btn-primary w-100 mb-3" disabled={busy}>{signingUp ? 'Sign up' : 'Log in'}</button>
      <Link to={{ pathname: signingUp ? '/login' : '/signup', search: params.toString() }}>
        {signingUp ? 'Log in instead' : 'Create an account'}
      </Link>
    </form>
  )
}

export const LogInPage = () => <AuthForm mode="login" />
export const SignUpPage = () => <AuthForm mode="signup" />

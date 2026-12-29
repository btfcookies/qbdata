import { type FormEvent, type ReactNode, useState } from 'react'
import { Navigate } from 'react-router'
import { changePassword, changeUsername, USERNAME_PATTERN, useUser } from '../auth'

interface SettingFormProps {
  title: string
  onSave: (form: FormData, element: HTMLFormElement) => Promise<void>
  children: ReactNode
}

function SettingForm({ title, onSave, children }: SettingFormProps) {
  const [status, setStatus] = useState<{ error?: string; saved?: boolean }>({})
  const [busy, setBusy] = useState(false)

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const element = event.currentTarget
    setBusy(true)
    setStatus({})
    try {
      await onSave(new FormData(element), element)
      setStatus({ saved: true })
    } catch (reason) {
      setStatus({ error: (reason as Error).message })
    }
    setBusy(false)
  }

  return (
    <form className="mb-5" onSubmit={submit} onChange={() => setStatus({})}>
      <h5>{title}</h5>
      {status.error && <div className="alert" role="alert">{status.error}</div>}
      {children}
      <button className="btn btn-primary" disabled={busy}>Save</button>
      <span className="ms-2" role="status">{status.saved && 'Saved'}</span>
    </form>
  )
}

export function SettingsPage() {
  const user = useUser()
  if (user === undefined) return <p>Loading</p>
  if (!user) return <Navigate to="/login?next=/settings" replace />

  return (
    <div className="auth mx-auto">
      <h3 className="mb-4">Settings</h3>

      <SettingForm title="Username" onSave={(form) => changeUsername(String(form.get('username')))}>
        <input
          className="form-control mb-3"
          name="username"
          aria-label="Username"
          autoComplete="username"
          defaultValue={user.username}
          pattern={USERNAME_PATTERN}
          title="3 to 20 letters, numbers or underscores"
          required
        />
      </SettingForm>

      <SettingForm
        title="Password"
        onSave={async (form, element) => {
          const password = String(form.get('password'))
          if (password !== form.get('confirm')) throw new Error('Passwords do not match.')
          await changePassword(password)
          element.reset()
        }}
      >
        {/* Tells password managers which account the new password belongs to. */}
        <input type="text" autoComplete="username" value={user.username} readOnly hidden />
        <label className="form-label" htmlFor="new-password">New password</label>
        <input
          className="form-control mb-3"
          id="new-password"
          name="password"
          type="password"
          autoComplete="new-password"
          minLength={8}
          required
        />
        <label className="form-label" htmlFor="confirm-password">Confirm password</label>
        <input
          className="form-control mb-3"
          id="confirm-password"
          name="confirm"
          type="password"
          autoComplete="new-password"
          required
        />
      </SettingForm>
    </div>
  )
}

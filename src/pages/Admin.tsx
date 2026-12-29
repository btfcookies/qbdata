import { type FormEvent, useState } from 'react'
import { Link } from 'react-router'
import type { AdminAction } from '../../api/admin'
import { useUser } from '../auth'
import { fetchAll, formatDateTime, useLoad } from '../data'
import { supabase } from '../supabase'

async function callAdmin(secret: string, action: AdminAction) {
  const { data } = await supabase.auth.getSession()
  const response = await fetch('/api/admin', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${data.session?.access_token ?? ''}` },
    body: JSON.stringify({ ...action, secret }),
  })
  if (response.ok) return
  const body = (await response.json().catch(() => null)) as { error?: string } | null
  throw new Error(body?.error ?? `Request failed (${response.status})`)
}

interface Account {
  id: string
  username: string
  is_admin: boolean
  banned: boolean
}

interface Page {
  id: number
  slug: string
  title: string
}

interface Comment {
  id: number
  body: string
  created_at: string
  author: { username: string } | null
  guide: { slug: string; title: string }
}

async function loadAll() {
  const [users, pages, comments] = await Promise.all([
    fetchAll<Account>((from, to) =>
      supabase.from('profiles').select('id,username,is_admin,banned').order('username').range(from, to),
    ),
    fetchAll<Page>((from, to) =>
      supabase.from('guides').select('id,slug,title').order('title').order('id').range(from, to),
    ),
    fetchAll<Comment>((from, to) =>
      supabase
        .from('comments')
        .select('id,body,created_at,author:profiles(username),guide:guides(slug,title)')
        .order('id', { ascending: false })
        .range(from, to),
    ),
  ])
  return { users, pages, comments }
}

const TABS = ['Users', 'Pages', 'Comments'] as const

function Panel({ secret }: { secret: string }) {
  const [tab, setTab] = useState<(typeof TABS)[number]>('Users')
  const [filter, setFilter] = useState('')
  const [failure, setFailure] = useState('')
  const [busy, setBusy] = useState(false)
  const { data, error, reload } = useLoad(loadAll, 'admin')

  const act = async (action: AdminAction, question?: string) => {
    if (question && !confirm(question)) return
    setBusy(true)
    setFailure('')
    try {
      await callAdmin(secret, action)
      reload()
    } catch (reason) {
      setFailure((reason as Error).message)
    }
    setBusy(false)
  }

  const matches = (...fields: (string | undefined)[]) =>
    fields.some((field) => field?.toLowerCase().includes(filter.trim().toLowerCase()))

  const button = (label: string, action: AdminAction, question?: string) => (
    <button className="btn btn-sm btn-outline-primary" disabled={busy} onClick={() => act(action, question)}>
      {label}
    </button>
  )

  return (
    <>
      <ul className="nav nav-tabs mb-3">
        {TABS.map((name) => (
          <li className="nav-item" key={name}>
            <button className={`nav-link${name === tab ? ' active' : ''}`} onClick={() => setTab(name)}>{name}</button>
          </li>
        ))}
      </ul>
      <input
        className="form-control mb-3"
        type="search"
        aria-label="Filter"
        placeholder="Filter"
        value={filter}
        onChange={(event) => setFilter(event.target.value)}
      />
      {(error || failure) && <div className="alert" role="alert">{error || failure}</div>}
      {!data && !error && <p>Loading</p>}
      {data && (
        <ul className="list-group">
          {tab === 'Users' &&
            data.users.filter((user) => matches(user.username)).map((user) => (
              <li className="list-group-item d-flex align-items-center gap-2" key={user.id}>
                <span className="me-auto">{user.username}</span>
                {user.is_admin ? (
                  <small>Admin</small>
                ) : user.banned ? (
                  <>
                    <small>Banned</small>
                    {button('Unban', { action: 'unban', id: user.id })}
                  </>
                ) : (
                  button('Ban', { action: 'ban', id: user.id }, `Ban ${user.username}?`)
                )}
              </li>
            ))}
          {tab === 'Pages' &&
            data.pages.filter((page) => matches(page.title)).map((page) => (
              <li className="list-group-item d-flex align-items-center gap-2" key={page.id}>
                <Link className="me-auto" to={`/g/${page.slug}`}>{page.title}</Link>
                {button(
                  'Delete',
                  { action: 'deletePage', id: page.id },
                  `Delete "${page.title}" with its history and comments?`,
                )}
              </li>
            ))}
          {tab === 'Comments' &&
            data.comments
              .filter((comment) => matches(comment.body, comment.author?.username, comment.guide.title))
              .map((comment) => (
                <li className="list-group-item d-flex align-items-start gap-2" key={comment.id}>
                  <div className="me-auto">
                    <small className="d-block">
                      <strong>{comment.author?.username}</strong> on{' '}
                      <Link to={`/g/${comment.guide.slug}`}>{comment.guide.title}</Link>,{' '}
                      {formatDateTime(comment.created_at)}
                    </small>
                    <div className="pre-wrap">{comment.body}</div>
                  </div>
                  {button('Delete', { action: 'deleteComment', id: comment.id }, 'Delete this comment and its replies?')}
                </li>
              ))}
        </ul>
      )}
    </>
  )
}

export function AdminPage() {
  const user = useUser()
  const [secret, setSecret] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  if (user === undefined) return <p>Loading</p>
  if (!user) return <p><Link to="/login?next=/admin">Log in</Link></p>
  if (secret) return <Panel secret={secret} />

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const entered = String(new FormData(event.currentTarget).get('secret'))
    setBusy(true)
    setError('')
    try {
      await callAdmin(entered, { action: 'check' })
      setSecret(entered)
    } catch (reason) {
      setError((reason as Error).message)
    }
    setBusy(false)
  }

  return (
    <form className="auth mx-auto" onSubmit={submit}>
      <h3>Admin</h3>
      {error && <div className="alert" role="alert">{error}</div>}
      <input
        className="form-control mb-3"
        name="secret"
        type="password"
        aria-label="Secret"
        placeholder="Secret"
        autoComplete="off"
        required
      />
      <button className="btn btn-primary w-100" disabled={busy}>Enter</button>
    </form>
  )
}

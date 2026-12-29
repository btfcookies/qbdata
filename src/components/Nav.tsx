import { type FormEvent, useState } from 'react'
import { Link, NavLink, useNavigate, useSearchParams } from 'react-router'
import { logOut, useUser } from '../auth'
import { LEVELS } from '../taxonomy'

const THEMES = { light: ['Light', 'sun-fill'], night: ['Night', 'moon-stars-fill'], auto: ['Auto', 'circle-half'] } as const
type Theme = keyof typeof THEMES

function ThemeMenu() {
  const [theme, setTheme] = useState<Theme>(() => (localStorage.getItem('qbdata:theme') as Theme | null) ?? 'auto')

  const choose = (next: Theme) => {
    setTheme(next)
    localStorage.setItem('qbdata:theme', next)
    const night = next === 'night' || (next === 'auto' && matchMedia('(prefers-color-scheme: dark)').matches)
    document.documentElement.dataset.theme = night ? 'night' : 'light'
  }

  return (
    <li className="nav-item dropdown">
      <button className="btn btn-link nav-link dropdown-toggle" data-bs-toggle="dropdown" aria-label="Theme">
        <i className={`bi bi-${THEMES[theme][1]}`} />
      </button>
      <ul className="dropdown-menu dropdown-menu-end">
        {(Object.keys(THEMES) as Theme[]).map((key) => (
          <li key={key}>
            <button className={`dropdown-item${key === theme ? ' active' : ''}`} onClick={() => choose(key)}>
              <i className={`bi bi-${THEMES[key][1]} me-2`} />
              {THEMES[key][0]}
            </button>
          </li>
        ))}
      </ul>
    </li>
  )
}

export function Nav() {
  const user = useUser()
  const navigate = useNavigate()
  const [params] = useSearchParams()

  const search = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const q = String(new FormData(event.currentTarget).get('q')).trim()
    if (q) navigate(`/search?q=${encodeURIComponent(q)}`)
  }

  return (
    <nav className="navbar navbar-expand-lg border-bottom">
      <div className="container-fluid">
        <Link className="navbar-brand ms-1 py-0" id="logo" to="/">
          <span className="logo-prefix">QB</span>
          <span className="logo-suffix">Data</span>
        </Link>
        <button
          className="navbar-toggler"
          type="button"
          data-bs-toggle="collapse"
          data-bs-target="#nav-links"
          aria-controls="nav-links"
          aria-expanded="false"
          aria-label="Toggle navigation"
        >
          <span className="navbar-toggler-icon" />
        </button>
        <div className="collapse navbar-collapse" id="nav-links">
          <div className="navbar-nav me-auto">
            {Object.entries(LEVELS).map(([slug, name]) => (
              <NavLink key={slug} className="nav-link" to={`/level/${slug}`}>{name}</NavLink>
            ))}
            <NavLink className="nav-link" to="/recent">Recent</NavLink>
            <NavLink className="nav-link" to="/random">Random</NavLink>
          </div>
          <form className="d-flex my-2 my-lg-0 me-lg-2" role="search" onSubmit={search}>
            <input
              key={params.get('q')}
              className="form-control form-control-sm"
              type="search"
              name="q"
              aria-label="Search"
              placeholder="Search"
              defaultValue={params.get('q') ?? ''}
            />
          </form>
          <ul className="navbar-nav align-items-lg-center">
            <ThemeMenu />
            <li className="nav-item">
              <div className="vr d-none d-lg-flex h-100 mx-lg-2" />
            </li>
            {user ? (
              <li className="nav-item dropdown">
                <button className="btn btn-link nav-link dropdown-toggle" data-bs-toggle="dropdown">
                  {user.username}
                </button>
                <ul className="dropdown-menu dropdown-menu-end">
                  <li><Link className="dropdown-item" to="/settings">Settings</Link></li>
                  <li><button className="dropdown-item" onClick={logOut}>Log out</button></li>
                </ul>
              </li>
            ) : (
              <li className="nav-item">
                <Link className="nav-link" to="/login">Log in</Link>
              </li>
            )}
          </ul>
        </div>
      </div>
    </nav>
  )
}

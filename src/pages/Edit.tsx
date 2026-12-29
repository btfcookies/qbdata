import { type FormEvent, useRef, useState } from 'react'
import { Link, useLocation, useNavigate, useParams, useSearchParams } from 'react-router'
import { useUser } from '../auth'
import { Editor } from '../components/Editor'
import { fetchGuide, type Guide, saveGuide, useLoad } from '../data'
import { type DocNode, toText } from '../doc'
import { CATEGORIES, type Category, isCategory, isLevel, type Level, LEVELS } from '../taxonomy'

interface Draft {
  title: string
  level: Level
  category: Category
  content: DocNode
  summary: string
  base: number | null
}

const paragraph = (text: string): DocNode => ({ type: 'paragraph', content: [{ type: 'text', text }] })

const TEMPLATE: DocNode = {
  type: 'doc',
  content: [
    paragraph('One sentence on why these come up.'),
    { type: 'heading', attrs: { level: 2 }, content: [{ type: 'text', text: 'First thing to know' }] },
    paragraph('Its most common clues, with key terms in bold.'),
  ],
}

function readDraft(key: string): Draft | null {
  try {
    const draft = JSON.parse(localStorage.getItem(key) ?? 'null') as Draft | null
    return draft && draft.content?.type === 'doc' && isLevel(draft.level) && isCategory(draft.category) ? draft : null
  } catch {
    return null
  }
}

function EditorForm({ guide, initial, onDiscard }: { guide: Guide | null; initial: Draft; onDiscard?: () => void }) {
  const key = `qbdata:draft:${guide?.id ?? 'new'}`
  const navigate = useNavigate()
  const [restored] = useState(() => readDraft(key))
  const [draft, setDraft] = useState(restored ?? initial)
  const latest = useRef(draft)
  const [status, setStatus] = useState(restored ? 'Draft restored' : '')
  const [conflict, setConflict] = useState(restored !== null && restored.base !== initial.base)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  const update = (change: Partial<Draft>) => {
    latest.current = { ...latest.current, ...change }
    setDraft(latest.current)
    try {
      localStorage.setItem(key, JSON.stringify(latest.current))
      setStatus('Draft saved')
    } catch {
      setStatus('Draft not saved: browser storage is full or blocked')
    }
  }

  const save = async (overwrite: boolean) => {
    setBusy(true)
    setError('')
    try {
      // "Save anyway" rebases onto whatever is current now; the other version stays in history.
      const base = overwrite && guide ? ((await fetchGuide(guide.slug))?.revision.id ?? null) : latest.current.base
      const { title, level, category, content, summary } = latest.current
      if (!toText(content).trim()) throw new Error('The guide is empty.')
      if (!guide && toText(content) === toText(TEMPLATE)) throw new Error('Replace the template text first.')
      const slug = await saveGuide({
        guideId: guide?.id ?? null,
        baseRevision: base,
        title,
        level,
        category,
        content,
        summary,
      })
      localStorage.removeItem(key)
      navigate(`/g/${slug}`)
    } catch (reason) {
      const { message } = reason as Error
      if (message === 'edit_conflict') setConflict(true)
      else setError(message)
      setBusy(false)
    }
  }

  const submit = (event: FormEvent) => {
    event.preventDefault()
    void save(false)
  }

  const discard = () => {
    localStorage.removeItem(key)
    onDiscard?.()
  }

  return (
    <form onSubmit={submit} className="sheet-column mx-auto">
      {conflict && guide && (
        <div className="alert" role="alert">
          <strong>Someone saved a newer version.</strong>{' '}
          <Link to={`/g/${guide.slug}/history`} target="_blank">Compare</Link>
          <div className="mt-2 d-flex gap-2">
            <button type="button" className="btn btn-sm btn-primary" disabled={busy} onClick={() => save(true)}>
              Save mine anyway
            </button>
            <button type="button" className="btn btn-sm btn-outline-primary" onClick={discard}>
              Discard my draft
            </button>
          </div>
        </div>
      )}
      {error && <div className="alert" role="alert">{error}</div>}
      <input
        className="form-control form-control-lg mb-2"
        aria-label="Title"
        placeholder="You Gotta Know These..."
        maxLength={150}
        pattern=".*\S.*"
        required
        value={draft.title}
        onChange={(event) => update({ title: event.target.value })}
      />
      <div className="d-flex flex-wrap gap-2 mb-2">
        <select
          className="form-select w-auto"
          aria-label="Level"
          value={draft.level}
          onChange={(event) => update({ level: event.target.value as Level })}
        >
          {Object.entries(LEVELS).map(([value, name]) => <option key={value} value={value}>{name}</option>)}
        </select>
        <select
          className="form-select w-auto"
          aria-label="Category"
          value={draft.category}
          onChange={(event) => update({ category: event.target.value as Category })}
        >
          {Object.entries(CATEGORIES).map(([value, name]) => <option key={value} value={value}>{name}</option>)}
        </select>
        <span className="ms-auto align-self-center" role="status">{status}</span>
      </div>
      <Editor initial={draft.content} onChange={(content) => update({ content })} />
      <div className="d-flex flex-wrap gap-2 mt-3">
        <input
          className="form-control flex-grow-1 w-auto"
          aria-label="Edit summary"
          placeholder="What did you change?"
          maxLength={200}
          value={draft.summary}
          onChange={(event) => update({ summary: event.target.value })}
        />
        <button className="btn btn-primary" disabled={busy}>Publish</button>
        {!conflict && (status && onDiscard ? (
          <button type="button" className="btn btn-outline-primary" onClick={discard}>Discard draft</button>
        ) : null)}
      </div>
    </form>
  )
}

export default function EditPage() {
  const { slug } = useParams()
  const [params] = useSearchParams()
  const location = useLocation()
  const user = useUser()
  const [version, setVersion] = useState(0)
  // `version` changes on discard, so the form restarts from the latest saved page.
  const { data: guide, error } = useLoad(async () => (slug ? fetchGuide(slug) : null), `${slug ?? ''}:${version}`)

  if (guide?.source_url) return <p><Link to={`/g/${guide.slug}`}>{guide.revision.title}</Link> is read-only.</p>
  if (user === null) {
    const next = encodeURIComponent(location.pathname + location.search)
    return <p><Link to={`/login?next=${next}`}>Log in</Link> or <Link to={`/signup?next=${next}`}>sign up</Link> to edit.</p>
  }
  if (error) return <div className="alert">{error}</div>
  if (user === undefined || guide === undefined) return <p>Loading</p>
  if (slug && !guide) return <p>Not found.</p>

  const level = params.get('level')
  const category = params.get('category')
  const initial: Draft = guide
    ? {
        title: guide.revision.title,
        level: guide.revision.level,
        category: guide.revision.category,
        content: guide.revision.content,
        summary: '',
        base: guide.revision.id,
      }
    : {
        title: '',
        level: isLevel(level) ? level : 'high-school',
        category: isCategory(category) ? category : 'literature',
        content: TEMPLATE,
        summary: '',
        base: null,
      }

  return <EditorForm key={version} guide={guide} initial={initial} onDiscard={() => setVersion((n) => n + 1)} />
}

import { diffWordsWithSpace } from 'diff'
import { useState } from 'react'
import { Link, useNavigate, useParams, useSearchParams } from 'react-router'
import { useUser } from '../auth'
import { GuideHeader } from '../components/GuideHeader'
import { fetchAll, fetchGuide, formatDateTime, type Revision, REVISION_COLUMNS, saveGuide, useLoad } from '../data'
import { DocView, toText } from '../doc'
import { supabase, unwrap } from '../supabase'
import { CATEGORIES, LEVELS } from '../taxonomy'

type Entry = Pick<Revision, 'id' | 'summary' | 'created_at' | 'author'> & { chars: number }

async function loadHistory(slug: string) {
  const guide = await fetchGuide(slug)
  if (!guide) return null
  const entries = await fetchAll<Entry>((from, to) =>
    supabase
      .from('revisions')
      .select('id,summary,chars,created_at,author:profiles(username)')
      .eq('guide_id', guide.id)
      .order('id', { ascending: false })
      .range(from, to),
  )
  return { guide, entries }
}

const fetchRevision = (id: number) =>
  unwrap<Revision>(supabase.from('revisions').select(REVISION_COLUMNS).eq('id', id).single())

const describe = (revision: Revision) =>
  `${revision.title}\n${LEVELS[revision.level]} / ${CATEGORIES[revision.category]}\n\n${toText(revision.content)}`

function Changes({ before, after }: { before: Revision | null; after: Revision }) {
  const parts = diffWordsWithSpace(before ? describe(before) : '', describe(after))
  return (
    <div className="pre-wrap diff">
      {parts.map((part, index) =>
        part.added ? <ins key={index}>{part.value}</ins> : part.removed ? <del key={index}>{part.value}</del> : part.value,
      )}
    </div>
  )
}

export function HistoryPage() {
  const { slug = '' } = useParams()
  const [params] = useSearchParams()
  const user = useUser()
  const navigate = useNavigate()
  const [failure, setFailure] = useState('')
  const [busy, setBusy] = useState(false)
  const { data, error } = useLoad(() => loadHistory(slug), slug)

  const index = data?.entries.findIndex((entry) => entry.id === Number(params.get('rev'))) ?? -1
  const selected = data?.entries[index]
  const previous = data?.entries[index + 1]
  const showChanges = params.get('view') === 'changes'

  const shown = useLoad(async () => {
    if (!selected) return null
    const [after, before] = await Promise.all([
      fetchRevision(selected.id),
      showChanges && previous ? fetchRevision(previous.id) : null,
    ])
    return { after, before }
  }, `${selected?.id}:${showChanges}`)

  if (error) return <div className="alert">{error}</div>
  if (data === undefined) return <p>Loading</p>
  if (data === null) return <p>Not found.</p>

  const { guide, entries } = data

  const restore = async (revision: Revision) => {
    setBusy(true)
    setFailure('')
    try {
      await saveGuide({
        guideId: guide.id,
        baseRevision: guide.revision.id,
        title: revision.title,
        level: revision.level,
        category: revision.category,
        content: revision.content,
        summary: `Restored version from ${formatDateTime(revision.created_at)}`,
      })
      navigate(`/g/${guide.slug}`)
    } catch (reason) {
      const { message } = reason as Error
      setFailure(message === 'edit_conflict' ? 'This guide just changed. Reload and try again.' : message)
      setBusy(false)
    }
  }

  return (
    <>
      <GuideHeader guide={guide} tab="history" />
      <div className="row g-4">
        <div className="col-lg-5">
          <div className="list-group">
            {entries.map((entry, i) => {
              const delta = entry.chars - (entries[i + 1]?.chars ?? 0)
              return (
                <div key={entry.id} className={`list-group-item${entry.id === selected?.id ? ' selected' : ''}`}>
                  <div className="d-flex justify-content-between gap-2">
                    <span>{formatDateTime(entry.created_at)}</span>
                    <span>{delta > 0 ? `+${delta}` : delta}</span>
                  </div>
                  <small className="d-block">
                    {entry.author?.username ?? 'QBData'}{entry.summary && `: ${entry.summary}`}
                  </small>
                  <small className="d-flex gap-3">
                    <Link to={`?rev=${entry.id}`}>View</Link>
                    <Link to={`?rev=${entry.id}&view=changes`}>Changes</Link>
                  </small>
                </div>
              )
            })}
          </div>
        </div>
        <div className="col-lg-7">
          {!selected && <p>Pick a version.</p>}
          {(shown.error || failure) && <div className="alert">{shown.error || failure}</div>}
          {shown.data && (
            <>
              {user && !guide.source_url && shown.data.after.id !== guide.revision.id && (
                <button className="btn btn-primary mb-3" disabled={busy} onClick={() => restore(shown.data!.after)}>
                  Restore this version
                </button>
              )}
              {showChanges ? (
                <Changes before={shown.data.before} after={shown.data.after} />
              ) : (
                <>
                  <h4>{shown.data.after.title}</h4>
                  <DocView doc={shown.data.after.content} />
                </>
              )}
            </>
          )}
        </div>
      </div>
    </>
  )
}

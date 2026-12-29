import { type FormEvent, type RefObject, useEffect, useState } from 'react'
import { Link } from 'react-router'
import { useUser } from '../auth'
import { formatDateTime, useLoad } from '../data'
import { supabase, unwrap } from '../supabase'

interface Comment {
  id: number
  parent_id: number | null
  author_id: string
  body: string
  quote: string | null
  resolved: boolean
  created_at: string
  author: { username: string } | null
}

/** The last non-empty text selection made inside `container`, kept while the user types a comment. */
function useQuote(container: RefObject<HTMLElement | null>) {
  const [quote, setQuote] = useState('')

  useEffect(() => {
    const capture = () => {
      const selection = document.getSelection()
      const text = selection?.toString().trim()
      if (!text || !selection?.anchorNode || !selection.focusNode) return
      const node = container.current
      if (node?.contains(selection.anchorNode) && node.contains(selection.focusNode)) setQuote(text.slice(0, 300))
    }
    document.addEventListener('selectionchange', capture)
    return () => document.removeEventListener('selectionchange', capture)
  }, [container])

  return [quote, () => setQuote('')] as const
}

function CommentForm({ label, onSubmit }: { label: string; onSubmit: (body: string) => Promise<void> }) {
  const [body, setBody] = useState('')
  const [busy, setBusy] = useState(false)

  const submit = async (event: FormEvent) => {
    event.preventDefault()
    if (!body.trim()) return
    setBusy(true)
    try {
      await onSubmit(body.trim())
      setBody('')
    } finally {
      setBusy(false)
    }
  }

  return (
    <form onSubmit={submit}>
      <textarea
        className="form-control form-control-sm mb-1"
        aria-label={label}
        placeholder={label}
        maxLength={2000}
        rows={2}
        value={body}
        onChange={(event) => setBody(event.target.value)}
      />
      <button className="btn btn-sm btn-primary" disabled={busy || !body.trim()}>{label}</button>
    </form>
  )
}

export function Comments({ guideId, article }: { guideId: number; article: RefObject<HTMLElement | null> }) {
  const user = useUser()
  const [quote, clearQuote] = useQuote(article)
  const [showResolved, setShowResolved] = useState(false)
  const [replyTo, setReplyTo] = useState<number | null>(null)
  const [failure, setFailure] = useState('')
  const { data, error, reload } = useLoad(
    () =>
      unwrap<Comment[]>(
        supabase.from('comments').select('*,author:profiles(username)').eq('guide_id', guideId).order('id'),
      ),
    String(guideId),
  )

  const run = async (query: Parameters<typeof unwrap>[0]) => {
    setFailure('')
    try {
      await unwrap(query)
      reload()
    } catch (reason) {
      setFailure((reason as Error).message)
      throw reason
    }
  }
  const act = (query: Parameters<typeof unwrap>[0]) => void run(query).catch(() => {})

  const threads = data?.filter((comment) => comment.parent_id === null) ?? []
  const resolvedCount = threads.filter((comment) => comment.resolved).length
  const repliesTo = (id: number) => data?.filter((comment) => comment.parent_id === id) ?? []

  const view = (comment: Comment, hasReplies: boolean) => (
    <>
      <div className="d-flex justify-content-between gap-2">
        <strong>{comment.author?.username}</strong>
        <small>{formatDateTime(comment.created_at)}</small>
      </div>
      {comment.quote && <blockquote className="quote">{comment.quote}</blockquote>}
      <p className="mb-1 pre-wrap">{comment.body}</p>
      {user?.id === comment.author_id && !hasReplies && (
        <button
          className="btn btn-sm btn-link p-0 me-2"
          onClick={() => act(supabase.from('comments').delete().eq('id', comment.id))}
        >
          Delete
        </button>
      )}
    </>
  )

  return (
    <section aria-label="Comments">
      <h6>Comments</h6>
      {user ? (
        <div className="mb-3">
          {quote && (
            <div className="d-flex align-items-start gap-2">
              <blockquote className="quote flex-grow-1">{quote}</blockquote>
              <button className="btn-close" aria-label="Remove quote" onClick={clearQuote} />
            </div>
          )}
          <CommentForm
            label="Comment"
            onSubmit={async (body) => {
              await run(supabase.from('comments').insert({ guide_id: guideId, body, quote: quote || null }))
              clearQuote()
            }}
          />
          <small>Select text to quote it.</small>
        </div>
      ) : (
        <p><Link to="/login">Log in</Link> to comment.</p>
      )}
      {(error || failure) && <div className="alert">{error || failure}</div>}
      {threads
        .filter((comment) => showResolved || !comment.resolved)
        .map((thread) => {
          const replies = repliesTo(thread.id)
          return (
            <div className="card mb-2" key={thread.id}>
              <div className="card-body p-2">
                {view(thread, replies.length > 0)}
                {user && (
                  <>
                    <button className="btn btn-sm btn-link p-0 me-2" onClick={() => setReplyTo(thread.id)}>Reply</button>
                    <button
                      className="btn btn-sm btn-link p-0"
                      onClick={() =>
                        act(supabase.from('comments').update({ resolved: !thread.resolved }).eq('id', thread.id))
                      }
                    >
                      {thread.resolved ? 'Reopen' : 'Resolve'}
                    </button>
                  </>
                )}
                {replies.map((reply) => (
                  <div className="reply" key={reply.id}>{view(reply, false)}</div>
                ))}
                {user && replyTo === thread.id && (
                  <div className="reply">
                    <CommentForm
                      label="Reply"
                      onSubmit={async (body) => {
                        await run(supabase.from('comments').insert({ guide_id: guideId, parent_id: thread.id, body }))
                        setReplyTo(null)
                      }}
                    />
                  </div>
                )}
              </div>
            </div>
          )
        })}
      {resolvedCount > 0 && (
        <button className="btn btn-sm btn-link p-0" onClick={() => setShowResolved(!showResolved)}>
          {showResolved ? 'Hide' : 'Show'} resolved ({resolvedCount})
        </button>
      )}
    </section>
  )
}

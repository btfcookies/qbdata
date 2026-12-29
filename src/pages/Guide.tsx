import { useEffect, useRef } from 'react'
import { useParams } from 'react-router'
import { Comments } from '../components/Comments'
import { GuideHeader } from '../components/GuideHeader'
import { fetchGuide, formatDate, useLoad } from '../data'
import { DocView, headings } from '../doc'

export function GuidePage() {
  const { slug = '' } = useParams()
  const { data: guide, error } = useLoad(() => fetchGuide(slug), slug)
  const article = useRef<HTMLElement>(null)

  useEffect(() => {
    if (!guide) return
    document.title = `${guide.revision.title} - QBData`
    // The browser cannot scroll to a #section that had not loaded yet.
    if (location.hash) document.getElementById(location.hash.slice(1))?.scrollIntoView()
    return () => {
      document.title = 'QBData'
    }
  }, [guide])

  if (error) return <div className="alert">{error}</div>
  if (guide === undefined) return <p>Loading</p>
  if (guide === null) return <p>Not found.</p>

  const { revision } = guide
  const contents = headings(revision.content)

  return (
    <>
      <GuideHeader guide={guide} tab="read" />
      <div className="row g-4">
        <aside className="col-lg-3 col-xl-2">
          {contents.length > 0 && (
            <nav className="toc sticky-lg-top" aria-label="Contents">
              <h6>Contents</h6>
              <ol className="list-unstyled">
                {contents.map((heading) => (
                  <li key={heading.id} className={heading.sub ? 'ms-3' : undefined}>
                    <a href={`#${heading.id}`}>{heading.text}</a>
                  </li>
                ))}
              </ol>
            </nav>
          )}
        </aside>
        <div className="col-lg-6 col-xl-7">
          <article ref={article}>
            <DocView doc={revision.content} />
          </article>
          <hr />
          <small>
            {guide.source_url ? (
              <>
                From <a href={guide.source_url}>NAQT You Gotta Know</a>. © National Academic Quiz Tournaments, LLC.
                Reproduced unchanged, so it cannot be edited here.
              </>
            ) : (
              <>Last edited {formatDate(revision.created_at)} by {revision.author?.username ?? 'QBData'}</>
            )}
          </small>
        </div>
        <aside className="col-lg-3">
          <Comments guideId={guide.id} article={article} />
        </aside>
      </div>
    </>
  )
}

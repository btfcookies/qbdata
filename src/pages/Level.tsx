import { Link, useParams } from 'react-router'
import { fetchAll, GUIDE_COLUMNS, type GuideSummary, useLoad } from '../data'
import { supabase } from '../supabase'
import { CATEGORIES, isLevel, LEVELS } from '../taxonomy'

export function LevelPage() {
  const { level = '' } = useParams()
  const { data, error } = useLoad(
    () =>
      fetchAll<GuideSummary>((from, to) =>
        supabase.from('guides').select(GUIDE_COLUMNS).eq('level', level).order('title').order('id').range(from, to),
      ),
    level,
  )

  if (!isLevel(level)) return <p>Not found.</p>

  return (
    <>
      <div className="d-flex justify-content-between align-items-center mb-3">
        <h3 className="m-0">{LEVELS[level]}</h3>
        <Link className="btn btn-primary" to={`/new?level=${level}`}>New guide</Link>
      </div>
      {error && <div className="alert">{error}</div>}
      {data && (
        <div className="row row-cols-1 row-cols-md-2 row-cols-xl-3 g-4">
          {Object.entries(CATEGORIES).map(([category, name]) => {
            const guides = data.filter((guide) => guide.category === category)
            return (
              <div className="col" key={category}>
                <section className="card h-100">
                  <div className="card-header d-flex justify-content-between align-items-center">
                    <h5 className="m-0">{name}</h5>
                    <Link to={`/new?level=${level}&category=${category}`} aria-label={`New ${name} guide`}>
                      <i className="bi bi-plus-lg" />
                    </Link>
                  </div>
                  <div className="list-group list-group-flush">
                    {guides.map((guide) => (
                      <Link key={guide.slug} className="list-group-item list-group-item-action" to={`/g/${guide.slug}`}>
                        {guide.title}
                      </Link>
                    ))}
                    {!guides.length && <div className="list-group-item">No guides yet.</div>}
                  </div>
                </section>
              </div>
            )
          })}
        </div>
      )}
    </>
  )
}

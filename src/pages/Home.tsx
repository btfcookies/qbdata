import { Link } from 'react-router'
import { useUser } from '../auth'
import { GuideList } from '../components/GuideList'
import { countGuides, GUIDE_COLUMNS, type GuideSummary, useLoad } from '../data'
import { supabase, unwrap } from '../supabase'
import { type Level, LEVELS } from '../taxonomy'

async function loadHome() {
  const [recent, ...counts] = await Promise.all([
    unwrap<GuideSummary[]>(
      supabase.from('guides').select(GUIDE_COLUMNS).order('updated_at', { ascending: false }).limit(6),
    ),
    ...(Object.keys(LEVELS) as Level[]).map(countGuides),
  ] as const)
  return { recent, counts }
}

export function Home() {
  const user = useUser()
  const { data, error } = useLoad(loadHome, 'home')

  return (
    <>
      <p className="lead">Welcome to QBData{user ? `, ${user.username}` : ''}!</p>
      <div className="row row-cols-1 row-cols-md-3 g-4 mb-4">
        {Object.entries(LEVELS).map(([slug, name], index) => (
          <div className="col" key={slug}>
            <div className="card h-100 text-center">
              <div className="card-body">
                <h5>{name}</h5>
                <p>{data ? `${data.counts[index]} ${data.counts[index] === 1 ? 'guide' : 'guides'}` : '\u00a0'}</p>
                <Link className="btn btn-primary" to={`/level/${slug}`}>Study</Link>
              </div>
            </div>
          </div>
        ))}
      </div>
      <div className="row g-4">
        <div className="col-lg-8">
          <h5>Recently edited</h5>
          {error && <div className="alert">{error}</div>}
          {data && <GuideList guides={data.recent} />}
        </div>
        <div className="col-lg-4">
          <div className="card">
            <div className="card-body">
              <h5>Contribute</h5>
              <p>Anyone can write or fix a guide.</p>
              <Link className="btn btn-primary me-2" to="/new">New guide</Link>
              {user === null && <Link className="btn btn-outline-primary" to="/signup">Sign up</Link>}
            </div>
          </div>
        </div>
      </div>
    </>
  )
}

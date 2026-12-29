import { Link } from 'react-router'
import { formatDate, type GuideSummary } from '../data'
import { CATEGORIES, LEVELS } from '../taxonomy'

export function GuideList({ guides }: { guides: GuideSummary[] }) {
  if (!guides.length) return <p>No guides yet.</p>
  return (
    <div className="list-group">
      {guides.map((guide) => (
        <Link key={guide.slug} className="list-group-item list-group-item-action" to={`/g/${guide.slug}`}>
          <div>{guide.title}</div>
          <small className="d-flex justify-content-between gap-2">
            <span>{LEVELS[guide.level]} / {CATEGORIES[guide.category]}</span>
            <span>{formatDate(guide.updated_at)}</span>
          </small>
        </Link>
      ))}
    </div>
  )
}

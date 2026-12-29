import { Link } from 'react-router'
import type { Guide } from '../data'
import { CATEGORIES, LEVELS } from '../taxonomy'

export function GuideHeader({ guide, tab }: { guide: Guide; tab: 'read' | 'history' }) {
  const { title, level, category } = guide.revision
  return (
    <>
      <nav aria-label="breadcrumb">
        <ol className="breadcrumb mb-1">
          <li className="breadcrumb-item"><Link to={`/level/${level}`}>{LEVELS[level]}</Link></li>
          <li className="breadcrumb-item">{CATEGORIES[category]}</li>
        </ol>
      </nav>
      <h2 className="mb-3">{title}</h2>
      <ul className="nav nav-tabs mb-3">
        <li className="nav-item">
          <Link className={`nav-link${tab === 'read' ? ' active' : ''}`} to={`/g/${guide.slug}`}>Read</Link>
        </li>
        {!guide.source_url && (
          <li className="nav-item">
            <Link className="nav-link" to={`/g/${guide.slug}/edit`}>Edit</Link>
          </li>
        )}
        <li className="nav-item">
          <Link className={`nav-link${tab === 'history' ? ' active' : ''}`} to={`/g/${guide.slug}/history`}>History</Link>
        </li>
      </ul>
    </>
  )
}

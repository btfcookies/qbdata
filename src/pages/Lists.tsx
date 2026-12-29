import { useEffect, useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router'
import { GuideList } from '../components/GuideList'
import { countGuides, formatDateTime, type GuideSummary, useLoad } from '../data'
import { supabase, unwrap } from '../supabase'

export function SearchPage() {
  const [params] = useSearchParams()
  const q = params.get('q')?.trim() ?? ''
  const { data, error } = useLoad(() => unwrap<GuideSummary[]>(supabase.rpc('search_guides', { q })), q)

  return (
    <>
      <h3>Search: {q}</h3>
      {error && <div className="alert">{error}</div>}
      {data && <GuideList guides={data} />}
    </>
  )
}

interface RecentChange {
  id: number
  summary: string
  created_at: string
  guide: { slug: string; title: string }
  author: { username: string } | null
}

export function RecentPage() {
  const { data, error } = useLoad(
    () =>
      unwrap<RecentChange[]>(
        supabase
          .from('revisions')
          .select('id,summary,created_at,guide:guides!revisions_guide_id_fkey(slug,title),author:profiles(username)')
          .order('id', { ascending: false })
          .limit(100),
      ),
    'recent',
  )

  return (
    <>
      <h3>Recent changes</h3>
      {error && <div className="alert">{error}</div>}
      {data && (
        <div className="table-responsive">
          <table className="table">
            <thead>
              <tr><th>Guide</th><th>Summary</th><th>Editor</th><th>When</th></tr>
            </thead>
            <tbody>
              {data.map((change) => (
                <tr key={change.id}>
                  <td><Link to={`/g/${change.guide.slug}/history?rev=${change.id}&view=changes`}>{change.guide.title}</Link></td>
                  <td>{change.summary}</td>
                  <td>{change.author?.username ?? 'QBData'}</td>
                  <td className="text-nowrap">{formatDateTime(change.created_at)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </>
  )
}

export function RandomPage() {
  const navigate = useNavigate()
  const [message, setMessage] = useState('Loading')

  useEffect(() => {
    let stale = false
    const pick = async () => {
      const count = await countGuides()
      if (!count) return null
      const index = Math.floor(Math.random() * count)
      return unwrap<{ slug: string }>(supabase.from('guides').select('slug').order('id').range(index, index).single())
    }
    pick().then(
      (guide) => {
        if (stale) return
        if (!guide) return setMessage('No guides yet.')
        navigate(`/g/${guide.slug}`, { replace: true })
      },
      (error: Error) => !stale && setMessage(error.message),
    )
    return () => {
      stale = true
    }
  }, [navigate])

  return <p>{message}</p>
}

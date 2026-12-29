import { useCallback, useEffect, useState } from 'react'
import type { DocNode } from './doc'
import { supabase, unwrap } from './supabase'
import type { Category, Level } from './taxonomy'

export interface GuideSummary {
  slug: string
  title: string
  level: Level
  category: Category
  updated_at: string
}

export interface Revision {
  id: number
  title: string
  level: Level
  category: Category
  content: DocNode
  summary: string
  created_at: string
  author: { username: string } | null
}

export interface Guide {
  id: number
  slug: string
  /** Where a republished article came from. Such guides are read-only. */
  source_url: string | null
  revision: Revision
}

export const GUIDE_COLUMNS = 'slug,title,level,category,updated_at'
export const REVISION_COLUMNS = 'id,title,level,category,content,summary,created_at,author:profiles(username)'

const PAGE_SIZE = 1000

/** Supabase caps each response at 1000 rows; this reads every page of a query. */
export async function fetchAll<T>(page: (from: number, to: number) => Parameters<typeof unwrap>[0]): Promise<T[]> {
  const rows: T[] = []
  for (;;) {
    const batch = await unwrap<T[]>(page(rows.length, rows.length + PAGE_SIZE - 1))
    rows.push(...batch)
    if (batch.length < PAGE_SIZE) return rows
  }
}

export async function countGuides(level?: Level): Promise<number> {
  const query = supabase.from('guides').select('id', { count: 'exact', head: true })
  const { count, error } = await (level ? query.eq('level', level) : query)
  if (error) throw new Error(error.message)
  return count ?? 0
}

export async function fetchGuide(slug: string): Promise<Guide | null> {
  return unwrap<Guide | null>(
    supabase
      .from('guides')
      .select(`id,slug,source_url,revision:revisions!guides_current_revision_fkey(${REVISION_COLUMNS})`)
      .eq('slug', slug)
      .maybeSingle(),
  )
}

export interface SaveInput {
  guideId: number | null
  baseRevision: number | null
  title: string
  level: Level
  category: Category
  content: DocNode
  summary: string
}

/** Returns the guide's slug. Throws Error('edit_conflict') if the base revision is stale. */
export function saveGuide(input: SaveInput): Promise<string> {
  return unwrap<string>(
    supabase.rpc('save_guide', {
      p_guide_id: input.guideId,
      p_base_revision: input.baseRevision,
      p_title: input.title,
      p_level: input.level,
      p_category: input.category,
      p_content: input.content,
      p_summary: input.summary,
    }),
  )
}

/** Runs `load` whenever `key` changes. `reload` refetches while keeping the current data on screen. */
export function useLoad<T>(load: () => Promise<T>, key: string) {
  const [state, setState] = useState<{ key: string; data?: T; error?: string }>({ key })
  const [tick, setTick] = useState(0)

  useEffect(() => {
    let stale = false
    load().then(
      (data) => !stale && setState({ key, data }),
      (error: Error) => !stale && setState({ key, error: error.message }),
    )
    return () => {
      stale = true
    }
    // `key` identifies what `load` fetches.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, tick])

  const reload = useCallback(() => setTick((n) => n + 1), [])
  const current = state.key === key ? state : undefined
  return { data: current?.data, error: current?.error, reload }
}

export const formatDate = (iso: string) => new Date(iso).toLocaleDateString(undefined, { dateStyle: 'medium' })
export const formatDateTime = (iso: string) =>
  new Date(iso).toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' })

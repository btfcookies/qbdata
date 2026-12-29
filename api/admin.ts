/// <reference types="node" />
import { createClient } from '@supabase/supabase-js'
import { createHash, timingSafeEqual } from 'node:crypto'

export type AdminAction =
  | { action: 'check' }
  | { action: 'ban' | 'unban'; id: string }
  | { action: 'deletePage' | 'deleteComment'; id: number }

const fail = (status: number, error: string) => Response.json({ error }, { status })

/** Requires both a signed-in admin account and ADMIN_SECRET on every request. */
export async function POST(request: Request): Promise<Response> {
  const { SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, ADMIN_SECRET } = process.env
  if (!SUPABASE_URL || !SUPABASE_SERVICE_ROLE_KEY || !ADMIN_SECRET) return fail(500, 'Admin is not configured.')

  const db = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, {
    auth: { persistSession: false, autoRefreshToken: false },
  })

  // The account is checked first, so only an admin can try secrets.
  const token = request.headers.get('authorization')?.replace(/^Bearer /, '')
  const user = token ? (await db.auth.getUser(token)).data.user : null
  if (!user) return fail(401, 'Log in first.')
  const profile = await db.from('profiles').select('is_admin,banned').eq('id', user.id).maybeSingle()
  if (profile.error) return fail(500, profile.error.message)
  if (!profile.data?.is_admin || profile.data.banned) return fail(403, 'Not allowed.')

  const body = (await request.json().catch(() => null)) as (AdminAction & { secret?: unknown }) | null
  // Hashed so the constant-time comparison gets equal lengths.
  const [given, expected] = [String(body?.secret ?? ''), ADMIN_SECRET].map((value) =>
    createHash('sha256').update(value).digest(),
  )
  if (!body || !timingSafeEqual(given, expected)) return fail(403, 'Wrong secret.')

  switch (body.action) {
    case 'check':
      break
    case 'ban':
    case 'unban': {
      const { data, error } = await db
        .from('profiles')
        .update({ banned: body.action === 'ban' })
        .eq('id', body.id)
        .eq('is_admin', false)
        .select('id')
      if (error) return fail(500, error.message)
      if (!data.length) return fail(404, 'No such user, or an admin.')
      break
    }
    case 'deletePage':
    case 'deleteComment': {
      if (!Number.isSafeInteger(body.id)) return fail(400, 'Bad request.')
      // A page takes its history and comments with it; a comment takes its replies.
      const table = body.action === 'deletePage' ? 'guides' : 'comments'
      const { error } = await db.from(table).delete().eq('id', body.id)
      if (error) return fail(500, error.message)
      break
    }
    default:
      return fail(400, 'Bad request.')
  }
  return Response.json({ ok: true })
}

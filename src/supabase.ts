import { createClient } from '@supabase/supabase-js'

export const supabase = createClient(import.meta.env.VITE_SUPABASE_URL, import.meta.env.VITE_SUPABASE_ANON_KEY)

export const BANNED_EVENT = 'qbdata:banned'

/** The text to show for a database error. A refusal for being banned also raises the popup. */
export function errorText(message: string) {
  if (message !== 'banned') return message
  window.dispatchEvent(new Event(BANNED_EVENT))
  return 'Your account is banned.'
}

/** Resolves a Supabase query to its data, or throws its error. */
export async function unwrap<T>(query: PromiseLike<{ data: unknown; error: { message: string } | null }>): Promise<T> {
  const { data, error } = await query
  if (error) throw new Error(errorText(error.message))
  return data as T
}

import type { Session } from '@supabase/supabase-js'
import { createContext, type ReactNode, useContext, useEffect, useState } from 'react'
import { errorText, supabase } from './supabase'

// Accounts are username + password. Supabase Auth needs an email, so one is derived from
// the username; no mail is ever sent ("Confirm email" must be off in the Supabase project).
// Supabase rejects domains that do not resolve. This one is the site's own and takes no mail.
const EMAIL_DOMAIN = 'qbdata.vercel.app'
export const USERNAME_PATTERN = '[A-Za-z0-9_]{3,20}'

export interface User {
  id: string
  username: string
}

// undefined while the stored session is being read, null when signed out.
const AuthContext = createContext<User | null | undefined>(undefined)

export const useUser = () => useContext(AuthContext)

const toUser = (session: Session | null): User | null =>
  session?.user.email ? { id: session.user.id, username: session.user.email.split('@')[0] } : null

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null | undefined>(undefined)

  useEffect(() => {
    const { data } = supabase.auth.onAuthStateChange((_event, session) => setUser(toUser(session)))
    return () => data.subscription.unsubscribe()
  }, [])

  return <AuthContext.Provider value={user}>{children}</AuthContext.Provider>
}

const emailFor = (username: string) => `${username.toLowerCase()}@${EMAIL_DOMAIN}`

const TOO_MANY = 'Too many tries. Wait a minute.'

export async function logIn(username: string, password: string) {
  const { error } = await supabase.auth.signInWithPassword({ email: emailFor(username), password })
  if (!error) return
  if (error.status === 429) throw new Error(TOO_MANY)
  // validation_failed: what was typed does not even form an address.
  const wrong = error.code === 'invalid_credentials' || error.code === 'validation_failed'
  throw new Error(wrong ? 'Wrong username or password.' : error.message)
}

export async function signUp(username: string, password: string) {
  const { data, error } = await supabase.auth.signUp({ email: emailFor(username), password })
  if (error) {
    if (error.status === 429) throw new Error(TOO_MANY)
    if (error.code === 'user_already_exists') throw new Error('That username is taken.')
    // The database refused the new profile (reserved name, or lost a race for it). supabase-js
    // drops the error code on a 500, so only the message identifies this.
    const refused = error.message === 'Database error saving new user'
    throw new Error(refused ? 'That username is not available.' : error.message)
  }
  if (!data.session) throw new Error('Server setup: turn off "Confirm email" in Supabase Auth.')
}

// An RPC, because Auth only changes an email after mail to the new address is confirmed.
export async function changeUsername(username: string) {
  const { error } = await supabase.rpc('change_username', { p_username: username })
  if (error) {
    if (error.code === '23514') throw new Error('That username is not available.')
    throw new Error(error.code === '23505' ? 'That username is taken.' : errorText(error.message))
  }
  // The signed-in username is read from the session's email.
  const { error: refreshError } = await supabase.auth.refreshSession()
  if (refreshError) throw new Error(refreshError.message)
}

export async function changePassword(password: string) {
  const { error } = await supabase.auth.updateUser({ password })
  if (error) {
    throw new Error(error.code === 'reauthentication_needed' ? 'Log out, log in again, then retry.' : error.message)
  }
}

export const logOut = () => supabase.auth.signOut()

import type { Session } from '@supabase/supabase-js'
import { createContext, type ReactNode, useContext, useEffect, useState } from 'react'
import { supabase } from './supabase'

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

export async function logIn(username: string, password: string) {
  const { error } = await supabase.auth.signInWithPassword({ email: emailFor(username), password })
  if (error) {
    throw new Error(error.code === 'invalid_credentials' ? 'Wrong username or password.' : error.message)
  }
}

export async function signUp(username: string, password: string) {
  const { data, error } = await supabase.auth.signUp({ email: emailFor(username), password })
  if (error) {
    throw new Error(error.code === 'user_already_exists' ? 'That username is taken.' : error.message)
  }
  if (!data.session) throw new Error('Server setup: turn off "Confirm email" in Supabase Auth.')
}

export const logOut = () => supabase.auth.signOut()

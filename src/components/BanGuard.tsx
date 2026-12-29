import { useEffect, useState } from 'react'
import { useLocation } from 'react-router'
import { logOut, useUser } from '../auth'
import { BANNED_EVENT, supabase } from '../supabase'

/** Signs a banned account out and says why. The database refuses its writes regardless. */
export function BanGuard() {
  const id = useUser()?.id
  const { pathname } = useLocation()
  const [banned, setBanned] = useState(false)

  useEffect(() => {
    if (!id) return
    // A check outlived by a page change or sign-out must not reopen a popup already dismissed.
    let stale = false
    const check = async () => {
      const { data } = await supabase.from('profiles').select('banned').eq('id', id).maybeSingle()
      if (stale || !data?.banned) return
      stale = true
      setBanned(true)
      await logOut()
    }
    void check()
    window.addEventListener('focus', check)
    window.addEventListener(BANNED_EVENT, check)
    return () => {
      stale = true
      window.removeEventListener('focus', check)
      window.removeEventListener(BANNED_EVENT, check)
    }
  }, [id, pathname])

  if (!banned) return null
  return (
    <dialog className="popup" ref={(node) => node?.showModal()} onClose={() => setBanned(false)}>
      <p>Your account is banned.</p>
      <form method="dialog">
        <button className="btn btn-primary">OK</button>
      </form>
    </dialog>
  )
}

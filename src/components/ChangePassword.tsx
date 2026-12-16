import { useState, type FormEvent } from 'react'
import { supabase } from '../lib/supabase'
import { useAuth } from '../lib/auth'
import { saveLogin } from '../lib/credentials'

/** Set a new password. `forced` is the first-sign-in screen; otherwise it's the panel on the Me tab. */
export default function ChangePassword({ forced }: { forced?: boolean }) {
  const { session } = useAuth()
  const email = session?.user.email ?? ''
  const [pw, setPw] = useState('')
  const [pw2, setPw2] = useState('')
  const [busy, setBusy] = useState(false)
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null)

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    if (pw.length < 8) return setMsg({ ok: false, text: 'Use at least 8 characters.' })
    if (pw !== pw2) return setMsg({ ok: false, text: 'The two passwords don’t match.' })
    setBusy(true)
    const { error } = await supabase.auth.updateUser({ password: pw, data: { must_change_password: false } })
    setBusy(false)
    if (error) {
      const same = /different from the old/i.test(error.message)
      return setMsg({ ok: false, text: same ? 'Choose a different password from the tour password.' : error.message })
    }
    await saveLogin(email, pw)
    setPw('')
    setPw2('')
    setMsg({ ok: true, text: 'Password updated.' })
  }

  const form = (
    <form className={forced ? 'welcome-card form' : 'panel form'} onSubmit={submit} method="post" action="#" autoComplete="on">
      {/* Lets password managers attach the new password to this account. */}
      <input type="email" name="email" autoComplete="username" value={email} readOnly hidden />
      {forced ? (
        <>
          <p className="eyebrow">One more step</p>
          <h1>Choose your password</h1>
          <p className="muted">You signed in with the shared tour password. Pick your own so only you can get into your account.</p>
        </>
      ) : (
        <h2 className="h-sm">Change password</h2>
      )}
      <label htmlFor="npw">New password</label>
      <input id="npw" name="new-password" type="password" autoComplete="new-password" required minLength={8} value={pw} onChange={e => setPw(e.target.value)} />
      <label htmlFor="npw2">Type it again</label>
      <input id="npw2" name="confirm-password" type="password" autoComplete="new-password" required minLength={8} value={pw2} onChange={e => setPw2(e.target.value)} />
      {msg && <p className={msg.ok ? 'muted small' : 'error'} role="status">{msg.text}</p>}
      <button className="btn primary" disabled={busy}>{busy ? 'Saving…' : forced ? 'Save and continue' : 'Update password'}</button>
      {forced && <button type="button" className="btn ghost" onClick={() => supabase.auth.signOut()}>Sign out</button>}
    </form>
  )
  return forced ? <div className="welcome">{form}</div> : form
}

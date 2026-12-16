import { useState, type FormEvent } from 'react'
import { supabase } from '../lib/supabase'
import { trip } from '../data/itinerary'

export default function SignIn() {
  const [email, setEmail] = useState('')
  const [code, setCode] = useState('')
  const [sent, setSent] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const standalone =
    window.matchMedia('(display-mode: standalone)').matches || (navigator as { standalone?: boolean }).standalone === true

  const send = async (e: FormEvent) => {
    e.preventDefault()
    setBusy(true)
    setError(null)
    const { error } = await supabase.auth.signInWithOtp({
      email: email.trim(),
      options: { emailRedirectTo: window.location.origin },
    })
    setBusy(false)
    if (error) setError(error.message)
    else setSent(true)
  }

  const verify = async (e: FormEvent) => {
    e.preventDefault()
    setBusy(true)
    setError(null)
    const { error } = await supabase.auth.verifyOtp({ email: email.trim(), token: code.trim(), type: 'email' })
    setBusy(false)
    if (error) setError(error.message)
  }

  return (
    <div className="signin" style={{ backgroundImage: `url(${trip.cover})` }}>
      <div className="signin-card">
        <p className="eyebrow">{trip.status} · {trip.dates}</p>
        <h1>
          Philippines<br />
          <em>golf tour</em>
        </h1>

        {!sent ? (
          <form onSubmit={send}>
            <label htmlFor="email">Sign in with your email</label>
            <input id="email" type="email" inputMode="email" autoComplete="email" required placeholder="you@example.com"
              value={email} onChange={e => setEmail(e.target.value)} />
            <button className="btn primary" disabled={busy}>{busy ? 'Sending…' : 'Email me a sign-in code'}</button>
          </form>
        ) : (
          <form onSubmit={verify}>
            <p className="muted">
              We’ve emailed a code to <b>{email}</b>. Type it below.
              {standalone && ' Don’t tap the link in the email: it opens your browser instead of this app.'}
            </p>
            <label htmlFor="code">Sign-in code</label>
            <input id="code" autoFocus inputMode="numeric" autoComplete="one-time-code" pattern="[0-9]{6,10}" required
              placeholder="123456" value={code} onChange={e => setCode(e.target.value)} />
            <button className="btn primary" disabled={busy}>{busy ? 'Checking…' : 'Sign in'}</button>
            <button type="button" className="btn ghost" onClick={() => { setSent(false); setCode('') }}>
              Use a different email
            </button>
          </form>
        )}
        {error && <p className="error" role="alert">{error}</p>}
      </div>
    </div>
  )
}

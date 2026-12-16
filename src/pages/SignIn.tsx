import { useState, type FormEvent } from 'react'
import { supabase } from '../lib/supabase'
import { trip } from '../data/itinerary'
import { saveLogin } from '../lib/credentials'

export default function SignIn() {
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    setBusy(true)
    setError(null)
    const creds = { email: email.trim().toLowerCase(), password }
    try {
      const first = await supabase.auth.signInWithPassword(creds)
      if (!first.error) {
        await saveLogin(creds.email, creds.password)
        return
      }

      // Not a member yet? Joining with the tour password creates the account.
      const res = await fetch('/api/join', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify(creds),
      })
      const out = await res.json().catch(() => ({}))
      if (!res.ok) {
        setError(
          out.error === 'already_member'
            ? 'That email is already a member, so use your own password. Forgotten it? Ask the tour admin to reset it.'
            : out.error === 'wrong_password'
              ? 'Email or password is incorrect.'
              : out.error ?? 'Something went wrong.',
        )
        return
      }
      const second = await supabase.auth.signInWithPassword(creds)
      if (second.error) setError(second.error.message)
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="signin" style={{ backgroundImage: `url(${trip.cover})` }}>
      <div className="signin-card">
        <p className="eyebrow">{trip.status} · {trip.dates}</p>
        <h1>
          Philippines<br />
          <em>golf tour</em>
        </h1>

        <form onSubmit={submit} method="post" action="#" autoComplete="on">
          <label htmlFor="email">Email</label>
          <input id="email" name="email" type="email" inputMode="email" autoComplete="username" required placeholder="you@example.com"
            value={email} onChange={e => setEmail(e.target.value)} />
          <label htmlFor="password">Password</label>
          <input id="password" name="password" type="password" autoComplete="current-password" required
            value={password} onChange={e => setPassword(e.target.value)} />
          <button className="btn primary" disabled={busy}>{busy ? 'Signing in…' : 'Sign in'}</button>
        </form>
        <p className="muted small signin-help">
          First time? Use your email and the tour password from the group chat. You’ll choose your own password next.
          Forgotten it? Ask the tour admin to reset it.
        </p>
        {error && <p className="error" role="alert">{error}</p>}
      </div>
    </div>
  )
}

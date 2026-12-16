import { useState, type FormEvent } from 'react'
import { supabase } from '../lib/supabase'
import { useAuth } from '../lib/auth'
import { useMembers } from '../lib/members'

const SKIP_KEY = 'welcome-skipped'

/** True when the signed-in member still has the default name or no handicap. */
export function useNeedsWelcome() {
  const { session } = useAuth()
  const { me } = useMembers()
  if (!me || !session) return false
  if (sessionStorage.getItem(SKIP_KEY) === me.id) return false
  const defaultName = (session.user.email ?? '').split('@')[0]
  return !me.display_name.trim() || me.display_name === defaultName || me.handicap_index == null
}

export default function Welcome() {
  const { session } = useAuth()
  const { me, refresh } = useMembers()
  const defaultName = (session?.user.email ?? '').split('@')[0]
  const [name, setName] = useState(me && me.display_name !== defaultName ? me.display_name : '')
  const [hcp, setHcp] = useState(me?.handicap_index?.toString() ?? '')
  const [city, setCity] = useState(me?.home_city ?? '')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const save = async (e: FormEvent) => {
    e.preventDefault()
    setBusy(true)
    const { error } = await supabase
      .from('profiles')
      .update({
        display_name: name.trim(),
        handicap_index: Number(hcp),
        home_city: city || null,
        updated_at: new Date().toISOString(),
      })
      .eq('id', session!.user.id)
    setBusy(false)
    if (error) setError(error.message)
    else refresh()
  }

  const skip = () => {
    sessionStorage.setItem(SKIP_KEY, me!.id)
    refresh()
  }

  return (
    <div className="welcome">
      <form className="welcome-card form" onSubmit={save}>
        <p className="eyebrow">Welcome to the tour</p>
        <h1>Who’s this?</h1>
        <p className="muted">Your name shows in the chat and on the leaderboard. Your handicap sets your shots on the scorecard.</p>

        <label htmlFor="w-name">Your name</label>
        <input id="w-name" required maxLength={40} autoComplete="name" placeholder="e.g. Dave Smith" value={name}
          onChange={e => setName(e.target.value)} />

        <label htmlFor="w-hcp">Handicap index</label>
        <input id="w-hcp" required type="number" inputMode="decimal" step="0.1" min="-10" max="54" placeholder="e.g. 14.2"
          value={hcp} onChange={e => setHcp(e.target.value)} />
        <p className="muted small">No official handicap? Put your best guess — an admin can change it later.</p>

        <label htmlFor="w-city">Flying from</label>
        <select id="w-city" value={city} onChange={e => setCity(e.target.value)}>
          <option value="">—</option>
          <option value="BNE">Brisbane</option>
          <option value="PER">Perth</option>
          <option value="India">India</option>
          <option value="Other">Other</option>
        </select>

        {error && <p className="error" role="alert">{error}</p>}
        <button className="btn primary" disabled={busy}>{busy ? 'Saving…' : 'Let’s go'}</button>
        <button type="button" className="btn ghost" onClick={skip}>Later</button>
      </form>
    </div>
  )
}

/** Inline "set handicap" for the scorecard when a player has none. Shown to that player and to admins. */
export function QuickHandicap({ playerId }: { playerId: string }) {
  const { session } = useAuth()
  const { me, refresh } = useMembers()
  const [hcp, setHcp] = useState('')
  const [error, setError] = useState<string | null>(null)
  const canEdit = playerId === session?.user.id || Boolean(me?.is_admin)

  if (!canEdit) return <p className="muted small">This player has no handicap yet, so no shots are given. They can add it on their Me tab.</p>

  const save = async (e: FormEvent) => {
    e.preventDefault()
    const { error } = await supabase
      .from('profiles')
      .update({ handicap_index: Number(hcp), updated_at: new Date().toISOString() })
      .eq('id', playerId)
    if (error) setError(error.message)
    else refresh()
  }

  return (
    <form className="panel quickhcp" onSubmit={save}>
      <label htmlFor="q-hcp">No handicap set — enter it to get shots:</label>
      <div className="row gap">
        <input id="q-hcp" required type="number" inputMode="decimal" step="0.1" min="-10" max="54" placeholder="Index"
          value={hcp} onChange={e => setHcp(e.target.value)} />
        <button className="btn primary sm">Save</button>
      </div>
      {error && <p className="error">{error}</p>}
    </form>
  )
}

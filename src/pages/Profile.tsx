import { useEffect, useState, type FormEvent } from 'react'
import { Link } from 'react-router-dom'
import { supabase } from '../lib/supabase'
import { useAuth } from '../lib/auth'
import { useMembers, nameOf, colorOf, initials } from '../lib/members'
import PushToggle from '../components/PushToggle'
import ChangePassword from '../components/ChangePassword'

export default function Profile() {
  const { session } = useAuth()
  const { me, members, refresh } = useMembers()
  const [name, setName] = useState('')
  const [hcp, setHcp] = useState('')
  const [city, setCity] = useState('')
  const [saved, setSaved] = useState<string | null>(null)

  useEffect(() => {
    if (!me) return
    setName(me.display_name)
    setHcp(me.handicap_index?.toString() ?? '')
    setCity(me.home_city ?? '')
  }, [me?.id])

  const save = async (e: FormEvent) => {
    e.preventDefault()
    const idx = hcp.trim() === '' ? null : Number(hcp)
    const { error } = await supabase
      .from('profiles')
      .update({ display_name: name.trim(), handicap_index: idx, home_city: city || null, updated_at: new Date().toISOString() })
      .eq('id', session!.user.id)
    setSaved(error ? error.message : 'Saved')
    refresh()
  }

  return (
    <div className="page">
      <header className="pagehead"><h1>My profile</h1></header>
      <form className="panel form" onSubmit={save}>
        <label htmlFor="name">Display name</label>
        <input id="name" required maxLength={40} value={name} onChange={e => setName(e.target.value)} />
        <label htmlFor="hcp">Handicap index</label>
        <input id="hcp" inputMode="decimal" type="number" step="0.1" min="-10" max="54" placeholder="e.g. 14.2"
          value={hcp} onChange={e => setHcp(e.target.value)} />
        <label htmlFor="city">Flying from</label>
        <select id="city" value={city} onChange={e => setCity(e.target.value)}>
          <option value="">—</option>
          <option value="BNE">Brisbane</option>
          <option value="PER">Perth</option>
          <option value="India">India</option>
          <option value="Other">Other</option>
        </select>
        <button className="btn primary">Save</button>
        {saved && <p className="muted" role="status">{saved}</p>}
      </form>

      <PushToggle />

      <ChangePassword />

      <section className="panel">
        <h2 className="h-sm">The touring party</h2>
        <ul className="people">
          {members.map(m => (
            <li key={m.id}>
              <span className="avatar" style={{ background: colorOf(m.id) }}>{initials(m)}</span>
              <span className="grow">{nameOf(m)}{m.is_admin ? <small className="badge">Admin</small> : null}{m.home_city ? <small className="muted"> · {m.home_city}</small> : null}</span>
              <span className="hcp">{m.handicap_index ?? '–'}</span>
            </li>
          ))}
        </ul>
      </section>

      {me?.is_admin && <Link className="btn ghost" to="/admin">Admin: manage members</Link>}

      <p className="muted small">Signed in as {session?.user.email}</p>
      <button className="btn ghost" onClick={() => supabase.auth.signOut()}>Sign out</button>
    </div>
  )
}

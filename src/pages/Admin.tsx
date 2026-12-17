import { useEffect, useState, type FormEvent } from 'react'
import { Icon } from '../components/Icon'
import { Link } from 'react-router-dom'
import { supabase, type Message, type Profile } from '../lib/supabase'
import { useAuth } from '../lib/auth'
import { useMembers, nameOf, colorOf, initials } from '../lib/members'

async function callAdmin(path: string, body: unknown) {
  const { data } = await supabase.auth.getSession()
  const res = await fetch(`/api/admin/${path}`, {
    method: 'POST',
    headers: { 'content-type': 'application/json', authorization: `Bearer ${data.session?.access_token ?? ''}` },
    body: JSON.stringify(body),
  })
  const out = await res.json().catch(() => ({ error: `Server error (${res.status})` }))
  if (!res.ok) throw new Error(out.error ?? `Server error (${res.status})`)
}

export default function Admin() {
  const { session } = useAuth()
  const { me, members, byId, refresh } = useMembers()
  const [status, setStatus] = useState<string | null>(null)
  const [email, setEmail] = useState('')
  const [messages, setMessages] = useState<Message[]>([])

  useEffect(() => {
    supabase
      .from('messages')
      .select('*')
      .order('created_at', { ascending: false })
      .limit(30)
      .then(({ data }) => data && setMessages(data as Message[]))
  }, [])

  if (!me) return <div className="page"><p className="muted">Loading…</p></div>
  if (!me.is_admin)
    return (
      <div className="page">
        <header className="pagehead"><h1>Admin</h1></header>
        <p className="panel">This screen is for tour admins only.</p>
        <Link className="btn ghost" to="/me">Back</Link>
      </div>
    )

  const addMember = async (e: FormEvent) => {
    e.preventDefault()
    setStatus('Adding…')
    try {
      await callAdmin('add-member', { email: email.trim() })
      setStatus(`${email.trim()} added. They sign in with the tour password and choose their own.`)
      setEmail('')
    } catch (err) {
      setStatus((err as Error).message)
    }
  }

  const removeMember = async (p: Profile) => {
    if (!confirm(`Remove ${nameOf(p)} from the tour? This deletes their account, messages and scores.`)) return
    setStatus(`Removing ${nameOf(p)}…`)
    try {
      await callAdmin('remove-member', { userId: p.id })
      setStatus(`${nameOf(p)} removed.`)
      refresh()
    } catch (err) {
      setStatus((err as Error).message)
    }
  }

  const resetPassword = async (p: Profile) => {
    if (!confirm(`Reset ${nameOf(p)}’s password to the tour password? They’ll choose a new one when they next sign in.`)) return
    setStatus(`Resetting ${nameOf(p)}…`)
    try {
      await callAdmin('reset-password', { userId: p.id })
      setStatus(`${nameOf(p)} can now sign in with the tour password.`)
    } catch (err) {
      setStatus((err as Error).message)
    }
  }

  const deleteMessage = async (m: Message) => {
    if (!confirm('Delete this message for everyone?')) return
    const { error } = await supabase.from('messages').delete().eq('id', m.id)
    if (error) setStatus(error.message)
    else setMessages(ms => ms.filter(x => x.id !== m.id))
  }

  return (
    <div className="page">
      <header className="pagehead"><h1>Admin</h1></header>
      {status && <p className="panel small" role="status">{status}</p>}

      <Link className="btn primary" to="/tee-times/1"><Icon name="flag" size={20} />Set tee times &amp; groups</Link>

      <form className="panel form" onSubmit={addMember}>
        <h2 className="h-sm">Add a member</h2>
        <label htmlFor="inv">Their email</label>
        <input id="inv" type="email" inputMode="email" required placeholder="mate@example.com"
          value={email} onChange={e => setEmail(e.target.value)} />
        <button className="btn primary">Add member</button>
        <p className="muted small">Anyone with the tour password can also join themselves from the sign-in screen.</p>
      </form>

      <section className="panel">
        <h2 className="h-sm">Members ({members.length})</h2>
        <div className="adminlist">
          {members.map(m => (
            <MemberRow key={m.id} p={m} isMe={m.id === session!.user.id} onSaved={refresh}
              onRemove={() => removeMember(m)} onReset={() => resetPassword(m)} onStatus={setStatus} />
          ))}
        </div>
        <p className="muted small">To fix someone’s score, open Scores and pick them from the player list.</p>
      </section>

      <section className="panel">
        <h2 className="h-sm">Recent chat messages</h2>
        {messages.length === 0 ? (
          <p className="muted">No messages.</p>
        ) : (
          <ul className="people">
            {messages.map(m => (
              <li key={m.id}>
                <span className="avatar sm" style={{ background: colorOf(m.user_id) }}>{initials(byId[m.user_id])}</span>
                <span className="grow clip">
                  <small className="muted">{nameOf(byId[m.user_id])} · {new Date(m.created_at).toLocaleString([], { dateStyle: 'short', timeStyle: 'short' })}</small>
                  <br />{m.body ?? 'Shared location'}
                </span>
                <button className="btn sm ghost" onClick={() => deleteMessage(m)} aria-label="Delete message">Delete</button>
              </li>
            ))}
          </ul>
        )}
      </section>
      <Link className="btn ghost" to="/me">Back</Link>
    </div>
  )
}

function MemberRow(props: { p: Profile; isMe: boolean; onSaved: () => void; onRemove: () => void; onReset: () => void; onStatus: (s: string) => void }) {
  const { p, isMe, onSaved, onRemove, onReset, onStatus } = props
  const [name, setName] = useState(p.display_name)
  const [hcp, setHcp] = useState(p.handicap_index?.toString() ?? '')
  const dirty = name !== p.display_name || hcp !== (p.handicap_index?.toString() ?? '')

  const save = async () => {
    const { error } = await supabase
      .from('profiles')
      .update({ display_name: name.trim(), handicap_index: hcp.trim() === '' ? null : Number(hcp), updated_at: new Date().toISOString() })
      .eq('id', p.id)
    onStatus(error ? error.message : `Saved ${name.trim()}.`)
    onSaved()
  }

  return (
    <div className="adminrow">
      <span className="avatar" style={{ background: colorOf(p.id) }}>{initials(p)}</span>
      <input aria-label="Name" value={name} maxLength={40} onChange={e => setName(e.target.value)} />
      <input aria-label="Handicap index" className="hcpin" type="number" inputMode="decimal" step="0.1" min="-10" max="54"
        placeholder="HCP" value={hcp} onChange={e => setHcp(e.target.value)} />
      <div className="adminactions">
        {p.is_admin && <small className="badge">Admin</small>}
        <button className="btn sm primary" disabled={!dirty} onClick={save}>Save</button>
        {!isMe && <button className="btn sm ghost" onClick={onReset}>Reset password</button>}
        {!isMe && <button className="btn sm ghost danger" onClick={onRemove}>Remove</button>}
      </div>
    </div>
  )
}

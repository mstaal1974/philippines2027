import { useEffect, useRef, useState, type FormEvent } from 'react'
import { supabase, type Message } from '../lib/supabase'
import { useAuth } from '../lib/auth'
import { useMembers, nameOf, colorOf, initials } from '../lib/members'
import { getPosition, staticMapUrl, pinUrl, directionsUrl } from '../lib/geo'
import { Icon } from '../components/Icon'
import { notify } from '../lib/push'
import { Link } from 'react-router-dom'
import { usePolls } from '../lib/polls'
import PollCard from '../components/PollCard'

export default function Chat() {
  const { session } = useAuth()
  const { byId, me: myProfile } = useMembers()
  const isAdmin = Boolean(myProfile?.is_admin)
  const polls = usePolls()
  const [messages, setMessages] = useState<Message[]>([])
  const [loaded, setLoaded] = useState(false)
  const [text, setText] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const endRef = useRef<HTMLDivElement>(null)
  const me = session!.user.id

  useEffect(() => {
    supabase
      .from('messages')
      .select('*')
      .order('created_at', { ascending: false })
      .limit(200)
      .then(({ data }) => {
        if (data) setMessages(m => {
          const older = (data as Message[]).reverse()
          return [...older, ...m.filter(x => !older.some(o => o.id === x.id))]
        })
        setLoaded(true)
      })

    const ch = supabase
      .channel('messages')
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'messages' }, p =>
        setMessages(m => (m.some(x => x.id === (p.new as Message).id) ? m : [...m, p.new as Message])),
      )
      .on('postgres_changes', { event: 'DELETE', schema: 'public', table: 'messages' }, p =>
        setMessages(m => m.filter(x => x.id !== (p.old as Message).id)),
      )
      .subscribe()
    return () => {
      supabase.removeChannel(ch)
    }
  }, [])

  useEffect(() => {
    endRef.current?.scrollIntoView({ block: 'end' })
  }, [messages.length])

  const post = async (row: Partial<Message>) => {
    const { data, error } = await supabase.from('messages').insert(row).select().single()
    if (error) throw error
    setMessages(m => (m.some(x => x.id === data.id) ? m : [...m, data as Message]))
    notify({ type: 'message', messageId: data.id }).catch(() => {}) // best effort
  }

  const send = async (e: FormEvent) => {
    e.preventDefault()
    const body = text.trim()
    if (!body) return
    setText('')
    try {
      await post({ body })
    } catch (err) {
      setText(body)
      setError((err as Error).message)
    }
  }

  const sendLocation = async () => {
    setBusy(true)
    setError(null)
    try {
      const pos = await getPosition()
      await post({ lat: pos.coords.latitude, lng: pos.coords.longitude, body: text.trim() || null })
      setText('')
    } catch (err) {
      setError((err as Error).message)
    } finally {
      setBusy(false)
    }
  }

  const remove = async (id: number) => {
    if (!confirm('Delete this message?')) return
    await supabase.from('messages').delete().eq('id', id)
    setMessages(m => m.filter(x => x.id !== id))
  }

  let lastDay = ''
  return (
    <div className="chat">
      <header className="pagehead"><h1>Group chat</h1></header>
      <div className="msgs" aria-live="polite">
        {!loaded && <div className="loading"><span className="spinner" /></div>}
        {loaded && messages.length === 0 && <p className="empty muted">No messages yet. Say g’day 👋</p>}
        {messages.map(m => {
          const mine = m.user_id === me
          const who = byId[m.user_id]
          const d = new Date(m.created_at)
          const day = d.toDateString()
          const sep = day !== lastDay
          lastDay = day
          return (
            <div key={m.id}>
              {sep && <div className="daysep">{d.toLocaleDateString(undefined, { weekday: 'short', day: 'numeric', month: 'short' })}</div>}
              <div className={`msg ${mine ? 'mine' : ''}`}>
                <span className="avatar sm" style={{ background: colorOf(m.user_id) }}>{initials(who)}</span>
                <div className="bubble" onDoubleClick={() => (mine || isAdmin) && remove(m.id)}>
                  <b className="who" style={{ color: colorOf(m.user_id) }}>{nameOf(who)}</b>
                  {m.poll_id != null && <PollCard pollId={m.poll_id} api={polls} compact />}
                  {m.lat != null && m.lng != null && <LocationCard lat={m.lat} lng={m.lng} />}
                  {m.body && <p>{m.body}</p>}
                  <time>{d.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })}</time>
                </div>
              </div>
            </div>
          )
        })}
        <div ref={endRef} />
      </div>
      {error && <p className="error chat-error" role="alert" onClick={() => setError(null)}>{error}</p>}
      <form className="composer" onSubmit={send}>
        <button type="button" className="iconbtn" onClick={sendLocation} disabled={busy} aria-label="Send my location">
          {busy ? <span className="spinner sm" /> : <Icon name="locate" />}
        </button>
        <Link className="iconbtn" to="/polls" aria-label="Create a poll">📊</Link>
        <input aria-label="Message" placeholder="Message the group" value={text} maxLength={2000}
          onChange={e => setText(e.target.value)} enterKeyHint="send" />
        <button className="iconbtn accent" aria-label="Send" disabled={!text.trim()}><Icon name="send" /></button>
      </form>
    </div>
  )
}

function LocationCard({ lat, lng }: { lat: number; lng: number }) {
  const img = staticMapUrl(lat, lng, 300, 160)
  return (
    <div className="loccard">
      <a href={pinUrl(lat, lng)} target="_blank" rel="noreferrer">
        {img ? <img src={img} alt="Shared location on a map" loading="lazy" /> : <div className="locph"><Icon name="pin" size={32} /></div>}
      </a>
      <div className="locactions">
        <span>📍 Shared location</span>
        <a href={directionsUrl(lat, lng)} target="_blank" rel="noreferrer">Directions</a>
      </div>
    </div>
  )
}

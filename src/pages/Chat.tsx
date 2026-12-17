import { useEffect, useRef, useState, type FormEvent, type ReactNode, type UIEvent } from 'react'
import { supabase, type Message } from '../lib/supabase'
import { useAuth } from '../lib/auth'
import { useMembers, nameOf, colorOf, initials } from '../lib/members'
import { getPosition, staticMapUrl, pinUrl, directionsUrl } from '../lib/geo'
import { Icon } from '../components/Icon'
import { notify } from '../lib/push'
import { Link } from 'react-router-dom'
import { usePolls } from '../lib/polls'
import PollCard from '../components/PollCard'
import { useLongPress } from '../lib/useLongPress'
import { markChatRead } from '../lib/unread'
import { Skeleton } from '../components/Skeleton'
import { EmojiPicker } from '../components/EmojiPicker'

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
  const atBottom = useRef(true)
  const [newBelow, setNewBelow] = useState(0)
  const [actionFor, setActionFor] = useState<Message | null>(null)
  const [emojiOpen, setEmojiOpen] = useState(false)
  const inputRef = useRef<HTMLInputElement>(null)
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

  // Follow new messages only when you're already at the bottom (or sent it yourself);
  // otherwise leave your place alone and offer a "new messages" button.
  const lastMsg = messages[messages.length - 1]
  useEffect(() => {
    if (!lastMsg) return
    if (atBottom.current || lastMsg.user_id === me) {
      endRef.current?.scrollIntoView({ block: 'end' })
      setNewBelow(0)
    } else setNewBelow(n => n + 1)
  }, [lastMsg?.id])

  // Everything up to the newest message has been seen, which clears the Chat tab badge.
  useEffect(() => {
    if (lastMsg && newBelow === 0) markChatRead(lastMsg.created_at)
  }, [lastMsg?.id, newBelow])

  const onScroll = (e: UIEvent<HTMLDivElement>) => {
    const el = e.currentTarget
    atBottom.current = el.scrollHeight - el.scrollTop - el.clientHeight < 80
    if (atBottom.current) setNewBelow(0)
  }
  const jumpToEnd = () => {
    endRef.current?.scrollIntoView({ block: 'end', behavior: 'smooth' })
    setNewBelow(0)
  }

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
    setEmojiOpen(false)
    try {
      await post({ body })
    } catch (err) {
      setText(body)
      setError((err as Error).message)
    }
  }

  /** Puts the emoji where the cursor is (or at the end), and keeps the cursor after it. */
  const addEmoji = (e: string) => {
    const el = inputRef.current
    const at = el && document.activeElement === el ? [el.selectionStart ?? text.length, el.selectionEnd ?? text.length] : [text.length, text.length]
    const next = (text.slice(0, at[0]) + e + text.slice(at[1])).slice(0, 2000)
    setText(next)
    if (el && document.activeElement === el) {
      const pos = at[0] + e.length
      requestAnimationFrame(() => el.setSelectionRange(pos, pos))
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
    setActionFor(null)
    const { error } = await supabase.from('messages').delete().eq('id', id)
    if (error) return setError(error.message)
    setMessages(m => m.filter(x => x.id !== id))
  }

  const copy = async (body: string) => {
    setActionFor(null)
    try {
      await navigator.clipboard.writeText(body)
    } catch {
      setError('Couldn’t copy on this device.')
    }
  }

  let lastDay = ''
  return (
    <div className="chat">
      <header className="pagehead"><h1>Group chat</h1></header>
      <div className="msgs" aria-live="polite" onScroll={onScroll}>
        {!loaded && <Skeleton rows={5} label="Loading messages" />}
        {loaded && messages.length === 0 && <p className="empty muted">No messages yet. Say g’day.</p>}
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
                <Bubble onHold={m.body || mine || isAdmin ? () => setActionFor(m) : null}>
                  <b className="who">{nameOf(who)}</b>
                  {m.poll_id != null && <PollCard pollId={m.poll_id} api={polls} compact />}
                  {m.lat != null && m.lng != null && <LocationCard lat={m.lat} lng={m.lng} />}
                  {m.body && <p>{m.body}</p>}
                  <time>{d.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })}</time>
                </Bubble>
              </div>
            </div>
          )
        })}
        <div ref={endRef} />
      </div>
      {newBelow > 0 && (
        <button className="newbelow" onClick={jumpToEnd}>
          {newBelow} new message{newBelow === 1 ? '' : 's'} <Icon name="down" size={16} />
        </button>
      )}
      {actionFor && (
        <div className="sheet-backdrop" onClick={() => setActionFor(null)} onKeyDown={e => e.key === 'Escape' && setActionFor(null)}>
          <div className="sheet" role="dialog" aria-label="Message actions" onClick={e => e.stopPropagation()}>
            {actionFor.body && (
              <button className="btn" autoFocus onClick={() => copy(actionFor.body!)}>Copy text</button>
            )}
            {(actionFor.user_id === me || isAdmin) && (
              <button className="btn danger" autoFocus={!actionFor.body} onClick={() => remove(actionFor.id)}>Delete message</button>
            )}
            <button className="btn ghost" onClick={() => setActionFor(null)}>Cancel</button>
          </div>
        </div>
      )}
      {error && <p className="error chat-error" role="alert" onClick={() => setError(null)}>{error}</p>}
      <form className="composer" onSubmit={send}>
        <button type="button" className="iconbtn" onClick={sendLocation} disabled={busy} aria-label="Send my location">
          {busy ? <span className="spinner sm" /> : <Icon name="locate" />}
        </button>
        <Link className="iconbtn" to="/polls" aria-label="Create a poll"><Icon name="poll" /></Link>
        <div className="msgbox">
          <input ref={inputRef} aria-label="Message" placeholder="Message the group" value={text} maxLength={2000}
            onChange={e => setText(e.target.value)} enterKeyHint="send" />
          <button type="button" className="emojibtn" data-emoji-toggle aria-label="Add an emoji" aria-expanded={emojiOpen}
            onMouseDown={e => e.preventDefault()} onClick={() => setEmojiOpen(o => !o)}>
            <Icon name="smile" size={22} />
          </button>
          {emojiOpen && <EmojiPicker onPick={addEmoji} onClose={() => setEmojiOpen(false)} />}
        </div>
        <button className="iconbtn accent" aria-label="Send" disabled={!text.trim()}><Icon name="send" /></button>
      </form>
    </div>
  )
}

/** A message bubble. Press and hold (right-click, or Enter when focused) opens its actions. */
function Bubble({ onHold, children }: { onHold: (() => void) | null; children: ReactNode }) {
  const hold = useLongPress(onHold)
  return (
    <div className={`bubble ${onHold ? 'holdable' : ''}`} {...hold.handlers}
      tabIndex={onHold ? 0 : undefined}
      onKeyDown={e => {
        if (onHold && e.target === e.currentTarget && (e.key === 'Enter' || e.key === 'ContextMenu')) onHold()
      }}>
      {children}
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
        <span className="row" style={{ gap: 6 }}><Icon name="pin" size={16} />Shared location</span>
        <a href={directionsUrl(lat, lng)} target="_blank" rel="noreferrer">Directions</a>
      </div>
    </div>
  )
}

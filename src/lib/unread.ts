import { useEffect, useRef, useState } from 'react'
import { supabase, type Message } from './supabase'

/** Unread chat messages, counted from the newest message this phone has shown in the chat. */
const STORE = 'chat-last-read'
const listeners = new Set<() => void>()

function lastRead() {
  let v = localStorage.getItem(STORE)
  if (!v) {
    v = new Date().toISOString() // first visit: start from now, not the whole history
    localStorage.setItem(STORE, v)
  }
  return v
}

/** Called by the chat screen with the newest message it is showing. */
export function markChatRead(createdAt: string) {
  if (createdAt <= lastRead()) return
  localStorage.setItem(STORE, createdAt)
  listeners.forEach(l => l())
}

export function useUnreadCount(me: string, onChat: boolean) {
  const [count, setCount] = useState(0)
  const onChatRef = useRef(onChat)
  onChatRef.current = onChat

  useEffect(() => {
    let alive = true
    const recount = () =>
      supabase
        .from('messages')
        .select('id', { count: 'exact', head: true })
        .gt('created_at', lastRead())
        .neq('user_id', me)
        .then(({ count }) => alive && setCount(count ?? 0))
    recount()
    listeners.add(recount)

    const ch = supabase
      .channel('unread')
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'messages' }, p => {
        if ((p.new as Message).user_id !== me && !onChatRef.current) setCount(c => c + 1)
      })
      .subscribe()
    // Catch up after the phone wakes the app.
    const wake = () => document.visibilityState === 'visible' && recount()
    document.addEventListener('visibilitychange', wake)
    return () => {
      alive = false
      listeners.delete(recount)
      supabase.removeChannel(ch)
      document.removeEventListener('visibilitychange', wake)
    }
  }, [me])

  const shown = onChat ? 0 : count
  useEffect(() => {
    const nav = navigator as Navigator & { setAppBadge?: (n: number) => Promise<void>; clearAppBadge?: () => Promise<void> }
    if (shown > 0) nav.setAppBadge?.(shown).catch(() => {})
    else nav.clearAppBadge?.().catch(() => {})
  }, [shown])

  return shown
}

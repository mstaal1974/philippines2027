import { useCallback, useEffect, useState } from 'react'
import { supabase } from './supabase'

/**
 * Scores are saved on this phone first, then sent to the server.
 * Anything that fails to send (weak signal on the course) stays queued here
 * and is retried until it goes through, so no score is lost.
 */
export type ScoreRow = {
  player_id: string
  round_no: number
  hole: number
  strokes: number | null
  entered_by: string
  updated_at: string
}

const STORE = 'pending-scores'
const rowKey = (r: Pick<ScoreRow, 'player_id' | 'round_no' | 'hole'>) => `${r.player_id}:${r.round_no}:${r.hole}`
const listeners = new Set<() => void>()

function read(): Record<string, ScoreRow> {
  try {
    return JSON.parse(localStorage.getItem(STORE) ?? '{}')
  } catch {
    return {}
  }
}
function write(q: Record<string, ScoreRow>) {
  localStorage.setItem(STORE, JSON.stringify(q))
  listeners.forEach(l => l())
}

export function pendingScores(): ScoreRow[] {
  return Object.values(read())
}

/** Drop rows from the queue unless they were changed again while being sent. */
function settle(sent: ScoreRow[]) {
  const q = read()
  for (const r of sent) {
    const k = rowKey(r)
    if (q[k]?.updated_at === r.updated_at) delete q[k]
  }
  write(q)
}

let flushing: Promise<boolean> | null = null

/** Send every queued score. Resolves true when the queue is empty afterwards. */
export function flushScores(): Promise<boolean> {
  if (flushing) return flushing
  flushing = (async () => {
    // Keep going while sends succeed, so scores entered mid-send go straight out too.
    for (;;) {
      const rows = pendingScores()
      if (rows.length === 0) return true
      const { error } = await supabase.from('scores').upsert(rows)
      if (error) return false
      settle(rows)
    }
  })().finally(() => {
    flushing = null
  })
  return flushing
}

/** Queue a score and try to send it right away. */
export async function saveScore(row: ScoreRow): Promise<boolean> {
  write({ ...read(), [rowKey(row)]: row })
  return flushScores()
}

/** How many scores are still waiting to sync. Retries while any are waiting. */
export function usePendingScores() {
  const [count, setCount] = useState(() => pendingScores().length)

  useEffect(() => {
    const update = () => setCount(pendingScores().length)
    listeners.add(update)
    window.addEventListener('storage', update)
    return () => {
      listeners.delete(update)
      window.removeEventListener('storage', update)
    }
  }, [])

  useEffect(() => {
    if (count === 0) return
    const retry = () => void flushScores()
    window.addEventListener('online', retry)
    const id = window.setInterval(retry, 15000)
    return () => {
      window.removeEventListener('online', retry)
      window.clearInterval(id)
    }
  }, [count > 0])

  const retryNow = useCallback(() => flushScores(), [])
  return { count, retryNow }
}

import { useEffect, useState } from 'react'
import { supabase } from './supabase'

export type TeeTime = {
  round_no: number
  group_no: number
  tee_time: string | null // 'HH:MM:SS'
  start_hole: number
  notes: string | null
}
export type Pairing = { round_no: number; player_id: string; group_no: number }

export type Group = TeeTime & { players: string[] }

export function useTeeSheet() {
  const [teeTimes, setTeeTimes] = useState<TeeTime[]>([])
  const [pairings, setPairings] = useState<Pairing[]>([])
  const [loaded, setLoaded] = useState(false)

  const load = async () => {
    const [t, p] = await Promise.all([
      supabase.from('tee_times').select('round_no, group_no, tee_time, start_hole, notes'),
      supabase.from('pairings').select('round_no, player_id, group_no'),
    ])
    // Before 0003 is run these tables don't exist: just show no tee times.
    setTeeTimes((t.data as TeeTime[] | null) ?? [])
    setPairings((p.data as Pairing[] | null) ?? [])
    setLoaded(true)
  }

  useEffect(() => {
    load()
    const ch = supabase
      .channel(`teesheet-${Math.random().toString(36).slice(2)}`)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'tee_times' }, load)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'pairings' }, load)
      .subscribe()
    return () => {
      supabase.removeChannel(ch)
    }
  }, [])

  const groups = (roundNo: number): Group[] =>
    teeTimes
      .filter(t => t.round_no === roundNo)
      .sort((a, b) => a.group_no - b.group_no)
      .map(t => ({
        ...t,
        players: pairings.filter(p => p.round_no === roundNo && p.group_no === t.group_no).map(p => p.player_id),
      }))

  const groupOf = (roundNo: number, playerId: string): Group | null =>
    groups(roundNo).find(g => g.players.includes(playerId)) ?? null

  return { loaded, groups, groupOf, reload: load }
}

export function fmtTeeTime(t: string | null) {
  if (!t) return 'Time TBC'
  const [h, m] = t.split(':').map(Number)
  const ampm = h >= 12 ? 'pm' : 'am'
  return `${((h + 11) % 12) + 1}:${String(m).padStart(2, '0')} ${ampm}`
}

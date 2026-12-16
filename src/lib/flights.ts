import { useEffect, useState } from 'react'
import { supabase } from './supabase'

export type Flight = {
  id: number
  user_id: string
  direction: 'out' | 'return' | 'other'
  airline: string | null
  flight_no: string
  from_code: string
  to_code: string
  depart_date: string
  depart_time: string | null
  arrive_date: string | null
  arrive_time: string | null
  notes: string | null
}

export const normFlightNo = (s: string) => s.replace(/\s+/g, '').toUpperCase()

export function useFlights() {
  const [flights, setFlights] = useState<Flight[]>([])
  const [loaded, setLoaded] = useState(false)

  const load = async () => {
    const { data } = await supabase.from('flights').select('*').order('depart_date').order('depart_time')
    setFlights((data as Flight[] | null) ?? [])
    setLoaded(true)
  }

  useEffect(() => {
    load()
    const ch = supabase
      .channel(`flights-${Math.random().toString(36).slice(2)}`)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'flights' }, load)
      .subscribe()
    return () => {
      supabase.removeChannel(ch)
    }
  }, [])

  return { flights, loaded, reload: load }
}

export function fmtTime(t: string | null) {
  if (!t) return '–'
  const [h, m] = t.split(':').map(Number)
  return `${((h + 11) % 12) + 1}:${String(m).padStart(2, '0')} ${h >= 12 ? 'pm' : 'am'}`
}

export function fmtDate(d: string | null) {
  if (!d) return ''
  return new Date(`${d}T00:00:00`).toLocaleDateString(undefined, { weekday: 'short', day: 'numeric', month: 'short' })
}

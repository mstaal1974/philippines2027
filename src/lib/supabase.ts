import { createClient } from '@supabase/supabase-js'

declare const __SUPABASE_URL__: string
declare const __SUPABASE_ANON_KEY__: string

// Resolved at build time in vite.config.ts from VITE_*, NEXT_PUBLIC_* or SUPABASE_* names.
const url = __SUPABASE_URL__ || undefined
const key = __SUPABASE_ANON_KEY__ || undefined

export const supabaseConfigured = Boolean(url && key)

export const supabase = createClient(url ?? 'http://localhost:54321', key ?? 'missing-key', {
  auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true },
})

export type Profile = {
  id: string
  display_name: string
  handicap_index: number | null
  home_city: string | null
  is_admin: boolean
}

export type Message = {
  id: number
  user_id: string
  body: string | null
  lat: number | null
  lng: number | null
  poll_id?: number | null
  created_at: string
}

export type Score = {
  player_id: string
  round_no: number
  hole: number
  strokes: number | null
}

export type Location = {
  user_id: string
  lat: number
  lng: number
  accuracy: number | null
  updated_at: string
}

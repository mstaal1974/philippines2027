import { createContext, useContext, useEffect, useState, type ReactNode } from 'react'
import { supabase, type Profile } from './supabase'
import { useAuth } from './auth'

type Members = { members: Profile[]; byId: Record<string, Profile>; me: Profile | null; loaded: boolean; refresh: () => void }
const MembersContext = createContext<Members>({ members: [], byId: {}, me: null, loaded: false, refresh: () => {} })

export function MembersProvider({ children }: { children: ReactNode }) {
  const { session } = useAuth()
  const [members, setMembers] = useState<Profile[]>([])
  const [loaded, setLoaded] = useState(false)

  const refresh = async () => {
    let res: { data: unknown[] | null; error: unknown } = await supabase
      .from('profiles')
      .select('id, display_name, handicap_index, home_city, is_admin')
      .order('display_name')
    // Before 0002_admin.sql is run there is no is_admin column: load without it.
    if (res.error) res = await supabase.from('profiles').select('id, display_name, handicap_index, home_city').order('display_name')
    if (res.data) setMembers((res.data as Profile[]).map(p => ({ ...p, is_admin: Boolean(p.is_admin) })))
    setLoaded(true)
  }

  useEffect(() => {
    if (!session) return
    refresh()
    const ch = supabase
      .channel('profiles')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'profiles' }, refresh)
      .subscribe()
    return () => {
      supabase.removeChannel(ch)
    }
  }, [session?.user.id])

  const byId = Object.fromEntries(members.map(m => [m.id, m]))
  const me = session ? byId[session.user.id] ?? null : null
  return <MembersContext.Provider value={{ members, byId, me, loaded, refresh }}>{children}</MembersContext.Provider>
}

export const useMembers = () => useContext(MembersContext)

export const nameOf = (p?: Profile | null) => p?.display_name?.trim() || 'Someone'
export const initials = (p?: Profile | null) =>
  nameOf(p)
    .split(/\s+/)
    .map(s => s[0])
    .join('')
    .slice(0, 2)
    .toUpperCase()

const palette = ['#ff6a3d', '#f4b740', '#4fc3a1', '#5aa9e6', '#c084fc', '#f472b6', '#a3e635', '#fb7185']
export const colorOf = (id: string) => palette[[...id].reduce((a, c) => a + c.charCodeAt(0), 0) % palette.length]

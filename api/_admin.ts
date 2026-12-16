import { createClient, type SupabaseClient } from '@supabase/supabase-js'

/**
 * Shared guards for Vercel functions.
 * Needs SUPABASE_SERVICE_ROLE_KEY in Vercel's environment variables (never
 * expose it with a VITE_ or NEXT_PUBLIC_ prefix: that would ship it to every browser).
 */
export type Caller = { admin: SupabaseClient; callerId: string; isAdmin: boolean }

export async function requireMember(request: Request): Promise<Caller | Response> {
  const url = process.env.SUPABASE_URL ?? process.env.NEXT_PUBLIC_SUPABASE_URL ?? process.env.VITE_SUPABASE_URL
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY
  if (!url || !serviceKey) return json({ error: 'Server is missing SUPABASE_SERVICE_ROLE_KEY.' }, 500)

  const token = request.headers.get('authorization')?.replace(/^Bearer\s+/i, '')
  if (!token) return json({ error: 'Not signed in.' }, 401)

  const admin = createClient(url, serviceKey, { auth: { persistSession: false, autoRefreshToken: false } })
  const { data: userData, error } = await admin.auth.getUser(token)
  if (error || !userData.user) return json({ error: 'Not signed in.' }, 401)

  const { data: profile } = await admin.from('profiles').select('is_admin').eq('id', userData.user.id).single()
  return { admin, callerId: userData.user.id, isAdmin: Boolean(profile?.is_admin) }
}

export async function requireAdmin(request: Request): Promise<Caller | Response> {
  const caller = await requireMember(request)
  if (caller instanceof Response) return caller
  if (!caller.isAdmin) return json({ error: 'Admins only.' }, 403)
  return caller
}

export const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } })

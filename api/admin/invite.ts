import { requireAdmin, json } from '../_admin.js'

// POST { email } — sends a Supabase invite email (works even with sign-ups off).
export async function POST(request: Request) {
  const auth = await requireAdmin(request)
  if (auth instanceof Response) return auth

  const { email } = (await request.json().catch(() => ({}))) as { email?: string }
  if (!email || !/^\S+@\S+\.\S+$/.test(email)) return json({ error: 'A valid email is required.' }, 400)

  const redirectTo = request.headers.get('origin') ?? undefined
  const { error } = await auth.admin.auth.admin.inviteUserByEmail(email.trim(), { redirectTo })
  if (error) return json({ error: error.message }, 400)
  return json({ ok: true })
}

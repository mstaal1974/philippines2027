import { requireAdmin, createMember, joinPassword, isEmail, json } from '../_admin.js'

// POST { email } — add a member. They sign in with the tour password and must change it.
export async function POST(request: Request) {
  const auth = await requireAdmin(request)
  if (auth instanceof Response) return auth
  if (!joinPassword()) return json({ error: 'Server is missing TOUR_JOIN_PASSWORD.' }, 500)

  const { email } = (await request.json().catch(() => ({}))) as { email?: unknown }
  if (!isEmail(email)) return json({ error: 'A valid email is required.' }, 400)

  const { error } = await createMember(auth.admin, email.trim().toLowerCase())
  if (error) return json({ error: /already|registered|exists/i.test(error.message) ? 'That email is already a member.' : error.message }, 400)
  return json({ ok: true })
}

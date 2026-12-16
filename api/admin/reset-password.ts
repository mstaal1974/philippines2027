import { requireAdmin, joinPassword, json } from '../_admin.js'

// POST { userId } — set a member's password back to the tour password; they must change it on next sign-in.
export async function POST(request: Request) {
  const auth = await requireAdmin(request)
  if (auth instanceof Response) return auth
  if (!joinPassword()) return json({ error: 'Server is missing TOUR_JOIN_PASSWORD.' }, 500)

  const { userId } = (await request.json().catch(() => ({}))) as { userId?: string }
  if (!userId) return json({ error: 'userId is required.' }, 400)

  const { data: existing, error: getErr } = await auth.admin.auth.admin.getUserById(userId)
  if (getErr || !existing.user) return json({ error: 'Member not found.' }, 404)

  const { error } = await auth.admin.auth.admin.updateUserById(userId, {
    password: joinPassword(),
    user_metadata: { ...existing.user.user_metadata, must_change_password: true },
  })
  if (error) return json({ error: error.message }, 400)
  return json({ ok: true })
}

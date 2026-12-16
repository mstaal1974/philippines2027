import { requireAdmin, json } from '../_admin.js'

// POST { userId } — deletes the member's account. Their profile, messages,
// scores and shared location are removed with it (on delete cascade).
export async function POST(request: Request) {
  const auth = await requireAdmin(request)
  if (auth instanceof Response) return auth

  const { userId } = (await request.json().catch(() => ({}))) as { userId?: string }
  if (!userId) return json({ error: 'userId is required.' }, 400)
  if (userId === auth.callerId) return json({ error: 'You can’t remove yourself.' }, 400)

  const { error } = await auth.admin.auth.admin.deleteUser(userId)
  if (error) return json({ error: error.message }, 400)
  return json({ ok: true })
}

import { serviceClient, joinPassword, createMember, isEmail, slow, json } from './_admin.js'

/**
 * POST { email, password } — join the tour with the shared tour password.
 * Creates the account (sign-ups are otherwise off in Supabase); the app then
 * signs in with the tour password and forces a password change.
 */
export async function POST(request: Request) {
  const admin = serviceClient()
  const tourPassword = joinPassword()
  if (!admin || !tourPassword) return json({ error: 'Joining isn’t set up yet (server is missing TOUR_JOIN_PASSWORD).' }, 500)

  const { email, password } = (await request.json().catch(() => ({}))) as { email?: unknown; password?: unknown }
  if (!isEmail(email)) return json({ error: 'Enter a valid email address.' }, 400)
  if (password !== tourPassword) {
    await slow()
    return json({ error: 'wrong_password' }, 401)
  }

  const { error } = await createMember(admin, email.trim().toLowerCase())
  if (error) {
    // Already a member: their password is no longer the tour password.
    if (/already|registered|exists/i.test(error.message)) return json({ error: 'already_member' }, 409)
    return json({ error: error.message }, 400)
  }
  return json({ ok: true })
}

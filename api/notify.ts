import webpush from 'web-push'
import { requireMember, json, type Caller } from './_admin.js'

type Payload = { title: string; body: string; url: string; tag?: string }
type Sub = { endpoint: string; user_id: string; p256dh: string; auth: string }

/**
 * POST { type: 'message', messageId }  — any member, for their own new chat message.
 * POST { type: 'teetimes', round }     — admins, after publishing a round's tee sheet.
 * Responds { sent } with the number of devices notified.
 */
export async function POST(request: Request) {
  const caller = await requireMember(request)
  if (caller instanceof Response) return caller

  const pub = process.env.VAPID_PUBLIC_KEY
  const priv = process.env.VAPID_PRIVATE_KEY
  if (!pub || !priv) return json({ error: 'Server is missing VAPID_PUBLIC_KEY / VAPID_PRIVATE_KEY.' }, 500)
  const origin = request.headers.get('origin') ?? 'https://example.com'
  webpush.setVapidDetails(process.env.VAPID_SUBJECT ?? origin, pub, priv)

  const body = (await request.json().catch(() => ({}))) as { type?: string; messageId?: number; round?: number }

  if (body.type === 'message') return json({ sent: await notifyMessage(caller, Number(body.messageId)) })
  if (body.type === 'teetimes') {
    if (!caller.isAdmin) return json({ error: 'Admins only.' }, 403)
    const round = Number(body.round)
    if (![1, 2, 3].includes(round)) return json({ error: 'round must be 1–3.' }, 400)
    return json({ sent: await notifyTeeTimes(caller, round) })
  }
  return json({ error: 'Unknown notification type.' }, 400)
}

async function notifyMessage({ admin, callerId }: Caller, messageId: number) {
  const { data: msg } = await admin.from('messages').select('id, user_id, body, lat, poll_id').eq('id', messageId).single()
  if (!msg || msg.user_id !== callerId) return 0 // only notify about your own messages
  const { data: sender } = await admin.from('profiles').select('display_name').eq('id', callerId).single()
  let text = msg.body ?? (msg.lat != null ? '📍 Shared their location' : '')
  if (msg.poll_id != null) {
    const { data: poll } = await admin.from('polls').select('question').eq('id', msg.poll_id).single()
    text = `📊 New poll: ${poll?.question ?? ''}`
  }
  const subs = await subscriptions(admin, s => s.user_id !== callerId)
  return send(admin, subs, () => ({
    title: sender?.display_name || 'Golf tour',
    body: text.length > 140 ? text.slice(0, 137) + '…' : text,
    url: '/chat',
    tag: 'chat',
  }))
}

async function notifyTeeTimes({ admin }: Caller, round: number) {
  const [{ data: times }, { data: pairs }] = await Promise.all([
    admin.from('tee_times').select('group_no, tee_time, start_hole').eq('round_no', round),
    admin.from('pairings').select('player_id, group_no').eq('round_no', round),
  ])
  const groupOf = new Map((pairs ?? []).map(p => [p.player_id as string, p.group_no as number]))
  const timeOf = new Map((times ?? []).map(t => [t.group_no as number, t]))
  const subs = await subscriptions(admin, () => true)
  return send(admin, subs, s => {
    const g = groupOf.get(s.user_id)
    const t = g != null ? timeOf.get(g) : undefined
    return {
      title: `Round ${round} tee times are out ⛳`,
      body: t ? `You’re in group ${g}, ${fmt(t.tee_time)} off hole ${t.start_hole}.` : 'Check the tee sheet for your group.',
      url: `/tee-times/${round}`,
      tag: `teetimes-${round}`,
    }
  })
}

async function subscriptions(admin: Caller['admin'], keep: (s: Sub) => boolean) {
  const { data } = await admin.from('push_subscriptions').select('endpoint, user_id, p256dh, auth')
  return ((data as Sub[] | null) ?? []).filter(keep)
}

async function send(admin: Caller['admin'], subs: Sub[], payload: (s: Sub) => Payload) {
  let sent = 0
  await Promise.all(
    subs.map(async s => {
      try {
        await webpush.sendNotification(
          { endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } },
          JSON.stringify(payload(s)),
          { TTL: 60 * 60 * 12 },
        )
        sent++
      } catch (e) {
        const code = (e as { statusCode?: number }).statusCode
        // The device unsubscribed or the subscription expired: forget it.
        if (code === 404 || code === 410) await admin.from('push_subscriptions').delete().eq('endpoint', s.endpoint)
      }
    }),
  )
  return sent
}

function fmt(t: string | null) {
  if (!t) return 'time TBC'
  const [h, m] = t.split(':').map(Number)
  return `${((h + 11) % 12) + 1}:${String(m).padStart(2, '0')} ${h >= 12 ? 'pm' : 'am'}`
}

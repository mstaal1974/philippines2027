import { useAuth } from '../lib/auth'
import { useMembers, nameOf } from '../lib/members'
import { supabase } from '../lib/supabase'
import type { PollsApi } from '../lib/polls'

export default function PollCard({ pollId, api, compact }: { pollId: number; api: PollsApi; compact?: boolean }) {
  const { session } = useAuth()
  const { me, byId } = useMembers()
  const uid = session!.user.id
  const poll = api.polls.find(p => p.id === pollId)
  if (!poll) return <div className="pollcard muted small">{api.loaded ? 'Poll removed.' : 'Loading poll…'}</div>

  const opts = api.options.filter(o => o.poll_id === poll.id)
  const votes = api.votes.filter(v => v.poll_id === poll.id)
  const voters = new Set(votes.map(v => v.user_id)).size
  const max = Math.max(1, ...opts.map(o => votes.filter(v => v.option_id === o.id).length))
  const canManage = poll.created_by === uid || Boolean(me?.is_admin)

  return (
    <div className={`pollcard ${compact ? 'compact' : ''}`}>
      <b className="pollq">📊 {poll.question}</b>
      <small className="muted">
        {poll.closed ? 'Closed' : poll.multi ? 'Pick any' : 'Pick one'} · {voters} voted
      </small>
      <ul>
        {opts.map(o => {
          const n = votes.filter(v => v.option_id === o.id)
          const mine = n.some(v => v.user_id === uid)
          const lead = n.length === max && n.length > 0
          return (
            <li key={o.id}>
              <button className={`pollopt ${mine ? 'mine' : ''} ${lead ? 'lead' : ''}`} disabled={poll.closed}
                onClick={() => api.vote(poll, o.id, uid)} aria-pressed={mine}>
                <i style={{ width: `${(n.length / max) * 100}%` }} />
                <span className="grow">{mine ? '✓ ' : ''}{o.label}</span>
                <b>{n.length}</b>
              </button>
              {!compact && n.length > 0 && (
                <small className="muted voters">{n.map(v => nameOf(byId[v.user_id]).split(' ')[0]).join(', ')}</small>
              )}
            </li>
          )
        })}
      </ul>
      {!compact && canManage && (
        <div className="row gap">
          <button className="btn sm ghost" onClick={() => supabase.from('polls').update({ closed: !poll.closed }).eq('id', poll.id).then(api.reload)}>
            {poll.closed ? 'Reopen' : 'Close poll'}
          </button>
          <button className="btn sm ghost danger" onClick={() => confirm('Delete this poll?') && supabase.from('polls').delete().eq('id', poll.id).then(api.reload)}>
            Delete
          </button>
        </div>
      )}
    </div>
  )
}

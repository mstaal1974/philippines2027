import { useState } from 'react'
import { Icon } from '../components/Icon'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { supabase } from '../lib/supabase'
import { useAuth } from '../lib/auth'
import { useMembers, nameOf, colorOf, initials } from '../lib/members'
import { useTeeSheet, fmtTeeTime, type Group } from '../lib/teesheet'
import { rounds } from '../data/courses'
import { notify } from '../lib/push'
import { BackLink } from '../components/BackLink'

const MAX_IN_GROUP = 4

export default function TeeTimes() {
  const params = useParams()
  const nav = useNavigate()
  const roundNo = Math.min(3, Math.max(1, Number(params.round) || 1))
  const round = rounds[roundNo - 1]
  const { session } = useAuth()
  const { me, members, byId } = useMembers()
  const sheet = useTeeSheet()
  const [status, setStatus] = useState<string | null>(null)
  const isAdmin = Boolean(me?.is_admin)
  const groups = sheet.groups(roundNo)
  const assigned = new Set(groups.flatMap(g => g.players))
  const unassigned = members.filter(m => !assigned.has(m.id))

  const run = async (p: PromiseLike<{ error: { message: string } | null }>) => {
    const { error } = await p
    if (error) setStatus(error.message)
    else sheet.reload()
  }

  const addGroup = () => {
    const next = Math.max(0, ...groups.map(g => g.group_no)) + 1
    const last = groups[groups.length - 1]?.tee_time
    run(supabase.from('tee_times').insert({ round_no: roundNo, group_no: next, tee_time: last ? addMinutes(last, 10) : null }))
  }

  const sendNotice = async () => {
    setStatus('Sending…')
    try {
      const n = await notify({ type: 'teetimes', round: roundNo })
      setStatus(`Tee times sent to ${n} device${n === 1 ? '' : 's'}.`)
    } catch (e) {
      setStatus((e as Error).message)
    }
  }

  return (
    <div className="page">
      <BackLink />
      <header className="pagehead">
        <h1>Tee times</h1>
      </header>
      <div className="seg">
        {rounds.map(r => (
          <button key={r.no} className={r.no === roundNo ? 'on' : ''} onClick={() => nav(`/tee-times/${r.no}`)}>
            R{r.no}<small>{r.date}</small>
          </button>
        ))}
      </div>
      <div className="panel coursehead">
        <b>{round.course.name}</b>
        <span className="muted">{round.course.layout} · {round.date}</span>
      </div>

      {status && <p className="panel small" role="status">{status}</p>}

      {sheet.loaded && groups.length === 0 && (
        <p className="empty muted">{isAdmin ? 'No groups yet. Add the first one below.' : 'Tee times haven’t been set for this round yet.'}</p>
      )}

      {groups.map(g =>
        isAdmin ? (
          <EditGroup key={g.group_no} g={g} roundNo={roundNo} unassigned={unassigned} run={run} />
        ) : (
          <div key={g.group_no} className={`panel teegroup ${g.players.includes(session!.user.id) ? 'mine' : ''}`}>
            <div className="teehead">
              <b>Group {g.group_no}</b>
              <span className="teetime">{fmtTeeTime(g.tee_time)}</span>
            </div>
            <small className="muted">Starts hole {g.start_hole}{g.notes ? ` · ${g.notes}` : ''}</small>
            <ul className="people">
              {g.players.map(id => (
                <li key={id}>
                  <span className="avatar sm" style={{ background: colorOf(id) }}>{initials(byId[id])}</span>
                  <span className="grow">{nameOf(byId[id])}</span>
                  <span className="hcp">{byId[id]?.handicap_index ?? '–'}</span>
                </li>
              ))}
            </ul>
          </div>
        ),
      )}

      {isAdmin && (
        <div className="row gap">
          <button className="btn primary" onClick={addGroup}>Add group</button>
          {groups.length > 0 && <button className="btn ghost" onClick={sendNotice}><Icon name="bell" size={20} />Notify everyone</button>}
        </div>
      )}
      {isAdmin && unassigned.length > 0 && groups.length > 0 && (
        <p className="muted small">Not in a group yet: {unassigned.map(m => nameOf(m)).join(', ')}</p>
      )}
      <Link className="btn ghost" to={`/scores/${roundNo}`}>Go to R{roundNo} scorecard</Link>
    </div>
  )
}

function EditGroup(props: {
  g: Group
  roundNo: number
  unassigned: ReturnType<typeof useMembers>['members']
  run: (p: PromiseLike<{ error: { message: string } | null }>) => void
}) {
  const { g, roundNo, unassigned, run } = props
  const { byId } = useMembers()
  const where = { round_no: roundNo, group_no: g.group_no }
  const update = (patch: Record<string, unknown>) =>
    run(supabase.from('tee_times').update({ ...patch, updated_at: new Date().toISOString() }).match(where))

  return (
    <div className="panel teegroup">
      <div className="teehead">
        <b>Group {g.group_no}</b>
        <button className="link danger-link" onClick={() => confirm(`Delete group ${g.group_no}?`) && run(supabase.from('tee_times').delete().match(where))}>
          Delete
        </button>
      </div>
      <div className="teeedit">
        <label>
          Tee time
          <input type="time" defaultValue={g.tee_time?.slice(0, 5) ?? ''} onBlur={e => update({ tee_time: e.target.value || null })} />
        </label>
        <label>
          Start
          <select value={g.start_hole} onChange={e => update({ start_hole: Number(e.target.value) })}>
            <option value={1}>Hole 1</option>
            <option value={10}>Hole 10</option>
          </select>
        </label>
      </div>
      <input placeholder="Notes (e.g. carts, caddies)" defaultValue={g.notes ?? ''} onBlur={e => update({ notes: e.target.value || null })} />
      <ul className="people">
        {g.players.map(id => (
          <li key={id}>
            <span className="avatar sm" style={{ background: colorOf(id) }}>{initials(byId[id])}</span>
            <span className="grow">{nameOf(byId[id])}</span>
            <button className="btn sm ghost" onClick={() => run(supabase.from('pairings').delete().match({ round_no: roundNo, player_id: id }))}>
              Remove
            </button>
          </li>
        ))}
      </ul>
      {g.players.length < MAX_IN_GROUP && unassigned.length > 0 && (
        <select value="" aria-label={`Add player to group ${g.group_no}`}
          onChange={e => e.target.value && run(supabase.from('pairings').insert({ round_no: roundNo, group_no: g.group_no, player_id: e.target.value }))}>
          <option value="">+ Add player…</option>
          {unassigned.map(m => <option key={m.id} value={m.id}>{nameOf(m)}</option>)}
        </select>
      )}
    </div>
  )
}

function addMinutes(t: string, mins: number) {
  const [h, m] = t.split(':').map(Number)
  const total = (h * 60 + m + mins) % (24 * 60)
  return `${String(Math.floor(total / 60)).padStart(2, '0')}:${String(total % 60).padStart(2, '0')}`
}

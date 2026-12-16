import { useEffect, useMemo, useRef, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { supabase, type Score } from '../lib/supabase'
import { useAuth } from '../lib/auth'
import { useMembers, nameOf, colorOf, initials } from '../lib/members'
import { rounds } from '../data/courses'
import { courseHandicap, strokesOnHole, cardTotals, stablefordPoints } from '../lib/handicap'
import { Icon } from '../components/Icon'
import { QuickHandicap } from '../components/Welcome'
import { useTeeSheet, fmtTeeTime, type Group } from '../lib/teesheet'
import { days } from '../data/itinerary'
import { manilaToday } from '../components/Today'
import { saveScore, pendingScores, usePendingScores } from '../lib/scoreQueue'

type Grid = Record<string, (number | null)[]> // key `${player}:${round}` → 18 holes

const key = (p: string, r: number) => `${p}:${r}`
const empty = () => Array<number | null>(18).fill(null)

export default function Scorecard() {
  const { session } = useAuth()
  const { members, byId } = useMembers()
  const params = useParams()
  const nav = useNavigate()
  const tab = params.round === 'board' ? 'board' : params.round ? Math.min(3, Math.max(1, Number(params.round) || 1)) : defaultTab()
  const [grid, setGrid] = useState<Grid>({})
  const [playerId, setPlayerId] = useState(session!.user.id)
  const [hole, setHole] = useState(0)
  const [loaded, setLoaded] = useState(false)
  const pending = usePendingScores()
  const sheet = useTeeSheet()
  const myGroup = tab === 'board' ? null : sheet.groupOf(tab, session!.user.id)
  const [mode, setMode] = useState<'group' | 'card'>('group')
  const groupMode = Boolean(myGroup) && mode === 'group'

  // Groups starting on the back nine open on hole 10 until the first score goes in.
  useEffect(() => {
    if (!myGroup || tab === 'board') return
    const started = myGroup.players.some(p => (grid[key(p, tab)] ?? []).some(s => s != null))
    if (!started) setHole(myGroup.start_hole - 1)
  }, [myGroup?.group_no, myGroup?.start_hole, tab])

  useEffect(() => {
    const apply = (rows: Score[]) =>
      setGrid(g => {
        const next = { ...g }
        for (const s of rows) {
          const k = key(s.player_id, s.round_no)
          const arr = [...(next[k] ?? empty())]
          arr[s.hole - 1] = s.strokes
          next[k] = arr
        }
        return next
      })

    supabase
      .from('scores')
      .select('player_id, round_no, hole, strokes')
      .then(({ data }) => {
        // Scores still waiting to sync on this phone are newer than the server's copy.
        apply([...((data as Score[] | null) ?? []), ...(pendingScores() as Score[])])
        setLoaded(true)
      })
    const ch = supabase
      .channel('scores')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'scores' }, p => {
        if (p.eventType === 'DELETE') {
          const o = p.old as Score
          if (o.player_id) apply([{ ...o, strokes: null }])
        } else apply([p.new as Score])
      })
      .subscribe()
    return () => {
      supabase.removeChannel(ch)
    }
  }, [])

  const setStrokes = async (pid: string, roundNo: number, h: number, strokes: number | null) => {
    const k = key(pid, roundNo)
    setGrid(g => {
      const arr = [...(g[k] ?? empty())]
      arr[h] = strokes
      return { ...g, [k]: arr }
    })
    await saveScore({
      player_id: pid,
      round_no: roundNo,
      hole: h + 1,
      strokes,
      entered_by: session!.user.id,
      updated_at: new Date().toISOString(),
    })
  }

  return (
    <div className="page scores">
      <header className="pagehead"><h1>Scorecard</h1></header>
      <div className="seg" role="tablist">
        {rounds.map(r => (
          <button key={r.no} role="tab" aria-selected={tab === r.no} className={tab === r.no ? 'on' : ''}
            onClick={() => nav(`/scores/${r.no}`)}>
            R{r.no}<small>{r.date}</small>
          </button>
        ))}
        <button role="tab" aria-selected={tab === 'board'} className={tab === 'board' ? 'on' : ''}
          onClick={() => nav('/scores/board')}>
          🏆<small>Leaders</small>
        </button>
      </div>

      {pending.count > 0 && (
        <div className="syncbar" role="status">
          <span className="grow">
            <b>{pending.count} score{pending.count === 1 ? '' : 's'} not synced yet.</b> They’re saved on this phone and will send when you have signal.
          </span>
          <button className="btn sm ghost" onClick={() => pending.retryNow()}>Retry</button>
        </div>
      )}

      {tab !== 'board' && <TeeBanner roundNo={tab} group={myGroup} mode={mode} setMode={setMode} />}

      {tab === 'board' ? (
        loaded ? <Leaderboard grid={grid} /> : <div className="loading"><span className="spinner" /></div>
      ) : groupMode && myGroup ? (
        <GroupCard
          roundNo={tab}
          group={myGroup}
          strokesFor={pid => grid[key(pid, tab)] ?? empty()}
          hole={hole}
          setHole={setHole}
          onChange={(pid, h, s) => setStrokes(pid, tab, h, s)}
        />
      ) : (
        <RoundCard
          roundNo={tab}
          strokes={grid[key(playerId, tab)] ?? empty()}
          playerId={playerId}
          setPlayerId={setPlayerId}
          hole={hole}
          setHole={setHole}
          onChange={(h, s) => setStrokes(playerId, tab, h, s)}
          members={members}
          byId={byId}
        />
      )}
    </div>
  )
}

/** Today's round during a round day, the next round before it, the leaderboard once all three are done. */
function defaultTab(): number | 'board' {
  const today = manilaToday()
  const next = days.find(d => d.round && d.date >= today)
  return next?.round ? next.round.no : 'board'
}

function TeeBanner(props: { roundNo: number; group: Group | null; mode: 'group' | 'card'; setMode: (m: 'group' | 'card') => void }) {
  const { roundNo, group, mode, setMode } = props
  const { byId } = useMembers()
  return (
    <div className="panel teebanner">
      {group ? (
        <>
          <div className="teehead">
            <b>Group {group.group_no} · {fmtTeeTime(group.tee_time)}</b>
            <Link className="link" to={`/tee-times/${roundNo}`}>Tee sheet</Link>
          </div>
          <small className="muted">
            Hole {group.start_hole} start · {group.players.map(p => nameOf(byId[p]).split(' ')[0]).join(', ')}
          </small>
          <div className="seg small">
            <button className={mode === 'group' ? 'on' : ''} onClick={() => setMode('group')}>Score my group</button>
            <button className={mode === 'card' ? 'on' : ''} onClick={() => setMode('card')}>Full card</button>
          </div>
        </>
      ) : (
        <div className="teehead">
          <span className="muted">You’re not in a group for this round yet.</span>
          <Link className="link" to={`/tee-times/${roundNo}`}>Tee sheet</Link>
        </div>
      )}
    </div>
  )
}

function GroupCard(props: {
  roundNo: number
  group: Group
  strokesFor: (pid: string) => (number | null)[]
  hole: number
  setHole: (h: number) => void
  onChange: (pid: string, hole: number, strokes: number | null) => void
}) {
  const { roundNo, group, strokesFor, hole, setHole, onChange } = props
  const { byId } = useMembers()
  const c = rounds[roundNo - 1].course
  const par = c.par[hole]
  const lastHole = (group.start_hole + 16) % 18 // hole index the group finishes on

  return (
    <div className="holecard panel">
      <div className="holenav">
        <button className="iconbtn" onClick={() => setHole((hole + 17) % 18)} aria-label="Previous hole"><Icon name="left" /></button>
        <div className="holeinfo">
          <span className="holeno">Hole {hole + 1}</span>
          <span className="muted">Par {par} · SI {c.si[hole]}</span>
        </div>
        <button className="iconbtn" onClick={() => setHole((hole + 1) % 18)} aria-label="Next hole"><Icon name="right" /></button>
      </div>

      <ul className="grouprows">
        {group.players.map(pid => {
          const p = byId[pid]
          const ch = courseHandicap(p?.handicap_index, c)
          const strokes = strokesFor(pid)
          const cur = strokes[hole]
          const rec = strokesOnHole(ch, c.si[hole])
          const total = cardTotals(c, ch, strokes)
          const bump = (d: number) => onChange(pid, hole, cur == null ? par : Math.max(1, Math.min(20, cur + d)))
          return (
            <li key={pid}>
              <span className="avatar sm" style={{ background: colorOf(pid) }}>{initials(p)}</span>
              <span className="grow gname">
                <b>{nameOf(p)}</b>
                <small className="muted">
                  CH {ch}{rec > 0 ? ` · ${'•'.repeat(rec)}` : ''} · {total.points} pts
                </small>
              </span>
              <button className="iconbtn" onClick={() => bump(-1)} aria-label={`${nameOf(p)} one fewer`}><Icon name="minus" /></button>
              <ScoreButton
                className={`gstrokes ${scoreClass(cur, par)}`}
                value={cur}
                label={nameOf(p)}
                onSetPar={() => onChange(pid, hole, par)}
                onClear={() => onChange(pid, hole, null)}
              />
              <button className="iconbtn" onClick={() => bump(1)} aria-label={`${nameOf(p)} one more`}><Icon name="plus" /></button>
            </li>
          )
        })}
      </ul>
      <div className="holefoot">
        <span className="small muted">• shot · hold a score to clear it</span>
        <button className="btn primary sm" onClick={() => setHole((hole + 1) % 18)} disabled={hole === lastHole}>Next hole</button>
      </div>
    </div>
  )
}

function RoundCard(props: {
  roundNo: number
  strokes: (number | null)[]
  playerId: string
  setPlayerId: (id: string) => void
  hole: number
  setHole: (h: number) => void
  onChange: (hole: number, strokes: number | null) => void
  members: ReturnType<typeof useMembers>['members']
  byId: ReturnType<typeof useMembers>['byId']
}) {
  const { roundNo, strokes, playerId, setPlayerId, hole, setHole, onChange, members, byId } = props
  const round = rounds[roundNo - 1]
  const c = round.course
  const player = byId[playerId]
  const hcp = courseHandicap(player?.handicap_index, c)
  const totals = cardTotals(c, hcp, strokes)
  const rec = strokesOnHole(hcp, c.si[hole])
  const cur = strokes[hole]
  const par = c.par[hole]

  const bump = (d: number) => onChange(hole, Math.max(1, Math.min(20, (cur ?? par) + (cur == null ? 0 : d))))

  return (
    <>
      <div className="panel coursehead">
        <div>
          <b>{c.name}</b>
          <span className="muted">{c.layout} · {c.tee} tees · CR {c.rating} / Slope {c.slope}</span>
        </div>
        {c.unconfirmed.length > 0 && <p className="warn">Still to confirm from the club card: {c.unconfirmed.join(', ')}.</p>}
      </div>

      <label className="playerpick">
        <span className="avatar" style={{ background: colorOf(playerId) }}>{initials(player)}</span>
        <select value={playerId} onChange={e => setPlayerId(e.target.value)} aria-label="Player">
          {members.map(m => (
            <option key={m.id} value={m.id}>{nameOf(m)}</option>
          ))}
        </select>
        <span className="hcpbox">
          <small>Index {player?.handicap_index ?? '–'}</small>
          <b>CH {hcp}</b>
        </span>
      </label>
      {player && player.handicap_index == null && <QuickHandicap playerId={playerId} />}

      <div className="holecard panel">
        <div className="holenav">
          <button className="iconbtn" onClick={() => setHole((hole + 17) % 18)} aria-label="Previous hole"><Icon name="left" /></button>
          <div className="holeinfo">
            <span className="holeno">Hole {hole + 1}</span>
            <span className="muted">Par {par} · SI {c.si[hole]}</span>
            <span className="dots" aria-label={`${rec} handicap strokes`}>
              {rec > 0 ? Array.from({ length: rec }, (_, i) => <i key={i} />) : rec < 0 ? '+' + -rec : 'no shots'}
            </span>
          </div>
          <button className="iconbtn" onClick={() => setHole((hole + 1) % 18)} aria-label="Next hole"><Icon name="right" /></button>
        </div>

        <div className="stepper">
          <button className="iconbtn big" onClick={() => bump(-1)} aria-label="One fewer stroke"><Icon name="minus" size={28} /></button>
          <button className={`strokes ${scoreClass(cur, par)}`} onClick={() => cur == null && onChange(hole, par)}
            aria-label={cur == null ? `Set to par ${par}` : `${cur} strokes`}>
            {cur ?? '–'}
          </button>
          <button className="iconbtn big" onClick={() => bump(1)} aria-label="One more stroke"><Icon name="plus" size={28} /></button>
        </div>
        <div className="holefoot">
          <span>Net {cur != null ? cur - rec : '–'}</span>
          <span>Points {cur != null ? stablefordPoints(cur, par, rec) : '–'}</span>
          {cur != null && <button className="link" onClick={() => onChange(hole, null)}>Clear</button>}
          <button className="btn primary sm" onClick={() => setHole(Math.min(17, hole + 1))} disabled={hole === 17}>Next hole</button>
        </div>
      </div>

      <div className="totals">
        <div><small>Gross</small><b>{totals.gross || '–'}</b></div>
        <div><small>Net</small><b>{totals.holesPlayed ? totals.net : '–'}</b></div>
        <div><small>Points</small><b>{totals.points}</b></div>
        <div><small>To par</small><b>{totals.holesPlayed ? fmtToPar(totals.toPar) : '–'}</b></div>
      </div>

      {[0, 9].map(start => (
        <div className="cardgrid" key={start}>
          <table>
            <thead>
              <tr><th>{start ? 'In' : 'Out'}</th>{c.par.slice(start, start + 9).map((_, i) => <th key={i}>{start + i + 1}</th>)}<th>Σ</th></tr>
            </thead>
            <tbody>
              <tr className="muted"><td>Par</td>{c.par.slice(start, start + 9).map((p, i) => <td key={i}>{p}</td>)}<td>{sum(c.par.slice(start, start + 9))}</td></tr>
              <tr className="muted"><td>SI</td>{c.si.slice(start, start + 9).map((s, i) => <td key={i}>{s}</td>)}<td /></tr>
              <tr>
                <td>Score</td>
                {strokes.slice(start, start + 9).map((s, i) => (
                  <td key={i}>
                    <button className={`cell ${scoreClass(s, c.par[start + i])} ${hole === start + i ? 'sel' : ''}`}
                      onClick={() => setHole(start + i)} aria-label={`Hole ${start + i + 1}`}>
                      {s ?? '·'}
                      {strokesOnHole(hcp, c.si[start + i]) > 0 && <sup>{'•'.repeat(strokesOnHole(hcp, c.si[start + i]))}</sup>}
                    </button>
                  </td>
                ))}
                <td><b>{start ? totals.in || '' : totals.out || ''}</b></td>
              </tr>
            </tbody>
          </table>
        </div>
      ))}
    </>
  )
}

function Leaderboard({ grid }: { grid: Grid }) {
  const { members } = useMembers()
  const [mode, setMode] = useState<'points' | 'net'>('points')

  const rows = useMemo(
    () =>
      members
        .map(m => {
          const per = rounds.map(r => {
            const strokes = grid[key(m.id, r.no)] ?? empty()
            return cardTotals(r.course, courseHandicap(m.handicap_index, r.course), strokes)
          })
          const played = per.reduce((a, t) => a + t.holesPlayed, 0)
          return {
            m,
            per,
            played,
            points: per.reduce((a, t) => a + t.points, 0),
            // Net strokes against par for the holes played, so part-finished rounds compare fairly.
            netToPar: per.reduce((a, t) => a + netToPar(t), 0),
          }
        })
        .filter(r => r.played > 0)
        .sort((a, b) => (mode === 'points' ? b.points - a.points || b.played - a.played : a.netToPar - b.netToPar || b.played - a.played)),
    [members, grid, mode],
  )

  return (
    <>
      <div className="seg small">
        <button className={mode === 'points' ? 'on' : ''} onClick={() => setMode('points')}>Stableford</button>
        <button className={mode === 'net' ? 'on' : ''} onClick={() => setMode('net')}>Net to par</button>
      </div>
      {rows.length === 0 ? (
        <p className="empty muted">No scores yet. Leaders appear once the first card goes in.</p>
      ) : (
        <ol className="board">
          {rows.map((r, i) => (
            <li key={r.m.id}>
              <span className="pos">{position(rows.map(x => (mode === 'points' ? x.points : x.netToPar)), i)}</span>
              <span className="avatar" style={{ background: colorOf(r.m.id) }}>{initials(r.m)}</span>
              <span className="grow">
                <b>{nameOf(r.m)}</b>
                <small className="muted">
                  {r.per.map((t, j) => `R${j + 1} ${t.holesPlayed ? (mode === 'points' ? t.points : fmtToPar(netToPar(t))) + (t.holesPlayed < 18 ? ` (thru ${t.holesPlayed})` : '') : '–'}`).join(' · ')}
                </small>
              </span>
              <b className="score">{mode === 'points' ? r.points : fmtToPar(r.netToPar)}</b>
            </li>
          ))}
        </ol>
      )}
      <p className="muted small">Course handicaps use each player’s index with the course slope and rating. Net is shown against par for the holes played, so unfinished rounds compare fairly. “T” marks a tie.</p>
    </>
  )
}

/** Score button: tap an empty score to set par; hold (or press Delete) to clear it. */
function ScoreButton(props: { className: string; value: number | null; label: string; onSetPar: () => void; onClear: () => void }) {
  const { className, value, label, onSetPar, onClear } = props
  const timer = useRef<number | null>(null)
  const held = useRef(false)
  const cancel = () => {
    if (timer.current != null) window.clearTimeout(timer.current)
    timer.current = null
  }
  return (
    <button
      className={`${className} holdable`}
      onPointerDown={() => {
        held.current = false
        if (value == null) return
        cancel()
        timer.current = window.setTimeout(() => {
          held.current = true
          navigator.vibrate?.(30)
          onClear()
        }, 550)
      }}
      onPointerUp={cancel}
      onPointerLeave={cancel}
      onPointerCancel={cancel}
      onContextMenu={e => e.preventDefault()}
      onClick={() => {
        if (!held.current && value == null) onSetPar()
      }}
      onKeyDown={e => {
        if ((e.key === 'Delete' || e.key === 'Backspace') && value != null) onClear()
      }}
      aria-label={value == null ? `Set ${label} to par` : `${label}: ${value}. Hold or press Delete to clear`}
    >
      {value ?? '–'}
    </button>
  )
}

const netToPar = (t: { toPar: number; gross: number; net: number }) => t.toPar - (t.gross - t.net)
/** Leaderboard position, with "T" for ties. `vals` is already sorted. */
function position(vals: number[], i: number) {
  const first = vals.indexOf(vals[i])
  const tied = vals.lastIndexOf(vals[i]) !== first
  return `${tied ? 'T' : ''}${first + 1}`
}
const sum = (a: number[]) => a.reduce((x, y) => x + y, 0)
const fmtToPar = (n: number) => (n === 0 ? 'E' : n > 0 ? `+${n}` : `${n}`)
function scoreClass(s: number | null | undefined, par: number) {
  if (s == null) return ''
  const d = s - par
  return d <= -2 ? 'eagle' : d === -1 ? 'birdie' : d === 0 ? 'par' : d === 1 ? 'bogey' : 'double'
}

import { useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { days, trip, mapsSearchUrl, type Day } from '../data/itinerary'
import { rounds } from '../data/courses'
import { Icon } from '../components/Icon'
import DayTimeline from '../components/DayTimeline'
import { ETravelCard } from '../components/ETravel'
import { Skeleton } from '../components/Skeleton'
import { useAuth } from '../lib/auth'
import { useMembers, nameOf, colorOf, initials } from '../lib/members'
import { useTeeSheet, fmtTeeTime } from '../lib/teesheet'
import { useFlights } from '../lib/flights'
import { usePolls } from '../lib/polls'
import { useLeaders } from '../lib/leaders'
import { manilaToday } from '../lib/today'
import { balances, useLedger } from '../lib/ledger'
import { useMoney } from '../lib/useMoney'
import { dateRange, dayIcon, daysUntilStart, phaseOf, plural, stops, totalNights, totalRounds, type Phase } from '../lib/trip'

export default function Itinerary() {
  const { session } = useAuth()
  const uid = session!.user.id
  const sheet = useTeeSheet()
  const { flights } = useFlights()
  const today = manilaToday()
  const phase = phaseOf(today)

  // The day shown: ?day=d22 if set, else today during the trip, else the first (or, after it, the last) day.
  const [params, setParams] = useSearchParams()
  const fallback = days.find(d => d.date === today) ?? (phase === 'after' ? days[days.length - 1] : days[0])
  const day = days.find(d => d.id === params.get('day')) ?? fallback
  const pick = (d: Day) =>
    setParams(p => {
      p.set('day', d.id)
      return p
    }, { replace: true })

  return (
    <div className={`home phase-${phase}`}>
      <Header today={today} phase={phase} />
      {phase !== 'during' && <Hero />}
      {phase === 'during' && <UpNext today={today} uid={uid} sheet={sheet} />}
      {phase === 'after' && <Results />}

      <div className="home-cols">
        <div className="home-main">
          <DateSelector selected={day} today={today} onPick={pick} />
          <DayTimeline
            d={day}
            isToday={day.date === today}
            group={day.round ? sheet.groupOf(day.round.no, uid) : null}
            flights={flights}
            uid={uid}
          />
        </div>
        <div className="home-side">
          {phase !== 'after' && <ETravelCard />}
          {phase !== 'after' && <GroupProgress />}
          <QuickAccess today={today} />
          <div className="sechead">
            <h2>Your journey</h2>
            <Link to="/journey">View all <Icon name="right" size={16} /></Link>
          </div>
          <div className="journey" role="list" aria-label="Where we stay">
            {stops.map(s => (
              <a key={s.name} role="listitem" className="jcard" href={mapsSearchUrl(s.place)} target="_blank" rel="noreferrer"
                style={{ backgroundImage: `url(${s.image})` }} aria-label={`${s.name}: ${s.hotel}, ${plural(s.nights, 'night')}. Open in Maps`}>
                <div>
                  <b>{s.name}</b>
                  <span>{s.hotel}</span>
                  <small>{s.when} · {plural(s.nights, 'night')}{s.rounds ? ` · ${plural(s.rounds, 'round')}` : ''}</small>
                </div>
              </a>
            ))}
          </div>
        </div>
      </div>

      <p className="foot muted">{trip.status} · plans may change, so check the chat for updates.</p>
    </div>
  )
}

function Header({ today, phase }: { today: string; phase: Phase }) {
  const [copied, setCopied] = useState(false)
  const share = async () => {
    const data = { title: trip.title, url: window.location.origin }
    try {
      if (navigator.share) await navigator.share(data)
      else {
        await navigator.clipboard.writeText(data.url)
        setCopied(true)
        setTimeout(() => setCopied(false), 2000)
      }
    } catch {
      /* share sheet closed */
    }
  }
  const n = daysUntilStart(today)
  const status =
    phase === 'before' ? `${plural(n, 'day')} to go` : phase === 'during' ? `Day ${days.findIndex(d => d.date === today) + 1} of ${days.length}` : 'Trip complete'
  return (
    <header className="homehead">
      <div>
        <h1>{trip.name}</h1>
        <p className="homehead-sub">{dateRange()} · {plural(totalNights, 'night')}</p>
        <p className="homestatus">{status}</p>
      </div>
      <span className="homehead-actions">
        <Link className="iconbtn plain" to="/me" aria-label="Touring party"><Icon name="users" size={24} /></Link>
        <span className="sep" aria-hidden />
        <button className="iconbtn plain" onClick={share} aria-label={copied ? 'Link copied' : 'Share the app'}><Icon name="share" size={24} /></button>
      </span>
      {copied && <p className="toast" role="status">Link copied</p>}
    </header>
  )
}

function Hero() {
  const { members } = useMembers()
  const [src, setSrc] = useState(trip.hero || trip.cover)
  return (
    <div className="hero" style={{ backgroundImage: `url(${src})` }}>
      {/* Probe the image so a missing file falls back to the cover photo. */}
      <img src={src} alt="" hidden onError={() => src !== trip.cover && setSrc(trip.cover)} />
      <p>{plural(totalRounds, 'round')}{members.length ? ` · ${plural(members.length, 'traveller')}` : ''}</p>
    </div>
  )
}

/** Before the trip: who still has to add flights. Hidden once everyone has. */
function GroupProgress() {
  const { session } = useAuth()
  const { members } = useMembers()
  const { flights, loaded } = useFlights()
  if (!loaded || members.length === 0) return <Skeleton rows={1} label="Loading flights" />
  const done = new Set(flights.map(f => f.user_id))
  const added = members.filter(m => done.has(m.id))
  const waiting = members.filter(m => !done.has(m.id))
  if (waiting.length === 0) return null
  const mine = done.has(session!.user.id)
  const faces = [...waiting, ...added].slice(0, 3)
  const pct = Math.round((added.length / members.length) * 100)
  return (
    <Link className="card progress" to="/flights" aria-label={`Flights added: ${added.length} of ${members.length}. ${mine ? '' : 'Add yours.'}`}>
      <span className="stack" aria-hidden>
        {faces.map(m => <span key={m.id} className="avatar" style={{ background: colorOf(m.id) }}>{initials(m)}</span>)}
        {members.length > 3 && <span className="avatar more">+{members.length - 3}</span>}
      </span>
      <span className="vr" aria-hidden />
      <span className="progress-text">
        <small>{mine ? 'Flights added' : 'Add your flights'}</small>
        <span className="progress-row">
          <b>{added.length} of {members.length}</b>
          <span className="bar"><i style={{ width: `${pct}%` }} /></span>
        </span>
      </span>
      <Icon name="right" size={20} />
    </Link>
  )
}

function QuickAccess({ today }: { today: string }) {
  const polls = usePolls()
  const active = polls.polls.filter(p => !p.closed).length
  const roundToday = days.find(d => d.date === today)?.round
  const { session } = useAuth()
  const ledger = useLedger()
  const { show } = useMoney()
  const mine = balances(ledger.expenses, ledger.settlements)[session!.user.id] ?? 0
  return (
    <nav className="quick" aria-label="Trip tools">
      <Link to="/flights"><Icon name="plane" size={26} />Flights</Link>
      <Link to={roundToday ? `/tee-times/${roundToday.no}` : '/tee-times'}>
        <Icon name="flag" size={26} />Tee times<small>{roundToday ? `R${roundToday.no} today` : `(${plural(totalRounds, 'round')})`}</small>
      </Link>
      <Link to="/docs"><Icon name="doc" size={26} />Docs</Link>
      <Link to="/polls"><Icon name="poll" size={26} />Polls{active > 0 && <small>({active} active)</small>}</Link>
      <Link to="/costs"><Icon name="wallet" size={26} />Costs{Math.abs(mine) >= 100 && <small>{mine > 0 ? 'Owed ' : 'Owe '}{show(mine)}</small>}</Link>
      <Link to="/currency"><Icon name="money" size={26} />Currency</Link>
    </nav>
  )
}

/** During the trip: the next tee time, front and centre. */
function UpNext({ today, uid, sheet }: { today: string; uid: string; sheet: ReturnType<typeof useTeeSheet> }) {
  const next = days.find(d => d.round && d.date >= today)
  if (!next?.round) return null
  const r = rounds[next.round.no - 1]
  const g = sheet.groupOf(next.round.no, uid)
  const when = next.date === today ? 'Today' : new Date(`${next.date}T00:00:00Z`).toLocaleDateString('en-AU', { weekday: 'long', timeZone: 'UTC' })
  return (
    <section className="card feature" aria-label="Next tee time">
      <p className="eyebrow">Next tee time · {when}</p>
      <h2>{g?.tee_time ? fmtTeeTime(g.tee_time) : 'Time TBC'} · {r.course.name}</h2>
      <p className="muted" style={{ margin: 0 }}>
        Round {next.round.no}{g ? ` · group ${g.group_no}, hole ${g.start_hole} start` : ' · groups not set yet'}
      </p>
      <div className="row">
        <Link className="btn primary" to={`/scores/${next.round.no}`}>Scorecard</Link>
        <Link className="btn" to={`/tee-times/${next.round.no}`}>Tee sheet</Link>
      </div>
    </section>
  )
}

/** After the trip: results first. */
function Results() {
  const { rows, loaded } = useLeaders(3)
  return (
    <section className="card feature" aria-label="Trip results">
      <p className="eyebrow">Final results</p>
      <h2>Stableford leaders</h2>
      {!loaded ? (
        <Skeleton rows={2} label="Loading results" />
      ) : rows.length === 0 ? (
        <p className="muted" style={{ margin: 0 }}>No scores were entered.</p>
      ) : (
        <ol className="leaders">
          {rows.map((r, i) => (
            <li key={r.m.id}>
              <span className="pos">{i + 1}</span>
              <span className="avatar sm" style={{ background: colorOf(r.m.id) }}>{initials(r.m)}</span>
              <span className="grow">{nameOf(r.m)}</span>
              <span className="score">{r.points} pts</span>
            </li>
          ))}
        </ol>
      )}
      <div className="row"><Link className="btn primary" to="/scores/board">Full leaderboard</Link></div>
    </section>
  )
}

function DateSelector({ selected, today, onPick }: { selected: Day; today: string; onPick: (d: Day) => void }) {
  return (
    <div className="card dates" role="tablist" aria-label="Choose a day">
      {days.map(d => {
        const on = d.id === selected.id
        return (
          <button key={d.id} role="tab" aria-selected={on} className={`${on ? 'on' : ''} ${d.date === today ? 'istoday' : ''}`}
            onClick={() => onPick(d)} aria-label={`${d.weekday} ${d.day}: ${d.title}${d.date === today ? ', today' : ''}`}>
            <b>{d.day}</b>
            <span>{d.weekday}</span>
            <Icon name={dayIcon(d)} size={16} />
          </button>
        )
      })}
    </div>
  )
}

import { useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { days, trip, mapsDirectionsUrl, type Day, type Item } from '../data/itinerary'
import { rounds } from '../data/courses'
import { Icon } from '../components/Icon'
import { useAuth } from '../lib/auth'
import { useMembers, nameOf } from '../lib/members'
import { useTeeSheet, fmtTeeTime, type Group } from '../lib/teesheet'
import { useFlights, normFlightNo, fmtTime, fmtDate, type Flight } from '../lib/flights'
import { usePolls } from '../lib/polls'
import { useWeather, describe, placeFor } from '../lib/weather'
import { manilaToday } from '../lib/today'

const START = days[0].date
const END = days[days.length - 1].date
const firstName = (s: string) => s.split(' ')[0]

export default function Itinerary() {
  const { session } = useAuth()
  const uid = session!.user.id
  const { members, byId } = useMembers()
  const sheet = useTeeSheet()
  const { flights } = useFlights()
  const polls = usePolls()
  const today = manilaToday()
  const before = today < START
  const after = today > END

  // The day shown: ?day=d22 if set, else today during the trip, else the first (or, after it, the last) day.
  const [params, setParams] = useSearchParams()
  const fallback = days.find(d => d.date === today) ?? (after ? days[days.length - 1] : days[0])
  const day = days.find(d => d.id === params.get('day')) ?? fallback
  const pick = (d: Day) =>
    setParams(p => {
      p.set('day', d.id)
      return p
    }, { replace: true })

  const memberIds = new Set(members.map(m => m.id))
  const withFlights = new Set(flights.filter(f => memberIds.has(f.user_id)).map(f => f.user_id)).size
  const myOut = flights.find(f => f.user_id === uid && f.direction === 'out')
  const activePolls = polls.polls.filter(p => !p.closed).length
  const roundToday = days.find(d => d.date === today)?.round

  const daysToGo = Math.round((Date.parse(`${START}T00:00:00Z`) - Date.parse(`${today}T00:00:00Z`)) / 86400000)
  const status = before
    ? `${daysToGo} ${daysToGo === 1 ? 'day' : 'days'} to go`
    : after
      ? 'That’s a wrap'
      : `Day ${days.findIndex(d => d.date === today) + 1} of ${days.length}`

  return (
    <div className="home">
      <Header status={status} after={after} />

      {!after && (
        <Link className="flightbanner" to="/flights">
          <span className={`statusdot ${myOut ? 'ok' : ''}`} aria-hidden />
          <span className="grow">
            {myOut ? (
              <>✈ Your flight <b>{myOut.flight_no}</b> {myOut.from_code}→{myOut.to_code} · {fmtDate(myOut.depart_date)} {fmtTime(myOut.depart_time)}</>
            ) : (
              <>✈ Add your flights so the group knows when you land</>
            )}
            {members.length > 0 && <> · <b>{withFlights}/{members.length} updated</b></>}
          </span>
          <span aria-hidden className="arrow">→</span>
        </Link>
      )}

      <nav className="qa" aria-label="Trip tools">
        <Link to="/flights"><Icon name="plane" size={28} />Flights</Link>
        <Link to="/tee-times">
          <span className="qabadge green">{roundToday ? `R${roundToday.no} today` : `${rounds.length} rounds`}</span>
          <Icon name="flag" size={28} />Tee times
        </Link>
        <Link to="/docs"><Icon name="doc" size={28} />Docs</Link>
        <Link to="/polls">
          {activePolls > 0 && <span className="qabadge coral">{activePolls} active</span>}
          <Icon name="poll" size={28} />Polls
        </Link>
      </nav>

      <section className="glance">
        <h2>The week at a glance</h2>
        <ol className="route" aria-label="Route">
          {trip.stops.map((s, i) => (
            <li key={s.name}>
              {i > 0 && <span className="routearrow" aria-hidden>→</span>}
              <span className="routepill">
                <b>{s.short}</b>
                <span>{s.nights}{s.extra && ` • ${s.extra}`}</span>
              </span>
            </li>
          ))}
        </ol>
        <div className="stopcards">
          {trip.stops.map(s => (
            <article className="stopcard" key={s.name}>
              <div className="stopphoto" style={{ backgroundImage: `url(${s.image})` }}>
                <span className="stoptag">{s.when} • {s.nights}</span>
              </div>
              <div className="stopbody">
                <b>{s.name}</b>
                <span>{s.hotel}</span>
              </div>
            </article>
          ))}
        </div>
      </section>

      <div className="daystrip" role="tablist" aria-label="Choose a day">
        {days.map(d => {
          const on = d.id === day.id
          return (
            <button key={d.id} role="tab" aria-selected={on} aria-controls="daydetail"
              className={`${on ? 'on' : ''} ${d.date === today ? 'istoday' : ''}`} onClick={() => pick(d)}>
              <b>{d.day}</b>
              <span>{d.weekday}</span>
              <Icon name={dayIcon(d)} size={14} />
            </button>
          )
        })}
      </div>

      <DayDetail
        d={day}
        isToday={day.date === today}
        group={day.round ? sheet.groupOf(day.round.no, uid) : null}
        flights={flights}
        mine={flights.filter(f => f.user_id === uid && (f.depart_date === day.date || f.arrive_date === day.date))}
        byId={byId}
      />

      <p className="foot muted">{trip.status} · plans may change, so check the chat for updates.</p>
    </div>
  )
}

function Header({ status, after }: { status: string; after: boolean }) {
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
  return (
    <header className="homehead">
      <span />
      <div className="homehead-title">
        <h1>{trip.headline}</h1>
        {after ? (
          <Link className="homestatus" to="/scores/board">{status} · final leaderboard →</Link>
        ) : (
          <p className="homestatus">{status}</p>
        )}
      </div>
      <span className="homehead-actions">
        <Link className="iconbtn plain" to="/me" aria-label="Touring party"><Icon name="users" /></Link>
        <button className="iconbtn plain" onClick={share} aria-label={copied ? 'Link copied' : 'Share the app'}>
          <Icon name="share" />
        </button>
      </span>
      {copied && <p className="toast" role="status">Link copied</p>}
    </header>
  )
}

function DayDetail(props: {
  d: Day
  isToday: boolean
  group: Group | null
  flights: Flight[]
  mine: Flight[]
  byId: ReturnType<typeof useMembers>['byId']
}) {
  const { d, isToday, group, flights, mine, byId } = props
  const weather = useWeather(d.date)
  const dayNo = days.indexOf(d) + 1
  const date = new Date(`${d.date}T00:00:00`).toLocaleDateString('en-AU', { weekday: 'short', day: 'numeric', month: 'short' })
  const course = d.round ? rounds[d.round.no - 1].course : null
  const items = (d.items ?? []).filter(i => i.time !== 'Golf')

  return (
    <section className="daydetail" id="daydetail" role="tabpanel" aria-live="polite">
      <div className="ddhead">
        <h2>{date} • Day {dayNo}</h2>
        {isToday && <span className="todaypill">Today</span>}
      </div>
      <p className="ddtitle">{d.title}</p>
      {d.lead && <p className="ddlead">{d.lead}</p>}
      {weather && (() => {
        const [emoji, text] = describe(weather.code)
        return (
          <p className="ddweather">
            <span aria-hidden>{emoji}</span> {placeFor(d.date).name}: {text}, {Math.round(weather.max)}° / {Math.round(weather.min)}°
            {weather.rain >= 20 ? ` · ${weather.rain}% rain` : ''}
          </p>
        )
      })()}

      <ul className="ddlist">
        {d.round && course && (
          <li>
            <span className="ddicon"><Icon name="flag" size={20} /></span>
            <Link className="grow ddtext" to={`/tee-times/${d.round.no}`}>
              <b>{group?.tee_time ? fmtTeeTime(group.tee_time) : 'Tee time TBC'}</b> — Tee time: {course.name} (Round {d.round.no})
              <small>
                {group
                  ? `Group ${group.group_no} · hole ${group.start_hole} start · ${group.players.map(p => firstName(nameOf(byId[p]))).join(', ')}`
                  : 'Groups not set yet · tap for the tee sheet'}
              </small>
            </Link>
            <Icon name="right" size={18} />
          </li>
        )}

        {mine.map(f => (
          <li key={`mine-${f.id}`}>
            <span className="ddicon"><Icon name="plane" size={20} /></span>
            <span className="grow ddtext">
              <b>{fmtTime(f.depart_time)}</b> — Your flight {f.flight_no} {f.from_code}→{f.to_code}
              <small>Lands {fmtTime(f.arrive_time)}</small>
            </span>
          </li>
        ))}

        {d.flights?.map(f => {
          const on = flights.filter(x => normFlightNo(f.carrier).endsWith(normFlightNo(x.flight_no)) && x.depart_date === d.date)
          return (
            <li key={f.carrier}>
              <span className="ddicon"><Icon name="plane" size={20} /></span>
              <span className="grow ddtext">
                <b>{f.from} → {f.to}</b> — {f.carrier}
                <small>{f.detail}{on.length > 0 && ` · On board: ${on.map(x => firstName(nameOf(byId[x.user_id]))).join(', ')}`}</small>
              </span>
            </li>
          )
        })}

        {items.map(it => (
          <li key={it.title}>
            <span className="ddicon"><Icon name={itemIcon(it)} size={20} /></span>
            <span className="grow ddtext">
              <b>{it.time}</b> — {it.title}
              {it.detail && <small>{it.detail}</small>}
            </span>
            {it.place && (
              <a className="iconbtn light" href={mapsDirectionsUrl(it.place)} target="_blank" rel="noreferrer" aria-label={`Directions to ${it.title}`}>
                <Icon name="directions" size={20} />
              </a>
            )}
          </li>
        ))}
      </ul>

      {d.tip && <p className="ddtip">{d.tip}</p>}
      {d.round && <Link className="btn dark" to={`/scores/${d.round.no}`}>Open round {d.round.no} scorecard</Link>}
    </section>
  )
}

function dayIcon(d: Day) {
  if (d.round) return 'flag'
  if (d.flights || d === days[days.length - 1]) return 'plane'
  return 'dot'
}

function itemIcon(it: Item) {
  const t = `${it.time} ${it.title}`.toLowerCase()
  if (it.time === 'Stay') return 'bed'
  if (/leave|head back|travel/.test(t)) return 'car'
  if (/pool|beach/.test(t) && !/beers/.test(t)) return 'sun'
  if (/club|beers|bar|drinks|night/.test(t)) return 'drink'
  return 'dot'
}

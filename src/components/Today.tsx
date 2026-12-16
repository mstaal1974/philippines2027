import { Link } from 'react-router-dom'
import { days } from '../data/itinerary'
import { useAuth } from '../lib/auth'
import { useMembers, nameOf } from '../lib/members'
import { fmtTeeTime, type useTeeSheet } from '../lib/teesheet'
import { fmtTime, fmtDate, type Flight } from '../lib/flights'
import { useWeather, describe, placeFor } from '../lib/weather'
import { Icon } from './Icon'

/** Today's date in Manila (YYYY-MM-DD). `?today=2027-02-22` overrides it for testing. */
export function manilaToday() {
  const override = new URLSearchParams(window.location.search).get('today')
  if (override && /^\d{4}-\d{2}-\d{2}$/.test(override)) return override
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Manila' }).format(new Date())
}

const START = days[0].date
const END = days[days.length - 1].date

export default function Today({ sheet, flights }: { sheet: ReturnType<typeof useTeeSheet>; flights: Flight[] }) {
  const { session } = useAuth()
  const { byId } = useMembers()
  const uid = session!.user.id
  const today = manilaToday()
  const mine = flights.filter(f => f.user_id === uid)
  const day = days.find(d => d.date === today)
  const before = today < START
  const after = today > END
  const weather = useWeather(before ? START : day ? today : null)

  if (after) {
    return (
      <section className="today panel">
        <p className="eyebrow">That’s a wrap</p>
        <h2>Hope it was a cracker of a trip 🍻</h2>
        <Link className="btn primary" to="/scores/board">Final leaderboard</Link>
      </section>
    )
  }

  if (before) {
    const daysToGo = Math.round((Date.parse(`${START}T00:00:00Z`) - Date.parse(`${today}T00:00:00Z`)) / 86400000)
    const out = mine.filter(f => f.direction === 'out')
    return (
      <section className="today panel">
        <p className="eyebrow">Countdown</p>
        <div className="countdown"><b>{daysToGo}</b><span>{daysToGo === 1 ? 'day' : 'days'} to go</span></div>
        {out.length ? (
          out.map(f => (
            <p key={f.id} className="todayline">
              ✈️ <span><b>{f.flight_no}</b> {f.from_code}→{f.to_code} · {fmtDate(f.depart_date)} {fmtTime(f.depart_time)}</span>
            </p>
          ))
        ) : (
          <Link className="todayline link" to="/flights">✈️ Add your flights so the group knows when you land →</Link>
        )}
        {weather && <WeatherLine w={weather} where={placeFor(START).name} />}
      </section>
    )
  }

  if (!day) return null
  const group = day.round ? sheet.groupOf(day.round.no, uid) : null
  const todaysFlights = mine.filter(f => f.depart_date === today || f.arrive_date === today)
  const dayNo = days.indexOf(day) + 1

  return (
    <section className="today panel">
      <p className="eyebrow">Today · day {dayNo} of {days.length}</p>
      <h2>{day.title}</h2>
      {weather && <WeatherLine w={weather} where={placeFor(today).name} />}
      {todaysFlights.map(f => (
        <p key={f.id} className="todayline">
          ✈️ <span><b>{f.flight_no}</b> {f.from_code} {fmtTime(f.depart_time)} → {f.to_code} {fmtTime(f.arrive_time)}</span>
        </p>
      ))}
      {day.round && (
        <Link className="todayline link" to={`/scores/${day.round.no}`}>
          ⛳ <span>
            {group ? (
              <><b>{fmtTeeTime(group.tee_time)}</b> · group {group.group_no} with {group.players.filter(p => p !== uid).map(p => nameOf(byId[p]).split(' ')[0]).join(', ') || 'no one yet'}</>
            ) : (
              'Tee times not set yet'
            )}
          </span>
        </Link>
      )}
      {day.items && (
        <ul className="todayitems">
          {day.items.filter(i => i.time !== 'Golf').map(i => (
            <li key={i.title}><b>{i.time}</b> {i.title}</li>
          ))}
        </ul>
      )}
      <a className="link small" href={`#${day.id}`}>Full day <Icon name="right" size={14} /></a>
    </section>
  )
}

function WeatherLine({ w, where }: { w: { code: number; max: number; min: number; rain: number }; where: string }) {
  const [emoji, text] = describe(w.code)
  return (
    <p className="todayline">
      {emoji} <span>{where}: {text}, {Math.round(w.max)}° / {Math.round(w.min)}°{w.rain >= 20 ? ` · ${w.rain}% rain` : ''}</span>
    </p>
  )
}

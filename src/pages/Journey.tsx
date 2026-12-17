import { days, mapsSearchUrl } from '../data/itinerary'
import DayTimeline from '../components/DayTimeline'
import { BackLink } from '../components/BackLink'
import { useAuth } from '../lib/auth'
import { useTeeSheet } from '../lib/teesheet'
import { useFlights } from '../lib/flights'
import { manilaToday } from '../lib/today'
import { plural, stops } from '../lib/trip'

/** The whole trip on one page: where we stay, then every day's timeline. */
export default function Journey() {
  const { session } = useAuth()
  const uid = session!.user.id
  const sheet = useTeeSheet()
  const { flights } = useFlights()
  const today = manilaToday()
  return (
    <div className="page journeypage">
      <BackLink />
      <header className="pagehead"><h1>Your journey</h1></header>
      <div className="journey stacked" role="list" aria-label="Where we stay">
        {stops.map(s => (
          <a key={s.name} role="listitem" className="jcard wide" href={mapsSearchUrl(s.place)} target="_blank" rel="noreferrer"
            style={{ backgroundImage: `url(${s.image})` }} aria-label={`${s.name}: ${s.hotel}. Open in Maps`}>
            <div>
              <b>{s.name}</b>
              <span>{s.hotel}</span>
              <small>{s.when} · {plural(s.nights, 'night')}{s.rounds ? ` · ${plural(s.rounds, 'round')}` : ''}</small>
            </div>
          </a>
        ))}
      </div>
      {days.map(d => (
        <div className="card daycard" key={d.id} id={d.id}>
          <DayTimeline d={d} isToday={d.date === today} group={d.round ? sheet.groupOf(d.round.no, uid) : null}
            flights={flights} uid={uid} />
        </div>
      ))}
    </div>
  )
}

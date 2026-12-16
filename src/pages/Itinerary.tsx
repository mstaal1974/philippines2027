import { Link } from 'react-router-dom'
import { days, trip, mapsDirectionsUrl, type Day } from '../data/itinerary'
import { Icon } from '../components/Icon'
import { useAuth } from '../lib/auth'
import { useMembers, nameOf } from '../lib/members'
import { useTeeSheet, fmtTeeTime, type Group } from '../lib/teesheet'
import { useFlights, normFlightNo, type Flight } from '../lib/flights'
import Today, { manilaToday } from '../components/Today'

export default function Itinerary() {
  const today = new Date().toISOString().slice(0, 10)
  const { session } = useAuth()
  const sheet = useTeeSheet()
  const { flights } = useFlights()
  const now = manilaToday()
  const inTrip = now >= days[0].date && now <= days[days.length - 1].date
  const tools = (
    <div className="pad toppad">
      <Today sheet={sheet} flights={flights} />
      <nav className="quicklinks" aria-label="Trip tools">
        <Link to="/flights"><span>✈️</span>Flights</Link>
        <Link to="/tee-times"><span>⛳</span>Tee times</Link>
        <Link to="/docs"><span>📄</span>Docs</Link>
        <Link to="/polls"><span>📊</span>Polls</Link>
      </nav>
    </div>
  )
  return (
    <div className="itinerary">
      {inTrip && tools}
      <header className="hero" style={{ backgroundImage: `url(${trip.cover})` }}>
        <div className="hero-in">
          <p className="eyebrow">{trip.status} · {trip.dates}</p>
          <h1>Philippines<br /><em>golf tour</em></h1>
          <div className="facts">
            {trip.facts.map(f => (
              <div key={f.big}><b>{f.big}</b>{f.small}</div>
            ))}
          </div>
        </div>
      </header>

      {!inTrip && tools}

      <section className="pad">
        <h2>The week at a glance</h2>
        <p className="lead">{trip.overview}</p>
        <div className="stops">
          {trip.stops.map(s => (
            <div className="stop" key={s.name}>
              <i style={{ backgroundImage: `url(${s.image})` }} />
              <div><b>{s.name}</b><span>{s.detail}</span></div>
            </div>
          ))}
        </div>
        <div className="daychips" role="list">
          {days.map(d => (
            <a key={d.id} href={`#${d.id}`} role="listitem" className={`${d.round ? 'golf' : ''} ${d.date === today ? 'today' : ''}`}>
              <b>{d.day}</b>{d.weekday}
            </a>
          ))}
        </div>
      </section>

      {days.map(d => <DayCard key={d.id} d={d} flights={flights} group={d.round ? sheet.groupOf(d.round.no, session!.user.id) : null} />)}
      <p className="foot muted">Plans may change — check the chat for updates.</p>
    </div>
  )
}

function DayCard({ d, group, flights }: { d: Day; group: Group | null; flights: Flight[] }) {
  const { byId } = useMembers()
  return (
    <article className={`daycard ${d.round ? 'is-golf' : ''}`} id={d.id}>
      <div className="daycard-photo" style={{ backgroundImage: `url(${d.image})` }}>
        {d.round && <span className="rd">R{d.round.no}</span>}
        <div className="daycard-head">
          <div className="day"><b>{d.day}</b>{d.weekday} · Feb</div>
          {d.round && <span className="tag">Round {d.round.no} of 3</span>}
          <h3>{d.title}</h3>
        </div>
      </div>
      <div className="daycard-body">
        {d.lead && <p className="lead">{d.lead}</p>}
        {d.flights && (
          <div className="flights">
            {d.flights.map(f => (
              <div className="flight" key={f.carrier}>
                <small>{f.carrier}</small>
                <div className="route">{f.from}<i />{f.to}</div>
                <span>{f.detail}</span>
                {(() => {
                  const on = flights.filter(x => normFlightNo(f.carrier).endsWith(normFlightNo(x.flight_no)) && x.depart_date === d.date)
                  return on.length > 0 && (
                    <span className="onboard">On board: {on.map(x => nameOf(byId[x.user_id]).split(' ')[0]).join(', ')}</span>
                  )
                })()}
              </div>
            ))}
          </div>
        )}
        {d.items && (
          <ul className="list">
            {d.items.map(it => (
              <li key={it.title}>
                <span className="t">{it.time}</span>
                <div>
                  <strong>{it.title}</strong>
                  {it.detail && <span>{it.detail}</span>}
                </div>
                {it.place && (
                  <a className="iconbtn" href={mapsDirectionsUrl(it.place)} target="_blank" rel="noreferrer"
                    aria-label={`Directions to ${it.title}`}>
                    <Icon name="directions" size={20} />
                  </a>
                )}
              </li>
            ))}
          </ul>
        )}
        {d.tip && <div className="tip">{d.tip}</div>}
        {d.pics && (
          <div className="pics">
            {d.pics.map(p => (
              <figure key={p.src}><i style={{ backgroundImage: `url(${p.src})` }} /><figcaption>{p.caption}</figcaption></figure>
            ))}
          </div>
        )}
        {d.round && (
          <Link className="panel teeline" to={`/tee-times/${d.round.no}`}>
            {group ? (
              <>
                <span className="teetime">{fmtTeeTime(group.tee_time)}</span>
                <span className="grow">
                  <b>Your group {group.group_no}</b> · hole {group.start_hole} start
                  <br />
                  <small className="muted">{group.players.map(p => nameOf(byId[p]).split(' ')[0]).join(', ')}</small>
                </span>
              </>
            ) : (
              <span className="grow muted">Tee times and groups — tap to view</span>
            )}
            <Icon name="right" size={18} />
          </Link>
        )}
        {d.round && (
          <Link className="btn primary" to={`/scores/${d.round.no}`}>Open round {d.round.no} scorecard</Link>
        )}
      </div>
    </article>
  )
}

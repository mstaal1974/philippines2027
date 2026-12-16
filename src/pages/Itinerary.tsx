import { Link } from 'react-router-dom'
import { days, trip, mapsDirectionsUrl, type Day } from '../data/itinerary'
import { Icon } from '../components/Icon'
import { useAuth } from '../lib/auth'
import { useMembers, nameOf } from '../lib/members'
import { useTeeSheet, fmtTeeTime, type Group } from '../lib/teesheet'

export default function Itinerary() {
  const today = new Date().toISOString().slice(0, 10)
  const { session } = useAuth()
  const sheet = useTeeSheet()
  return (
    <div className="itinerary">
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

      {days.map(d => <DayCard key={d.id} d={d} group={d.round ? sheet.groupOf(d.round.no, session!.user.id) : null} />)}
      <p className="foot muted">Plans may change — check the chat for updates.</p>
    </div>
  )
}

function DayCard({ d, group }: { d: Day; group: Group | null }) {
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

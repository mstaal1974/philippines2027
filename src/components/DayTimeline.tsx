import { useState, type ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { days, groupFlights, mapsDirectionsUrl, type Day } from '../data/itinerary'
import { rounds } from '../data/courses'
import { useMembers, nameOf, colorOf, initials } from '../lib/members'
import { fmtTeeTime, type Group } from '../lib/teesheet'
import { fmtTime, normFlightNo, type Flight } from '../lib/flights'
import { useWeather, describe, placeFor } from '../lib/weather'
import { itemIcon } from '../lib/trip'
import { Icon } from './Icon'

type Activity = { key: string; time: string; icon: string; title: string; sub?: string; more?: ReactNode }

/** One day: heading, then its activities on a vertical timeline. Each opens to show its details. */
export default function DayTimeline(props: {
  d: Day
  isToday: boolean
  group: Group | null
  flights: Flight[]
  uid: string
  headingLevel?: 'h2' | 'h3'
}) {
  const { d, isToday, group, flights, uid } = props
  const H = props.headingLevel ?? 'h2'
  const weather = useWeather(d.date)
  const dayNo = days.indexOf(d) + 1
  const heading = new Date(`${d.date}T00:00:00Z`).toLocaleDateString('en-AU', { weekday: 'long', day: 'numeric', month: 'short', timeZone: 'UTC' })
  const acts = activitiesFor(d, group, flights, uid)

  return (
    <section className="daywrap" aria-label={heading}>
      <div className="dayhead">
        <H>{heading}</H>
        {isToday && <span className="pill terra">Today</span>}
        <span className="pill">Day {dayNo}</span>
      </div>
      <p className="daymeta">
        <b>{d.title}</b>
        {d.lead && <> · {d.lead}</>}
        {weather && (() => {
          const [icon, text] = describe(weather.code)
          return <><br /><span className="wx"><Icon name={icon} size={16} /></span> {placeFor(d.date).name}: {text}, {Math.round(weather.max)}° / {Math.round(weather.min)}°{weather.rain >= 20 ? ` · ${weather.rain}% rain` : ''}</>
        })()}
      </p>
      {acts.length > 0 ? (
        <ol className="timeline" key={d.id}>
          {acts.map(a => <Row key={a.key} a={a} />)}
        </ol>
      ) : (
        <p className="muted">Nothing planned yet.</p>
      )}
      {d.tip && <p className="daytip">{d.tip}</p>}
    </section>
  )
}

function Row({ a }: { a: Activity }) {
  const [open, setOpen] = useState(false)
  const id = `tl-${a.key}`
  return (
    <li className="tl">
      <span className="tl-node" aria-hidden />
      <span className="tl-icon" aria-hidden><Icon name={a.icon} size={20} /></span>
      <div className="tl-body">
        <button className="tl-toggle" aria-expanded={a.more ? open : undefined} aria-controls={a.more ? id : undefined}
          disabled={!a.more} onClick={() => setOpen(o => !o)}>
          <span className="tl-time">{a.time}</span>
          <span className="tl-vr" aria-hidden />
          <span className="tl-title">
            <b>{a.title}</b>
            {a.sub && <small>{a.sub}</small>}
          </span>
          {a.more ? <span className="tl-chev"><Icon name="down" size={18} /></span> : <span className="tl-chev" />}
        </button>
        {a.more && (
          <div className={`tl-more ${open ? 'open' : ''}`} id={id} inert={!open}>
            <div><div className="tl-detail">{a.more}</div></div>
          </div>
        )}
      </div>
    </li>
  )
}

function People({ ids, uid }: { ids: string[]; uid: string }) {
  const { byId } = useMembers()
  return (
    <div className="chips">
      {ids.map(id => (
        <span key={id} className="chip">
          <span className="avatar" style={{ background: colorOf(id) }}>{initials(byId[id])}</span>
          {id === uid ? 'You' : nameOf(byId[id]).split(' ')[0]}
        </span>
      ))}
    </div>
  )
}

function activitiesFor(d: Day, group: Group | null, flights: Flight[], uid: string): Activity[] {
  const out: Activity[] = []
  const flightNo = (carrier: string) => carrier.split(' ').slice(-2).join(' ')
  const planned = new Set((d.flights ?? []).map(f => normFlightNo(flightNo(f.carrier))))

  // The group's flights from the plan, earliest first, with who has said they're on each.
  const planOf = (carrier: string) => groupFlights.find(g => normFlightNo(g.flight_no) === normFlightNo(flightNo(carrier)))
  const byTime = [...(d.flights ?? [])].sort((a, b) => (planOf(a.carrier)?.depart_time ?? '').localeCompare(planOf(b.carrier)?.depart_time ?? ''))
  for (const f of byTime) {
    const plan = planOf(f.carrier)
    const on = flights.filter(x => normFlightNo(f.carrier).endsWith(normFlightNo(x.flight_no)) && x.depart_date === d.date)
    out.push({
      key: `f-${f.carrier}`,
      time: plan ? fmtTime(plan.depart_time) : '',
      icon: 'plane',
      title: `${flightNo(f.carrier)} · ${f.from} → ${f.to}`,
      sub: f.carrier.replace(` ${flightNo(f.carrier)}`, ''),
      more: (
        <>
          <p>{f.detail}</p>
          {on.length > 0 ? <People ids={on.map(x => x.user_id)} uid={uid} /> : <p>Nobody has added this flight yet.</p>}
          <div className="row"><Link className="btn" to="/flights">Flights</Link></div>
        </>
      ),
    })
  }

  // My own flights that day, unless they're one of the group flights above.
  for (const f of flights.filter(x => x.user_id === uid && x.depart_date === d.date && !planned.has(normFlightNo(x.flight_no)))) {
    out.push({
      key: `mine-${f.id}`,
      time: fmtTime(f.depart_time),
      icon: 'plane',
      title: `Your flight ${f.flight_no} · ${f.from_code} → ${f.to_code}`,
      sub: f.arrive_time ? `Lands ${fmtTime(f.arrive_time)}` : undefined,
      more: f.notes ? <p>{f.notes}</p> : undefined,
    })
  }

  if (d.round) {
    const r = rounds[d.round.no - 1]
    const golf = d.items?.find(i => i.time === 'Golf')
    out.push({
      key: 'round',
      time: group?.tee_time ? fmtTeeTime(group.tee_time) : 'TBC',
      icon: 'flag',
      title: r.course.name,
      sub: `Round ${d.round.no}${golf?.detail && golf.detail !== r.course.name ? ` · ${golf.detail}` : ''}`,
      more: (
        <>
          {group ? (
            <>
              <p>Group {group.group_no} · starts on hole {group.start_hole}{group.notes ? ` · ${group.notes}` : ''}</p>
              <People ids={group.players} uid={uid} />
            </>
          ) : (
            <p>Groups and tee times haven’t been set yet.</p>
          )}
          <div className="row">
            <Link className="btn primary" to={`/scores/${d.round.no}`}>Scorecard</Link>
            <Link className="btn" to={`/tee-times/${d.round.no}`}>Tee sheet</Link>
            {golf?.place && <a className="btn" href={mapsDirectionsUrl(golf.place)} target="_blank" rel="noreferrer"><Icon name="directions" size={18} />Directions</a>}
          </div>
        </>
      ),
    })
  }

  for (const it of (d.items ?? []).filter(i => i.time !== 'Golf')) {
    out.push({
      key: `i-${it.title}`,
      time: it.time,
      icon: itemIcon(it.time, it.title),
      title: it.title,
      sub: it.detail,
      more: it.place ? (
        <>
          <p>{it.place}</p>
          <div className="row">
            <a className="btn" href={mapsDirectionsUrl(it.place)} target="_blank" rel="noreferrer"><Icon name="directions" size={18} />Directions</a>
          </div>
        </>
      ) : undefined,
    })
  }
  return out
}

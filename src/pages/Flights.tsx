import { useState, type FormEvent } from 'react'
import { supabase } from '../lib/supabase'
import { useAuth } from '../lib/auth'
import { useMembers, nameOf, colorOf, initials } from '../lib/members'
import { useFlights, fmtTime, fmtDate, type Flight } from '../lib/flights'
import { groupFlights } from '../data/itinerary'
import { BackLink } from '../components/BackLink'
import { Icon } from '../components/Icon'

type Draft = Omit<Flight, 'id' | 'user_id'> & { id?: number }
const blank: Draft = {
  direction: 'return', airline: '', flight_no: '', from_code: 'MNL', to_code: '',
  depart_date: '2027-02-26', depart_time: '', arrive_date: '2027-02-26', arrive_time: '', notes: '',
}
const dirLabel = { out: 'Outbound', return: 'Return', other: 'Other' } as const

export default function Flights() {
  const { session } = useAuth()
  const { me, byId } = useMembers()
  const uid = session!.user.id
  const { flights, loaded, reload } = useFlights()
  const [draft, setDraft] = useState<Draft | null>(null)
  const [error, setError] = useState<string | null>(null)
  const mine = flights.filter(f => f.user_id === uid)
  const isAdmin = Boolean(me?.is_admin)

  const save = async (d: Draft) => {
    setError(null)
    const row = {
      direction: d.direction,
      airline: d.airline?.trim() || null,
      flight_no: d.flight_no.trim().toUpperCase(),
      from_code: d.from_code.trim().toUpperCase(),
      to_code: d.to_code.trim().toUpperCase(),
      depart_date: d.depart_date,
      depart_time: d.depart_time || null,
      arrive_date: d.arrive_date || null,
      arrive_time: d.arrive_time || null,
      notes: d.notes?.trim() || null,
      updated_at: new Date().toISOString(),
    }
    const { error } = d.id
      ? await supabase.from('flights').update(row).eq('id', d.id)
      : await supabase.from('flights').insert(row)
    if (error) return setError(error.message)
    setDraft(null)
    reload()
  }

  const remove = async (f: Flight) => {
    if (!confirm(`Delete ${f.flight_no}?`)) return
    await supabase.from('flights').delete().eq('id', f.id)
    reload()
  }

  const outbound = flights.filter(f => f.direction === 'out')
    .sort((a, b) => `${a.arrive_date}${a.arrive_time}`.localeCompare(`${b.arrive_date}${b.arrive_time}`))
  const returns = flights.filter(f => f.direction !== 'out')
    .sort((a, b) => `${a.depart_date}${a.depart_time}`.localeCompare(`${b.depart_date}${b.depart_time}`))

  return (
    <div className="page">
      <BackLink />
      <header className="pagehead"><h1>Flights</h1></header>

      <section className="panel">
        <h2 className="h-sm">My flights</h2>
        {loaded && mine.length === 0 && <p className="muted small">No flights yet. Tap your group flight below, or add one.</p>}
        <ul className="flightlist">
          {mine.map(f => (
            <li key={f.id}>
              <FlightRow f={f} />
              <div className="row gap">
                <button className="btn sm ghost" onClick={() => setDraft({ ...f, depart_time: f.depart_time?.slice(0, 5) ?? '', arrive_time: f.arrive_time?.slice(0, 5) ?? '' })}>Edit</button>
                <button className="btn sm ghost danger" onClick={() => remove(f)}>Delete</button>
              </div>
            </li>
          ))}
        </ul>

        {!draft && (
          <div className="quickadd">
            {groupFlights
              .filter(g => !mine.some(m => m.flight_no.replace(/\s/g, '') === g.flight_no.replace(/\s/g, '')))
              .map(g => (
                <button key={g.flight_no} className="btn sm ghost" onClick={() => save({ ...g, notes: '' })}>+ I’m on {g.label}</button>
              ))}
            <button className="btn sm primary" onClick={() => setDraft({ ...blank })}>+ Add a flight</button>
          </div>
        )}
        {draft && <FlightForm draft={draft} setDraft={setDraft} onSave={save} />}
        {error && <p className="error">{error}</p>}
      </section>

      <Board title="Arrivals & outbound" list={outbound} when="arrive" byId={byId} uid={uid} isAdmin={isAdmin} onRemove={remove} />
      <Board title="Going home" list={returns} when="depart" byId={byId} uid={uid} isAdmin={isAdmin} onRemove={remove} />
      <p className="muted small">Times are local to each airport. Keep booking references in Docs as a private file.</p>
    </div>
  )
}

function FlightRow({ f }: { f: Flight }) {
  return (
    <div className="flightrow">
      <div className="frt">
        <small>{dirLabel[f.direction]} · {f.airline ? `${f.airline} ` : ''}{f.flight_no}</small>
        <div className="route">{f.from_code}<i />{f.to_code}</div>
        <span className="muted small">
          {fmtDate(f.depart_date)} {fmtTime(f.depart_time)} → {f.arrive_date && f.arrive_date !== f.depart_date ? `${fmtDate(f.arrive_date)} ` : ''}{fmtTime(f.arrive_time)}
          {f.notes ? ` · ${f.notes}` : ''}
        </span>
      </div>
    </div>
  )
}

function Board(props: {
  title: string
  list: Flight[]
  when: 'arrive' | 'depart'
  byId: ReturnType<typeof useMembers>['byId']
  uid: string
  isAdmin: boolean
  onRemove: (f: Flight) => void
}) {
  const { title, list, when, byId, uid, isAdmin, onRemove } = props
  if (list.length === 0) return null
  return (
    <section className="panel">
      <h2 className="h-sm">{title}</h2>
      <ul className="people board-flights">
        {list.map(f => (
          <li key={f.id} className={f.user_id === uid ? 'me' : ''}>
            <span className="avatar sm" style={{ background: colorOf(f.user_id) }}>{initials(byId[f.user_id])}</span>
            <span className="grow">
              <b>{nameOf(byId[f.user_id])}</b>
              <br />
              <small className="muted">{f.flight_no} · {f.from_code}→{f.to_code}</small>
            </span>
            <span className="fwhen">
              <b>{fmtTime(when === 'arrive' ? f.arrive_time : f.depart_time)}</b>
              <small className="muted">{when === 'arrive' ? 'lands ' : 'departs '}{fmtDate(when === 'arrive' ? f.arrive_date : f.depart_date)}</small>
            </span>
            {isAdmin && f.user_id !== uid && (
              <button className="link danger-link" onClick={() => onRemove(f)} aria-label="Delete flight"><Icon name="close" size={18} /></button>
            )}
          </li>
        ))}
      </ul>
    </section>
  )
}

function FlightForm({ draft, setDraft, onSave }: { draft: Draft; setDraft: (d: Draft | null) => void; onSave: (d: Draft) => void }) {
  const set = (k: keyof Draft) => (e: { target: { value: string } }) => setDraft({ ...draft, [k]: e.target.value })
  const submit = (e: FormEvent) => {
    e.preventDefault()
    onSave(draft)
  }
  return (
    <form className="form flightform" onSubmit={submit}>
      <div className="grid2">
        <label>Direction
          <select value={draft.direction} onChange={set('direction')}>
            <option value="out">Outbound</option>
            <option value="return">Return</option>
            <option value="other">Other</option>
          </select>
        </label>
        <label>Flight no.
          <input required maxLength={12} placeholder="QF 98" value={draft.flight_no} onChange={set('flight_no')} />
        </label>
        <label>From
          <input required maxLength={4} placeholder="MNL" value={draft.from_code} onChange={set('from_code')} />
        </label>
        <label>To
          <input required maxLength={4} placeholder="BNE" value={draft.to_code} onChange={set('to_code')} />
        </label>
        <label>Departs
          <input required type="date" value={draft.depart_date} onChange={set('depart_date')} />
        </label>
        <label>Time
          <input type="time" value={draft.depart_time ?? ''} onChange={set('depart_time')} />
        </label>
        <label>Arrives
          <input type="date" value={draft.arrive_date ?? ''} onChange={set('arrive_date')} />
        </label>
        <label>Time
          <input type="time" value={draft.arrive_time ?? ''} onChange={set('arrive_time')} />
        </label>
      </div>
      <label>Airline
        <input maxLength={40} placeholder="Qantas" value={draft.airline ?? ''} onChange={set('airline')} />
      </label>
      <label>Notes
        <input maxLength={200} placeholder="e.g. seat 32A, landing T1" value={draft.notes ?? ''} onChange={set('notes')} />
      </label>
      <div className="row gap">
        <button className="btn primary">{draft.id ? 'Save changes' : 'Add flight'}</button>
        <button type="button" className="btn ghost" onClick={() => setDraft(null)}>Cancel</button>
      </div>
    </form>
  )
}

import { useState } from 'react'
import { Icon } from './Icon'
import { useAuth } from '../lib/auth'
import { useFlights } from '../lib/flights'
import { ETRAVEL_URL, etravelDone, etravelWindow, setETravelDone, stageAt } from '../lib/etravel'
import { manilaToday } from '../lib/today'
import { tripStart } from '../lib/trip'

const when = (ms: number, withTime: boolean) =>
  new Date(ms).toLocaleString('en-AU', {
    timeZone: 'Asia/Manila', weekday: 'short', day: 'numeric', month: 'short',
    ...(withTime ? { hour: 'numeric', minute: '2-digit' } : {}),
  })

/**
 * Reminder to register on eTravel (free, compulsory) within 72 hours of landing
 * in Manila. Shown until you land; it becomes urgent once the window opens.
 */
export function ETravelCard() {
  const { session } = useAuth()
  const { flights, loaded } = useFlights()
  const [done, setDone] = useState(etravelDone)
  if (!loaded) return null

  const w = etravelWindow(flights, session!.user.id, tripStart)
  // A ?today= preview counts as midday Manila time on that date.
  const today = manilaToday()
  const now = today === new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Manila' }).format(new Date())
    ? Date.now() : Date.parse(`${today}T12:00:00+08:00`)
  const stage = stageAt(w, now)
  if (stage === 'arrived') return null

  const toggle = () => {
    setETravelDone(!done)
    setDone(!done)
  }

  if (done) {
    return (
      <section className="card etravel done" aria-label="eTravel">
        <span className="eticon"><Icon name="check" size={20} /></span>
        <p><b>eTravel done.</b> Have your QR code ready at check-in, immigration and customs.</p>
        <button className="btn sm ghost" onClick={toggle}>Undo</button>
      </section>
    )
  }

  const opens = when(w.opens, w.exact)
  return (
    <section className={`card etravel ${stage}`} aria-label="eTravel registration">
      <p className="eyebrow">{stage === 'open' ? 'Do this now' : 'Before you fly'}</p>
      <h2>Register on eTravel</h2>
      <p>
        Compulsory and <b>free</b> for everyone arriving in the Philippines. Register within 72 hours before you land in Manila, then save the QR code
        (screenshot or print it) for check-in, immigration and customs.
      </p>
      <p className="etwhen">
        <Icon name="clock" size={18} />
        {stage === 'open'
          ? <span>Open now until you land{w.exact ? `, ${when(w.arrival, true)}` : ''}.</span>
          : <span>Opens {w.exact ? '' : 'from '}<b>{opens}</b> (Manila time){w.exact ? ', 72 hours before your flight lands' : '. Add your flight for the exact time'}.</span>}
      </p>
      <p className="etwarn">
        Only use <b>etravel.gov.ph</b> or the official <b>eGovPH</b> app. It’s free: any site asking for payment is a scam.
      </p>
      <div className="row">
        <a className={`btn ${stage === 'open' ? 'primary' : ''}`} href={ETRAVEL_URL} target="_blank" rel="noopener noreferrer">
          Open etravel.gov.ph <Icon name="right" size={16} />
        </a>
        <button className="btn ghost" onClick={toggle}><Icon name="check" size={16} /> I’ve done it</button>
      </div>
    </section>
  )
}

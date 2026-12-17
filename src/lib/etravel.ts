import type { Flight } from './flights'

/** The only official place to register. Registration is free. */
export const ETRAVEL_URL = 'https://etravel.gov.ph'
const HOUR = 3600_000

export type ETravelWindow = {
  arrival: number // when you land in Manila (ms)
  opens: number // the earliest you can register (ms)
  exact: boolean // false when we only know the arrival date
}

/**
 * When the eTravel window opens: 72 hours before landing in Manila.
 * Uses your own outbound flight into MNL if you've added one, else the first trip day.
 * With no landing time, it opens two days before the landing date, which is safe for
 * any landing time that day.
 */
export function etravelWindow(flights: Flight[], uid: string, tripStart: string): ETravelWindow {
  const mine = flights
    .filter(f => f.user_id === uid && f.direction === 'out' && f.to_code.toUpperCase() === 'MNL')
    .sort((a, b) => (a.arrive_date ?? a.depart_date).localeCompare(b.arrive_date ?? b.depart_date))[0]
  const date = mine ? mine.arrive_date ?? mine.depart_date : tripStart
  const time = mine?.arrive_time?.slice(0, 5)
  if (time) {
    const arrival = Date.parse(`${date}T${time}:00+08:00`) // Manila time
    return { arrival, opens: arrival - 72 * HOUR, exact: true }
  }
  // Landing time unknown: start two days before the landing date, so registering
  // is within 72 hours whatever time of day the flight lands.
  const midnight = Date.parse(`${date}T00:00:00+08:00`)
  return { arrival: midnight + 24 * HOUR - 60_000, opens: midnight - 48 * HOUR, exact: false }
}

export type ETravelStage = 'early' | 'open' | 'arrived'
export const stageAt = (w: ETravelWindow, now: number): ETravelStage =>
  now >= w.arrival ? 'arrived' : now >= w.opens ? 'open' : 'early'

const DONE = 'etravel-done'
export const etravelDone = () => localStorage.getItem(DONE) === '1'
export const setETravelDone = (v: boolean) => (v ? localStorage.setItem(DONE, '1') : localStorage.removeItem(DONE))

import { days, trip, type Day } from '../data/itinerary'

/** Everything here is worked out from the itinerary data, so changing the data changes the app. */
const toTime = (iso: string) => Date.parse(`${iso}T00:00:00Z`)
const nightsBetween = (from: string, to: string) => Math.round((toTime(to) - toTime(from)) / 86400000)
const short = (iso: string) => new Date(`${iso}T00:00:00Z`).toLocaleDateString('en-AU', { day: 'numeric', month: 'short', timeZone: 'UTC' })

export const tripStart = days[0].date
export const tripEnd = days[days.length - 1].date
export const totalNights = trip.stops.reduce((n, s) => n + nightsBetween(s.from, s.to), 0)
export const totalRounds = days.filter(d => d.round).length

/** "20–26 Feb" (or "28 Feb – 3 Mar" across months). */
export function dateRange() {
  const a = new Date(`${tripStart}T00:00:00Z`), b = new Date(`${tripEnd}T00:00:00Z`)
  const month = (d: Date) => d.toLocaleDateString('en-AU', { month: 'short', timeZone: 'UTC' })
  return a.getUTCMonth() === b.getUTCMonth()
    ? `${a.getUTCDate()}–${b.getUTCDate()} ${month(b)}`
    : `${short(tripStart)} – ${short(tripEnd)}`
}

export const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`

export const stops = trip.stops.map(s => {
  const nights = nightsBetween(s.from, s.to)
  const rounds = days.filter(d => d.round && d.date >= s.from && d.date < s.to).length
  return { ...s, nights, rounds, when: s.to > s.from && nights > 1 ? `${short(s.from)} – ${short(s.to)}` : short(s.from) }
})

export type Phase = 'before' | 'during' | 'after'
export const phaseOf = (today: string): Phase => (today < tripStart ? 'before' : today > tripEnd ? 'after' : 'during')
export const daysUntilStart = (today: string) => Math.round((toTime(tripStart) - toTime(today)) / 86400000)

/** The main thing happening that day, for the date selector. */
export function dayIcon(d: Day) {
  const text = (d.items ?? []).map(i => `${i.time} ${i.title}`).join(' ').toLowerCase()
  if (d.round) return 'flag'
  if (d.flights || d === days[days.length - 1]) return 'plane'
  if (/leave|head back|travel|transfer/.test(text)) return 'car'
  if (/dinner|lunch|breakfast|meal/.test(text)) return 'meal'
  return 'calendar'
}

export function itemIcon(time: string, title: string) {
  const t = `${time} ${title}`.toLowerCase()
  if (time === 'Stay') return 'bed'
  if (/leave|head back|travel|transfer/.test(t)) return 'car'
  if (/dinner|lunch|breakfast|meal/.test(t)) return 'meal'
  if (/pool|beach/.test(t) && !/beers/.test(t)) return 'sun'
  if (/club|beers|bar|drinks|night/.test(t)) return 'drink'
  return 'calendar'
}

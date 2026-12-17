import { describe, expect, it } from 'vitest'
import { etravelWindow, stageAt } from './etravel'
import type { Flight } from './flights'

const f = (o: Partial<Flight>): Flight => ({
  id: 1, user_id: 'me', direction: 'out', airline: null, flight_no: 'PR 224', from_code: 'PER', to_code: 'MNL',
  depart_date: '2027-02-20', depart_time: '08:40', arrive_date: '2027-02-20', arrive_time: '15:35', notes: null, ...o,
})

describe('eTravel window', () => {
  it('opens 72 hours before your own flight lands in Manila', () => {
    const w = etravelWindow([f({})], 'me', '2027-02-20')
    expect(new Date(w.opens).toISOString()).toBe('2027-02-17T07:35:00.000Z') // 15:35 Manila on the 17th
    expect(w.exact).toBe(true)
    expect(stageAt(w, Date.parse('2027-02-17T07:34:00Z'))).toBe('early')
    expect(stageAt(w, Date.parse('2027-02-18T00:00:00Z'))).toBe('open')
    expect(stageAt(w, w.arrival)).toBe('arrived')
  })
  it('falls back to the trip start, two days before, without a flight', () => {
    const w = etravelWindow([f({ user_id: 'someone else' })], 'me', '2027-02-20')
    expect(new Date(w.opens).toISOString()).toBe('2027-02-17T16:00:00.000Z') // midnight Manila starting the 18th
    expect(w.exact).toBe(false)
  })
  it('ignores return flights and flights not into Manila', () => {
    const w = etravelWindow([f({ direction: 'return' }), f({ to_code: 'CRK' })], 'me', '2027-02-21')
    expect(w.exact).toBe(false)
  })
})

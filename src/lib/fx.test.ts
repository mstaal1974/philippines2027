import { describe, expect, it } from 'vitest'
import { money, parseAmount, parseRates } from './fx'

describe('fx', () => {
  it('turns pesos-per-unit rates into home-per-peso', () => {
    const r = parseRates({ date: '2026-12-16', rates: { AUD: 0.025, INR: 1.5 } }, 1)!
    expect(r.perUnit.AUD).toBeCloseTo(40)
    expect(r.perUnit.INR).toBeCloseTo(2 / 3)
    expect(r).toMatchObject({ date: '2026-12-16', fetchedAt: 1 })
  })
  it('rejects a reply missing a currency', () => {
    expect(parseRates({ date: '2026-12-16', rates: { AUD: 0.025 } })).toBeNull()
    expect(parseRates(null)).toBeNull()
  })
  it('reads typed amounts', () => {
    expect(parseAmount('1,500')).toBe(1500)
    expect(parseAmount(' 2.5 ')).toBe(2.5)
    expect(parseAmount('')).toBeNull()
    expect(parseAmount('abc')).toBeNull()
  })
  it('formats money per currency', () => {
    expect(money(1500, 'PHP')).toBe('₱1,500')
    expect(money(39.254, 'AUD')).toBe('A$39.25')
    expect(money(250000, 'INR')).toBe('₹2,50,000')
  })
})

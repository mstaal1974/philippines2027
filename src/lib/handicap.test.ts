import { describe, expect, it } from 'vitest'
import { courseHandicap, strokesOnHole, stablefordPoints, cardTotals } from './handicap'
import { courses } from '../data/courses'

const c = courses.vista

describe('handicap', () => {
  it('course handicap uses slope and rating', () => {
    expect(courseHandicap(18, { ...c, slope: 113, rating: 72 })).toBe(18)
    expect(courseHandicap(10.4, { ...c, slope: 130, rating: 73.5 })).toBe(13) // 11.96 + 1.5 = 13.46
  })
  it('the Vista uses no slope: course handicap is the index', () => {
    expect(courseHandicap(12.4, c)).toBe(12)
    expect(courseHandicap(27, c)).toBe(27)
  })
  it('no course applies a slope or rating', () => {
    for (const k of Object.values(courses)) expect([k.slope, k.rating]).toEqual([null, null])
    expect(courseHandicap(15.6, courses.mimosa)).toBe(16)
  })
  it('Hann Reserve adds 2 to everyone', () => {
    expect(courseHandicap(12.4, courses.hann)).toBe(14)
    expect(courseHandicap(0, courses.hann)).toBe(2)
    expect(courseHandicap(null, courses.hann)).toBe(0)
  })
  it('allocates strokes by stroke index', () => {
    expect(strokesOnHole(18, 18)).toBe(1)
    expect(strokesOnHole(20, 1)).toBe(2)
    expect(strokesOnHole(20, 2)).toBe(2)
    expect(strokesOnHole(20, 3)).toBe(1)
    expect(strokesOnHole(5, 6)).toBe(0)
    expect(strokesOnHole(-2, 18)).toBe(-1)
    expect(strokesOnHole(-2, 16)).toBe(0)
  })
  it('scores stableford', () => {
    expect(stablefordPoints(4, 4, 0)).toBe(2)
    expect(stablefordPoints(5, 4, 1)).toBe(2)
    expect(stablefordPoints(9, 4, 1)).toBe(0)
    expect(stablefordPoints(3, 5, 1)).toBe(5)
  })
  it('totals a card', () => {
    const t = cardTotals(c, 18, c.par.map(p => p + 1))
    expect(t.gross).toBe(90)
    expect(t.net).toBe(72)
    expect(t.points).toBe(36)
  })
})

import type { Course } from '../data/courses'

/**
 * WHS course handicap: HI × (Slope / 113) + (Course Rating − Par), rounded.
 * A course with no slope or rating set uses the index as it is.
 * Any extra strokes for the course are then added for everyone.
 */
export function courseHandicap(index: number | null | undefined, course: Course, allowance = 1): number {
  if (index == null || Number.isNaN(index)) return 0
  const par = course.par.reduce((a, b) => a + b, 0)
  const ch = index * ((course.slope ?? 113) / 113) + ((course.rating ?? par) - par)
  return Math.round((Math.round(ch) + (course.extra ?? 0)) * allowance)
}

/**
 * Strokes received on a hole of the given stroke index.
 * Plus handicaps give strokes back starting from SI 18.
 */
export function strokesOnHole(playingHcp: number, si: number): number {
  if (playingHcp >= 0) {
    const base = Math.floor(playingHcp / 18)
    return base + (si <= playingHcp % 18 ? 1 : 0)
  }
  const plus = -playingHcp
  const base = Math.floor(plus / 18)
  const give = base + (si > 18 - (plus % 18) ? 1 : 0)
  return give === 0 ? 0 : -give
}

export function stablefordPoints(gross: number, par: number, received: number): number {
  return Math.max(0, 2 + par + received - gross)
}

export type HoleScore = { hole: number; strokes: number | null }

export type CardTotals = {
  holesPlayed: number
  gross: number
  net: number
  points: number
  toPar: number // gross vs par for holes played
  out: number
  in: number
}

export function cardTotals(course: Course, playingHcp: number, strokes: (number | null)[]): CardTotals {
  const t: CardTotals = { holesPlayed: 0, gross: 0, net: 0, points: 0, toPar: 0, out: 0, in: 0 }
  strokes.forEach((s, i) => {
    if (s == null) return
    const rec = strokesOnHole(playingHcp, course.si[i])
    t.holesPlayed++
    t.gross += s
    t.net += s - rec
    t.points += stablefordPoints(s, course.par[i], rec)
    t.toPar += s - course.par[i]
    if (i < 9) t.out += s
    else t.in += s
  })
  return t
}

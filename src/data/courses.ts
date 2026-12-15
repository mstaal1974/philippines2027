export type Course = {
  id: string
  name: string
  layout: string
  /** Tee played — course rating and slope for these tees. */
  tee: string
  rating: number
  slope: number
  par: number[] // 18 holes
  si: number[] // stroke index, 18 holes
  /** Set to true once par / SI / rating / slope are checked against the club's scorecard. */
  verified: boolean
}

// ⚠️ PLACEHOLDER DATA — par, stroke index, rating and slope below are a generic
// par-72 layout, NOT the real cards. Replace with each club's official
// scorecard values before the trip, then set `verified: true`.
const GENERIC_PAR = [4, 4, 3, 5, 4, 4, 3, 4, 5, 4, 4, 3, 5, 4, 4, 3, 4, 5]
const GENERIC_SI = [7, 3, 15, 11, 1, 9, 17, 5, 13, 8, 4, 16, 12, 2, 10, 18, 6, 14]

export const courses: Record<string, Course> = {
  vista: {
    id: 'vista',
    name: 'The Vista Country Club',
    layout: '18 holes',
    tee: 'Men’s',
    rating: 72,
    slope: 125,
    par: GENERIC_PAR,
    si: GENERIC_SI,
    verified: false,
  },
  mimosa: {
    id: 'mimosa',
    name: 'Mimosa Plus Golf Course',
    layout: 'Mountain View Course',
    tee: 'Men’s',
    rating: 72,
    slope: 125,
    par: GENERIC_PAR,
    si: GENERIC_SI,
    verified: false,
  },
  hann: {
    id: 'hann',
    name: 'Hann Reserve',
    layout: 'Dragon’s Landing',
    tee: 'Men’s',
    rating: 72,
    slope: 125,
    par: GENERIC_PAR,
    si: GENERIC_SI,
    verified: false,
  },
}

export const rounds = [
  { no: 1, date: '22 Feb', course: courses.vista },
  { no: 2, date: '23 Feb', course: courses.mimosa },
  { no: 3, date: '24 Feb', course: courses.hann },
] as const

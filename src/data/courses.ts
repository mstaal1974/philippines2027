export type Course = {
  id: string
  name: string
  layout: string
  /** Tee played — course rating and slope for these tees. */
  tee: string
  /** null: not used, so the course handicap is the player's index (rating taken as par, slope as 113). */
  rating: number | null
  slope: number | null
  /** Extra strokes everyone gets at this course, added to their course handicap. */
  extra?: number
  par: number[] // 18 holes
  si: number[] // stroke index, 18 holes
  /** Values still to be confirmed from the club's card, e.g. ['stroke index']. Empty once complete. */
  unconfirmed: string[]
}

// No course applies a slope or rating (both null): course handicap is the player's
// handicap index, plus any extra strokes the group has set for that course.

export const courses: Record<string, Course> = {
  vista: {
    id: 'vista',
    name: 'The Vista Country Club',
    layout: '18 holes',
    tee: 'Blue / White',
    // From the club scorecard (par 72; Blue 6,333 m, White 5,867 m). No slope or rating
    // is applied here, so everyone plays off their handicap index.
    rating: null,
    slope: null,
    par: [4, 4, 5, 3, 4, 4, 3, 5, 4, 4, 3, 5, 4, 4, 5, 4, 3, 4],
    si: [6, 10, 4, 8, 16, 2, 14, 18, 12, 13, 17, 15, 7, 3, 11, 5, 9, 1],
    unconfirmed: [],
  },
  mimosa: {
    id: 'mimosa',
    name: 'Mimosa Plus Golf Course',
    layout: 'Mountainview Course',
    tee: 'Gold / Blue / White',
    // No slope or rating: everyone plays off their index.
    rating: null,
    slope: null,
    par: [5, 3, 4, 4, 5, 3, 4, 3, 4, 5, 4, 4, 5, 3, 4, 3, 4, 5],
    si: [3, 13, 5, 11, 9, 17, 1, 15, 7, 6, 12, 10, 2, 18, 4, 16, 14, 8],
    unconfirmed: [],
  },
  hann: {
    id: 'hann',
    name: 'Hann Reserve',
    layout: 'Dragon’s Landing · 7,255 yds',
    tee: '72·M',
    // Group rule: no slope or rating; everyone plays off their index plus 2.
    rating: null,
    slope: null,
    extra: 2,
    par: [4, 4, 5, 4, 3, 5, 4, 3, 4, 4, 4, 3, 4, 5, 4, 3, 5, 4],
    // ⚠️ Placeholder stroke index — not on the card supplied. Replace with the club's values.
    si: [1, 3, 5, 7, 9, 11, 13, 15, 17, 2, 4, 6, 8, 10, 12, 14, 16, 18],
    unconfirmed: ['stroke index'],
  },
}

export const rounds = [
  { no: 1, date: '22 Feb', course: courses.vista },
  { no: 2, date: '23 Feb', course: courses.mimosa },
  { no: 3, date: '24 Feb', course: courses.hann },
] as const

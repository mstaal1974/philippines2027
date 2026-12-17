export type Item = { time: string; title: string; detail?: string; place?: string }
export type Flight = { carrier: string; from: string; to: string; detail: string }
export type Pic = { src: string; caption: string }

export type Day = {
  id: string
  date: string // ISO date
  day: string
  weekday: string
  title: string
  lead?: string
  image: string
  round?: { no: 1 | 2 | 3; course: string }
  flights?: Flight[]
  items?: Item[]
  tip?: string
  pics?: Pic[]
}

export const trip = {
  title: 'Philippines golf tour',
  dates: '20–26 February 2027',
  status: 'Preliminary plan',
  cover: '/img/cover.jpg',
  facts: [
    { big: '6 nights', small: 'Manila · Angeles City' },
    { big: '3 rounds', small: 'Vista · Mimosa · Hann' },
    { big: '2 cities', small: 'BNE & PER departures' },
  ],
  overview:
    'Fly into Manila, run north to Angeles City for three rounds and the nightlife, then back to the airport hotel before heading home.',
  name: 'Manila & Angeles City',
  /** Wide photo for the top of the dashboard. `cover` is the fallback. */
  hero: '/img/vista.jpg',
  /** Where the group sleeps, in order: check-in date to check-out date. Nights and rounds are worked out from these. */
  stops: [
    { name: 'Manila', hotel: 'New Coast Hotel Manila', from: '2027-02-20', to: '2027-02-21', image: '/img/manila.jpg', place: 'New Coast Hotel Manila' },
    { name: 'Angeles City', hotel: 'Central Park Tower Resort', from: '2027-02-21', to: '2027-02-25', image: '/img/angeles.jpg', place: 'Central Park Tower Resort Angeles City' },
    { name: 'Pasay, Manila', hotel: 'Hilton (Airport)', from: '2027-02-25', to: '2027-02-26', image: '/img/hilton-pasay.jpg', place: 'Hilton Manila Pasay' },
  ],
}

export const days: Day[] = [
  {
    id: 'd20',
    date: '2027-02-20',
    day: '20',
    weekday: 'Sat',
    title: 'Arrive Manila',
    image: '/img/arrive.jpg',
    flights: [
      { carrier: 'Qantas QF 97', from: 'BNE', to: 'MNL', detail: 'Departs 2:05 pm · arrives 8:20 pm' },
      { carrier: 'Philippine Airlines PR 224', from: 'PER', to: 'MNL', detail: 'Departs 8:40 am · arrives 3:35 pm' },
    ],
    items: [
      { time: 'Stay', title: 'New Coast Hotel Manila', detail: 'First night in the city', place: 'New Coast Hotel Manila' },
      {
        time: 'Late',
        title: 'Pool and beers at Midnight Haven',
        detail: 'Pool tables, cold San Miguel and a good catch-up to start the trip',
        place: 'Midnight Haven Manila',
      },
    ],
    pics: [{ src: '/img/midnight-haven-pool.jpg', caption: 'Midnight Haven' }],
  },
  {
    id: 'd21',
    date: '2027-02-21',
    day: '21',
    weekday: 'Sun',
    title: 'North to Angeles City',
    image: '/img/aqua.jpg',
    items: [
      { time: '11 am', title: 'Leave Manila', detail: 'Travel up to Angeles City' },
      {
        time: 'Stay',
        title: 'Central Park Tower Resort',
        detail: 'Executive Plus Room · home base for four nights',
        place: 'Central Park Tower Resort Angeles City',
      },
      { time: 'Arvo', title: 'Aqua beach club', detail: 'Pool, drinks and settling in', place: 'Aqua beach club Angeles City' },
      { time: '6 pm', title: 'Club Atlantis or Club XS', detail: 'Night one out — pick one and get there early' },
    ],
    tip: 'Trust us — getting there later means missing out.',
    pics: [
      { src: '/img/club-atlantis.jpg', caption: 'Club Atlantis' },
      { src: '/img/club-xs.jpg', caption: 'Club XS' },
    ],
  },
  {
    id: 'd22',
    date: '2027-02-22',
    day: '22',
    weekday: 'Mon',
    title: 'The Vista Country Club',
    lead: 'First round of the tour, out of the Angeles City base.',
    image: '/img/vista.jpg',
    round: { no: 1, course: 'vista' },
    items: [{ time: 'Golf', title: 'Round 1 of 3', detail: 'The Vista Country Club', place: 'The Vista Country Club Pampanga' }],
  },
  {
    id: 'd23',
    date: '2027-02-23',
    day: '23',
    weekday: 'Tue',
    title: 'Mimosa Plus Golf Course',
    lead: 'Playing the Mountain View Course.',
    image: '/img/mimosa.jpg',
    round: { no: 2, course: 'mimosa' },
    items: [{ time: 'Golf', title: 'Round 2 of 3', detail: 'Mountain View Course', place: 'Mimosa Plus Golf Course Clark' }],
  },
  {
    id: 'd24',
    date: '2027-02-24',
    day: '24',
    weekday: 'Wed',
    title: "Hann Reserve Dragon's Landing",
    lead: 'Final round of the trip.',
    image: '/img/hann.jpg',
    round: { no: 3, course: 'hann' },
    items: [{ time: 'Golf', title: 'Round 3 of 3', detail: "Dragon's Landing", place: 'Hann Reserve Golf Clark' }],
  },
  {
    id: 'd25',
    date: '2027-02-25',
    day: '25',
    weekday: 'Thu',
    title: 'Back to Manila',
    image: '/img/hilton-pasay.jpg',
    items: [
      { time: 'AM', title: 'Morning DS', detail: 'Last morning in Angeles City' },
      { time: 'Lunch', title: 'Head back to Manila', detail: 'Check out and travel south' },
      { time: 'Stay', title: 'Hilton Pasay', detail: 'Airport hotel', place: 'Hilton Manila Pasay' },
      { time: 'Arvo', title: 'Pool afternoon', detail: 'Wind down before the flight' },
    ],
  },
  {
    id: 'd26',
    date: '2027-02-26',
    day: '26',
    weekday: 'Fri',
    title: 'Head home',
    lead: 'Flights back to Brisbane and Perth. Return flight details still to be confirmed.',
    image: '/img/home.jpg',
  },
]

export const mapsSearchUrl = (q: string) =>
  `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(q)}`
export const mapsDirectionsUrl = (q: string) =>
  `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(q)}`

/** The group flights from the plan, offered as one-tap quick-adds on the Flights screen. */
export const groupFlights = [
  { label: 'Qantas QF 97 · BNE → MNL', direction: 'out', airline: 'Qantas', flight_no: 'QF 97', from_code: 'BNE', to_code: 'MNL',
    depart_date: '2027-02-20', depart_time: '14:05', arrive_date: '2027-02-20', arrive_time: '20:20' },
  { label: 'Philippine Airlines PR 224 · PER → MNL', direction: 'out', airline: 'Philippine Airlines', flight_no: 'PR 224', from_code: 'PER', to_code: 'MNL',
    depart_date: '2027-02-20', depart_time: '08:40', arrive_date: '2027-02-20', arrive_time: '15:35' },
] as const

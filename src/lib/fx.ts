import { useEffect, useState } from 'react'

/** Home currencies the group converts pesos into. */
export const HOMES = ['AUD', 'INR'] as const
export type Home = (typeof HOMES)[number]

/** Pesos per one unit of each home currency, e.g. { AUD: 38.2 }. */
export type Rates = { date: string; fetchedAt: number; perUnit: Record<Home, number> }

const KEY = 'fx-php'
const HOME_KEY = 'fx-home'
const STALE_MS = 12 * 60 * 60 * 1000
// European Central Bank reference rates, free and keyless.
const URL = `https://api.frankfurter.dev/v1/latest?base=PHP&symbols=${HOMES.join(',')}`

export function readRates(): Rates | null {
  try {
    const r = JSON.parse(localStorage.getItem(KEY) ?? 'null') as Rates | null
    return r && HOMES.every(h => r.perUnit?.[h] > 0) ? r : null
  } catch {
    return null
  }
}

/** Turns the API's "1 peso = x" answer into "1 home unit = y pesos". */
export function parseRates(json: unknown, now = Date.now()): Rates | null {
  const j = json as { date?: string; rates?: Record<string, number> }
  if (!j?.date || !j.rates) return null
  const perUnit = {} as Record<Home, number>
  for (const h of HOMES) {
    const x = j.rates[h]
    if (!(x > 0)) return null
    perUnit[h] = 1 / x
  }
  return { date: j.date, fetchedAt: now, perUnit }
}

/** Today's rates: the saved copy at once, then a fresh one when it's over 12 hours old. */
export function useRates() {
  const [rates, setRates] = useState<Rates | null>(readRates)
  const [status, setStatus] = useState<'idle' | 'loading' | 'offline'>('idle')
  useEffect(() => {
    if (rates && Date.now() - rates.fetchedAt < STALE_MS) return
    let live = true
    setStatus('loading')
    fetch(URL)
      .then(r => (r.ok ? r.json() : Promise.reject(new Error(String(r.status)))))
      .then(json => {
        const next = parseRates(json)
        if (!next) throw new Error('bad rates')
        localStorage.setItem(KEY, JSON.stringify(next))
        if (live) { setRates(next); setStatus('idle') }
      })
      .catch(() => live && setStatus('offline'))
    return () => { live = false }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])
  return { rates, status }
}

export function useHome(): [Home, (h: Home) => void] {
  const [home, setHome] = useState<Home>(() => {
    const saved = localStorage.getItem(HOME_KEY)
    return (HOMES as readonly string[]).includes(saved ?? '') ? (saved as Home) : 'AUD'
  })
  return [home, h => { localStorage.setItem(HOME_KEY, h); setHome(h) }]
}

/** Reads what someone typed: "1,500" or "1500.5". Empty or junk is null. */
export function parseAmount(s: string): number | null {
  const n = Number(s.replace(/[,\s]/g, ''))
  return s.trim() && Number.isFinite(n) && n >= 0 ? n : null
}

const LOCALE: Record<Home | 'PHP', string> = { PHP: 'en-PH', AUD: 'en-AU', INR: 'en-IN' }

/** Money with its symbol: ₱1,500, A$39.25, ₹3,240. Pesos and rupees drop the cents above 100. */
export function money(n: number, cur: Home | 'PHP') {
  const cents = cur === 'AUD' || n < 100
  const s = new Intl.NumberFormat(LOCALE[cur], {
    style: 'currency', currency: cur, minimumFractionDigits: cents ? 2 : 0, maximumFractionDigits: cents ? 2 : 0,
  }).format(n)
  // "A$" so dollars can't be mistaken for another currency in a mixed group.
  return cur === 'AUD' ? s.replace('$', 'A$') : s
}

/** A number for an input box, without the symbol. */
export function plain(n: number, cur: Home | 'PHP') {
  const cents = cur === 'AUD' || n < 100
  return new Intl.NumberFormat(LOCALE[cur], { maximumFractionDigits: cents ? 2 : 0 }).format(n)
}

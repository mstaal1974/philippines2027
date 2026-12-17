import { useEffect, useState } from 'react'

export type DayWeather = { date: string; code: number; max: number; min: number; rain: number }

// Where the group sleeps each night, for the forecast.
export const placeFor = (date: string) =>
  date >= '2027-02-21' && date <= '2027-02-24'
    ? { name: 'Angeles City', lat: 15.15, lng: 120.59 }
    : { name: 'Manila', lat: 14.55, lng: 121.02 }

/** Daily forecast from Open-Meteo (free, no key). Only available ~16 days ahead. */
export function useWeather(date: string | null) {
  const [w, setW] = useState<DayWeather | null>(null)
  useEffect(() => {
    setW(null)
    if (!date) return
    const days = (new Date(`${date}T00:00:00Z`).getTime() - Date.now()) / 86400000
    if (days > 15 || days < -1) return
    const p = placeFor(date)
    const q = new URLSearchParams({
      latitude: String(p.lat),
      longitude: String(p.lng),
      daily: 'weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max',
      timezone: 'Asia/Manila',
      start_date: date,
      end_date: date,
    })
    fetch(`https://api.open-meteo.com/v1/forecast?${q}`)
      .then(r => (r.ok ? r.json() : null))
      .then(j => {
        const d = j?.daily
        if (!d?.time?.length) return
        setW({ date, code: d.weather_code[0], max: d.temperature_2m_max[0], min: d.temperature_2m_min[0], rain: d.precipitation_probability_max[0] ?? 0 })
      })
      .catch(() => {})
  }, [date])
  return w
}

/** [icon name, words] for an Open-Meteo weather code. */
export function describe(code: number): [string, string] {
  if (code === 0) return ['sun', 'Sunny']
  if (code <= 2) return ['cloudsun', 'Partly cloudy']
  if (code === 3) return ['cloud', 'Cloudy']
  if (code <= 48) return ['fog', 'Fog']
  if (code <= 67 || (code >= 80 && code <= 82)) return ['rain', 'Showers']
  if (code >= 95) return ['storm', 'Thunderstorms']
  return ['mixed', 'Mixed']
}

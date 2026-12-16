export function getPosition(): Promise<GeolocationPosition> {
  return new Promise((resolve, reject) => {
    if (!('geolocation' in navigator)) return reject(new Error('Location is not available on this device.'))
    navigator.geolocation.getCurrentPosition(resolve, err => reject(new Error(geoError(err))), {
      enableHighAccuracy: true,
      timeout: 15000,
      maximumAge: 10000,
    })
  })
}

export function geoError(err: GeolocationPositionError) {
  if (err.code === err.PERMISSION_DENIED) return 'Location permission was denied. Allow it in your browser settings.'
  if (err.code === err.TIMEOUT) return 'Timed out finding your location. Try again outside or with Wi‑Fi on.'
  return 'Could not find your location.'
}

declare const __GOOGLE_MAPS_API_KEY__: string
declare const __GOOGLE_MAPS_MAP_ID__: string

// Resolved at build time in vite.config.ts from GOOGLE_MAPS_* (or VITE_GOOGLE_MAPS_*).
export const MAPS_KEY = __GOOGLE_MAPS_API_KEY__
export const MAP_ID = __GOOGLE_MAPS_MAP_ID__ || undefined

export const pinUrl = (lat: number, lng: number) => `https://www.google.com/maps/search/?api=1&query=${lat},${lng}`
export const directionsUrl = (lat: number, lng: number) =>
  `https://www.google.com/maps/dir/?api=1&destination=${lat},${lng}`

export function staticMapUrl(lat: number, lng: number, w = 600, h = 300) {
  if (!MAPS_KEY) return null
  const p = new URLSearchParams({
    center: `${lat},${lng}`,
    zoom: '16',
    size: `${w}x${h}`,
    scale: '2',
    markers: `color:0xff6a3d|${lat},${lng}`,
    key: MAPS_KEY,
  })
  return `https://maps.googleapis.com/maps/api/staticmap?${p}`
}

export function timeAgo(iso: string) {
  const s = Math.round((Date.now() - new Date(iso).getTime()) / 1000)
  if (s < 60) return 'just now'
  if (s < 3600) return `${Math.floor(s / 60)} min ago`
  if (s < 86400) return `${Math.floor(s / 3600)} h ago`
  return new Date(iso).toLocaleDateString()
}

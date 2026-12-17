import { useEffect, useRef, useState } from 'react'
import { APIProvider, Map, AdvancedMarker, useMap } from '@vis.gl/react-google-maps'
import { supabase, type Location } from '../lib/supabase'
import { useAuth } from '../lib/auth'
import { useMembers, nameOf, colorOf, initials } from '../lib/members'
import { MAPS_KEY, MAP_ID, getPosition, geoError, directionsUrl, timeAgo } from '../lib/geo'
import { days, mapsSearchUrl } from '../data/itinerary'
import { notify } from '../lib/push'
import { Skeleton } from '../components/Skeleton'

const ANGELES = { lat: 15.16, lng: 120.59 }
const SHARE_KEY = 'share-live-location'

export default function MapPage() {
  const { session } = useAuth()
  const { byId } = useMembers()
  const me = session!.user.id
  const [locs, setLocs] = useState<Location[]>([])
  const [loaded, setLoaded] = useState(false)
  const [sharing, setSharing] = useState(() => localStorage.getItem(SHARE_KEY) === '1')
  const [status, setStatus] = useState<string | null>(null)
  const [focus, setFocus] = useState<{ lat: number; lng: number } | null>(null)
  const lastSent = useRef(0)

  // Load and follow everyone's shared locations.
  useEffect(() => {
    supabase.from('locations').select('*').then(({ data }) => {
      if (data) setLocs(data as Location[])
      setLoaded(true)
    })
    const ch = supabase
      .channel('locations')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'locations' }, p => {
        if (p.eventType === 'DELETE') setLocs(l => l.filter(x => x.user_id !== (p.old as Location).user_id))
        else setLocs(l => [...l.filter(x => x.user_id !== (p.new as Location).user_id), p.new as Location])
      })
      .subscribe()
    return () => {
      supabase.removeChannel(ch)
    }
  }, [])

  // Publish my position while sharing is on and this screen is open.
  useEffect(() => {
    localStorage.setItem(SHARE_KEY, sharing ? '1' : '0')
    if (!sharing) return
    if (!('geolocation' in navigator)) {
      setStatus('Location is not available on this device.')
      return
    }
    const id = navigator.geolocation.watchPosition(
      async pos => {
        if (Date.now() - lastSent.current < 15000) return
        lastSent.current = Date.now()
        const { latitude: lat, longitude: lng, accuracy } = pos.coords
        const { error } = await supabase
          .from('locations')
          .upsert({ user_id: me, lat, lng, accuracy, updated_at: new Date().toISOString() })
        setStatus(error ? error.message : null)
      },
      err => setStatus(geoError(err)),
      { enableHighAccuracy: true, maximumAge: 10000 },
    )
    return () => navigator.geolocation.clearWatch(id)
  }, [sharing, me])

  const toggle = async () => {
    if (sharing) {
      setSharing(false)
      lastSent.current = 0
      await supabase.from('locations').delete().eq('user_id', me)
      setLocs(l => l.filter(x => x.user_id !== me))
    } else setSharing(true)
  }

  const sendToChat = async () => {
    setStatus('Finding you…')
    try {
      const pos = await getPosition()
      const { data, error } = await supabase
        .from('messages')
        .insert({ lat: pos.coords.latitude, lng: pos.coords.longitude })
        .select('id')
        .single()
      setStatus(error ? error.message : 'Location sent to the group chat.')
      if (data) notify({ type: 'message', messageId: data.id }).catch(() => {})
    } catch (e) {
      setStatus((e as Error).message)
    }
  }

  const places = days.flatMap(d => (d.items ?? []).filter(i => i.place).map(i => ({ ...i, day: `${d.day} ${d.weekday}` })))

  return (
    <div className="page mappage">
      <header className="pagehead"><h1>Where’s everyone?</h1></header>

      {MAPS_KEY ? (
        <APIProvider apiKey={MAPS_KEY}>
          <div className="mapbox">
            <Map defaultCenter={ANGELES} defaultZoom={12} mapId={MAP_ID ?? 'DEMO_MAP_ID'} gestureHandling="greedy"
              disableDefaultUI clickableIcons={false}>
              {locs.map(l => (
                <AdvancedMarker key={l.user_id} position={{ lat: l.lat, lng: l.lng }} title={nameOf(byId[l.user_id])}
                  onClick={() => window.open(directionsUrl(l.lat, l.lng), '_blank')}>
                  <span className="avatar marker" style={{ background: colorOf(l.user_id) }}>{initials(byId[l.user_id])}</span>
                </AdvancedMarker>
              ))}
              <FitTo locs={locs} focus={focus} />
            </Map>
          </div>
        </APIProvider>
      ) : (
        <p className="panel warn">Add <code>GOOGLE_MAPS_API_KEY</code> in Vercel (then redeploy) to show the live map. Location links below still work.</p>
      )}

      <div className="row gap">
        <button className={`btn ${sharing ? 'live' : 'primary'}`} onClick={toggle}>
          {sharing ? '● Sharing live — tap to stop' : 'Share my live location'}
        </button>
        <button className="btn ghost" onClick={sendToChat}>Send to chat</button>
      </div>
      {status && <p className="muted small" role="status">{status}</p>}
      <p className="muted small">Live sharing updates while the app is open on this screen. Stopping removes your pin.</p>

      <section className="panel">
        <h2 className="h-sm">On the map</h2>
        {!loaded ? (
          <Skeleton rows={2} label="Loading locations" />
        ) : locs.length === 0 ? (
          <p className="muted">Nobody is sharing right now.</p>
        ) : (
          <ul className="people">
            {locs.map(l => (
              <li key={l.user_id}>
                <span className="avatar" style={{ background: colorOf(l.user_id) }}>{initials(byId[l.user_id])}</span>
                <button className="grow link left" onClick={() => setFocus({ lat: l.lat, lng: l.lng })}>
                  {nameOf(byId[l.user_id])} <small className="muted">· {timeAgo(l.updated_at)}</small>
                </button>
                <a className="btn sm ghost" href={directionsUrl(l.lat, l.lng)} target="_blank" rel="noreferrer">Go</a>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="panel">
        <h2 className="h-sm">Trip places</h2>
        <ul className="people">
          {places.map(p => (
            <li key={p.title}>
              <span className="daymini">{p.day}</span>
              <a className="grow" href={mapsSearchUrl(p.place!)} target="_blank" rel="noreferrer">{p.title}</a>
            </li>
          ))}
        </ul>
      </section>
    </div>
  )
}

function FitTo({ locs, focus }: { locs: Location[]; focus: { lat: number; lng: number } | null }) {
  const map = useMap()
  const fitted = useRef(false)
  useEffect(() => {
    if (!map || fitted.current || locs.length === 0) return
    fitted.current = true
    if (locs.length === 1) {
      map.setCenter({ lat: locs[0].lat, lng: locs[0].lng })
      map.setZoom(15)
    } else {
      const b = new google.maps.LatLngBounds()
      locs.forEach(l => b.extend({ lat: l.lat, lng: l.lng }))
      map.fitBounds(b, 48)
    }
  }, [map, locs])
  useEffect(() => {
    if (map && focus) {
      map.panTo(focus)
      map.setZoom(16)
    }
  }, [map, focus])
  return null
}

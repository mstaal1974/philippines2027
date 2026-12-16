import { NavLink, Navigate, Route, Routes } from 'react-router-dom'
import { useAuth } from './lib/auth'
import { MembersProvider } from './lib/members'
import { supabaseConfigured } from './lib/supabase'
import SignIn from './pages/SignIn'
import Itinerary from './pages/Itinerary'
import Chat from './pages/Chat'
import Scorecard from './pages/Scorecard'
import MapPage from './pages/MapPage'
import Profile from './pages/Profile'
import Admin from './pages/Admin'
import { Icon } from './components/Icon'

export default function App() {
  const { session, loading } = useAuth()

  if (!supabaseConfigured) return <SetupNotice />
  if (loading) return <div className="splash"><div className="spinner" /></div>
  if (!session) return <SignIn />

  return (
    <MembersProvider>
      <div className="shell">
        <main className="view">
          <Routes>
            <Route path="/" element={<Itinerary />} />
            <Route path="/chat" element={<Chat />} />
            <Route path="/scores" element={<Scorecard />} />
            <Route path="/scores/:round" element={<Scorecard />} />
            <Route path="/map" element={<MapPage />} />
            <Route path="/me" element={<Profile />} />
            <Route path="/admin" element={<Admin />} />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </main>
        <nav className="tabs" aria-label="Main">
          <NavLink to="/" end><Icon name="calendar" />Itinerary</NavLink>
          <NavLink to="/chat"><Icon name="chat" />Chat</NavLink>
          <NavLink to="/scores"><Icon name="flag" />Scores</NavLink>
          <NavLink to="/map"><Icon name="pin" />Map</NavLink>
          <NavLink to="/me"><Icon name="user" />Me</NavLink>
        </nav>
      </div>
    </MembersProvider>
  )
}

function SetupNotice() {
  return (
    <div className="center-card">
      <h1>Almost there</h1>
      <p>
        Supabase isn’t configured. Copy <code>.env.example</code> to <code>.env.local</code> and set{' '}
        <code>VITE_SUPABASE_URL</code> and <code>VITE_SUPABASE_ANON_KEY</code> (or add them in Vercel → Settings →
        Environment Variables, then redeploy).
      </p>
    </div>
  )
}

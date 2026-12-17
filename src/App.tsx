import { useEffect } from 'react'
import { Link, Navigate, Route, Routes, useLocation, useNavigationType } from 'react-router-dom'
import { useUnreadCount } from './lib/unread'
import { useAuth } from './lib/auth'
import { MembersProvider, useMembers } from './lib/members'
import { supabaseConfigured } from './lib/supabase'
import SignIn from './pages/SignIn'
import Itinerary from './pages/Itinerary'
import Chat from './pages/Chat'
import Scorecard from './pages/Scorecard'
import MapPage from './pages/MapPage'
import Profile from './pages/Profile'
import Admin from './pages/Admin'
import TeeTimes from './pages/TeeTimes'
import Flights from './pages/Flights'
import Docs from './pages/Docs'
import Polls from './pages/Polls'
import Journey from './pages/Journey'
import Currency from './pages/Currency'
import Costs from './pages/Costs'
import CostForm from './pages/CostForm'
import { Icon } from './components/Icon'
import Welcome, { useNeedsWelcome } from './components/Welcome'
import ChangePassword from './components/ChangePassword'

export default function App() {
  const { session, loading } = useAuth()

  if (!supabaseConfigured) return <SetupNotice />
  if (loading) return <div className="splash"><div className="spinner" /></div>
  if (!session) return <SignIn />
  if (session.user.user_metadata?.must_change_password) return <ChangePassword forced />

  return (
    <MembersProvider>
      <Shell />
    </MembersProvider>
  )
}

function Shell() {
  const { pathname } = useLocation()
  const { me, loaded } = useMembers()
  const needsWelcome = useNeedsWelcome()
  if (!loaded) return <div className="splash"><div className="spinner" /></div>
  if (!me) return <NoProfile />
  if (needsWelcome) return <Welcome />

  return (
      <div className="shell">
        <ScrollToTop />
        <main className="view">
          <div className="routefade" key={'/' + pathname.split('/')[1]}>
          <Routes>
            <Route path="/" element={<Itinerary />} />
            <Route path="/chat" element={<Chat />} />
            <Route path="/scores" element={<Scorecard />} />
            <Route path="/scores/:round" element={<Scorecard />} />
            <Route path="/map" element={<MapPage />} />
            <Route path="/me" element={<Profile />} />
            <Route path="/admin" element={<Admin />} />
            <Route path="/tee-times" element={<TeeTimes />} />
            <Route path="/flights" element={<Flights />} />
            <Route path="/docs" element={<Docs />} />
            <Route path="/polls" element={<Polls />} />
            <Route path="/journey" element={<Journey />} />
            <Route path="/currency" element={<Currency />} />
            <Route path="/costs" element={<Costs />} />
            <Route path="/costs/new" element={<CostForm />} />
            <Route path="/costs/:id" element={<CostForm />} />
            <Route path="/tee-times/:round" element={<TeeTimes />} />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
          </div>
        </main>
        <TabBar />
      </div>
  )
}

/** Each tab also owns the pages you reach from it, so it stays lit on those pages. */
const TABS = [
  { to: '/', label: 'Itinerary', icon: 'calendar', owns: ['/', '/flights', '/docs', '/journey', '/currency', '/costs'] },
  { to: '/chat', label: 'Chat', icon: 'chat', owns: ['/chat', '/polls'] },
  { to: '/scores', label: 'Scores', icon: 'trophy', owns: ['/scores', '/tee-times'] },
  { to: '/map', label: 'Map', icon: 'pin', owns: ['/map'] },
  { to: '/me', label: 'Me', icon: 'user', owns: ['/me', '/admin'] },
] as const

function TabBar() {
  const { pathname } = useLocation()
  const { me } = useMembers()
  const section = (p: string) => '/' + p.split('/')[1]
  const unread = useUnreadCount(me!.id, section(pathname) === '/chat')
  return (
    <nav className="tabs" aria-label="Main">
      {TABS.map(t => {
        const active = (t.owns as readonly string[]).includes(section(pathname))
        const badge = t.to === '/chat' && unread > 0
        return (
          <Link key={t.to} to={t.to} className={active ? 'active' : ''} aria-current={active ? 'page' : undefined}
            aria-label={badge ? `${t.label}, ${unread} unread` : undefined}>
            <span className="tabicon">
              <Icon name={t.icon} />
              {badge && <span className="tabbadge" aria-hidden>{unread > 9 ? '9+' : unread}</span>}
            </span>
            {t.label}
            <span className="tabdot" aria-hidden />
          </Link>
        )
      })}
    </nav>
  )
}

/** New pages open at the top. Back/forward (and in-page #day links) keep the browser's own scroll. */
function ScrollToTop() {
  const { pathname } = useLocation()
  const type = useNavigationType()
  useEffect(() => {
    if (type !== 'POP') window.scrollTo(0, 0)
  }, [pathname])
  return null
}

function NoProfile() {
  return (
    <div className="center-card">
      <h1>Profile not found</h1>
      <p>
        Your account has no profile row. This happens if you signed up before running{' '}
        <code>supabase/migrations/0001_init.sql</code>. Run this in Supabase → SQL Editor, then reload:
      </p>
      <pre className="panel small">{`insert into public.profiles (id, display_name)
select id, split_part(email, '@', 1) from auth.users
on conflict (id) do nothing;`}</pre>
    </div>
  )
}

function SetupNotice() {
  return (
    <div className="center-card">
      <h1>Almost there</h1>
      <p>
        The app can’t find your Supabase keys. In Vercel → Settings → Environment Variables, check that{' '}
        <code>SUPABASE_URL</code> and <code>SUPABASE_ANON_KEY</code> (or the <code>NEXT_PUBLIC_</code> /{' '}
        <code>VITE_</code> versions) exist for Production, then redeploy. Variables only take effect on a new build.
      </p>
    </div>
  )
}

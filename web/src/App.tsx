import { BrowserRouter, Navigate, NavLink, Outlet, Route, Routes, useLocation } from 'react-router-dom'
import { useEffect, useState } from 'react'
import { AuthProvider, useAuth } from './auth'
import { I18nProvider, useI18n } from './i18n'
import { Logo, LangSwitch, Spinner, UIProvider } from './ui'
import { Login, Signup } from './pages/AuthPages'
import Dashboard from './pages/Dashboard'
import { TeamsList, TeamDetail } from './pages/Teams'
import Exercises from './pages/Exercises'
import { SessionsList, SessionEditor } from './pages/Sessions'
import LoadPage from './pages/Load'
import Planning from './pages/Planning'
import PlayersPage from './pages/PlayersPage'
import Profile from './pages/Profile'
import ComingSoon from './pages/ComingSoon'

// Module registry mirrors server/src/roles.js — add future modules/roles here and there.
export const NAV: { module: string; path: string; icon: string }[] = [
  { module: 'dashboard', path: '/', icon: '▦' },
  { module: 'teams', path: '/teams', icon: '⚑' },
  { module: 'planning', path: '/planning', icon: '▤' },
  { module: 'sessions', path: '/sessions', icon: '◷' },
  { module: 'exercises', path: '/exercises', icon: '✎' },
  { module: 'physical', path: '/physical', icon: '♥' },
  { module: 'load', path: '/load', icon: '≋' },
  { module: 'players', path: '/players', icon: '☺' },
  { module: 'video', path: '/video', icon: '▶' },
  { module: 'library', path: '/library', icon: '❡' },
  { module: 'learning', path: '/learning', icon: '✦' },
]
const MOBILE_MAIN = ['dashboard', 'teams', 'sessions', 'load']

function Shell() {
  const { user, can } = useAuth()
  const { t } = useI18n()
  const [open, setOpen] = useState(false)
  const loc = useLocation()
  useEffect(() => setOpen(false), [loc.pathname])
  if (!user) return null
  const items = NAV.filter((n) => can(n.module))
  const link = (n: (typeof NAV)[number]) => (
    <NavLink key={n.module} to={n.path} end={n.path === '/'} className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}>
      <span className="nav-ico" aria-hidden="true">{n.icon}</span>{t(`nav_${n.module}`)}
    </NavLink>
  )
  return (
    <div className="shell">
      <aside className={`sidebar ${open ? 'open' : ''}`} aria-label="Navigation">
        <div className="side-brand"><Logo size={36} /> ABS Football</div>
        {items.map(link)}
        <div className="side-foot">
          <LangSwitch />
          <NavLink to="/profile" className="user-chip">
            {user.avatar ? <img className="avatar" src={user.avatar} alt="" /> : <span className="avatar">{user.full_name.slice(0, 1)}</span>}
            <span><b>{user.full_name}</b><small>{t(user.role)}</small></span>
          </NavLink>
        </div>
      </aside>
      {open && <div onClick={() => setOpen(false)} style={{ position: 'fixed', inset: 0, zIndex: 35 }} aria-hidden="true" />}
      <div>
        <div className="topbar">
          <button className="icon-btn" onClick={() => setOpen(true)} aria-label={t('nav_more')} style={{ fontSize: '1.3rem' }}>☰</button>
          <b>ABS Football</b>
          <LangSwitch />
        </div>
        <main className="main"><Outlet /></main>
      </div>
      <nav className="bottombar" aria-label="Quick navigation">
        {items.filter((n) => MOBILE_MAIN.includes(n.module)).map((n) => (
          <NavLink key={n.module} to={n.path} end={n.path === '/'} className={({ isActive }) => (isActive ? 'active' : '')}>
            <span className="nav-ico" aria-hidden="true">{n.icon}</span>{t(`nav_${n.module}`).split(' ')[0]}
          </NavLink>
        ))}
        <button onClick={() => setOpen(true)}><span className="nav-ico" aria-hidden="true">☰</span>{t('nav_more')}</button>
      </nav>
    </div>
  )
}

function Guard() {
  const { user, ready } = useAuth()
  if (!ready) return <Spinner />
  return user ? <Shell /> : <Navigate to="/login" replace />
}

function Module({ id, children }: { id: string; children: React.ReactNode }) {
  const { can } = useAuth()
  return can(id) ? <>{children}</> : <Navigate to="/" replace />
}

function Public({ children }: { children: React.ReactNode }) {
  const { user, ready } = useAuth()
  if (!ready) return <Spinner />
  return user ? <Navigate to="/" replace /> : <>{children}</>
}

export default function App() {
  return (
    <I18nProvider>
      <UIProvider>
        <AuthProvider>
          <BrowserRouter>
            <Routes>
              <Route path="/login" element={<Public><Login /></Public>} />
              <Route path="/signup" element={<Public><Signup /></Public>} />
              <Route element={<Guard />}>
                <Route index element={<Dashboard />} />
                <Route path="teams" element={<Module id="teams"><TeamsList /></Module>} />
                <Route path="teams/:id" element={<Module id="teams"><TeamDetail /></Module>} />
                <Route path="planning" element={<Module id="planning"><Planning /></Module>} />
                <Route path="sessions" element={<Module id="sessions"><SessionsList /></Module>} />
                <Route path="sessions/:id" element={<Module id="sessions"><SessionEditor /></Module>} />
                <Route path="exercises" element={<Module id="exercises"><Exercises /></Module>} />
                <Route path="load" element={<Module id="load"><LoadPage /></Module>} />
                <Route path="players" element={<Module id="players"><PlayersPage /></Module>} />
                {['physical', 'video', 'library', 'learning'].map((m) => (
                  <Route key={m} path={m} element={<Module id={m}><ComingSoon module={m} /></Module>} />
                ))}
                <Route path="profile" element={<Profile />} />
                <Route path="*" element={<Navigate to="/" replace />} />
              </Route>
            </Routes>
          </BrowserRouter>
        </AuthProvider>
      </UIProvider>
    </I18nProvider>
  )
}

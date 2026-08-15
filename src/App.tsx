import { NavLink, Route, Routes } from 'react-router-dom'
import { Sun, Users, Target, Calendar, History } from 'lucide-react'
import TodayPage from './pages/TodayPage'
import PeoplePage from './pages/PeoplePage'
import PersonPage from './pages/PersonPage'
import CirclesPage from './pages/CirclesPage'
import CalendarPage from './pages/CalendarPage'
import TimelinePage from './pages/TimelinePage'
import ConfirmProvider from './components/Confirm'

const NAV = [
  { to: '/', label: 'Today', icon: Sun, end: true },
  { to: '/people', label: 'People', icon: Users, end: false },
  { to: '/circles', label: 'Circles', icon: Target, end: false },
  { to: '/calendar', label: 'Calendar', icon: Calendar, end: false },
  { to: '/timeline', label: 'Timeline', icon: History, end: false },
]

function Shell() {
  return (
    <div className="app">
      <aside className="sidebar">
        <div className="brand">
          <div className="brand-mark">R</div>
          <div>
            <div className="brand-name">Rolodex</div>
            <div className="brand-tag">your people, remembered</div>
          </div>
        </div>
        <nav className="nav">
          {NAV.map(({ to, label, icon: Icon, end }) => (
            <NavLink key={to} to={to} end={end} className={({ isActive }) => `nav-item${isActive ? ' active' : ''}`}>
              <Icon size={17} />
              {label}
            </NavLink>
          ))}
        </nav>
        <div className="sidebar-footer">Private · runs on your machine</div>
      </aside>
      <main className="main">
        <div className="page">
          <Routes>
            <Route path="/" element={<TodayPage />} />
            <Route path="/people" element={<PeoplePage />} />
            <Route path="/people/:id" element={<PersonPage />} />
            <Route path="/circles" element={<CirclesPage />} />
            <Route path="/calendar" element={<CalendarPage />} />
            <Route path="/timeline" element={<TimelinePage />} />
          </Routes>
        </div>
      </main>
    </div>
  )
}

export default function App() {
  return (
    <ConfirmProvider>
      <Shell />
    </ConfirmProvider>
  )
}

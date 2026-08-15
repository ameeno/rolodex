import { NavLink, Route, Routes, useLocation } from 'react-router-dom';
import {
  CalendarDays,
  ContactRound,
  GitBranch,
  Home,
  ScrollText,
} from 'lucide-react';
import TodayPage from './pages/TodayPage';
import PeoplePage from './pages/PeoplePage';
import PersonPage from './pages/PersonPage';
import CirclesPage from './pages/CirclesPage';
import CalendarPage from './pages/CalendarPage';
import TimelinePage from './pages/TimelinePage';
import { useEffect } from 'react';

const NAV = [
  { to: '/', label: 'Today', icon: Home, end: true },
  { to: '/people', label: 'People', icon: ContactRound },
  { to: '/circles', label: 'Circles', icon: GitBranch },
  { to: '/calendar', label: 'Calendar', icon: CalendarDays },
  { to: '/timeline', label: 'Timeline', icon: ScrollText },
];

export default function App() {
  const location = useLocation();
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [location.pathname]);

  return (
    <div className="app-shell">
      <aside className="sidebar">
        <div className="brand">
          <div className="brand-mark">R</div>
          <div>
            <div className="brand-name">Rolodex</div>
            <div className="brand-tagline">Your people, remembered</div>
          </div>
        </div>
        <nav className="nav">
          {NAV.map(({ to, label, icon: Icon, end }) => (
            <NavLink
              key={to}
              to={to}
              end={end}
              className={({ isActive }) => 'nav-item' + (isActive ? ' nav-item-active' : '')}
            >
              <Icon size={18} />
              <span>{label}</span>
            </NavLink>
          ))}
        </nav>
        <div className="sidebar-footer">
          <span className="dot-online" />
          Private · local only
        </div>
      </aside>
      <main className="main">
        <Routes>
          <Route path="/" element={<TodayPage />} />
          <Route path="/people" element={<PeoplePage />} />
          <Route path="/people/:id" element={<PersonPage />} />
          <Route path="/circles" element={<CirclesPage />} />
          <Route path="/calendar" element={<CalendarPage />} />
          <Route path="/timeline" element={<TimelinePage />} />
          <Route path="*" element={<TodayPage />} />
        </Routes>
      </main>
    </div>
  );
}

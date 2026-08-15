import { useEffect, useState } from 'react';
import { NavLink, Route, Routes, useLocation } from 'react-router-dom';
import { CalendarDays, ContactRound, GitBranch, Home, Moon, ScrollText, Search, Sun } from 'lucide-react';
import TodayPage from './pages/TodayPage';
import PeoplePage from './pages/PeoplePage';
import PersonPage from './pages/PersonPage';
import CirclesPage from './pages/CirclesPage';
import CalendarPage from './pages/CalendarPage';
import TimelinePage from './pages/TimelinePage';
import GlobalSearch from './components/GlobalSearch';
import { ToastProvider } from './components/Toast';
import { TagColorsProvider } from './tags';
import { useTheme } from './theme';

const NAV = [
  { to: '/', label: 'Today', icon: Home, end: true },
  { to: '/people', label: 'People', icon: ContactRound },
  { to: '/circles', label: 'Circles', icon: GitBranch },
  { to: '/calendar', label: 'Calendar', icon: CalendarDays },
  { to: '/timeline', label: 'Timeline', icon: ScrollText },
];

export default function App() {
  const location = useLocation();
  const { theme, toggle } = useTheme();
  const [searchOpen, setSearchOpen] = useState(false);

  useEffect(() => {
    window.scrollTo(0, 0);
  }, [location.pathname]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setSearchOpen((s) => !s);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  return (
    <TagColorsProvider>
      <ToastProvider>
        <div className="app-shell">
          <aside className="sidebar">
            <div className="brand">
              <div className="brand-mark">TB</div>
              <div>
                <div className="brand-name">TouchBase</div>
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
              <button className="btn btn-small sidebar-search-btn" onClick={() => setSearchOpen(true)} title="Search (⌘K)">
                <Search size={13} /> Search
                <kbd className="kbd">⌘K</kbd>
              </button>
              <button className="icon-button" onClick={toggle} title={theme === 'light' ? 'Switch to dark mode' : 'Switch to light mode'}>
                {theme === 'light' ? <Moon size={16} /> : <Sun size={16} />}
              </button>
            </div>
            <div className="sidebar-footnote">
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
        <GlobalSearch open={searchOpen} onClose={() => setSearchOpen(false)} />
      </ToastProvider>
    </TagColorsProvider>
  );
}

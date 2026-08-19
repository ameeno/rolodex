import { Outlet, NavLink, useLocation } from 'react-router-dom';
import { Home, Users, Target, CalendarDays, History } from 'lucide-react';

export default function Layout() {
  const location = useLocation();
  
  const navItems = [
    { path: '/today', icon: Home, label: 'Today' },
    { path: '/people', icon: Users, label: 'People' },
    { path: '/circles', icon: Target, label: 'Circles' },
    { path: '/calendar', icon: CalendarDays, label: 'Calendar' },
    { path: '/timeline', icon: History, label: 'Timeline' },
  ];

  return (
    <div className="app-container">
      <nav className="main-nav">
        <div className="nav-brand">
          <h1>Rolodex</h1>
        </div>
        <ul className="nav-list">
          {navItems.map(({ path, icon: Icon, label }) => (
            <li key={path}>
              <NavLink 
                to={path} 
                className={({ isActive }) => `nav-item ${isActive ? 'active' : ''}`}
              >
                <Icon size={20} />
                <span>{label}</span>
              </NavLink>
            </li>
          ))}
        </ul>
      </nav>
      <main className="main-content">
        <Outlet />
      </main>
    </div>
  );
}

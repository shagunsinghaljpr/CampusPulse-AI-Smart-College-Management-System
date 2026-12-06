import { useEffect, useState } from 'react';
import { Link, NavLink, useLocation } from 'react-router-dom';
import {
  BellRing,
  BookOpen,
  CalendarDays,
  CalendarRange,
  ChevronDown,
  ClipboardCheck,
  ClipboardList,
  Gamepad2,
  GraduationCap,
  LayoutDashboard,
  LogOut,
  Menu,
  Shield,
  Sparkles,
  UserRound,
  X
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';

const primaryLinks = [
  { title: 'Overview', to: '/home', icon: LayoutDashboard },
  { title: 'Timetable', to: '/timetable', icon: CalendarRange },
  { title: 'Attendance', to: '/attendance', icon: ClipboardCheck },
  { title: 'Academic results', to: '/academics', icon: GraduationCap, roles: ['student'] },
  { title: 'Assignments', to: '/assignments', icon: ClipboardList, roles: ['faculty'] },
  { title: 'Learning library', to: '/library', icon: BookOpen },
  { title: 'Notices', to: '/notices', icon: BellRing },
  { title: 'Events', to: '/events', icon: CalendarDays },
  { title: 'Campus games', to: '/games', icon: Gamepad2 },
  { title: 'Campus AI', to: '/assistant', icon: Sparkles }
];

const serviceLinks = [
  { title: 'Service desk', to: '/complaints' },
  { title: 'Lost & found', to: '/lost-found' },
  { title: 'World news', to: '/news' },
  { title: 'Campus map', to: '/campus-map' },
  { title: 'Resources', to: '/resources' },
  { title: 'Student support', to: '/support', roles: ['student'] },
  { title: 'Admissions', to: '/admissions' },
  { title: 'Placements', to: '/placements' },
  { title: 'Food Hub', to: '/food-hub' },
  { title: 'Demo Payments', to: '/payments' },
  { title: 'Certificates', to: '/certificates', roles: ['student'] }
];

export default function CampusAppFrame({ currentPage, children, actions }) {
  const { user, logout } = useAuth();
  const { pathname } = useLocation();
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [servicesOpen, setServicesOpen] = useState(false);
  const [isOnline, setIsOnline] = useState(() => navigator.onLine);
  const navigation = [
    ...primaryLinks.filter(({ roles }) => !roles || roles.includes(user?.role)),
    ...(user?.role === 'admin' ? [{ title: 'Administration', to: '/admin', icon: Shield }] : [])
  ];
  const visibleServiceLinks = serviceLinks
    .filter(({ roles }) => !roles || roles.includes(user?.role))
    .map((item) => item.to === '/complaints'
      ? {
          ...item,
          title: user?.role === 'faculty'
            ? 'Faculty service desk'
            : user?.role === 'admin'
              ? 'Service requests'
              : 'Student service desk'
        }
      : item);

  useEffect(() => {
    if (visibleServiceLinks.some(({ to }) => pathname === to)) setServicesOpen(true);
  }, [pathname, visibleServiceLinks]);

  useEffect(() => {
    const handleOnline = () => setIsOnline(true);
    const handleOffline = () => setIsOnline(false);
    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

  useEffect(() => {
    if (!mobileNavOpen) return undefined;
    const closeOnEscape = (event) => {
      if (event.key === 'Escape') setMobileNavOpen(false);
    };
    document.body.style.overflow = 'hidden';
    window.addEventListener('keydown', closeOnEscape);
    return () => {
      document.body.style.overflow = '';
      window.removeEventListener('keydown', closeOnEscape);
    };
  }, [mobileNavOpen]);

  return (
    <div className={`app-shell ${mobileNavOpen ? 'app-mobile-nav-open' : ''}`}>
      <button className="app-sidebar-backdrop" type="button" aria-label="Close navigation" onClick={() => setMobileNavOpen(false)} />
      <aside className="app-sidebar" id="app-sidebar">
        <Link to="/home" className="app-brand">
          <span className="brand-mark" aria-hidden="true">CP</span>
          <span><strong>CampusPulse AI</strong><small>Campus workspace</small></span>
        </Link>

        <div className="app-nav-label">Workspace</div>
        <nav className="app-nav" aria-label="Workspace navigation">
          {navigation.map(({ title, to, icon: Icon }) => (
            <NavLink key={to} to={to} end={to === '/home'} onClick={() => setMobileNavOpen(false)}>
              <Icon size={18} /><span>{title}</span>
            </NavLink>
          ))}
        </nav>

        <button type="button" className="app-nav-label app-nav-toggle" aria-expanded={servicesOpen} onClick={() => setServicesOpen((open) => !open)}>
          <span>More services</span><ChevronDown size={15} />
        </button>
        {servicesOpen && (
          <nav className="app-nav app-service-nav" aria-label="Additional campus services">
            {visibleServiceLinks.map(({ title, to }) => (
              <NavLink key={to} to={to} onClick={() => setMobileNavOpen(false)}>{title}</NavLink>
            ))}
          </nav>
        )}

        <div className="app-sidebar-bottom">
          <Link to="/profile" className="app-account-link" onClick={() => setMobileNavOpen(false)}>
            <span className="app-account-avatar">{user?.name?.split(/\s+/).map((part) => part[0]).join('').slice(0, 2) || 'CP'}</span>
            <span><strong>{user?.name}</strong><small>{user?.role}</small></span>
            <UserRound size={16} />
          </Link>
          <button type="button" className="app-logout" onClick={logout}><LogOut size={17} /> Sign out</button>
        </div>
      </aside>

      <main className="app-main">
        <header className="app-topbar">
          <button type="button" className="app-mobile-menu" aria-label={mobileNavOpen ? 'Close menu' : 'Open menu'} aria-expanded={mobileNavOpen} aria-controls="app-sidebar" onClick={() => setMobileNavOpen((open) => !open)}>
            {mobileNavOpen ? <X size={20} /> : <Menu size={20} />}
          </button>
          <div className="app-breadcrumb"><Link to="/home">CampusPulse</Link><ChevronRightIcon /><strong>{currentPage}</strong></div>
          <div className="app-topbar-actions">
            <Link to="/notifications" className="app-icon-button" aria-label="Notifications"><BellRing size={18} /></Link>
            <span className={`app-online${isOnline ? '' : ' offline'}`}><span /> {isOnline ? 'Connected' : 'Offline mode'}</span>
            {actions}
          </div>
        </header>
        <div className="app-content">{children}</div>
      </main>
    </div>
  );
}

function ChevronRightIcon() {
  return <span aria-hidden="true" className="app-breadcrumb-divider">›</span>;
}


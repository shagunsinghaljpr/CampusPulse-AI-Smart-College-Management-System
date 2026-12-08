import { useEffect, useMemo, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import {
  Activity, BellRing, BookOpen, CalendarCheck, CalendarDays, CalendarRange,
  ChevronDown, ClipboardCheck, ClipboardList, FileCheck2, FileText, Gamepad2,
  GraduationCap, LayoutDashboard, LogOut, MapPin, Menu, Megaphone, Settings,
  Shield, Sparkles, UserRound, Users, Utensils, X
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';

const roleGroups = {
  admin: [
    { title: 'Overview & Analytics', links: [{ title: 'Admin Overview & Analytics', to: '/admin#admin-overview', icon: LayoutDashboard }] },
    { title: 'Academic Management', links: [
      { title: 'Student Management', to: '/admin#admin-students', icon: Users },
      { title: 'Faculty Management', to: '/admin#admin-faculty', icon: GraduationCap },
      { title: 'Department Management', to: '/admin#admin-departments', icon: Settings },
      { title: 'Semester Management', to: '/admin#admin-semesters', icon: CalendarRange },
      { title: 'Course Management', to: '/admin#admin-courses', icon: BookOpen },
      { title: 'Enrollment Management', to: '/admin#admin-enrollments', icon: ClipboardList },
      { title: 'Timetable Management', to: '/admin#admin-timetable', icon: CalendarDays }
    ] },
    { title: 'Student Success', links: [
      { title: 'Attendance & Academic Monitoring', to: '/admin#admin-monitoring', icon: Activity },
      { title: 'Academic Support & Early Warning', to: '/admin#admin-support', icon: Shield }
    ] },
    { title: 'Campus Operations', links: [
      { title: 'Notice Management', to: '/admin#admin-notices', icon: Megaphone },
      { title: 'Service Desk Management', to: '/admin#admin-service-desk', icon: FileCheck2 },
      { title: 'Campus Map Management', to: '/admin#campus-locations-manager', icon: MapPin },
      { title: 'Food Hub Management', to: '/food-hub/admin', icon: Utensils },
      { title: 'Admin AI Assistant', to: '/assistant', icon: Sparkles },
      { title: 'Prompt Assistant', to: '/prompt-assistant', icon: FileText }
    ] },
    { title: 'Reports & Governance', links: [
      { title: 'Reports & Exports', to: '/admin#admin-reports', icon: FileText },
      { title: 'System Monitoring', to: '/admin#admin-system', icon: Activity },
      { title: 'Audit Logs', to: '/admin#admin-audit', icon: ClipboardCheck }
    ] }
  ],
  faculty: [
    { title: 'Teaching Workspace', links: [
      { title: 'Faculty Dashboard', to: '/home', icon: LayoutDashboard },
      { title: 'My Courses', to: '/faculty#faculty-courses', icon: BookOpen },
      { title: 'My Students', to: '/faculty#faculty-students', icon: Users },
      { title: 'Attendance Management', to: '/attendance', icon: ClipboardCheck },
      { title: 'Assignment Management', to: '/assignments', icon: ClipboardList },
      { title: 'Examination & Evaluation', to: '/assignments', icon: FileCheck2 },
      { title: 'Timetable', to: '/timetable', icon: CalendarRange },
      { title: 'Academic Performance', to: '/faculty#faculty-performance', icon: Activity },
      { title: 'Class Notices', to: '/faculty#faculty-notices', icon: Megaphone }
    ] },
    { title: 'Campus Services', links: [
      { title: 'Academic Support', to: '/faculty#faculty-support', icon: Shield },
      { title: 'Teaching Assistant', to: '/assistant', icon: Sparkles },
      { title: 'AI Learning Trainer', to: '/ai-trainer', icon: Sparkles },
      { title: 'Prompt Assistant', to: '/prompt-assistant', icon: FileText },
      { title: 'Tasks & Reminders', to: '/productivity', icon: ClipboardList },
      { title: 'Service Requests', to: '/complaints', icon: FileText },
      { title: 'Campus Map', to: '/campus-map', icon: MapPin },
      { title: 'Food & Dining', to: '/food-hub', icon: Utensils },
      { title: 'Campus Events', to: '/events', icon: CalendarCheck },
      { title: 'Campus Games', to: '/games', icon: Gamepad2 },
      { title: 'Lost & Found', to: '/lost-found', icon: MapPin },
      { title: 'Demo Payments', to: '/payments', icon: FileCheck2 },
      { title: 'Profile & Settings', to: '/profile', icon: Settings }
    ] }
  ],
  student: [
    { title: 'Learning Workspace', links: [
      { title: 'Student Dashboard', to: '/home', icon: LayoutDashboard },
      { title: 'My Attendance', to: '/attendance', icon: ClipboardCheck },
      { title: 'My Courses', to: '/profile#profile-courses', icon: BookOpen },
      { title: 'Assignments', to: '/home#student-assignments', icon: ClipboardList },
      { title: 'Examination & Results', to: '/academics', icon: GraduationCap },
      { title: 'Study Materials', to: '/resources', icon: FileText },
      { title: 'Digital Library', to: '/library', icon: BookOpen },
      { title: 'Recorded Lectures', to: '/library#recorded-lectures', icon: CalendarDays },
      { title: 'Timetable', to: '/timetable', icon: CalendarRange }
    ] },
    { title: 'Campus Life & Support', links: [
      { title: 'Notice Board', to: '/notices', icon: BellRing },
      { title: 'Campus Events', to: '/events', icon: CalendarCheck },
      { title: 'Food & Dining', to: '/food-hub', icon: Utensils },
      { title: 'Student Support & Complaints', to: '/complaints', icon: FileText },
      { title: 'Campus Map', to: '/campus-map', icon: MapPin },
      { title: 'Student AI Assistant', to: '/assistant', icon: Sparkles },
      { title: 'AI Study Trainer', to: '/ai-trainer', icon: Sparkles },
      { title: 'Prompt Assistant', to: '/prompt-assistant', icon: FileText },
      { title: 'Tasks & Reminders', to: '/productivity', icon: ClipboardList },
      { title: 'Campus Games', to: '/games', icon: Gamepad2 },
      { title: 'Lost & Found', to: '/lost-found', icon: MapPin },
      { title: 'Demo Payments', to: '/payments', icon: FileCheck2 },
      { title: 'Certificates', to: '/certificates', icon: GraduationCap },
      { title: 'Admissions', to: '/admissions', icon: FileText },
      { title: 'Placements', to: '/placements', icon: Users },
      { title: 'Profile & Settings', to: '/profile', icon: Settings }
    ] }
  ]
};

const roleNames = { admin: 'Admin workspace', faculty: 'Faculty workspace', student: 'Student workspace' };

export default function CampusAppFrame({ currentPage, children, actions }) {
  const { user, logout } = useAuth();
  const { pathname, hash } = useLocation();
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [isOnline, setIsOnline] = useState(() => navigator.onLine);
  const groups = roleGroups[user?.role] || [];
  const openGroups = useMemo(() => Object.fromEntries(groups.map((group) => [
    group.title,
    group.links.some((item) => item.to.split('#')[0] === pathname && (item.to.includes('#') ? item.to.endsWith(hash) : !hash))
  ])), [groups, pathname, hash]);
  const [expandedGroups, setExpandedGroups] = useState(openGroups);

  useEffect(() => setExpandedGroups(openGroups), [openGroups]);
  useEffect(() => {
    if (!hash) return;
    const targetId = decodeURIComponent(hash.slice(1));
    const scrollToTarget = () => {
      const target = document.getElementById(targetId);
      if (!target) return false;
      target.scrollIntoView({ behavior: 'smooth', block: 'start' });
      return true;
    };
    if (scrollToTarget()) return undefined;
    const observer = new MutationObserver(() => {
      if (scrollToTarget()) observer.disconnect();
    });
    observer.observe(document.getElementById('main-content') || document.body, { childList: true, subtree: true });
    const timeout = window.setTimeout(() => observer.disconnect(), 3000);
    return () => { observer.disconnect(); window.clearTimeout(timeout); };
  }, [pathname, hash]);
  useEffect(() => {
    const handleOnline = () => setIsOnline(true);
    const handleOffline = () => setIsOnline(false);
    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    return () => { window.removeEventListener('online', handleOnline); window.removeEventListener('offline', handleOffline); };
  }, []);
  useEffect(() => {
    if (!mobileNavOpen) return undefined;
    const closeOnEscape = (event) => { if (event.key === 'Escape') setMobileNavOpen(false); };
    document.body.style.overflow = 'hidden';
    window.addEventListener('keydown', closeOnEscape);
    return () => { document.body.style.overflow = ''; window.removeEventListener('keydown', closeOnEscape); };
  }, [mobileNavOpen]);

  return (
    <div className={`app-shell ${mobileNavOpen ? 'app-mobile-nav-open' : ''}`}>
      <button className="app-sidebar-backdrop" type="button" aria-label="Close navigation" onClick={() => setMobileNavOpen(false)} />
      <aside className="app-sidebar" id="app-sidebar">
        <Link to="/home" className="app-brand" onClick={() => setMobileNavOpen(false)}>
          <span className="brand-mark" aria-hidden="true">CP</span>
          <span><strong>CampusPulse AI</strong><small>{roleNames[user?.role] || 'Campus workspace'}</small></span>
        </Link>
        <div className="app-nav-label">{user?.role ? `${user.role} navigation` : 'Workspace'}</div>
        <nav className="app-role-navigation" aria-label={`${user?.role || 'Campus'} workspace navigation`}>
          {groups.map((group) => (
            <section className="app-nav-group" key={group.title}>
              <button type="button" className="app-nav-label app-nav-toggle" aria-expanded={Boolean(expandedGroups[group.title])}
                onClick={() => setExpandedGroups((current) => ({ ...current, [group.title]: !current[group.title] }))}>
                <span>{group.title}</span><ChevronDown size={15} />
              </button>
              {expandedGroups[group.title] && <div className="app-nav">
                {group.links.map(({ title, to, icon: Icon }) => (
                  <Link key={to} to={to} className={pathname === to.split('#')[0] && (to.includes('#') ? hash === to.slice(to.indexOf('#')) : !hash) ? 'active' : ''}
                    aria-current={pathname === to.split('#')[0] && (to.includes('#') ? hash === to.slice(to.indexOf('#')) : !hash) ? 'page' : undefined}
                    onClick={() => setMobileNavOpen(false)}>
                    <Icon size={18} /><span>{title}</span>
                  </Link>
                ))}
              </div>}
            </section>
          ))}
        </nav>
        <div className="app-sidebar-bottom">
          <Link to="/profile" className="app-account-link" onClick={() => setMobileNavOpen(false)}>
            <span className="app-account-avatar">{user?.name?.split(/\s+/).map((part) => part[0]).join('').slice(0, 2) || 'CP'}</span>
            <span><strong>{user?.name}</strong><small>{user?.role}</small></span><UserRound size={16} />
          </Link>
          <button type="button" className="app-logout" onClick={logout}><LogOut size={17} /> Sign out</button>
        </div>
      </aside>
      <main className="app-main">
        <header className="app-topbar">
          <button type="button" className="app-mobile-menu" aria-label={mobileNavOpen ? 'Close menu' : 'Open menu'} aria-expanded={mobileNavOpen} aria-controls="app-sidebar" onClick={() => setMobileNavOpen((open) => !open)}>
            {mobileNavOpen ? <X size={20} /> : <Menu size={20} />}
          </button>
          <div className="app-breadcrumb"><Link to="/home">CampusPulse</Link><span aria-hidden="true" className="app-breadcrumb-divider">›</span><strong>{currentPage}</strong></div>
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

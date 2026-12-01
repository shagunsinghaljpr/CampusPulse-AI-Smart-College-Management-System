import { useEffect, useMemo, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Activity,
  ArrowUpRight,
  Award,
  BellRing,
  BookOpen,
  Calendar,
  CalendarClock,
  CheckCircle2,
  ChevronRight,
  ClipboardCheck,
  Clock,
  Coffee,
  Compass,
  FileCheck2,
  GraduationCap,
  Gamepad2,
  HeartHandshake,
  LogOut,
  MapPin,
  Megaphone,
  Menu,
  MessageSquareText,
  PanelLeftClose,
  PanelLeftOpen,
  Search,
  Shield,
  Sparkles,
  TrendingUp,
  User,
  UserCog,
  Users,
  Video,
  X
} from 'lucide-react';
import { Link, NavLink } from 'react-router-dom';
import axios from 'axios';
import { useAuth } from '../context/AuthContext';
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis, Area, AreaChart } from 'recharts';
import { fadeUp, staggerChildren, easing } from '../animations';
import AnimatedNumber from '../components/AnimatedNumber';
import CircularProgress from '../components/CircularProgress';
import TiltCard from '../components/TiltCard';

const API_BASE = import.meta.env.VITE_API_URL || '/api';

export default function DashboardPage() {
  const { user, logout, token } = useAuth();
  const [data, setData] = useState(null);
  const [error, setError] = useState('');
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [userDropdownOpen, setUserDropdownOpen] = useState(false);

  useEffect(() => {
    if (!user) return;

    let active = true;
    const loadDashboard = async () => {
      try {
        const response = await axios.get(`${API_BASE}/dashboard/${user.role}`, {
          headers: { Authorization: `Bearer ${token}` }
        });
        if (active) {
          setData(response.data.data);
          setError('');
        }
      } catch {
        if (active) setError('Unable to load dashboard data. Check your connection and retry.');
      }
    };
    loadDashboard();
    const interval = window.setInterval(loadDashboard, 30000);
    return () => {
      active = false;
      window.clearInterval(interval);
    };
  }, [token, user]);

  useEffect(() => {
    if (!mobileNavOpen) return undefined;
    const closeOnEscape = (e) => {
      if (e.key === 'Escape') setMobileNavOpen(false);
    };
    document.body.style.overflow = 'hidden';
    window.addEventListener('keydown', closeOnEscape);
    return () => {
      document.body.style.overflow = '';
      window.removeEventListener('keydown', closeOnEscape);
    };
  }, [mobileNavOpen]);

  const cards = useMemo(() => {
    if (!data || !user) return [];

    if (user.role === 'student') {
      return [
        {
          label: 'Attendance Rate',
          value: `${data.attendance.percentage}%`,
          trend: '+2.4% vs last term',
          isPercentage: true,
          numeric: data.attendance.percentage
        },
        {
          label: 'Upcoming Deadlines',
          value: `${data.assignments.length}`,
          trend: 'Active assignments',
          numeric: data.assignments.length
        },
        {
          label: 'Campus Notices',
          value: `${data.announcements.length}`,
          trend: 'Published this week',
          numeric: data.announcements.length
        },
        {
          label: 'Service Inquiries',
          value: `${data.complaints.length}`,
          trend: 'In resolution pipeline',
          numeric: data.complaints.length
        }
      ];
    }

    if (user.role === 'faculty') {
      return [
        {
          label: 'Assigned Courses',
          value: `${data.summary.courses}`,
          trend: 'Current semester',
          numeric: data.summary.courses
        },
        {
          label: 'Enrolled Scholars',
          value: `${data.summary.students}`,
          trend: 'Active roster',
          numeric: data.summary.students
        },
        {
          label: 'Pending Reviews',
          value: `${data.summary.pendingReviews}`,
          trend: 'Submissions awaiting review',
          numeric: data.summary.pendingReviews
        },
        {
          label: 'Cohort Attendance',
          value: `${data.summary.attendanceRate}%`,
          trend: 'Above 75% target',
          numeric: data.summary.attendanceRate
        }
      ];
    }

    return [
      {
        label: 'Total Scholars',
        value: `${data.summary.students}`,
        trend: 'Enrolled headcount',
        numeric: data.summary.students
      },
      {
        label: 'Faculty Staff',
        value: `${data.summary.faculty}`,
        trend: 'Accredited instructors',
        numeric: data.summary.faculty
      },
      {
        label: 'Active Courses',
        value: `${data.summary.courses}`,
        trend: 'Curriculum catalog',
        numeric: data.summary.courses
      },
      {
        label: 'Departments',
        value: `${data.summary.departments}`,
        trend: 'Operational units',
        numeric: data.summary.departments
      }
    ];
  }, [data, user]);

  return (
    <div
      className={`dashboard-shell ${sidebarCollapsed ? 'sidebar-collapsed' : ''} ${
        mobileNavOpen ? 'mobile-nav-open' : ''
      }`}
    >
      {/* Mobile Drawer Backdrop */}
      <button
        className="sidebar-backdrop"
        type="button"
        aria-label="Close navigation menu"
        onClick={() => setMobileNavOpen(false)}
      />

      {/* Collapsible Sidebar */}
      <aside className="sidebar glass-panel" id="dashboard-sidebar">
        <div className="sidebar-brand">
          <Link to="/" className="brand-wrap">
            <div className="brand-mark">CP</div>
            {!sidebarCollapsed && (
              <div className="brand-text">
                <span className="brand-title">CampusPulse</span>
                <span className="brand-tag">AI Platform</span>
              </div>
            )}
          </Link>
          <button
            type="button"
            className="sidebar-collapse-toggle desktop-only"
            onClick={() => setSidebarCollapsed(!sidebarCollapsed)}
            aria-label={sidebarCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            title={sidebarCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
          >
            {sidebarCollapsed ? <PanelLeftOpen size={17} /> : <PanelLeftClose size={17} />}
          </button>
        </div>

        <nav className="sidebar-nav" aria-label="Dashboard Navigation">
          <NavLink
            to="/dashboard"
            end
            aria-label="Dashboard Overview"
            title="Dashboard Overview"
            onClick={() => setMobileNavOpen(false)}
          >
            <UserCog size={18} />
            <span>Dashboard</span>
          </NavLink>

          <NavLink
            to="/assistant"
            aria-label="Campus AI Assistant"
            title="Campus AI Assistant"
            className="sidebar-ai-link"
            onClick={() => setMobileNavOpen(false)}
          >
            <Sparkles size={18} className="text-primary" />
            <span>Campus AI</span>
            {!sidebarCollapsed && <span className="pill tiny primary ms-auto">Smart</span>}
          </NavLink>

          <NavLink
            to="/timetable"
            aria-label="Class Timetable"
            title="Class Timetable"
            onClick={() => setMobileNavOpen(false)}
          >
            <CalendarClock size={18} />
            <span>Timetable</span>
          </NavLink>

          <NavLink
            to="/attendance"
            aria-label="Attendance Verification"
            title="Attendance Verification"
            onClick={() => setMobileNavOpen(false)}
          >
            <ClipboardCheck size={18} />
            <span>Attendance</span>
          </NavLink>

          <NavLink
            to="/games"
            aria-label="Campus Games"
            title="Campus Games"
            onClick={() => setMobileNavOpen(false)}
          >
            <Gamepad2 size={18} />
            <span>Campus Games</span>
          </NavLink>

          <NavLink
            to="/library"
            aria-label="Digital Library & Lectures"
            title="Digital Library & Lectures"
            onClick={() => setMobileNavOpen(false)}
          >
            <BookOpen size={18} />
            <span>Library & Vault</span>
          </NavLink>

          <NavLink
            to="/notices"
            aria-label="College Notices"
            title="College Notices"
            onClick={() => setMobileNavOpen(false)}
          >
            <Megaphone size={18} />
            <span>Notices</span>
          </NavLink>

          <NavLink
            to="/events"
            aria-label="Campus Events"
            title="Campus Events"
            onClick={() => setMobileNavOpen(false)}
          >
            <Calendar size={18} />
            <span>Events</span>
          </NavLink>

          <NavLink
            to="/support"
            aria-label="Confidential Support"
            title="Confidential Support"
            onClick={() => setMobileNavOpen(false)}
          >
            <HeartHandshake size={18} />
            <span>Advising & Support</span>
          </NavLink>

          <NavLink
            to="/dining"
            aria-label="Cafeteria & Dining"
            title="Cafeteria & Dining"
            onClick={() => setMobileNavOpen(false)}
          >
            <Coffee size={18} />
            <span>Dining Hub</span>
          </NavLink>

          <NavLink
            to="/campus-map"
            aria-label="Interactive Map"
            title="Interactive Map"
            onClick={() => setMobileNavOpen(false)}
          >
            <Compass size={18} />
            <span>Campus Map</span>
          </NavLink>

          <NavLink
            to="/certificates"
            aria-label="Credentials & Certificates"
            title="Credentials & Certificates"
            onClick={() => setMobileNavOpen(false)}
          >
            <Award size={18} />
            <span>Credentials</span>
          </NavLink>

          <NavLink
            to="/complaints"
            aria-label="Service Desk"
            title="Service Desk"
            onClick={() => setMobileNavOpen(false)}
          >
            <ClipboardCheck size={18} />
            <span>Service Desk</span>
          </NavLink>

          <NavLink
            to="/lost-found"
            aria-label="Lost & Found"
            title="Lost & Found"
            onClick={() => setMobileNavOpen(false)}
          >
            <BookOpen size={18} />
            <span>Lost & Found</span>
          </NavLink>

          {user?.role === 'admin' && (
            <NavLink
              to="/admin"
              aria-label="Administration"
              title="Administration"
              onClick={() => setMobileNavOpen(false)}
            >
              <Shield size={18} />
              <span>Administration</span>
            </NavLink>
          )}
        </nav>

        {/* Sidebar Footer with Logout */}
        <div className="sidebar-footer">
          <button
            type="button"
            className="logout-btn"
            onClick={logout}
            aria-label="Logout"
            title="Logout"
          >
            <LogOut size={18} />
            <span>Logout</span>
          </button>
        </div>
      </aside>

      {/* Main Dashboard Workspace */}
      <main className="dashboard-main">
        {/* Sticky Header */}
        <header className="dashboard-header glass-panel">
          <button
            className="mobile-menu-toggle"
            type="button"
            aria-label={mobileNavOpen ? 'Close navigation' : 'Open navigation'}
            aria-expanded={mobileNavOpen}
            onClick={() => setMobileNavOpen(!mobileNavOpen)}
          >
            {mobileNavOpen ? <X size={20} /> : <Menu size={20} />}
          </button>

          <div className="header-greeting">
            <div className="breadcrumbs">
              <span>CampusPulse</span>
              <ChevronRight size={13} />
              <span className="current-crumb">{user?.role} portal</span>
            </div>
            <h1>Good day, {user?.name}</h1>
          </div>

          <div className="header-actions">
            {/* Expandable Search Input */}
            <div className={`header-search-wrap ${searchOpen ? 'expanded' : ''}`}>
              <button
                type="button"
                className="icon-button"
                onClick={() => setSearchOpen(!searchOpen)}
                aria-label="Search dashboard"
              >
                <Search size={17} />
              </button>
              <input
                type="search"
                placeholder="Search classes, library, notices…"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                aria-label="Search"
              />
            </div>

            {/* Notification Bell with Unread Badge */}
            <Link
              to="/notifications"
              className="dashboard-notification-link"
              aria-label="Notifications"
              title="View notifications"
            >
              <BellRing size={18} />
              <span className="notification-dot" />
            </Link>

            {/* Live Status indicator */}
            <span className="live-label">
              <span className="live-dot" /> Live
            </span>

            {/* User Profile dropdown */}
            <div className="user-profile-widget">
              <button
                type="button"
                className="profile-pill-btn"
                onClick={() => setUserDropdownOpen(!userDropdownOpen)}
                aria-expanded={userDropdownOpen}
              >
                <div className="profile-avatar-small">
                  {user?.name?.split(' ').map((n) => n[0]).join('').slice(0, 2) || 'CP'}
                </div>
                <span className="profile-name-text desktop-only">{user?.name}</span>
                <span className="pill tiny muted desktop-only">{user?.role}</span>
              </button>

              {userDropdownOpen && (
                <div className="user-profile-dropdown glass-panel">
                  <div className="dropdown-user-meta">
                    <strong>{user?.name}</strong>
                    <span>{user?.email}</span>
                    <span className="pill tiny">{user?.department || 'Computer Science'}</span>
                  </div>
                  <hr className="dropdown-divider" />
                  <Link
                    to="/profile"
                    className="dropdown-item"
                    onClick={() => setUserDropdownOpen(false)}
                  >
                    <User size={15} /> My Profile
                  </Link>
                  <Link
                    to="/certificates"
                    className="dropdown-item"
                    onClick={() => setUserDropdownOpen(false)}
                  >
                    <Award size={15} /> Credentials
                  </Link>
                  <button
                    type="button"
                    className="dropdown-item logout"
                    onClick={() => {
                      setUserDropdownOpen(false);
                      logout();
                    }}
                  >
                    <LogOut size={15} /> Sign Out
                  </button>
                </div>
              )}
            </div>
          </div>
        </header>

        {error && <div className="error-banner">{error}</div>}

        {!data ? (
          <div className="dashboard-loading-skeleton">
            <div className="skeleton-grid">
              <div className="skeleton-card" />
              <div className="skeleton-card" />
              <div className="skeleton-card" />
              <div className="skeleton-card" />
            </div>
            <div className="skeleton-large" />
          </div>
        ) : (
          <>
            {/* Summary Metrics Grid with Animated Numbers */}
            <motion.section
              className="summary-grid"
              variants={staggerChildren}
              initial="hidden"
              animate="visible"
            >
              {cards.map((card) => (
                <motion.div
                  className="summary-card glass-panel"
                  key={card.label}
                  variants={fadeUp}
                  whileHover={{ y: -3 }}
                  transition={{ duration: 0.2 }}
                >
                  <div className="summary-card-top">
                    <span>{card.label}</span>
                    <ArrowUpRight size={15} className="summary-arrow" />
                  </div>
                  <strong>
                    <AnimatedNumber value={card.value} />
                  </strong>
                  <span className="summary-trend">{card.trend}</span>
                </motion.div>
              ))}
            </motion.section>

            {/* Quick Actions Strip */}
            <section className="quick-actions-strip glass-panel">
              <span className="quick-actions-label">Quick Actions:</span>
              <Link to="/attendance" className="quick-action-pill">
                <ClipboardCheck size={14} /> Mark Attendance
              </Link>
              <Link to="/timetable" className="quick-action-pill">
                <CalendarClock size={14} /> View Class Schedule
              </Link>
              <Link to="/assistant" className="quick-action-pill highlight">
                <Sparkles size={14} /> Query Campus AI
              </Link>
              <Link to="/library" className="quick-action-pill">
                <BookOpen size={14} /> Open Lecture Vault
              </Link>
            </section>

            {/* STUDENT ROLE DASHBOARD */}
            {user?.role === 'student' && (
              <section className="module-grid">
                {/* Timetable Panel */}
                <div className="panel-card glass-panel large-panel">
                  <div className="section-header">
                    <div className="section-title-wrap">
                      <CalendarClock size={18} className="text-primary" />
                      <h3>Today’s Academic Timetable</h3>
                    </div>
                    <Link to="/timetable" className="link-btn secondary small">
                      Full Schedule →
                    </Link>
                  </div>
                  <ul className="list-block">
                    {data.timetable?.length ? (
                      data.timetable.map((entry) => (
                        <li key={entry.id} className="list-item-class">
                          <div className="class-slot-badge">
                            <Clock size={14} />
                            <strong>{entry.slot}</strong>
                          </div>
                          <div className="class-item-details">
                            <strong>{entry.course?.name || 'Class Session'}</strong>
                            <span>
                              {entry.day} · Room {entry.room} · {entry.faculty?.name || 'Assigned Instructor'}
                            </span>
                          </div>
                          <span className="pill tiny muted">Mandatory</span>
                        </li>
                      ))
                    ) : (
                      <li className="empty-inline">No classes scheduled for today.</li>
                    )}
                  </ul>
                </div>

                {/* Assignments Panel */}
                <div className="panel-card glass-panel large-panel">
                  <div className="section-header">
                    <div className="section-title-wrap">
                      <FileCheck2 size={18} className="text-primary" />
                      <h3>Assignments & Submissions</h3>
                    </div>
                    <span className="pill tiny muted">{data.assignments?.length} Pending</span>
                  </div>
                  <ul className="list-block">
                    {data.assignments?.map((item) => (
                      <li key={item.id} className="list-item-assignment">
                        <div className="assignment-details">
                          <strong>{item.title}</strong>
                          <span>{item.course?.name}</span>
                        </div>
                        <div className="assignment-deadline-tag">
                          <Clock size={13} />
                          <span>Due {new Date(item.deadline).toLocaleDateString()}</span>
                        </div>
                      </li>
                    ))}
                    {!data.assignments?.length && (
                      <li className="empty-inline">No pending assignments on record.</li>
                    )}
                  </ul>
                </div>
              </section>
            )}

            {/* FACULTY ROLE DASHBOARD */}
            {user?.role === 'faculty' && (
              <section className="module-grid">
                <div className="panel-card glass-panel large-panel">
                  <div className="section-header">
                    <div className="section-title-wrap">
                      <BookOpen size={18} className="text-primary" />
                      <h3>Assigned Courses & Enrollment</h3>
                    </div>
                    <Link to="/attendance" className="link-btn primary small">
                      Start QR Check-in
                    </Link>
                  </div>
                  <ul className="list-block">
                    {data.courses?.map((course) => (
                      <li key={course.id} className="list-item-class">
                        <div className="course-code-badge">{course.code}</div>
                        <div className="class-item-details">
                          <strong>{course.name}</strong>
                          <span>{course.students} registered students</span>
                        </div>
                        <span className="pill success">{course.attendance}% attendance</span>
                      </li>
                    ))}
                  </ul>
                </div>

                <div className="panel-card glass-panel large-panel">
                  <div className="section-header">
                    <div className="section-title-wrap">
                      <Activity size={18} className="text-primary" />
                      <h3>Course Enrollment Distribution</h3>
                    </div>
                    <span className="live-label">
                      <span className="live-dot" /> Live Data
                    </span>
                  </div>
                  <div className="chart-box">
                    <ResponsiveContainer width="100%" height={240}>
                      <BarChart
                        data={data.courses?.map((c) => ({ name: c.code, scholars: c.students }))}
                      >
                        <CartesianGrid stroke="#D4E8EB" strokeDasharray="3 3" />
                        <XAxis
                          dataKey="name"
                          tick={{ fill: '#557386', fontSize: 12 }}
                          axisLine={{ stroke: '#B9D8DE' }}
                          tickLine={false}
                        />
                        <YAxis
                          tick={{ fill: '#557386', fontSize: 12 }}
                          axisLine={false}
                          tickLine={false}
                        />
                        <Tooltip
                          contentStyle={{
                            background: '#FFFFFF',
                            borderColor: '#D4E8EB',
                            borderRadius: '12px',
                            color: '#173F5B',
                            boxShadow: '0 12px 28px rgba(1, 28, 64, 0.1)'
                          }}
                        />
                        <Bar dataKey="scholars" fill="#26658C" radius={[6, 6, 0, 0]} />
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                </div>
              </section>
            )}

            {/* ADMIN ROLE DASHBOARD */}
            {user?.role === 'admin' && (
              <section className="module-grid">
                <div className="panel-card glass-panel large-panel">
                  <div className="section-header">
                    <div className="section-title-wrap">
                      <Activity size={18} className="text-primary" />
                      <h3>Campus Operations Overview</h3>
                    </div>
                    <span className="live-label">
                      <span className="live-dot" /> Verified System Stats
                    </span>
                  </div>
                  <div className="chart-box">
                    <ResponsiveContainer width="100%" height={240}>
                      <BarChart data={data.chartData}>
                        <CartesianGrid stroke="#D4E8EB" strokeDasharray="3 3" />
                        <XAxis
                          dataKey="name"
                          tick={{ fill: '#557386', fontSize: 12 }}
                          axisLine={{ stroke: '#B9D8DE' }}
                          tickLine={false}
                        />
                        <YAxis
                          tick={{ fill: '#557386', fontSize: 12 }}
                          axisLine={false}
                          tickLine={false}
                        />
                        <Tooltip
                          contentStyle={{
                            background: '#FFFFFF',
                            borderColor: '#D4E8EB',
                            borderRadius: '12px',
                            color: '#173F5B',
                            boxShadow: '0 12px 28px rgba(1, 28, 64, 0.1)'
                          }}
                        />
                        <Bar dataKey="value" fill="#26658C" radius={[6, 6, 0, 0]} />
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                </div>

                <div className="panel-card glass-panel large-panel">
                  <div className="section-header">
                    <div className="section-title-wrap">
                      <ClipboardCheck size={18} className="text-primary" />
                      <h3>Recent Campus Complaints</h3>
                    </div>
                    <Link to="/complaints" className="link-btn secondary small">
                      Service Desk →
                    </Link>
                  </div>
                  <ul className="list-block">
                    {data.recentComplaints?.map((item) => (
                      <li key={item.id} className="list-item-complaint">
                        <div>
                          <strong>{item.title}</strong>
                          <span className="complaint-ref">Ref: {item.reference}</span>
                        </div>
                        <span
                          className={`pill tiny ${
                            item.status === 'Resolved' ? 'success' : 'warning'
                          }`}
                        >
                          {item.status}
                        </span>
                      </li>
                    ))}
                    {!data.recentComplaints?.length && (
                      <li className="empty-inline">No complaints currently pending.</li>
                    )}
                  </ul>
                </div>
              </section>
            )}
          </>
        )}
      </main>
    </div>
  );
}

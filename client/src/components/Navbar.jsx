import { useEffect, useState } from 'react';
import { Link, NavLink } from 'react-router-dom';
import { Menu, X, Sparkles, User, LogOut, LayoutDashboard, Compass } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { motion, AnimatePresence } from 'framer-motion';

export default function Navbar({ activePage = '' }) {
  const { user, logout } = useAuth();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [userDropdownOpen, setUserDropdownOpen] = useState(false);

  useEffect(() => {
    if (!userDropdownOpen) return undefined;
    const closeOnEscape = (event) => {
      if (event.key === 'Escape') setUserDropdownOpen(false);
    };
    window.addEventListener('keydown', closeOnEscape);
    return () => window.removeEventListener('keydown', closeOnEscape);
  }, [userDropdownOpen]);

  return (
    <header className="topbar container">
      <Link to="/" className="brand-wrap">
        <div className="brand-mark">CP</div>
        <div className="brand-text">
          <span className="brand-title">CampusPulse</span>
          <span className="brand-tag">AI University Platform</span>
        </div>
      </Link>

      {/* Desktop navigation */}
      <nav className="nav-links desktop-only" aria-label="Main Navigation">
        <NavLink to="/events" className={({ isActive }) => (isActive ? 'active' : '')}>
          Events
        </NavLink>
        <NavLink to="/notices" className={({ isActive }) => (isActive ? 'active' : '')}>
          Notices
        </NavLink>
        <NavLink to="/timetable" className={({ isActive }) => (isActive ? 'active' : '')}>
          Timetable
        </NavLink>
        <NavLink to="/campus-map" className={({ isActive }) => (isActive ? 'active' : '')}>
          Campus Map
        </NavLink>
        <NavLink to="/assistant" className="nav-ai-chip">
          <Sparkles size={14} /> AI Assistant
        </NavLink>
      </nav>

      {/* Desktop actions */}
      <div className="nav-actions desktop-only">
        {user ? (
          <div className="user-nav-group">
            <Link to="/dashboard" className="primary-btn small">
              <LayoutDashboard size={15} /> Dashboard
            </Link>
            <button
              type="button"
              className="user-profile-badge"
              onClick={() => setUserDropdownOpen(!userDropdownOpen)}
              aria-expanded={userDropdownOpen}
              aria-haspopup="menu"
              aria-label="Open profile menu"
            >
              <div className="user-avatar-circle">
                {user.name?.split(' ').map((n) => n[0]).join('').slice(0, 2) || 'CP'}
              </div>
            </button>
            {userDropdownOpen && (
              <div className="user-nav-dropdown glass-panel" role="menu">
                <div className="user-dropdown-info">
                  <strong>{user.name}</strong>
                  <span>{user.email}</span>
                  <span className="pill tiny">{user.role}</span>
                </div>
                <hr className="dropdown-divider" />
                <Link to="/profile" className="dropdown-item" onClick={() => setUserDropdownOpen(false)}>
                  My Profile
                </Link>
                <Link to="/dashboard" className="dropdown-item" onClick={() => setUserDropdownOpen(false)}>
                  Dashboard
                </Link>
                <button
                  type="button"
                  className="dropdown-item logout"
                  onClick={() => {
                    setUserDropdownOpen(false);
                    logout();
                  }}
                >
                  <LogOut size={14} /> Logout
                </button>
              </div>
            )}
          </div>
        ) : (
          <>
            <Link to="/login" className="link-btn secondary">
              Login
            </Link>
            <Link to="/register" className="link-btn primary">
              Register
            </Link>
          </>
        )}
      </div>

      {/* Mobile menu button */}
      <button
        type="button"
        className="mobile-menu-btn"
        onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
        aria-label="Toggle mobile menu"
        aria-expanded={mobileMenuOpen}
      >
        {mobileMenuOpen ? <X size={22} /> : <Menu size={22} />}
      </button>

      {/* Mobile Drawer */}
      <AnimatePresence>
        {mobileMenuOpen && (
          <>
            <motion.div
              className="mobile-backdrop"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setMobileMenuOpen(false)}
            />
            <motion.div
              className="mobile-drawer glass-panel"
              initial={{ x: '100%' }}
              animate={{ x: 0 }}
              exit={{ x: '100%' }}
              transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
            >
              <div className="mobile-drawer-header">
                <div className="brand-wrap">
                  <div className="brand-mark">CP</div>
                  <span>CampusPulse AI</span>
                </div>
                <button
                  type="button"
                  className="icon-button"
                  onClick={() => setMobileMenuOpen(false)}
                >
                  <X size={20} />
                </button>
              </div>

              <nav className="mobile-nav-links">
                <Link to="/events" onClick={() => setMobileMenuOpen(false)}>
                  Events
                </Link>
                <Link to="/notices" onClick={() => setMobileMenuOpen(false)}>
                  Notices
                </Link>
                <Link to="/timetable" onClick={() => setMobileMenuOpen(false)}>
                  Timetable
                </Link>
                <Link to="/campus-map" onClick={() => setMobileMenuOpen(false)}>
                  Campus Map
                </Link>
                <Link to="/assistant" onClick={() => setMobileMenuOpen(false)} className="ai-highlight">
                  <Sparkles size={16} /> Campus AI Assistant
                </Link>
              </nav>

              <div className="mobile-drawer-footer">
                {user ? (
                  <>
                    <div className="mobile-user-row">
                      <div className="user-avatar-circle">
                        {user.name?.split(' ').map((n) => n[0]).join('').slice(0, 2) || 'CP'}
                      </div>
                      <div>
                        <strong>{user.name}</strong>
                        <span className="pill tiny">{user.role}</span>
                      </div>
                    </div>
                    <Link
                      to="/dashboard"
                      className="primary-btn wide"
                      onClick={() => setMobileMenuOpen(false)}
                    >
                      Go to Dashboard
                    </Link>
                    <button
                      type="button"
                      className="secondary-btn wide"
                      onClick={() => {
                        setMobileMenuOpen(false);
                        logout();
                      }}
                    >
                      <LogOut size={16} /> Logout
                    </button>
                  </>
                ) : (
                  <>
                    <Link
                      to="/login"
                      className="secondary-btn wide"
                      onClick={() => setMobileMenuOpen(false)}
                    >
                      Sign In
                    </Link>
                    <Link
                      to="/register"
                      className="primary-btn wide"
                      onClick={() => setMobileMenuOpen(false)}
                    >
                      Create Account
                    </Link>
                  </>
                )}
              </div>
            </motion.div>
          </>
        )}
      </AnimatePresence>
    </header>
  );
}

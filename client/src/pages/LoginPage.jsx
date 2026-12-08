import { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  ArrowRight,
  Eye,
  EyeOff,
  GraduationCap,
  LockKeyhole,
  Mail,
  Shield,
  Sparkles,
  UserCheck
} from 'lucide-react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { fadeUp, staggerChildren, easing } from '../animations';
import studentsStudying from '../assets/images/students/students-studying.webp';

const isDemoMode = import.meta.env.DEV;

export default function LoginPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const { login } = useAuth();

  const [form, setForm] = useState(
    isDemoMode
      ? { email: 'shagunsinghal.pr@gmail.com', password: '' }
      : { email: '', password: '' }
  );
  const [selectedRole, setSelectedRole] = useState('student');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [info, setInfo] = useState(location.state?.message || '');
  const [loading, setLoading] = useState(false);

  // Quick preset accounts for live capstone demonstration
  const handleRoleSelect = (role) => {
    if (isDemoMode) {
      setSelectedRole(role);
      const demoEmails = {
        student: 'shagunsinghal.pr@gmail.com',
        faculty: 'faculty@campuspulse.edu',
        admin: 'admin@campuspulse.edu'
      };
      setForm((current) => ({ ...current, email: demoEmails[role] }));
    }
    setError('');
  };

  const handleChange = (event) => {
    setForm((prev) => ({ ...prev, [event.target.name]: event.target.value }));
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    setLoading(true);
    setError('');

    try {
      const result = await login(form.email, form.password);
      const requestedPath = location.state?.from;
      const roleHome = result.user?.role === 'admin' ? '/admin' : result.user?.role === 'faculty' ? '/faculty' : '/home';
      const redirectTo = requestedPath && requestedPath !== '/dashboard' ? requestedPath : roleHome;
      navigate(redirectTo, { replace: true });
    } catch (err) {
      setError(
        err.response?.data?.message ||
        (!err.response
          ? 'Cannot reach the CampusPulse API. Check the Vercel VITE_API_URL setting and API service status.'
          : 'Login failed. Please verify your email and password.')
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="auth-shell">
      {/* Warm ambient background shapes */}
      <div className="auth-ambient-shapes" aria-hidden="true">
        <motion.div
          className="auth-shape shape-1"
          animate={{
            x: [0, 20, 0],
            y: [0, -25, 0],
            scale: [1, 1.05, 1]
          }}
          transition={{ duration: 12, repeat: Infinity, ease: 'easeInOut' }}
        />
        <motion.div
          className="auth-shape shape-2"
          animate={{
            x: [0, -25, 0],
            y: [0, 20, 0],
            scale: [0.95, 1.08, 0.95]
          }}
          transition={{ duration: 14, repeat: Infinity, ease: 'easeInOut' }}
        />
      </div>

      <div className="auth-container">
        {/* Split Screen Side Branding (Editorial) */}
        <div className="auth-brand-side">
          <Link to="/" className="brand-wrap">
            <div className="brand-mark" aria-hidden="true">CP</div>
            <div className="brand-text">
              <span className="brand-title">CampusPulse AI</span>
              <span className="brand-tag">AI Platform</span>
            </div>
          </Link>

          <div className="auth-brand-quote">
            <span className="eyebrow alt">Capstone Showcase</span>
            <h2>"Empowering next-generation campus life with intelligent, dignified design."</h2>
            <p>
              Single sign-on access to academic timetables, attendance verification, digital archives, and confidential student support.
            </p>
          </div>

          <img
            className="auth-campus-photo"
            src={studentsStudying}
            alt="Students studying together with books and a tablet"
            loading="lazy"
            decoding="async"
          />

          <div className="auth-feature-pills">
            <span><Sparkles size={14} /> AI Assistance</span>
            <span><Shield size={14} /> Encrypted Sessions</span>
            <span><UserCheck size={14} /> Verified Roles</span>
          </div>
        </div>

        {/* Auth Form Card */}
        <motion.div
          className="auth-card glass-panel"
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.4, ease: easing.standard }}
        >
          <div className="auth-header">
            <span className="eyebrow alt">Authentication</span>
            <h2>Sign in to CampusPulse</h2>
            <p>Select your university role or enter your credentials below.</p>
          </div>

          {/* Quick Role Selection Cards (Section 7) */}
          {isDemoMode && (
            <div className="role-selector-row" role="radiogroup" aria-label="Select Account Role">
              <button
                type="button"
                className={`role-select-card ${selectedRole === 'student' ? 'active' : ''}`}
                onClick={() => handleRoleSelect('student')}
                role="radio"
                aria-checked={selectedRole === 'student'}
              >
                <GraduationCap size={18} />
                <span>Student</span>
              </button>
              <button
                type="button"
                className={`role-select-card ${selectedRole === 'faculty' ? 'active' : ''}`}
                onClick={() => handleRoleSelect('faculty')}
                role="radio"
                aria-checked={selectedRole === 'faculty'}
              >
                <UserCheck size={18} />
                <span>Faculty</span>
              </button>
              <button
                type="button"
                className={`role-select-card ${selectedRole === 'admin' ? 'active' : ''}`}
                onClick={() => handleRoleSelect('admin')}
                role="radio"
                aria-checked={selectedRole === 'admin'}
              >
                <Shield size={18} />
                <span>Admin</span>
              </button>
            </div>
          )}

          <form onSubmit={handleSubmit} className="auth-form">
            <label>
              <span>Institutional Email or Roll Number</span>
              <div className="input-group">
                <Mail size={17} />
                <input
                  name="email"
                  type="text"
                  value={form.email}
                  onChange={handleChange}
                  placeholder="Email or roll number"
                  required
                  autoComplete="email"
                />
              </div>
            </label>

            <label>
              <div className="label-with-aside">
                <span>Password</span>
                {isDemoMode && <span className="aside-hint">Enter the local demo password manually</span>}
              </div>
              <div className="input-group">
                <LockKeyhole size={17} />
                <input
                  name="password"
                  type={showPassword ? 'text' : 'password'}
                  value={form.password}
                  onChange={handleChange}
                  placeholder="••••••••"
                  required
                  autoComplete="current-password"
                />
                <button
                  type="button"
                  className="icon-button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                >
                  {showPassword ? <EyeOff size={17} /> : <Eye size={17} />}
                </button>
              </div>
            </label>

            <AnimatePresence>
              {info && (
                <motion.div
                  className="success-banner"
                  initial={{ opacity: 0, y: -6 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0 }}
                  role="status"
                >
                  {info}
                </motion.div>
              )}
              {error && (
                <motion.div
                  className="error-banner"
                  initial={{ opacity: 0, y: -6 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0 }}
                  role="alert"
                >
                  {error}
                </motion.div>
              )}
            </AnimatePresence>

            <button
              type="submit"
              className="primary-btn wide auth-submit-btn"
              disabled={loading}
            >
              {loading ? (
                <>
                  <div className="loading-spinner small" />
                  <span>Signing in…</span>
                </>
              ) : (
                <>
                  <span>
                    {isDemoMode
                      ? `Sign In as ${selectedRole.charAt(0).toUpperCase() + selectedRole.slice(1)}`
                      : 'Sign In'}
                  </span>
                  <ArrowRight size={16} />
                </>
              )}
            </button>
          </form>

          <div className="auth-footer">
            <span>New scholar or faculty member?</span>
            <Link to="/register">Register institutional account</Link>
          </div>
        </motion.div>
      </div>
    </div>
  );
}

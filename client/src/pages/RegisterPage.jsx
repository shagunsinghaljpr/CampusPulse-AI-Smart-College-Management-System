import { useState, useMemo } from 'react';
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
  User,
  UserCheck
} from 'lucide-react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { easing } from '../animations';
import studentsStudying from '../assets/images/students/students-studying.webp';

export default function RegisterPage() {
  const navigate = useNavigate();
  const { register } = useAuth();
  const [form, setForm] = useState({
    name: '',
    email: '',
    password: '',
    role: 'student',
    department: 'Computer Science',
    studentId: '',
    facultyEmployeeId: ''
  });
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const handleChange = (event) => {
    setForm((prev) => ({ ...prev, [event.target.name]: event.target.value }));
  };

  // Password strength calculation (Section 7)
  const passwordStrength = useMemo(() => {
    const pw = form.password;
    if (!pw) return { score: 0, text: '', color: 'transparent' };
    let score = 0;
    if (pw.length >= 8) score++;
    if (/[A-Z]/.test(pw)) score++;
    if (/[0-9]/.test(pw)) score++;
    if (/[^A-Za-z0-9]/.test(pw)) score++;

    if (score <= 1) return { score: 1, text: 'Weak', color: '#B2453F' };
    if (score === 2) return { score: 2, text: 'Fair', color: '#A86F1A' };
    if (score === 3) return { score: 3, text: 'Good', color: '#7C8064' };
    return { score: 4, text: 'Strong', color: '#4E7A58' };
  }, [form.password]);

  const handleSubmit = async (event) => {
    event.preventDefault();
    setLoading(true);
    setError('');

    try {
      const response = await register(form);
      if (form.role === 'faculty') {
        navigate('/login', {
          replace: true,
          state: {
            message: response.message || 'Your faculty account is awaiting administrator approval.'
          }
        });
      } else {
        navigate('/home');
      }
    } catch (err) {
      setError(
        err.response?.data?.message ||
        (!err.response
          ? 'Cannot reach the CampusPulse API. Check the Vercel VITE_API_URL setting and API service status.'
          : 'Registration failed. Please review the required details.')
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="auth-shell">
      <div className="auth-ambient-shapes" aria-hidden="true">
        <motion.div
          className="auth-shape shape-1"
          animate={{ x: [0, 20, 0], y: [0, -25, 0] }}
          transition={{ duration: 12, repeat: Infinity, ease: 'easeInOut' }}
        />
        <motion.div
          className="auth-shape shape-2"
          animate={{ x: [0, -25, 0], y: [0, 20, 0] }}
          transition={{ duration: 14, repeat: Infinity, ease: 'easeInOut' }}
        />
      </div>

      <div className="auth-container">
        {/* Split Screen Side Branding */}
        <div className="auth-brand-side">
          <Link to="/" className="brand-wrap">
            <div className="brand-mark" aria-hidden="true">CP</div>
            <div className="brand-text">
              <span className="brand-title">CampusPulse AI</span>
              <span className="brand-tag">AI Platform</span>
            </div>
          </Link>

          <div className="auth-brand-quote">
            <span className="eyebrow alt">Scholarly Network</span>
            <h2>"Join the unified digital campus ecosystem."</h2>
            <p>
              Connect with fellow researchers, verify your class presence with cryptographic QR check-in, and query campus-aware AI models.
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
            <span><GraduationCap size={14} /> Student Records</span>
            <span><UserCheck size={14} /> Verified Faculty</span>
          </div>
        </div>

        {/* Form Card */}
        <motion.div
          className="auth-card glass-panel"
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.4, ease: easing.standard }}
        >
          <div className="auth-header">
            <span className="eyebrow alt">Registration</span>
            <h2>Create Your Account</h2>
            <p>Register as a student or faculty member. Your campus administrator will assign your courses after registration.</p>
          </div>

          {/* Role selector cards */}
          <div className="role-selector-row" role="radiogroup" aria-label="Registration Role">
            <button
              type="button"
              className={`role-select-card ${form.role === 'student' ? 'active' : ''}`}
              onClick={() => setForm((prev) => ({ ...prev, role: 'student' }))}
              role="radio"
              aria-checked={form.role === 'student'}
            >
              <GraduationCap size={18} />
              <span>Student Account</span>
            </button>
            <button
              type="button"
              className={`role-select-card ${form.role === 'faculty' ? 'active' : ''}`}
              onClick={() => setForm((prev) => ({ ...prev, role: 'faculty' }))}
              role="radio"
              aria-checked={form.role === 'faculty'}
            >
              <UserCheck size={18} />
              <span>Faculty Member</span>
            </button>
          </div>

          <form onSubmit={handleSubmit} className="auth-form">
            <label>
              <span>Full Name</span>
              <div className="input-group">
                <User size={17} />
                <input
                  name="name"
                  value={form.name}
                  onChange={handleChange}
                  placeholder="e.g. Shagun Singhal"
                  required
                />
              </div>
            </label>

            <label>
              <span>Institutional Email</span>
              <div className="input-group">
                <Mail size={17} />
                <input
                  name="email"
                  type="email"
                  value={form.email}
                  onChange={handleChange}
                  placeholder="name@campuspulse.edu"
                  required
                />
              </div>
            </label>

            <label>
              <span>Password</span>
              <div className="input-group">
                <LockKeyhole size={17} />
                <input
                  name="password"
                  type={showPassword ? 'text' : 'password'}
                  value={form.password}
                  onChange={handleChange}
                  placeholder="Minimum 8 characters"
                  required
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
              {/* Password strength bar */}
              {form.password && (
                <div className="password-strength-container">
                  <div className="password-strength-track">
                    <div
                      className="password-strength-fill"
                      style={{
                        width: `${(passwordStrength.score / 4) * 100}%`,
                        backgroundColor: passwordStrength.color
                      }}
                    />
                  </div>
                  <span className="password-strength-text" style={{ color: passwordStrength.color }}>
                    Strength: {passwordStrength.text}
                  </span>
                </div>
              )}
            </label>

            <div className="double-grid">
              <label>
                <span>Department</span>
                <select name="department" value={form.department} onChange={handleChange}>
                  <option value="Computer Science">Computer Science</option>
                  <option value="Data Analytics">Data Analytics</option>
                  <option value="Information Systems">Information Systems</option>
                  <option value="Electronics & AI">Electronics & AI</option>
                  <option value="Mathematics">Mathematics</option>
                </select>
              </label>

              <label>
                <span>{form.role === 'student' ? 'Student ID' : 'Faculty ID'}</span>
                <input
                  name={form.role === 'student' ? 'studentId' : 'facultyEmployeeId'}
                  value={form.role === 'student' ? form.studentId : form.facultyEmployeeId}
                  onChange={handleChange}
                  placeholder={form.role === 'student' ? 'e.g. CS-2024-089' : 'e.g. FAC-501'}
                  required={form.role === 'faculty'}
                />
              </label>
            </div>

            <AnimatePresence>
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
                  <span>Creating Account…</span>
                </>
              ) : (
                <>
                  <span>Complete Registration</span>
                  <ArrowRight size={16} />
                </>
              )}
            </button>
          </form>

          <div className="auth-footer">
            <span>Already have an institutional account?</span>
            <Link to="/login">Sign in here</Link>
          </div>
        </motion.div>
      </div>
    </div>
  );
}

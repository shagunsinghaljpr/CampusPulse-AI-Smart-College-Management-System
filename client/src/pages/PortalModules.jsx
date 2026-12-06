import { useCallback, useEffect, useMemo, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Activity,
  AlertCircle,
  AlertTriangle,
  Award,
  BookOpen,
  BookOpenCheck,
  BookText,
  BriefcaseBusiness,
  Calendar,
  CalendarDays,
  Check,
  CheckCircle2,
  Clock,
  Coffee,
  Copy,
  Database,
  DoorOpen,
  FileCheck2,
  FileText,
  Filter,
  GraduationCap,
  HeartHandshake,
  Layers,
  Lock,
  MapPin,
  Megaphone,
  Pencil,
  Plus,
  QrCode,
  Route,
  Search,
  Send,
  Shield,
  ShieldAlert,
  Sparkles,
  Trash2,
  TrendingUp,
  User,
  Users,
  Video
} from 'lucide-react';
import { api as apiClient, createAuthenticatedApi } from '../api';
import { Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { Bar, BarChart, CartesianGrid, Cell, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { fadeUp, staggerChildren, cardHover, easing } from '../animations';
import CircularProgress from '../components/CircularProgress';
import AnimatedNumber from '../components/AnimatedNumber';
import TiltCard from '../components/TiltCard';
import InteractiveMap from '../components/InteractiveMap';
import LectureViewerModal from '../components/LectureViewerModal';
import Modal from '../components/Modal';
import CampusAppFrame from '../components/CampusAppFrame';

const WEEK = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];

function api(token) {
  return createAuthenticatedApi(token);
}

export function ModuleFrame({ eyebrow, title, description, children, activeNav = '' }) {
  return (
    <CampusAppFrame currentPage={title}>
      <main className="module-content module-frame-content">
        <motion.div
          className="module-title"
          initial={{ opacity: 0, y: 14 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.4, ease: easing.standard }}
        >
          <span className="eyebrow alt">{eyebrow}</span>
          <h1>{title}</h1>
          <p>{description}</p>
        </motion.div>
        {children}
      </main>
    </CampusAppFrame>
  );
}

function LoadingMessage({ error }) {
  if (error) return <div className="error-banner">{error}</div>;
  return (
    <div className="loading-shell glass-panel">
      <div className="loading-spinner" />
      <span>Loading live campus data…</span>
    </div>
  );
}

// -------------------------------------------------------------
// 1. NOTICES PAGE (Section 14)
// -------------------------------------------------------------
export function NoticesPage() {
  const [notices, setNotices] = useState([]);
  const [error, setError] = useState('');
  const [filterAudience, setFilterAudience] = useState('all');
  const [searchQuery, setSearchQuery] = useState('');

  useEffect(() => {
    const loadNotices = () =>
      apiClient
        .get('/announcements')
        .then(({ data }) => {
          setNotices(data.data);
          setError('');
        })
        .catch(() => setError('Could not load college notices. Please refresh and try again.'));
    loadNotices();
    const interval = window.setInterval(loadNotices, 30000);
    return () => window.clearInterval(interval);
  }, []);

  const filteredNotices = useMemo(() => {
    return notices.filter((notice) => {
      const matchesAudience = filterAudience === 'all' || notice.audience === filterAudience || !notice.audience;
      const matchesSearch =
        !searchQuery ||
        notice.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
        notice.content.toLowerCase().includes(searchQuery.toLowerCase());
      return matchesAudience && matchesSearch;
    });
  }, [notices, filterAudience, searchQuery]);

  return (
    <ModuleFrame
      eyebrow="Official Communication"
      title="Notices & Announcements"
      description="The official verified college notices, administrative updates, and academic directives."
    >
      {error && <div className="error-banner module-alert">{error}</div>}
      {error ? (
        <LoadingMessage error={error} />
      ) : (
        <>
          <div className="module-toolbar">
            <div className="search-input-wrap">
              <Search size={16} />
              <input
                type="search"
                placeholder="Search official notices…"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                aria-label="Search notices"
              />
            </div>
            <div className="filter-pills" role="tablist" aria-label="Audience filter">
              {['all', 'students', 'faculty'].map((aud) => (
                <button
                  key={aud}
                  type="button"
                  className={`filter-pill ${filterAudience === aud ? 'active' : ''}`}
                  onClick={() => setFilterAudience(aud)}
                >
                  {aud.charAt(0).toUpperCase() + aud.slice(1)}
                </button>
              ))}
            </div>
          </div>

          <motion.div
            className="notice-list"
            variants={staggerChildren}
            initial="hidden"
            animate="visible"
          >
            {filteredNotices.map((notice) => (
              <motion.article
                className="notice-card glass-panel"
                key={notice.id}
                variants={fadeUp}
              >
                <div className="notice-icon">
                  <Megaphone size={19} />
                </div>
                <div className="notice-copy">
                  <div className="notice-meta">
                    <span className="pill muted">{notice.audience || 'all campus'}</span>
                    <time>
                      <Clock size={12} /> {new Date(notice.createdAt).toLocaleString()}
                    </time>
                  </div>
                  <h2>{notice.title}</h2>
                  <p>{notice.content}</p>
                </div>
              </motion.article>
            ))}
            {!filteredNotices.length && (
              <div className="empty-state glass-panel">
                <Megaphone size={32} />
                <h3>No notices match your criteria</h3>
                <p>Check back shortly or change your search filter.</p>
              </div>
            )}
          </motion.div>
        </>
      )}
    </ModuleFrame>
  );
}

// -------------------------------------------------------------
// 2. PROFILE PAGE
// -------------------------------------------------------------
export function ProfilePage() {
  const { token } = useAuth();
  const [profile, setProfile] = useState(null);
  const [courses, setCourses] = useState([]);
  const [error, setError] = useState('');
  const [profileMessage, setProfileMessage] = useState('');
  const [profileEdit, setProfileEdit] = useState({ name: '', phone: '', city: '', permanentAddress: '' });
  const [passwordEdit, setPasswordEdit] = useState({ currentPassword: '', newPassword: '' });

  useEffect(() => {
    Promise.all([api(token).get('/profile'), api(token).get('/courses')])
      .then(([profileResponse, courseResponse]) => {
        setProfile(profileResponse.data.user);
        setCourses(courseResponse.data.data);
        setProfileEdit({
          name: profileResponse.data.user.name || '',
          phone: profileResponse.data.user.phone || '',
          city: profileResponse.data.user.city || '',
          permanentAddress: profileResponse.data.user.permanentAddress || ''
        });
      })
      .catch(() => setError('Could not load your student profile.'));
  }, [token]);

  const saveProfile = async (event) => {
    event.preventDefault();
    setError('');
    setProfileMessage('');
    try {
      const { data } = await api(token).patch('/profile', profileEdit);
      setProfile(data.user);
      setProfileMessage(data.message);
    } catch (requestError) {
      setError(requestError.response?.data?.message || 'Could not update profile.');
    }
  };

  const changePassword = async (event) => {
    event.preventDefault();
    setError('');
    setProfileMessage('');
    try {
      const { data } = await api(token).patch('/profile/password', passwordEdit);
      setPasswordEdit({ currentPassword: '', newPassword: '' });
      setProfileMessage(data.message);
    } catch (requestError) {
      setError(requestError.response?.data?.message || 'Could not change password.');
    }
  };

  return (
    <ModuleFrame
      eyebrow="Your Campus Identity"
      title="Student Profile & Enrollment"
      description="Personal academic records, department credentials, and verified course enrollment."
    >
      {error ? (
        <LoadingMessage error={error} />
      ) : !profile ? (
        <LoadingMessage />
      ) : (
        <div className="profile-layout">
          <section className="profile-card glass-panel">
            <div className="profile-avatar">
              {profile.name
                .split(' ')
                .map((part) => part[0])
                .join('')
                .slice(0, 2)}
            </div>
            <span className="pill">{profile.role}</span>
            <h2>{profile.name}</h2>
            <p className="profile-dept">{profile.department}</p>
            <p className="profile-dept">{profile.college || 'JECRC University'}</p>

            <div className="profile-facts">
              <div>
                <span>College ID</span>
                <strong>{profile.studentId || 'Faculty / Staff'}</strong>
              </div>
              <div>
                <span>Admission Batch</span>
                <strong>{profile.admissionBatch || '2025-26'} · {profile.academicYear || '2026-2027'}</strong>
              </div>
              <div>
                <span>Semester / Division</span>
                <strong>{profile.semester || 'III'} · {profile.division || 'A'}</strong>
              </div>
              <div>
                <span>Application ID</span>
                <strong>{profile.applicationId || '-'}</strong>
              </div>
              <div>
                <span>Father / Mother</span>
                <strong>{profile.fatherName || '-'} / {profile.motherName || '-'}</strong>
              </div>
              <div>
                <span>Date of Birth</span>
                <strong>{profile.dateOfBirth || '-'}</strong>
              </div>
              <div>
                <span>Address</span>
                <strong>{profile.permanentAddress || profile.city || '-'}</strong>
              </div>
              <div>
                <span>Aadhaar (masked)</span>
                <strong>{profile.aadhaarNumber ? `XXXX XXXX ${String(profile.aadhaarNumber).replace(/\s/g, '').slice(-4)}` : '-'}</strong>
              </div>
              <div>
                <span>Fee Status</span>
                <strong className="text-success">{profile.feeSummary?.status || 'Not available'} · ₹{profile.feeSummary?.outstanding ?? 0} due</strong>
              </div>
              <div>
                <span>Academic Session</span>
                <strong>{profile.academicSummary?.session || 'July-Dec 2026-2027'}</strong>
              </div>
              <div>
                <span>Email</span>
                <strong>{profile.email}</strong>
              </div>
              <div>
                <span>Phone</span>
                <strong>{profile.phone || '+1 (555) 234-8900'}</strong>
              </div>
              <div>
                <span>Status</span>
                <strong className="text-success">Active · Enrolled</strong>
              </div>
            </div>

            <div className="profile-actions-strip">
              <Link to="/certificates" className="secondary-btn small wide">
                <Award size={15} /> View Academic Credentials
              </Link>
            </div>
          </section>

          <section className="panel-card glass-panel profile-courses">
            <div className="admin-form-heading">
              <BookOpenCheck size={19} />
              <h2>Enrolled Courses & Credits ({courses.length})</h2>
            </div>
            <div className="profile-course-list">
              {courses.map((course) => (
                <article className="profile-course" key={course.id}>
                  <span className="course-code">{course.code}</span>
                  <div className="profile-course-details">
                    <strong>{course.name}</strong>
                    <span>{course.credits} Credits · Department of {course.department?.name || 'Computer Science'}</span>
                  </div>
                  <span className="pill tiny muted">Current Sem</span>
                </article>
              ))}
              {!courses.length && (
                <div className="empty-inline">No courses are registered on this account yet.</div>
              )}
            </div>
          </section>
          <section className="panel-card glass-panel profile-edit-panel">
            {profileMessage && <div className="success-banner module-alert">{profileMessage}</div>}
            <form className="stack-form" onSubmit={saveProfile}>
              <h2>Edit profile</h2>
              <label>Full name<input value={profileEdit.name} onChange={(event) => setProfileEdit((current) => ({ ...current, name: event.target.value }))} required /></label>
              <label>Phone<input value={profileEdit.phone} onChange={(event) => setProfileEdit((current) => ({ ...current, phone: event.target.value }))} /></label>
              <label>City<input value={profileEdit.city} onChange={(event) => setProfileEdit((current) => ({ ...current, city: event.target.value }))} /></label>
              <label>Address<textarea value={profileEdit.permanentAddress} onChange={(event) => setProfileEdit((current) => ({ ...current, permanentAddress: event.target.value }))} rows={3} /></label>
              <button type="submit" className="primary-btn wide">Save profile</button>
            </form>
            <form className="stack-form" onSubmit={changePassword}>
              <h2>Change password</h2>
              <label>Current password<input type="password" value={passwordEdit.currentPassword} onChange={(event) => setPasswordEdit((current) => ({ ...current, currentPassword: event.target.value }))} required /></label>
              <label>New password<input type="password" value={passwordEdit.newPassword} onChange={(event) => setPasswordEdit((current) => ({ ...current, newPassword: event.target.value }))} minLength={8} required /></label>
              <button type="submit" className="secondary-btn wide">Change password</button>
            </form>
          </section>
        </div>
      )}
    </ModuleFrame>
  );
}

// -------------------------------------------------------------
// 3. TIMETABLE PAGE (Section 11)
// -------------------------------------------------------------
export function AcademicResultsPage() {
  const { token } = useAuth();
  const [academic, setAcademic] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    api(token)
      .get('/academics/mine')
      .then(({ data }) => setAcademic(data.data))
      .catch((requestError) =>
        setError(requestError.response?.data?.message || 'Could not load academic results.')
      );
  }, [token]);

  return (
    <ModuleFrame
      eyebrow="Examinations & Results"
      title="Academic Results"
      description="Published course marks, grades, SGPA, and CGPA for your enrolled semesters."
    >
      {error ? (
        <LoadingMessage error={error} />
      ) : !academic ? (
        <LoadingMessage />
      ) : (
        <>
          <section className="admin-stat-grid">
            <div className="summary-card glass-panel">
              <span>SGPA</span>
              <strong>{academic.sgpa.toFixed(2)}</strong>
            </div>
            <div className="summary-card glass-panel">
              <span>CGPA</span>
              <strong>{academic.cgpa.toFixed(2)}</strong>
            </div>
            <div className="summary-card glass-panel">
              <span>Published Records</span>
              <strong>{academic.publishedCount}</strong>
            </div>
          </section>
          <section className="panel-card glass-panel">
            <div className="section-header">
              <h2>Semester Performance</h2>
            </div>
            <div className="attendance-record-list">
              {academic.records.map((record) => (
                <div className="attendance-record" key={record.id}>
                  <div className="attendance-record-info">
                    <strong>{record.course?.name || 'Course'}</strong>
                    <span>{record.semester} · {record.session} · {record.course?.code}</span>
                  </div>
                  <div className="faculty-session-count">
                    <strong>{record.internalMarks + record.externalMarks}/{record.maxMarks}</strong>
                    <span>{record.grade} · {record.status}</span>
                  </div>
                </div>
              ))}
              {!academic.records.length && (
                <div className="empty-inline">No examination results have been published yet.</div>
              )}
            </div>
          </section>
        </>
      )}
    </ModuleFrame>
  );
}

export function TimetablePage() {
  const { token, user } = useAuth();
  const [entries, setEntries] = useState([]);
  const [selectedDay, setSelectedDay] = useState('All days');
  const [error, setError] = useState('');

  useEffect(() => {
    const loadTimetable = () =>
      api(token)
        .get('/timetable')
        .then(({ data }) => {
          setEntries(data.data);
          setError('');
        })
        .catch(() => setError('Could not load your class timetable.'));
    loadTimetable();
    const interval = window.setInterval(loadTimetable, 30000);
    return () => window.clearInterval(interval);
  }, [token]);

  const days = useMemo(() => ['All days', ...new Set(entries.map((entry) => entry.day))], [entries]);

  const visibleEntries = useMemo(
    () =>
      entries
        .filter((entry) => selectedDay === 'All days' || entry.day === selectedDay)
        .sort((a, b) => WEEK.indexOf(a.day) - WEEK.indexOf(b.day) || a.slot.localeCompare(b.slot)),
    [entries, selectedDay]
  );

  // Check for potential schedule conflict
  const hasConflict = useMemo(() => {
    const slots = {};
    for (const e of visibleEntries) {
      const key = `${e.day}-${e.slot}`;
      if (slots[key]) return true;
      slots[key] = true;
    }
    return false;
  }, [visibleEntries]);

  return (
    <ModuleFrame
      eyebrow="Academic Schedule"
      title="Class Timetable"
      description={`${user?.department || 'Computer Science'} • schedule, classrooms, faculty, and timings.`}
    >
      {error ? (
        <LoadingMessage error={error} />
      ) : (
        <>
          {hasConflict && (
            <div className="warning-banner" role="alert">
              <AlertTriangle size={17} />
              <span>Warning: Multiple class sessions share overlapping time slots on this schedule.</span>
            </div>
          )}

          <div className="module-toolbar">
            <div className="filter-pills" role="tablist" aria-label="Filter timetable by day">
              {days.map((day) => (
                <button
                  key={day}
                  type="button"
                  className={`filter-pill ${selectedDay === day ? 'active' : ''}`}
                  onClick={() => setSelectedDay(day)}
                >
                  {day}
                </button>
              ))}
            </div>
            <span className="live-label">
              <span className="live-dot" /> Live Campus Schedule
            </span>
          </div>

          <motion.div
            className="timetable-grid"
            variants={staggerChildren}
            initial="hidden"
            animate="visible"
          >
            {visibleEntries.map((entry) => (
              <motion.article
                className="class-card glass-panel"
                key={entry.id}
                variants={fadeUp}
                whileHover={{ y: -3 }}
                transition={{ duration: 0.2 }}
              >
                <div className="class-card-top">
                  <div className="class-time">
                    <Clock size={14} />
                    <span>{entry.slot}</span>
                  </div>
                  <span className="pill tiny muted">{entry.day}</span>
                </div>

                <h2>{entry.course?.name || 'Class'}</h2>
                <span className="course-code">{entry.course?.code || 'COURSE'}</span>

                <div className="class-details">
                  <span className="class-detail-item">
                    <DoorOpen size={14} /> Room {entry.room}
                  </span>
                  <span className="class-detail-item">
                    <User size={14} /> {entry.faculty?.name || 'Assigned Faculty'}
                  </span>
                </div>
              </motion.article>
            ))}
            {!visibleEntries.length && (
              <div className="empty-state glass-panel">
                <Calendar size={32} />
                <h3>No classes scheduled for this day</h3>
                <p>Select another day or enjoy your self-study time.</p>
              </div>
            )}
          </motion.div>
        </>
      )}
    </ModuleFrame>
  );
}

// -------------------------------------------------------------
// 4. RESOURCES PAGE
// -------------------------------------------------------------
export function ResourcesPage() {
  const { token } = useAuth();
  const [resources, setResources] = useState([]);
  const [error, setError] = useState('');

  useEffect(() => {
    api(token)
      .get('/resources')
      .then(({ data }) => setResources(data.data))
      .catch(() => setError('Could not load campus resources.'));
  }, [token]);

  const iconMap = {
    Calendar: CalendarDays,
    Library: BookText,
    Briefcase: BriefcaseBusiness,
    Award: Award
  };

  return (
    <ModuleFrame
      eyebrow="Campus Essentials"
      title="Academic Resources & Services"
      description="Central directory of student portals, lab environments, repositories, and official toolkits."
    >
      {error ? (
        <LoadingMessage error={error} />
      ) : (
        <motion.div
          className="resource-grid"
          variants={staggerChildren}
          initial="hidden"
          animate="visible"
        >
          {resources.map((resource) => {
            const Icon = iconMap[resource.icon] || BookOpenCheck;
            return (
              <motion.article
                className="resource-card glass-panel"
                key={resource.id}
                variants={fadeUp}
                whileHover={{ y: -4, transition: { duration: 0.18 } }}
                whileTap={{ scale: 0.99 }}
              >
                <div className="resource-icon">
                  <Icon size={22} />
                </div>
                <div className="resource-copy">
                  <span className="pill muted">{resource.category}</span>
                  <h2>{resource.title}</h2>
                  <p>{resource.summary}</p>
                </div>
                <a
                  href={resource.link}
                  className="link-btn secondary small"
                  target="_blank"
                  rel="noreferrer"
                >
                  Open Service
                </a>
              </motion.article>
            );
          })}
          {!resources.length && (
            <div className="empty-state glass-panel">No campus resources are listed.</div>
          )}
        </motion.div>
      )}
    </ModuleFrame>
  );
}

// -------------------------------------------------------------
// 5. NOTIFICATIONS PAGE
// -------------------------------------------------------------
export function NotificationsPage() {
  const { token } = useAuth();
  const [notifications, setNotifications] = useState([]);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');

  useEffect(() => {
    api(token)
      .get('/notifications')
      .then(({ data }) => setNotifications(data.data))
      .catch(() => setError('Could not load notifications.'));
  }, [token]);

  return (
    <ModuleFrame
      eyebrow="Personal Alerts"
      title="Notifications & Service Alerts"
      description="Real-time alerts regarding examinations, course submissions, schedule changes, and campus updates."
    >
      {error ? (
        <LoadingMessage error={error} />
      ) : (
        <>
          {message && <div className="success-banner module-alert">{message}</div>}
          <motion.div
          className="notice-list"
          variants={staggerChildren}
          initial="hidden"
          animate="visible"
        >
          {notifications.map((notification) => (
            <motion.article
              className="notice-card glass-panel"
              key={notification.id}
              variants={fadeUp}
            >
              <div className="notice-icon">
                <Megaphone size={19} />
              </div>
              <div className="notice-copy">
                <div className="notice-meta">
                  <span className="pill">{notification.type || 'alert'}</span>
                  <time>
                    <Clock size={12} /> {new Date(notification.createdAt).toLocaleString()}
                  </time>
                </div>
                <h2>{notification.title}</h2>
                <p>{notification.message}</p>
                {!notification.read && (
                  <button
                    type="button"
                    className="secondary-btn small"
                    onClick={async () => {
                      try {
                        await api(token).patch(`/notifications/${notification.id}/read`);
                        setNotifications((current) =>
                          current.map((item) =>
                            item.id === notification.id ? { ...item, read: true } : item
                          )
                        );
                        setMessage('Notification marked as read.');
                      } catch (requestError) {
                        setError(requestError.response?.data?.message || 'Could not update notification.');
                      }
                    }}
                  >
                    Mark as read
                  </button>
                )}
              </div>
            </motion.article>
          ))}
          {!notifications.length && (
            <div className="empty-state glass-panel">
              <Megaphone size={32} />
              <h3>All caught up</h3>
              <p>You have no pending notifications at the moment.</p>
            </div>
          )}
        </motion.div>
        </>
      )}
    </ModuleFrame>
  );
}

// -------------------------------------------------------------
// 6. LIBRARY & RECORDED LECTURES (Section 10)
// -------------------------------------------------------------
export function LibraryPage() {
  const { token } = useAuth();
  const [items, setItems] = useState([]);
  const [error, setError] = useState('');
  const [libraryMessage, setLibraryMessage] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [activeCategory, setActiveCategory] = useState('All');
  const [selectedLecture, setSelectedLecture] = useState(null);

  // Curated recorded lectures with attendance recommendation
  const recordedLectures = [
    {
      id: 'lec-1',
      title: 'State Space Search & A* Optimizations',
      course: 'Advanced AI & Machine Learning',
      faculty: 'Dr. Eleanor Vance',
      duration: '48 mins',
      date: 'Yesterday',
      summary: 'Detailed step-through of admissible heuristics, branching factors, and dynamic state-space pruning algorithms.',
      attendanceFlag: 'Missed in person (94% course average)'
    },
    {
      id: 'lec-2',
      title: 'Database Transactions & ACID Isolation Levels',
      course: 'Distributed Database Systems',
      faculty: 'Prof. Marcus Brody',
      duration: '52 mins',
      date: '3 days ago',
      summary: 'In-depth review of concurrency anomalies, snapshot isolation, 2-phase locking, and distributed commit protocols.',
      attendanceFlag: null
    },
    {
      id: 'lec-3',
      title: 'Cloud Security Architecture & Zero Trust',
      course: 'Cybersecurity & Systems',
      faculty: 'Dr. Alicia Chen',
      duration: '42 mins',
      date: 'Last week',
      summary: 'Principles of identity-based microsegmentation, mutual TLS, and federated authorization pipelines.',
      attendanceFlag: null
    }
  ];

  useEffect(() => {
    api(token)
      .get('/library')
      .then(({ data }) => setItems(data.data))
      .catch(() => setError('Could not load library records.'));
  }, [token]);

  const categories = ['All', 'Computer Science', 'Mathematics', 'Electronics', 'Journals'];

  const filteredItems = useMemo(() => {
    return items.filter((item) => {
      const matchCat = activeCategory === 'All' || item.category === activeCategory;
      const matchSearch =
        !searchQuery ||
        item.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
        item.location.toLowerCase().includes(searchQuery.toLowerCase());
      return matchCat && matchSearch;
    });
  }, [items, activeCategory, searchQuery]);

  return (
    <ModuleFrame
      eyebrow="Digital Knowledge Hub"
      title="Digital Library & Lecture Vault"
      description="Borrow academic textbooks, read journals, and review high-definition recorded lecture sessions."
    >
      {error && <div className="error-banner module-alert">{error}</div>}
      {libraryMessage && <div className="success-banner module-alert">{libraryMessage}</div>}
      {error ? (
        <LoadingMessage error={error} />
      ) : (
        <>
          {/* Missed Lecture Recommendation Alert */}
          <div className="recommendation-panel glass-panel">
            <div className="recommendation-badge">
              <Sparkles size={16} /> Recommended For You
            </div>
            <div className="recommendation-content">
              <div>
                <h3>Catch up on "State Space Search & A* Optimizations"</h3>
                <p>
                  Our attendance radar noted you were excused from Wednesday's session. The full recording and class notes are ready.
                </p>
              </div>
              <button
                type="button"
                className="primary-btn small"
                onClick={() => setSelectedLecture(recordedLectures[0])}
              >
                <Video size={15} /> Watch Recording (48m)
              </button>
            </div>
          </div>

          {/* Recorded Lectures Strip */}
          <section className="recorded-lectures-section">
            <div className="section-header">
              <h2>Recorded Lecture Archives</h2>
              <span className="live-label">
                <span className="live-dot" /> High Definition Video & Audio
              </span>
            </div>

            <div className="lecture-cards-grid">
              {recordedLectures.map((lec) => (
                <article className="lecture-card glass-panel" key={lec.id}>
                  <div className="lecture-card-cover" onClick={() => setSelectedLecture(lec)}>
                    <div className="lecture-play-circle">
                      <Video size={20} />
                    </div>
                    <span className="lecture-duration-tag">{lec.duration}</span>
                  </div>
                  <div className="lecture-card-content">
                    <span className="pill tiny muted">{lec.course}</span>
                    <h3>{lec.title}</h3>
                    <div className="lecture-author-row">
                      <span>{lec.faculty}</span>
                      <span>{lec.date}</span>
                    </div>
                    <button
                      type="button"
                      className="link-btn secondary small"
                      onClick={() => setSelectedLecture(lec)}
                    >
                      Open Lecture Viewer
                    </button>
                  </div>
                </article>
              ))}
            </div>
          </section>

          {/* Book Catalog */}
          <section className="library-books-section">
            <div className="module-toolbar">
              <div className="search-input-wrap">
                <Search size={16} />
                <input
                  type="search"
                  placeholder="Search catalog by title, author, or rack..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  aria-label="Search library books"
                />
              </div>
              <div className="filter-pills" role="tablist">
                {categories.map((cat) => (
                  <button
                    key={cat}
                    type="button"
                    className={`filter-pill ${activeCategory === cat ? 'active' : ''}`}
                    onClick={() => setActiveCategory(cat)}
                  >
                    {cat}
                  </button>
                ))}
              </div>
            </div>

            <motion.div
              className="resource-grid"
              variants={staggerChildren}
              initial="hidden"
              animate="visible"
            >
              {filteredItems.map((item) => (
                <motion.article
                  className="resource-card glass-panel"
                  key={item.id}
                  variants={fadeUp}
                  whileHover={{ y: -4, transition: { duration: 0.18 } }}
                  whileTap={{ scale: 0.99 }}
                >
                  <div className="resource-icon">
                    <BookText size={22} />
                  </div>
                  <div className="resource-copy">
                    <span className="pill muted">{item.category}</span>
                    <h2>{item.title}</h2>
                    <p>Shelf Location: {item.location}</p>
                  </div>
                  <div className="meta-row tiny">
                    <span
                      className={`pill tiny ${
                        item.availability === 'Available' ? 'success' : 'muted'
                      }`}
                    >
                      {item.availability}
                    </span>
                    <span>
                      {item.dueDate
                        ? `Due: ${new Date(item.dueDate).toLocaleDateString()}`
                        : 'No active due date'}
                    </span>
                  </div>
                  <button
                    type="button"
                    className="link-btn secondary small"
                    onClick={async () => {
                      setLibraryMessage('');
                      setError('');
                      try {
                        const { data } = await api(token).post('/library/reserve', { itemId: item.id });
                        setLibraryMessage(data.message);
                      } catch (requestError) {
                        setError(requestError.response?.data?.message || 'Could not reserve this item.');
                      }
                    }}
                  >
                    Reserve Copy
                  </button>
                </motion.article>
              ))}
              {!filteredItems.length && (
                <div className="empty-state glass-panel">No library items match this filter.</div>
              )}
            </motion.div>
          </section>

          {/* Lecture Viewer Modal */}
          <LectureViewerModal
            isOpen={!!selectedLecture}
            onClose={() => setSelectedLecture(null)}
            lecture={selectedLecture}
          />
        </>
      )}
    </ModuleFrame>
  );
}

// -------------------------------------------------------------
// 7. ADMISSIONS PAGE
// -------------------------------------------------------------
export function AdmissionsPage() {
  const { token } = useAuth();
  const [cycles, setCycles] = useState([]);
  const [error, setError] = useState('');

  useEffect(() => {
    api(token)
      .get('/admissions')
      .then(({ data }) => setCycles(data.data))
      .catch(() => setError('Could not load admissions information.'));
  }, [token]);

  return (
    <ModuleFrame
      eyebrow="Academic Intake"
      title="Admissions & Program Enrollment"
      description="Track enrollment cycles, requirements, eligibility deadlines, and departmental reviews."
    >
      {error ? (
        <LoadingMessage error={error} />
      ) : (
        <motion.div
          className="resource-grid"
          variants={staggerChildren}
          initial="hidden"
          animate="visible"
        >
          {cycles.map((entry) => (
            <motion.article
              className="resource-card glass-panel"
              key={entry.id}
              variants={fadeUp}
              whileHover={{ y: -4, transition: { duration: 0.18 } }}
              whileTap={{ scale: 0.99 }}
            >
              <div className="resource-icon">
                <Award size={22} />
              </div>
              <div className="resource-copy">
                <span className="pill">{entry.status}</span>
                <h2>{entry.title}</h2>
                <p>{entry.description}</p>
              </div>
              <div className="meta-row tiny">
                <span>{entry.category}</span>
                <span>
                  {entry.deadline
                    ? `Deadline: ${new Date(entry.deadline).toLocaleDateString()}`
                    : 'Open cycle'}
                </span>
              </div>
            </motion.article>
          ))}
          {!cycles.length && (
            <div className="empty-state glass-panel">Admission cycles are not published yet.</div>
          )}
        </motion.div>
      )}
    </ModuleFrame>
  );
}

// -------------------------------------------------------------
// 8. PLACEMENTS PAGE (Section 16)
// -------------------------------------------------------------
export function PlacementsPage() {
  const { token } = useAuth();
  const [drives, setDrives] = useState([]);
  const [error, setError] = useState('');
  const [placementMessage, setPlacementMessage] = useState('');
  const [applications, setApplications] = useState([]);

  useEffect(() => {
    api(token)
      .get('/placements')
      .then(({ data }) => setDrives(data.data))
      .catch(() => setError('Could not load placement drives.'));
    api(token)
      .get('/placements/applications/mine')
      .then(({ data }) => setApplications(data.data))
      .catch(() => {});
  }, [token]);

  return (
    <ModuleFrame
      eyebrow="Career Services"
      title="Campus Placements & Internships"
      description="On-campus recruiting drives, enterprise interview schedules, and career counseling."
    >
      {placementMessage && <div className="success-banner module-alert">{placementMessage}</div>}
      {error && <div className="error-banner module-alert">{error}</div>}
      {error ? (
        <LoadingMessage error={error} />
      ) : (
        <motion.div
          className="resource-grid"
          variants={staggerChildren}
          initial="hidden"
          animate="visible"
        >
          {drives.map((drive) => (
            <motion.article
              className="resource-card glass-panel"
              key={drive.id}
              variants={fadeUp}
              whileHover={{ y: -4, transition: { duration: 0.18 } }}
              whileTap={{ scale: 0.99 }}
            >
              <div className="resource-icon">
                <BriefcaseBusiness size={22} />
              </div>
              <div className="resource-copy">
                <span className="pill muted">{drive.type}</span>
                <h2>{drive.company}</h2>
                <strong className="text-primary">{drive.role}</strong>
                <p>{drive.description}</p>
              </div>
              <div className="meta-row tiny">
                <span>Location: {drive.location}</span>
                <span>
                  Apply by: {drive.applyBy ? new Date(drive.applyBy).toLocaleDateString() : 'Rolling'}
                </span>
              </div>
              <button
                type="button"
                className="primary-btn small"
                disabled={applications.some((application) => application.driveId === drive.id)}
                onClick={async () => {
                  setPlacementMessage('');
                  setError('');
                  try {
                    const { data } = await api(token).post(`/placements/${drive.id}/apply`);
                    setPlacementMessage(data.message);
                    setApplications((current) => [...current, data.application]);
                  } catch (requestError) {
                    setError(requestError.response?.data?.message || 'Could not submit placement application.');
                  }
                }}
              >
                {applications.some((application) => application.driveId === drive.id) ? 'Application Submitted' : 'Submit Application'}
              </button>
            </motion.article>
          ))}
          {!drives.length && (
            <div className="empty-state glass-panel">No placement opportunities are active right now.</div>
          )}
        </motion.div>
      )}
    </ModuleFrame>
  );
}

// -------------------------------------------------------------
// 9. ATTENDANCE & QR CODE SESSION (Section 11)
// -------------------------------------------------------------
export function AttendancePage() {
  const { token, user } = useAuth();
  const [attendance, setAttendance] = useState(null);
  const [courses, setCourses] = useState([]);
  const [code, setCode] = useState('');
  const [courseId, setCourseId] = useState('');
  const [room, setRoom] = useState('');
  const [session, setSession] = useState(null);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [timeLeft, setTimeLeft] = useState(900); // 15 mins = 900s
  const [copied, setCopied] = useState(false);
  const [attendanceSessions, setAttendanceSessions] = useState([]);

  const loadStudentAttendance = useCallback(async () => {
    const { data } = await api(token).get('/attendance/mine');
    setAttendance(data.data);
  }, [token]);

  useEffect(() => {
    if (user?.role === 'student') {
      loadStudentAttendance().catch(() => setError('Could not load your attendance record.'));
      const interval = window.setInterval(() => {
        loadStudentAttendance().catch(() => setError('Could not refresh your attendance record.'));
      }, 30000);
      return () => window.clearInterval(interval);
    } else {
      Promise.all([
        api(token).get('/courses'),
        api(token).get('/attendance/courses')
      ])
        .then(([courseResponse, attendanceResponse]) => {
          setCourses(courseResponse.data.data);
          setAttendanceSessions(attendanceResponse.data.data);
          if (courseResponse.data.data.length) setCourseId(courseResponse.data.data[0].id);
        })
        .catch((err) =>
          setError(err.response?.data?.message || 'Could not load faculty attendance records.')
        );
    }
  }, [loadStudentAttendance, token, user?.role]);

  // Session timer countdown
  useEffect(() => {
    if (!session) return;
    setTimeLeft(900);
    const timer = setInterval(() => {
      setTimeLeft((prev) => {
        if (prev <= 1) {
          clearInterval(timer);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => clearInterval(timer);
  }, [session]);

  const markAttendance = async (event) => {
    event.preventDefault();
    setError('');
    setMessage('');
    try {
      const { data } = await api(token).post('/attendance/verify', {
        code: code.trim().toUpperCase()
      });
      setMessage(data.message || 'Attendance verified successfully.');
      setCode('');
      await loadStudentAttendance();
    } catch (err) {
      setError(err.response?.data?.message || 'Could not verify this attendance code.');
    }
  };

  const createSession = async (event) => {
    event.preventDefault();
    setError('');
    setMessage('');
    try {
      const { data } = await api(token).post('/attendance/sessions', { courseId, room });
      setSession(data.data);
      setMessage('Attendance session activated. Share code or QR with the class.');
    } catch (err) {
      setError(err.response?.data?.message || 'Could not start attendance session.');
    }
  };

  const copyCode = () => {
    if (!session?.code) return;
    navigator.clipboard.writeText(session.code);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const minutes = Math.floor(timeLeft / 60);
  const seconds = timeLeft % 60;
  const timeFormatted = `${minutes}:${seconds < 10 ? '0' : ''}${seconds}`;
  const attendancePresent = Number(attendance?.summary?.present) || 0;
  const attendanceTotal = Number(attendance?.summary?.total) || 0;
  const attendancePercentage = attendanceTotal
    ? Number(((attendancePresent / attendanceTotal) * 100).toFixed(1))
    : 0;
  const attendanceChartData = [
    { name: 'Present', value: attendancePresent },
    { name: 'Absent', value: Math.max(0, attendanceTotal - attendancePresent) }
  ];

  return (
    <ModuleFrame
      eyebrow="Verified Records"
      title="Attendance & Check-in"
      description="Review personal class attendance percentage or initialize an expiring QR session."
    >
      {error && <div className="error-banner module-alert">{error}</div>}
      {message && <div className="success-banner module-alert">{message}</div>}

      {user?.role === 'student' ? (
        <>
          <div className="attendance-hero glass-panel">
            <div className="attendance-pie-chart">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={attendanceChartData}
                    dataKey="value"
                    nameKey="name"
                    innerRadius="68%"
                    outerRadius="92%"
                    paddingAngle={2}
                    stroke="none"
                    startAngle={90}
                    endAngle={-270}
                  >
                    <Cell fill="#267B78" />
                    <Cell fill="#E4E9E8" />
                  </Pie>
                  <Tooltip formatter={(value, name) => [`${value} classes`, name]} />
                </PieChart>
              </ResponsiveContainer>
              <div className="attendance-pie-center">
                <strong>{attendancePercentage}%</strong>
                <span>Attended</span>
              </div>
            </div>
            <div className="attendance-hero-copy">
              <span className="eyebrow alt">Official Record</span>
              <h2>Overall Attendance Status</h2>
              <p>
                <strong>{attendancePresent}</strong> attended out of{' '}
                <strong>{attendanceTotal}</strong> registered lectures.
              </p>
              <div className="attendance-status-tags">
                <span className={`pill ${attendancePercentage >= 75 ? 'success' : 'warning'}`}>
                  <CheckCircle2 size={13} /> {attendancePercentage >= 75 ? 'Good Academic Standing' : 'Below attendance threshold'}
                </span>
                <span className="pill muted">Threshold: 75%</span>
              </div>
              <div className="attendance-pie-legend">
                <span><i className="present" /> Present <strong>{attendancePresent}</strong></span>
                <span><i className="absent" /> Absent <strong>{Math.max(0, attendanceTotal - attendancePresent)}</strong></span>
              </div>
            </div>
          </div>

          <div className="attendance-layout">
            <form className="form-card glass-panel" onSubmit={markAttendance}>
              <h2>Verify Class Check-in</h2>
              <p>
                Enter the expiring 8-character session code presented on the classroom display.
              </p>
              <label htmlFor="attendance-code">Verification Code</label>
              <div className="input-group">
                <QrCode size={18} />
                <input
                  id="attendance-code"
                  value={code}
                  onChange={(e) => setCode(e.target.value)}
                  placeholder="e.g. CPS-9481"
                  required
                  maxLength={12}
                  style={{ textTransform: 'uppercase' }}
                />
              </div>
              <button className="primary-btn wide" type="submit" disabled={!code.trim()}>
                Verify & Submit Attendance
              </button>
            </form>

            <section className="panel-card glass-panel">
              <div className="section-header">
                <h2>Recent Class Sessions</h2>
                <span className="pill tiny muted">Last 10 records</span>
              </div>
              <div className="attendance-record-list">
                {(attendance?.sessions || []).map((record) => (
                  <div className="attendance-record" key={record.sessionId}>
                    <div className="attendance-record-info">
                      <strong>{record.course?.name || 'Class'}</strong>
                      <span>
                        <Clock size={12} /> {new Date(record.date).toLocaleString()} · Room {record.room}
                      </span>
                    </div>
                    <span
                      className={`status-pill ${
                        record.status === 'present' ? 'present' : 'absent'
                      }`}
                    >
                      {record.status === 'present' ? '✓ Present' : '✕ Absent'}
                    </span>
                  </div>
                ))}
                {!attendance?.sessions?.length && (
                  <div className="empty-inline">Your verified class sessions will appear here.</div>
                )}
              </div>
            </section>
          </div>
        </>
      ) : (
        <>
          <div className="attendance-layout">
          <form className="form-card glass-panel" onSubmit={createSession}>
            <h2>Launch Attendance Session</h2>
            <p>
              Codes automatically expire after 15 minutes and strictly validate against enrolled student rosters.
            </p>
            <label htmlFor="attendance-course">Select Course</label>
            <select
              id="attendance-course"
              value={courseId}
              onChange={(e) => setCourseId(e.target.value)}
              required
            >
              {courses.map((course) => (
                <option value={course.id} key={course.id}>
                  {course.code} — {course.name}
                </option>
              ))}
            </select>
            <label htmlFor="attendance-room">Classroom / Lab</label>
            <input
              id="attendance-room"
              value={room}
              onChange={(e) => setRoom(e.target.value)}
              placeholder="e.g. CS-Lab 204"
              required
            />
            <button className="primary-btn wide" type="submit" disabled={!courses.length}>
              Generate Expiring QR Code
            </button>
          </form>

          {session ? (
            <section className="content-card glass-panel session-code">
              <div className="session-timer-header">
                <span className="live-label">
                  <span className="live-dot" /> Session Active
                </span>
                <span className="session-countdown">
                  <Clock size={14} /> Expires in <strong>{timeFormatted}</strong>
                </span>
              </div>

              <div className="session-code-display">
                <h2>{session.code}</h2>
                <button
                  type="button"
                  className="icon-button"
                  onClick={copyCode}
                  aria-label="Copy attendance code"
                  title="Copy code"
                >
                  {copied ? <Check size={18} /> : <Copy size={18} />}
                </button>
              </div>

              {session.qrCode && (
                <div className="qr-image-wrapper">
                  <img src={session.qrCode} alt="Attendance QR code" className="qr-image" />
                </div>
              )}
              <p className="session-instruction">
                Project this QR or 8-digit token to the classroom. Students must verify from their accounts.
              </p>
            </section>
          ) : (
            <section className="content-card glass-panel answer-card">
              <Shield size={36} className="text-primary" />
              <h2>Cryptographic Class Check-in</h2>
              <p>
                Each attendance session is bound to course enrollment, timestamped, and protected against unauthorized token sharing.
              </p>
            </section>
          )}
          </div>
          {!!attendanceSessions.length && (
          <section className="panel-card glass-panel faculty-attendance-history">
            <div className="section-header">
              <h2>Course Attendance History</h2>
              <span className="pill muted">{attendanceSessions.length} sessions</span>
            </div>
            <div className="faculty-session-list">
              {attendanceSessions.map((record) => (
                <article className="faculty-session-row" key={record.sessionId}>
                  <div>
                    <strong>{record.course?.name || 'Course'}</strong>
                    <span>{record.course?.code} · Room {record.room} · {new Date(record.date).toLocaleString()}</span>
                  </div>
                  <div className="faculty-session-count">
                    <strong>{record.presentCount}/{record.enrolledCount}</strong>
                    <span>present</span>
                  </div>
                  <div className="faculty-session-roster" aria-label="Student attendance roster">
                    {record.students.slice(0, 6).map((student) => (
                      <span
                        key={student.id}
                        className={`status-pill ${student.status === 'present' ? 'present' : 'absent'}`}
                        title={`${student.name}: ${student.status}`}
                      >
                        {student.name}
                      </span>
                    ))}
                  </div>
                </article>
              ))}
            </div>
          </section>
          )}
        </>
      )}
    </ModuleFrame>
  );
}

// -------------------------------------------------------------
// 10. ADMIN PAGE & STUDENT SUCCESS RADAR (Section 12)
// -------------------------------------------------------------
export function AdminPage() {
  const { token } = useAuth();
  const [students, setStudents] = useState([]);
  const [users, setUsers] = useState([]);
  const [courses, setCourses] = useState([]);
  const [departments, setDepartments] = useState([]);
  const [noticeForm, setNoticeForm] = useState({ title: '', content: '', audience: 'all' });
  const [courseForm, setCourseForm] = useState({
    name: '',
    code: '',
    departmentId: '',
    credits: 3,
    facultyId: ''
  });
  const [classForm, setClassForm] = useState({
    day: 'Monday',
    slot: '09:00-10:00',
    courseId: '',
    facultyId: '',
    room: ''
  });
  const [noticeMessage, setNoticeMessage] = useState('');
  const [error, setError] = useState('');
  const [refresh, setRefresh] = useState(0);
  const [selectedRiskStudent, setSelectedRiskStudent] = useState(null);
  const [pendingFaculty, setPendingFaculty] = useState([]);
  const [campusLocations, setCampusLocations] = useState([]);
  const [locationCategories, setLocationCategories] = useState([
    'Academic', 'Research', 'Library', 'Events', 'Amenities', 'Athletics', 'Administration', 'Hostel', 'Medical'
  ]);
  const [editingLocationId, setEditingLocationId] = useState('');
  const [locationForm, setLocationForm] = useState({
    name: '',
    subtitle: '',
    category: 'Academic',
    description: '',
    lat: '26.7755',
    lng: '75.8770',
    floors: 2,
    openRooms: 4,
    totalRooms: 8,
    accessHours: '08:30 - 20:00',
    status: 'Open',
    facilities: '',
    routeLabel: '',
    routeToId: '',
    routeDistance: '',
    routeDuration: '',
    routeWaypoints: ''
  });
  const [serviceTickets, setServiceTickets] = useState([]);

  useEffect(() => {
    Promise.all([
      api(token).get('/admin/students'),
      api(token).get('/admin/users'),
      api(token).get('/courses'),
      api(token).get('/departments'),
      api(token).get('/admin/faculty/pending'),
      api(token).get('/campus-locations/all'),
      api(token).get('/complaints')
    ])
      .then(([
        studentResponse,
        userResponse,
        courseResponse,
        departmentResponse,
        pendingFacultyResponse,
        locationResponse,
        complaintsResponse
      ]) => {
        setStudents(studentResponse.data.data);
        setUsers(userResponse.data.data);
        setCourses(courseResponse.data.data);
        setDepartments(departmentResponse.data.data);
        setPendingFaculty(pendingFacultyResponse.data.data);
        setCampusLocations(locationResponse.data.data || []);
        if (locationResponse.data.categories?.length) {
          setLocationCategories(locationResponse.data.categories);
        }
        setServiceTickets(complaintsResponse.data.data || []);
        setCourseForm((previous) => ({
          ...previous,
          departmentId: previous.departmentId || departmentResponse.data.data[0]?.id || ''
        }));
        setClassForm((previous) => ({
          ...previous,
          courseId: previous.courseId || courseResponse.data.data[0]?.id || '',
          facultyId:
            previous.facultyId ||
            userResponse.data.data.find((person) => person.role === 'faculty')?.id ||
            ''
        }));
        setError('');
      })
      .catch((err) =>
        setError(err.response?.data?.message || 'Could not load administration data.')
      );
  }, [refresh, token]);

  const faculty = users.filter((person) => person.role === 'faculty');

  const departmentInsights = useMemo(() => departments.map((department) => {
    const departmentCourses = courses.filter((course) => course.departmentId === department.id);
    const courseIds = new Set(departmentCourses.map((course) => course.id));
    const enrollments = students.reduce(
      (total, student) => total + (student.enrolledCourseIds || []).filter((id) => courseIds.has(id)).length,
      0
    );
    const facultyCount = new Set(
      departmentCourses.map((course) => course.facultyId).filter(Boolean)
    ).size;

    return {
      name: department.name,
      courses: departmentCourses.length,
      enrollments,
      faculty: facultyCount
    };
  }), [courses, departments, students]);

  // Student Success Radar — identifies students with attendance < 75% in a calm, non-alarming way
  const flaggedStudents = useMemo(() => {
    return students.filter((s) => (s.attendance?.percentage || 100) < 75);
  }, [students]);

  const submitNotice = async (event) => {
    event.preventDefault();
    setError('');
    setNoticeMessage('');
    try {
      await api(token).post('/announcements', noticeForm);
      setNoticeMessage('Notice published successfully.');
      setNoticeForm({ title: '', content: '', audience: 'all' });
      setRefresh((v) => v + 1);
    } catch (err) {
      setError(err.response?.data?.message || 'Could not publish the notice.');
    }
  };

  const submitCourse = async (event) => {
    event.preventDefault();
    setError('');
    try {
      await api(token).post('/courses', courseForm);
      setCourseForm((prev) => ({ ...prev, name: '', code: '' }));
      setRefresh((v) => v + 1);
      setNoticeMessage('Course created successfully.');
    } catch (err) {
      setError(err.response?.data?.message || 'Could not create the course.');
    }
  };

  const submitClass = async (event) => {
    event.preventDefault();
    setError('');
    try {
      await api(token).post('/timetable', classForm);
      setNoticeMessage('Class added to timetable.');
    } catch (err) {
      setError(err.response?.data?.message || 'Could not save this class.');
    }
  };

  const updateEnrollment = async (student, courseIdToToggle, checked) => {
    const currentIds = student.enrolledCourseIds || [];
    const enrolledCourseIds = checked
      ? [...new Set([...currentIds, courseIdToToggle])]
      : currentIds.filter((id) => id !== courseIdToToggle);
    try {
      const { data } = await api(token).patch(`/admin/users/${student.id}`, { enrolledCourseIds });
      setStudents((current) =>
        current.map((record) => (record.id === student.id ? { ...record, ...data.user } : record))
      );
    } catch (err) {
      setError(err.response?.data?.message || 'Could not update course enrollment.');
    }
  };

  const updateFacultyStatus = async (facultyId, status) => {
    try {
      const { data } = await api(token).patch(`/admin/faculty/${facultyId}/status`, { status });
      setPendingFaculty((current) => current.filter((faculty) => faculty.id !== facultyId));
      setUsers((current) =>
        current.map((faculty) => faculty.id === facultyId ? data.user : faculty)
      );
      setNoticeMessage(`Faculty account ${status} successfully.`);
    } catch (err) {
      setError(err.response?.data?.message || 'Could not update faculty approval status.');
    }
  };

  const resetLocationForm = () => {
    setEditingLocationId('');
    setLocationForm({
      name: '',
      subtitle: '',
      category: locationCategories[0] || 'Academic',
      description: '',
      lat: '26.7755',
      lng: '75.8770',
      floors: 2,
      openRooms: 4,
      totalRooms: 8,
      accessHours: '08:30 - 20:00',
      status: 'Open',
      facilities: '',
      routeLabel: '',
      routeToId: '',
      routeDistance: '',
      routeDuration: '',
      routeWaypoints: ''
    });
  };

  const editCampusLocation = (loc) => {
    const firstRoute = Array.isArray(loc.routes) && loc.routes[0] ? loc.routes[0] : null;
    setEditingLocationId(loc.id);
    setLocationForm({
      name: loc.name || '',
      subtitle: loc.subtitle || '',
      category: loc.category || 'Academic',
      description: loc.description || '',
      lat: String(loc.lat ?? ''),
      lng: String(loc.lng ?? ''),
      floors: loc.floors ?? 1,
      openRooms: loc.openRooms ?? 0,
      totalRooms: loc.totalRooms ?? 0,
      accessHours: loc.accessHours || '08:30 - 20:00',
      status: loc.status || 'Open',
      facilities: (loc.facilities || []).join(', '),
      routeLabel: firstRoute?.label || '',
      routeToId: firstRoute?.toLocationId || '',
      routeDistance: firstRoute?.distanceMeters ? String(firstRoute.distanceMeters) : '',
      routeDuration: firstRoute?.durationMinutes ? String(firstRoute.durationMinutes) : '',
      routeWaypoints: firstRoute?.coordinates
        ? firstRoute.coordinates.map(([lat, lng]) => `${lat}, ${lng}`).join('\n')
        : ''
    });
  };

  const saveCampusLocation = async (event) => {
    event.preventDefault();
    setError('');
    setNoticeMessage('');

    const parsedWaypoints = locationForm.routeWaypoints
      .split('\n')
      .map((line) => line.trim())
      .filter(Boolean)
      .map((line) => line.split(',').map((val) => Number(val.trim())))
      .filter((pair) => pair.length === 2 && Number.isFinite(pair[0]) && Number.isFinite(pair[1]));

    const routes = parsedWaypoints.length >= 2
      ? [{
          id: `route-${Date.now()}`,
          toLocationId: locationForm.routeToId || '',
          label: locationForm.routeLabel.trim() || `Walkway from ${locationForm.name.trim()}`,
          distanceMeters: locationForm.routeDistance ? Number(locationForm.routeDistance) : null,
          durationMinutes: locationForm.routeDuration ? Number(locationForm.routeDuration) : null,
          coordinates: parsedWaypoints
        }]
      : [];

    const payload = {
      name: locationForm.name,
      subtitle: locationForm.subtitle,
      category: locationForm.category,
      description: locationForm.description,
      lat: Number(locationForm.lat),
      lng: Number(locationForm.lng),
      floors: Number(locationForm.floors),
      openRooms: Number(locationForm.openRooms),
      totalRooms: Number(locationForm.totalRooms),
      accessHours: locationForm.accessHours,
      status: locationForm.status,
      facilities: locationForm.facilities,
      routes
    };

    try {
      if (editingLocationId) {
        const { data } = await api(token).patch(`/campus-locations/${editingLocationId}`, payload);
        setCampusLocations((prev) => prev.map((item) => (item.id === editingLocationId ? data.location : item)));
        setNoticeMessage(`Updated campus location "${data.location.name}".`);
      } else {
        const { data } = await api(token).post('/campus-locations', payload);
        setCampusLocations((prev) => [...prev, data.location]);
        setNoticeMessage(`Added campus location "${data.location.name}".`);
      }
      resetLocationForm();
    } catch (err) {
      setError(err.response?.data?.message || 'Could not save campus location.');
    }
  };

  const deleteCampusLocation = async (locId, locName) => {
    setError('');
    setNoticeMessage('');
    try {
      await api(token).delete(`/campus-locations/${locId}`);
      setCampusLocations((prev) => prev.filter((item) => item.id !== locId));
      if (editingLocationId === locId) resetLocationForm();
      setNoticeMessage(`Removed campus location "${locName}".`);
    } catch (err) {
      setError(err.response?.data?.message || 'Could not remove campus location.');
    }
  };

  return (
    <ModuleFrame
      eyebrow="Administrator Workspace"
      title="Campus Administration & Analytics"
      description="Manage students, publish notices, design courses, schedule classes, and inspect student success radar."
    >
      {error && <div className="error-banner module-alert">{error}</div>}
      {noticeMessage && <div className="success-banner module-alert">{noticeMessage}</div>}

      {/* Admin stats */}
      <section className="admin-stat-grid">
        <div className="summary-card glass-panel">
          <span>Active Students</span>
          <strong><AnimatedNumber value={students.length} /></strong>
        </div>
        <div className="summary-card glass-panel">
          <span>Faculty Staff</span>
          <strong><AnimatedNumber value={faculty.length} /></strong>
        </div>
        <div className="summary-card glass-panel">
          <span>Registered Courses</span>
          <strong><AnimatedNumber value={courses.length} /></strong>
        </div>
        <div className="summary-card glass-panel">
          <span>Academic Depts</span>
          <strong><AnimatedNumber value={departments.length} /></strong>
        </div>
      </section>

      <section className="panel-card glass-panel faculty-approval-panel">
        <div className="admin-form-heading">
          <Shield size={19} />
          <h2>Faculty Verification Queue</h2>
        </div>
        {pendingFaculty.length ? (
          <div className="faculty-approval-list">
            {pendingFaculty.map((faculty) => (
              <article className="faculty-approval-row" key={faculty.id}>
                <div>
                  <strong>{faculty.name}</strong>
                  <span>{faculty.email} · {faculty.department}</span>
                </div>
                <div className="faculty-approval-actions">
                  <button type="button" className="secondary-btn tiny" onClick={() => updateFacultyStatus(faculty.id, 'rejected')}>
                    Reject
                  </button>
                  <button type="button" className="primary-btn small" onClick={() => updateFacultyStatus(faculty.id, 'approved')}>
                    Approve
                  </button>
                </div>
              </article>
            ))}
          </div>
        ) : (
          <div className="empty-inline">No faculty registrations are awaiting approval.</div>
        )}
      </section>

      <section className="admin-analytics-grid" aria-label="Campus analytics and data model">
        <div className="panel-card glass-panel">
          <div className="admin-form-heading">
            <Activity size={19} />
            <h2>Course Enrollments by Department</h2>
          </div>
          <p className="admin-panel-caption">Live enrollment totals from the current student roster.</p>
          <div className="admin-chart" role="img" aria-label="Bar chart showing course enrollments by department">
            <ResponsiveContainer width="100%" height={260}>
              <BarChart data={departmentInsights} margin={{ top: 8, right: 12, left: -16, bottom: 8 }}>
                <CartesianGrid stroke="#D4E8EB" strokeDasharray="3 3" />
                <XAxis
                  dataKey="name"
                  tick={{ fill: '#557386', fontSize: 11 }}
                  axisLine={{ stroke: '#B9D8DE' }}
                  tickLine={false}
                  interval={0}
                />
                <YAxis
                  allowDecimals={false}
                  tick={{ fill: '#557386', fontSize: 12 }}
                  axisLine={false}
                  tickLine={false}
                />
                <Tooltip
                  formatter={(value) => [value, 'Course enrollments']}
                  contentStyle={{
                    background: '#FFFFFF',
                    borderColor: '#D4E8EB',
                    borderRadius: '12px',
                    color: '#173F5B'
                  }}
                />
                <Bar dataKey="enrollments" fill="#26658C" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="panel-card glass-panel">
          <div className="admin-form-heading">
            <Users size={19} />
            <h2>Department Summary</h2>
          </div>
          <p className="admin-panel-caption">Counts are derived from live courses, enrollments, and assigned faculty.</p>
          <div className="admin-table-wrap">
            <table className="admin-data-table">
              <thead>
                <tr>
                  <th scope="col">Department</th>
                  <th scope="col">Courses</th>
                  <th scope="col">Enrollments</th>
                  <th scope="col">Faculty</th>
                </tr>
              </thead>
              <tbody>
                {departmentInsights.map((department) => (
                  <tr key={department.name}>
                    <th scope="row">{department.name}</th>
                    <td>{department.courses}</td>
                    <td>{department.enrollments}</td>
                    <td>{department.faculty}</td>
                  </tr>
                ))}
                {!departmentInsights.length && (
                  <tr>
                    <td colSpan="4" className="empty-inline">No department records are available.</td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>

        <div className="panel-card glass-panel admin-er-panel">
          <div className="admin-form-heading">
            <Database size={19} />
            <h2>Campus Data Model · ER Relationships</h2>
          </div>
          <p className="admin-panel-caption">Key entities and cardinalities used by the academic and attendance modules.</p>
          <div className="er-diagram" role="list" aria-label="Entity relationship diagram">
            {[
              ['Department', 'id · name · code', '1 : N', 'Course', 'id · code · departmentId · facultyId'],
              ['Faculty', 'id · name · email', '1 : N', 'Course', 'facultyId references Faculty'],
              ['Student', 'id · studentId · name', 'N : N', 'Course', 'via enrolledCourseIds on Student'],
              ['Course', 'id · code · name', '1 : N', 'Attendance Session', 'id · courseId · facultyId · room'],
              ['Attendance Session', 'id · courseId · expiresAt', '1 : N', 'Attendance Record', 'id · sessionId · studentId · status']
            ].map(([left, leftFields, cardinality, right, rightFields]) => (
              <div className="er-relationship-row" role="listitem" key={`${left}-${right}`}>
                <div className="er-entity">
                  <strong>{left}</strong>
                  <span>{leftFields}</span>
                </div>
                <span className="er-connector" aria-label={cardinality}>
                  <span>{cardinality}</span>
                </span>
                <div className="er-entity">
                  <strong>{right}</strong>
                  <span>{rightFields}</span>
                </div>
              </div>
            ))}
          </div>
          <p className="er-note">Enrollment is modeled as a many-to-many relationship and currently stored on each Student record.</p>
        </div>
      </section>

      {/* Student Success Radar Panel (Section 12) */}
      <section className="radar-section glass-panel">
        <div className="radar-header">
          <div>
            <span className="eyebrow alt"><Activity size={14} /> Success Radar</span>
            <h2>Academic Support & Early Warning Signals</h2>
            <p>
              Calm, non-punitive signals highlighting students who may need academic advising or health assistance.
            </p>
          </div>
          <span className="pill warning">
            {flaggedStudents.length} Students flagged for guidance
          </span>
        </div>

        <div className="radar-grid">
          {flaggedStudents.map((s) => (
            <div
              key={s.id}
              className="radar-card"
              onClick={() => setSelectedRiskStudent(s)}
            >
              <div className="radar-student-avatar">
                {s.name.split(' ').map((p) => p[0]).join('').slice(0, 2)}
              </div>
              <div className="radar-student-info">
                <strong>{s.name}</strong>
                <span>{s.studentId || 'ID pending'} · {s.department}</span>
                <span className="text-warning">
                  Attendance: {s.attendance?.percentage || 0}% (below 75% target)
                </span>
              </div>
              <button type="button" className="secondary-btn tiny">
                View Support Notes
              </button>
            </div>
          ))}
          {!flaggedStudents.length && (
            <div className="empty-inline">
              <CheckCircle2 size={18} color="var(--success)" /> All enrolled students are meeting attendance and assignment thresholds.
            </div>
          )}
        </div>
      </section>

      {/* Modal for Risk Student Details */}
      <Modal
        isOpen={!!selectedRiskStudent}
        onClose={() => setSelectedRiskStudent(null)}
        title={selectedRiskStudent ? `Advising Profile: ${selectedRiskStudent.name}` : ''}
      >
        {selectedRiskStudent && (
          <div className="radar-detail-modal">
            <div className="modal-stat-strip">
              <div>
                <span>Student ID</span>
                <strong>{selectedRiskStudent.studentId || 'N/A'}</strong>
              </div>
              <div>
                <span>Department</span>
                <strong>{selectedRiskStudent.department}</strong>
              </div>
              <div>
                <span>Attendance</span>
                <strong className="text-warning">{selectedRiskStudent.attendance?.percentage || 0}%</strong>
              </div>
            </div>
            <p className="modal-support-note">
              This signal is generated based on recent check-in frequency. The confidential advising office can initiate an empathetic check-in to confirm if the student requires medical leave support, academic tutoring, or timetable adjustments.
            </p>
            <div className="modal-actions-row">
              <button
                type="button"
                className="primary-btn small"
                onClick={() => {
                  api(token).post('/admin/advising-invitations', {
                    studentId: selectedRiskStudent.id,
                    note: `Academic advising support is available for ${selectedRiskStudent.name}.`
                  }).then(({ data }) => setNoticeMessage(data.message)).catch((requestError) =>
                    setError(requestError.response?.data?.message || 'Could not send advising invitation.')
                  );
                  setSelectedRiskStudent(null);
                }}
              >
                Send Advising Invitation
              </button>
              <button
                type="button"
                className="secondary-btn small"
                onClick={() => setSelectedRiskStudent(null)}
              >
                Close
              </button>
            </div>
          </div>
        )}
      </Modal>

      <section className="admin-grid">
        {/* Publish Notice Form */}
        <form className="form-card glass-panel stack-form" onSubmit={submitNotice}>
          <div className="admin-form-heading">
            <Megaphone size={19} />
            <h2>Publish Official Notice</h2>
          </div>
          <input
            aria-label="Notice title"
            placeholder="Notice Title"
            value={noticeForm.title}
            onChange={(e) => setNoticeForm({ ...noticeForm, title: e.target.value })}
            required
          />
          <textarea
            aria-label="Notice content"
            placeholder="Official announcement body…"
            rows="4"
            value={noticeForm.content}
            onChange={(e) => setNoticeForm({ ...noticeForm, content: e.target.value })}
            required
          />
          <select
            aria-label="Notice audience"
            value={noticeForm.audience}
            onChange={(e) => setNoticeForm({ ...noticeForm, audience: e.target.value })}
          >
            <option value="all">All Campus</option>
            <option value="students">Students Only</option>
            <option value="faculty">Faculty Only</option>
          </select>
          <button className="primary-btn wide" type="submit">
            Publish Announcement
          </button>
        </form>

        {/* Create Course Form */}
        <form className="form-card glass-panel stack-form" onSubmit={submitCourse}>
          <div className="admin-form-heading">
            <BookOpenCheck size={19} />
            <h2>Add Academic Course</h2>
          </div>
          <input
            aria-label="Course name"
            placeholder="Course Name (e.g. Machine Learning)"
            value={courseForm.name}
            onChange={(e) => setCourseForm({ ...courseForm, name: e.target.value })}
            required
          />
          <input
            aria-label="Course code"
            placeholder="Course Code (e.g. CS501)"
            value={courseForm.code}
            onChange={(e) => setCourseForm({ ...courseForm, code: e.target.value })}
            required
          />
          <select
            aria-label="Department"
            value={courseForm.departmentId}
            onChange={(e) => setCourseForm({ ...courseForm, departmentId: e.target.value })}
            required
          >
            {departments.map((dept) => (
              <option value={dept.id} key={dept.id}>
                {dept.name}
              </option>
            ))}
          </select>
          <select
            aria-label="Assigned faculty"
            value={courseForm.facultyId}
            onChange={(e) => setCourseForm({ ...courseForm, facultyId: e.target.value })}
          >
            <option value="">Assign Faculty Later</option>
            {faculty.map((person) => (
              <option value={person.id} key={person.id}>
                {person.name}
              </option>
            ))}
          </select>
          <input
            aria-label="Course credits"
            type="number"
            min="1"
            max="10"
            value={courseForm.credits}
            onChange={(e) => setCourseForm({ ...courseForm, credits: Number(e.target.value) })}
          />
          <button className="primary-btn wide" type="submit">
            Create Course
          </button>
        </form>

        {/* Schedule Class Form */}
        <form className="form-card glass-panel stack-form" onSubmit={submitClass}>
          <div className="admin-form-heading">
            <CalendarDays size={19} />
            <h2>Schedule Timetable Slot</h2>
          </div>
          <select
            aria-label="Class day"
            value={classForm.day}
            onChange={(e) => setClassForm({ ...classForm, day: e.target.value })}
          >
            {WEEK.slice(0, 6).map((day) => (
              <option key={day}>{day}</option>
            ))}
          </select>
          <input
            aria-label="Class time"
            value={classForm.slot}
            onChange={(e) => setClassForm({ ...classForm, slot: e.target.value })}
            placeholder="09:00-10:30"
            pattern="(0[0-9]|1[0-9]|2[0-3]):[0-5][0-9]-(0[0-9]|1[0-9]|2[0-3]):[0-5][0-9]"
            required
          />
          <select
            aria-label="Course"
            value={classForm.courseId}
            onChange={(e) => setClassForm({ ...classForm, courseId: e.target.value })}
            required
          >
            {courses.map((course) => (
              <option key={course.id} value={course.id}>
                {course.code} — {course.name}
              </option>
            ))}
          </select>
          <select
            aria-label="Faculty member"
            value={classForm.facultyId}
            onChange={(e) => setClassForm({ ...classForm, facultyId: e.target.value })}
            required
          >
            {faculty.map((person) => (
              <option key={person.id} value={person.id}>
                {person.name}
              </option>
            ))}
          </select>
          <input
            aria-label="Classroom"
            placeholder="Room (e.g. CS-204)"
            value={classForm.room}
            onChange={(e) => setClassForm({ ...classForm, room: e.target.value })}
            required
          />
          <button className="primary-btn wide" type="submit">
            Add to Timetable
          </button>
        </form>

        {/* Student Directory */}
        <section className="panel-card glass-panel student-roster">
          <div className="admin-form-heading">
            <Users size={19} />
            <h2>Student Directory & Enrollment Management</h2>
          </div>
          <div className="roster-list">
            {students.map((student) => (
              <article className="roster-row" key={student.id}>
                <div className="roster-avatar">
                  {student.name.split(' ').map((part) => part[0]).join('').slice(0, 2)}
                </div>
                <div className="roster-details">
                  <strong>{student.name}</strong>
                  <span>
                    {student.studentId || 'ID pending'} · {student.department}
                  </span>
                  <span>{(student.enrolledCourseIds || []).length} enrolled courses</span>
                  <div
                    className="enrollment-options"
                    aria-label={`Manage courses for ${student.name}`}
                  >
                    {courses.map((course) => (
                      <label key={course.id}>
                        <input
                          type="checkbox"
                          checked={(student.enrolledCourseIds || []).includes(course.id)}
                          onChange={(e) => updateEnrollment(student, course.id, e.target.checked)}
                        />
                        {course.code}
                      </label>
                    ))}
                  </div>
                </div>
                <span className="roster-attendance">
                  <Activity size={14} /> {student.attendance.percentage}%
                </span>
              </article>
            ))}
            {!students.length && <div className="empty-inline">No student records available.</div>}
          </div>
        </section>
      </section>

      {/* Admin Service Requests Overview */}
      <section className="panel-card glass-panel admin-services-panel">
        <div className="admin-form-heading" style={{ justifyContent: 'space-between', flexWrap: 'wrap' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
            <FileCheck2 size={19} />
            <h2>Service Desk Requests Queue ({serviceTickets.length})</h2>
          </div>
          <Link to="/complaints" className="secondary-btn small">Open Full Service Desk</Link>
        </div>
        <div className="admin-location-list">
          {serviceTickets.slice(0, 6).map((ticket) => (
            <article className="admin-location-row" key={ticket.id}>
              <div className="admin-location-info">
                <strong>{ticket.reference} · {ticket.title}</strong>
                <span>{ticket.requesterName || 'User'} ({ticket.requesterRole}) · {ticket.category} · {ticket.location}</span>
              </div>
              <span className="status-pill">{ticket.status}</span>
            </article>
          ))}
          {!serviceTickets.length && <div className="empty-inline">No service requests logged yet.</div>}
        </div>
      </section>

      {/* Campus Map Locations Manager */}
      <section id="campus-locations-manager" className="admin-grid">
        <form className="form-card glass-panel stack-form" onSubmit={saveCampusLocation}>
          <div className="admin-form-heading">
            <MapPin size={19} />
            <h2>{editingLocationId ? 'Edit Campus Location' : 'Add Campus Map Location'}</h2>
          </div>
          <input
            aria-label="Location name"
            placeholder="Building / Facility Name (e.g. Innovation Hub)"
            value={locationForm.name}
            onChange={(e) => setLocationForm((prev) => ({ ...prev, name: e.target.value }))}
            required
          />
          <input
            aria-label="Location subtitle"
            placeholder="Subtitle (e.g. Mechanical & Design Wing)"
            value={locationForm.subtitle}
            onChange={(e) => setLocationForm((prev) => ({ ...prev, subtitle: e.target.value }))}
          />
          <div className="service-form-row">
            <select
              aria-label="Location category"
              value={locationForm.category}
              onChange={(e) => setLocationForm((prev) => ({ ...prev, category: e.target.value }))}
            >
              {locationCategories.map((cat) => (
                <option key={cat} value={cat}>{cat}</option>
              ))}
            </select>
            <input
              aria-label="Status"
              placeholder="Status (e.g. Open)"
              value={locationForm.status}
              onChange={(e) => setLocationForm((prev) => ({ ...prev, status: e.target.value }))}
            />
          </div>
          <div className="service-form-row">
            <input
              aria-label="Latitude"
              type="number"
              step="any"
              placeholder="Latitude (e.g. 26.7758)"
              value={locationForm.lat}
              onChange={(e) => setLocationForm((prev) => ({ ...prev, lat: e.target.value }))}
              required
            />
            <input
              aria-label="Longitude"
              type="number"
              step="any"
              placeholder="Longitude (e.g. 75.8766)"
              value={locationForm.lng}
              onChange={(e) => setLocationForm((prev) => ({ ...prev, lng: e.target.value }))}
              required
            />
          </div>
          <div className="service-form-row">
            <input
              aria-label="Floors"
              type="number"
              min="1"
              max="50"
              placeholder="Floors"
              value={locationForm.floors}
              onChange={(e) => setLocationForm((prev) => ({ ...prev, floors: e.target.value }))}
            />
            <input
              aria-label="Open rooms"
              type="number"
              min="0"
              placeholder="Open Rooms"
              value={locationForm.openRooms}
              onChange={(e) => setLocationForm((prev) => ({ ...prev, openRooms: e.target.value }))}
            />
            <input
              aria-label="Total rooms"
              type="number"
              min="0"
              placeholder="Total Rooms"
              value={locationForm.totalRooms}
              onChange={(e) => setLocationForm((prev) => ({ ...prev, totalRooms: e.target.value }))}
            />
          </div>
          <input
            aria-label="Access hours"
            placeholder="Access Hours (e.g. 08:30 - 20:00)"
            value={locationForm.accessHours}
            onChange={(e) => setLocationForm((prev) => ({ ...prev, accessHours: e.target.value }))}
          />
          <input
            aria-label="Facilities comma separated"
            placeholder="Facilities (comma-separated, e.g. Lecture Hall, Wi-Fi 6, Lab)"
            value={locationForm.facilities}
            onChange={(e) => setLocationForm((prev) => ({ ...prev, facilities: e.target.value }))}
          />
          <textarea
            aria-label="Location description"
            rows="2"
            placeholder="Brief building description…"
            value={locationForm.description}
            onChange={(e) => setLocationForm((prev) => ({ ...prev, description: e.target.value }))}
          />
          <div className="service-workflow-box">
            <h4><Route size={14} /> Optional Verified Walking Route</h4>
            <input
              aria-label="Route label"
              placeholder="Route Label (e.g. Walkway to Central Library)"
              value={locationForm.routeLabel}
              onChange={(e) => setLocationForm((prev) => ({ ...prev, routeLabel: e.target.value }))}
            />
            <div className="service-form-row">
              <input
                aria-label="Distance in meters"
                type="number"
                min="1"
                placeholder="Distance (m)"
                value={locationForm.routeDistance}
                onChange={(e) => setLocationForm((prev) => ({ ...prev, routeDistance: e.target.value }))}
              />
              <input
                aria-label="Duration in minutes"
                type="number"
                min="1"
                placeholder="Walk time (min)"
                value={locationForm.routeDuration}
                onChange={(e) => setLocationForm((prev) => ({ ...prev, routeDuration: e.target.value }))}
              />
            </div>
            <textarea
              aria-label="Route waypoint coordinates"
              rows="3"
              placeholder={'Optional waypoints (lat, lng per line, min 2 lines):\n26.7758, 75.8766\n26.7752, 75.8772'}
              value={locationForm.routeWaypoints}
              onChange={(e) => setLocationForm((prev) => ({ ...prev, routeWaypoints: e.target.value }))}
            />
          </div>
          <div className="service-form-row">
            <button className="primary-btn wide" type="submit">
              {editingLocationId ? 'Update Campus Location' : 'Add Campus Location'}
            </button>
            {editingLocationId && (
              <button className="secondary-btn" type="button" onClick={resetLocationForm}>
                Cancel
              </button>
            )}
          </div>
        </form>

        <section className="panel-card glass-panel">
          <div className="admin-form-heading" style={{ justifyContent: 'space-between', flexWrap: 'wrap' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
              <Layers size={19} />
              <h2>Managed Campus Locations ({campusLocations.length})</h2>
            </div>
            <Link to="/campus-map" className="secondary-btn small">Open Map</Link>
          </div>
          <div className="admin-location-list">
            {campusLocations.map((loc) => (
              <article className="admin-location-row" key={loc.id}>
                <div className="admin-location-info">
                  <strong>{loc.name}</strong>
                  <span>
                    {loc.category} · {Number(loc.lat).toFixed(4)}, {Number(loc.lng).toFixed(4)} · {(loc.routes || []).length} route(s)
                  </span>
                </div>
                <div className="faculty-approval-actions">
                  <button
                    type="button"
                    className="secondary-btn tiny"
                    onClick={() => editCampusLocation(loc)}
                  >
                    <Pencil size={13} /> Edit
                  </button>
                  <button
                    type="button"
                    className="secondary-btn tiny"
                    onClick={() => deleteCampusLocation(loc.id, loc.name)}
                  >
                    <Trash2 size={13} /> Delete
                  </button>
                </div>
              </article>
            ))}
            {!campusLocations.length && <div className="empty-inline">No campus locations configured yet.</div>}
          </div>
        </section>
      </section>

      <div className="admin-footnote">
        <Shield size={15} /> All administrative modifications are authenticated and validated in the database.
      </div>
    </ModuleFrame>
  );
}

// -------------------------------------------------------------
// 11. CONFIDENTIAL SUPPORT PORTAL (Section 15)
// -------------------------------------------------------------
export function SupportPage() {
  const { token, user } = useAuth();
  const isStudent = user?.role === 'student';
  const [selectedSlot, setSelectedSlot] = useState('');
  const [supportCategory, setSupportCategory] = useState('Academic Advising');
  const [message, setMessage] = useState('');
  const [submitted, setSubmitted] = useState(false);
  const [supportError, setSupportError] = useState('');
  const [appointments, setAppointments] = useState([]);

  useEffect(() => {
    if (!token || !isStudent) return;
    api(token)
      .get('/support/appointments/mine')
      .then(({ data }) => setAppointments(data.data || []))
      .catch(() => setAppointments([]));
  }, [token, isStudent, submitted]);

  const availableSlots = [
    'Tomorrow · 10:00 AM - 10:45 AM',
    'Tomorrow · 02:30 PM - 03:15 PM',
    'Friday · 11:15 AM - 12:00 PM',
    'Monday · 09:30 AM - 10:15 AM'
  ];

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSupportError('');
    const preferredDate = new Date();
    preferredDate.setDate(preferredDate.getDate() + 1);
    preferredDate.setHours(12, 0, 0, 0);
    try {
      await api(token).post('/support/appointments', {
        topic: supportCategory,
        preferredDate: preferredDate.toISOString(),
        preferredTime: selectedSlot,
        privacyConsent: true
      });
      setSubmitted(true);
    } catch (requestError) {
      setSupportError(requestError.response?.data?.message || 'Could not submit your support appointment.');
    }
  };

  return (
    <ModuleFrame
      eyebrow="Student Wellness & Guidance"
      title="Confidential Support & Advising"
      description="Private conversations with designated faculty advisors, academic coaches, and university counselors."
    >
      <div className="support-layout">
        <section className="form-card glass-panel">
          <div className="support-shield-header">
            <Lock size={20} className="text-primary" />
            <div>
              <h3>Private Consultation Booking</h3>
              <p>Direct communication with the college advising and mental wellness team.</p>
            </div>
          </div>

          {!isStudent ? (
            <div className="support-success-box">
              <Shield size={32} className="text-primary" />
              <h3>Student Advising Booking</h3>
              <p>
                Confidential consultation scheduling is reserved for enrolled students. Faculty and administrators can manage service workflows from the Service Desk.
              </p>
              <Link to="/complaints" className="primary-btn small">
                Open Service Desk
              </Link>
            </div>
          ) : submitted ? (
            <motion.div
              className="support-success-box"
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
            >
              <CheckCircle2 size={36} color="var(--success)" />
              <h3>Your Consultation Request is Submitted</h3>
              <p>
                Your request was saved securely. It remains pending until an advisor confirms the private appointment.
              </p>
              <button
                type="button"
                className="secondary-btn small"
                onClick={() => setSubmitted(false)}
              >
                Schedule Another Consultation
              </button>
            </motion.div>
          ) : (
            <form onSubmit={handleSubmit} className="stack-form">
              {supportError && <div className="error-banner" role="alert">{supportError}</div>}
              <label htmlFor="support-category">Advising Category</label>
              <select
                id="support-category"
                value={supportCategory}
                onChange={(e) => setSupportCategory(e.target.value)}
              >
                <option value="Academic Advising">Academic Advising & Course Load</option>
                <option value="Student Wellness">Mental Health & Personal Wellness</option>
                <option value="Career & Mentorship">Career Trajectory & Graduate Mentorship</option>
                <option value="Special Accommodations">Exam Accommodations & Accessibility</option>
              </select>

              <label>Select Preferred Time Window</label>
              <div className="slot-selection-grid">
                {availableSlots.map((slot) => (
                  <button
                    key={slot}
                    type="button"
                    className={`slot-pill ${selectedSlot === slot ? 'active' : ''}`}
                    onClick={() => setSelectedSlot(slot)}
                  >
                    <Clock size={13} /> {slot}
                  </button>
                ))}
              </div>

              <label htmlFor="support-message">Private Message / Topics (Optional)</label>
              <textarea
                id="support-message"
                rows="4"
                value={message}
                onChange={(e) => setMessage(e.target.value)}
                placeholder="Share any context you'd like your advisor to prepare beforehand…"
              />

              <div className="support-privacy-notice">
                <Shield size={14} />
                <span>
                  Consultations are treated under academic confidentiality standards. Your records remain private and are not shared on public forums.
                </span>
              </div>

              <button
                type="submit"
                className="primary-btn wide"
                disabled={!selectedSlot}
              >
                Confirm Private Appointment
              </button>
            </form>
          )}
        </section>

        <section className="support-faq-column">
          <div className="panel-card glass-panel">
            <h3>Support Services & Hours</h3>
            <ul className="support-list">
              <li>
                <HeartHandshake size={18} className="text-primary" />
                <div>
                  <strong>Academic Mentorship Office</strong>
                  <span>Block B, Room 102 · Mon–Fri 9 AM – 5 PM</span>
                </div>
              </li>
              <li>
                <Lock size={18} className="text-primary" />
                <div>
                  <strong>Health & Wellness Center</strong>
                  <span>Student Hub, Level 2 · Emergency line active 24/7</span>
                </div>
              </li>
              <li>
                <GraduationCap size={18} className="text-primary" />
                <div>
                  <strong>Career Coaching & Mentorship</strong>
                  <span>Central Library, Wing C · By appointment</span>
                </div>
              </li>
            </ul>
          </div>
          {isStudent && (
            <div className="panel-card glass-panel" style={{ marginTop: '18px' }}>
              <h3>Your Scheduled Requests ({appointments.length})</h3>
              <ul className="support-list">
                {appointments.map((appt) => (
                  <li key={appt.id}>
                    <Clock size={16} className="text-primary" />
                    <div>
                      <strong>{appt.topic} · {appt.status}</strong>
                      <span>{appt.preferredTime}</span>
                    </div>
                  </li>
                ))}
                {!appointments.length && (
                  <li className="empty-inline">No consultation requests scheduled yet.</li>
                )}
              </ul>
            </div>
          )}
        </section>
      </div>
    </ModuleFrame>
  );
}

// -------------------------------------------------------------
// 12. DINING & CAFETERIA (Section 16)
// -------------------------------------------------------------
export function DiningPage() {
  const [cart, setCart] = useState([]);
  const [orderStatus, setOrderStatus] = useState(null);

  const menuItems = [
    { id: 'd-1', name: 'Mediterranean Grain Bowl', category: 'Healthy Bowls', price: '$7.50', time: '8 mins' },
    { id: 'd-2', name: 'Artisanal Panini & Soup Combo', category: 'Meals', price: '$8.25', time: '12 mins' },
    { id: 'd-3', name: 'Cold Brew Oat Milk Latte', category: 'Beverages', price: '$4.20', time: '3 mins' },
    { id: 'd-4', name: 'Fresh Berry Yogurt Parfait', category: 'Breakfast', price: '$5.00', time: '2 mins' },
    { id: 'd-5', name: 'Spiced Falafel & Hummus Wrap', category: 'Meals', price: '$6.80', time: '10 mins' },
    { id: 'd-6', name: 'Matcha Green Tea Tonic', category: 'Beverages', price: '$4.50', time: '4 mins' }
  ];

  const addToCart = (item) => {
    setCart((prev) => {
      const existing = prev.find((i) => i.id === item.id);
      if (existing) {
        return prev.map((i) => (i.id === item.id ? { ...i, qty: i.qty + 1 } : i));
      }
      return [...prev, { ...item, qty: 1 }];
    });
  };

  const removeFromCart = (itemId) => {
    setCart((prev) => prev.filter((i) => i.id !== itemId));
  };

  const placeOrder = () => {
    setOrderStatus('Preparing');
    setTimeout(() => setOrderStatus('Ready for Pickup'), 4000);
  };

  return (
    <ModuleFrame
      eyebrow="Campus Amenities"
      title="Dining Hub & Cafeteria"
      description="Pre-order freshly prepared cafeteria meals, track pickup status, and skip lines."
    >
      <div className="dining-layout">
        <section className="dining-menu-column">
          <div className="section-header">
            <h2>Today's Artisan Menu</h2>
            <span className="live-label">
              <span className="live-dot" /> Kitchen Active
            </span>
          </div>
          <div className="dining-grid">
            {menuItems.map((item) => (
              <article className="dining-card glass-panel" key={item.id}>
                <div className="dining-card-header">
                  <span className="pill tiny muted">{item.category}</span>
                  <strong>{item.price}</strong>
                </div>
                <h3>{item.name}</h3>
                <span className="dining-time">
                  <Clock size={12} /> Prep time: {item.time}
                </span>
                <button
                  type="button"
                  className="primary-btn small"
                  onClick={() => addToCart(item)}
                >
                  <Plus size={14} /> Add to Order
                </button>
              </article>
            ))}
          </div>
        </section>

        <section className="dining-cart-column">
          <div className="panel-card glass-panel dining-cart-card">
            <h3>Your Cafeteria Tray ({cart.reduce((sum, i) => sum + i.qty, 0)})</h3>
            <div className="cart-list">
              {cart.map((item) => (
                <div className="cart-item" key={item.id}>
                  <div>
                    <strong>{item.name}</strong>
                    <span>
                      {item.qty} × {item.price}
                    </span>
                  </div>
                  <button
                    type="button"
                    className="icon-button"
                    onClick={() => removeFromCart(item.id)}
                    aria-label="Remove item"
                  >
                    <Trash2 size={16} />
                  </button>
                </div>
              ))}
              {!cart.length && <div className="empty-inline">Your tray is empty. Add items from the menu.</div>}
            </div>

            {cart.length > 0 && !orderStatus && (
              <button
                type="button"
                className="primary-btn wide"
                onClick={placeOrder}
              >
                Confirm Pickup Order
              </button>
            )}

            {orderStatus && (
              <div className="order-status-box">
                <span className="pill success">Order #{Math.floor(1000 + Math.random() * 9000)}</span>
                <h4>Status: {orderStatus}</h4>
                <p>
                  {orderStatus === 'Preparing'
                    ? 'The culinary staff is preparing your items.'
                    : 'Your tray is waiting at Counter B (Express Pickup).'}
                </p>
              </div>
            )}
          </div>
          {isStudent && (
            <div className="panel-card glass-panel" style={{ marginTop: '18px' }}>
              <h3>Your Scheduled Requests ({appointments.length})</h3>
              <ul className="support-list">
                {appointments.map((appt) => (
                  <li key={appt.id}>
                    <Clock size={16} className="text-primary" />
                    <div>
                      <strong>{appt.topic} · {appt.status}</strong>
                      <span>{appt.preferredTime}</span>
                    </div>
                  </li>
                ))}
                {!appointments.length && (
                  <li className="empty-inline">No consultation requests scheduled yet.</li>
                )}
              </ul>
            </div>
          )}
        </section>
      </div>
    </ModuleFrame>
  );
}

// -------------------------------------------------------------
// 13. CERTIFICATES & CREDENTIALS (Section 16)
// -------------------------------------------------------------
export function CertificatesPage() {
  const { token, user } = useAuth();
  const [selectedCert, setSelectedCert] = useState(null);
  const [certificates, setCertificates] = useState([]);
  const [error, setError] = useState('');

  useEffect(() => {
    api(token)
      .get('/certificates/mine')
      .then(({ data }) => setCertificates(data.data))
      .catch((requestError) =>
        setError(requestError.response?.data?.message || 'Could not load academic credentials.')
      );
  }, [token]);

  return (
    <ModuleFrame
      eyebrow="Academic Achievements"
      title="Verifiable Credentials & Certificates"
      description="Cryptographically signed degrees, dean's certificates, and verified course completion badges."
    >
      {error && <div className="error-banner module-alert">{error}</div>}
      {!error && !certificates.length && (
        <div className="empty-state glass-panel">No academic credentials are published for this account.</div>
      )}
      <div className="certificates-grid">
        {certificates.map((cert) => (
          <article className="certificate-card glass-panel" key={cert.id}>
            <div className="certificate-seal">
              <Award size={28} />
            </div>
            <div className="certificate-body">
              <span className="pill tiny muted">{cert.issuer}</span>
              <h2>{cert.title}</h2>
              <p>{cert.grade}</p>
              <div className="certificate-meta">
                <span>Issued: {cert.issuedAt ? new Date(cert.issuedAt).toLocaleDateString() : 'Pending issuance'}</span>
                <code>{cert.credentialId}</code>
              </div>
            </div>
            <button
              type="button"
              className="primary-btn small"
              onClick={() => setSelectedCert(cert)}
            >
              <FileCheck2 size={15} /> View Verified Document
            </button>
          </article>
        ))}
      </div>

      <Modal
        isOpen={!!selectedCert}
        onClose={() => setSelectedCert(null)}
        title="Official Academic Credential"
        maxWidth={640}
      >
        {selectedCert && (
          <div className="certificate-modal-view">
            <div className="cert-doc-frame">
              <div className="cert-header">
                <div className="brand-mark" aria-hidden="true">CP</div>
                <h3>JECRC University</h3>
                <span>School of Computer Applications · Academic Record</span>
              </div>
              <div className="cert-content">
                <p>This hereby certifies that</p>
                <h2>{user?.name || 'Verified Scholar'}</h2>
                <p>has fulfilled all rigorous criteria for</p>
                <h3>{selectedCert.title}</h3>
                <p>{selectedCert.grade}</p>
              </div>
              <div className="cert-footer">
                <div>
                  <strong>Credential ID:</strong>
                  <code>{selectedCert.credentialId}</code>
                </div>
                <div className="cert-verified-pill">
                  <CheckCircle2 size={15} color="var(--success)" /> Verified Demo Record
                </div>
              </div>
            </div>
            <button
              type="button"
              className="secondary-btn small wide"
              onClick={() => {
                const record = [
                  'CampusPulse AI - Verified Academic Credential',
                  `Recipient: ${user?.name || 'Student'}`,
                  `Title: ${selectedCert.title}`,
                  `Issuer: ${selectedCert.issuer}`,
                  `Credential ID: ${selectedCert.credentialId}`,
                  `Grade: ${selectedCert.grade}`,
                  `Issued: ${selectedCert.issuedAt ? new Date(selectedCert.issuedAt).toLocaleString() : 'Pending'}`
                ].join('\n');
                const blob = new Blob([record], { type: 'text/plain;charset=utf-8' });
                const url = URL.createObjectURL(blob);
                const anchor = document.createElement('a');
                anchor.href = url;
                anchor.download = `${selectedCert.credentialId}.txt`;
                anchor.click();
                URL.revokeObjectURL(url);
              }}
            >
              Download Credential Record
            </button>
          </div>
        )}
      </Modal>
    </ModuleFrame>
  );
}

// -------------------------------------------------------------
// 14. CAMPUS MAP PAGE (Section 13)
// -------------------------------------------------------------
export function CampusMapPage() {
  const { user } = useAuth();
  return (
    <ModuleFrame
      eyebrow="Campus Navigation"
      title="Interactive Campus Map & Facilities"
      description="Explore university buildings, classroom locations, lab access, and verified campus walking routes."
    >
      {user?.role === 'admin' && (
        <div className="map-admin-shortcut">
          <Link to="/admin#campus-locations-manager" className="secondary-btn small">
            <MapPin size={14} /> Manage Campus Locations in Admin
          </Link>
        </div>
      )}
      <InteractiveMap />
    </ModuleFrame>
  );
}

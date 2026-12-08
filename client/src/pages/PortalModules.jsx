import { useCallback, useEffect, useMemo, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Activity,
  AlertCircle,
  AlertTriangle,
  Award,
  Bookmark,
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
  Download,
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
  const { token } = useAuth();
  const [notices, setNotices] = useState([]);
  const [error, setError] = useState('');
  const [filterAudience, setFilterAudience] = useState('all');
  const [searchQuery, setSearchQuery] = useState('');

  useEffect(() => {
    const loadNotices = () =>
      (token ? api(token) : apiClient)
        .get('/announcements')
        .then(({ data }) => {
          setNotices(data.data);
          setError('');
        })
        .catch(() => setError('Could not load college notices. Please refresh and try again.'));
    loadNotices();
    const interval = window.setInterval(loadNotices, 30000);
    return () => window.clearInterval(interval);
  }, [token]);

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
                  {notice.expiresAt && (
                    <small style={{ display: 'block', marginTop: '6px', color: 'var(--text-muted)' }}>
                      Valid until {new Date(notice.expiresAt).toLocaleDateString()}
                    </small>
                  )}
                  {Array.isArray(notice.attachments) && notice.attachments.length > 0 && (
                    <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap', marginTop: '8px' }}>
                      {notice.attachments.map((att, idx) => (
                        att.url ? (
                          <a key={idx} href={att.url} target="_blank" rel="noreferrer" className="pill tiny">
                            {att.name}
                          </a>
                        ) : (
                          <span key={idx} className="pill tiny muted">{att.name}</span>
                        )
                      ))}
                    </div>
                  )}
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

          <section id="profile-courses" className="panel-card glass-panel profile-courses">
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
  const [bookmarks, setBookmarks] = useState([]);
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
    Promise.all([api(token).get('/library'), api(token).get('/library/bookmarks')])
      .then(([libraryResponse, bookmarkResponse]) => {
        setItems(libraryResponse.data.data);
        setBookmarks(bookmarkResponse.data.data);
      })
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
      description="Search the digital library and view lecture archive entries when real recordings are connected."
    >
      {error && <div className="error-banner module-alert">{error}</div>}
      {libraryMessage && <div className="success-banner module-alert">{libraryMessage}</div>}
      {error ? (
        <LoadingMessage error={error} />
      ) : (
        <>
          {/* The lecture archive is metadata-only until a real media catalog is configured. */}
          <div className="recommendation-panel glass-panel">
            <div className="recommendation-badge">
              <Video size={16} /> Lecture archive preview
            </div>
            <div className="recommendation-content">
              <div>
                <h3>Recorded lecture media is not connected</h3>
                <p>
                  The sample cards below demonstrate the archive layout only. They do not represent real recordings or personalized attendance recommendations.
                </p>
              </div>
              <button
                type="button"
                className="primary-btn small"
                onClick={() => setSelectedLecture(recordedLectures[0])}
              >
                <Video size={15} /> Open sample preview
              </button>
            </div>
          </div>

          {/* Recorded Lectures Strip */}
          <section id="recorded-lectures" className="recorded-lectures-section">
            <div className="section-header">
              <h2>Lecture Archive Preview</h2>
              <span className="pill tiny warning">Sample metadata · no media linked</span>
            </div>

            <div className="lecture-cards-grid">
              {recordedLectures.map((lec) => (
                <article className="lecture-card glass-panel" key={lec.id}>
                  <div className="lecture-card-cover" onClick={() => setSelectedLecture(lec)}>
                    <div className="lecture-play-circle">
                      <Video size={20} />
                    </div>
                    <span className="lecture-duration-tag">Sample</span>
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
                      Open sample details
                    </button>
                  </div>
                </article>
              ))}
            </div>
          </section>

          {/* Book Catalog */}
          <section className="library-books-section">
            <div className="section-header">
              <h2>Library catalogue</h2>
              <span className="pill muted">{bookmarks.length} saved</span>
            </div>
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
                  <div className="library-card-actions">
                    <button
                      type="button"
                      className="secondary-btn small"
                      onClick={async () => {
                        setLibraryMessage('');
                        setError('');
                        const saved = bookmarks.find((bookmark) => bookmark.itemId === item.id);
                        try {
                          if (saved) {
                            const { data } = await api(token).delete(`/library/bookmarks/${saved.id}`);
                            setBookmarks((current) => current.filter((bookmark) => bookmark.id !== saved.id));
                            setLibraryMessage(data.message);
                          } else {
                            const { data } = await api(token).post('/library/bookmarks', { itemId: item.id });
                            setBookmarks((current) => [...current, data.bookmark]);
                            setLibraryMessage(data.message);
                          }
                        } catch (requestError) {
                          setError(requestError.response?.data?.message || 'Could not update this bookmark.');
                        }
                      }}
                    >
                      <Bookmark size={14} /> {bookmarks.some((bookmark) => bookmark.itemId === item.id) ? 'Remove bookmark' : 'Bookmark'}
                    </button>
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
                  </div>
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
  const [facultyStudents, setFacultyStudents] = useState([]);
  const [rosterStatuses, setRosterStatuses] = useState({});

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
        api(token).get('/attendance/courses'),
        api(token).get('/faculty/students')
      ])
        .then(([courseResponse, attendanceResponse, studentsResponse]) => {
          setCourses(courseResponse.data.data);
          setAttendanceSessions(attendanceResponse.data.data);
          setFacultyStudents(studentsResponse.data.data);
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
      const roster = facultyStudents.filter((student) => (student.enrolledCourseIds || []).includes(courseId));
      setRosterStatuses(Object.fromEntries(roster.map((student) => [student.id, 'present'])));
      setMessage('Attendance session activated. Share code or QR with the class.');
    } catch (err) {
      setError(err.response?.data?.message || 'Could not start attendance session.');
    }
  };

  const saveAttendanceRoster = async () => {
    if (!session) return;
    setError('');
    setMessage('');
    const roster = facultyStudents.filter((student) => (student.enrolledCourseIds || []).includes(session.courseId));
    try {
      const { data } = await api(token).post(`/attendance/sessions/${session.id}/records`, {
        records: roster.map((student) => ({ studentId: student.id, status: rosterStatuses[student.id] || 'present' }))
      });
      setMessage(`Saved attendance for ${data.data.length} enrolled students.`);
      const { data: refreshed } = await api(token).get('/attendance/courses');
      setAttendanceSessions(refreshed.data);
    } catch (err) {
      setError(err.response?.data?.message || 'Could not save the course attendance roster.');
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
              <div className="attendance-bulk-roster">
                <div className="section-header">
                  <h3>Course roster</h3>
                  <span className="pill muted">{facultyStudents.filter((student) => (student.enrolledCourseIds || []).includes(session.courseId)).length} enrolled</span>
                </div>
                {facultyStudents.filter((student) => (student.enrolledCourseIds || []).includes(session.courseId)).map((student) => (
                  <label className="attendance-roster-row" key={student.id}>
                    <span>{student.name}<small>{student.studentId || student.email}</small></span>
                    <select aria-label={`${student.name} attendance status`} value={rosterStatuses[student.id] || 'present'} onChange={(event) => setRosterStatuses((current) => ({ ...current, [student.id]: event.target.value }))}>
                      <option value="present">Present</option>
                      <option value="absent">Absent</option>
                    </select>
                  </label>
                ))}
                <button className="primary-btn wide" type="button" disabled={!facultyStudents.some((student) => (student.enrolledCourseIds || []).includes(session.courseId))} onClick={saveAttendanceRoster}>
                  Save course attendance
                </button>
              </div>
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
  const [noticeForm, setNoticeForm] = useState({
    title: '',
    content: '',
    audience: 'all',
    expiresAt: '',
    attachmentName: '',
    attachmentUrl: ''
  });
  const [courseForm, setCourseForm] = useState({
    name: '',
    code: '',
    departmentId: '',
    credits: 3,
    facultyId: '',
    semesterId: ''
  });
  const [editingCourseId, setEditingCourseId] = useState('');
  const [classForm, setClassForm] = useState({
    day: 'Monday',
    slot: '09:00-10:00',
    courseId: '',
    facultyId: '',
    room: '',
    semesterId: ''
  });
  const [notices, setNotices] = useState([]);
  const [timetableEntries, setTimetableEntries] = useState([]);
  const [courseProposals, setCourseProposals] = useState([]);
  const [timetableRequests, setTimetableRequests] = useState([]);
  const [locationRequests, setLocationRequests] = useState([]);
  const [observations, setObservations] = useState([]);
  const [observationNote, setObservationNote] = useState('');
  const [studentSearch, setStudentSearch] = useState('');
  const [studentDeptFilter, setStudentDeptFilter] = useState('All');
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
  const [systemStatus, setSystemStatus] = useState(null);
  const [auditLogs, setAuditLogs] = useState([]);
  const [dashboardMetrics, setDashboardMetrics] = useState(null);
  const [dashboardLoading, setDashboardLoading] = useState(true);
  const [dashboardError, setDashboardError] = useState('');
  const [managedDepartments, setManagedDepartments] = useState([]);
  const [departmentQuery, setDepartmentQuery] = useState('');
  const [departmentForm, setDepartmentForm] = useState({ name: '', code: '', head: '' });
  const [editingDepartmentId, setEditingDepartmentId] = useState('');
  const [semesters, setSemesters] = useState([]);
  const [semesterForm, setSemesterForm] = useState({ name: '', code: '', academicYear: '', startDate: '', endDate: '' });
  const [editingSemesterId, setEditingSemesterId] = useState('');
  const [reportBusy, setReportBusy] = useState('');

  useEffect(() => {
    Promise.all([
      api(token).get('/admin/students'),
      api(token).get('/admin/users'),
      api(token).get('/courses'),
      api(token).get('/departments'),
      api(token).get('/admin/faculty/pending'),
      api(token).get('/campus-locations/all'),
      api(token).get('/complaints'),
      api(token).get('/announcements'),
      api(token).get('/timetable'),
      api(token).get('/courses/proposals'),
      api(token).get('/timetable/requests'),
      api(token).get('/campus-locations/requests'),
      api(token).get('/observations')
    ])
      .then(([
        studentResponse,
        userResponse,
        courseResponse,
        departmentResponse,
        pendingFacultyResponse,
        locationResponse,
        complaintsResponse,
        announcementsResponse,
        timetableResponse,
        courseProposalsResponse,
        timetableRequestsResponse,
        locationRequestsResponse,
        observationsResponse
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
        setNotices(announcementsResponse.data.data || []);
        setTimetableEntries(timetableResponse.data.data || []);
        setCourseProposals(courseProposalsResponse.data.data || []);
        setTimetableRequests(timetableRequestsResponse.data.data || []);
        setLocationRequests(locationRequestsResponse.data.data || []);
        setObservations(observationsResponse.data.data || []);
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

  useEffect(() => {
    setDashboardLoading(true);
    setDashboardError('');
    Promise.all([
      api(token).get('/admin/system'),
      api(token).get('/admin/audit-logs?limit=8'),
      api(token).get('/dashboard/admin')
    ]).then(([statusResponse, auditResponse, dashboardResponse]) => {
      setSystemStatus(statusResponse.data.data);
      setAuditLogs(auditResponse.data.data || []);
      setDashboardMetrics(dashboardResponse.data.data);
    }).catch(() => {
      setSystemStatus(null);
      setAuditLogs([]);
      setDashboardMetrics(null);
      setDashboardError('Could not load database-backed dashboard metrics.');
    }).finally(() => setDashboardLoading(false));
  }, [refresh, token]);

  useEffect(() => {
    api(token).get('/admin/departments', { params: { q: departmentQuery } })
      .then(({ data }) => setManagedDepartments(data.data || []))
      .catch((err) => setError(err.response?.data?.message || 'Could not load department management data.'));
  }, [departmentQuery, refresh, token]);

  useEffect(() => {
    api(token).get('/admin/semesters')
      .then(({ data }) => setSemesters(data.data || []))
      .catch((err) => setError(err.response?.data?.message || 'Could not load semesters.'));
  }, [refresh, token]);

  const faculty = users.filter((person) => person.role === 'faculty');

  const departmentInsights = useMemo(() => {
    if (dashboardMetrics?.departmentEnrollments) return dashboardMetrics.departmentEnrollments;
    return departments.map((department) => {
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
    });
  }, [courses, dashboardMetrics, departments, students]);

  // Student Success Radar — identifies students with attendance < 75% or low academic average (< 50%)
  const flaggedStudents = useMemo(() => {
    return students.filter((s) => {
      const lowAttendance = (s.attendance?.percentage ?? 100) < 75;
      const avg = s.academicSummary?.averagePercentage;
      const lowPerformance = avg !== null && avg !== undefined && avg < 50;
      return lowAttendance || lowPerformance;
    });
  }, [students]);

  const filteredStudents = useMemo(() => {
    const q = studentSearch.trim().toLowerCase();
    return students.filter((student) => {
      const matchesDept = studentDeptFilter === 'All' || student.department === studentDeptFilter;
      const matchesQuery =
        !q ||
        student.name?.toLowerCase().includes(q) ||
        student.studentId?.toLowerCase().includes(q) ||
        student.email?.toLowerCase().includes(q);
      return matchesDept && matchesQuery;
    });
  }, [students, studentSearch, studentDeptFilter]);

  const submitNotice = async (event) => {
    event.preventDefault();
    setError('');
    setNoticeMessage('');
    try {
      const payload = {
        title: noticeForm.title,
        content: noticeForm.content,
        audience: noticeForm.audience,
        expiresAt: noticeForm.expiresAt || null,
        attachments: noticeForm.attachmentName.trim()
          ? [{ name: noticeForm.attachmentName.trim(), url: noticeForm.attachmentUrl.trim() }]
          : []
      };
      await api(token).post('/announcements', payload);
      setNoticeMessage('Notice published successfully.');
      setNoticeForm({ title: '', content: '', audience: 'all', expiresAt: '', attachmentName: '', attachmentUrl: '' });
      setRefresh((v) => v + 1);
    } catch (err) {
      setError(err.response?.data?.message || 'Could not publish the notice.');
    }
  };

  const reviewNotice = async (noticeId, approvalStatus) => {
    setError('');
    try {
      await api(token).patch(`/announcements/${noticeId}`, { approvalStatus });
      setNoticeMessage(`Notice ${approvalStatus}.`);
      setRefresh((v) => v + 1);
    } catch (err) {
      setError(err.response?.data?.message || 'Could not update notice status.');
    }
  };

  const deleteNotice = async (noticeId) => {
    setError('');
    try {
      await api(token).delete(`/announcements/${noticeId}`);
      setNoticeMessage('Notice deleted.');
      setRefresh((v) => v + 1);
    } catch (err) {
      setError(err.response?.data?.message || 'Could not delete notice.');
    }
  };

  const submitCourse = async (event) => {
    event.preventDefault();
    setError('');
    try {
      if (editingCourseId) {
        await api(token).patch(`/courses/${editingCourseId}`, courseForm);
        setNoticeMessage('Course updated successfully.');
        setEditingCourseId('');
      } else {
        await api(token).post('/courses', courseForm);
        setNoticeMessage('Course created successfully.');
      }
      setCourseForm((prev) => ({ ...prev, name: '', code: '', credits: 3, semesterId: '' }));
      setRefresh((v) => v + 1);
    } catch (err) {
      setError(err.response?.data?.message || 'Could not save the course.');
    }
  };

  const deleteCourse = async (courseId) => {
    setError('');
    try {
      await api(token).delete(`/courses/${courseId}`);
      if (editingCourseId === courseId) setEditingCourseId('');
      setNoticeMessage('Course deleted.');
      setRefresh((v) => v + 1);
    } catch (err) {
      setError(err.response?.data?.message || 'Could not delete course.');
    }
  };

  const reviewCourseProposal = async (proposalId, status) => {
    setError('');
    try {
      await api(token).patch(`/courses/proposals/${proposalId}/review`, { status });
      setNoticeMessage(`Course proposal ${status}.`);
      setRefresh((v) => v + 1);
    } catch (err) {
      setError(err.response?.data?.message || 'Could not review course proposal.');
    }
  };

  const submitClass = async (event) => {
    event.preventDefault();
    setError('');
    try {
      await api(token).post('/timetable', classForm);
      setNoticeMessage('Class added to timetable.');
      setClassForm((prev) => ({ ...prev, room: '' }));
      setRefresh((v) => v + 1);
    } catch (err) {
      setError(err.response?.data?.message || 'Could not save this class.');
    }
  };

  const deleteTimetableSlot = async (slotId) => {
    setError('');
    try {
      await api(token).delete(`/timetable/${slotId}`);
      setNoticeMessage('Timetable slot removed.');
      setRefresh((v) => v + 1);
    } catch (err) {
      setError(err.response?.data?.message || 'Could not remove timetable slot.');
    }
  };

  const reviewTimetableRequest = async (requestId, status) => {
    setError('');
    try {
      await api(token).patch(`/timetable/requests/${requestId}/review`, { status });
      setNoticeMessage(`Timetable request ${status}.`);
      setRefresh((v) => v + 1);
    } catch (err) {
      setError(err.response?.data?.message || 'Could not review timetable request.');
    }
  };

  const reviewLocationRequest = async (requestId, status) => {
    setError('');
    try {
      await api(token).patch(`/campus-locations/requests/${requestId}/review`, { status });
      setNoticeMessage(`Location request ${status}.`);
      setRefresh((v) => v + 1);
    } catch (err) {
      setError(err.response?.data?.message || 'Could not review location request.');
    }
  };

  const saveStudentObservation = async () => {
    if (!selectedRiskStudent || !observationNote.trim()) return;
    setError('');
    try {
      await api(token).post('/observations', {
        studentId: selectedRiskStudent.id,
        category: (selectedRiskStudent.attendance?.percentage ?? 100) < 75 ? 'attendance' : 'performance',
        riskLevel: (selectedRiskStudent.attendance?.percentage ?? 100) < 60 ? 'high' : 'moderate',
        note: observationNote.trim()
      });
      setObservationNote('');
      setNoticeMessage('Support observation saved.');
      setRefresh((v) => v + 1);
    } catch (err) {
      setError(err.response?.data?.message || 'Could not save observation.');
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

  const updateStudentAccountStatus = async (student) => {
    const isActive = student.isActive === false;
    setError('');
    try {
      const { data } = await api(token).patch(`/admin/users/${student.id}/status`, { isActive });
      setStudents((current) => current.map((record) => record.id === student.id ? { ...record, ...data.user } : record));
      setUsers((current) => current.map((record) => record.id === student.id ? { ...record, ...data.user } : record));
      setNoticeMessage(`Student account ${isActive ? 'activated' : 'deactivated'}.`);
    } catch (err) {
      setError(err.response?.data?.message || 'Could not update student account status.');
    }
  };

  const saveDepartment = async (event) => {
    event.preventDefault();
    setError('');
    try {
      if (editingDepartmentId) {
        await api(token).patch(`/admin/departments/${editingDepartmentId}`, departmentForm);
        setNoticeMessage('Department updated.');
      } else {
        await api(token).post('/admin/departments', departmentForm);
        setNoticeMessage('Department created.');
      }
      setDepartmentForm({ name: '', code: '', head: '' });
      setEditingDepartmentId('');
      setRefresh((value) => value + 1);
    } catch (err) {
      setError(err.response?.data?.message || 'Could not save department.');
    }
  };

  const toggleDepartment = async (department) => {
    try {
      await api(token).patch(`/admin/departments/${department.id}`, { isActive: department.isActive === false });
      setNoticeMessage(`Department ${department.isActive === false ? 'activated' : 'deactivated'}.`);
      setRefresh((value) => value + 1);
    } catch (err) {
      setError(err.response?.data?.message || 'Could not update department status.');
    }
  };

  const saveSemester = async (event) => {
    event.preventDefault();
    setError('');
    try {
      if (editingSemesterId) {
        await api(token).patch(`/admin/semesters/${editingSemesterId}`, semesterForm);
        setNoticeMessage('Semester updated.');
      } else {
        await api(token).post('/admin/semesters', semesterForm);
        setNoticeMessage('Semester created.');
      }
      setSemesterForm({ name: '', code: '', academicYear: '', startDate: '', endDate: '' });
      setEditingSemesterId('');
      setRefresh((value) => value + 1);
    } catch (err) {
      setError(err.response?.data?.message || 'Could not save semester.');
    }
  };

  const toggleSemester = async (semester) => {
    try {
      await api(token).patch(`/admin/semesters/${semester.id}`, { isActive: semester.isActive === false });
      setNoticeMessage(`Semester ${semester.isActive === false ? 'activated' : 'deactivated'}.`);
      setRefresh((value) => value + 1);
    } catch (err) {
      setError(err.response?.data?.message || 'Could not update semester status.');
    }
  };

  const downloadReport = async (report, format) => {
    const key = `${report}.${format}`;
    setReportBusy(key);
    setError('');
    try {
      const { data } = await api(token).get(`/admin/reports/${key}`, { responseType: 'blob' });
      const objectUrl = URL.createObjectURL(data);
      const link = document.createElement('a');
      link.href = objectUrl;
      link.download = `campuspulse-${report}-${new Date().toISOString().slice(0, 10)}.${format}`;
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.setTimeout(() => URL.revokeObjectURL(objectUrl), 1000);
    } catch (err) {
      setError(err.response?.data?.message || `Could not download the ${report} ${format.toUpperCase()} report.`);
    } finally {
      setReportBusy('');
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

      <section id="admin-reports" className="panel-card glass-panel" aria-label="Admin report exports">
        <div className="admin-form-heading"><Download size={19} /><h2>Admin Reports</h2></div>
        <p className="admin-panel-caption">Download current reports generated from the application database.</p>
        <div className="faculty-approval-actions" style={{ flexWrap: 'wrap' }}>
          {[
            ['students', 'Student directory'], ['faculty', 'Faculty directory'], ['departments', 'Department summary'],
            ['enrollments', 'Course enrollments'], ['attendance', 'Attendance'], ['academics', 'Academic performance'],
            ['approvals', 'Pending approvals'], ['serviceDesk', 'Service Desk'], ['campusActivity', 'Campus activity']
          ].map(([report, label]) => (
            <div key={report} className="faculty-approval-actions" aria-label={`${label} downloads`}>
              <span>{label}</span>
              {['csv', 'pdf'].map((format) => (
                <button key={format} className="secondary-btn tiny" type="button" disabled={Boolean(reportBusy)}
                  onClick={() => downloadReport(report, format)}>
                  {reportBusy === `${report}.${format}` ? 'Preparing…' : format.toUpperCase()}
                </button>
              ))}
            </div>
          ))}
        </div>
      </section>

      {/* Admin stats */}
      {dashboardError && <div className="error-banner module-alert" role="alert">{dashboardError}</div>}
      <section id="admin-overview" className="admin-stat-grid" aria-label="Database-backed campus totals" aria-busy={dashboardLoading}>
        <div className="summary-card glass-panel">
          <span>Total Students</span>
          <strong>{dashboardLoading ? '…' : dashboardMetrics?.totals.students ?? '—'}</strong>
        </div>
        <div className="summary-card glass-panel">
          <span>Faculty Staff</span>
          <strong>{dashboardLoading ? '…' : dashboardMetrics?.totals.faculty ?? '—'}</strong>
        </div>
        <div className="summary-card glass-panel">
          <span>Registered Courses</span>
          <strong>{dashboardLoading ? '…' : dashboardMetrics?.totals.courses ?? '—'}</strong>
        </div>
        <div className="summary-card glass-panel">
          <span>Academic Depts</span>
          <strong>{dashboardLoading ? '…' : dashboardMetrics?.totals.departments ?? '—'}</strong>
        </div>
        <div className="summary-card glass-panel">
          <span>Total Enrollments</span>
          <strong>{dashboardLoading ? '…' : dashboardMetrics?.totals.enrollments ?? '—'}</strong>
        </div>
      </section>

      {dashboardMetrics && (
        <section id="admin-monitoring" className="admin-analytics-grid" aria-label="Academic, attendance and service statistics">
          <div className="panel-card glass-panel">
            <div className="admin-form-heading"><Activity size={19} /><h2>Attendance & Academic Performance</h2></div>
            <p className="admin-panel-caption">Source: {dashboardMetrics.source === 'mongodb' ? 'MongoDB aggregates' : 'in-memory demo data'} · Generated {new Date(dashboardMetrics.generatedAt).toLocaleString()}</p>
            <p>Attendance: {dashboardMetrics.attendance.present} present / {dashboardMetrics.attendance.total} records ({dashboardMetrics.attendance.rate}%).</p>
            <p>Published academic records: {dashboardMetrics.academicPerformance.records}; average {dashboardMetrics.academicPerformance.averagePercentage}%.</p>
          </div>
          <div className="panel-card glass-panel">
            <div className="admin-form-heading"><Shield size={19} /><h2>Pending Work & Campus Activity</h2></div>
            <p>Faculty approvals: {dashboardMetrics.pending.facultyApprovals} · Course proposals: {dashboardMetrics.pending.courseProposals} · Timetable requests: {dashboardMetrics.pending.timetableRequests}</p>
            <p>Service Desk: {dashboardMetrics.serviceDesk.total} tickets · Events: {dashboardMetrics.campusActivity.events} · Registrations: {dashboardMetrics.campusActivity.registrations}.</p>
            <p>New Service Desk requests in 30 days: {dashboardMetrics.campusActivity.newServiceRequests30Days}.</p>
          </div>
        </section>
      )}

      <section className="panel-card glass-panel" aria-label="System monitoring and audit activity">
        <div className="admin-form-heading">
          <Activity size={19} />
          <h2 id="admin-system">System Monitoring & Administrative Activity</h2>
        </div>
        {systemStatus ? (
          <>
            <p className="admin-panel-caption">
              API {systemStatus.api.status} · Database {systemStatus.database.mode} ({systemStatus.database.connected ? 'connected' : 'not connected'}) · Gemini {systemStatus.gemini.configured ? 'configured' : 'not configured'} · Errors since restart {systemStatus.errors.countSinceRestart}
            </p>
            <div className="admin-table-wrap" id="admin-audit">
              <table className="admin-data-table">
                <thead><tr><th scope="col">Time</th><th scope="col">Admin</th><th scope="col">Action</th><th scope="col">Area</th><th scope="col">Result</th></tr></thead>
                <tbody>
                  {auditLogs.map((entry) => (
                    <tr key={entry.id}>
                      <td>{new Date(entry.createdAt).toLocaleString()}</td>
                      <td>{entry.actorId}</td>
                      <td>{entry.action}</td>
                      <td>{entry.resource}</td>
                      <td>{entry.statusCode}</td>
                    </tr>
                  ))}
                  {!auditLogs.length && <tr><td colSpan="5" className="empty-inline">No administrative changes recorded yet.</td></tr>}
                </tbody>
              </table>
            </div>
          </>
        ) : <p className="admin-panel-caption">System monitoring is currently unavailable.</p>}
      </section>

      <section id="admin-faculty" className="panel-card glass-panel faculty-approval-panel">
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

      <section id="admin-enrollments" className="admin-analytics-grid" aria-label="Campus analytics and data model">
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

      <section className="admin-analytics-grid" aria-label="Department and semester management">
        <div id="admin-departments" className="panel-card glass-panel">
          <div className="admin-form-heading"><Database size={19} /><h2>Department Management</h2></div>
          <form className="stack-form" onSubmit={saveDepartment}>
            <input aria-label="Department name" placeholder="Department name" required maxLength={100} value={departmentForm.name}
              onChange={(event) => setDepartmentForm({ ...departmentForm, name: event.target.value })} />
            <input aria-label="Department code" placeholder="Department code" required maxLength={12} value={departmentForm.code}
              onChange={(event) => setDepartmentForm({ ...departmentForm, code: event.target.value })} />
            <input aria-label="Department head" placeholder="Department head (optional)" maxLength={100} value={departmentForm.head}
              onChange={(event) => setDepartmentForm({ ...departmentForm, head: event.target.value })} />
            <div className="faculty-approval-actions">
              <button className="primary-btn small" type="submit">{editingDepartmentId ? 'Save department' : 'Create department'}</button>
              {editingDepartmentId && <button className="secondary-btn tiny" type="button" onClick={() => { setEditingDepartmentId(''); setDepartmentForm({ name: '', code: '', head: '' }); }}>Cancel</button>}
            </div>
          </form>
          <input type="search" aria-label="Search departments" placeholder="Search departments by name or code" value={departmentQuery}
            onChange={(event) => setDepartmentQuery(event.target.value)} />
          <div className="admin-location-list">
            {managedDepartments.map((department) => (
              <article className="admin-location-row" key={department.id}>
                <div className="admin-location-info">
                  <strong>{department.name} ({department.code}){department.isActive ? '' : ' · Inactive'}</strong>
                  <span>{department.head || 'Head not set'} · {department.counts.students} students · {department.counts.faculty} faculty · {department.counts.courses} courses · {department.counts.enrollments} enrollments</span>
                  <details>
                    <summary>View department members and courses</summary>
                    <span>Students: {department.students.map((item) => item.name).join(', ') || 'None'}</span>
                    <span>Faculty: {department.faculty.map((item) => item.name).join(', ') || 'None'}</span>
                    <span>Courses: {department.courses.map((item) => `${item.code} ${item.name}`).join(', ') || 'None'}</span>
                  </details>
                </div>
                <div className="faculty-approval-actions">
                  <button type="button" className="secondary-btn tiny" aria-label={`Edit ${department.name}`} onClick={() => { setEditingDepartmentId(department.id); setDepartmentForm({ name: department.name, code: department.code, head: department.head || '' }); }}>Edit</button>
                  <button type="button" className="secondary-btn tiny" onClick={() => toggleDepartment(department)}>{department.isActive ? 'Deactivate' : 'Activate'}</button>
                </div>
              </article>
            ))}
            {!managedDepartments.length && <div className="empty-inline">No matching departments.</div>}
          </div>
        </div>

        <div id="admin-semesters" className="panel-card glass-panel">
          <div className="admin-form-heading"><CalendarDays size={19} /><h2>Semester Management</h2></div>
          <p className="admin-panel-caption">Courses and timetable entries can link to an active semester. Existing records without a semester remain valid.</p>
          <form className="stack-form" onSubmit={saveSemester}>
            <input aria-label="Semester name" placeholder="Semester name (e.g. Semester I)" required maxLength={60} value={semesterForm.name}
              onChange={(event) => setSemesterForm({ ...semesterForm, name: event.target.value })} />
            <input aria-label="Semester code" placeholder="Semester code (e.g. SEM1)" required maxLength={20} value={semesterForm.code}
              onChange={(event) => setSemesterForm({ ...semesterForm, code: event.target.value })} />
            <input aria-label="Academic year" placeholder="Academic year (e.g. 2026-2027)" required pattern="[0-9]{4}-[0-9]{4}" value={semesterForm.academicYear}
              onChange={(event) => setSemesterForm({ ...semesterForm, academicYear: event.target.value })} />
            <label>Start date<input aria-label="Semester start date" type="date" required value={semesterForm.startDate} onChange={(event) => setSemesterForm({ ...semesterForm, startDate: event.target.value })} /></label>
            <label>End date<input aria-label="Semester end date" type="date" required value={semesterForm.endDate} onChange={(event) => setSemesterForm({ ...semesterForm, endDate: event.target.value })} /></label>
            <div className="faculty-approval-actions">
              <button className="primary-btn small" type="submit">{editingSemesterId ? 'Save semester' : 'Create semester'}</button>
              {editingSemesterId && <button className="secondary-btn tiny" type="button" onClick={() => { setEditingSemesterId(''); setSemesterForm({ name: '', code: '', academicYear: '', startDate: '', endDate: '' }); }}>Cancel</button>}
            </div>
          </form>
          <div className="admin-location-list">
            {semesters.map((semester) => (
              <article className="admin-location-row" key={semester.id}>
                <div className="admin-location-info"><strong>{semester.name} · {semester.academicYear}{semester.isActive ? '' : ' · Inactive'}</strong><span>{semester.code} · {String(semester.startDate).slice(0, 10)} to {String(semester.endDate).slice(0, 10)}</span></div>
                <div className="faculty-approval-actions">
                  <button type="button" className="secondary-btn tiny" onClick={() => { setEditingSemesterId(semester.id); setSemesterForm({ name: semester.name, code: semester.code, academicYear: semester.academicYear, startDate: String(semester.startDate).slice(0, 10), endDate: String(semester.endDate).slice(0, 10) }); }}>Edit</button>
                  <button type="button" className="secondary-btn tiny" onClick={() => toggleSemester(semester)}>{semester.isActive ? 'Deactivate' : 'Activate'}</button>
                </div>
              </article>
            ))}
            {!semesters.length && <div className="empty-inline">No semesters configured.</div>}
          </div>
        </div>
      </section>

      {/* Student Success Radar Panel (Section 12) */}
      <section id="admin-support" className="radar-section glass-panel">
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
                  Attendance: {s.attendance?.percentage ?? 0}%
                  {s.academicSummary?.averagePercentage !== null && s.academicSummary?.averagePercentage !== undefined
                    ? ` · Avg Marks: ${s.academicSummary.averagePercentage}%`
                    : ''}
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
              This signal is generated based on attendance and academic performance. Add an advising observation or send an empathetic check-in invitation.
            </p>
            <div className="stack-form" style={{ marginBottom: '12px' }}>
              <textarea
                aria-label="Advising observation note"
                rows="2"
                placeholder="Add confidential advising observation or support note…"
                value={observationNote}
                onChange={(e) => setObservationNote(e.target.value)}
              />
              <button
                type="button"
                className="secondary-btn small"
                onClick={saveStudentObservation}
                disabled={!observationNote.trim()}
              >
                Save Observation Note
              </button>
              {observations.filter((obs) => obs.studentId === selectedRiskStudent.id).slice(0, 3).map((obs) => (
                <div key={obs.id} className="empty-inline" style={{ textAlign: 'left', padding: '8px 10px' }}>
                  <strong>{obs.facultyName}</strong> ({obs.category}) · {obs.note}
                </div>
              ))}
            </div>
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
        <form id="admin-notices" className="form-card glass-panel stack-form" onSubmit={submitNotice}>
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
          <div className="service-form-row">
            <input
              aria-label="Notice expiry date"
              type="date"
              value={noticeForm.expiresAt}
              onChange={(e) => setNoticeForm({ ...noticeForm, expiresAt: e.target.value })}
              title="Optional expiry date"
            />
            <input
              aria-label="Attachment name"
              placeholder="Attachment label (optional)"
              value={noticeForm.attachmentName}
              onChange={(e) => setNoticeForm({ ...noticeForm, attachmentName: e.target.value })}
            />
          </div>
          {noticeForm.attachmentName.trim() && (
            <input
              aria-label="Attachment URL"
              placeholder="Attachment URL (https://...)"
              value={noticeForm.attachmentUrl}
              onChange={(e) => setNoticeForm({ ...noticeForm, attachmentUrl: e.target.value })}
            />
          )}
          <button className="primary-btn wide" type="submit">
            Publish Announcement
          </button>
          {notices.length > 0 && (
            <div className="admin-location-list" style={{ marginTop: '10px' }}>
              {notices.slice(0, 5).map((n) => (
                <article className="admin-location-row" key={n.id}>
                  <div className="admin-location-info">
                    <strong>{n.title}</strong>
                    <span>{n.audience} · {n.approvalStatus || 'approved'}</span>
                  </div>
                  <div className="faculty-approval-actions">
                    {n.approvalStatus === 'pending' && (
                      <>
                        <button type="button" className="primary-btn small" onClick={() => reviewNotice(n.id, 'approved')}>Approve</button>
                        <button type="button" className="secondary-btn tiny" onClick={() => reviewNotice(n.id, 'rejected')}>Reject</button>
                      </>
                    )}
                    <button type="button" className="secondary-btn tiny" onClick={() => deleteNotice(n.id)} aria-label={`Delete ${n.title}`}>
                      <Trash2 size={13} />
                    </button>
                  </div>
                </article>
              ))}
            </div>
          )}
        </form>

        {/* Create Course Form */}
        <form id="admin-courses" className="form-card glass-panel stack-form" onSubmit={submitCourse}>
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
            {departments.filter((dept) => dept.isActive !== false).map((dept) => (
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
          <select aria-label="Course semester" value={courseForm.semesterId || ''}
            onChange={(e) => setCourseForm({ ...courseForm, semesterId: e.target.value })}>
            <option value="">No semester linked</option>
            {semesters.filter((semester) => semester.isActive !== false).map((semester) => <option key={semester.id} value={semester.id}>{semester.name} · {semester.academicYear}</option>)}
          </select>
          <input
            aria-label="Course credits"
            type="number"
            min="1"
            max="10"
            value={courseForm.credits}
            onChange={(e) => setCourseForm({ ...courseForm, credits: Number(e.target.value) })}
          />
          <div className="service-form-row">
            <button className="primary-btn wide" type="submit">
              {editingCourseId ? 'Update Course' : 'Create Course'}
            </button>
            {editingCourseId && (
              <button
                type="button"
                className="secondary-btn"
                onClick={() => {
                  setEditingCourseId('');
      setCourseForm((prev) => ({ ...prev, name: '', code: '', credits: 3, semesterId: '' }));
                }}
              >
                Cancel
              </button>
            )}
          </div>
          {courses.length > 0 && (
            <div className="admin-location-list" style={{ marginTop: '10px' }}>
              {courses.slice(0, 5).map((c) => (
                <article className="admin-location-row" key={c.id}>
                  <div className="admin-location-info">
                    <strong>{c.code} · {c.name}</strong>
                    <span>{c.credits} credits</span>
                  </div>
                  <div className="faculty-approval-actions">
                    <button
                      type="button"
                      className="secondary-btn tiny"
                      onClick={() => {
                        setEditingCourseId(c.id);
                        setCourseForm({
                          name: c.name,
                          code: c.code,
                          departmentId: c.departmentId,
                          credits: c.credits,
                          facultyId: c.facultyId || '',
                          semesterId: c.semesterId || ''
                        });
                      }}
                    >
                      <Pencil size={13} />
                    </button>
                    <button type="button" className="secondary-btn tiny" onClick={() => deleteCourse(c.id)} aria-label={`Delete ${c.code}`}>
                      <Trash2 size={13} />
                    </button>
                  </div>
                </article>
              ))}
            </div>
          )}
          {courseProposals.filter((p) => p.status === 'pending').map((p) => (
            <article className="admin-location-row" key={p.id}>
              <div className="admin-location-info">
                <strong>Proposal: {p.code} · {p.name}</strong>
                <span>By {p.proposedByName} · {p.credits} credits</span>
              </div>
              <div className="faculty-approval-actions">
                <button type="button" className="primary-btn small" onClick={() => reviewCourseProposal(p.id, 'approved')}>Approve</button>
                <button type="button" className="secondary-btn tiny" onClick={() => reviewCourseProposal(p.id, 'rejected')}>Reject</button>
              </div>
            </article>
          ))}
        </form>

        {/* Schedule Class Form */}
        <form id="admin-timetable" className="form-card glass-panel stack-form" onSubmit={submitClass}>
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
          <select aria-label="Class semester" value={classForm.semesterId || ''}
            onChange={(e) => setClassForm({ ...classForm, semesterId: e.target.value })}>
            <option value="">Use course semester</option>
            {semesters.filter((semester) => semester.isActive !== false).map((semester) => <option key={semester.id} value={semester.id}>{semester.name} · {semester.academicYear}</option>)}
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
          {timetableEntries.length > 0 && (
            <div className="admin-location-list" style={{ marginTop: '10px' }}>
              {timetableEntries.slice(0, 5).map((slot) => (
                <article className="admin-location-row" key={slot.id}>
                  <div className="admin-location-info">
                    <strong>{slot.day} {slot.slot}</strong>
                    <span>{slot.course?.code || 'Course'} · Room {slot.room}</span>
                  </div>
                  <button type="button" className="secondary-btn tiny" onClick={() => deleteTimetableSlot(slot.id)} aria-label={`Remove ${slot.day} ${slot.slot}`}>
                    <Trash2 size={13} />
                  </button>
                </article>
              ))}
            </div>
          )}
          {timetableRequests.filter((r) => r.status === 'pending').map((req) => (
            <article className="admin-location-row" key={req.id}>
              <div className="admin-location-info">
                <strong>Request: {req.day} {req.slot} ({req.room})</strong>
                <span>{req.course?.code || 'Course'} · By {req.faculty?.name || 'Faculty'}</span>
              </div>
              <div className="faculty-approval-actions">
                <button type="button" className="primary-btn small" onClick={() => reviewTimetableRequest(req.id, 'approved')}>Approve</button>
                <button type="button" className="secondary-btn tiny" onClick={() => reviewTimetableRequest(req.id, 'rejected')}>Reject</button>
              </div>
            </article>
          ))}
        </form>

        {/* Student Directory */}
        <section id="admin-students" className="panel-card glass-panel student-roster">
          <div className="admin-form-heading">
            <Users size={19} />
            <h2>Student Directory & Enrollment Management</h2>
          </div>
          <div className="service-form-row" style={{ marginBottom: '12px' }}>
            <input
              type="search"
              aria-label="Search students"
              placeholder="Search by name, ID, or email…"
              value={studentSearch}
              onChange={(e) => setStudentSearch(e.target.value)}
            />
            <select
              aria-label="Filter students by department"
              value={studentDeptFilter}
              onChange={(e) => setStudentDeptFilter(e.target.value)}
            >
              <option value="All">All Departments</option>
              {departments.map((d) => (
                <option key={d.id} value={d.name}>{d.name}</option>
              ))}
            </select>
          </div>
          <div className="roster-list">
            {filteredStudents.map((student) => (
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
                  <button
                    type="button"
                    className="secondary-btn tiny"
                    onClick={() => updateStudentAccountStatus(student)}
                    aria-label={`${student.isActive === false ? 'Activate' : 'Deactivate'} ${student.name}'s account`}
                  >
                    {student.isActive === false ? 'Activate account' : 'Deactivate account'}
                  </button>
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
            {!filteredStudents.length && <div className="empty-inline">No matching student records available.</div>}
          </div>
        </section>
      </section>

      {/* Admin Service Requests Overview */}
      <section id="admin-service-desk" className="panel-card glass-panel admin-services-panel">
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
            {locationRequests.filter((r) => r.status === 'pending').map((req) => (
              <article className="admin-location-row" key={req.id}>
                <div className="admin-location-info">
                  <strong>Update Request: {req.name}</strong>
                  <span>By {req.requestedByName} · {req.reason}</span>
                </div>
                <div className="faculty-approval-actions">
                  <button type="button" className="primary-btn small" onClick={() => reviewLocationRequest(req.id, 'approved')}>Approve</button>
                  <button type="button" className="secondary-btn tiny" onClick={() => reviewLocationRequest(req.id, 'rejected')}>Reject</button>
                </div>
              </article>
            ))}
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
// 10B. FACULTY PORTAL (All 11 Corresponding Modules)
// -------------------------------------------------------------
export function FacultyPortalPage() {
  const { token, user } = useAuth();
  const [students, setStudents] = useState([]);
  const [courses, setCourses] = useState([]);
  const [departmentCourses, setDepartmentCourses] = useState([]);
  const [departments, setDepartments] = useState([]);
  const [timetableEntries, setTimetableEntries] = useState([]);
  const [notices, setNotices] = useState([]);
  const [courseProposals, setCourseProposals] = useState([]);
  const [timetableRequests, setTimetableRequests] = useState([]);
  const [campusLocations, setCampusLocations] = useState([]);
  const [locationRequests, setLocationRequests] = useState([]);
  const [serviceTickets, setServiceTickets] = useState([]);
  const [verification, setVerification] = useState(null);
  const [refresh, setRefresh] = useState(0);
  const [error, setError] = useState('');
  const [noticeMessage, setNoticeMessage] = useState('');

  const [courseFilter, setCourseFilter] = useState('All');
  const [studentSearch, setStudentSearch] = useState('');
  const [selectedRiskStudent, setSelectedRiskStudent] = useState(null);
  const [observationNote, setObservationNote] = useState('');
  const [observationCategory, setObservationCategory] = useState('attendance');

  const [selectedGradeStudent, setSelectedGradeStudent] = useState(null);
  const [gradeForm, setGradeForm] = useState({
    courseId: '',
    semester: 'Semester I',
    session: '2026-27',
    internalMarks: 20,
    externalMarks: 50,
    maxMarks: 100
  });

  const [noticeForm, setNoticeForm] = useState({
    title: '',
    content: '',
    audience: 'course',
    courseId: '',
    expiresAt: '',
    attachmentName: '',
    attachmentUrl: ''
  });

  const [proposalForm, setProposalForm] = useState({
    name: '',
    code: '',
    departmentId: '',
    credits: 3,
    rationale: ''
  });

  const [timetableReqForm, setTimetableReqForm] = useState({
    day: 'Monday',
    slot: '09:00-10:00',
    courseId: '',
    room: '',
    requestType: 'add',
    targetEntryId: '',
    reason: ''
  });

  const [locationQuery, setLocationQuery] = useState('');
  const [locationReqForm, setLocationReqForm] = useState({
    locationId: '',
    name: '',
    subtitle: '',
    category: 'Academic',
    lat: '',
    lng: '',
    reason: ''
  });

  useEffect(() => {
    Promise.all([
      api(token).get('/faculty/students'),
      api(token).get('/courses?scope=department'),
      api(token).get('/departments'),
      api(token).get('/timetable'),
      api(token).get('/announcements'),
      api(token).get('/courses/proposals'),
      api(token).get('/timetable/requests'),
      api(token).get('/campus-locations'),
      api(token).get('/campus-locations/requests'),
      api(token).get('/complaints'),
      api(token).get('/faculty/verification-status')
    ])
      .then(([
        studentsRes,
        deptCoursesRes,
        deptRes,
        timetableRes,
        noticesRes,
        proposalsRes,
        ttReqRes,
        locationsRes,
        locReqRes,
        ticketsRes,
        verifyRes
      ]) => {
        const assignedCourses = studentsRes.data.courses || [];
        setStudents(studentsRes.data.data || []);
        setCourses(assignedCourses);
        setDepartmentCourses(deptCoursesRes.data.data || []);
        setDepartments(deptRes.data.data || []);
        setTimetableEntries(timetableRes.data.data || []);
        setNotices(noticesRes.data.data || []);
        setCourseProposals(proposalsRes.data.data || []);
        setTimetableRequests(ttReqRes.data.data || []);
        setCampusLocations(locationsRes.data.data || []);
        setLocationRequests(locReqRes.data.data || []);
        setServiceTickets(ticketsRes.data.data || []);
        setVerification(verifyRes.data.data || null);

        const firstCourseId = assignedCourses[0]?.id || '';
        const firstDeptId = deptRes.data.data?.[0]?.id || '';
        setNoticeForm((prev) => ({ ...prev, courseId: prev.courseId || firstCourseId }));
        setTimetableReqForm((prev) => ({ ...prev, courseId: prev.courseId || firstCourseId }));
        setProposalForm((prev) => ({ ...prev, departmentId: prev.departmentId || firstDeptId }));
        setGradeForm((prev) => ({ ...prev, courseId: prev.courseId || firstCourseId }));
        setError('');
      })
      .catch((err) => {
        setError(err.response?.data?.message || 'Could not load faculty workspace.');
      });
  }, [refresh, token]);

  const courseEnrollmentChart = useMemo(() => courses.map((course) => ({
    name: course.code,
    enrollments: students.filter((s) => (s.enrolledCourseIds || []).includes(course.id)).length
  })), [courses, students]);

  const filteredStudents = useMemo(() => {
    const q = studentSearch.trim().toLowerCase();
    return students.filter((student) => {
      const matchesCourse = courseFilter === 'All' || (student.enrolledCourseIds || []).includes(courseFilter);
      const matchesQuery =
        !q ||
        student.name?.toLowerCase().includes(q) ||
        student.studentId?.toLowerCase().includes(q) ||
        student.email?.toLowerCase().includes(q);
      return matchesCourse && matchesQuery;
    });
  }, [students, courseFilter, studentSearch]);

  const flaggedStudents = useMemo(() => students.filter((s) => {
    const lowAttendance = (s.attendance?.percentage ?? 100) < 75;
    const avg = s.academicSummary?.averagePercentage;
    const lowPerformance = avg !== null && avg !== undefined && avg < 50;
    return lowAttendance || lowPerformance;
  }), [students]);

  const filteredLocations = useMemo(() => {
    const q = locationQuery.trim().toLowerCase();
    return campusLocations.filter((loc) =>
      !q ||
      loc.name?.toLowerCase().includes(q) ||
      loc.category?.toLowerCase().includes(q) ||
      loc.subtitle?.toLowerCase().includes(q)
    );
  }, [campusLocations, locationQuery]);

  const myNotices = useMemo(() => notices.filter((n) => n.authorId === user?.id), [notices, user?.id]);

  const submitFacultyNotice = async (event) => {
    event.preventDefault();
    setError('');
    setNoticeMessage('');
    try {
      const payload = {
        title: noticeForm.title,
        content: noticeForm.content,
        audience: noticeForm.audience,
        courseId: noticeForm.audience === 'course' ? noticeForm.courseId : null,
        expiresAt: noticeForm.expiresAt || null,
        attachments: noticeForm.attachmentName.trim()
          ? [{ name: noticeForm.attachmentName.trim(), url: noticeForm.attachmentUrl.trim() }]
          : []
      };
      const { data } = await api(token).post('/announcements', payload);
      setNoticeMessage(data.message || 'Announcement saved.');
      setNoticeForm((prev) => ({
        ...prev,
        title: '',
        content: '',
        expiresAt: '',
        attachmentName: '',
        attachmentUrl: ''
      }));
      setRefresh((v) => v + 1);
    } catch (err) {
      setError(err.response?.data?.message || 'Could not publish announcement.');
    }
  };

  const deleteOwnNotice = async (noticeId) => {
    setError('');
    try {
      await api(token).delete(`/announcements/${noticeId}`);
      setNoticeMessage('Announcement removed.');
      setRefresh((v) => v + 1);
    } catch (err) {
      setError(err.response?.data?.message || 'Could not delete announcement.');
    }
  };

  const submitCourseProposal = async (event) => {
    event.preventDefault();
    setError('');
    setNoticeMessage('');
    try {
      const { data } = await api(token).post('/courses/proposals', proposalForm);
      setNoticeMessage(data.message || 'Course proposal submitted.');
      setProposalForm((prev) => ({ ...prev, name: '', code: '', credits: 3, rationale: '' }));
      setRefresh((v) => v + 1);
    } catch (err) {
      setError(err.response?.data?.message || 'Could not submit course proposal.');
    }
  };

  const submitTimetableRequest = async (event) => {
    event.preventDefault();
    setError('');
    setNoticeMessage('');
    try {
      const { data } = await api(token).post('/timetable/requests', timetableReqForm);
      setNoticeMessage(data.message || 'Timetable change request submitted.');
      setTimetableReqForm((prev) => ({ ...prev, room: '', reason: '' }));
      setRefresh((v) => v + 1);
    } catch (err) {
      setError(err.response?.data?.message || 'Could not submit timetable request.');
    }
  };

  const submitObservation = async (event) => {
    event.preventDefault();
    if (!selectedRiskStudent || !observationNote.trim()) return;
    setError('');
    try {
      await api(token).post('/observations', {
        studentId: selectedRiskStudent.id,
        courseId: selectedRiskStudent.enrolledCourseIds?.[0] || null,
        category: observationCategory,
        riskLevel: (selectedRiskStudent.attendance?.percentage ?? 100) < 60 ? 'high' : 'moderate',
        note: observationNote.trim()
      });
      setObservationNote('');
      setNoticeMessage('Academic observation saved.');
      setSelectedRiskStudent(null);
      setRefresh((v) => v + 1);
    } catch (err) {
      setError(err.response?.data?.message || 'Could not save observation.');
    }
  };

  const submitAcademicGrade = async (event) => {
    event.preventDefault();
    if (!selectedGradeStudent) return;
    setError('');
    try {
      await api(token).post('/academics/records', {
        studentId: selectedGradeStudent.id,
        courseId: gradeForm.courseId,
        semester: gradeForm.semester,
        session: gradeForm.session,
        internalMarks: Number(gradeForm.internalMarks),
        externalMarks: Number(gradeForm.externalMarks),
        maxMarks: Number(gradeForm.maxMarks)
      });
      setNoticeMessage(`Academic marks updated for ${selectedGradeStudent.name}.`);
      setSelectedGradeStudent(null);
      setRefresh((v) => v + 1);
    } catch (err) {
      setError(err.response?.data?.message || 'Could not update academic record.');
    }
  };

  const submitLocationRequest = async (event) => {
    event.preventDefault();
    setError('');
    setNoticeMessage('');
    try {
      const { data } = await api(token).post('/campus-locations/requests', locationReqForm);
      setNoticeMessage(data.message || 'Location update request submitted.');
      setLocationReqForm({ locationId: '', name: '', subtitle: '', category: 'Academic', lat: '', lng: '', reason: '' });
      setRefresh((v) => v + 1);
    } catch (err) {
      setError(err.response?.data?.message || 'Could not submit location request.');
    }
  };

  return (
    <ModuleFrame
      eyebrow="Faculty Workspace"
      title="Faculty Academic & Course Portal"
      description="Manage assigned courses, student early-warning observations, class notices, timetable requests, and department operations."
    >
      {error && <div className="error-banner module-alert">{error}</div>}
      {noticeMessage && <div className="success-banner module-alert">{noticeMessage}</div>}

      {/* Faculty Stats */}
      <section className="admin-stat-grid">
        <div className="summary-card glass-panel">
          <span>Assigned Courses</span>
          <strong><AnimatedNumber value={courses.length} /></strong>
        </div>
        <div className="summary-card glass-panel">
          <span>Enrolled Students</span>
          <strong><AnimatedNumber value={students.length} /></strong>
        </div>
        <div className="summary-card glass-panel">
          <span>Flagged for Support</span>
          <strong><AnimatedNumber value={flaggedStudents.length} /></strong>
        </div>
        <div className="summary-card glass-panel">
          <span>Verification Status</span>
          <strong style={{ textTransform: 'capitalize' }}>{verification?.facultyStatus || 'approved'}</strong>
        </div>
      </section>

      {/* 9. Faculty Registration & Verification Status */}
      <section className="panel-card glass-panel faculty-approval-panel">
        <div className="admin-form-heading" style={{ justifyContent: 'space-between', flexWrap: 'wrap' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
            <Shield size={19} />
            <h2>Faculty Verification & Profile Status</h2>
          </div>
          <Link to="/profile" className="secondary-btn small">Complete / Update Profile</Link>
        </div>
        <div className="admin-location-list">
          <article className="admin-location-row">
            <div className="admin-location-info">
              <strong>Account Status: {(verification?.facultyStatus || 'approved').toUpperCase()}</strong>
              <span>
                Employee ID: {verification?.facultyEmployeeId || user?.facultyEmployeeId || 'Not set'} · Department: {user?.department}
                {verification?.missingFields?.length ? ` · Missing: ${verification.missingFields.join(', ')}` : ' · Profile complete'}
              </span>
            </div>
            <span className="status-pill">{verification?.facultyStatus || 'approved'}</span>
          </article>
          {(verification?.notifications || []).slice(0, 3).map((notif) => (
            <article className="admin-location-row" key={notif.id}>
              <div className="admin-location-info">
                <strong>{notif.title}</strong>
                <span>{notif.message}</span>
              </div>
            </article>
          ))}
        </div>
      </section>

      {/* 1, 2, 3. Course Enrollments, Department Summary, ER Overview */}
      <section id="faculty-courses" className="admin-analytics-grid" aria-label="Faculty course and department analytics">
        <div className="panel-card glass-panel">
          <div className="admin-form-heading">
            <Activity size={19} />
            <h2>Course Enrollments by Subject</h2>
          </div>
          <p className="admin-panel-caption">Enrollment counts across your assigned courses.</p>
          <div className="admin-chart" role="img" aria-label="Bar chart showing enrollments per assigned course">
            <ResponsiveContainer width="100%" height={240}>
              <BarChart data={courseEnrollmentChart} margin={{ top: 8, right: 12, left: -16, bottom: 8 }}>
                <CartesianGrid stroke="#D4E8EB" strokeDasharray="3 3" />
                <XAxis dataKey="name" tick={{ fill: '#557386', fontSize: 11 }} axisLine={{ stroke: '#B9D8DE' }} tickLine={false} />
                <YAxis allowDecimals={false} tick={{ fill: '#557386', fontSize: 12 }} axisLine={false} tickLine={false} />
                <Tooltip />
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
          <p className="admin-panel-caption">Authorized summary for {user?.department || 'your department'}.</p>
          <div className="admin-table-wrap">
            <table className="admin-data-table">
              <thead>
                <tr>
                  <th scope="col">Department</th>
                  <th scope="col">Dept Courses</th>
                  <th scope="col">Assigned</th>
                  <th scope="col">My Students</th>
                </tr>
              </thead>
              <tbody>
                {departments.map((dept) => (
                  <tr key={dept.id}>
                    <th scope="row">{dept.name}</th>
                    <td>{departmentCourses.length}</td>
                    <td>{courses.length}</td>
                    <td>{students.length}</td>
                  </tr>
                ))}
                {!departments.length && (
                  <tr>
                    <td colSpan="4" className="empty-inline">No department summary available.</td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>

        <div className="panel-card glass-panel admin-er-panel">
          <div className="admin-form-heading">
            <Database size={19} />
            <h2>Academic Data Model · Read-Only Overview</h2>
          </div>
          <p className="admin-panel-caption">Academic relationships between departments, courses, faculty, and students.</p>
          <div className="er-diagram" role="list" aria-label="Read-only academic relationship diagram">
            {[
              ['Department', 'id · name · code', '1 : N', 'Course', 'departmentId · facultyId'],
              ['Faculty', 'id · name · department', '1 : N', 'Course', 'assigned via facultyId'],
              ['Student', 'id · studentId · name', 'N : N', 'Course', 'enrolledCourseIds'],
              ['Course', 'id · code · credits', '1 : N', 'Academic Record', 'internal · external · grade']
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
        </div>
      </section>

      {/* 4. Academic Support & Early Warning Signals */}
      <section id="faculty-performance" className="radar-section glass-panel">
        <div className="radar-header">
          <div>
            <span className="eyebrow alt"><Activity size={14} /> Early Warning Signals</span>
            <h2>Academic Support & Student Progress</h2>
            <p>Assigned students with attendance below 75% or academic average below 50%.</p>
          </div>
          <span className="pill warning">{flaggedStudents.length} Students flagged</span>
        </div>
        <div id="faculty-support" className="radar-grid">
          {flaggedStudents.map((s) => (
            <div key={s.id} className="radar-card" onClick={() => setSelectedRiskStudent(s)}>
              <div className="radar-student-avatar">
                {s.name.split(' ').map((p) => p[0]).join('').slice(0, 2)}
              </div>
              <div className="radar-student-info">
                <strong>{s.name}</strong>
                <span>{s.studentId || 'ID pending'} · {s.department}</span>
                <span className="text-warning">
                  Attendance: {s.attendance?.percentage ?? 0}%
                  {s.academicSummary?.averagePercentage !== null && s.academicSummary?.averagePercentage !== undefined
                    ? ` · Avg Marks: ${s.academicSummary.averagePercentage}%`
                    : ''}
                </span>
              </div>
              <button type="button" className="secondary-btn tiny">Add Observation</button>
            </div>
          ))}
          {!flaggedStudents.length && (
            <div className="empty-inline">
              <CheckCircle2 size={18} color="var(--success)" /> All assigned students meet attendance and academic thresholds.
            </div>
          )}
        </div>
      </section>

      <Modal
        isOpen={!!selectedRiskStudent}
        onClose={() => setSelectedRiskStudent(null)}
        title={selectedRiskStudent ? `Academic Observation: ${selectedRiskStudent.name}` : ''}
      >
        {selectedRiskStudent && (
          <form className="stack-form" onSubmit={submitObservation}>
            <div className="modal-stat-strip">
              <div><span>Student ID</span><strong>{selectedRiskStudent.studentId || 'N/A'}</strong></div>
              <div><span>Attendance</span><strong className="text-warning">{selectedRiskStudent.attendance?.percentage ?? 0}%</strong></div>
              <div><span>Avg Marks</span><strong>{selectedRiskStudent.academicSummary?.averagePercentage ?? 'N/A'}%</strong></div>
            </div>
            <select
              aria-label="Observation category"
              value={observationCategory}
              onChange={(e) => setObservationCategory(e.target.value)}
            >
              <option value="attendance">Attendance Shortage</option>
              <option value="performance">Academic Performance</option>
              <option value="general">General Advising</option>
            </select>
            <textarea
              aria-label="Observation note"
              rows="3"
              placeholder="Record supportive academic observation or intervention note…"
              value={observationNote}
              onChange={(e) => setObservationNote(e.target.value)}
              required
            />
            {(selectedRiskStudent.observations || []).slice(0, 3).map((obs) => (
              <div key={obs.id} className="empty-inline" style={{ textAlign: 'left', padding: '8px 10px' }}>
                <strong>{obs.category}</strong>: {obs.note}
              </div>
            ))}
            <div className="modal-actions-row">
              <button type="submit" className="primary-btn small">Save Observation</button>
              <button type="button" className="secondary-btn small" onClick={() => setSelectedRiskStudent(null)}>Close</button>
            </div>
          </form>
        )}
      </Modal>

      <Modal
        isOpen={!!selectedGradeStudent}
        onClose={() => setSelectedGradeStudent(null)}
        title={selectedGradeStudent ? `Update Academic Marks: ${selectedGradeStudent.name}` : ''}
      >
        {selectedGradeStudent && (
          <form className="stack-form" onSubmit={submitAcademicGrade}>
            <select
              aria-label="Course for marks"
              value={gradeForm.courseId}
              onChange={(e) => setGradeForm((prev) => ({ ...prev, courseId: e.target.value }))}
              required
            >
              {courses
                .filter((c) => (selectedGradeStudent.enrolledCourseIds || []).includes(c.id))
                .map((c) => <option key={c.id} value={c.id}>{c.code} — {c.name}</option>)}
            </select>
            <div className="service-form-row">
              <input
                aria-label="Semester"
                value={gradeForm.semester}
                onChange={(e) => setGradeForm((prev) => ({ ...prev, semester: e.target.value }))}
                placeholder="Semester I"
                required
              />
              <input
                aria-label="Session"
                value={gradeForm.session}
                onChange={(e) => setGradeForm((prev) => ({ ...prev, session: e.target.value }))}
                placeholder="2026-27"
                required
              />
            </div>
            <div className="service-form-row">
              <input
                aria-label="Internal marks"
                type="number"
                min="0"
                value={gradeForm.internalMarks}
                onChange={(e) => setGradeForm((prev) => ({ ...prev, internalMarks: e.target.value }))}
                placeholder="Internal"
                required
              />
              <input
                aria-label="External marks"
                type="number"
                min="0"
                value={gradeForm.externalMarks}
                onChange={(e) => setGradeForm((prev) => ({ ...prev, externalMarks: e.target.value }))}
                placeholder="External"
                required
              />
              <input
                aria-label="Max marks"
                type="number"
                min="1"
                value={gradeForm.maxMarks}
                onChange={(e) => setGradeForm((prev) => ({ ...prev, maxMarks: e.target.value }))}
                placeholder="Max"
                required
              />
            </div>
            <div className="modal-actions-row">
              <button type="submit" className="primary-btn small">Save Marks</button>
              <button type="button" className="secondary-btn small" onClick={() => setSelectedGradeStudent(null)}>Cancel</button>
            </div>
          </form>
        )}
      </Modal>

      {/* 5, 6, 7, 8 Grid */}
      <section id="faculty-notices" className="admin-grid">
        {/* 5. Publish Class / Propose Official Notice */}
        <form className="form-card glass-panel stack-form" onSubmit={submitFacultyNotice}>
          <div className="admin-form-heading">
            <Megaphone size={19} />
            <h2>Publish Class Announcement</h2>
          </div>
          <input
            aria-label="Announcement title"
            placeholder="Announcement Title"
            value={noticeForm.title}
            onChange={(e) => setNoticeForm((prev) => ({ ...prev, title: e.target.value }))}
            required
          />
          <textarea
            aria-label="Announcement content"
            placeholder="Class or notice details…"
            rows="3"
            value={noticeForm.content}
            onChange={(e) => setNoticeForm((prev) => ({ ...prev, content: e.target.value }))}
            required
          />
          <select
            aria-label="Announcement scope"
            value={noticeForm.audience}
            onChange={(e) => setNoticeForm((prev) => ({ ...prev, audience: e.target.value }))}
          >
            <option value="course">Assigned Class (Immediate)</option>
            <option value="students">All Students (Requires Admin Approval)</option>
            <option value="all">All Campus (Requires Admin Approval)</option>
          </select>
          {noticeForm.audience === 'course' && (
            <select
              aria-label="Target course"
              value={noticeForm.courseId}
              onChange={(e) => setNoticeForm((prev) => ({ ...prev, courseId: e.target.value }))}
              required
            >
              {courses.map((c) => <option key={c.id} value={c.id}>{c.code} — {c.name}</option>)}
            </select>
          )}
          <div className="service-form-row">
            <input
              aria-label="Expiry date"
              type="date"
              value={noticeForm.expiresAt}
              onChange={(e) => setNoticeForm((prev) => ({ ...prev, expiresAt: e.target.value }))}
            />
            <input
              aria-label="Attachment label"
              placeholder="Attachment label (optional)"
              value={noticeForm.attachmentName}
              onChange={(e) => setNoticeForm((prev) => ({ ...prev, attachmentName: e.target.value }))}
            />
          </div>
          {noticeForm.attachmentName.trim() && (
            <input
              aria-label="Attachment URL"
              placeholder="Attachment URL"
              value={noticeForm.attachmentUrl}
              onChange={(e) => setNoticeForm((prev) => ({ ...prev, attachmentUrl: e.target.value }))}
            />
          )}
          <button className="primary-btn wide" type="submit">Publish Announcement</button>
          {myNotices.length > 0 && (
            <div className="admin-location-list" style={{ marginTop: '8px' }}>
              {myNotices.slice(0, 4).map((n) => (
                <article className="admin-location-row" key={n.id}>
                  <div className="admin-location-info">
                    <strong>{n.title}</strong>
                    <span>{n.audience} · {n.approvalStatus || 'approved'}</span>
                  </div>
                  <button type="button" className="secondary-btn tiny" onClick={() => deleteOwnNotice(n.id)}>
                    <Trash2 size={13} />
                  </button>
                </article>
              ))}
            </div>
          )}
        </form>

        {/* 6. Propose Academic Course */}
        <form className="form-card glass-panel stack-form" onSubmit={submitCourseProposal}>
          <div className="admin-form-heading">
            <BookOpenCheck size={19} />
            <h2>Propose Academic Course</h2>
          </div>
          <input
            aria-label="Proposed course name"
            placeholder="Course Name (e.g. Cloud Native Systems)"
            value={proposalForm.name}
            onChange={(e) => setProposalForm((prev) => ({ ...prev, name: e.target.value }))}
            required
          />
          <div className="service-form-row">
            <input
              aria-label="Proposed course code"
              placeholder="Code (e.g. CS512)"
              value={proposalForm.code}
              onChange={(e) => setProposalForm((prev) => ({ ...prev, code: e.target.value }))}
              required
            />
            <input
              aria-label="Proposed credits"
              type="number"
              min="1"
              max="10"
              value={proposalForm.credits}
              onChange={(e) => setProposalForm((prev) => ({ ...prev, credits: Number(e.target.value) }))}
            />
          </div>
          <textarea
            aria-label="Course rationale"
            rows="2"
            placeholder="Syllabus rationale for Admin review…"
            value={proposalForm.rationale}
            onChange={(e) => setProposalForm((prev) => ({ ...prev, rationale: e.target.value }))}
          />
          <button className="primary-btn wide" type="submit">Submit Course Proposal</button>
          <div className="admin-location-list" style={{ marginTop: '8px' }}>
            {courseProposals.slice(0, 4).map((p) => (
              <article className="admin-location-row" key={p.id}>
                <div className="admin-location-info">
                  <strong>{p.code} · {p.name}</strong>
                  <span>{p.credits} credits</span>
                </div>
                <span className="status-pill">{p.status}</span>
              </article>
            ))}
          </div>
        </form>

        {/* 7. Request Timetable Slot / Change */}
        <form className="form-card glass-panel stack-form" onSubmit={submitTimetableRequest}>
          <div className="admin-form-heading">
            <CalendarDays size={19} />
            <h2>Request Timetable Slot</h2>
          </div>
          <div className="service-form-row">
            <select
              aria-label="Day"
              value={timetableReqForm.day}
              onChange={(e) => setTimetableReqForm((prev) => ({ ...prev, day: e.target.value }))}
            >
              {WEEK.slice(0, 6).map((day) => <option key={day}>{day}</option>)}
            </select>
            <input
              aria-label="Time slot"
              value={timetableReqForm.slot}
              onChange={(e) => setTimetableReqForm((prev) => ({ ...prev, slot: e.target.value }))}
              placeholder="09:00-10:30"
              pattern="(0[0-9]|1[0-9]|2[0-3]):[0-5][0-9]-(0[0-9]|1[0-9]|2[0-3]):[0-5][0-9]"
              required
            />
          </div>
          <select
            aria-label="Assigned course"
            value={timetableReqForm.courseId}
            onChange={(e) => setTimetableReqForm((prev) => ({ ...prev, courseId: e.target.value }))}
            required
          >
            {courses.map((c) => <option key={c.id} value={c.id}>{c.code} — {c.name}</option>)}
          </select>
          <input
            aria-label="Classroom"
            placeholder="Room (e.g. CS-204)"
            value={timetableReqForm.room}
            onChange={(e) => setTimetableReqForm((prev) => ({ ...prev, room: e.target.value }))}
            required
          />
          <input
            aria-label="Reason for timetable request"
            placeholder="Reason (optional)"
            value={timetableReqForm.reason}
            onChange={(e) => setTimetableReqForm((prev) => ({ ...prev, reason: e.target.value }))}
          />
          <button className="primary-btn wide" type="submit">Submit Timetable Request</button>
          <div className="admin-location-list" style={{ marginTop: '8px' }}>
            {timetableEntries.slice(0, 3).map((t) => (
              <article className="admin-location-row" key={t.id}>
                <div className="admin-location-info">
                  <strong>{t.day} {t.slot}</strong>
                  <span>{t.course?.code} · Room {t.room}</span>
                </div>
                <span className="status-pill">Active</span>
              </article>
            ))}
            {timetableRequests.slice(0, 3).map((r) => (
              <article className="admin-location-row" key={r.id}>
                <div className="admin-location-info">
                  <strong>Req: {r.day} {r.slot}</strong>
                  <span>{r.course?.code} · {r.room}</span>
                </div>
                <span className="status-pill">{r.status}</span>
              </article>
            ))}
          </div>
        </form>

        {/* 8. Assigned Student Directory (Read-Only Enrollment + Authorized Academic Updates) */}
        <section id="faculty-students" className="panel-card glass-panel student-roster">
          <div className="admin-form-heading">
            <Users size={19} />
            <h2>Assigned Student Directory</h2>
          </div>
          <div className="service-form-row" style={{ marginBottom: '12px' }}>
            <input
              type="search"
              aria-label="Search assigned students"
              placeholder="Search student name or ID…"
              value={studentSearch}
              onChange={(e) => setStudentSearch(e.target.value)}
            />
            <select
              aria-label="Filter by assigned course"
              value={courseFilter}
              onChange={(e) => setCourseFilter(e.target.value)}
            >
              <option value="All">All Assigned Courses</option>
              {courses.map((c) => <option key={c.id} value={c.id}>{c.code} — {c.name}</option>)}
            </select>
          </div>
          <div className="roster-list">
            {filteredStudents.map((student) => (
              <article className="roster-row" key={student.id}>
                <div className="roster-avatar">
                  {student.name.split(' ').map((part) => part[0]).join('').slice(0, 2)}
                </div>
                <div className="roster-details">
                  <strong>{student.name}</strong>
                  <span>{student.studentId || 'ID pending'} · {student.department}</span>
                  <span>
                    Attendance: {student.attendance?.percentage ?? 0}%
                    {student.academicSummary?.averagePercentage !== null && student.academicSummary?.averagePercentage !== undefined
                      ? ` · Avg Marks: ${student.academicSummary.averagePercentage}%`
                      : ''}
                  </span>
                </div>
                <button
                  type="button"
                  className="secondary-btn tiny"
                  onClick={() => {
                    setSelectedGradeStudent(student);
                    setGradeForm((prev) => ({
                      ...prev,
                      courseId: student.enrolledCourseIds?.[0] || courses[0]?.id || ''
                    }));
                  }}
                >
                  Update Marks
                </button>
              </article>
            ))}
            {!filteredStudents.length && <div className="empty-inline">No assigned students match your filter.</div>}
          </div>
        </section>
      </section>

      {/* 10. Faculty Service Desk Overview */}
      <section className="panel-card glass-panel admin-services-panel">
        <div className="admin-form-heading" style={{ justifyContent: 'space-between', flexWrap: 'wrap' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
            <FileCheck2 size={19} />
            <h2>Service Desk Requests ({serviceTickets.length})</h2>
          </div>
          <Link to="/complaints" className="secondary-btn small">Open Full Service Desk</Link>
        </div>
        <div className="admin-location-list">
          {serviceTickets.slice(0, 5).map((ticket) => (
            <article className="admin-location-row" key={ticket.id}>
              <div className="admin-location-info">
                <strong>{ticket.reference} · {ticket.title}</strong>
                <span>{ticket.requesterName} ({ticket.requesterRole}) · {ticket.category}</span>
              </div>
              <span className="status-pill">{ticket.status}</span>
            </article>
          ))}
          {!serviceTickets.length && <div className="empty-inline">No service requests visible.</div>}
        </div>
      </section>

      {/* 11. Campus Map Search & Location Correction Request */}
      <section className="admin-grid">
        <form className="form-card glass-panel stack-form" onSubmit={submitLocationRequest}>
          <div className="admin-form-heading">
            <MapPin size={19} />
            <h2>Request Campus Map Correction</h2>
          </div>
          <select
            aria-label="Existing location optional"
            value={locationReqForm.locationId}
            onChange={(e) => {
              const loc = campusLocations.find((l) => l.id === e.target.value);
              setLocationReqForm((prev) => ({
                ...prev,
                locationId: e.target.value,
                name: loc ? loc.name : prev.name,
                subtitle: loc ? (loc.subtitle || '') : prev.subtitle,
                category: loc ? loc.category : prev.category,
                lat: loc?.lat != null ? String(loc.lat) : prev.lat,
                lng: loc?.lng != null ? String(loc.lng) : prev.lng
              }));
            }}
          >
            <option value="">Suggest New Location (or select existing)</option>
            {campusLocations.map((loc) => <option key={loc.id} value={loc.id}>{loc.name}</option>)}
          </select>
          <input
            aria-label="Location name"
            placeholder="Building / Department Name"
            value={locationReqForm.name}
            onChange={(e) => setLocationReqForm((prev) => ({ ...prev, name: e.target.value }))}
            required
          />
          <textarea
            aria-label="Correction reason"
            rows="2"
            placeholder="Describe the correction or update needed for Admin review…"
            value={locationReqForm.reason}
            onChange={(e) => setLocationReqForm((prev) => ({ ...prev, reason: e.target.value }))}
            required
          />
          <button className="primary-btn wide" type="submit">Submit Location Request</button>
        </form>

        <section className="panel-card glass-panel">
          <div className="admin-form-heading" style={{ justifyContent: 'space-between', flexWrap: 'wrap' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
              <Layers size={19} />
              <h2>Campus Locations ({filteredLocations.length})</h2>
            </div>
            <Link to="/campus-map" className="secondary-btn small">Open Map</Link>
          </div>
          <input
            type="search"
            aria-label="Search campus locations"
            placeholder="Search buildings or departments…"
            value={locationQuery}
            onChange={(e) => setLocationQuery(e.target.value)}
            style={{ marginBottom: '10px' }}
          />
          <div className="admin-location-list">
            {filteredLocations.slice(0, 5).map((loc) => (
              <article className="admin-location-row" key={loc.id}>
                <div className="admin-location-info">
                  <strong>{loc.name}</strong>
                  <span>{loc.category} · {loc.subtitle || loc.status}</span>
                </div>
              </article>
            ))}
            {locationRequests.slice(0, 3).map((req) => (
              <article className="admin-location-row" key={req.id}>
                <div className="admin-location-info">
                  <strong>Request: {req.name}</strong>
                  <span>{req.reason}</span>
                </div>
                <span className="status-pill">{req.status}</span>
              </article>
            ))}
          </div>
        </section>
      </section>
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
      {user?.role === 'faculty' && (
        <div className="map-admin-shortcut">
          <Link to="/faculty" className="secondary-btn small">
            <MapPin size={14} /> Request Location Correction in Faculty Portal
          </Link>
        </div>
      )}
      <InteractiveMap />
    </ModuleFrame>
  );
}

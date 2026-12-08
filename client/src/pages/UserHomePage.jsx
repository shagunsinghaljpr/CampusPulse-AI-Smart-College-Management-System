import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../api';
import { motion } from 'framer-motion';
import {
  Activity,
  ArrowRight,
  Banknote,
  BellRing,
  BookOpen,
  CalendarDays,
  CalendarRange,
  ClipboardCheck,
  Compass,
  Gamepad2,
  GraduationCap,
  Newspaper,
  Send,
  Sparkles,
  Users
} from 'lucide-react';
import { Bar, BarChart, CartesianGrid, Cell, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import CampusAppFrame from '../components/CampusAppFrame';
import DemoPaymentSummary from '../components/DemoPaymentSummary';
import NewsFeed from '../components/NewsFeed';
import { useAuth } from '../context/AuthContext';

const ATTENDANCE_COLORS = ['#267B78', '#E4E9E8'];
const shortcuts = [
  { title: 'Timetable', to: '/timetable', icon: CalendarRange },
  { title: 'Attendance', to: '/attendance', icon: ClipboardCheck },
  { title: 'Assignments', to: '/assignments', icon: BookOpen, roles: ['faculty'] },
  { title: 'Learning library', to: '/library', icon: BookOpen },
  { title: 'Notices', to: '/notices', icon: BellRing },
  { title: 'Events', to: '/events', icon: CalendarDays },
  { title: 'Campus games', to: '/games', icon: Gamepad2 },
  { title: 'World news', to: '/news', icon: Newspaper },
  { title: 'Campus AI', to: '/assistant', icon: Sparkles },
  { title: 'Demo payments', to: '/payments', icon: Banknote }
];

export default function UserHomePage() {
  const { user, token } = useAuth();
  const [data, setData] = useState(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);
  const [refreshKey, setRefreshKey] = useState(0);
  const [submissionAssignment, setSubmissionAssignment] = useState(null);
  const [submissionText, setSubmissionText] = useState('');
  const [submissionBusy, setSubmissionBusy] = useState(false);
  const [submissionFeedback, setSubmissionFeedback] = useState('');
  const [submissionError, setSubmissionError] = useState(false);

  useEffect(() => {
    if (!user || !token) return undefined;
    let active = true;
    setLoading(true);

    api.get(`/dashboard/${user.role}`, {
      headers: { Authorization: `Bearer ${token}` }
    }).then(({ data: response }) => {
      if (active) {
        setData(response.data);
        setError('');
        setLoading(false);
      }
    }).catch(() => {
      if (active) {
        setError('Could not load your campus overview. Check your connection and try again.');
        setLoading(false);
      }
    });

    return () => { active = false; };
  }, [refreshKey, token, user]);

  const attendance = data?.attendance;
  const attendancePresent = Number(attendance?.present) || 0;
  const attendanceTotal = Number(attendance?.total) || 0;
  const attendancePercentage = attendanceTotal
    ? Number(((attendancePresent / attendanceTotal) * 100).toFixed(1))
    : Number(data?.summary?.attendanceRate ?? 0);
  const attendanceChartData = useMemo(() => [
    { name: 'Present', value: attendancePresent },
    { name: 'Absent', value: Math.max(0, attendanceTotal - attendancePresent) }
  ], [attendancePresent, attendanceTotal]);
  const assignmentRows = useMemo(() => (
    [...(data?.assignments || [])].sort((a, b) => new Date(a.deadline) - new Date(b.deadline))
  ), [data?.assignments]);
  const courseworkData = useMemo(() => {
    const courseCounts = new Map();
    for (const assignment of assignmentRows) {
      const code = assignment.course?.code || assignment.courseId || 'Other';
      courseCounts.set(code, (courseCounts.get(code) || 0) + 1);
    }
    return [...courseCounts].map(([course, assignments]) => ({ course, assignments }));
  }, [assignmentRows]);

  const metrics = useMemo(() => {
    if (!data || !user) return [];
    if (user.role === 'student') {
      return [
        { label: 'Attendance', value: `${attendancePercentage}%`, icon: ClipboardCheck },
        { label: 'Assignments', value: data.assignments?.length ?? 0, icon: BookOpen },
        { label: 'Notices', value: data.announcements?.length ?? 0, icon: BellRing },
        { label: 'Upcoming events', value: data.events?.length ?? 0, icon: CalendarDays }
      ];
    }
    if (user.role === 'faculty') {
      return [
        { label: 'My courses', value: data.summary?.courses ?? 0, icon: BookOpen },
        { label: 'Students', value: data.summary?.students ?? 0, icon: Users },
        { label: 'Reviews pending', value: data.summary?.pendingReviews ?? 0, icon: ClipboardCheck },
        { label: 'Attendance rate', value: `${data.summary?.attendanceRate ?? 0}%`, icon: Activity }
      ];
    }
    return [
      { label: 'Students', value: data.summary?.students ?? 0, icon: GraduationCap },
      { label: 'Faculty', value: data.summary?.faculty ?? 0, icon: Users },
      { label: 'Courses', value: data.summary?.courses ?? 0, icon: BookOpen },
      { label: 'Departments', value: data.summary?.departments ?? 0, icon: Compass }
    ];
  }, [attendancePercentage, data, user]);

  const firstName = user?.name?.trim().split(/\s+/)[0] || 'there';
  const visibleShortcuts = shortcuts.filter(({ roles }) => !roles || roles.includes(user?.role));

  const submitAssignment = async (event) => {
    event.preventDefault();
    if (!submissionAssignment || !submissionText.trim() || submissionBusy) return;

    setSubmissionBusy(true);
    setSubmissionFeedback('');
    setSubmissionError(false);
    try {
      const response = await api.post(
        `/assignments/${submissionAssignment.id}/submit`,
        { text: submissionText },
        { headers: { Authorization: `Bearer ${token}` } }
      );
      const submission = response.data.data;
      setData((current) => current && ({
        ...current,
        assignments: current.assignments.map((assignment) =>
          assignment.id === submissionAssignment.id ? { ...assignment, submission } : assignment
        )
      }));
      setSubmissionAssignment((current) => current && { ...current, submission });
      setSubmissionText(submission.text);
      setSubmissionFeedback('Your submission has been saved.');
    } catch (requestError) {
      setSubmissionFeedback(
        requestError.response?.data?.message || 'Could not save your submission. Please try again.'
      );
      setSubmissionError(true);
    } finally {
      setSubmissionBusy(false);
    }
  };

  return (
    <CampusAppFrame currentPage="Overview">
      <section className="app-welcome">
        <div>
          <span className="eyebrow alt"><Sparkles size={14} /> {user?.role} workspace</span>
          <h1>Good to see you, {firstName}.</h1>
          <p>Your campus day, tools, and academic information in one workspace.</p>
        </div>
        <Link to="/timetable" className="primary-btn"><CalendarDays size={16} /> View my schedule</Link>
      </section>

      {error && <div className="error-banner" role="alert">{error}</div>}

      {!data ? (
        <div className="app-loading" role={loading ? 'status' : 'alert'}>
          {loading
            ? <><span className="loading-spinner" /> Loading your campus overview…</>
            : <><span>{error || 'Campus overview is unavailable.'}</span><button type="button" className="secondary-btn small" onClick={() => setRefreshKey((key) => key + 1)}>Retry</button></>}
        </div>
      ) : (
        <>
          <section className="app-metric-grid" aria-label="Campus overview metrics">
            {metrics.map(({ label, value, icon: Icon }, index) => (
              <motion.article key={label} className="app-metric-card" initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: index * 0.05 }}>
                <span className="app-metric-icon"><Icon size={18} /></span>
                <span className="app-metric-label">{label}</span>
                <strong>{value}</strong>
              </motion.article>
            ))}
          </section>

          <section className="app-dashboard-grid">
            {user?.role === 'student' && (
              <article className="app-panel attendance-overview-panel">
                <div className="app-panel-heading">
                  <div><span className="app-panel-kicker">Academic progress</span><h2>Attendance overview</h2></div>
                  <Link to="/attendance" aria-label="Open attendance details"><ArrowRight size={18} /></Link>
                </div>
                <div className="app-attendance-content">
                  <div className="app-attendance-chart">
                    <ResponsiveContainer width="100%" height="100%">
                      <PieChart>
                        <Pie data={attendanceChartData} dataKey="value" nameKey="name" innerRadius="68%" outerRadius="92%" paddingAngle={2} stroke="none" startAngle={90} endAngle={-270}>
                          {attendanceChartData.map((entry, index) => <Cell key={entry.name} fill={ATTENDANCE_COLORS[index]} />)}
                        </Pie>
                        <Tooltip formatter={(value, name) => [`${value} classes`, name]} />
                      </PieChart>
                    </ResponsiveContainer>
                    <div className="app-chart-center"><strong>{attendancePercentage}%</strong><span>Attendance</span></div>
                  </div>
                  <div className="app-attendance-details">
                    <div className="app-attendance-legend"><span className="legend-dot present" /><span>Attended</span><strong>{attendancePresent}</strong></div>
                    <div className="app-attendance-legend"><span className="legend-dot remaining" /><span>Absent</span><strong>{Math.max(0, attendanceTotal - attendancePresent)}</strong></div>
                    <p>{attendancePresent} present out of {attendanceTotal} recorded classes.</p>
                    <Link to="/attendance" className="app-text-link">Open attendance record <ArrowRight size={14} /></Link>
                  </div>
                </div>
              </article>
            )}

            <article className="app-panel app-shortcuts-panel">
              <div className="app-panel-heading">
                <div><span className="app-panel-kicker">Quick launch</span><h2>Go to a campus tool</h2></div>
                <span className="app-shortcut-count">{visibleShortcuts.length} apps</span>
              </div>
              <div className="app-shortcut-grid">
                {visibleShortcuts.map(({ title, to, icon: Icon }) => (
                  <Link to={to} key={to} className="app-shortcut">
                    <span><Icon size={18} /></span><strong>{title}</strong><ArrowRight size={14} />
                  </Link>
                ))}
              </div>
            </article>
          </section>

          {(user?.role === 'student' || user?.role === 'faculty') && (
            <DemoPaymentSummary token={token} />
          )}

          {user?.role === 'student' && (
            <section className="app-panel app-today-panel">
              <div className="app-panel-heading">
                <div><span className="app-panel-kicker">Your learning</span><h2>Today’s classes & tasks</h2></div>
                <Link to="/timetable" className="app-text-link">Full timetable <ArrowRight size={14} /></Link>
              </div>
              <div className="app-today-columns">
                <div>
                  <h3><CalendarRange size={16} /> Class schedule</h3>
                  {data.timetable?.length ? data.timetable.map((item) => (
                    <div className="app-list-row" key={item.id}><strong>{item.slot}</strong><span>{item.course?.name || 'Class session'}<small>{item.room ? `Room ${item.room}` : item.day}</small></span></div>
                  )) : <p className="app-empty">No classes scheduled for today.</p>}
                </div>
                <div id="student-assignments" className="app-coursework">
                  <div className="app-section-subheading"><h3><BookOpen size={16} /> Course workload</h3><span>{assignmentRows.length} tasks</span></div>
                  {courseworkData.length > 0 ? (
                    <div className="app-workload-chart" role="img" aria-label="Bar chart showing assignments by course">
                      <ResponsiveContainer width="100%" height="100%">
                        <BarChart data={courseworkData} margin={{ top: 8, right: 12, bottom: 0, left: -18 }}>
                          <CartesianGrid stroke="#edf2f2" vertical={false} />
                          <XAxis dataKey="course" axisLine={false} tickLine={false} tick={{ fill: '#718994', fontSize: 11 }} />
                          <YAxis allowDecimals={false} axisLine={false} tickLine={false} tick={{ fill: '#8a9ba0', fontSize: 10 }} />
                          <Tooltip formatter={(value) => [`${value} assignments`, 'Workload']} />
                          <Bar dataKey="assignments" fill="#287c85" radius={[5, 5, 0, 0]} maxBarSize={42} />
                        </BarChart>
                      </ResponsiveContainer>
                    </div>
                  ) : <p className="app-empty">No coursework has been assigned yet.</p>}
                  {assignmentRows.length > 0 ? (
                    <div className="app-table-wrap assignment-table-wrap">
                      <table className="app-data-table">
                        <thead><tr><th>Assignment</th><th>Course</th><th>Due</th><th>Status</th><th>Submission</th></tr></thead>
                        <tbody>
                          {assignmentRows.slice(0, 5).map((item) => {
                            const deadline = new Date(item.deadline);
                            const isValidDeadline = Number.isFinite(deadline.getTime());
                            const daysRemaining = isValidDeadline
                              ? Math.ceil((deadline.getTime() - Date.now()) / 86400000)
                              : null;
                            const status = daysRemaining === null ? 'Date pending' : daysRemaining < 0 ? 'Past due' : daysRemaining <= 3 ? 'Due soon' : 'On track';
                            return (
                              <tr key={item.id}>
                                <td data-label="Assignment"><strong>{item.title}</strong></td>
                                <td data-label="Course">{item.course?.code || '—'}</td>
                                <td data-label="Due">{isValidDeadline ? deadline.toLocaleDateString() : 'Not set'}</td>
                                <td data-label="Status"><span className={`app-task-status ${status.toLowerCase().replace(/\s+/g, '-')}`}>{status}</span></td>
                                <td data-label="Submission">
                                  <button
                                    type="button"
                                    className="app-assignment-action"
                                    onClick={() => {
                                      setSubmissionAssignment(item);
                                      setSubmissionText(item.submission?.text || '');
                                      setSubmissionFeedback('');
                                      setSubmissionError(false);
                                    }}
                                  >
                                    {item.submission ? 'Edit' : 'Submit'}
                                  </button>
                                  {item.submission?.status === 'Reviewed' && (
                                    <small className="app-review-result">
                                      Faculty review: {item.submission.marks}/{item.maxMarks || 100}
                                      {item.submission.feedback ? ` · ${item.submission.feedback}` : ''}
                                    </small>
                                  )}
                                </td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    </div>
                  ) : null}
                  {submissionAssignment && (
                    <form className="app-submission-form" onSubmit={submitAssignment}>
                      <div className="app-submission-heading">
                        <strong>{submissionAssignment.title}</strong>
                        <button
                          type="button"
                          className="app-submission-close"
                          onClick={() => {
                            setSubmissionAssignment(null);
                            setSubmissionFeedback('');
                            setSubmissionError(false);
                          }}
                        >
                          Close
                        </button>
                      </div>
                      <label htmlFor="assignment-response">Written response</label>
                      <textarea
                        id="assignment-response"
                        value={submissionText}
                        onChange={(event) => setSubmissionText(event.target.value)}
                        maxLength={10000}
                        required
                        rows={4}
                      />
                      {submissionFeedback && <p className={`app-submission-feedback ${submissionError ? 'error' : ''}`} role="status">{submissionFeedback}</p>}
                      <button type="submit" className="primary-btn small" disabled={submissionBusy || !submissionText.trim()}>
                        <Send size={15} /> {submissionBusy ? 'Saving…' : submissionAssignment.submission ? 'Update submission' : 'Submit assignment'}
                      </button>
                    </form>
                  )}
                </div>
              </div>
            </section>
          )}

          {user?.role === 'faculty' && (
            <section className="app-panel app-today-panel faculty-overview-panel">
              <div className="app-panel-heading">
                <div><span className="app-panel-kicker">Teaching workspace</span><h2>My classes & assignments</h2></div>
                <Link to="/assignments" className="app-text-link">Manage assignments <ArrowRight size={14} /></Link>
              </div>
              <div className="app-today-columns">
                <div>
                  <h3><CalendarRange size={16} /> Weekly teaching schedule</h3>
                  {data.timetable?.length ? data.timetable.map((item) => (
                    <div className="app-list-row" key={item.id}>
                      <strong>{item.day}<small>{item.slot}</small></strong>
                      <span>{item.course?.name || 'Class session'}<small>Room {item.room}</small></span>
                    </div>
                  )) : <p className="app-empty">No classes are assigned to your timetable yet.</p>}
                  <Link to="/timetable" className="app-text-link">Open full timetable <ArrowRight size={14} /></Link>
                </div>
                <div>
                  <h3><BookOpen size={16} /> Coursework</h3>
                  {data.assignments?.length ? data.assignments.slice(0, 5).map((assignment) => (
                    <div className="app-list-row" key={assignment.id}>
                      <strong>{assignment.title}</strong>
                      <span>{assignment.course?.code || 'Assigned course'}<small>Due {new Date(assignment.deadline).toLocaleDateString()}</small></span>
                    </div>
                  )) : <p className="app-empty">No assignments have been created yet.</p>}
                  <Link to="/assignments" className="app-text-link">Create or review assignments <ArrowRight size={14} /></Link>
                </div>
              </div>
            </section>
          )}
        </>
      )}
      {data && <NewsFeed compact />}
    </CampusAppFrame>
  );
}

import { useEffect, useState } from 'react';
import { api } from '../api';
import { BookOpenCheck, ClipboardCheck, Plus, Users } from 'lucide-react';
import { ModuleFrame } from './PortalModules';
import { useAuth } from '../context/AuthContext';

function AssignmentReview({ assignment, submission, token, onReviewed }) {
  const [marks, setMarks] = useState(submission.marks ?? '');
  const [feedback, setFeedback] = useState(submission.feedback || '');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');

  const submitReview = async (event) => {
    event.preventDefault();
    setBusy(true);
    setError('');
    setMessage('');
    try {
      const { data } = await api.patch(
        `/assignments/${assignment.id}/submissions/${submission.id}/review`,
        { marks, feedback },
        { headers: { Authorization: `Bearer ${token}` } }
      );
      onReviewed(data.data);
      setMessage('Review saved.');
    } catch (requestError) {
      setError(requestError.response?.data?.message || 'Could not save this review.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <form className="faculty-submission-review" onSubmit={submitReview}>
      <label>
        Marks (out of {assignment.maxMarks || 100})
        <input
          type="number"
          min="0"
          max={assignment.maxMarks || 100}
          step="0.5"
          value={marks}
          onChange={(event) => setMarks(event.target.value)}
          required
        />
      </label>
      <label>
        Feedback
        <textarea
          value={feedback}
          onChange={(event) => setFeedback(event.target.value)}
          maxLength={2000}
          rows={2}
        />
      </label>
      {error && <p className="error-banner" role="alert">{error}</p>}
      {message && <p className="success-banner" role="status">{message}</p>}
      <button type="submit" className="secondary-btn small" disabled={busy}>
        <ClipboardCheck size={15} /> {busy ? 'Saving…' : submission.status === 'Reviewed' ? 'Update review' : 'Save review'}
      </button>
    </form>
  );
}

export default function AssignmentsPage() {
  const { token } = useAuth();
  const [courses, setCourses] = useState([]);
  const [assignments, setAssignments] = useState([]);
  const [submissions, setSubmissions] = useState([]);
  const [selectedAssignment, setSelectedAssignment] = useState(null);
  const [submissionsError, setSubmissionsError] = useState('');
  const [form, setForm] = useState({
    title: '',
    description: '',
    courseId: '',
    deadline: '',
    maxMarks: '100'
  });
  const [academicForm, setAcademicForm] = useState({
    studentId: '',
    courseId: '',
    semester: 'III',
    session: 'July-Dec 2026-2027',
    internalMarks: '',
    externalMarks: '',
    maxMarks: '100'
  });
  const [loading, setLoading] = useState(true);
  const [submissionsLoading, setSubmissionsLoading] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');

  useEffect(() => {
    let active = true;
    Promise.all([
      api.get('/courses', { headers: { Authorization: `Bearer ${token}` } }),
      api.get('/assignments', { headers: { Authorization: `Bearer ${token}` } })
    ]).then(([courseResponse, assignmentResponse]) => {
      if (!active) return;
      setCourses(courseResponse.data.data);
      setAssignments(assignmentResponse.data.data);
      setForm((current) => ({ ...current, courseId: courseResponse.data.data[0]?.id || '' }));
      setAcademicForm((current) => ({ ...current, courseId: courseResponse.data.data[0]?.id || '' }));
      setError('');
    }).catch((requestError) => {
      if (active) setError(requestError.response?.data?.message || 'Could not load faculty assignments.');
    }).finally(() => {
      if (active) setLoading(false);
    });
    return () => { active = false; };
  }, [token]);

  const createAssignment = async (event) => {
    event.preventDefault();
    setBusy(true);
    setError('');
    setMessage('');
    try {
      const { data } = await api.post(
        '/assignments',
        { ...form, deadline: new Date(form.deadline).toISOString() },
        { headers: { Authorization: `Bearer ${token}` } }
      );
      setAssignments((current) => [data.assignment, ...current]);
      setForm((current) => ({
        ...current,
        title: '',
        description: '',
        deadline: ''
      }));
      setMessage('Assignment created for your course.');
    } catch (requestError) {
      setError(requestError.response?.data?.message || 'Could not create this assignment.');
    } finally {
      setBusy(false);
    }
  };

  const saveAcademicRecord = async (event) => {
    event.preventDefault();
    setBusy(true);
    setError('');
    setMessage('');
    try {
      const { data } = await api.post(
        '/academics/records',
        { ...academicForm, status: 'Published' },
        { headers: { Authorization: `Bearer ${token}` } }
      );
      setMessage(`Published result for ${data.record.course?.code || 'course'}.`);
      setAcademicForm((current) => ({
        ...current,
        studentId: '',
        internalMarks: '',
        externalMarks: ''
      }));
    } catch (requestError) {
      setError(requestError.response?.data?.message || 'Could not publish the academic record.');
    } finally {
      setBusy(false);
    }
  };

  const showSubmissions = async (assignment) => {
    setSelectedAssignment(assignment);
    setSubmissions([]);
    setSubmissionsLoading(true);
    setSubmissionsError('');
    setError('');
    try {
      const { data } = await api.get(
        `/assignments/${assignment.id}/submissions`,
        { headers: { Authorization: `Bearer ${token}` } }
      );
      setSubmissions(data.data);
    } catch (requestError) {
      setSubmissionsError(requestError.response?.data?.message || 'Could not load assignment submissions.');
    } finally {
      setSubmissionsLoading(false);
    }
  };

  const updateSubmission = (updatedSubmission) => {
    setSubmissions((current) => current.map((item) =>
      item.id === updatedSubmission.id ? { ...item, ...updatedSubmission } : item
    ));
  };

  return (
    <ModuleFrame
      eyebrow="Faculty Workspace"
      title="Assignments & Reviews"
      description="Create coursework for your assigned classes and review student submissions."
    >
      {error && <div className="error-banner" role="alert">{error}</div>}
      {message && <div className="success-banner" role="status">{message}</div>}

      <div className="faculty-assignments-layout">
        <section className="panel-card faculty-assignment-form">
          <div className="section-title-wrap">
            <Plus size={18} />
            <h2>Create assignment</h2>
          </div>
          {loading ? (
            <p className="app-empty">Loading your assigned courses…</p>
          ) : !courses.length ? (
            <p className="app-empty">No courses are assigned to your account yet.</p>
          ) : (
            <form className="stack-form" onSubmit={createAssignment}>
              <label htmlFor="assignment-title">Title</label>
              <input
                id="assignment-title"
                value={form.title}
                onChange={(event) => setForm((current) => ({ ...current, title: event.target.value }))}
                maxLength={160}
                required
              />
              <label htmlFor="assignment-course">Assigned course</label>
              <select
                id="assignment-course"
                value={form.courseId}
                onChange={(event) => setForm((current) => ({ ...current, courseId: event.target.value }))}
                required
              >
                {courses.map((course) => (
                  <option key={course.id} value={course.id}>{course.code} — {course.name}</option>
                ))}
              </select>
              <label htmlFor="assignment-description">Instructions</label>
              <textarea
                id="assignment-description"
                value={form.description}
                onChange={(event) => setForm((current) => ({ ...current, description: event.target.value }))}
                maxLength={5000}
                rows={4}
              />
              <label htmlFor="assignment-deadline">Deadline</label>
              <input
                id="assignment-deadline"
                type="datetime-local"
                value={form.deadline}
                onChange={(event) => setForm((current) => ({ ...current, deadline: event.target.value }))}
                required
              />
              <label htmlFor="assignment-max-marks">Maximum marks</label>
              <input
                id="assignment-max-marks"
                type="number"
                min="1"
                max="1000"
                step="1"
                value={form.maxMarks}
                onChange={(event) => setForm((current) => ({ ...current, maxMarks: event.target.value }))}
                required
              />
              <button type="submit" className="primary-btn wide" disabled={busy}>
                <BookOpenCheck size={16} /> {busy ? 'Creating…' : 'Create assignment'}
              </button>
            </form>
          )}
        </section>

        <section className="panel-card faculty-assignment-form">
          <div className="section-title-wrap">
            <ClipboardCheck size={18} />
            <h2>Publish course result</h2>
          </div>
          {loading ? (
            <p className="app-empty">Loading assigned courses…</p>
          ) : !courses.length ? (
            <p className="app-empty">No courses are assigned to your account yet.</p>
          ) : (
            <form className="stack-form" onSubmit={saveAcademicRecord}>
              <label htmlFor="result-course">Assigned course</label>
              <select
                id="result-course"
                value={academicForm.courseId}
                onChange={(event) => setAcademicForm((current) => ({ ...current, courseId: event.target.value }))}
                required
              >
                {courses.map((course) => (
                  <option key={course.id} value={course.id}>{course.code} — {course.name}</option>
                ))}
              </select>
              <label htmlFor="result-student">Student ID</label>
              <input
                id="result-student"
                value={academicForm.studentId}
                onChange={(event) => setAcademicForm((current) => ({ ...current, studentId: event.target.value }))}
                placeholder="e.g. 25MCAN0042"
                required
              />
              <div className="double-grid">
                <label>
                  <span>Semester</span>
                  <input value={academicForm.semester} onChange={(event) => setAcademicForm((current) => ({ ...current, semester: event.target.value }))} required />
                </label>
                <label>
                  <span>Session</span>
                  <input value={academicForm.session} onChange={(event) => setAcademicForm((current) => ({ ...current, session: event.target.value }))} required />
                </label>
              </div>
              <div className="double-grid">
                <label>
                  <span>Internal marks</span>
                  <input type="number" min="0" value={academicForm.internalMarks} onChange={(event) => setAcademicForm((current) => ({ ...current, internalMarks: event.target.value }))} required />
                </label>
                <label>
                  <span>External marks</span>
                  <input type="number" min="0" value={academicForm.externalMarks} onChange={(event) => setAcademicForm((current) => ({ ...current, externalMarks: event.target.value }))} required />
                </label>
              </div>
              <label htmlFor="result-max-marks">Maximum marks</label>
              <input id="result-max-marks" type="number" min="1" value={academicForm.maxMarks} onChange={(event) => setAcademicForm((current) => ({ ...current, maxMarks: event.target.value }))} required />
              <button type="submit" className="primary-btn wide" disabled={busy}>
                <ClipboardCheck size={16} /> {busy ? 'Publishing…' : 'Publish academic result'}
              </button>
            </form>
          )}
        </section>

        <section className="faculty-assignment-list">
          <div className="section-title-wrap">
            <BookOpenCheck size={18} />
            <h2>Your assignments</h2>
          </div>
          {loading ? (
            <p className="app-empty">Loading assignments…</p>
          ) : assignments.length ? (
            assignments.map((assignment) => (
              <article className="panel-card faculty-assignment-card" key={assignment.id}>
                <div>
                  <span className="app-panel-kicker">{assignment.course?.code || 'Assigned course'}</span>
                  <h3>{assignment.title}</h3>
                  <p>{assignment.description || 'No additional instructions.'}</p>
                  <small>
                    Due {new Date(assignment.deadline).toLocaleString()} · {assignment.maxMarks || 100} marks
                  </small>
                </div>
                <button type="button" className="secondary-btn small" onClick={() => showSubmissions(assignment)}>
                  <Users size={15} /> View submissions
                </button>
              </article>
            ))
          ) : (
            <div className="panel-card app-empty">You have not created any assignments yet.</div>
          )}

          {selectedAssignment && (
            <section className="panel-card faculty-submissions-panel">
              <div className="section-title-wrap">
                <Users size={18} />
                <h2>Submissions: {selectedAssignment.title}</h2>
                <button type="button" className="secondary-btn small" onClick={() => setSelectedAssignment(null)}>
                  Close
                </button>
              </div>
              {submissionsLoading ? (
                <p className="app-empty">Loading submissions…</p>
              ) : submissionsError ? (
                <p className="error-banner" role="alert">{submissionsError}</p>
              ) : submissions.length ? (
                <div className="faculty-submission-list">
                  {submissions.map((submission) => (
                    <article className="faculty-submission-card" key={submission.id}>
                      <div>
                        <strong>{submission.student?.name || 'Student account'}</strong>
                        <small>{submission.student?.studentId || 'Student ID unavailable'} · Submitted {new Date(submission.submittedAt).toLocaleString()}</small>
                        <p className="faculty-submission-text">{submission.text}</p>
                      </div>
                      <AssignmentReview
                        assignment={selectedAssignment}
                        submission={submission}
                        token={token}
                        onReviewed={updateSubmission}
                      />
                    </article>
                  ))}
                </div>
              ) : (
                <p className="app-empty">No student submissions have been received yet.</p>
              )}
            </section>
          )}
        </section>
      </div>
    </ModuleFrame>
  );
}

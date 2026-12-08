import { useCallback, useEffect, useMemo, useState } from 'react';
import { CalendarClock, CheckCircle2, Circle, ClipboardList, Clock3, Plus, Trash2 } from 'lucide-react';
import { createAuthenticatedApi } from '../api';
import { useAuth } from '../context/AuthContext';
import CampusAppFrame from '../components/CampusAppFrame';

const initialForm = { title: '', notes: '', category: 'task', dueAt: '' };
const categoryLabels = { task: 'Task', reminder: 'Reminder', study: 'Study plan' };

export default function ProductivityPage() {
  const { token } = useAuth();
  const [tasks, setTasks] = useState([]);
  const [form, setForm] = useState(initialForm);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const api = useMemo(() => createAuthenticatedApi(token), [token]);

  const loadTasks = useCallback(async () => {
    setLoading(true);
    try {
      const { data } = await api.get('/productivity/tasks');
      setTasks(data.data || []);
      setError('');
    } catch (requestError) {
      setError(requestError.response?.data?.message || 'Could not load your tasks and reminders.');
    } finally {
      setLoading(false);
    }
  }, [api]);

  useEffect(() => { loadTasks(); }, [loadTasks]);

  const saveTask = async (event) => {
    event.preventDefault();
    setBusy(true);
    setError('');
    setMessage('');
    try {
      await api.post('/productivity/tasks', {
        ...form,
        dueAt: form.dueAt ? new Date(form.dueAt).toISOString() : null
      });
      setForm(initialForm);
      setMessage('Saved to your personal planner.');
      await loadTasks();
    } catch (requestError) {
      setError(requestError.response?.data?.message || 'Could not save this task.');
    } finally {
      setBusy(false);
    }
  };

  const updateTask = async (task, patch) => {
    setError('');
    setMessage('');
    try {
      const { data } = await api.patch(`/productivity/tasks/${task.id}`, patch);
      setTasks((current) => current.map((item) => item.id === task.id ? data.task : item)
        .sort((left, right) => Number(left.isCompleted) - Number(right.isCompleted) || (left.dueAt ? new Date(left.dueAt).getTime() : Infinity) - (right.dueAt ? new Date(right.dueAt).getTime() : Infinity)));
    } catch (requestError) {
      setError(requestError.response?.data?.message || 'Could not update this task.');
    }
  };

  const removeTask = async (task) => {
    setError('');
    setMessage('');
    try {
      await api.delete(`/productivity/tasks/${task.id}`);
      setTasks((current) => current.filter((item) => item.id !== task.id));
      setMessage('Task removed from your personal planner.');
    } catch (requestError) {
      setError(requestError.response?.data?.message || 'Could not remove this task.');
    }
  };

  const pendingCount = tasks.filter((task) => !task.isCompleted).length;

  return (
    <CampusAppFrame currentPage="Tasks & Reminders">
      <main className="module-content module-frame-content productivity-page">
        <div className="module-title">
          <span className="eyebrow alt">Personal productivity</span>
          <h1>Tasks & Reminders</h1>
          <p>Keep study plans, campus reminders, and personal tasks in one private workspace.</p>
        </div>
        <section className="app-metric-grid" aria-label="Planner summary">
          <article className="app-metric-card"><span className="app-metric-icon"><ClipboardList size={18} /></span><span className="app-metric-label">All items</span><strong>{tasks.length}</strong></article>
          <article className="app-metric-card"><span className="app-metric-icon"><Clock3 size={18} /></span><span className="app-metric-label">Still to do</span><strong>{pendingCount}</strong></article>
          <article className="app-metric-card"><span className="app-metric-icon"><CheckCircle2 size={18} /></span><span className="app-metric-label">Completed</span><strong>{tasks.length - pendingCount}</strong></article>
        </section>

        {error && <div className="error-banner module-alert" role="alert">{error}</div>}
        {message && <div className="success-banner module-alert" role="status">{message}</div>}

        <div className="admin-analytics-grid productivity-grid">
          <section className="panel-card glass-panel">
            <div className="admin-form-heading"><Plus size={19} /><h2>Add planner item</h2></div>
            <form className="stack-form" onSubmit={saveTask}>
              <label htmlFor="productivity-title">Title</label>
              <input id="productivity-title" value={form.title} onChange={(event) => setForm({ ...form, title: event.target.value })} maxLength={160} required />
              <label htmlFor="productivity-category">Type</label>
              <select id="productivity-category" value={form.category} onChange={(event) => setForm({ ...form, category: event.target.value })}>
                <option value="task">Task</option><option value="reminder">Reminder</option><option value="study">Study plan</option>
              </select>
              <label htmlFor="productivity-due">Due date and time (optional)</label>
              <input id="productivity-due" type="datetime-local" value={form.dueAt} onChange={(event) => setForm({ ...form, dueAt: event.target.value })} />
              <label htmlFor="productivity-notes">Notes (optional)</label>
              <textarea id="productivity-notes" value={form.notes} onChange={(event) => setForm({ ...form, notes: event.target.value })} maxLength={2000} rows={4} />
              <button className="primary-btn small" type="submit" disabled={busy}>{busy ? 'Saving…' : 'Save to planner'}</button>
            </form>
          </section>

          <section className="panel-card glass-panel" aria-busy={loading}>
            <div className="admin-form-heading"><CalendarClock size={19} /><h2>My planner</h2></div>
            {loading ? <p role="status">Loading your planner…</p> : tasks.length ? (
              <div className="admin-location-list">
                {tasks.map((task) => (
                  <article className={`admin-location-row productivity-task${task.isCompleted ? ' is-complete' : ''}`} key={task.id}>
                    <button className="productivity-complete" type="button" aria-label={task.isCompleted ? `Reopen ${task.title}` : `Complete ${task.title}`} onClick={() => updateTask(task, { isCompleted: !task.isCompleted })}>
                      {task.isCompleted ? <CheckCircle2 size={20} /> : <Circle size={20} />}
                    </button>
                    <div className="admin-location-info">
                      <strong>{task.title}</strong>
                      <span>{categoryLabels[task.category] || 'Task'}{task.dueAt ? ` · ${new Date(task.dueAt).toLocaleString()}` : ' · No due date'}</span>
                      {task.notes && <p>{task.notes}</p>}
                    </div>
                    <button className="secondary-btn tiny" type="button" aria-label={`Remove ${task.title}`} onClick={() => removeTask(task)}><Trash2 size={14} /></button>
                  </article>
                ))}
              </div>
            ) : <div className="empty-state glass-panel">Your planner is empty. Add a study plan, reminder, or task to get started.</div>}
          </section>
        </div>
      </main>
    </CampusAppFrame>
  );
}

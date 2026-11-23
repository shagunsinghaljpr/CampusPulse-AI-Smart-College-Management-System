import { useEffect, useState, useMemo } from 'react';
import axios from 'axios';
import { Link } from 'react-router-dom';
import {
  AlertCircle,
  CheckCircle2,
  Clock,
  Filter,
  LifeBuoy,
  MapPin,
  Plus,
  Send,
  ShieldCheck,
  Tag
} from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { useAuth } from '../context/AuthContext';
import Navbar from '../components/Navbar';
import Toast from '../components/Toast';
import { fadeUp, staggerChildren } from '../animations';

const API_BASE = import.meta.env.VITE_API_URL || '/api';

export default function ComplaintsPage() {
  const { token, user } = useAuth();
  const [complaints, setComplaints] = useState([]);
  const [form, setForm] = useState({
    title: '',
    category: 'Infrastructure',
    description: '',
    location: ''
  });
  const [submitting, setSubmitting] = useState(false);
  const [toast, setToast] = useState(null);
  const [filterCategory, setFilterCategory] = useState('All');

  useEffect(() => {
    if (!token) return;
    axios
      .get(`${API_BASE}/complaints`, { headers: { Authorization: `Bearer ${token}` } })
      .then((response) => setComplaints(response.data.data))
      .catch(() => setComplaints([]));
  }, [token]);

  const handleChange = (event) => {
    setForm((prev) => ({ ...prev, [event.target.name]: event.target.value }));
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    if (!token) {
      setToast({
        type: 'warning',
        title: 'Authentication Required',
        message: 'Please sign in to lodge an official service complaint.'
      });
      return;
    }

    setSubmitting(true);
    try {
      const response = await axios.post(`${API_BASE}/complaints`, form, {
        headers: { Authorization: `Bearer ${token}` }
      });
      setComplaints((prev) => [response.data.complaint, ...prev]);
      setToast({
        type: 'success',
        title: 'Ticket Submitted',
        message: `Your issue has been logged with ticket ID #${response.data.complaint.reference}.`
      });
      setForm({ title: '', category: 'Infrastructure', description: '', location: '' });
    } catch (err) {
      setToast({
        type: 'error',
        title: 'Submission Failed',
        message: err.response?.data?.message || 'Unable to submit ticket.'
      });
    } finally {
      setSubmitting(false);
    }
  };

  const categories = ['All', 'Infrastructure', 'Academic', 'Administration', 'Safety'];

  const filteredComplaints = useMemo(() => {
    return complaints.filter(
      (c) => filterCategory === 'All' || c.category === filterCategory
    );
  }, [complaints, filterCategory]);

  return (
    <div className="page-shell">
      <Navbar activePage="complaints" />

      <main className="container module-content">
        <header className="page-header">
          <div>
            <span className="eyebrow alt">
              <LifeBuoy size={13} /> Campus Facilities & Helpdesk
            </span>
            <h1>Service Desk & Inquiries</h1>
            <p>
              Report infrastructural malfunctions, laboratory hardware issues, or administrative concerns.
            </p>
          </div>
        </header>

        <div className="split-layout">
          {/* Form Section */}
          <section className="form-card glass-panel">
            <div className="section-title-wrap">
              <Plus size={18} className="text-primary" />
              <h3>Submit a Service Ticket</h3>
            </div>
            <form onSubmit={handleSubmit} className="stack-form">
              <label htmlFor="complaint-title">Subject Summary</label>
              <input
                id="complaint-title"
                name="title"
                value={form.title}
                onChange={handleChange}
                placeholder="e.g. Projector flicker in Lab 3"
                required
              />

              <label htmlFor="complaint-category">Issue Classification</label>
              <select
                id="complaint-category"
                name="category"
                value={form.category}
                onChange={handleChange}
              >
                <option value="Infrastructure">Infrastructure & Lab Equipment</option>
                <option value="Academic">Academic Curriculum & Materials</option>
                <option value="Administration">Administration & Scheduling</option>
                <option value="Safety">Campus Safety & Facilities</option>
              </select>

              <label htmlFor="complaint-location">Specific Campus Location</label>
              <input
                id="complaint-location"
                name="location"
                value={form.location}
                onChange={handleChange}
                placeholder="e.g. Block A, Room 204"
                required
              />

              <label htmlFor="complaint-desc">Detailed Description</label>
              <textarea
                id="complaint-desc"
                name="description"
                value={form.description}
                onChange={handleChange}
                placeholder="Describe the issue and steps to replicate…"
                required
                rows={4}
              />

              <button
                className="primary-btn wide"
                type="submit"
                disabled={submitting || !form.title.trim()}
              >
                {submitting ? 'Submitting Ticket…' : 'Submit Service Ticket'}
              </button>
            </form>
          </section>

          {/* Ticket Feed Section */}
          <section className="cards-column">
            <div className="module-toolbar">
              <span className="pill tiny muted">{filteredComplaints.length} Tickets</span>
              <div className="filter-pills" role="tablist">
                {categories.map((cat) => (
                  <button
                    key={cat}
                    type="button"
                    className={`filter-pill ${filterCategory === cat ? 'active' : ''}`}
                    onClick={() => setFilterCategory(cat)}
                  >
                    {cat}
                  </button>
                ))}
              </div>
            </div>

            <motion.div
              className="ticket-list"
              variants={staggerChildren}
              initial="hidden"
              animate="visible"
            >
              {filteredComplaints.map((item) => (
                <motion.article
                  key={item.id}
                  className="content-card glass-panel small-card"
                  variants={fadeUp}
                  whileHover={{ y: -3 }}
                >
                  <div className="meta-row">
                    <span className="pill muted">{item.reference}</span>
                    <span
                      className={`status-pill ${
                        item.status === 'Resolved' ? 'present' : 'absent'
                      }`}
                    >
                      {item.status}
                    </span>
                  </div>
                  <h4>{item.title}</h4>
                  <p>{item.description}</p>
                  <div className="meta-row tiny">
                    <span>
                      <Tag size={13} /> {item.category}
                    </span>
                    <span>
                      <MapPin size={13} /> {item.location}
                    </span>
                  </div>
                </motion.article>
              ))}
              {!filteredComplaints.length && (
                <div className="empty-state glass-panel">
                  <CheckCircle2 size={32} color="var(--success)" />
                  <h3>No service tickets filed</h3>
                  <p>All institutional systems in this category are operating smoothly.</p>
                </div>
              )}
            </motion.div>
          </section>
        </div>
      </main>

      <Toast toast={toast} onDismiss={() => setToast(null)} />
    </div>
  );
}

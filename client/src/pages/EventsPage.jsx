import { useCallback, useEffect, useState, useMemo } from 'react';
import axios from 'axios';
import { useAuth } from '../context/AuthContext';
import { Link, useNavigate } from 'react-router-dom';
import {
  Calendar,
  CalendarDays,
  Clock,
  Filter,
  MapPin,
  Search,
  Sparkles,
  Ticket,
  Users
} from 'lucide-react';
import { motion } from 'framer-motion';
import Toast from '../components/Toast';
import Navbar from '../components/Navbar';
import { fadeUp, staggerChildren } from '../animations';

const API_BASE = import.meta.env.VITE_API_URL || '/api';

export default function EventsPage() {
  const { token, user } = useAuth();
  const navigate = useNavigate();
  const [events, setEvents] = useState([]);
  const [loading, setLoading] = useState(true);
  const [pendingEventId, setPendingEventId] = useState('');
  const [toast, setToast] = useState(null);
  const [error, setError] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('All');

  const loadEvents = useCallback(async () => {
    const response = await axios.get(`${API_BASE}/events`);
    setEvents(response.data.data);
    setError('');
  }, []);

  useEffect(() => {
    loadEvents()
      .catch(() => setError('Could not load campus events. Please refresh and try again.'))
      .finally(() => setLoading(false));
  }, [loadEvents]);

  const categories = ['All', 'Technical', 'Academic', 'Cultural', 'Sports'];

  const filteredEvents = useMemo(() => {
    return events.filter((e) => {
      const matchCat = selectedCategory === 'All' || (e.category && e.category === selectedCategory);
      const matchSearch =
        !searchQuery ||
        e.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
        e.description.toLowerCase().includes(searchQuery.toLowerCase()) ||
        e.venue.toLowerCase().includes(searchQuery.toLowerCase());
      return matchCat && matchSearch;
    });
  }, [events, selectedCategory, searchQuery]);

  const registerForEvent = async (eventId) => {
    if (!token) {
      navigate('/login', {
        state: { message: 'Please sign in to register for university events.' }
      });
      return;
    }
    setPendingEventId(eventId);
    setToast(null);
    try {
      await axios.post(
        `${API_BASE}/events/${eventId}/register`,
        {},
        {
          headers: { Authorization: `Bearer ${token}` }
        }
      );
      setToast({
        type: 'success',
        title: 'Registration Confirmed',
        message: 'Your seat has been reserved. Check your email for your digital entry pass.'
      });
      loadEvents().catch(() =>
        setToast({
          type: 'info',
          title: 'Confirmed',
          message: 'Registration is confirmed, but event seat count could not be refreshed.'
        })
      );
    } catch (err) {
      setToast({
        type: 'error',
        title: 'Registration Unsuccessful',
        message: err.response?.data?.message || 'Unable to register for this event.'
      });
    } finally {
      setPendingEventId('');
    }
  };

  return (
    <div className="page-shell">
      <Navbar activePage="events" />

      <main className="container module-content">
        <header className="page-header">
          <div>
            <span className="eyebrow alt">
              <CalendarDays size={13} /> Campus Life & Innovation
            </span>
            <h1>University Events & Symposiums</h1>
            <p>
              Join hackathons, academic conferences, guest lectures, and cultural celebrations across campus.
            </p>
          </div>
        </header>

        {/* Toolbar with Search & Categories */}
        <div className="module-toolbar">
          <div className="search-input-wrap">
            <Search size={16} />
            <input
              type="search"
              placeholder="Search by event title, speaker, or auditorium…"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              aria-label="Search events"
            />
          </div>
          <div className="filter-pills" role="tablist">
            {categories.map((cat) => (
              <button
                key={cat}
                type="button"
                className={`filter-pill ${selectedCategory === cat ? 'active' : ''}`}
                onClick={() => setSelectedCategory(cat)}
              >
                {cat}
              </button>
            ))}
          </div>
        </div>

        {error && <div className="error-banner" role="alert">{error}</div>}

        {loading && (
          <div className="loading-shell glass-panel">
            <div className="loading-spinner" />
            <span>Loading upcoming campus events…</span>
          </div>
        )}

        {!loading && !error && (
          <motion.div
            className="card-grid"
            variants={staggerChildren}
            initial="hidden"
            animate="visible"
          >
            {filteredEvents.map((event) => {
              const percentFilled = Math.min(Math.round((event.registered / event.seats) * 100), 100);
              const isFull = event.registered >= event.seats;

              return (
                <motion.article
                  className="content-card glass-panel"
                  key={event.id}
                  variants={fadeUp}
                  whileHover={{ y: -4 }}
                  transition={{ duration: 0.22 }}
                >
                  <div className="event-image-wrap">
                    <img src={event.image} alt={event.title} className="event-image" />
                    <span className="event-date-badge">
                      <Calendar size={13} /> {new Date(event.date).toLocaleDateString()}
                    </span>
                  </div>

                  <div className="card-body">
                    <span className="pill muted tiny">{event.category || 'Symposium'}</span>
                    <h3>{event.title}</h3>
                    <p>{event.description}</p>

                    <div className="event-venue-row">
                      <MapPin size={14} className="text-primary" />
                      <span>{event.venue}</span>
                    </div>

                    {/* Seat capacity bar */}
                    <div className="seat-capacity-section">
                      <div className="seat-capacity-labels">
                        <span>Capacity</span>
                        <strong>
                          {event.registered} / {event.seats} registered ({percentFilled}%)
                        </strong>
                      </div>
                      <div className="seat-progress-track">
                        <div
                          className="seat-progress-fill"
                          style={{
                            width: `${percentFilled}%`,
                            backgroundColor: isFull ? 'var(--danger)' : 'var(--primary)'
                          }}
                        />
                      </div>
                    </div>

                    <button
                      type="button"
                      className="primary-btn small wide"
                      onClick={() => registerForEvent(event.id)}
                      disabled={pendingEventId === event.id || isFull}
                    >
                      <Ticket size={15} />
                      {pendingEventId === event.id
                        ? 'Confirming…'
                        : isFull
                        ? 'Event Full'
                        : 'Register for Event'}
                    </button>
                  </div>
                </motion.article>
              );
            })}
            {!filteredEvents.length && (
              <div className="empty-state glass-panel">
                <Calendar size={32} />
                <h3>No events match your criteria</h3>
                <p>Try searching another keyword or clear the category filter.</p>
              </div>
            )}
          </motion.div>
        )}
      </main>

      <Toast toast={toast} onDismiss={() => setToast(null)} />
    </div>
  );
}

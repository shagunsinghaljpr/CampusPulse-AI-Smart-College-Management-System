import { useEffect, useState, useMemo } from 'react';
import { api, getApiAssetUrl } from '../api';
import {
  AlertCircle,
  CheckCircle2,
  Clock,
  Compass,
  FileQuestion,
  Filter,
  Image as ImageIcon,
  MapPin,
  Plus,
  Search,
  Tag
} from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { useAuth } from '../context/AuthContext';
import CampusAppFrame from '../components/CampusAppFrame';
import Toast from '../components/Toast';
import { fadeUp, staggerChildren } from '../animations';

export default function LostFoundPage() {
  const { token } = useAuth();
  const [items, setItems] = useState([]);
  const [form, setForm] = useState({
    type: 'lost',
    title: '',
    description: '',
    category: 'Accessories',
    location: ''
  });
  const [filterType, setFilterType] = useState('All');
  const [searchQuery, setSearchQuery] = useState('');
  const [toast, setToast] = useState(null);
  const [submitting, setSubmitting] = useState(false);
  const [imageFile, setImageFile] = useState(null);
  const [imagePreview, setImagePreview] = useState('');

  useEffect(() => {
    api
      .get('/lost-found')
      .then((response) => setItems(response.data.data))
      .catch(() => setItems([]));
  }, []);

  useEffect(() => {
    if (!imageFile) {
      setImagePreview('');
      return undefined;
    }
    const previewUrl = URL.createObjectURL(imageFile);
    setImagePreview(previewUrl);
    return () => URL.revokeObjectURL(previewUrl);
  }, [imageFile]);

  const handleChange = (event) => {
    setForm((prev) => ({ ...prev, [event.target.name]: event.target.value }));
  };

  const handleImageChange = (event) => {
    const file = event.target.files?.[0] || null;
    if (file && file.size > 5 * 1024 * 1024) {
      setToast({
        type: 'error',
        title: 'Image is too large',
        message: 'Choose an image that is 5 MB or smaller.'
      });
      event.target.value = '';
      return;
    }
    setImageFile(file);
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    if (!token) {
      setToast({
        type: 'warning',
        title: 'Authentication Required',
        message: 'Please sign in to post a lost or found campus item.'
      });
      return;
    }

    setSubmitting(true);
    try {
      const payload = new FormData();
      Object.entries(form).forEach(([key, value]) => payload.append(key, value));
      if (imageFile) payload.append('image', imageFile);

      const response = await api.post('/lost-found', payload, {
        headers: { Authorization: `Bearer ${token}` }
      });
      setItems((prev) => [response.data.item, ...prev]);
      setToast({
        type: 'success',
        title: 'Listing Published',
        message: `Your ${form.type} item listing has been registered on the campus bulletin.`
      });
      setForm({
        type: 'lost',
        title: '',
        description: '',
        category: 'Accessories',
        location: ''
      });
      setImageFile(null);
    } catch (err) {
      setToast({
        type: 'error',
        title: 'Posting Failed',
        message: err.response?.data?.message || 'Unable to publish listing.'
      });
    } finally {
      setSubmitting(false);
    }
  };

  const filteredItems = useMemo(() => {
    return items.filter((item) => {
      const matchType = filterType === 'All' || item.type === filterType.toLowerCase();
      const matchSearch =
        !searchQuery ||
        item.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
        item.description.toLowerCase().includes(searchQuery.toLowerCase()) ||
        item.location.toLowerCase().includes(searchQuery.toLowerCase());
      return matchType && matchSearch;
    });
  }, [items, filterType, searchQuery]);

  return (
    <CampusAppFrame currentPage="Lost & found">
      <main className="container module-content">
        <header className="page-header">
          <div>
            <span className="eyebrow alt">
              <FileQuestion size={13} /> Community Bulletin
            </span>
            <h1>Lost & Found Recovery Hub</h1>
            <p>
              Report misplaced valuables or browse verified items recovered by security and fellow scholars.
            </p>
          </div>
        </header>

        <div className="split-layout">
          {/* Post item form */}
          <section className="form-card glass-panel">
            <div className="section-title-wrap">
              <Plus size={18} className="text-primary" />
              <h3>Report an Item</h3>
            </div>
            <form onSubmit={handleSubmit} className="stack-form">
              <label htmlFor="item-type">Listing Type</label>
              <select id="item-type" name="type" value={form.type} onChange={handleChange}>
                <option value="lost">Lost Item (Seeking Recovery)</option>
                <option value="found">Found Item (Surrendered to Desk)</option>
              </select>

              <label htmlFor="item-title">Item Name</label>
              <input
                id="item-title"
                name="title"
                value={form.title}
                onChange={handleChange}
                placeholder="e.g. Navy Leather Notebook"
                required
              />

              <label htmlFor="item-category">Category</label>
              <input
                id="item-category"
                name="category"
                value={form.category}
                onChange={handleChange}
                placeholder="e.g. Electronics, Books, ID Cards"
                required
              />

              <label htmlFor="item-location">Last Seen Location</label>
              <input
                id="item-location"
                name="location"
                value={form.location}
                onChange={handleChange}
                placeholder="e.g. Near Cafeteria South Gate"
                required
              />

              <label htmlFor="item-desc">Item Description & Identifiers</label>
              <textarea
                id="item-desc"
                name="description"
                value={form.description}
                onChange={handleChange}
                placeholder="Provide distinctive marks, color, or contents to prove ownership…"
                required
                rows={4}
              />

              <label htmlFor="item-image"><ImageIcon size={15} /> Photo (optional, max 5 MB)</label>
              <input
                id="item-image"
                type="file"
                accept="image/jpeg,image/png,image/webp"
                onChange={handleImageChange}
              />
              {imagePreview && (
                <img
                  src={imagePreview}
                  alt="Preview of the item"
                  className="lostfound-image-preview"
                />
              )}

              <button
                className="primary-btn wide"
                type="submit"
                disabled={submitting || !form.title.trim()}
              >
                {submitting ? 'Registering Item…' : 'Publish Recovery Listing'}
              </button>
            </form>
          </section>

          {/* Items Feed */}
          <section className="cards-column">
            <div className="module-toolbar">
              <div className="search-input-wrap">
                <Search size={15} />
                <input
                  type="search"
                  placeholder="Filter listings…"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  aria-label="Filter items"
                />
              </div>
              <div className="filter-pills" role="tablist">
                {['All', 'Lost', 'Found'].map((t) => (
                  <button
                    key={t}
                    type="button"
                    className={`filter-pill ${filterType === t ? 'active' : ''}`}
                    onClick={() => setFilterType(t)}
                  >
                    {t}
                  </button>
                ))}
              </div>
            </div>

            <motion.div
              className="lostfound-grid"
              variants={staggerChildren}
              initial="hidden"
              animate="visible"
            >
              {filteredItems.map((item) => (
                <motion.article
                  key={item.id}
                  className="content-card glass-panel small-card"
                  variants={fadeUp}
                  whileHover={{ y: -3 }}
                >
                  {item.image && (
                    <div className="event-image-wrap">
                      <img src={getApiAssetUrl(item.image)} alt={item.title} className="event-image" />
                    </div>
                  )}
                  <div className="card-body">
                    <div className="meta-row">
                      <span
                        className={`pill tiny ${
                          item.type === 'found' ? 'success' : 'warning'
                        }`}
                      >
                        {item.type.toUpperCase()}
                      </span>
                      <span className="status-pill">{item.status}</span>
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
                    <button
                      type="button"
                      className="link-btn secondary small wide"
                      onClick={async () => {
                        try {
                          const { data } = await api.post(
                            `/lost-found/${item.id}/claim`,
                            {},
                            { headers: { Authorization: `Bearer ${token}` } }
                          );
                          setToast({ type: 'success', title: 'Claim submitted', message: data.message });
                        } catch (requestError) {
                          setToast({
                            type: 'error',
                            title: 'Could not submit claim',
                            message: requestError.response?.data?.message || 'Please try again.'
                          });
                        }
                      }}
                    >
                      File Ownership Claim
                    </button>
                  </div>
                </motion.article>
              ))}
              {!filteredItems.length && (
                <div className="empty-state glass-panel">
                  <CheckCircle2 size={32} color="var(--success)" />
                  <h3>No items match your query</h3>
                  <p>Check back later or register a new report if you misplaced something.</p>
                </div>
              )}
            </motion.div>
          </section>
        </div>
      </main>

      <Toast toast={toast} onDismiss={() => setToast(null)} />
    </CampusAppFrame>
  );
}

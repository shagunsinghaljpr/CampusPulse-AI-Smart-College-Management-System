import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import axios from 'axios';
import { ArrowUpRight, Globe2, Newspaper, RefreshCw } from 'lucide-react';
import { useAuth } from '../context/AuthContext';

const API_BASE = import.meta.env.VITE_API_URL || '/api';
const NEWS_REFRESH_INTERVAL = 10 * 60 * 1000;
const topics = [
  { id: 'world', label: 'World' },
  { id: 'india', label: 'India' }
];

function formatPublishedAt(value) {
  if (!value) return 'Recently published';
  return new Intl.DateTimeFormat(undefined, {
    dateStyle: 'medium',
    timeStyle: 'short'
  }).format(new Date(value));
}

export default function NewsFeed({ compact = false }) {
  const { token } = useAuth();
  const [topic, setTopic] = useState('world');
  const [news, setNews] = useState(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);
  const [refreshKey, setRefreshKey] = useState(0);

  useEffect(() => {
    if (!token) return undefined;
    const controller = new AbortController();
    setLoading(true);
    setError('');

    axios.get(`${API_BASE}/news`, {
      params: { topic },
      headers: { Authorization: `Bearer ${token}` },
      signal: controller.signal
    }).then(({ data }) => {
      setNews(data.data);
      setError('');
    }).catch((requestError) => {
      if (requestError?.code === 'ERR_CANCELED' || requestError?.name === 'CanceledError') return;
      setError(requestError.response?.data?.message || 'Could not load headlines. Check your connection and try again.');
      setNews(null);
    }).finally(() => {
      if (!controller.signal.aborted) setLoading(false);
    });

    return () => controller.abort();
  }, [refreshKey, token, topic]);

  useEffect(() => {
    if (!token) return undefined;
    const timer = window.setInterval(() => {
      if (document.visibilityState === 'visible') {
        setRefreshKey((key) => key + 1);
      }
    }, NEWS_REFRESH_INTERVAL);
    return () => window.clearInterval(timer);
  }, [token]);

  const articles = news?.articles?.slice(0, compact ? 3 : 8) || [];

  return (
    <section className={`app-panel news-feed-panel${compact ? ' news-feed-compact' : ''}`} aria-labelledby={compact ? 'home-news-title' : 'news-feed-title'}>
      <div className="app-panel-heading news-feed-heading">
        <div>
          <span className="app-panel-kicker"><Newspaper size={13} /> Trusted reporting</span>
          <h2 id={compact ? 'home-news-title' : 'news-feed-title'}>{compact ? 'Around the world' : 'Latest headlines'}</h2>
        </div>
        <div className="news-feed-actions">
          {compact && <Link className="app-text-link" to="/news">All news <ArrowUpRight size={15} /></Link>}
          <button type="button" className="news-refresh" aria-label="Refresh headlines" onClick={() => setRefreshKey((key) => key + 1)} disabled={loading}>
            <RefreshCw size={15} className={loading ? 'news-refresh-spinning' : ''} />
          </button>
        </div>
      </div>

      <div className="news-topic-tabs" role="group" aria-label="Choose news topic">
        {topics.map(({ id, label }) => (
          <button type="button" key={id} className={topic === id ? 'active' : ''} aria-pressed={topic === id} onClick={() => setTopic(id)}>
            {label}
          </button>
        ))}
        {news && <span className="news-source-label"><Globe2 size={13} /> {news.source}</span>}
      </div>

      {news?.updatedAt && (
        <p className="news-updated-at" role="status">
          Publisher feed updated: {formatPublishedAt(news.updatedAt)} · refreshes every 10 minutes
        </p>
      )}
      {news?.warning && <p className="news-stale-note" role="status">{news.warning}</p>}
      {error && (
        <div className="news-error" role="alert">
          <span>{error}</span>
          <button type="button" className="app-text-link" onClick={() => setRefreshKey((key) => key + 1)}>Retry</button>
        </div>
      )}
      {loading && !news && <div className="news-loading" role="status">Loading the latest headlines…</div>}
      {!loading && !error && articles.length === 0 && <p className="app-empty">No headlines are available right now.</p>}

      {articles.length > 0 && (
        <div className="news-card-grid">
          {articles.map((article) => (
            <article key={article.link} className="news-card">
              <a className="news-card-image" href={article.link} target="_blank" rel="noopener noreferrer" aria-label={`Read: ${article.title}`}>
                <span className="news-image-fallback"><Globe2 size={28} /></span>
                {article.image && (
                  <img
                    src={article.image}
                    alt=""
                    loading="lazy"
                    referrerPolicy="no-referrer"
                    onError={(event) => { event.currentTarget.style.display = 'none'; }}
                  />
                )}
              </a>
              <div className="news-card-content">
                <div className="news-card-meta"><span>{article.source}</span><time dateTime={article.publishedAt || undefined}>{formatPublishedAt(article.publishedAt)}</time></div>
                <h3><a href={article.link} target="_blank" rel="noopener noreferrer">{article.title}</a></h3>
                {article.summary && <p>{article.summary}</p>}
                <a className="news-read-link" href={article.link} target="_blank" rel="noopener noreferrer">Read full story <ArrowUpRight size={14} /></a>
              </div>
            </article>
          ))}
        </div>
      )}

      <footer className="news-feed-footer">
        <span>Headlines and images are provided by The Hindu RSS feed. Stories open at the publisher.</span>
        {news?.sourceUrl && <a href={news.sourceUrl} target="_blank" rel="noopener noreferrer">Visit The Hindu <ArrowUpRight size={13} /></a>}
      </footer>
    </section>
  );
}

import { Globe2, Newspaper } from 'lucide-react';
import CampusAppFrame from '../components/CampusAppFrame';
import NewsFeed from '../components/NewsFeed';

export default function NewsPage() {
  return (
    <CampusAppFrame currentPage="World news">
      <section className="news-page-intro">
        <span className="eyebrow alt"><Globe2 size={14} /> Stay informed</span>
        <h1>Campus newsroom</h1>
        <p>Follow India and world updates from The Hindu, with every story linked to its original publisher.</p>
        <span className="news-page-source"><Newspaper size={15} /> The Hindu · English</span>
      </section>
      <NewsFeed />
    </CampusAppFrame>
  );
}

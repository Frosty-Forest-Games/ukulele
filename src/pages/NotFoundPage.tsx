import { Link } from 'react-router-dom';

/** For a link that points nowhere (an old bookmark, a deleted song or setlist). */
export default function NotFoundPage() {
  return (
    <div className="page">
      <h1>Page not found</h1>
      <p className="muted">This link doesn't lead anywhere. The song or setlist may have been deleted.</p>
      <p className="setlist-actions">
        <Link className="button" to="/">
          Go to Home
        </Link>
        <Link className="chip-button" to="/library">
          Open the Library
        </Link>
      </p>
    </div>
  );
}

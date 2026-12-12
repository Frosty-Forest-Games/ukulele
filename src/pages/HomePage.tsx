import { Link } from 'react-router-dom';
import { songs } from '../lib/library';

export default function HomePage() {
  return (
    <div className="page">
      <h1>Welcome</h1>
      <div className="card">
        <p>
          Your ukulele songbook is set up. Right now it holds <strong>{songs.length} sample songs</strong>.
        </p>
        <p>
          <Link to="/library" className="button">
            Open the Library
          </Link>
        </p>
      </div>
      <div className="card">
        <p className="muted">Coming to this page later:</p>
        <ul className="plain-list">
          <li>
            <span className="phase-badge">Phase 2</span> Your "Learning" shelf
          </li>
          <li>
            <span className="phase-badge">Phase 6</span> Refresh reviews, "Play something", song of the day
          </li>
        </ul>
      </div>
    </div>
  );
}

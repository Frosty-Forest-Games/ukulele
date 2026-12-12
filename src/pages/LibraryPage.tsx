import { Link } from 'react-router-dom';
import { songs } from '../lib/library';
import { DifficultyDots, LanguageBadge } from '../components/SongBits';

export default function LibraryPage() {
  return (
    <div className="page">
      <h1>Library</h1>
      <ul className="song-list">
        {songs.map((s) => (
          <li key={s.id}>
            <Link to={`/song/${s.id}`} className="song-card">
              <span className="song-card-main">
                <span className="song-title">{s.meta.title}</span>
                <span className="muted">{s.meta.artist}</span>
              </span>
              <span className="song-card-side">
                <LanguageBadge code={s.meta.language} />
                <DifficultyDots level={s.meta.difficulty} />
              </span>
            </Link>
          </li>
        ))}
      </ul>
      <p className="muted small">Search, filters, sorting, statuses and artist pages arrive in Phase 2.</p>
    </div>
  );
}

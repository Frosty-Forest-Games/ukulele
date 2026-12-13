import { Link } from 'react-router-dom';
import { useLibrary } from '../lib/library';
import { filterSongs } from '../lib/search';
import { useDeviceData } from '../lib/store';
import SongCard from '../components/SongCard';

const RECENT_ON_HOME = 5;

export default function HomePage() {
  const data = useDeviceData();
  const { songs } = useLibrary();
  const learning = filterSongs(songs, { collection: 'learning' }, data);
  const recent = filterSongs(songs, { collection: 'recent' }, data).slice(0, RECENT_ON_HOME);

  return (
    <div className="page">
      <h1>Welcome</h1>

      <section className="home-section">
        <h2>Learning now</h2>
        {learning.length ? (
          <ul className="song-list">
            {learning.map((s) => (
              <SongCard key={s.id} song={s} />
            ))}
          </ul>
        ) : (
          <p className="muted card">
            Songs you're practising show up here. Open a song and set its status to <strong>Learning</strong>, or use
            the ⋯ menu on any song in the Library.
          </p>
        )}
      </section>

      {recent.length > 0 && (
        <section className="home-section">
          <h2>Recently opened</h2>
          <ul className="song-list">
            {recent.map((s) => (
              <SongCard key={s.id} song={s} />
            ))}
          </ul>
        </section>
      )}

      <p>
        <Link to="/library" className="button">
          Open the Library ({songs.length} {songs.length === 1 ? 'song' : 'songs'})
        </Link>
      </p>

      <div className="card">
        <p className="muted">Coming to this page later:</p>
        <ul className="plain-list">
          <li>
            <span className="phase-badge">Phase 6</span> Refresh reviews, "Play something", song of the day
          </li>
        </ul>
      </div>
    </div>
  );
}

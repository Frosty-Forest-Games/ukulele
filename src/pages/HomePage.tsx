import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Shuffle, Sun } from 'lucide-react';
import { artistPath, useLibrary } from '../lib/library';
import { filterSongs } from '../lib/search';
import { dueReviews, pickSomething, songOfTheDay } from '../lib/practice';
import { STATUSES, updateSettings, useDeviceData, type Status } from '../lib/store';
import SongCard from '../components/SongCard';
import ReviewButtons from '../components/ReviewButtons';

const RECENT_ON_HOME = 5;

export default function HomePage() {
  const data = useDeviceData();
  const { songs } = useLibrary();
  const navigate = useNavigate();
  const learning = filterSongs(songs, { collection: 'learning' }, data);
  const recent = filterSongs(songs, { collection: 'recent' }, data).slice(0, RECENT_ON_HOME);
  // Reviews due when the page opened; answered ones stay until you leave, showing the answer.
  const [reviews] = useState(() => dueReviews(songs, data));
  const today = songOfTheDay(songs, data);
  const statuses = data.settings.playStatuses;
  const [nothing, setNothing] = useState(false);

  const toggleStatus = (s: Status) =>
    updateSettings({ playStatuses: statuses.includes(s) ? statuses.filter((x) => x !== s) : [...statuses, s] });

  return (
    <div className="page">
      <h1>Welcome</h1>

      {reviews.length > 0 && (
        <section className="home-section">
          <h2>Time for a refresh</h2>
          <p className="muted small">Songs you learned a while ago. Play one through: can you still do it?</p>
          <ul className="review-list">
            {reviews.map((s) => (
              <li key={s.id} className="card review-item">
                <Link to={`/song/${encodeURIComponent(s.id)}`} className="review-title">
                  <strong>{s.meta.title}</strong> <span className="muted">· {s.meta.artist}</span>
                </Link>
                <ReviewButtons id={s.id} />
              </li>
            ))}
          </ul>
        </section>
      )}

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
            Songs you're practicing show up here. Open a song and set its status to <strong>Learning</strong>, or use
            the ⋯ menu on any song in the Library.
          </p>
        )}
      </section>

      <div className="home-pair">
        {today && (
          <section className="card song-of-day">
            <h2>
              <Sun size={18} aria-hidden /> Song of the day
            </h2>
            <p>
              <Link to={`/song/${encodeURIComponent(today.id)}`} className="big-link">
                {today.meta.title}
              </Link>
              <br />
              <Link to={artistPath(today.meta.artist)} className="muted">
                {today.meta.artist}
              </Link>
            </p>
          </section>
        )}

        <section className="card play-something">
          <h2>
            <Shuffle size={18} aria-hidden /> Play something
          </h2>
          <div className="chip-row" role="group" aria-label="Pick from">
            {STATUSES.map((s) => (
              <button
                key={s.value}
                className="chip"
                aria-pressed={statuses.includes(s.value)}
                onClick={() => {
                  setNothing(false);
                  toggleStatus(s.value);
                }}
              >
                {s.label}
              </button>
            ))}
          </div>
          <button
            className="button"
            onClick={() => {
              const pick = pickSomething(songs, data, statuses);
              if (pick) navigate(`/song/${encodeURIComponent(pick.id)}`);
              else setNothing(true);
            }}
          >
            Pick a song for me
          </button>
          {nothing && (
            <p className="muted small" role="status">
              No songs with {statuses.length ? 'those statuses' : 'no status chosen'}. Choose more above.
            </p>
          )}
        </section>
      </div>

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
    </div>
  );
}

import { Link, useParams } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';
import { useLibrary } from '../lib/library';
import { statusOf, useDeviceData } from '../lib/store';
import SongCard from '../components/SongCard';
import SpotifyButton from '../components/SpotifyButton';

export default function ArtistPage() {
  const { name = '' } = useParams();
  const { findArtist, songsBy } = useLibrary();
  const artist = findArtist(name);
  const data = useDeviceData();
  const list = songsBy(name);
  const visible = list.filter((s) => statusOf(data.songs[s.id]) !== 'archived');
  const archived = list.length - visible.length;

  return (
    <div className="page">
      <Link to="/library?view=artists" className="back-link">
        <ArrowLeft size={18} aria-hidden /> Artists
      </Link>
      <h1>{name}</h1>
      {!artist && list.length === 0 ? (
        <p className="muted">There's no artist with this name in your library.</p>
      ) : (
        <>
          {artist?.bio && <p className="artist-bio">{artist.bio}</p>}
          <p>
            <SpotifyButton url={artist?.spotify} search={name} />
          </p>
          <h2>
            {list.length} {list.length === 1 ? 'song' : 'songs'}
          </h2>
          <ul className="song-list">
            {visible.map((s) => (
              <SongCard key={s.id} song={s} showArtist={false} />
            ))}
          </ul>
          {archived > 0 && (
            <p className="muted small">
              {archived} archived {archived === 1 ? 'song is' : 'songs are'} hidden.{' '}
              <Link to={`/library?c=archived&artist=${encodeURIComponent(name)}`}>Show the archive</Link>
            </p>
          )}
        </>
      )}
    </div>
  );
}

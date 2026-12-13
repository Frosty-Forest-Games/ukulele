import { Link } from 'react-router-dom';
import { ChevronLeft, ChevronRight, ListMusic } from 'lucide-react';
import { useLibrary } from '../lib/library';
import { setlistSongPath } from '../lib/setlists';
import { useDeviceData } from '../lib/store';

/** While playing through a setlist: where you are, and the songs before and after. */
export default function SetlistBar({
  setId,
  songId,
  end,
  scrolling,
}: {
  setId: string;
  songId: string;
  end?: boolean;
  /** Auto-scroll is on: the next song starts scrolling too. */
  scrolling?: boolean;
}) {
  const data = useDeviceData();
  const { findSong } = useLibrary();
  const list = data.setlists[setId];
  if (!list) return null;
  const songs = list.songs.filter((s) => findSong(s));
  const pos = songs.indexOf(songId);
  if (pos < 0) return null;
  const prev = songs[pos - 1];
  const next = songs[pos + 1];

  if (end) {
    return (
      <div className="setlist-end">
        {next ? (
          <Link className="button setlist-next" to={setlistSongPath(setId, next)} state={{ scroll: scrolling }}>
            Next song: {findSong(next)!.meta.title} <ChevronRight size={20} aria-hidden />
          </Link>
        ) : (
          <p className="muted">
            That's the end of <Link to={`/setlist/${setId}`}>{list.name}</Link>. Well played!
          </p>
        )}
      </div>
    );
  }

  return (
    <nav className="setlist-bar" aria-label="Setlist">
      {prev ? (
        <Link className="icon-button" to={setlistSongPath(setId, prev)} state={{ scroll: scrolling }} aria-label={`Previous song: ${findSong(prev)!.meta.title}`}>
          <ChevronLeft size={20} aria-hidden />
        </Link>
      ) : (
        <span className="icon-button" aria-hidden />
      )}
      <Link to={`/setlist/${setId}`} className="setlist-bar-name">
        <ListMusic size={16} aria-hidden /> {list.name}
        <span className="muted small" data-testid="setlist-pos">
          {pos + 1} of {songs.length}
        </span>
      </Link>
      {next ? (
        <Link className="icon-button" to={setlistSongPath(setId, next)} state={{ scroll: scrolling }} aria-label={`Next song: ${findSong(next)!.meta.title}`}>
          <ChevronRight size={20} aria-hidden />
        </Link>
      ) : (
        <span className="icon-button" aria-hidden />
      )}
    </nav>
  );
}

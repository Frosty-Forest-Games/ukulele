import { useCallback, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { Heart, MoreHorizontal } from 'lucide-react';
import type { Song } from '../lib/song';
import { artistPath } from '../lib/library';
import { statusOf, useDeviceData } from '../lib/store';
import { isPlayable } from '../lib/search';
import { DifficultyDots, LanguageBadge, StatusBadge } from './SongBits';
import SongMenu from './SongMenu';

const LONG_PRESS_MS = 500;

export default function SongCard({ song, showArtist = true }: { song: Song; showArtist?: boolean }) {
  const data = useDeviceData();
  const state = data.songs[song.id];
  const [menu, setMenu] = useState<null | { up: boolean }>(null);
  const cardRef = useRef<HTMLLIElement>(null);
  const press = useRef<{ timer: number; x: number; y: number; fired: boolean } | null>(null);

  const openMenu = useCallback(() => {
    const rect = cardRef.current?.getBoundingClientRect();
    setMenu({ up: !!rect && rect.bottom > window.innerHeight - 300 });
  }, []);
  const closeMenu = useCallback(() => setMenu(null), []);

  // Long-press on a phone opens the menu (right-click does too on a computer).
  const onPointerDown = (e: React.PointerEvent) => {
    if (e.pointerType === 'mouse') return;
    const timer = window.setTimeout(() => {
      if (press.current) press.current.fired = true;
      navigator.vibrate?.(10);
      openMenu();
    }, LONG_PRESS_MS);
    press.current = { timer, x: e.clientX, y: e.clientY, fired: false };
  };
  const cancelPress = () => {
    if (press.current) clearTimeout(press.current.timer);
  };
  const onPointerMove = (e: React.PointerEvent) => {
    const p = press.current;
    if (p && Math.hypot(e.clientX - p.x, e.clientY - p.y) > 10) cancelPress();
  };
  const onClickCapture = (e: React.MouseEvent) => {
    // After a long-press, don't also open the song.
    if (press.current?.fired) {
      e.preventDefault();
      e.stopPropagation();
      press.current = null;
    }
  };

  return (
    <li
      ref={cardRef}
      className={menu ? 'song-card menu-open' : 'song-card'}
      onPointerDown={onPointerDown}
      onPointerUp={cancelPress}
      onPointerCancel={cancelPress}
      onPointerMove={onPointerMove}
      onClickCapture={onClickCapture}
      onContextMenu={(e) => {
        e.preventDefault();
        cancelPress();
        openMenu();
      }}
    >
      <div className="song-card-main">
        <Link to={`/song/${song.id}`} className="song-title stretched-link" draggable={false}>
          {song.meta.title}
        </Link>
        {showArtist && (
          <span>
            <Link
              to={artistPath(song.meta.artist)}
              className="artist-link"
              draggable={false}
            >
              {song.meta.artist}
            </Link>
          </span>
        )}
      </div>
      <div className="song-card-side">
        <StatusBadge status={statusOf(state)} />
        {isPlayable(song, data) && (
          <span className="playable-badge" title="You can play every chord in this song">
            ✓ playable
          </span>
        )}
        {state?.favorite && <Heart size={16} className="fav-icon" aria-label="Favorite" fill="currentColor" />}
        <LanguageBadge code={song.meta.language} />
        <DifficultyDots level={song.meta.difficulty} />
        <button
          className="icon-button card-menu-button"
          aria-label={`Options for ${song.meta.title}`}
          aria-haspopup="menu"
          aria-expanded={!!menu}
          onClick={() => (menu ? closeMenu() : openMenu())}
        >
          <MoreHorizontal size={20} aria-hidden />
        </button>
        {menu && <SongMenu songId={song.id} onClose={closeMenu} openUp={menu.up} />}
      </div>
    </li>
  );
}

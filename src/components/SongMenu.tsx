import { useEffect, useRef } from 'react';
import { Check, Heart } from 'lucide-react';
import SetlistItems from './SetlistItems';
import { STATUSES, statusOf, updateSong, useDeviceData } from '../lib/store';

/** Small menu to change a song's status and favourite. */
export default function SongMenu({
  songId,
  onClose,
  openUp,
}: {
  songId: string;
  onClose: () => void;
  openUp?: boolean;
}) {
  const data = useDeviceData();
  const state = data.songs[songId];
  const status = statusOf(state);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    ref.current?.querySelector<HTMLButtonElement>('button')?.focus();
    const onDown = (e: PointerEvent) => {
      if (!ref.current?.contains(e.target as Node)) onClose();
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    // Wait a moment so the press that opened the menu doesn't close it.
    const t = setTimeout(() => document.addEventListener('pointerdown', onDown), 0);
    document.addEventListener('keydown', onKey);
    return () => {
      clearTimeout(t);
      document.removeEventListener('pointerdown', onDown);
      document.removeEventListener('keydown', onKey);
    };
  }, [onClose]);

  return (
    <div ref={ref} className={openUp ? 'menu open-up' : 'menu'} role="menu">
      {STATUSES.map((s) => (
        <button
          key={s.value}
          role="menuitemradio"
          aria-checked={status === s.value}
          className="menu-item"
          onClick={() => {
            updateSong(songId, { status: s.value });
            onClose();
          }}
        >
          <span className="menu-check">{status === s.value && <Check size={16} aria-hidden />}</span>
          {s.label}
        </button>
      ))}
      <hr />
      <button
        role="menuitemcheckbox"
        aria-checked={!!state?.favorite}
        className="menu-item"
        onClick={() => {
          updateSong(songId, { favorite: !state?.favorite });
          onClose();
        }}
      >
        <span className="menu-check">
          <Heart size={16} aria-hidden fill={state?.favorite ? 'currentColor' : 'none'} />
        </span>
        {state?.favorite ? 'Remove from Favorites' : 'Add to Favorites'}
      </button>
      <hr />
      <div className="menu-heading" aria-hidden>
        Setlists
      </div>
      <SetlistItems songId={songId} onDone={onClose} />
    </div>
  );
}

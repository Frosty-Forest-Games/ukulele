import { useCallback, useEffect, useRef, useState } from 'react';
import { ListPlus } from 'lucide-react';
import SetlistItems from './SetlistItems';

/** "Setlist" button on a song page: add the song to a setlist. */
export default function SetlistMenuButton({ songId }: { songId: string }) {
  const [open, setOpen] = useState(false);
  const [alignRight, setAlignRight] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const close = useCallback(() => setOpen(false), []);

  useEffect(() => {
    if (!open) return;
    ref.current?.querySelector<HTMLButtonElement>('.menu button')?.focus();
    const onDown = (e: PointerEvent) => {
      if (!ref.current?.contains(e.target as Node)) close();
    };
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && close();
    const t = setTimeout(() => document.addEventListener('pointerdown', onDown), 0);
    document.addEventListener('keydown', onKey);
    return () => {
      clearTimeout(t);
      document.removeEventListener('pointerdown', onDown);
      document.removeEventListener('keydown', onKey);
    };
  }, [open, close]);

  return (
    <div ref={ref} className="menu-anchor">
      <button
        className="chip-button"
        aria-haspopup="menu"
        aria-expanded={open}
        onClick={(e) => {
          const r = e.currentTarget.getBoundingClientRect();
          setAlignRight(r.left > window.innerWidth / 2);
          setOpen(!open);
        }}
      >
        <ListPlus size={16} aria-hidden /> Setlist
      </button>
      {open && (
        <div className={alignRight ? 'menu' : 'menu menu-left'} role="menu" aria-label="Add to a setlist">
          <SetlistItems songId={songId} onDone={close} />
        </div>
      )}
    </div>
  );
}

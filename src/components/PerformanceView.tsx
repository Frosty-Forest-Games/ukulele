// Performance mode: the song full screen, big text, screen kept on, and page
// turns by tapping the screen edges or with keys (arrows, Page Up/Down, Space,
// which is what Bluetooth page-turner pedals send).
import { useCallback, useEffect, useRef, useState } from 'react';
import { X } from 'lucide-react';
import type { Song } from '../lib/song';
import type { ExtraKind } from '../lib/pronounce';
import { updateSettings, useDeviceData, type ViewMode } from '../lib/store';
import { useWakeLock } from '../lib/useWakeLock';
import SongSheet from './SongSheet';

const SIZE_MIN = 1;
const SIZE_MAX = 3.2;

interface Props {
  song: Song;
  view: ViewMode;
  chord: (name: string) => string;
  extras: ExtraKind[];
  onExit: () => void;
}

export default function PerformanceView({ song, view, chord, extras, onExit }: Props) {
  const { settings } = useDeviceData();
  const scroller = useRef<HTMLDivElement>(null);
  const [showBar, setShowBar] = useState(true);
  const size = settings.perfTextSize;
  useWakeLock(true);

  const turn = useCallback((direction: 1 | -1) => {
    const el = scroller.current;
    if (!el) return;
    // Keep a couple of lines from the last page, so you don't lose your place.
    el.scrollBy({ top: direction * (el.clientHeight - 80), behavior: 'smooth' });
  }, []);

  // Full screen where the browser allows it (not on iPhone, where the page simply fills the screen).
  useEffect(() => {
    let entered = false;
    document.documentElement
      .requestFullscreen?.()
      .then(() => (entered = true))
      .catch(() => {});
    const onChange = () => {
      if (entered && !document.fullscreenElement) onExit(); // left full screen with Esc
    };
    document.addEventListener('fullscreenchange', onChange);
    return () => {
      document.removeEventListener('fullscreenchange', onChange);
      if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
    };
  }, [onExit]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (['ArrowRight', 'ArrowDown', 'PageDown', ' ', 'Enter'].includes(e.key)) {
        e.preventDefault();
        turn(1);
      } else if (['ArrowLeft', 'ArrowUp', 'PageUp', 'Backspace'].includes(e.key)) {
        e.preventDefault();
        turn(-1);
      } else if (e.key === 'Escape') {
        onExit();
      }
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [turn, onExit]);

  const setSize = (v: number) => updateSettings({ perfTextSize: Math.round(Math.min(SIZE_MAX, Math.max(SIZE_MIN, v)) * 10) / 10 });

  return (
    <div className="perf" role="dialog" aria-modal="true" aria-label={`Performing ${song.meta.title}`}>
      {showBar && (
        <div className="perf-bar">
          <span className="perf-title">
            <strong>{song.meta.title}</strong> <span className="muted">· {song.meta.artist}</span>
          </span>
          <button className="icon-button" aria-label="Smaller text" disabled={size <= SIZE_MIN} onClick={() => setSize(size - 0.2)}>
            <span className="text-a small-a">A</span>
          </button>
          <button className="icon-button" aria-label="Bigger text" disabled={size >= SIZE_MAX} onClick={() => setSize(size + 0.2)}>
            <span className="text-a">A</span>
          </button>
          <button className="chip-button" onClick={onExit}>
            <X size={18} aria-hidden /> Exit
          </button>
        </div>
      )}
      <div
        ref={scroller}
        className={settings.twoColumns ? 'perf-scroll two-columns' : 'perf-scroll'}
        style={{ fontSize: `${size}rem` }}
        data-testid="perf-scroll"
        onClick={(e) => {
          // Left third: back. Right third: forward. Middle: show or hide the top bar.
          const x = e.clientX / window.innerWidth;
          if (x < 0.33) turn(-1);
          else if (x > 0.67) turn(1);
          else setShowBar((b) => !b);
        }}
      >
        <SongSheet song={song} view={view} chord={chord} extras={extras} />
        <p className="perf-end muted">— end —</p>
      </div>
      <p className="perf-hint muted small">Tap the right side for the next page, the left side to go back.</p>
    </div>
  );
}

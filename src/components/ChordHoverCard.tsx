// On a computer: point at a chord name in the song to see its chart.
// (On a phone there is no pointing; tapping a chord opens the bigger chord window.)
import { useEffect, useState } from 'react';
import { chordView } from '../lib/chordPrefs';
import { useDeviceData } from '../lib/store';
import { getTuning } from '../lib/voicings';
import ChordDiagram from './ChordDiagram';

const CARD_W = 130;
const CARD_H = 170;

export default function ChordHoverCard({ songId, within }: { songId?: string; within: string }) {
  const data = useDeviceData();
  const [hover, setHover] = useState<{ name: string; x: number; y: number } | null>(null);

  useEffect(() => {
    if (!window.matchMedia('(hover: hover) and (pointer: fine)').matches) return;
    const onOver = (e: MouseEvent) => {
      const el = (e.target as HTMLElement).closest?.('.chord');
      if (!el || !el.closest(within)) return;
      const name = el.textContent?.trim();
      if (!name) return;
      const r = el.getBoundingClientRect();
      // Below the chord, or above it when there's no room below.
      const below = r.bottom + 8 + CARD_H < window.innerHeight;
      setHover({
        name,
        x: Math.min(Math.max(8, r.left + r.width / 2 - CARD_W / 2), window.innerWidth - CARD_W - 8),
        y: below ? r.bottom + 8 : r.top - 8 - CARD_H,
      });
    };
    const onOut = (e: MouseEvent) => {
      const from = (e.target as HTMLElement).closest?.('.chord');
      const to = (e.relatedTarget as HTMLElement | null)?.closest?.('.chord');
      if (from && from !== to) setHover(null);
    };
    const hide = () => setHover(null);
    document.addEventListener('mouseover', onOver);
    document.addEventListener('mouseout', onOut);
    window.addEventListener('scroll', hide, { passive: true });
    return () => {
      document.removeEventListener('mouseover', onOver);
      document.removeEventListener('mouseout', onOut);
      window.removeEventListener('scroll', hide);
    };
  }, [within]);

  if (!hover) return null;
  const view = chordView(hover.name, data, songId);
  const v = view?.list[view.index];
  const tuning = getTuning(data.settings.tuning);
  return (
    <div
      className="chord-hover"
      role="tooltip"
      style={{ left: hover.x, top: hover.y, width: CARD_W }}
      data-testid="chord-hover"
    >
      <strong>{hover.name}</strong>
      {v ? (
        <ChordDiagram voicing={v} strings={tuning.strings} leftHanded={data.settings.leftHanded} name={hover.name} />
      ) : (
        <span className="muted small">No chart for this chord</span>
      )}
    </div>
  );
}

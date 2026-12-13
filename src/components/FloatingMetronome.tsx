import { Minus, Plus, Square } from 'lucide-react';
import { setMetronomeBpm, stopMetronome, useMetronome } from '../lib/metronome';

/** A small metronome control that stays on screen while the song scrolls. */
export default function FloatingMetronome({ raised }: { raised?: boolean }) {
  const m = useMetronome();
  if (!m.running) return null;
  return (
    <div className={raised ? 'floating-metronome raised' : 'floating-metronome'} role="group" aria-label="Metronome (floating)">
      <span className={m.beat === 0 ? 'beat-light first on' : m.beat > 0 ? 'beat-light on' : 'beat-light'} aria-hidden />
      <button className="icon-button" aria-label="Slower" onClick={() => setMetronomeBpm(m.bpm - 1)}>
        <Minus size={16} aria-hidden />
      </button>
      <span className="floating-bpm">
        <strong>{m.bpm}</strong> BPM
      </span>
      <button className="icon-button" aria-label="Faster" onClick={() => setMetronomeBpm(m.bpm + 1)}>
        <Plus size={16} aria-hidden />
      </button>
      <button className="icon-button" aria-label="Stop metronome" onClick={stopMetronome}>
        <Square size={16} aria-hidden fill="currentColor" />
      </button>
    </div>
  );
}

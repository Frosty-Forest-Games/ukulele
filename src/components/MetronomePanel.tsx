import { useCallback, useEffect } from 'react';
import { Minus, Pause, Play, Plus } from 'lucide-react';
import {
  BPM_MAX,
  BPM_MIN,
  setMetronomeBeats,
  setMetronomeBpm,
  startMetronome,
  stopMetronome,
  useMetronome,
  useTapTempo,
} from '../lib/metronome';

interface Props {
  /** Song tempo and beats, used when starting from a song. */
  bpm?: number;
  beats?: number;
  compact?: boolean;
}

/** Metronome controls: start/stop, tempo, tap tempo, beats per bar, and the beat lights. */
export default function MetronomePanel({ bpm, beats, compact }: Props) {
  const m = useMetronome();
  const onTempo = useCallback((v: number) => setMetronomeBpm(v), []);
  const tap = useTapTempo(onTempo);

  // From a song: start with its tempo and time signature.
  useEffect(() => {
    if (!m.running) {
      if (bpm) setMetronomeBpm(bpm);
      if (beats) setMetronomeBeats(beats);
    }
    // Only when the song changes.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [bpm, beats]);
  // Leaving the page stops it.
  useEffect(() => () => stopMetronome(), []);

  return (
    <div className={compact ? 'metronome compact' : 'metronome'} role="group" aria-label="Metronome">
      <div className="beat-lights" aria-hidden>
        {Array.from({ length: m.beats }, (_, i) => (
          <span key={i} className={`beat-light${i === 0 ? ' first' : ''}${m.beat === i ? ' on' : ''}`} />
        ))}
      </div>
      <div className="metronome-row">
        <button
          className={m.running ? 'button metronome-go on' : 'button metronome-go'}
          onClick={() => (m.running ? stopMetronome() : startMetronome())}
        >
          {m.running ? <Pause size={18} aria-hidden /> : <Play size={18} aria-hidden />}
          {m.running ? 'Stop' : 'Start'}
        </button>
        <button className="icon-button" aria-label="Slower" onClick={() => setMetronomeBpm(m.bpm - 1)}>
          <Minus size={18} aria-hidden />
        </button>
        <span className="bpm" aria-live="polite">
          <strong data-testid="bpm">{m.bpm}</strong> BPM
        </span>
        <button className="icon-button" aria-label="Faster" onClick={() => setMetronomeBpm(m.bpm + 1)}>
          <Plus size={18} aria-hidden />
        </button>
        <button className="chip-button" onClick={tap}>
          Tap
        </button>
        <select aria-label="Beats per bar" value={m.beats} onChange={(e) => setMetronomeBeats(Number(e.target.value))}>
          {[2, 3, 4, 5, 6, 7, 9, 12].map((n) => (
            <option key={n} value={n}>
              {n} beats
            </option>
          ))}
        </select>
      </div>
      {!compact && (
        <input
          type="range"
          min={BPM_MIN}
          max={BPM_MAX}
          value={m.bpm}
          aria-label="Tempo"
          onChange={(e) => setMetronomeBpm(Number(e.target.value))}
        />
      )}
    </div>
  );
}

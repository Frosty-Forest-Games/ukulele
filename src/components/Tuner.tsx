import { useEffect, useRef, useState } from 'react';
import { ArrowDown, ArrowUp, Check, Mic, MicOff, RotateCcw, Volume2 } from 'lucide-react';
import headstock from '../../assets/tuner-headstock-web.webp';
import { detectPitch, median, noteName, readPitch, type TunerReading } from '../lib/pitch';
import { chime, strum } from '../lib/sound';
import { useDeviceData } from '../lib/store';
import { HOLD_MS, needleAngle, nextUntuned } from '../lib/tunerSteps';
import { getTuning } from '../lib/voicings';

const IN_TUNE_CENTS = 5;

// Where each peg's knob sits on the headstock picture (percent of its width and height),
// in string order G C E A. Following the strings from the nut: G goes to the lower-left
// peg, C to the upper-left, E to the upper-right and A to the lower-right.
const PEGS = [
  { x: 10, y: 52.5, side: 'left' },
  { x: 10, y: 25, side: 'left' },
  { x: 90, y: 25, side: 'right' },
  { x: 90, y: 52.5, side: 'right' },
] as const;

/** Microphone tuner: a dial, a ukulele head with its pegs, and each string ticked off once in tune. */
export default function Tuner() {
  const { settings } = useDeviceData();
  const tuning = getTuning(settings.tuning);
  const [on, setOn] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [reading, setReading] = useState<TunerReading | null>(null);
  const stopRef = useRef<() => void>(() => {});
  // The string picked by hand (null = the tuner finds the nearest string).
  const [picked, setPicked] = useState<number | null>(null);
  const pickedRef = useRef<number | null>(null);
  pickedRef.current = picked;
  // Strings ticked off as in tune, and how long the current one has been in tune.
  const [tuned, setTuned] = useState<boolean[]>(() => tuning.midi.map(() => false));
  const hold = useRef<{ string: number; since: number } | null>(null);

  useEffect(() => () => stopRef.current(), []);

  const inTune = !!reading && Math.abs(reading.cents) <= IN_TUNE_CENTS;

  // A string that stays in tune for a moment is ticked off, with a chime;
  // when tuning string by string, the tuner then moves on to the next one.
  useEffect(() => {
    if (!reading || !inTune) {
      hold.current = null;
      return;
    }
    const s = reading.stringIndex;
    if (tuned[s]) return;
    const now = performance.now();
    if (hold.current?.string !== s) {
      hold.current = { string: s, since: now };
      return;
    }
    if (now - hold.current.since < HOLD_MS) return;
    hold.current = null;
    const next = tuned.map((t, i) => t || i === s);
    setTuned(next);
    chime();
    navigator.vibrate?.(60);
    if (pickedRef.current !== null) setPicked(nextUntuned(next, s));
  }, [reading, inTune, tuned]);

  const start = async () => {
    setError(null);
    let stream: MediaStream;
    try {
      stream = await navigator.mediaDevices.getUserMedia({
        audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false },
      });
    } catch {
      setError(
        "The app can't use the microphone. Allow it when the browser asks; if you said no before, allow it in the browser's site settings (iPhone: Settings → Safari → Microphone).",
      );
      return;
    }
    const ctx = new AudioContext();
    await ctx.resume();
    const source = ctx.createMediaStreamSource(stream);
    const analyser = ctx.createAnalyser();
    analyser.fftSize = 4096;
    source.connect(analyser);
    const buf = new Float32Array(analyser.fftSize);
    const recent: number[] = [];
    let quiet = 0;
    let frame = 0;
    const loop = () => {
      analyser.getFloatTimeDomainData(buf);
      const hz = detectPitch(buf, ctx.sampleRate);
      if (hz) {
        quiet = 0;
        recent.push(hz);
        if (recent.length > 5) recent.shift();
        setReading(readPitch(median(recent), getTuning(settings.tuning).midi, pickedRef.current ?? undefined));
      } else if (++quiet > 40) {
        // About a second of quiet: clear the display.
        recent.length = 0;
        setReading(null);
      }
      frame = requestAnimationFrame(loop);
    };
    frame = requestAnimationFrame(loop);
    stopRef.current = () => {
      cancelAnimationFrame(frame);
      stream.getTracks().forEach((t) => t.stop());
      void ctx.close();
      setOn(false);
      setReading(null);
    };
    setOn(true);
  };

  const allDone = tuned.every(Boolean);
  const active = reading?.stringIndex ?? picked;
  const low = !!reading && !inTune && reading.cents < 0;
  const advice = !reading
    ? allDone
      ? 'All strings in tune. Have fun playing!'
      : on
        ? 'Play one string at a time.'
        : ''
    : inTune
      ? 'In tune ✓'
      : `${low ? 'Too low: tighten (tune up)' : 'Too high: loosen (tune down)'} to ${reading.target}${
          Math.abs(reading.cents) >= 100 ? ` (${Math.round(Math.abs(reading.cents) / 100)} half-steps away)` : ''
        }`;

  return (
    <div className="tuner">
      <p className="muted small">
        Tuning: {tuning.label} (change it in More → Settings). Start the tuner and play one string. It finds the string
        by itself; if a string is far out of tune, tap its peg to tune that one. Each string gets a ✓ once it stays in
        tune for a moment.
      </p>

      <div className={inTune ? 'tuner-display in-tune' : 'tuner-display'} aria-live="polite">
        <TunerDial cents={reading?.cents ?? null} inTune={inTune} />
        <div className="tuner-note" data-testid="tuner-note">
          {reading ? reading.note : '–'}
        </div>
        <p className="tuner-advice" data-testid="tuner-advice">
          {reading && !inTune && (
            <span className="tuner-cents">
              {reading.cents > 0 ? '+' : ''}
              {reading.cents} cents ·{' '}
            </span>
          )}
          {advice}
        </p>
      </div>

      <div className="tuner-head-wrap" role="radiogroup" aria-label="String to tune">
        <button className="chip-button tuner-auto" role="radio" aria-checked={picked === null} onClick={() => setPicked(null)}>
          Auto
        </button>
        <div className="tuner-head">
          <img src={headstock} alt="" draggable={false} />
          {tuning.midi.map((midi, i) => {
            const peg = PEGS[i] ?? PEGS[0];
            const isActive = active === i;
            const cls = ['tuner-peg', peg.side, isActive && 'active', isActive && inTune && 'in-tune', tuned[i] && 'done']
              .filter(Boolean)
              .join(' ');
            return (
              <button
                key={i}
                role="radio"
                aria-checked={picked === i}
                aria-label={`Tune the ${noteName(midi)} string`}
                className={cls}
                style={{ left: `${peg.x}%`, top: `${peg.y}%` }}
                onClick={() => setPicked(picked === i ? null : i)}
              >
                <span className="tuner-peg-name">{tuning.strings[i]}</span>
                {tuned[i] && <Check className="tuner-peg-tick" size={16} aria-label="in tune" strokeWidth={3} />}
                {isActive && reading && !inTune && (
                  <span className={`tuner-turn ${peg.side}`} aria-hidden>
                    {low ? <ArrowUp size={16} /> : <ArrowDown size={16} />}
                    {low ? 'Tighten' : 'Loosen'}
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </div>

      <div className="tuner-buttons">
        {on ? (
          <button className="chip-button" onClick={() => stopRef.current()}>
            <MicOff size={18} aria-hidden /> Stop tuner
          </button>
        ) : (
          <button className="button" onClick={() => void start()}>
            <Mic size={18} aria-hidden /> Start tuner
          </button>
        )}
        {tuned.some(Boolean) && (
          <button
            className="chip-button"
            onClick={() => {
              setTuned(tuning.midi.map(() => false));
              setPicked(null);
            }}
          >
            <RotateCcw size={16} aria-hidden /> Tune again
          </button>
        )}
      </div>
      {error && (
        <p className="error-text small" role="alert">
          {error}
        </p>
      )}

      <div className="tuner-strings" role="group" aria-label="Strings">
        <span className="muted small">Hear the notes:</span>
        {tuning.midi.map((midi, i) => (
          <button key={i} className="chip-button" aria-label={`Play ${noteName(midi)}`} onClick={() => strum([midi])}>
            <Volume2 size={14} aria-hidden /> {tuning.strings[i]}
          </button>
        ))}
      </div>
    </div>
  );
}

/** A half-circle dial from −50 to +50 cents, green in the middle. */
function TunerDial({ cents, inTune }: { cents: number | null; inTune: boolean }) {
  const R = 120;
  const cx = 150;
  const cy = 140;
  const point = (deg: number, r: number) => {
    const a = ((deg - 90) * Math.PI) / 180;
    return [cx + r * Math.cos(a), cy + r * Math.sin(a)];
  };
  const arc = (from: number, to: number, r: number) => {
    const [x1, y1] = point(from, r);
    const [x2, y2] = point(to, r);
    return `M ${x1} ${y1} A ${r} ${r} 0 0 1 ${x2} ${y2}`;
  };
  const ticks = [-50, -40, -30, -20, -10, 0, 10, 20, 30, 40, 50];
  const angle = cents === null ? 0 : needleAngle(cents);
  return (
    <svg className="tuner-dial" viewBox="0 0 300 160" aria-hidden>
      <path d={arc(-60, 60, R)} className="dial-track" />
      <path d={arc(-IN_TUNE_CENTS * 1.2, IN_TUNE_CENTS * 1.2, R)} className="dial-zone" />
      {ticks.map((c) => {
        const [x1, y1] = point(c * 1.2, R - (c % 50 === 0 ? 18 : 10));
        const [x2, y2] = point(c * 1.2, R);
        return <line key={c} x1={x1} y1={y1} x2={x2} y2={y2} className={c === 0 ? 'dial-tick zero' : 'dial-tick'} />;
      })}
      <text x={point(-60, R + 14)[0]} y={point(-60, R + 14)[1] + 4} className="dial-label" textAnchor="middle">
        ♭
      </text>
      <text x={point(60, R + 14)[0]} y={point(60, R + 14)[1] + 4} className="dial-label" textAnchor="middle">
        ♯
      </text>
      <g
        className={cents === null ? 'dial-needle idle' : inTune ? 'dial-needle in-tune' : 'dial-needle'}
        style={{ transform: `rotate(${angle}deg)`, transformOrigin: `${cx}px ${cy}px` }}
      >
        <line x1={cx} y1={cy} x2={cx} y2={cy - R + 6} />
        <circle cx={cx} cy={cy} r={7} />
      </g>
    </svg>
  );
}

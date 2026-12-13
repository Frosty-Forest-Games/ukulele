import { useEffect, useRef, useState } from 'react';
import { Mic, MicOff, Volume2 } from 'lucide-react';
import { detectPitch, median, noteName, readPitch, type TunerReading } from '../lib/pitch';
import { strum } from '../lib/sound';
import { useDeviceData } from '../lib/store';
import { getTuning } from '../lib/voicings';

const IN_TUNE_CENTS = 5;

/** Microphone tuner: the note you play, the nearest string, and a needle. */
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

  useEffect(() => () => stopRef.current(), []);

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

  const cents = reading ? Math.max(-50, Math.min(50, reading.cents)) : 0;
  const inTune = reading && Math.abs(reading.cents) <= IN_TUNE_CENTS;
  const advice = !reading
    ? on
      ? 'Play one string at a time.'
      : ''
    : inTune
      ? 'In tune ✓'
      : `${reading.cents < 0 ? 'Too low: tighten (tune up)' : 'Too high: loosen (tune down)'} to ${reading.target}${
          Math.abs(reading.cents) >= 100 ? ` (${Math.round(Math.abs(reading.cents) / 100)} half-steps away)` : ''
        }`;

  return (
    <div className="tuner">
      <p className="muted small">
        Tuning: {tuning.label}. Change it in More → Settings. The tuner finds the string you play (Auto); if a
        string is far out of tune, pick it yourself. Tap a string below to hear its note.
      </p>
      <div className="segmented tuner-pick" role="radiogroup" aria-label="String to tune">
        <button role="radio" aria-checked={picked === null} onClick={() => setPicked(null)}>
          Auto
        </button>
        {tuning.strings.map((name, i) => (
          <button key={i} role="radio" aria-checked={picked === i} aria-label={`Tune the ${noteName(tuning.midi[i])} string`} onClick={() => setPicked(i)}>
            {name}
          </button>
        ))}
      </div>
      <div className="tuner-strings" role="group" aria-label="Strings">
        {tuning.midi.map((midi, i) => (
          <button
            key={i}
            className={reading?.stringIndex === i ? (inTune ? 'tuner-string near in-tune' : 'tuner-string near') : 'tuner-string'}
            aria-label={`Play ${noteName(midi)}`}
            onClick={() => strum([midi])}
          >
            <span className="tuner-string-name">{tuning.strings[i]}</span>
            <span className="muted small">{noteName(midi)}</span>
            <Volume2 size={14} aria-hidden />
          </button>
        ))}
      </div>

      <div className={inTune ? 'tuner-display in-tune' : 'tuner-display'} aria-live="polite">
        <div className="tuner-note" data-testid="tuner-note">
          {reading ? reading.note : '–'}
        </div>
        <div className="tuner-meter" aria-hidden>
          <span className="tuner-scale low">−50</span>
          <span className="tuner-center" />
          <span className="tuner-needle" style={{ left: `${50 + cents}%` }} />
          <span className="tuner-scale high">+50</span>
        </div>
        <p className="tuner-advice" data-testid="tuner-advice">
          {reading && !inTune && <span className="tuner-cents">{reading.cents > 0 ? '+' : ''}{reading.cents} cents · </span>}
          {advice}
        </p>
      </div>

      {on ? (
        <button className="chip-button" onClick={() => stopRef.current()}>
          <MicOff size={18} aria-hidden /> Stop tuner
        </button>
      ) : (
        <button className="button" onClick={() => void start()}>
          <Mic size={18} aria-hidden /> Start tuner
        </button>
      )}
      {error && (
        <p className="error-text small" role="alert">
          {error}
        </p>
      )}
    </div>
  );
}

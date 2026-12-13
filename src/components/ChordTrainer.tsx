import { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowLeftRight, Play, Trophy } from 'lucide-react';
import { chordView } from '../lib/chordPrefs';
import { useLibrary } from '../lib/library';
import { addPractice } from '../lib/practiceLog';
import { strum } from '../lib/sound';
import { statusOf, useDeviceData, type DeviceData } from '../lib/store';
import {
  STARTER_PAIRS,
  TRAINER_SECONDS,
  changesInSongs,
  pairKey,
  pairStats,
  saveTrainerRun,
  splitPair,
} from '../lib/trainer';
import { getTuning, voicingPitches } from '../lib/voicings';
import ChordDiagram from './ChordDiagram';

type Stage = 'setup' | 'running' | 'done';

/** Pick two chords, then count clean changes between them for one minute. */
export default function ChordTrainer() {
  const data = useDeviceData();
  const { songs } = useLibrary();
  const [a, setA] = useState('C');
  const [b, setB] = useState('Am');
  const [stage, setStage] = useState<Stage>('setup');
  const [count, setCount] = useState(0);
  const [endsAt, setEndsAt] = useState(0);
  const [now, setNow] = useState(Date.now());
  const [result, setResult] = useState<{ count: number; best: number } | null>(null);
  const countRef = useRef(0);
  const tapRef = useRef<HTMLButtonElement>(null);

  const stats = pairStats(data.trainer);
  const statsFor = (x: string, y: string) => stats.find((s) => s.pair === pairKey(x, y));
  const current = statsFor(a.trim(), b.trim());
  const learning = useMemo(
    () => changesInSongs(songs.filter((s) => statusOf(data.songs[s.id]) === 'learning')),
    [songs, data.songs],
  );

  const okA = playable(a, data);
  const okB = playable(b, data);
  const canStart = okA && okB && a.trim() !== b.trim();

  const finish = () => {
    const bestBefore = current?.best ?? 0;
    saveTrainerRun(a.trim(), b.trim(), countRef.current);
    addPractice('_', TRAINER_SECONDS);
    setResult({ count: countRef.current, best: bestBefore });
    setStage('done');
  };
  const finishRef = useRef(finish);
  finishRef.current = finish;

  useEffect(() => {
    if (stage !== 'running') return;
    const id = setInterval(() => {
      const t = Date.now();
      setNow(t);
      if (t >= endsAt) finishRef.current();
    }, 200);
    const onKey = (e: KeyboardEvent) => {
      if (e.key === ' ' || e.key === 'Enter') {
        e.preventDefault();
        tap();
      }
    };
    document.addEventListener('keydown', onKey);
    tapRef.current?.focus();
    return () => {
      clearInterval(id);
      document.removeEventListener('keydown', onKey);
    };
  }, [stage, endsAt]);

  const start = () => {
    countRef.current = 0;
    setCount(0);
    const t = Date.now();
    setNow(t);
    setEndsAt(t + TRAINER_SECONDS * 1000);
    setStage('running');
  };
  const tap = () => {
    countRef.current += 1;
    setCount(countRef.current);
  };
  const choose = (x: string, y: string) => {
    setA(x);
    setB(y);
    setStage('setup');
  };

  const left = Math.max(0, Math.ceil((endsAt - now) / 1000));
  // Which chord to change to next: even counts mean "go to the second chord".
  const target = count % 2 === 0 ? 1 : 0;

  return (
    <div className="trainer">
      {stage === 'setup' && (
        <>
          <p className="muted small">
            Pick two chords. For one minute, change between them; tap the big button each time you land a clean change.
          </p>
          <div className="trainer-pick">
            <label>
              First chord
              <input value={a} onChange={(e) => setA(e.target.value)} aria-invalid={!okA} autoCapitalize="none" />
            </label>
            <button
              className="icon-button"
              aria-label="Swap the chords"
              onClick={() => {
                setA(b);
                setB(a);
              }}
            >
              <ArrowLeftRight size={20} aria-hidden />
            </button>
            <label>
              Second chord
              <input value={b} onChange={(e) => setB(e.target.value)} aria-invalid={!okB} autoCapitalize="none" />
            </label>
          </div>
          {(!okA || !okB) && <p className="error-text small">The app can't show a shape for one of these chords.</p>}
          {okA && okB && a.trim() === b.trim() && <p className="error-text small">Pick two different chords.</p>}
        </>
      )}

      <div className="trainer-charts">
        {[a, b].map((name, i) => (
          <Chart key={i} name={name.trim()} data={data} next={stage === 'running' && i === target} />
        ))}
      </div>

      {stage === 'setup' && (
        <>
          <div className="trainer-start">
            <button className="button" onClick={start} disabled={!canStart}>
              <Play size={18} aria-hidden /> Start 1 minute
            </button>
            {current && (
              <span className="muted small">
                Best {current.best}, last time {current.last}
              </span>
            )}
          </div>
          {learning.length > 0 && <PairChips title="From songs you're learning" pairs={learning} onPick={choose} />}
          <PairChips title="Good pairs to start with" pairs={STARTER_PAIRS} onPick={choose} />
          {stats.length > 0 && (
            <>
              <h3>Your pairs</h3>
              <ul className="trainer-history">
                {stats.map((s) => {
                  const [x, y] = splitPair(s.pair);
                  const top = Math.max(...s.history.map((h) => h.count), 1);
                  return (
                    <li key={s.pair}>
                      <button className="link-button" onClick={() => choose(x, y)}>
                        {x} ↔ {y}
                      </button>
                      <span className="spark" aria-hidden>
                        {s.history.slice(-12).map((h) => (
                          <span key={h.at} style={{ height: `${Math.max(8, (h.count / top) * 100)}%` }} />
                        ))}
                      </span>
                      <span className="muted small">
                        best {s.best} · last {s.last}
                      </span>
                    </li>
                  );
                })}
              </ul>
            </>
          )}
        </>
      )}

      {stage === 'running' && (
        <div className="trainer-run">
          <p className="trainer-time" aria-live="off">
            <span data-testid="trainer-left">{left}</span> s left
          </p>
          <button ref={tapRef} className="trainer-tap" onClick={tap}>
            <span data-testid="trainer-count">{count}</span>
            <span className="small">Tap for each clean change (or press Space)</span>
          </button>
          <button className="link-button" onClick={() => setStage('setup')}>
            Cancel (don't save)
          </button>
        </div>
      )}

      {stage === 'done' && result && (
        <div className="trainer-done" role="status">
          <p className="trainer-result">
            <strong>{result.count}</strong> clean changes in a minute
          </p>
          {result.count > result.best && result.best > 0 && (
            <p className="trainer-best">
              <Trophy size={18} aria-hidden /> New best! (was {result.best})
            </p>
          )}
          {result.count <= result.best && <p className="muted">Your best is {result.best}.</p>}
          {result.best === 0 && <p className="muted">First try saved. Come back tomorrow and beat it.</p>}
          <div className="trainer-start">
            <button className="button" onClick={start}>
              <Play size={18} aria-hidden /> Again
            </button>
            <button className="chip-button" onClick={() => setStage('setup')}>
              Other chords
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

function playable(name: string, data: DeviceData) {
  const view = chordView(name.trim(), data);
  return !!view && view.list.length > 0;
}

function Chart({ name, data, next }: { name: string; data: DeviceData; next: boolean }) {
  const view = chordView(name, data);
  const tuning = getTuning(data.settings.tuning);
  const v = view?.list[view.index];
  return (
    <div className={`trainer-chart${next ? ' next' : ''}`}>
      <div className="trainer-chart-name">{name || '–'}</div>
      {v ? (
        <>
          <ChordDiagram voicing={v} strings={tuning.strings} leftHanded={data.settings.leftHanded} name={name} />
          <button className="chip-button" onClick={() => strum(voicingPitches(v, tuning.id))} aria-label={`Play ${name}`}>
            <Play size={14} aria-hidden /> Hear it
          </button>
        </>
      ) : (
        <div className="trainer-chart-empty muted">?</div>
      )}
    </div>
  );
}

function PairChips({
  title,
  pairs,
  onPick,
}: {
  title: string;
  pairs: [string, string][];
  onPick: (a: string, b: string) => void;
}) {
  return (
    <div className="trainer-pairs">
      <h3>{title}</h3>
      <div className="chip-wrap" role="group" aria-label={title}>
        {pairs.map(([x, y]) => (
          <button key={x + y} className="chip" onClick={() => onPick(x, y)}>
            {x} ↔ {y}
          </button>
        ))}
      </div>
    </div>
  );
}

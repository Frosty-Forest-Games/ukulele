// "What chord is this?": put dots where your fingers were, get the chord's name.
import { useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { ChevronDown, ChevronUp, Play, RotateCcw } from 'lucide-react';
import { identify, type ChordMatch } from '../lib/identify';
import { addOwnChord, freeName, ownWithShape } from '../lib/ownChords';
import { strum } from '../lib/sound';
import { useDeviceData } from '../lib/store';
import { NECK_FRETS, getTuning, readShape, voicingFromFrets, voicingId, voicingPitches } from '../lib/voicings';
import { askOwnName } from './OwnChords';

const WINDOW = 5; // frets on screen at once
const STEP = 3; // frets per press of Higher/Lower
const LAST_START = NECK_FRETS - WINDOW + 1;
const MARKERS = [3, 5, 7, 10, 12, 15];

export default function IdentifyChord() {
  const [params, setParams] = useSearchParams();
  const data = useDeviceData();
  const { tuning, leftHanded } = data.settings;
  const { strings } = getTuning(tuning);
  // The dots live in the address, so Back from Find brings them back.
  const frets = readShape(params.get('shape')) ?? strings.map(() => 0);
  const done = params.get('done') === '1';
  const firstDot = Math.min(...frets.filter((f) => f > 0), NECK_FRETS);
  const highest = Math.max(...frets);
  const [start, setStart] = useState(highest > WINDOW ? Math.min(firstDot, LAST_START) : 1);

  const resultRef = useRef<HTMLDivElement>(null);

  const update = (next: number[], show = false) => {
    const p = new URLSearchParams(params);
    p.set('shape', voicingId(next));
    if (show) p.set('done', '1');
    else p.delete('done');
    setParams(p, { replace: true });
  };
  const setString = (i: number, fret: number) => update(frets.map((f, k) => (k === i ? fret : f)));

  const order = strings.map((_, i) => i);
  if (leftHanded) order.reverse();
  const rows = Array.from({ length: WINDOW }, (_, r) => start + r);
  const where = (f: number) => (f < 0 ? 'muted' : f === 0 ? 'open' : `fret ${f}`);
  const untouched = frets.every((f) => f === 0);

  return (
    <div className="identify">
      <p>
        Tap where your fingers were, then tap <strong>Identify</strong>.
      </p>
      <div className="identify-layout">
        <div>
          <div className="neck-wrap">
            <div className="neck" role="group" aria-label="Ukulele neck">
              <span className="neck-corner" />
              {order.map((i) => (
                <button
                  key={`top${i}`}
                  className="neck-top"
                  aria-label={`${strings[i]} string: ${where(frets[i])}. ${frets[i] < 0 ? 'Tap to leave it open' : 'Tap to mute it'}`}
                  onClick={() => setString(i, frets[i] < 0 ? 0 : -1)}
                >
                  {frets[i] < 0 ? '×' : frets[i] === 0 ? '○' : ''}
                </button>
              ))}
              {rows.map((fret) => (
                <Row key={fret} fret={fret} nut={fret === 1}>
                  {order.map((i) => (
                    <button
                      key={i}
                      className={frets[i] < 0 ? 'neck-cell muted-string' : 'neck-cell'}
                      aria-label={`${strings[i]} string, fret ${fret}`}
                      aria-pressed={frets[i] === fret}
                      onClick={() => setString(i, frets[i] === fret ? 0 : fret)}
                    >
                      {frets[i] === fret && <span className="neck-dot" />}
                    </button>
                  ))}
                </Row>
              ))}
              <span className="neck-corner" />
              {order.map((i) => (
                <span key={`n${i}`} className="neck-name">
                  {strings[i]}
                </span>
              ))}
            </div>
          </div>
          <div className="neck-move">
            <button className="chip-button" disabled={start === 1} onClick={() => setStart(Math.max(1, start - STEP))}>
              <ChevronUp size={16} aria-hidden /> Lower frets
            </button>
            <button
              className="chip-button"
              disabled={start === LAST_START}
              onClick={() => setStart(Math.min(LAST_START, start + STEP))}
            >
              <ChevronDown size={16} aria-hidden /> Higher frets
            </button>
          </div>
        </div>

        <div className="identify-side">
          <div className="identify-actions">
            <button
              className="button"
              onClick={() => {
                update(frets, true);
                // On a phone the answer appears below the screen: bring it into view.
                requestAnimationFrame(() => resultRef.current?.scrollIntoView({ block: 'nearest' }));
              }}
            >
              Identify
            </button>
            <button className="chip-button" onClick={() => strum(voicingPitches(voicingFromFrets(frets), tuning))}>
              <Play size={16} aria-hidden /> Hear it
            </button>
            {!untouched && (
              <button
                className="chip-button"
                onClick={() => {
                  update(strings.map(() => 0));
                  setStart(1);
                }}
              >
                <RotateCcw size={16} aria-hidden /> Clear
              </button>
            )}
          </div>
          {done && (
            <div ref={resultRef} className="identify-result-wrap">
              <Result frets={frets} />
            </div>
          )}
          <p className="identify-shape" aria-live="polite" data-testid="identify-shape">
            {order.map((i) => `${strings[i]} ${where(frets[i])}`).join(' · ')}
          </p>
          <p className="muted small">
            Tap a dot again to remove it. A string without a dot is played open (○). Tap the ○ above a string to mute it (×).
          </p>
        </div>
      </div>
    </div>
  );
}

function Row({ fret, nut, children }: { fret: number; nut: boolean; children: React.ReactNode }) {
  return (
    <div className={nut ? 'neck-row nut' : 'neck-row'}>
      <span className={MARKERS.includes(fret) ? 'neck-fret marked' : 'neck-fret'}>{fret}</span>
      {children}
    </div>
  );
}

const findLink = (name: string, frets?: number[]) =>
  `/chords?c=${encodeURIComponent(name)}${frets ? `&shape=${voicingId(frets)}` : ''}`;

function Missing({ match }: { match: ChordMatch }) {
  if (!match.missing.length) return null;
  return (
    <>
      {' '}
      (without its {match.missing.join(' and ')}: that note is often left out)
    </>
  );
}

function Result({ frets }: { frets: number[] }) {
  const data = useDeviceData();
  const { tuning } = data.settings;
  const r = identify(frets, tuning);

  if (r.kind === 'silent') {
    return (
      <div className="card identify-result" role="status">
        <p>All strings are muted, so there is nothing to name.</p>
      </div>
    );
  }

  if (r.kind === 'chord') {
    const [first, ...others] = r.matches;
    return (
      <div className="card identify-result" role="status">
        <h2 data-testid="identified">{first.name}</h2>
        <p>
          Notes: {r.notes.join(' ')}
          <Missing match={first} />
        </p>
        <Link className="button" to={findLink(first.name, frets)}>
          Open in Find
        </Link>
        {others.length > 0 && (
          <>
            <h3>Also called</h3>
            <p className="muted small">The same notes can have more than one correct name. Tap one to open it in Find.</p>
            <div className="chip-wrap">
              {others.map((m) => (
                <Link key={m.name} className="chip" to={findLink(m.name, frets)}>
                  {m.name}
                </Link>
              ))}
            </div>
          </>
        )}
      </div>
    );
  }

  const single = r.notes.length === 1;
  return (
    <div className="card identify-result" role="status">
      {r.kind === 'added' ? (
        <>
          <h2 data-testid="identified">
            {r.base.name} with an added {r.added}
          </h2>
          <p>
            Notes: {r.notes.join(' ')}
            <Missing match={r.base} />
          </p>
          <p className="muted small">
            This isn't a standard chord. It is closest to <Link to={findLink(r.base.name)}>{r.base.name}</Link>.
          </p>
        </>
      ) : (
        <>
          <h2 data-testid="identified">{single ? `Only one note: ${r.notes[0]}` : `Notes: ${r.notes.join(' ')}`}</h2>
          <p>
            {single ? 'A chord needs at least two different notes.' : "This isn't a standard chord."} The nearest chord the app
            knows is <Link to={findLink(r.nearest.name)}>{r.nearest.name}</Link> ({r.nearest.notes.join(' ')}).
          </p>
        </>
      )}
      <SaveOwn frets={frets} suggestion={r.suggestion} />
    </div>
  );
}

function SaveOwn({ frets, suggestion }: { frets: number[]; suggestion: string }) {
  const data = useDeviceData();
  const { tuning } = data.settings;
  const saved = ownWithShape(frets, tuning, data);
  if (saved) {
    return (
      <p>
        You saved this shape as <strong>{saved.name}</strong>. <Link to="/chords?tab=mine">See it in My chords</Link>
      </p>
    );
  }
  return (
    <button
      className="button"
      onClick={async () => {
        const name = await askOwnName('Name this chord. Keep this name or type your own:', freeName(suggestion, data));
        if (name) addOwnChord({ name, tuning, frets });
      }}
    >
      Save to My chords
    </button>
  );
}

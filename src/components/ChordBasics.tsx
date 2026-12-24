// The Basics tab: one page of short lessons, easy to jump between.
import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Play } from 'lucide-react';
import { PICK_PATTERNS, PROGRESSIONS, TYPE_HELP, chordsInKey, keyLabels } from '../lib/basics';
import { chordView } from '../lib/chordPrefs';
import { playSteps, strum } from '../lib/sound';
import { useDeviceData, type DeviceData } from '../lib/store';
import { MAX_FRET, getTuning, voicingPitches } from '../lib/voicings';
import ChordDiagram from './ChordDiagram';
import InstrumentSettings from './InstrumentSettings';

const PARTS = [
  { id: 'strum', label: 'Strumming', Body: Strumming },
  { id: 'tabs', label: 'Reading tabs', Body: TabGuide },
  { id: 'names', label: 'Chord names', title: 'Chord names explained', Body: ChordNames },
  { id: 'together', label: 'Chords that go together', Body: GoTogether },
  { id: 'neck', label: 'Notes on the neck', Body: NeckNotes },
  { id: 'picking', label: 'Fingerpicking', title: 'Fingerpicking patterns', Body: Fingerpicking },
] as const;

export default function ChordBasics({ part }: { part: string | null }) {
  const jump = useCallback((id: string) => {
    document.getElementById(`basics-${id}`)?.scrollIntoView({ block: 'start' });
  }, []);
  useEffect(() => {
    if (part) jump(part);
  }, [part, jump]);

  return (
    <>
      <nav className="basics-jump" aria-label="Jump to">
        {PARTS.map((p) => (
          <button key={p.id} className="chip" onClick={() => jump(p.id)}>
            {p.label}
          </button>
        ))}
      </nav>
      {PARTS.map((p) => (
        <section key={p.id} id={`basics-${p.id}`} className="basics-part" aria-label={p.label}>
          <h2 className="basics-title">{'title' in p ? p.title : p.label}</h2>
          <p.Body />
        </section>
      ))}
    </>
  );
}

/** The notes of a chord as the owner plays it (their preferred version). */
function pitchesOf(name: string, data: DeviceData): number[] {
  const view = chordView(name, data);
  const v = view?.list[view.index];
  return v ? voicingPitches(v, data.settings.tuning) : [];
}

// Strumming patterns: each slot is a down strum (D), up strum (U), or a miss (-)
// where the hand still moves but doesn't touch the strings.
const PATTERNS: { name: string; time: string; beats: string[]; slots: string; note: string }[] = [
  {
    name: 'All downs',
    time: '4/4',
    beats: ['1', '2', '3', '4'],
    slots: 'DDDD',
    note: 'The first strum to learn. One down strum on each beat.',
  },
  {
    name: 'Down-up',
    time: '4/4',
    beats: ['1', '&', '2', '&', '3', '&', '4', '&'],
    slots: 'DUDUDUDU',
    note: 'Down on the beat, up in between. Keep the hand moving like a pendulum.',
  },
  {
    name: 'Island strum',
    time: '4/4',
    beats: ['1', '&', '2', '&', '3', '&', '4', '&'],
    slots: 'D-DU-UDU',
    note: 'The classic ukulele strum (written D-DU-UDU). Fits most pop and folk songs.',
  },
  {
    name: 'Folk',
    time: '4/4',
    beats: ['1', '&', '2', '&', '3', '&', '4', '&'],
    slots: 'D-DUD-DU',
    note: 'Simple and steady (written D-DU D-DU).',
  },
  {
    name: 'Waltz',
    time: '3/4',
    beats: ['1', '&', '2', '&', '3', '&'],
    slots: 'D-DUDU',
    note: 'For songs in 3/4 time: a strong first beat, then two lighter ones.',
  },
  {
    name: 'Off-beat (reggae)',
    time: '4/4',
    beats: ['1', '&', '2', '&', '3', '&', '4', '&'],
    slots: '-U-U-U-U',
    note: 'Only the "&"s: short, choppy up strums between the beats.',
  },
];

function Strumming() {
  return (
    <>
      <p>
        <strong>↓ D</strong> = strum down (towards the floor), <strong>↑ U</strong> = strum up,{' '}
        <strong>·</strong> = keep the hand moving but miss the strings. Count the numbers out loud while you play.
      </p>
      <ul className="patterns">
        {PATTERNS.map((p) => (
          <li key={p.name} className="card">
            <h3>
              {p.name} <span className="muted small">{p.time}</span>
            </h3>
            <div className="pattern" style={{ gridTemplateColumns: `repeat(${p.slots.length}, 1fr)` }}>
              {[...p.slots].map((s, i) => (
                <span key={i} className={`slot slot-${s === '-' ? 'miss' : s.toLowerCase()}`} aria-label={s === 'D' ? 'down' : s === 'U' ? 'up' : 'miss'}>
                  {s === 'D' ? '↓' : s === 'U' ? '↑' : '·'}
                </span>
              ))}
              {p.beats.map((b, i) => (
                <span key={`b${i}`} className={b === '&' ? 'beat and' : 'beat'}>
                  {b}
                </span>
              ))}
            </div>
            <p className="muted small">{p.note}</p>
          </li>
        ))}
      </ul>
    </>
  );
}

function TabGuide() {
  return (
    <div className="tab-guide">
      <p>
        A <strong>tab</strong> shows exactly which string and fret to play, one note at a time. It's used for melodies,
        intros and solos.
      </p>
      <pre className="tab">{`A|-----0---3---|
E|---0---------|
C|-0-----------|
G|-------------|`}</pre>
      <ul>
        <li>
          Each line is a <strong>string</strong>. The top line is the A string (the one nearest the floor), the bottom
          line is the G string.
        </li>
        <li>
          Each number is a <strong>fret</strong>: <strong>0</strong> means play the string open, <strong>3</strong>{' '}
          means press it at the 3rd fret.
        </li>
        <li>
          Read from <strong>left to right</strong>. The example plays: C string open, E string open, A string open, then
          A string at the 3rd fret.
        </li>
        <li>Numbers stacked on top of each other are played together, like a chord.</li>
        <li>
          Other signs you may see: <strong>h</strong> = hammer-on, <strong>p</strong> = pull-off, <strong>/</strong> and{' '}
          <strong>{'\\'}</strong> = slide up or down, <strong>x</strong> = muted.
        </li>
        <li>Tabs don't show rhythm well: listen to the song to hear how long each note lasts.</li>
      </ul>
    </div>
  );
}

function ChordNames() {
  const data = useDeviceData();
  return (
    <>
      <p>
        The <strong>letter</strong> is the note the chord is built on, its root. <strong>#</strong> (sharp) means one fret
        higher and <strong>b</strong> (flat) one fret lower. What comes <strong>after the letter</strong> tells you the kind
        of chord. Tap to hear each one, all built on C so you can compare.
      </p>
      <ul className="type-help">
        {TYPE_HELP.map((t) => (
          <li key={t.id}>
            <button className="chip-button" onClick={() => strum(pitchesOf(`C${t.id}`, data))} aria-label={`Hear C${t.id}`}>
              <Play size={16} aria-hidden /> C{t.id}
            </button>
            <div>
              <strong>{t.feel}</strong>
              <p className="small">
                {t.what} <span className="muted">Say "{t.say}".</span>
              </p>
            </div>
          </li>
        ))}
      </ul>
      <h3>Other things you may see</h3>
      <ul>
        <li>
          <strong>C/G</strong>: a C chord with G as its lowest note. On the ukulele you can simply play C.
        </li>
        <li>
          <strong>Bigger numbers</strong> (9, 11, 13): more notes added on top. If one is too hard, play the 7 chord instead.
        </li>
        <li>
          <strong>N.C.</strong>: "no chord". Stop playing for a moment.
        </li>
      </ul>
    </>
  );
}

function GoTogether() {
  const data = useDeviceData();
  const tuning = getTuning(data.settings.tuning);
  const [root, setRoot] = useState(0);
  const [minor, setMinor] = useState(false);
  const keys = keyLabels(minor);
  const chords = chordsInKey(root, minor);
  const byNumeral = (n: string) => chords.find((c) => c.numeral === n)!.name;

  return (
    <>
      <p>Chords from the same key sound good together, in almost any order. Pick a key:</p>
      <div className="chip-wrap" role="group" aria-label="Major or minor">
        <button className="chip" aria-pressed={!minor} onClick={() => setMinor(false)}>
          Major (happier)
        </button>
        <button className="chip" aria-pressed={minor} onClick={() => setMinor(true)}>
          Minor (sadder)
        </button>
      </div>
      <div className="picker chord-picker" role="group" aria-label="Key">
        {keys.map((k, i) => (
          <button key={k} className="pick" aria-pressed={i === root} onClick={() => setRoot(i)}>
            {k}
          </button>
        ))}
      </div>

      <h3>Chords in the key of {keys[root]}</h3>
      <ul className="chord-grid" aria-label={`Chords in the key of ${keys[root]}`}>
        {chords.map((c) => {
          const view = chordView(c.name, data)!;
          const v = view.list[view.index];
          return (
            <li key={c.numeral}>
              <button className="chord-card" aria-label={`Hear ${c.name}`} onClick={() => strum(pitchesOf(c.name, data))}>
                <span className="chord-card-name">{c.name}</span>
                <span className="muted small">{c.numeral}</span>
                {v && <ChordDiagram voicing={v} strings={tuning.strings} leftHanded={data.settings.leftHanded} />}
              </button>
            </li>
          );
        })}
      </ul>
      <p className="muted small">
        Tap a chord to hear it. The Roman numerals count the chords of the key: capitals are major, small letters are minor,
        ° is diminished.
      </p>

      <h3>Common progressions</h3>
      <ul className="progressions">
        {PROGRESSIONS.filter((p) => p.minor === minor).map((p) => {
          const names = p.numerals.map(byNumeral);
          return (
            <li key={p.numerals.join()} className="card">
              <div>
                <strong className="progression-chords">{names.join(' – ')}</strong>{' '}
                <span className="muted small">{p.numerals.join(' – ')}</span>
                <p className="muted small">{p.note}</p>
              </div>
              <button
                className="chip-button"
                aria-label={`Hear ${names.join(' ')}`}
                onClick={() => playSteps(names.map((n) => pitchesOf(n, data)), 1)}
              >
                <Play size={16} aria-hidden /> Hear it
              </button>
            </li>
          );
        })}
      </ul>
    </>
  );
}

const NOTE_LABELS = ['C', 'C#/Db', 'D', 'D#/Eb', 'E', 'F', 'F#/Gb', 'G', 'G#/Ab', 'A', 'A#/Bb', 'B'];

function NeckNotes() {
  const { settings } = useDeviceData();
  const tuning = getTuning(settings.tuning);
  const [picked, setPicked] = useState<number | null>(null);
  const order = tuning.strings.map((_, i) => i);
  if (settings.leftHanded) order.reverse();

  return (
    <>
      <p>
        Which note you get at each fret of every string. Tap a note to hear it and to see everywhere else it is. After fret{' '}
        {MAX_FRET} it all starts again.
      </p>
      <InstrumentSettings />
      <table className="neck-notes">
        <thead>
          <tr>
            <th scope="col">Fret</th>
            {order.map((i) => (
              <th key={i} scope="col">
                {tuning.strings[i]} <span className="visually-hidden">string</span>
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {Array.from({ length: MAX_FRET + 1 }, (_, fret) => (
            <tr key={fret} className={fret === 0 ? 'open-row' : undefined}>
              <th scope="row">{fret === 0 ? 'open' : fret}</th>
              {order.map((i) => {
                const pitch = tuning.midi[i] + fret;
                const label = NOTE_LABELS[pitch % 12];
                return (
                  <td key={i}>
                    <button
                      className={label.length > 1 ? 'note sharp' : 'note'}
                      aria-pressed={picked === pitch % 12}
                      onClick={() => {
                        setPicked(picked === pitch % 12 ? null : pitch % 12);
                        strum([pitch]);
                      }}
                    >
                      {label}
                    </button>
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
    </>
  );
}

function Fingerpicking() {
  const data = useDeviceData();
  const { strings } = getTuning(data.settings.tuning);
  const c = pitchesOf('C', data);
  return (
    <>
      <p>
        Hold any chord and pluck one string at a time. The letters are the <strong>strings</strong>. Use your{' '}
        <strong>thumb</strong> for {strings[0]} and {strings[1]}, your <strong>index finger</strong> for {strings[2]} and your{' '}
        <strong>middle finger</strong> for {strings[3]}. Two letters on top of each other are plucked together.
      </p>
      <ul className="patterns">
        {PICK_PATTERNS.map((p) => (
          <li key={p.name} className="card">
            <h3>
              {p.name} <span className="muted small">{p.time}</span>
            </h3>
            <div className="pattern" style={{ gridTemplateColumns: `repeat(${p.steps.length}, 1fr)` }}>
              {p.steps.map((step, i) => (
                <span key={i} className={step.every((s) => s < 2) ? 'slot pick-slot slot-d' : 'slot pick-slot slot-u'}>
                  {[...step].reverse().map((s) => (
                    <span key={s} className={s < 2 ? 'slot-d' : 'slot-u'}>
                      {strings[s]}
                    </span>
                  ))}
                </span>
              ))}
              {p.beats.map((b, i) => (
                <span key={`b${i}`} className={b === '&' ? 'beat and' : 'beat'}>
                  {b}
                </span>
              ))}
            </div>
            <p className="muted small">{p.note}</p>
            <button
              className="chip-button"
              aria-label={`Hear ${p.name}`}
              onClick={() => {
                const once = p.steps.map((step) => step.flatMap((s) => (c[s] === undefined ? [] : [c[s]])));
                playSteps([...once, ...once], p.steps.length > 4 ? 0.3 : 0.6, 0);
              }}
            >
              <Play size={16} aria-hidden /> Hear it on a C chord
            </button>
          </li>
        ))}
      </ul>
      <p className="muted small">
        Thumb strings are in one color and finger strings in the other. More strumming and picking comes with practice: try
        them with the <Link to="/practice?tab=metronome">metronome</Link>.
      </p>
    </>
  );
}

import { useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Check, Play, Star, X } from 'lucide-react';
import ChordDiagram from '../components/ChordDiagram';
import { chordView, isMyChord, setPreferred, toggleMyChord } from '../lib/chordPrefs';
import {
  CHORD_TYPES,
  MAIN_TYPE_COUNT,
  ROOT_LABELS,
  chordName,
  parseChordName,
  spellChord,
} from '../lib/chordTheory';
import { useLibrary } from '../lib/library';
import { filterSongs } from '../lib/search';
import { strum } from '../lib/sound';
import { updateSettings, useDeviceData } from '../lib/store';
import { TUNINGS, getTuning, voicingPitches, type TuningId } from '../lib/voicings';

// How each root is usually written: C#, Eb, F#, Ab, Bb.
const USUAL_FLAT = [false, false, false, true, false, false, false, false, true, false, true, false];
const nameFor = (root: number, typeId: string) => chordName(root, typeId, USUAL_FLAT[root]);

const TABS = [
  { id: 'find', label: 'Find a chord' },
  { id: 'mine', label: 'My chords' },
  { id: 'strum', label: 'Strumming' },
  { id: 'tabs', label: 'Reading tabs' },
] as const;

type TabId = (typeof TABS)[number]['id'];

export default function ChordsPage() {
  const [params, setParams] = useSearchParams();
  const tab = (TABS.find((t) => t.id === params.get('tab'))?.id ?? 'find') as TabId;
  const setTab = (id: TabId) => {
    const next = new URLSearchParams(params);
    if (id === 'find') next.delete('tab');
    else next.set('tab', id);
    setParams(next, { replace: true });
  };

  return (
    <div className="page">
      <h1>Chords</h1>
      <div className="chip-row" role="tablist" aria-label="Chords sections">
        {TABS.map((t) => (
          <button key={t.id} role="tab" className="chip" aria-selected={tab === t.id} onClick={() => setTab(t.id)}>
            {t.label}
          </button>
        ))}
      </div>
      {(tab === 'find' || tab === 'mine') && <InstrumentSettings />}
      {tab === 'find' && <FindChord />}
      {tab === 'mine' && <MyChords />}
      {tab === 'strum' && <Strumming />}
      {tab === 'tabs' && <TabGuide />}
    </div>
  );
}

/** Tuning and left-handed, right where the diagrams are (also in More → Settings). */
export function InstrumentSettings() {
  const { settings } = useDeviceData();
  return (
    <div className="instrument-settings">
      <label>
        <span>Tuning</span>
        <select
          aria-label="Tuning"
          value={settings.tuning}
          onChange={(e) => updateSettings({ tuning: e.target.value as TuningId })}
        >
          {TUNINGS.map((t) => (
            <option key={t.id} value={t.id}>
              {t.label}
            </option>
          ))}
        </select>
      </label>
      <label className="check">
        <input
          type="checkbox"
          checked={settings.leftHanded}
          onChange={(e) => updateSettings({ leftHanded: e.target.checked })}
        />
        <span>Left-handed</span>
      </label>
    </div>
  );
}

function FindChord() {
  const [params, setParams] = useSearchParams();
  const data = useDeviceData();
  const current = params.get('c') ?? 'C';
  const info = parseChordName(current) ?? parseChordName('C')!;
  const [typed, setTyped] = useState('');
  const [typedError, setTypedError] = useState(false);
  const [showAllTypes, setShowAllTypes] = useState(CHORD_TYPES.findIndex((t) => t.id === info.type.id) >= MAIN_TYPE_COUNT);

  const choose = (name: string) => {
    const next = new URLSearchParams(params);
    next.set('c', name);
    setParams(next, { replace: true });
  };

  const view = chordView(current, data)!;
  const tuning = getTuning(data.settings.tuning);
  const types = showAllTypes ? CHORD_TYPES : CHORD_TYPES.slice(0, MAIN_TYPE_COUNT);
  const mine = isMyChord(info, data);

  return (
    <>
      <form
        className="chord-search"
        onSubmit={(e) => {
          e.preventDefault();
          const parsed = parseChordName(typed.trim());
          setTypedError(!parsed);
          if (parsed) {
            choose(typed.trim());
            setTyped('');
          }
        }}
      >
        <input
          type="search"
          value={typed}
          onChange={(e) => {
            setTyped(e.target.value);
            setTypedError(false);
          }}
          placeholder="Type a chord, e.g. Fmaj7"
          aria-label="Type a chord name"
          autoCapitalize="off"
          autoCorrect="off"
          spellCheck={false}
        />
        <button className="button" type="submit">
          Show
        </button>
      </form>
      {typedError && <p className="error-text">The app can't read "{typed}" as a chord. Try something like Am, G7 or Fmaj7.</p>}

      <div className="picker chord-picker" role="group" aria-label="Root note">
        {ROOT_LABELS.map((label, root) => (
          <button
            key={label}
            className="pick"
            aria-pressed={info.root === root}
            onClick={() => choose(nameFor(root, info.type.id))}
          >
            {label}
          </button>
        ))}
      </div>
      <div className="picker chord-picker" role="group" aria-label="Chord type">
        {types.map((t) => (
          <button
            key={t.id}
            className="pick"
            aria-pressed={info.type.id === t.id}
            onClick={() => choose(nameFor(info.root, t.id))}
          >
            {t.label}
          </button>
        ))}
        <button className="pick more" onClick={() => setShowAllTypes(!showAllTypes)}>
          {showAllTypes ? 'Fewer' : 'More types…'}
        </button>
      </div>

      <div className="chord-detail">
        <div className="chord-detail-head">
          <h2>{current}</h2>
          <p className="muted">
            {info.approximate && <>Shown as {info.rootName + info.type.id}. </>}
            {spellChord(info)[0]} {info.type.label === 'major' ? 'major' : info.type.label} = {spellChord(info).join(' ')}
          </p>
          <label className="my-chord-check">
            <input type="checkbox" checked={mine} onChange={() => toggleMyChord(info)} />
            <span>I can play this chord</span>
          </label>
        </div>

        <p className="muted small">
          {view.list.length} {view.list.length === 1 ? 'version' : 'versions'}, easiest first. Tap ☆ to make one your
          preferred version: it is then used in every song.
        </p>
        <ul className="versions" aria-label={`Versions of ${current}`}>
          {view.list.map((v, i) => {
            const preferred = view.preferredIndex === i;
            const isDefault = view.index === i;
            return (
              <li key={v.frets.join(',')} className={isDefault ? 'version current' : 'version'}>
                <div className="version-top">
                  <span className="version-count">
                    {i + 1} of {view.list.length}
                  </span>
                  {v.standard && <span className="tag">standard</span>}
                </div>
                <ChordDiagram voicing={v} strings={tuning.strings} leftHanded={data.settings.leftHanded} name={current} />
                <div className="version-actions">
                  <button
                    className="icon-button"
                    aria-label={`Play version ${i + 1}`}
                    onClick={() => strum(voicingPitches(v, tuning.id))}
                  >
                    <Play size={18} aria-hidden />
                  </button>
                  <button
                    className={preferred ? 'icon-button star on' : 'icon-button star'}
                    aria-pressed={preferred}
                    aria-label={preferred ? `Version ${i + 1} is preferred` : `Make version ${i + 1} preferred`}
                    onClick={() => setPreferred(info, preferred ? null : v)}
                  >
                    <Star size={18} aria-hidden fill={preferred ? 'currentColor' : 'none'} />
                  </button>
                </div>
              </li>
            );
          })}
        </ul>
      </div>
    </>
  );
}

// A beginner set, offered as quick ticks on the My chords tab.
const COMMON = ['C', 'Am', 'F', 'G', 'G7', 'Dm', 'Em', 'D', 'A', 'A7', 'E7', 'C7', 'D7', 'Bb', 'E', 'Fm'];

function MyChords() {
  const data = useDeviceData();
  const tuning = getTuning(data.settings.tuning);
  const { songs } = useLibrary();
  const playable = filterSongs(songs, { playable: true }, data).length;
  const mine = data.settings.myChords
    .map((key) => {
      const [root, rest] = key.split(':');
      return nameFor(Number(root), rest);
    })
    .sort((a, b) => a.localeCompare(b));

  return (
    <>
      <p>
        Tick the chords you can already play. Songs that only use those chords get a <span className="playable-badge">✓ playable</span>{' '}
        badge.
      </p>
      <p>
        {mine.length ? (
          <Link to="/library?play=1" className="button">
            Songs you can play now: {playable}
          </Link>
        ) : (
          <span className="muted">No chords ticked yet.</span>
        )}
      </p>

      <h2 className="sub-heading">Quick tick</h2>
      <div className="picker">
        {COMMON.map((name) => {
          const info = parseChordName(name)!;
          const on = isMyChord(info, data);
          return (
            <button key={name} className="pick" aria-pressed={on} onClick={() => toggleMyChord(info)}>
              {on && <Check size={14} aria-hidden />} {name}
            </button>
          );
        })}
      </div>
      <p className="muted small">
        Any other chord: find it in <Link to="/chords">Find a chord</Link> or tap it in a song, then tick "I can play
        this chord".
      </p>

      {mine.length > 0 && (
        <>
          <h2 className="sub-heading">Your chords ({mine.length})</h2>
          <ul className="chord-grid">
            {mine.map((name) => {
              const view = chordView(name, data)!;
              const v = view.list[view.index];
              return (
                <li key={name} className="chord-card mine">
                  <button
                    className="icon-button remove"
                    aria-label={`Remove ${name} from my chords`}
                    onClick={() => toggleMyChord(view.info)}
                  >
                    <X size={14} aria-hidden />
                  </button>
                  <Link to={`/chords?c=${encodeURIComponent(name)}`} className="chord-card-name">
                    {name}
                  </Link>
                  {v && <ChordDiagram voicing={v} strings={tuning.strings} leftHanded={data.settings.leftHanded} />}
                </li>
              );
            })}
          </ul>
        </>
      )}
    </>
  );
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
            <h2>
              {p.name} <span className="muted small">{p.time}</span>
            </h2>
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

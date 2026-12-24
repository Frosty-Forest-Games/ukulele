import { useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Check, Play, Star, X } from 'lucide-react';
import ChordBasics from '../components/ChordBasics';
import ChordDiagram from '../components/ChordDiagram';
import IdentifyChord from '../components/IdentifyChord';
import InstrumentSettings from '../components/InstrumentSettings';
import { OwnChordGroup } from '../components/OwnChords';
import { chordView, isMyChord, setPreferred, toggleMyChord, withShape } from '../lib/chordPrefs';
import {
  CHORD_TYPES,
  MAIN_TYPE_COUNT,
  ROOT_LABELS,
  parseChordName,
  spellChord,
  usualChordName,
} from '../lib/chordTheory';
import { useLibrary } from '../lib/library';
import { filterSongs } from '../lib/search';
import { strum } from '../lib/sound';
import { useDeviceData } from '../lib/store';
import { getTuning, readShape, voicingId, voicingPitches } from '../lib/voicings';

const nameFor = usualChordName;

const TABS = [
  { id: 'find', label: 'Find' },
  { id: 'identify', label: 'Identify' },
  { id: 'mine', label: 'My chords' },
  { id: 'basics', label: 'Basics' },
] as const;

type TabId = (typeof TABS)[number]['id'];

export default function ChordsPage() {
  const [params, setParams] = useSearchParams();
  const asked = params.get('tab');
  // Strumming and Reading tabs were tabs of their own once: old links go to their part of Basics.
  const oldPart = asked === 'strum' || asked === 'tabs' ? asked : null;
  const tab: TabId = oldPart ? 'basics' : (TABS.find((t) => t.id === asked)?.id ?? 'find');
  const setTab = (id: TabId) => {
    const next = new URLSearchParams();
    const chord = params.get('c');
    if (chord) next.set('c', chord);
    if (id !== 'find') next.set('tab', id);
    setParams(next, { replace: true });
  };

  return (
    <div className="page">
      <h1>Chords</h1>
      <div className="chip-row chords-tabs" role="tablist" aria-label="Chords sections">
        {TABS.map((t) => (
          <button key={t.id} role="tab" className="chip" aria-selected={tab === t.id} onClick={() => setTab(t.id)}>
            {t.label}
          </button>
        ))}
      </div>
      {tab !== 'basics' && <InstrumentSettings />}
      {tab === 'find' && <FindChord />}
      {tab === 'mine' && <MyChords />}
      {tab === 'identify' && <IdentifyChord />}
      {tab === 'basics' && <ChordBasics part={oldPart ?? params.get('part')} />}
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
    next.delete('shape'); // the shape from Identify belongs to the chord it came with
    setParams(next, { replace: true });
  };

  const view = chordView(current, data)!;
  // Coming from Identify: that exact shape comes first, with the other versions next to it.
  const shape = readShape(params.get('shape'));
  const shapeId = shape && voicingId(shape);
  const list = shape
    ? [...withShape(view.list, shape)].sort((a, b) => Number(voicingId(b.frets) === shapeId) - Number(voicingId(a.frets) === shapeId))
    : view.list;
  const idOf = (i: number) => (view.list[i] ? voicingId(view.list[i].frets) : null);
  const preferredId = idOf(view.preferredIndex);
  const selectedId = shapeId ?? idOf(view.index);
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
          {list.length} {list.length === 1 ? 'version' : 'versions'}, {shape ? 'yours first, then the easiest' : 'easiest first'}. Tap ☆ to make one your
          preferred version: it is then used in every song.
        </p>
        <ul className="versions" aria-label={`Versions of ${current}`}>
          {list.map((v, i) => {
            const preferred = preferredId === voicingId(v.frets);
            const isDefault = selectedId === voicingId(v.frets);
            return (
              <li key={v.frets.join(',')} className={isDefault ? 'version current' : 'version'}>
                <div className="version-top">
                  <span className="version-count">
                    {i + 1} of {list.length}
                  </span>
                  {shapeId === voicingId(v.frets) ? (
                    <span className="tag">yours</span>
                  ) : (
                    v.standard && <span className="tag">standard</span>
                  )}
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
        Any other chord: find it in <Link to="/chords">Find</Link> or tap it in a song, then tick "I can play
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
                    onClick={() => toggleMyChord(parseChordName(name)!)}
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
      <OwnChordGroup />
    </>
  );
}

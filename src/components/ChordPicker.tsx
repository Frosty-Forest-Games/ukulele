// The box for choosing a chord in the editor: tap a root and a type, or type a
// name. Shows the chord's shape as you go.
import { useEffect, useRef, useState } from 'react';
import { Trash2, X } from 'lucide-react';
import { CHORD_TYPES, MAIN_TYPE_COUNT, ROOT_LABELS, parseChordName, usualChordName } from '../lib/chordTheory';
import { chordView } from '../lib/chordPrefs';
import { useDeviceData } from '../lib/store';
import { getTuning } from '../lib/voicings';
import ChordDiagram from './ChordDiagram';

interface Props {
  title: string; // "Add a chord" / "Change chord"
  initial?: string;
  songChords: string[]; // chords already in the song, for quick picking
  onPick: (name: string) => void;
  onDelete?: () => void;
  onClose: () => void;
}

export default function ChordPicker({ title, initial, songChords, onPick, onDelete, onClose }: Props) {
  const data = useDeviceData();
  const [name, setName] = useState(initial ?? '');
  const info = parseChordName(name.trim());
  const [showAllTypes, setShowAllTypes] = useState(
    !!info && CHORD_TYPES.findIndex((t) => t.id === info.type.id) >= MAIN_TYPE_COUNT,
  );
  const inputRef = useRef<HTMLInputElement>(null);
  const tuning = getTuning(data.settings.tuning);
  const view = chordView(name.trim(), data);
  const voicing = view?.list[view.index];
  const trimmed = name.trim();

  useEffect(() => {
    const opener = document.activeElement as HTMLElement | null;
    // On phones, don't pop the keyboard up straight away: most people tap.
    if (window.matchMedia('(pointer: fine)').matches) inputRef.current?.select();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        onClose();
      }
    };
    document.addEventListener('keydown', onKey, true);
    return () => {
      document.removeEventListener('keydown', onKey, true);
      opener?.focus?.();
    };
  }, [onClose]);

  const types = showAllTypes ? CHORD_TYPES : CHORD_TYPES.slice(0, MAIN_TYPE_COUNT);
  const root = info?.root ?? -1;
  const typeId = info?.type.id ?? '';
  const quick = [...new Set(songChords)].filter((c) => c !== trimmed).slice(0, 16);
  const own = Object.values(data.ownChords)
    .map((c) => c.name)
    .sort((a, b) => a.localeCompare(b));

  return (
    <div className="popup-backdrop" onClick={onClose}>
      <div
        className="chord-popup chord-picker-box"
        role="dialog"
        aria-modal="true"
        aria-label={title}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="chord-popup-head">
          <h2>{title}</h2>
          <button className="icon-button" aria-label="Close" onClick={onClose}>
            <X size={20} aria-hidden />
          </button>
        </div>

        <form
          className="chord-search"
          onSubmit={(e) => {
            e.preventDefault();
            if (trimmed) onPick(trimmed);
          }}
        >
          <input
            ref={inputRef}
            type="search"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Type a chord, e.g. Fmaj7"
            aria-label="Chord name"
            autoCapitalize="off"
            autoCorrect="off"
            spellCheck={false}
            enterKeyHint="done"
          />
        </form>

        {quick.length > 0 && (
          <div className="picker chord-picker" role="group" aria-label="Chords in this song">
            {quick.map((c) => (
              <button key={c} className="pick song-pick" onClick={() => setName(c)}>
                {c}
              </button>
            ))}
          </div>
        )}
        {own.length > 0 && (
          <>
            <p className="picker-label">My own chords</p>
            <div className="picker chord-picker" role="group" aria-label="My own chords">
              {own.map((c) => (
                <button key={c} className="pick song-pick" aria-pressed={view?.own?.chord.name === c} onClick={() => setName(c)}>
                  {c}
                </button>
              ))}
            </div>
          </>
        )}
        <div className="picker chord-picker" role="group" aria-label="Root note">
          {ROOT_LABELS.map((label, r) => (
            <button
              key={label}
              className="pick"
              aria-pressed={root === r}
              onClick={() => setName(usualChordName(r, typeId))}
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
              aria-pressed={!!info && typeId === t.id}
              onClick={() => setName(usualChordName(root < 0 ? 0 : root, t.id))}
            >
              {t.label}
            </button>
          ))}
          <button className="pick more" onClick={() => setShowAllTypes(!showAllTypes)}>
            {showAllTypes ? 'Fewer' : 'More types…'}
          </button>
        </div>

        <div className="picker-preview">
          {voicing ? (
            <ChordDiagram voicing={voicing} strings={tuning.strings} leftHanded={data.settings.leftHanded} name={trimmed} />
          ) : (
            <p className="muted small">
              {!trimmed
                ? 'Pick a chord above or type its name.'
                : view
                  ? 'No ukulele shape found for this chord.'
                  : `The app can't read "${trimmed}" as a chord. You can still use it (for example N.C.).`}
            </p>
          )}
        </div>

        <div className="picker-actions">
          {onDelete && (
            <button className="chip-button danger" onClick={onDelete}>
              <Trash2 size={16} aria-hidden /> Delete chord
            </button>
          )}
          <button className="button" disabled={!trimmed} onClick={() => onPick(trimmed)}>
            {trimmed ? `Use ${trimmed}` : 'Use chord'}
          </button>
        </div>
      </div>
    </div>
  );
}

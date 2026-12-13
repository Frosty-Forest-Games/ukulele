import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { ChevronLeft, ChevronRight, Play, Star, X } from 'lucide-react';
import { chordView, isMyChord, setPreferred, setSongVersion, toggleMyChord } from '../lib/chordPrefs';
import { spellChord } from '../lib/chordTheory';
import { useDeviceData } from '../lib/store';
import { strum } from '../lib/sound';
import { getTuning, voicingPitches } from '../lib/voicings';
import ChordDiagram from './ChordDiagram';

/** Popup for one chord: its shape, other versions, play, preferred, My chords. */
export default function ChordPopup({
  name,
  songId,
  onClose,
}: {
  name: string;
  songId?: string;
  onClose: () => void;
}) {
  const data = useDeviceData();
  const view = chordView(name, data, songId);
  const [index, setIndex] = useState(view?.index ?? 0);
  const dialogRef = useRef<HTMLDivElement>(null);
  const count = view?.list.length ?? 0;

  useEffect(() => {
    const opener = document.activeElement as HTMLElement | null;
    dialogRef.current?.querySelector<HTMLElement>('.chord-popup-close')?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
      if (e.key === 'ArrowLeft') setIndex((i) => Math.max(0, i - 1));
      if (e.key === 'ArrowRight') setIndex((i) => Math.min(count - 1, i + 1));
    };
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('keydown', onKey);
      opener?.focus?.();
    };
  }, [onClose, count]);

  const tuning = getTuning(data.settings.tuning);

  return (
    <div className="popup-backdrop" onClick={onClose}>
      <div
        ref={dialogRef}
        className="chord-popup"
        role="dialog"
        aria-modal="true"
        aria-label={`${name} chord`}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="chord-popup-head">
          <h2>{name}</h2>
          <button className="icon-button chord-popup-close" aria-label="Close" onClick={onClose}>
            <X size={20} aria-hidden />
          </button>
        </div>

        {!view || !count ? (
          <p className="muted">
            {view ? 'No ukulele shape found for this chord.' : `"${name}" isn't a chord the app can read.`}
          </p>
        ) : (
          <ChordPopupBody
            name={name}
            songId={songId}
            view={view}
            index={Math.min(index, count - 1)}
            setIndex={setIndex}
            strings={tuning.strings}
            leftHanded={data.settings.leftHanded}
            isMine={isMyChord(view.info, data)}
            onPlay={() => strum(voicingPitches(view.list[Math.min(index, count - 1)], tuning.id))}
          />
        )}
      </div>
    </div>
  );
}

function ChordPopupBody({
  name,
  songId,
  view,
  index,
  setIndex,
  strings,
  leftHanded,
  isMine,
  onPlay,
}: {
  name: string;
  songId?: string;
  view: NonNullable<ReturnType<typeof chordView>>;
  index: number;
  setIndex: (i: number) => void;
  strings: string[];
  leftHanded: boolean;
  isMine: boolean;
  onPlay: () => void;
}) {
  const v = view.list[index];
  const notes = spellChord(view.info);
  const isPreferred = view.preferredIndex === index;
  const isSongVersion = view.source === 'song' && view.index === index;

  return (
    <>
      <p className="chord-notes muted">
        {view.info.approximate && (
          <>
            Shown as <strong>{view.info.rootName + view.info.type.id}</strong> (close to {name}).{' '}
          </>
        )}
        Notes: {notes.join(' ')}
      </p>

      <div className="chord-popup-diagram">
        <button
          className="icon-button"
          aria-label="Previous version"
          disabled={index === 0}
          onClick={() => setIndex(index - 1)}
        >
          <ChevronLeft size={24} aria-hidden />
        </button>
        <div className="chord-popup-chart">
          <ChordDiagram voicing={v} strings={strings} leftHanded={leftHanded} name={name} />
        </div>
        <button
          className="icon-button"
          aria-label="Next version"
          disabled={index === view.list.length - 1}
          onClick={() => setIndex(index + 1)}
        >
          <ChevronRight size={24} aria-hidden />
        </button>
      </div>

      <p className="chord-popup-count" aria-live="polite">
        {index + 1} of {view.list.length}
        {v.standard && <span className="tag">standard</span>}
        {isPreferred && <span className="tag star-tag">★ preferred</span>}
        {isSongVersion && <span className="tag">this song</span>}
      </p>

      <div className="chord-popup-actions">
        <button className="chip-button" onClick={onPlay}>
          <Play size={16} aria-hidden /> Play
        </button>
        <button
          className={isPreferred ? 'chip-button active' : 'chip-button'}
          aria-pressed={isPreferred}
          onClick={() => setPreferred(view.info, isPreferred ? null : v)}
        >
          <Star size={16} aria-hidden fill={isPreferred ? 'currentColor' : 'none'} />
          {isPreferred ? 'Preferred' : 'Make preferred'}
        </button>
        {songId && (
          <button
            className={isSongVersion ? 'chip-button active' : 'chip-button'}
            aria-pressed={isSongVersion}
            onClick={() => setSongVersion(songId, view.info, isSongVersion ? null : v)}
          >
            {isSongVersion ? 'Used in this song' : 'Use in this song only'}
          </button>
        )}
      </div>

      <label className="my-chord-check">
        <input type="checkbox" checked={isMine} onChange={() => toggleMyChord(view.info)} />
        <span>I can play this chord</span>
      </label>

      <p className="small">
        <Link to={`/chords?c=${encodeURIComponent(view.info.rootName + view.info.type.id)}`}>
          Open in the chord library
        </Link>
      </p>
    </>
  );
}

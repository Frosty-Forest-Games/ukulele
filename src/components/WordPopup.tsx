import { useEffect } from 'react';
import { X } from 'lucide-react';
import { bareWord, type ExtraKind } from '../lib/pronounce';
import type { TappedWord } from './SongSheet';

const ROWS: { kind: ExtraKind; label: string; className: string }[] = [
  { kind: 'en', label: 'Say it (English letters)', className: 'extra-en' },
  { kind: 'ru', label: 'Say it (Russian letters)', className: 'extra-ru' },
  { kind: 'meanEn', label: 'Means (English)', className: 'extra-mean-en' },
  { kind: 'meanRu', label: 'Means (Russian)', className: 'extra-mean-ru' },
];

/** A tapped word: how to say it and what it means. */
export default function WordPopup({ tapped, onClose }: { tapped: TappedWord; onClose: () => void }) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [onClose]);
  const word = bareWord(tapped.column.word);
  const rows = ROWS.filter((r) => tapped.column.extras[r.kind]);
  const whole = ROWS.filter((r) => tapped.whole[r.kind]);
  return (
    <div className="popup-backdrop" onClick={onClose}>
      <div className="chord-popup word-popup" role="dialog" aria-modal="true" aria-label={`The word ${word}`} onClick={(e) => e.stopPropagation()}>
        <div className="chord-popup-head">
          <h2>{word}</h2>
          <button className="icon-button" aria-label="Close" onClick={onClose} autoFocus>
            <X size={20} aria-hidden />
          </button>
        </div>
        {rows.length > 0 ? (
          <dl>
            {rows.map((r) => (
              <div key={r.kind} style={{ display: 'contents' }}>
                <dt>{r.label}</dt>
                <dd className={r.className}>{bareWord(tapped.column.extras[r.kind]!)}</dd>
              </div>
            ))}
          </dl>
        ) : (
          <p className="muted">No word-by-word help for this word.</p>
        )}
        {whole.map((r) => (
          <p key={r.kind} className="whole">
            <span className="muted">{r.label}, whole line: </span>
            <span className={r.className}>{tapped.whole[r.kind]}</span>
          </p>
        ))}
      </div>
    </div>
  );
}

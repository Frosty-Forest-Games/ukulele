import { Check } from 'lucide-react';
import { difficultyWord, easierOptions, type KeyOption } from '../lib/easier';
import type { Song } from '../lib/song';
import { updateSong, useDeviceData } from '../lib/store';
import { transposer } from '../lib/chords';

/** Easy chords switch, and keys or capo positions that are easier to play. */
export default function EasierPanel({ song, onClose }: { song: Song; onClose: () => void }) {
  const data = useDeviceData();
  const state = data.songs[song.id];
  const steps = state?.transpose ?? 0;
  const capo = state?.capo ?? 0;
  const easy = !!state?.easy;
  const original = transposer(song.meta.key, song.chords, 0).originalKey;
  const { now, keys, capos } = easierOptions(song.chords, original, steps, data.settings.tuning, easy, data);
  const sounding = transposer(song.meta.key, song.chords, steps + capo).key;

  const use = (o: KeyOption) => {
    updateSong(song.id, { transpose: o.steps, capo: o.capo || undefined });
    onClose();
  };

  return (
    <div className="card easier-panel" role="region" aria-label="Make it easier">
      <button
        className={easy ? 'chip-button active' : 'chip-button'}
        aria-pressed={easy}
        onClick={() => updateSong(song.id, { easy: !easy || undefined })}
      >
        {easy && <Check size={16} aria-hidden />} Easy chords
      </button>
      <p className="muted small">
        Swaps harder chords for simpler ones that sound close (Cmaj7 → C, Am7 → Am, G/B → G). Swapped chords
        have a dotted line under them.
      </p>

      <h3>
        Right now: <span className="muted">{difficultyWord(now)}</span>
      </h3>
      {keys.length === 0 && capos.length === 0 && <p className="muted small">This is already one of the easiest ways to play it.</p>}
      {capos.length > 0 && (
        <>
          <h3>Same pitch, easier shapes (with a capo)</h3>
          <p className="muted small">
            A capo clamps all strings at one fret. You play easier shapes, and it still sounds in {sounding ?? 'the same key'}, so you
            can sing along with the recording.
          </p>
          <ul className="easier-list">
            {capos.map((o) => (
              <Option key={`c${o.capo}`} o={o} title={`Capo on fret ${o.capo}`} onUse={() => use(o)} />
            ))}
          </ul>
        </>
      )}
      {keys.length > 0 && (
        <>
          <h3>Easier keys (sounds higher or lower)</h3>
          <ul className="easier-list">
            {keys.map((o) => (
              <Option
                key={`k${o.steps}`}
                o={o}
                title={`${o.key ? `Key ${o.key}` : 'Key'} (${o.steps > 0 ? '+' : ''}${o.steps})`}
                onUse={() => use(o)}
              />
            ))}
          </ul>
        </>
      )}
    </div>
  );
}

function Option({ o, title, onUse }: { o: KeyOption; title: string; onUse: () => void }) {
  return (
    <li>
      <span>
        <strong>{title}</strong> <span className="muted small">{difficultyWord(o.score)}</span>
        <br />
        <span className="easier-chords">{o.chords.join(' ')}</span>
      </span>
      <button className="chip-button" onClick={onUse} aria-label={`Use ${title}`}>
        Use
      </button>
    </li>
  );
}

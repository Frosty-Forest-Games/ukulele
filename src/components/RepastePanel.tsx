// "Paste again" in the song editor: replace the whole song with newly pasted
// text (or edit the song's full text), with the same preview as Add a song.
import { useDeferredValue, useMemo, useState } from 'react';
import { AlertTriangle, FileText } from 'lucide-react';
import { transposer } from '../lib/chords';
import { convertPaste } from '../lib/importPaste';
import { keepSongDetails, songToChordSheet } from '../lib/importText';
import { ownNames } from '../lib/ownChords';
import { parseSong, type Song } from '../lib/song';
import { useDeviceData } from '../lib/store';
import SongSheet from './SongSheet';

export default function RepastePanel({
  current,
  currentText,
  onUse,
}: {
  /** The song as it is in the editor now. */
  current: Song;
  /** Its song-file text (for keeping key, tags, tempo, Spotify…). */
  currentText: string;
  /** Gives the new song-file text. */
  onUse: (text: string) => void;
}) {
  const own = ownNames(useDeviceData());
  const [paste, setPaste] = useState('');
  const deferred = useDeferredValue(paste);
  const m = current.meta;

  const result = useMemo(() => {
    if (!deferred.trim()) return null;
    // Chord names with spaces ("Spooky C") are only known from the owner's own chords and this song.
    const chords = [...own.keys(), ...current.chords];
    const r = convertPaste(deferred, { title: '', artist: '', language: '', spotify: '', added: m.added ?? '' }, chords);
    // Title and artist: from the new text if it has them, else as they are now.
    const title = r.guessedTitle || m.title;
    const artist = r.guessedArtist || m.artist;
    const fixed = convertPaste(deferred, { title, artist, language: m.language, spotify: '', added: m.added ?? '' }, chords);
    const text = keepSongDetails(fixed.text, currentText).replace(/\{title: .*\}/, `{title: ${title}}`).replace(/\{artist: .*\}/, `{artist: ${artist}}`);
    return { text, song: parseSong(text, current.id), warnings: fixed.warnings.filter((w) => !/^No (title|artist)/.test(w)) };
  }, [deferred, m, currentText, current, own]);
  const t = result ? transposer(result.song.meta.key, result.song.chords, 0, own) : null;

  return (
    <div className="repaste">
      <p className="muted small edit-help">
        Paste the whole song again, just like when you added it: copied from a chords website or a song file. It replaces
        the words and chords; the song's details (key, tags, tempo, Spotify link…) are kept. Or tap{' '}
        <strong>Fill in this song</strong> to change any of its text yourself.
      </p>
      <div className="import-actions">
        <button className="chip-button" onClick={() => setPaste(songToChordSheet(current))}>
          <FileText size={16} aria-hidden /> Fill in this song
        </button>
        {paste && (
          <button className="chip-button" onClick={() => setPaste('')}>
            Clear
          </button>
        )}
      </div>
      <label className="field">
        <span>Paste the song here</span>
        <textarea
          className="paste-box"
          value={paste}
          onChange={(e) => setPaste(e.target.value)}
          wrap="off"
          spellCheck={false}
          autoCapitalize="off"
          autoCorrect="off"
          placeholder={'Song title\nArtist\n\n[Verse 1]\nAm           G\nWords of the song…'}
        />
      </label>

      {result && t && (
        <div className="import-preview">
          <h2>Preview</h2>
          {(result.warnings.length > 0 || !result.song.chords.length) && (
            <ul className="import-warnings" aria-label="Things to check">
              {result.warnings.map((w) => (
                <li key={w}>
                  <AlertTriangle size={16} aria-hidden /> {w}
                </li>
              ))}
            </ul>
          )}
          <div className="preview-card">
            <p className="preview-title">
              <strong>{result.song.meta.title}</strong> · {result.song.meta.artist}
            </p>
            <div className="preview-sheet">
              <SongSheet song={result.song} view="chords" chord={t.chord} />
            </div>
          </div>
          <div className="import-actions">
            <button className="button" onClick={() => onUse(result.text)}>
              Use this version
            </button>
          </div>
          <p className="muted small">Then check it and tap Save at the top. Undo takes you back.</p>
        </div>
      )}
    </div>
  );
}

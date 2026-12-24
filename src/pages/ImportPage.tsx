// Add a song by pasting it: from a chords website (chords above the words) or
// a song file. Shows a live preview before saving.
import { useDeferredValue, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { AlertTriangle } from 'lucide-react';
import { convertPaste, songIdFor } from '../lib/importPaste';
import { allSongIds, useLibrary } from '../lib/library';
import { languageName } from '../lib/language';
import { normalize } from '../lib/search';
import { saveUserSong, useDeviceData } from '../lib/store';
import { transposer } from '../lib/chords';
import { ownNames } from '../lib/ownChords';
import LanguageField from '../components/LanguageField';
import SongSheet from '../components/SongSheet';

const today = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};

export default function ImportPage() {
  const data = useDeviceData();
  const own = ownNames(data);
  const { songs, artists } = useLibrary();
  const navigate = useNavigate();
  const [paste, setPaste] = useState('');
  const [title, setTitle] = useState('');
  const [artist, setArtist] = useState('');
  const [language, setLanguage] = useState('');
  const [spotify, setSpotify] = useState('');
  const deferredPaste = useDeferredValue(paste);

  const result = useMemo(
    () =>
      deferredPaste.trim()
        ? convertPaste(deferredPaste, { title, artist, language, spotify, added: today() }, [...own.keys()])
        : null,
    [deferredPaste, title, artist, language, spotify, own],
  );
  const meta = result?.song.meta;
  const duplicate =
    meta &&
    songs.find(
      (s) => normalize(s.meta.title) === normalize(meta.title) && normalize(s.meta.artist) === normalize(meta.artist),
    );
  const t = useMemo(() => (result ? transposer(result.song.meta.key, result.song.chords, 0, own) : null), [result, own]);

  const save = (thenEdit: boolean) => {
    if (!result) return;
    const id = songIdFor(result.song.meta.title, allSongIds(data));
    saveUserSong(id, result.text);
    navigate(`/song/${encodeURIComponent(id)}${thenEdit ? '/edit' : ''}`, { replace: true });
  };

  return (
    <div className="page import-page">
      <h1>Add a song</h1>
      <p className="muted">
        Paste a song copied from a chords website (chords on their own line above the words), or a song file. The words
        are kept exactly as they are. Got lots of songs? <Link to="/import/many">Add several at once</Link>.
      </p>

      <div className="import-grid">
        <div className="import-input">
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

          <div className="details-form">
            <label className="field">
              <span>Title</span>
              <input
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder={result?.guessedTitle ? `${result.guessedTitle} (from the text)` : 'Song title'}
              />
            </label>
            <label className="field">
              <span>Artist</span>
              <input
                type="text"
                value={artist}
                list="import-artists"
                onChange={(e) => setArtist(e.target.value)}
                placeholder={result?.guessedArtist ? `${result.guessedArtist} (from the text)` : 'Artist'}
              />
              <datalist id="import-artists">
                {artists.map((a) => (
                  <option key={a.name} value={a.name} />
                ))}
              </datalist>
            </label>
            <div className="field">
              <span>Language</span>
              <LanguageField value={language || (meta?.language ?? '')} onChange={setLanguage} />
              {result?.languageGuessed && meta && (
                <small className="muted">Detected from the words: {languageName(meta.language)}</small>
              )}
            </div>
            <label className="field">
              <span>Spotify link (optional)</span>
              <input
                type="url"
                value={spotify}
                onChange={(e) => setSpotify(e.target.value)}
                placeholder="https://open.spotify.com/track/…"
              />
            </label>
          </div>
        </div>

        <div className="import-preview">
          <h2>Preview</h2>
          {!result || !meta || !t ? (
            <p className="muted">Paste a song to see it here.</p>
          ) : (
            <>
              {(result.warnings.length > 0 || duplicate) && (
                <ul className="import-warnings" aria-label="Things to check">
                  {duplicate && (
                    <li>
                      <AlertTriangle size={16} aria-hidden /> You already have{' '}
                      <Link to={`/song/${encodeURIComponent(duplicate.id)}`}>
                        {duplicate.meta.title} – {duplicate.meta.artist}
                      </Link>
                      . Saving adds a second copy.
                    </li>
                  )}
                  {result.warnings.map((w) => (
                    <li key={w}>
                      <AlertTriangle size={16} aria-hidden /> {w}
                    </li>
                  ))}
                </ul>
              )}
              <div className="preview-card">
                <p className="preview-title">
                  <strong>{meta.title}</strong> · {meta.artist}
                </p>
                <p className="muted small">
                  {[
                    languageName(meta.language),
                    t.key && `Key ${t.key}${t.keyIsGuess ? ' (guessed)' : ''}`,
                    meta.capo && `Capo ${meta.capo}`,
                    `${result.song.chords.length} ${result.song.chords.length === 1 ? 'chord' : 'chords'}`,
                  ]
                    .filter(Boolean)
                    .join(' · ')}
                </p>
                <div className="preview-sheet">
                  <SongSheet song={result.song} view="chords" chord={t.chord} />
                </div>
              </div>
              <div className="import-actions">
                <button className="button" onClick={() => save(false)}>
                  Save song
                </button>
                <button className="chip-button" onClick={() => save(true)}>
                  Save and fix chords
                </button>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}

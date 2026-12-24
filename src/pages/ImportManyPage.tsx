// Add several songs at once: paste them with a line of --- between songs, or
// pick several song files. Shows a list to check before saving them all.
import { useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { AlertTriangle, ArrowLeft, Check, FileUp, ListMusic, X } from 'lucide-react';
import { convertPaste, songIdFor } from '../lib/importPaste';
import { ownNames } from '../lib/ownChords';
import { splitSongs, titleFromFileName } from '../lib/importMany';
import { allSongIds, useLibrary } from '../lib/library';
import { languageName } from '../lib/language';
import { normalize } from '../lib/search';
import { createSetlist } from '../lib/setlists';
import { getDeviceData, saveUserSong } from '../lib/store';

const today = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};

interface Item {
  key: number;
  source: string;
  from: string; // "Pasted text" or the file name
  title: string;
  artist: string;
  include: boolean;
}

let nextKey = 1;

function makeItems(texts: string[], from: string, fileTitle?: string): Item[] {
  return texts.map((source) => {
    const first = convertPaste(source, { title: '', artist: '', language: '', spotify: '', added: today() }, [...ownNames(getDeviceData()).keys()]);
    return {
      key: nextKey++,
      source,
      from,
      title: !first.guessedTitle && fileTitle && texts.length === 1 ? fileTitle : '',
      artist: '',
      include: true,
    };
  });
}

export default function ImportManyPage() {
  const { songs } = useLibrary();
  const navigate = useNavigate();
  const [paste, setPaste] = useState('');
  const [items, setItems] = useState<Item[]>([]);
  const [saved, setSaved] = useState<{ id: string; title: string }[] | null>(null);
  const [fileError, setFileError] = useState('');

  const results = useMemo(
    () =>
      items.map((it) => convertPaste(it.source, { title: it.title, artist: it.artist, language: '', spotify: '', added: today() }, [...ownNames(getDeviceData()).keys()])),
    [items],
  );
  const duplicateOf = (i: number) => {
    const m = results[i].song.meta;
    return songs.find((s) => normalize(s.meta.title) === normalize(m.title) && normalize(s.meta.artist) === normalize(m.artist));
  };
  const change = (key: number, patch: Partial<Item>) =>
    setItems((list) => list.map((it) => (it.key === key ? { ...it, ...patch } : it)));
  const count = items.filter((it) => it.include).length;

  const readFiles = async (files: FileList | null) => {
    setFileError('');
    if (!files?.length) return;
    const added: Item[] = [];
    for (const f of [...files]) {
      if (f.size > 2_000_000) {
        setFileError(`${f.name} is too big to be a song file.`);
        continue;
      }
      const text = await f.text();
      added.push(...makeItems(splitSongs(text), f.name, titleFromFileName(f.name)));
    }
    setItems((list) => [...list, ...added]);
  };

  const saveAll = () => {
    const taken = new Set(allSongIds(getDeviceData()));
    const done: { id: string; title: string }[] = [];
    items.forEach((it, i) => {
      if (!it.include) return;
      const r = results[i];
      const id = songIdFor(r.song.meta.title, taken);
      taken.add(id);
      saveUserSong(id, r.text);
      done.push({ id, title: r.song.meta.title });
    });
    setSaved(done);
    setItems([]);
    setPaste('');
  };

  if (saved) {
    return (
      <div className="page">
        <h1>Songs added</h1>
        <p role="status">
          <Check size={18} aria-hidden /> Added {saved.length} {saved.length === 1 ? 'song' : 'songs'} to your library.
        </p>
        <ul className="plain-list">
          {saved.map((s) => (
            <li key={s.id}>
              <Link to={`/song/${encodeURIComponent(s.id)}`}>{s.title}</Link>
            </li>
          ))}
        </ul>
        <div className="import-actions">
          <button
            className="chip-button"
            onClick={() => {
              const id = createSetlist(`Added ${today()}`, saved.map((s) => s.id));
              navigate(`/setlist/${id}`);
            }}
          >
            <ListMusic size={16} aria-hidden /> Make a setlist of these
          </button>
          <button className="chip-button" onClick={() => setSaved(null)}>
            Add more
          </button>
          <Link className="chip-button" to="/library">
            Go to the Library
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="page import-page">
      <Link to="/import" className="back-link">
        <ArrowLeft size={18} aria-hidden /> Add one song
      </Link>
      <h1>Add several songs</h1>
      <p className="muted">
        Paste several songs with a line of <code>---</code> between them, or pick several song files. You can check each one
        before saving. The words are kept exactly as they are.
      </p>

      <div className="card">
        <label className="field">
          <span>Paste songs here</span>
          <textarea
            className="paste-box paste-box-short"
            value={paste}
            onChange={(e) => setPaste(e.target.value)}
            wrap="off"
            spellCheck={false}
            autoCapitalize="off"
            autoCorrect="off"
            placeholder={'First song\nArtist\n\nAm   G\nWords…\n---\nSecond song\nArtist\n…'}
          />
        </label>
        <div className="import-actions">
          <button
            className="button"
            disabled={!paste.trim()}
            onClick={() => {
              setItems((list) => [...list, ...makeItems(splitSongs(paste), 'Pasted text')]);
              setPaste('');
            }}
          >
            Find songs in the text
          </button>
          <label className="chip-button file-button">
            <FileUp size={16} aria-hidden /> Choose song files
            <input
              type="file"
              multiple
              accept=".cho,.chopro,.chordpro,.crd,.pro,.txt,text/plain"
              onChange={(e) => {
                void readFiles(e.target.files);
                e.target.value = '';
              }}
            />
          </label>
        </div>
        {fileError && <p className="error-text small">{fileError}</p>}
      </div>

      {items.length > 0 && (
        <>
          <h2>
            Found {items.length} {items.length === 1 ? 'song' : 'songs'}
          </h2>
          <ul className="bulk-list">
            {items.map((it, i) => {
              const r = results[i];
              const m = r.song.meta;
              const dup = duplicateOf(i);
              return (
                <li key={it.key} className={it.include ? 'bulk-item' : 'bulk-item off'}>
                  <div className="bulk-head">
                    <label className="bulk-include">
                      <input
                        type="checkbox"
                        checked={it.include}
                        onChange={(e) => change(it.key, { include: e.target.checked })}
                        aria-label={`Include ${m.title}`}
                      />
                      <strong>{m.title}</strong>
                    </label>
                    <button
                      className="icon-button"
                      aria-label={`Take ${m.title} off the list`}
                      onClick={() => setItems((list) => list.filter((x) => x.key !== it.key))}
                    >
                      <X size={18} aria-hidden />
                    </button>
                  </div>
                  <p className="muted small">
                    {[m.artist, languageName(m.language), `${r.song.chords.length} chords`, it.from].join(' · ')}
                  </p>
                  <div className="bulk-fields">
                    <input
                      value={it.title}
                      onChange={(e) => change(it.key, { title: e.target.value })}
                      placeholder={r.guessedTitle || 'Title'}
                      aria-label={`Title for song ${i + 1}`}
                    />
                    <input
                      value={it.artist}
                      onChange={(e) => change(it.key, { artist: e.target.value })}
                      placeholder={r.guessedArtist || 'Artist'}
                      aria-label={`Artist for song ${i + 1}`}
                    />
                  </div>
                  {(dup || r.warnings.length > 0) && (
                    <ul className="import-warnings">
                      {dup && (
                        <li>
                          <AlertTriangle size={16} aria-hidden /> You already have this song. Saving adds a second copy.
                        </li>
                      )}
                      {r.warnings.map((w) => (
                        <li key={w}>
                          <AlertTriangle size={16} aria-hidden /> {w.replace('type one above', 'type one here')}
                        </li>
                      ))}
                    </ul>
                  )}
                </li>
              );
            })}
          </ul>
          <div className="import-actions">
            <button className="button" disabled={!count} onClick={saveAll}>
              Save {count} {count === 1 ? 'song' : 'songs'}
            </button>
            <button className="chip-button" onClick={() => setItems([])}>
              Clear the list
            </button>
          </div>
        </>
      )}
    </div>
  );
}

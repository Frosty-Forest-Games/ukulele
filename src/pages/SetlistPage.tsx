import { useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { ArrowDown, ArrowLeft, ArrowUp, Pencil, Play, Plus, Printer, Trash2, X } from 'lucide-react';
import { useLibrary } from '../lib/library';
import {
  addToSetlist,
  deleteSetlist,
  moveInSetlist,
  removeFromSetlist,
  renameSetlist,
  setlistSongPath,
} from '../lib/setlists';
import { useDeviceData } from '../lib/store';

/** One setlist: its songs in order, to reorder, add to and play through. */
export default function SetlistPage() {
  const { id = '' } = useParams();
  const data = useDeviceData();
  const { songs, findSong } = useLibrary();
  const navigate = useNavigate();
  const list = data.setlists[id];
  const [renaming, setRenaming] = useState(false);
  const [newName, setNewName] = useState('');
  const [query, setQuery] = useState('');

  const found = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q || !list) return [];
    return songs
      .filter((s) => !list.songs.includes(s.id))
      .filter((s) => `${s.meta.title} ${s.meta.artist}`.toLowerCase().includes(q))
      .slice(0, 8);
  }, [query, songs, list]);

  if (!list) {
    return (
      <div className="page">
        <h1>Setlist not found</h1>
        <Link to="/setlists">All setlists</Link>
      </div>
    );
  }

  const present = list.songs.filter((s) => findSong(s));
  const missing = list.songs.length - present.length;

  return (
    <div className="page">
      <Link to="/setlists" className="back-link">
        <ArrowLeft size={18} aria-hidden /> All setlists
      </Link>

      {renaming ? (
        <form
          className="setlist-new"
          onSubmit={(e) => {
            e.preventDefault();
            renameSetlist(id, newName);
            setRenaming(false);
          }}
        >
          <input value={newName} onChange={(e) => setNewName(e.target.value)} aria-label="Setlist name" autoFocus />
          <button className="button" type="submit">
            Save
          </button>
          <button type="button" className="icon-button" aria-label="Cancel" onClick={() => setRenaming(false)}>
            <X size={18} aria-hidden />
          </button>
        </form>
      ) : (
        <div className="page-head">
          <h1>{list.name}</h1>
          <button
            className="icon-button"
            aria-label="Rename setlist"
            onClick={() => {
              setNewName(list.name);
              setRenaming(true);
            }}
          >
            <Pencil size={18} aria-hidden />
          </button>
        </div>
      )}

      <div className="setlist-actions">
        {present.length > 0 && (
          <Link className="button" to={setlistSongPath(id, present[0])}>
            <Play size={18} aria-hidden /> Play through
          </Link>
        )}
        {present.length > 0 && (
          <Link className="chip-button" to={`/setlist/${id}/print`}>
            <Printer size={16} aria-hidden /> Print
          </Link>
        )}
        <button
          className="chip-button"
          onClick={() => {
            if (window.confirm(`Delete the setlist "${list.name}"? The songs stay in your library.`)) {
              deleteSetlist(id);
              navigate('/setlists');
            }
          }}
        >
          <Trash2 size={16} aria-hidden /> Delete setlist
        </button>
      </div>

      {present.length ? (
        <ol className="setlist-songs">
          {present.map((songId, i) => {
            const song = findSong(songId)!;
            return (
              <li key={songId}>
                <span className="setlist-pos">{i + 1}</span>
                <Link to={setlistSongPath(id, songId)} className="setlist-song">
                  <strong>{song.meta.title}</strong>
                  <span className="muted small">
                    {song.meta.artist}
                    {song.meta.key ? ` · ${song.meta.key}` : ''}
                  </span>
                </Link>
                <span className="setlist-buttons">
                  <button
                    className="icon-button"
                    aria-label={`Move ${song.meta.title} up`}
                    disabled={i === 0}
                    onClick={() => moveInSetlist(id, list.songs.indexOf(songId), list.songs.indexOf(present[i - 1]))}
                  >
                    <ArrowUp size={18} aria-hidden />
                  </button>
                  <button
                    className="icon-button"
                    aria-label={`Move ${song.meta.title} down`}
                    disabled={i === present.length - 1}
                    onClick={() => moveInSetlist(id, list.songs.indexOf(songId), list.songs.indexOf(present[i + 1]))}
                  >
                    <ArrowDown size={18} aria-hidden />
                  </button>
                  <button
                    className="icon-button"
                    aria-label={`Remove ${song.meta.title} from the setlist`}
                    onClick={() => removeFromSetlist(id, songId)}
                  >
                    <X size={18} aria-hidden />
                  </button>
                </span>
              </li>
            );
          })}
        </ol>
      ) : (
        <p className="muted">No songs yet. Add some below.</p>
      )}
      {missing > 0 && (
        <p className="muted small">
          {missing} {missing === 1 ? 'song is' : 'songs are'} not on this device (deleted, or not synced yet).
        </p>
      )}

      <div className="card setlist-add">
        <h2>Add songs</h2>
        <input
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Type a title or artist"
          aria-label="Find a song to add"
        />
        {found.length > 0 && (
          <ul className="plain-list">
            {found.map((s) => (
              <li key={s.id} className="setlist-found">
                <span>
                  {s.meta.title} <span className="muted small">{s.meta.artist}</span>
                </span>
                <button
                  className="chip-button"
                  aria-label={`Add ${s.meta.title}`}
                  onClick={() => addToSetlist(id, s.id)}
                >
                  <Plus size={16} aria-hidden /> Add
                </button>
              </li>
            ))}
          </ul>
        )}
        {query.trim() && !found.length && <p className="muted small">No other songs match.</p>}
      </div>
    </div>
  );
}

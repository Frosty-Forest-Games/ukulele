import { useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { ListMusic, Plus, Search, SlidersHorizontal, X } from 'lucide-react';
import { artistPath, languageName, useLibrary } from '../lib/library';
import {
  COLLECTIONS,
  SORTS,
  countIn,
  filterOptions,
  filterSongs,
  type Collection,
  type Filters,
  type SortBy,
} from '../lib/search';
import { useDeviceData } from '../lib/store';
import SongCard from '../components/SongCard';


function readFilters(p: URLSearchParams): Filters {
  const num = (v: string | null) => (v ? Number(v) : undefined);
  return {
    q: p.get('q') ?? undefined,
    collection: (p.get('c') as Collection) ?? undefined,
    artist: p.get('artist') ?? undefined,
    language: p.get('lang') ?? undefined,
    difficulty: num(p.get('diff')),
    hasTabs: p.get('tabs') === '1' || undefined,
    key: p.get('key') ?? undefined,
    tag: p.get('tag') ?? undefined,
    playable: p.get('play') === '1' || undefined,
    sort: (p.get('sort') as SortBy) ?? undefined,
  };
}

const FILTER_PARAMS = ['artist', 'lang', 'diff', 'tabs', 'key', 'tag', 'play'];

export default function LibraryPage() {
  const [params, setParams] = useSearchParams();
  const view = params.get('view') === 'artists' ? 'artists' : 'songs';
  const data = useDeviceData();
  const { songs } = useLibrary();
  const options = useMemo(() => filterOptions(songs), [songs]);
  const f = readFilters(params);
  const activeFilters = FILTER_PARAMS.filter((k) => params.get(k)).length;
  const [showFilters, setShowFilters] = useState(activeFilters > 0);

  const set = (key: string, value: string | undefined) => {
    const next = new URLSearchParams(params);
    if (value === undefined || value === '') next.delete(key);
    else next.set(key, value);
    // Typing in the search box shouldn't fill the back button with every letter.
    setParams(next, { replace: key === 'q' });
  };
  const clearFilters = () => {
    const next = new URLSearchParams(params);
    FILTER_PARAMS.forEach((k) => next.delete(k));
    setParams(next);
  };

  // f is rebuilt from params on every render, so params is what to watch.
  const list = useMemo(() => filterSongs(songs, f, data), [params, data, songs]);

  return (
    <div className="page">
      <div className="page-head">
        <h1>Library</h1>
        <span className="page-head-buttons">
          <Link to="/setlists" className="chip-button">
            <ListMusic size={16} aria-hidden /> Setlists
          </Link>
          <Link to="/import" className="chip-button">
            <Plus size={16} aria-hidden /> Add a song
          </Link>
        </span>
      </div>

      <div className="segmented" role="tablist" aria-label="Show">
        <button role="tab" aria-selected={view === 'songs'} onClick={() => set('view', undefined)}>
          Songs
        </button>
        <button role="tab" aria-selected={view === 'artists'} onClick={() => set('view', 'artists')}>
          Artists
        </button>
      </div>

      {view === 'artists' ? (
        <ArtistList />
      ) : (
        <>
          <div className="search-row">
            <label className="search-box">
              <Search size={18} aria-hidden />
              <input
                type="search"
                placeholder="Search title, artist or lyrics"
                aria-label="Search songs"
                value={f.q ?? ''}
                onChange={(e) => set('q', e.target.value)}
              />
              {f.q && (
                <button className="icon-button" aria-label="Clear search" onClick={() => set('q', undefined)}>
                  <X size={18} aria-hidden />
                </button>
              )}
            </label>
            <button
              className={activeFilters ? 'chip-button active' : 'chip-button'}
              aria-expanded={showFilters}
              onClick={() => setShowFilters(!showFilters)}
            >
              <SlidersHorizontal size={18} aria-hidden /> Filters{activeFilters ? ` (${activeFilters})` : ''}
            </button>
          </div>

          <div className="chip-row" role="tablist" aria-label="Collection">
            {COLLECTIONS.map((c) => (
              <button
                key={c.value}
                role="tab"
                aria-selected={(f.collection ?? 'all') === c.value}
                className="chip"
                onClick={() => set('c', c.value === 'all' ? undefined : c.value)}
              >
                {c.label} <span className="chip-count">{countIn(songs, c.value, data)}</span>
              </button>
            ))}
          </div>

          {showFilters && (
            <div className="filters card">
              <label>
                <span>Artist</span>
                <select aria-label="Artist" value={f.artist ?? ''} onChange={(e) => set('artist', e.target.value)}>
                  <option value="">Any</option>
                  {options.artists.map((a) => (
                    <option key={a}>{a}</option>
                  ))}
                </select>
              </label>
              <label>
                <span>Language</span>
                <select aria-label="Language" value={f.language ?? ''} onChange={(e) => set('lang', e.target.value)}>
                  <option value="">Any</option>
                  {options.languages.map((l) => (
                    <option key={l} value={l}>
                      {languageName(l)}
                    </option>
                  ))}
                </select>
              </label>
              <label>
                <span>Difficulty</span>
                <select aria-label="Difficulty" value={f.difficulty ?? ''} onChange={(e) => set('diff', e.target.value)}>
                  <option value="">Any</option>
                  {[1, 2, 3, 4, 5].map((d) => (
                    <option key={d} value={d} disabled={!options.difficulties.includes(d)}>
                      {'●'.repeat(d)}
                      {'○'.repeat(5 - d)} ({d})
                    </option>
                  ))}
                </select>
              </label>
              <label>
                <span>Key</span>
                <select aria-label="Key" value={f.key ?? ''} onChange={(e) => set('key', e.target.value)} disabled={!options.keys.length}>
                  <option value="">{options.keys.length ? 'Any' : 'No keys set yet'}</option>
                  {options.keys.map((k) => (
                    <option key={k}>{k}</option>
                  ))}
                </select>
              </label>
              <label>
                <span>Tag</span>
                <select aria-label="Tag" value={f.tag ?? ''} onChange={(e) => set('tag', e.target.value)} disabled={!options.tags.length}>
                  <option value="">{options.tags.length ? 'Any' : 'No tags yet'}</option>
                  {options.tags.map((t) => (
                    <option key={t}>{t}</option>
                  ))}
                </select>
              </label>
              <label className="check">
                <input
                  type="checkbox"
                  checked={!!f.hasTabs}
                  onChange={(e) => set('tabs', e.target.checked ? '1' : undefined)}
                />
                <span>Has tabs</span>
              </label>
              <label className="check">
                <input
                  type="checkbox"
                  checked={!!f.playable}
                  onChange={(e) => set('play', e.target.checked ? '1' : undefined)}
                />
                <span>Playable with my chords</span>
              </label>
              <label>
                <span>Sort by</span>
                <select aria-label="Sort by" value={f.sort ?? ''} onChange={(e) => set('sort', e.target.value)}>
                  <option value="">{(f.collection ?? 'all') === 'recent' ? 'Recently opened' : 'Title'}</option>
                  {SORTS.map((s) => (
                    <option key={s.value} value={s.value}>
                      {s.label}
                    </option>
                  ))}
                </select>
              </label>
              {activeFilters > 0 && (
                <button className="button ghost" onClick={clearFilters}>
                  Clear filters
                </button>
              )}
            </div>
          )}

          {list.length ? (
            <ul className="song-list">
              {list.map((s) => (
                <SongCard key={s.id} song={s} />
              ))}
            </ul>
          ) : (
            <p className="empty muted">{emptyMessage(f)}</p>
          )}
        </>
      )}
    </div>
  );
}

function emptyMessage(f: Filters): string {
  if (f.q) return `No songs match "${f.q}".`;
  switch (f.collection) {
    case 'favorites':
      return 'No favorites yet. Open a song and tap the heart, or use a song’s ⋯ menu.';
    case 'recent':
      return 'Songs you open will show up here.';
    case 'learning':
      return 'No songs marked Learning yet. Use a song’s ⋯ menu or the status on its page.';
    case 'learned':
      return 'No songs marked Learned yet.';
    case 'archived':
      return 'The archive is empty. Archived songs are hidden everywhere else.';
    default:
      return 'No songs match these filters.';
  }
}

function ArtistList() {
  const { artists, songsBy } = useLibrary();
  return (
    <ul className="song-list">
      {artists.map((a) => {
        const n = songsBy(a.name).length;
        return (
          <li key={a.name} className="song-card">
            <div className="song-card-main">
              <Link to={artistPath(a.name)} className="song-title stretched-link">
                {a.name}
              </Link>
            </div>
            <span className="muted">
              {n} {n === 1 ? 'song' : 'songs'}
            </span>
          </li>
        );
      })}
    </ul>
  );
}

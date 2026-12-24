// Search, filters and sorting for the song list.
import type { Song } from './song';
import { statusOf, type DeviceData, type Status } from './store';
import { allPlayable } from './chordPrefs';
import { transposer } from './chords';
import { ownNames } from './ownChords';

/** Lower-case and without accents, so "cancion" finds "Canción" and "ё" matches "е". */
export function normalize(text: string): string {
  return text.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();
}

export type Collection = 'all' | 'favorites' | 'recent' | Status;

export const COLLECTIONS: { value: Collection; label: string }[] = [
  { value: 'all', label: 'All' },
  { value: 'favorites', label: 'Favorites' },
  { value: 'recent', label: 'Recent' },
  { value: 'learning', label: 'Learning' },
  { value: 'learned', label: 'Learned' },
  { value: 'unlearned', label: 'To learn' },
  { value: 'archived', label: 'Archived' },
];

export type SortBy = 'title' | 'artist' | 'opened' | 'added' | 'difficulty';

export const SORTS: { value: SortBy; label: string }[] = [
  { value: 'title', label: 'Title' },
  { value: 'artist', label: 'Artist' },
  { value: 'opened', label: 'Recently opened' },
  { value: 'added', label: 'Recently added' },
  { value: 'difficulty', label: 'Difficulty' },
];

export interface Filters {
  q?: string;
  collection?: Collection;
  artist?: string;
  language?: string;
  difficulty?: number;
  hasTabs?: boolean;
  key?: string;
  tag?: string;
  /** Only songs whose chords are all in "My chords". */
  playable?: boolean;
  sort?: SortBy;
}

export const RECENT_LIMIT = 20;

const searchText = new WeakMap<Song, string>();
function haystack(song: Song): string {
  let text = searchText.get(song);
  if (text === undefined) {
    text = normalize([song.meta.title, song.meta.artist, song.plainText].join('\n'));
    searchText.set(song, text);
  }
  return text;
}

/** True when every chord of the song, in its current key, is one of "My chords". */
export function isPlayable(song: Song, data: DeviceData): boolean {
  const t = transposer(song.meta.key, song.chords, data.songs[song.id]?.transpose ?? 0, ownNames(data));
  return allPlayable(song.chords.map(t.chord), data);
}

export function hasTabs(song: Song): boolean {
  return song.sections.some((s) => s.kind === 'tab' || s.lines.some((l) => l.kind === 'tab'));
}

function inCollection(song: Song, collection: Collection, data: DeviceData): boolean {
  const state = data.songs[song.id];
  const status = statusOf(state);
  switch (collection) {
    case 'all':
      return status !== 'archived';
    case 'favorites':
      return !!state?.favorite && status !== 'archived';
    case 'recent':
      return !!state?.lastOpened;
    default:
      return status === collection;
  }
}

function addedTime(song: Song, data: DeviceData): number {
  if (song.meta.added) {
    const t = Date.parse(song.meta.added);
    if (!Number.isNaN(t)) return t;
  }
  return data.songs[song.id]?.firstSeen ?? 0;
}

export function filterSongs(songs: Song[], f: Filters, data: DeviceData): Song[] {
  const words = normalize(f.q ?? '')
    .split(/\s+/)
    .filter(Boolean);
  const collection = f.collection ?? 'all';
  const list = songs.filter(
    (s) =>
      inCollection(s, collection, data) &&
      words.every((w) => haystack(s).includes(w)) &&
      (!f.artist || s.meta.artist === f.artist) &&
      (!f.language || s.meta.language === f.language) &&
      (!f.difficulty || s.meta.difficulty === f.difficulty) &&
      (!f.hasTabs || hasTabs(s)) &&
      (!f.key || s.meta.key === f.key) &&
      (!f.tag || s.meta.tags.includes(f.tag)) &&
      (!f.playable || isPlayable(s, data)),
  );

  // "Recent" is always newest first, unless another sort is chosen.
  const sort = f.sort ?? (collection === 'recent' ? 'opened' : 'title');
  const byTitle = (a: Song, b: Song) => a.meta.title.localeCompare(b.meta.title);
  const compare: Record<SortBy, (a: Song, b: Song) => number> = {
    title: byTitle,
    artist: (a, b) => a.meta.artist.localeCompare(b.meta.artist) || byTitle(a, b),
    opened: (a, b) =>
      (data.songs[b.id]?.lastOpened ?? 0) - (data.songs[a.id]?.lastOpened ?? 0) || byTitle(a, b),
    added: (a, b) => addedTime(b, data) - addedTime(a, data) || byTitle(a, b),
    // Songs without a difficulty go last.
    difficulty: (a, b) => (a.meta.difficulty ?? 99) - (b.meta.difficulty ?? 99) || byTitle(a, b),
  };
  const sorted = list.sort(compare[sort]);
  return collection === 'recent' ? sorted.slice(0, RECENT_LIMIT) : sorted;
}

export function countIn(songs: Song[], collection: Collection, data: DeviceData): number {
  const n = songs.filter((s) => inCollection(s, collection, data)).length;
  return collection === 'recent' ? Math.min(n, RECENT_LIMIT) : n;
}

/** The choices that exist in the library, for the filter menus. */
export function filterOptions(songs: Song[]) {
  const uniq = (values: (string | number | undefined)[]) =>
    [...new Set(values.filter((v) => v !== undefined && v !== ''))].sort((a, b) =>
      String(a).localeCompare(String(b), undefined, { numeric: true }),
    );
  return {
    artists: uniq(songs.map((s) => s.meta.artist)) as string[],
    languages: uniq(songs.map((s) => s.meta.language)) as string[],
    difficulties: uniq(songs.map((s) => s.meta.difficulty)) as number[],
    keys: uniq(songs.map((s) => s.meta.key)) as string[],
    tags: uniq(songs.flatMap((s) => s.meta.tags)) as string[],
    anyTabs: songs.some(hasTabs),
  };
}

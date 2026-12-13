// The song library: songs from the songs/ folder, plus songs added in the app,
// with any edits made in the app (saved on this device).
import { useMemo } from 'react';
import { parseSong, type Song } from './song';
import { useDeviceData, type DeviceData } from './store';
import artistsJson from '../../songs/artists.json';

export interface Artist {
  name: string;
  bio?: string;
  spotify?: string;
  photo?: string;
}

const files = import.meta.glob('../../songs/*.cho', {
  query: '?raw',
  import: 'default',
  eager: true,
}) as Record<string, string>;

/** Song-file text of the songs in the songs/ folder, by id. */
export const builtInText: Record<string, string> = Object.fromEntries(
  Object.entries(files).map(([path, text]) => [path.split('/').pop()!.replace(/\.cho$/, ''), text]),
);

const parsed = new Map<string, Song>();
/** Reading a song once per text, so unchanged songs aren't read again. */
function read(id: string, text: string): Song {
  const key = `${id}\n${text}`;
  let song = parsed.get(key);
  if (!song) {
    song = parseSong(text, id);
    parsed.set(key, song);
  }
  return song;
}

/** The song as first added (song folder or app import): what "Restore original" goes back to. */
export function originalText(id: string, data: DeviceData): string | undefined {
  return builtInText[id] ?? data.userSongs[id];
}

/** The song as it is now: edited in the app, or the original. */
export function currentText(id: string, data: DeviceData): string | undefined {
  return data.songs[id]?.edited ?? originalText(id, data);
}

/** Edited in the app (and different from the original). */
export function isEdited(id: string, data: DeviceData): boolean {
  const edited = data.songs[id]?.edited;
  return edited !== undefined && edited !== originalText(id, data);
}

/** Added in the app, not (yet) in the songs folder. */
export function isUserSong(id: string, data: DeviceData): boolean {
  return !(id in builtInText) && id in data.userSongs;
}

export function allSongIds(data: DeviceData): string[] {
  return [...new Set([...Object.keys(builtInText), ...Object.keys(data.userSongs)])];
}

export function buildSongs(data: DeviceData): Song[] {
  return allSongIds(data)
    .map((id) => read(id, currentText(id, data)!))
    .sort((a, b) => a.meta.title.localeCompare(b.meta.title));
}

const artistDetails = new Map((artistsJson as Artist[]).map((a) => [a.name, a]));

export interface Library {
  songs: Song[];
  artists: Artist[];
  findSong: (id: string) => Song | undefined;
  findArtist: (name: string) => Artist | undefined;
  songsBy: (name: string) => Song[];
}

export function makeLibrary(songs: Song[]): Library {
  const artists = [...new Set([...songs.map((s) => s.meta.artist), ...artistDetails.keys()])]
    .filter(Boolean)
    .sort((a, b) => a.localeCompare(b))
    .map((name) => artistDetails.get(name) ?? { name });
  return {
    songs,
    artists,
    findSong: (id) => songs.find((s) => s.id === id),
    findArtist: (name) => artists.find((a) => a.name === name),
    songsBy: (name) => songs.filter((s) => s.meta.artist === name),
  };
}

/** The whole library, kept up to date as songs are added or edited. */
export function useLibrary(): Library {
  const data = useDeviceData();
  // Songs are only read again when their text changes (see `read`), so this is quick.
  return useMemo(() => makeLibrary(buildSongs(data)), [data]);
}

export function artistPath(name: string): string {
  return `/artist/${encodeURIComponent(name)}`;
}

export function spotifySearchUrl(query: string): string {
  return `https://open.spotify.com/search/${encodeURIComponent(query)}`;
}

export { languageName } from './language';

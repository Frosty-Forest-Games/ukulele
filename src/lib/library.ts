// Loads every song file from the songs/ folder when the app is built.
import { parseSong, type Song } from './song';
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

export const songs: Song[] = Object.entries(files)
  .map(([path, text]) => parseSong(text, path.split('/').pop()!.replace(/\.cho$/, '')))
  .sort((a, b) => a.meta.title.localeCompare(b.meta.title));

const artistDetails = new Map((artistsJson as Artist[]).map((a) => [a.name, a]));

/** Every artist that has songs, plus any listed in artists.json, A to Z. */
export const artists: Artist[] = [
  ...new Set([...songs.map((s) => s.meta.artist), ...artistDetails.keys()]),
]
  .filter(Boolean)
  .sort((a, b) => a.localeCompare(b))
  .map((name) => artistDetails.get(name) ?? { name });

export function findSong(id: string): Song | undefined {
  return songs.find((s) => s.id === id);
}

export function findArtist(name: string): Artist | undefined {
  return artists.find((a) => a.name === name);
}

export function songsBy(name: string): Song[] {
  return songs.filter((s) => s.meta.artist === name);
}

export function artistPath(name: string): string {
  return `/artist/${encodeURIComponent(name)}`;
}

/** Spotify search. For a song, open the "Songs" results so the track is first, not the artist. */
export function spotifySearchUrl(query: string, kind: 'song' | 'artist' = 'song'): string {
  const base = `https://open.spotify.com/search/${encodeURIComponent(query)}`;
  return kind === 'song' ? `${base}/tracks` : `${base}/artists`;
}

export const LANGUAGE_NAMES: Record<string, string> = {
  en: 'English',
  es: 'Spanish',
  ru: 'Russian',
  fr: 'French',
  de: 'German',
  it: 'Italian',
  pt: 'Portuguese',
  uk: 'Ukrainian',
  haw: 'Hawaiian',
};

export function languageName(code: string): string {
  return LANGUAGE_NAMES[code] ?? code.toUpperCase();
}

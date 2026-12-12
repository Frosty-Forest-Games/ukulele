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

export const artists: Artist[] = artistsJson as Artist[];

export function findSong(id: string): Song | undefined {
  return songs.find((s) => s.id === id);
}

export const LANGUAGE_NAMES: Record<string, string> = {
  en: 'English',
  es: 'Spanish',
  ru: 'Russian',
};

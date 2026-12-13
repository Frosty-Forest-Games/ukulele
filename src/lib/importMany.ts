// Adding many songs at once: splitting one paste (or file) into songs.
import { looksLikeChordPro } from './importPaste';

/** A line of only dashes, equals signs or stars (3 or more) separates songs. */
const SEPARATOR = /^\s*(?:-{3,}|={3,}|\*{3,}|_{3,})\s*$/;
const NEW_SONG = /^\s*\{\s*(?:new_song|ns)\s*\}\s*$/i;
const TITLE = /^\s*\{\s*(?:title|t)\s*:/i;

/** Splits text holding one or more songs. Never changes a song's lines. */
export function splitSongs(text: string): string[] {
  const lines = text.replace(/^﻿/, '').replace(/\r\n?/g, '\n').split('\n');
  const songs: string[][] = [[]];
  const chordPro = looksLikeChordPro(text);
  for (const line of lines) {
    const current = songs[songs.length - 1];
    if (SEPARATOR.test(line) || NEW_SONG.test(line)) {
      songs.push([]);
      continue;
    }
    // In song files, a second {title: …} starts the next song.
    if (chordPro && TITLE.test(line) && current.some((l) => TITLE.test(l))) songs.push([]);
    songs[songs.length - 1].push(line);
  }
  return songs.map((s) => s.join('\n').trim()).filter((s) => /\S/.test(s) && s.split('\n').length >= 2);
}

/** "My_Song - Artist.cho" → "My Song - Artist". */
export function titleFromFileName(name: string): string {
  return name
    .replace(/\.[^.]+$/, '')
    .replace(/[_]+/g, ' ')
    .trim();
}

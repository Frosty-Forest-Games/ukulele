// Converts a song copied from a chords website (chords on their own line,
// above the lyrics) into the app's song file format (ChordPro).
//
// Each chord is pinned to the exact letter it sits over in the pasted text.
// Words are never changed, except that look-alike letters from other alphabets
// hidden inside English words are swapped for the normal letter (see fixLookalikes).
// This file must not import anything (type-only imports are fine): the bulk-import script runs it directly.
import type { Song } from './song';

const CHORD_RE =
  /^[A-G](?:#|b)?(?:maj|min|m|M|dim|aug|sus|add|\+|°|ø)?\d*(?:(?:maj|min|sus|add|dim|aug|b|#|\+|-)\d+)*(?:\([^)]*\))?(?:\/[A-G](?:#|b)?)?$/;
const NO_CHORD_RE = /^(?:N\.?C\.?|\(?x\d+\)?|\|+|-+|%)$/i;

const LABEL_RE =
  /^\s*(?:\[\s*([A-Za-z][\w\s'.-]*?)\s*\]|([A-Za-z][A-Za-z\s]*?\d*)\s*:)\s*$/;
const LABEL_WORDS =
  /^(verse|chorus|pre-?chorus|bridge|intro|outro|instrumental|interlude|solo|refrain|hook|coda|ending|break|tag)\b/i;

export interface ImportResult {
  text: string;
  title: string;
  artist: string;
  warnings: string[];
}

export interface ImportOptions {
  title?: string;
  artist?: string;
  language?: string;
  /** Date added, YYYY-MM-DD. */
  added?: string;
  /** Look for title and artist on the first two lines (default: yes). */
  header?: boolean;
  /** Names of the owner's own chords ("Spooky C"): read as chords too. */
  ownChords?: readonly string[];
}

export function isChordToken(token: string): boolean {
  return CHORD_RE.test(token);
}

/** Splits a line at its spaces, but keeps the owner's own chord names in one piece, even with spaces in them. */
function tokensOf(line: string, own: readonly string[]): { col: number; name: string; own: boolean }[] {
  const names = [...own].sort((a, b) => b.length - a.length);
  const out: { col: number; name: string; own: boolean }[] = [];
  for (let i = 0; i < line.length; ) {
    if (/\s/.test(line[i])) {
      i++;
      continue;
    }
    const mine = names.find((n) => line.startsWith(n, i) && /^(\s|$)/.test(line.slice(i + n.length)));
    const name = mine ?? line.slice(i).match(/^\S+/)![0];
    out.push({ col: i, name, own: mine !== undefined });
    i += name.length;
  }
  return out;
}

/** A line made only of chord names (and things like N.C. or x2). */
export function isChordLine(line: string, own: readonly string[] = []): boolean {
  const tokens = tokensOf(line, own);
  return (
    tokens.some((t) => t.own || isChordToken(t.name)) &&
    tokens.every((t) => t.own || isChordToken(t.name) || NO_CHORD_RE.test(t.name))
  );
}

/** Returns the label for lines like "[Verse 1]" or "Chorus:", or null. */
export function sectionLabel(line: string): string | null {
  const m = line.match(LABEL_RE);
  if (!m) return null;
  const label = (m[1] ?? m[2]).trim();
  return LABEL_WORDS.test(label) ? label : null;
}

function sectionKind(label: string): string {
  const word = label.toLowerCase();
  if (word.startsWith('verse')) return 'verse';
  if (/^(chorus|refrain|hook)/.test(word)) return 'chorus';
  if (/^pre-?chorus/.test(word)) return 'verse';
  if (word.startsWith('bridge')) return 'bridge';
  if (word.startsWith('intro')) return 'intro';
  if (/^(outro|ending|coda|tag)/.test(word)) return 'outro';
  return 'instrumental'; // instrumental, interlude, solo, break
}

/** Chord names and their column, e.g. "  Am   G" → [{col:2,name:'Am'}, {col:7,name:'G'}]. */
function chordsWithColumns(line: string, own: readonly string[]): { col: number; name: string }[] {
  const out: { col: number; name: string }[] = [];
  for (const t of tokensOf(line, own)) {
    const name = t.name === 'NC' || /^N\.C\.?$/i.test(t.name) ? 'N.C.' : t.name;
    if (t.own || isChordToken(name) || name === 'N.C.') out.push({ col: t.col, name });
  }
  return out;
}

/** Puts each chord into the lyric line at the column it sat over. */
export function mergeChords(chordLine: string, lyric: string, own: readonly string[] = []): string {
  const chords = chordsWithColumns(chordLine, own);
  let text = lyric;
  const last = chords[chords.length - 1];
  // A chord sitting past the end of the words: pad with spaces so it keeps its place.
  if (last && last.col > text.length) text = text.padEnd(last.col, ' ');
  for (let i = chords.length - 1; i >= 0; i--) {
    const { col, name } = chords[i];
    text = text.slice(0, col) + `[${name}]` + text.slice(col);
  }
  return text;
}

// Letters from other alphabets that look identical to English ones.
const LOOKALIKES: Record<string, string> = {
  а: 'a', е: 'e', о: 'o', р: 'p', с: 'c', у: 'y', х: 'x', і: 'i', ј: 'j', ѕ: 's',
  А: 'A', В: 'B', Е: 'E', К: 'K', М: 'M', Н: 'H', О: 'O', Р: 'P', С: 'C', Т: 'T', Х: 'X', І: 'I',
  ο: 'o', α: 'a', ε: 'e', Ο: 'O', Α: 'A', Ε: 'E',
};

/**
 * Swaps look-alike letters hidden inside otherwise-English words (some chord
 * websites add them on purpose). Words written fully in another alphabet are
 * left alone. Returns the fixed line and how many letters were swapped.
 */
export function fixLookalikes(line: string): { line: string; fixed: number } {
  let fixed = 0;
  const out = line.replace(/[\p{L}\p{M}'’]+/gu, (word) => {
    if (!/[A-Za-z]/.test(word)) return word; // a real Russian/Greek word
    return word.replace(/[^\x00-\x7F]/g, (ch) => {
      if (LOOKALIKES[ch]) {
        fixed++;
        return LOOKALIKES[ch];
      }
      return ch;
    });
  });
  return { line: out, fixed };
}

export function convertChordSheet(source: string, options: ImportOptions = {}): ImportResult {
  const warnings: string[] = [];
  const own = options.ownChords ?? [];
  const lines = source
    .replace(/^﻿/, '')
    .replace(/\r\n?/g, '\n')
    .split('\n')
    .map((l) => l.replace(/\s+$/, ''));

  // Title and artist on the first two lines, if they are there.
  let title = options.title ?? '';
  let artist = options.artist ?? '';
  let start = 0;
  const firstTwo = lines.slice(0, 2);
  const looksLikeHeader =
    firstTwo.length === 2 && firstTwo.every((l) => l.trim() && !isChordLine(l, own) && !sectionLabel(l));
  if (options.header === false) {
    // The caller already took care of title and artist.
  } else if (looksLikeHeader) {
    title = title || firstTwo[0].trim();
    artist = artist || firstTwo[1].trim().replace(/^by\s+/i, '');
    start = 2;
  } else {
    warnings.push('No title and artist found on the first two lines.');
  }

  const body: string[] = [];
  let open: string | null = null; // the {start_of_…} kind currently open
  let capo: number | undefined;
  let lookalikes = 0;
  const lookalikeLines: number[] = [];

  const close = () => {
    if (open) {
      while (body.length && body[body.length - 1] === '') body.pop();
      body.push(`{end_of_${open}}`, '');
      open = null;
    }
  };

  for (let i = start; i < lines.length; i++) {
    const line = lines[i];
    const trimmed = line.trim();

    if (!trimmed) {
      if (body.length && body[body.length - 1] !== '' && !body[body.length - 1].startsWith('{start_of')) {
        body.push('');
      }
      continue;
    }

    const capoMatch = trimmed.match(/^capo\s*:?\s*(\d+)/i);
    if (capoMatch) {
      capo = parseInt(capoMatch[1], 10);
      continue;
    }

    const label = sectionLabel(line);
    if (label) {
      close();
      open = sectionKind(label);
      body.push(`{start_of_${open}: ${label}}`);
      continue;
    }

    if (isChordLine(line, own)) {
      const next = lines[i + 1];
      const nextIsLyric = next !== undefined && next.trim() !== '' && !isChordLine(next, own) && !sectionLabel(next);
      if (nextIsLyric) {
        const fixed = fixLookalikes(next);
        if (fixed.fixed) {
          lookalikes += fixed.fixed;
          lookalikeLines.push(i + 2);
        }
        body.push(mergeChords(line, fixed.line, own));
        i++;
      } else {
        body.push(chordsWithColumns(line, own).map((c) => `[${c.name}]`).join(' '));
      }
      continue;
    }

    // Pronunciation / translation lines and comments written in song-file style stay as they are.
    if (/^@(en|ru|mean-en|mean-ru)\s*:/.test(trimmed) || /^\{\s*(comment|c|ci|comment_italic)\s*:.*\}$/.test(trimmed)) {
      body.push(trimmed);
      continue;
    }

    const fixed = fixLookalikes(line);
    if (fixed.fixed) {
      lookalikes += fixed.fixed;
      lookalikeLines.push(i + 1);
    }
    // A line starting with { or @ or # would be misread as a song-file instruction.
    body.push(/^[{@#]/.test(fixed.line.trimStart()) ? ` ${fixed.line}` : fixed.line);
  }
  close();
  while (body.length && body[body.length - 1] === '') body.pop();

  if (lookalikes) {
    warnings.push(
      `Swapped ${lookalikes} hidden look-alike letter(s) for normal English letters (line ${lookalikeLines.join(', ')}).`,
    );
  }

  const header = [
    `{title: ${title || 'Untitled'}}`,
    `{artist: ${artist || 'Unknown artist'}}`,
    `{language: ${options.language ?? 'en'}}`,
  ];
  if (options.added) header.push(`{added: ${options.added}}`);
  if (capo !== undefined) header.push(`{capo: ${capo}}`);

  return { text: [...header, '', ...body, ''].join('\n'), title, artist, warnings };
}

const HEADER_LINE = /^\{\s*([\w-]+)\s*:\s*(.*?)\s*\}$/;

function readHeader(text: string): { entries: [string, string][]; body: string } {
  const lines = text.split('\n');
  const entries: [string, string][] = [];
  let i = 0;
  for (; i < lines.length; i++) {
    const m = lines[i].match(HEADER_LINE);
    if (!m || /^(start|end)_of_/.test(m[1])) break;
    entries.push([m[1], m[2]]);
  }
  return { entries, body: lines.slice(i).join('\n') };
}

/**
 * When a song is converted again, keeps the details added to the old song file
 * (key, tags, tempo, language, Spotify link…). Title and artist come from the
 * new conversion; everything else in the old file wins.
 */
export function keepSongDetails(newText: string, oldText: string): string {
  const fresh = readHeader(newText);
  const old = readHeader(oldText);
  const merged = new Map(fresh.entries);
  for (const [name, value] of old.entries) {
    if (name === 'title' || name === 'artist') continue;
    merged.set(name, value);
  }
  const header = [...merged].map(([name, value]) => `{${name}: ${value}}`);
  return [...header, fresh.body.replace(/^\n*/, '\n')].join('\n');
}

/**
 * A song as plain text, chords on their own line above the words: the same
 * shape as text pasted from a chords website, so it can be edited as a whole
 * and pasted back in. Words are kept exactly.
 */
export function songToChordSheet(song: Song): string {
  const out: string[] = [song.meta.title, song.meta.artist, ''];
  const KIND_LABEL: Record<string, string> = {
    verse: 'Verse', chorus: 'Chorus', bridge: 'Bridge', intro: 'Intro', outro: 'Outro', instrumental: 'Instrumental', tab: 'Tab',
  };
  for (const section of song.sections) {
    const label = section.label || KIND_LABEL[section.kind];
    if (label) out.push(`[${sectionLabel(`[${label}]`) ? label : KIND_LABEL[section.kind] ?? 'Verse'}]`);
    for (const line of section.lines) {
      if (line.kind === 'lyric') {
        let words = '';
        let chordLine = '';
        // A long chord name can leave no room for the next chord above its letter:
        // such a line is written with the chords in [brackets] inside the words.
        let inline = '';
        let crowded = false;
        for (const chunk of line.chunks) {
          if (chunk.chord) {
            const at = Math.max(words.length, chordLine.length ? chordLine.length + 1 : 0);
            if (at > words.length) crowded = true;
            inline += `[${chunk.chord}]`;
            chordLine = chordLine.padEnd(at, ' ') + chunk.chord;
          }
          words += chunk.text;
          inline += chunk.text;
        }
        if (crowded) {
          out.push(inline);
        } else {
          if (chordLine) out.push(chordLine);
          out.push(words.trim() ? words : ' ');
        }
        const x = line.extras;
        if (x.en) out.push(`@en: ${x.en}`);
        if (x.ru) out.push(`@ru: ${x.ru}`);
        if (x.meanEn) out.push(`@mean-en: ${x.meanEn}`);
        if (x.meanRu) out.push(`@mean-ru: ${x.meanRu}`);
      } else if (line.kind === 'chords') {
        out.push(line.chords.join('  '));
      } else if (line.kind === 'tab') {
        out.push(line.text);
      } else {
        out.push(`{comment: ${line.text}}`);
      }
    }
    out.push('');
  }
  return out.join('\n').replace(/\n+$/, '\n');
}

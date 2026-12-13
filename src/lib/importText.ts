// Converts a song copied from a chords website (chords on their own line,
// above the lyrics) into the app's song file format (ChordPro).
//
// Each chord is pinned to the exact letter it sits over in the pasted text.
// Words are never changed, except that look-alike letters from other alphabets
// hidden inside English words are swapped for the normal letter (see fixLookalikes).
// This file must not import anything: the bulk-import script runs it directly.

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
}

export function isChordToken(token: string): boolean {
  return CHORD_RE.test(token);
}

/** A line made only of chord names (and things like N.C. or x2). */
export function isChordLine(line: string): boolean {
  const tokens = line.trim().split(/\s+/).filter(Boolean);
  return tokens.length > 0 && tokens.some(isChordToken) && tokens.every((t) => isChordToken(t) || NO_CHORD_RE.test(t));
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
function chordsWithColumns(line: string): { col: number; name: string }[] {
  const out: { col: number; name: string }[] = [];
  const re = /\S+/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(line))) {
    const name = m[0] === 'NC' || /^N\.C\.?$/i.test(m[0]) ? 'N.C.' : m[0];
    if (isChordToken(name) || name === 'N.C.') out.push({ col: m.index, name });
  }
  return out;
}

/** Puts each chord into the lyric line at the column it sat over. */
export function mergeChords(chordLine: string, lyric: string): string {
  const chords = chordsWithColumns(chordLine);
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
    firstTwo.length === 2 && firstTwo.every((l) => l.trim() && !isChordLine(l) && !sectionLabel(l));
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

    if (isChordLine(line)) {
      const next = lines[i + 1];
      const nextIsLyric = next !== undefined && next.trim() !== '' && !isChordLine(next) && !sectionLabel(next);
      if (nextIsLyric) {
        const fixed = fixLookalikes(next);
        if (fixed.fixed) {
          lookalikes += fixed.fixed;
          lookalikeLines.push(i + 2);
        }
        body.push(mergeChords(line, fixed.line));
        i++;
      } else {
        body.push(chordsWithColumns(line).map((c) => `[${c.name}]`).join(' '));
      }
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

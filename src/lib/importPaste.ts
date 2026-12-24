// Turning text pasted into the Import screen into a song file.
// Accepts both chords-above-lyrics (from chords websites) and song-file
// (ChordPro) text, guesses title, artist, key and language, and never changes
// the words.
import { convertChordSheet, isChordLine, isChordToken, sectionLabel } from './importText';
import { parseSong, serializeSong, type Song } from './song';

export interface PasteFields {
  title: string;
  artist: string;
  language: string; // '' = detect from the words
  spotify: string;
  added: string; // YYYY-MM-DD
}

export interface PasteResult {
  text: string;
  song: Song;
  format: 'chordpro' | 'chord-sheet';
  guessedTitle: string;
  guessedArtist: string;
  detectedLanguage: string;
  /** The language shown was guessed from the words (not typed or in the song file). */
  languageGuessed: boolean;
  warnings: string[];
}

/** Song-file (ChordPro) text: has {title: …} lines or chords in [brackets] inside the words. */
export function looksLikeChordPro(text: string): boolean {
  if (/^\s*\{\s*(title|t|start_of_\w+|soc|sov)\s*[:}]/im.test(text)) return true;
  // Chords above the words, [Verse] labels or a title and artist on top: a chord sheet,
  // even if some lines have chords in brackets (those are read there too).
  const lines = text.replace(/\r\n?/g, '\n').replace(/^\n+/, '').split('\n');
  const heading = lines.length > 2 && lines.slice(0, 2).every((l) => l.trim() && !/[[{]/.test(l)) && !lines[2].trim();
  if (heading || lines.some((l) => isChordLine(l) || sectionLabel(l) !== null)) return false;
  const inline = [...text.matchAll(/\[([^\]\n]{1,12})\]/g)].filter((m) => isChordToken(m[1]));
  // Inline chords sit inside lyric lines, not on a line of their own.
  const withWords = inline.filter((m) => {
    const lineStart = text.lastIndexOf('\n', m.index) + 1;
    const lineEnd = text.indexOf('\n', m.index);
    const line = text.slice(lineStart, lineEnd < 0 ? undefined : lineEnd);
    return /[\p{L}]{2,}/u.test(line.replace(/\[[^\]]*\]/g, ''));
  });
  return withWords.length >= 2;
}

/** "Hallelujah Chords by Leonard Cohen" → { title, artist }. */
export function titleFromChordsLine(line: string): { title: string; artist: string } | null {
  const m = line.trim().match(/^(.+?)\s+(?:ukulele\s+)?(?:chords|tabs?|chords\s*&\s*lyrics|lyrics\s*(?:and|&)\s*chords)\s+(?:by|-|–|—)\s+(.+)$/i);
  if (!m) return null;
  return { title: m[1].trim().replace(/^["“]|["”]$/g, ''), artist: m[2].trim() };
}

// ---------- Language ----------

const SCRIPTS: [RegExp, string][] = [
  [/\p{Script=Hiragana}|\p{Script=Katakana}/u, 'ja'],
  [/\p{Script=Hangul}/u, 'ko'],
  [/\p{Script=Han}/u, 'zh'],
  [/\p{Script=Greek}/u, 'el'],
  [/\p{Script=Hebrew}/u, 'he'],
  [/\p{Script=Arabic}/u, 'ar'],
  [/\p{Script=Devanagari}/u, 'hi'],
  [/\p{Script=Georgian}/u, 'ka'],
  [/\p{Script=Armenian}/u, 'hy'],
  [/\p{Script=Thai}/u, 'th'],
];

// Very common short words, enough to tell these languages apart in a song.
const STOPWORDS: Record<string, string[]> = {
  en: ['the', 'and', 'you', 'i', 'me', 'my', 'to', 'of', 'in', 'it', 'is', 'on', 'that', 'your', 'when', 'don\'t', 'with', 'be', 'all', 'love'],
  es: ['el', 'la', 'de', 'que', 'y', 'en', 'los', 'las', 'mi', 'tu', 'por', 'con', 'una', 'para', 'yo', 'me', 'no', 'es', 'del', 'amor'],
  fr: ['le', 'la', 'les', 'de', 'et', 'je', 'tu', 'un', 'une', 'des', 'est', 'pas', 'que', 'qui', 'dans', 'mon', 'ma', 'mes', 'pour', 'au'],
  de: ['der', 'die', 'das', 'und', 'ich', 'du', 'nicht', 'ist', 'ein', 'eine', 'mit', 'mein', 'dich', 'mich', 'auf', 'wir', 'zu', 'es', 'sie', 'dem'],
  it: ['il', 'la', 'di', 'che', 'e', 'un', 'una', 'non', 'per', 'mi', 'ti', 'sono', 'con', 'del', 'della', 'io', 'tu', 'gli', 'le', 'amore'],
  pt: ['o', 'a', 'de', 'que', 'e', 'do', 'da', 'em', 'um', 'uma', 'não', 'eu', 'meu', 'minha', 'você', 'com', 'os', 'as', 'para', 'te'],
  nl: ['de', 'het', 'een', 'en', 'ik', 'je', 'niet', 'van', 'dat', 'is', 'mijn', 'met', 'op', 'wat', 'zijn', 'we', 'die', 'naar', 'jij', 'maar'],
  sv: ['och', 'jag', 'det', 'att', 'du', 'en', 'som', 'på', 'är', 'för', 'med', 'inte', 'min', 'har', 'mig', 'dig', 'vi', 'av', 'till', 'den'],
  pl: ['i', 'w', 'nie', 'się', 'na', 'to', 'że', 'z', 'jak', 'mi', 'ja', 'ty', 'jest', 'do', 'mnie', 'cię', 'co', 'tak', 'by', 'już'],
};

/** Guesses the language of song words: by alphabet first, then by common words. */
export function guessLanguage(words: string): string {
  for (const [re, code] of SCRIPTS) if (re.test(words)) return code;
  if (/\p{Script=Cyrillic}/u.test(words)) {
    if (/[ўЎ]/.test(words)) return 'be';
    if (/[іїєґІЇЄҐ]/.test(words)) return 'uk';
    if (/[ђћџљњЂЋЏЉЊ]/.test(words)) return 'sr';
    return 'ru';
  }
  const tokens = words.toLowerCase().match(/[\p{L}']+/gu) ?? [];
  let best = 'en';
  let bestScore = 0;
  for (const [code, list] of Object.entries(STOPWORDS)) {
    const set = new Set(list);
    const score = tokens.filter((t) => set.has(t)).length;
    if (score > bestScore) {
      best = code;
      bestScore = score;
    }
  }
  return best;
}

// ---------- Song id ----------

/** A short, readable, unique id for a new song: "hallelujah", "hallelujah-2". */
export function songIdFor(title: string, taken: Iterable<string>): string {
  const used = new Set(taken);
  const base =
    title
      .normalize('NFKD')
      .replace(/\p{M}/gu, '')
      .toLowerCase()
      .replace(/['’]/g, '')
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 60)
      .replace(/-+$/, '') || 'song';
  if (!used.has(base) && base !== 'song') return base;
  for (let n = 2; ; n++) if (!used.has(`${base}-${n}`)) return `${base}-${n}`;
}

// ---------- The whole paste ----------

const KEY_LINE = /^\s*key\s*:\s*([A-G][#b]?m?)\s*$/i;
const TUNING_LINE = /^\s*tuning\s*:.*$/i;

/** Lyrics only (no chords, no instructions), for guessing the language. */
function wordsOf(song: Song): string {
  return song.plainText;
}

export function convertPaste(paste: string, fields: PasteFields, ownChords: readonly string[] = []): PasteResult {
  const warnings: string[] = [];
  let lines = paste.replace(/^﻿/, '').replace(/\r\n?/g, '\n').split('\n');
  let guessedTitle = '';
  let guessedArtist = '';
  let key: string | undefined;
  const format = looksLikeChordPro(paste) ? 'chordpro' : 'chord-sheet';

  // Lines websites put above a song: "X Chords by Y", "Key: Am", "Tuning: G C E A".
  lines = lines.filter((line, i) => {
    const k = line.match(KEY_LINE);
    if (k) {
      key = k[1];
      return false;
    }
    if (TUNING_LINE.test(line)) return false;
    if (i < 5 && !guessedTitle) {
      const t = titleFromChordsLine(line);
      if (t) {
        guessedTitle = t.title;
        guessedArtist = t.artist;
        return false;
      }
    }
    return true;
  });
  while (lines.length && !lines[0].trim()) lines.shift();

  let text: string;
  if (format === 'chordpro') {
    text = lines.join('\n');
  } else {
    // Title and artist on the first two lines: only when a gap, chords or a
    // section label follow, so two lyric lines are never taken for them.
    const third = lines[2];
    if (
      !guessedTitle &&
      lines.length > 2 &&
      lines.slice(0, 2).every((l) => l.trim() && !isChordLine(l, ownChords) && !sectionLabel(l)) &&
      (!third.trim() || isChordLine(third, ownChords) || sectionLabel(third) !== null)
    ) {
      guessedTitle = lines[0].trim();
      guessedArtist = lines[1].trim().replace(/^by\s+/i, '');
      lines = lines.slice(2);
    }
    const r = convertChordSheet(lines.join('\n'), { header: false, ownChords });
    warnings.push(...r.warnings);
    text = r.text;
  }

  const song = parseSong(text, 'preview');
  const m = song.meta;
  if (format === 'chordpro') {
    guessedTitle ||= m.title;
    guessedArtist ||= m.artist;
  }
  const detectedLanguage = guessLanguage(wordsOf(song));
  const hasLanguage = format === 'chordpro' && /\{\s*language\s*:/i.test(text);
  m.title = fields.title.trim() || guessedTitle || 'Untitled';
  m.artist = fields.artist.trim() || guessedArtist || 'Unknown artist';
  m.language = fields.language || (hasLanguage ? m.language : detectedLanguage);
  if (key && !m.key) m.key = key;
  if (fields.spotify.trim()) m.spotify = fields.spotify.trim();
  m.added ||= fields.added;

  if (m.title === 'Untitled') warnings.push('No title found: type one above.');
  if (m.artist === 'Unknown artist') warnings.push('No artist found: type one above.');
  if (!song.chords.length) warnings.push('No chords found. Chords should be on their own line above the words, or in [brackets].');
  if (fields.spotify.trim() && !/^https:\/\/open\.spotify\.com\//.test(fields.spotify.trim())) {
    warnings.push('The Spotify link should start with https://open.spotify.com/');
  }

  const finalText = serializeSong(song);
  return {
    text: finalText,
    song: parseSong(finalText, 'preview'),
    format,
    guessedTitle,
    guessedArtist,
    detectedLanguage,
    languageGuessed: !fields.language && !hasLanguage,
    warnings,
  };
}

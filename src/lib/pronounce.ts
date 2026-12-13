// Pronunciation and translation lines under the words (@en, @ru, @mean-en,
// @mean-ru in the song file): which switches a song offers, what is shown by
// default, and lining each respelled word up under its original word.
import type { Chunk, LineExtras, Song } from './song';
import type { DeviceData, PronMode, TransMode } from './store';

export type ExtraKind = 'en' | 'ru' | 'meanEn' | 'meanRu';

export const PRON_LABELS: Record<PronMode, string> = {
  off: 'Off',
  en: 'English letters',
  ru: 'Russian letters',
  'en+ru': 'English + Russian',
};
/** Short names for the song toolbar. */
export const PRON_SHORT: Record<PronMode, string> = { off: 'Off', en: 'EN', ru: 'RU', 'en+ru': 'EN+RU' };
export const TRANS_SHORT: Record<TransMode, string> = { off: 'Off', en: 'EN', ru: 'RU' };
export const TRANS_LABELS: Record<TransMode, string> = { off: 'Off', en: 'English', ru: 'Russian' };

/** Which extra lines a song has at all. */
export function songExtras(song: Song): Set<ExtraKind> {
  const found = new Set<ExtraKind>();
  for (const s of song.sections)
    for (const l of s.lines)
      if (l.kind === 'lyric') for (const k of Object.keys(l.extras) as ExtraKind[]) if (l.extras[k]) found.add(k);
  return found;
}

/**
 * Pronunciation choices for a language. Russian songs: English letters only.
 * English songs: Russian letters only.
 */
export function pronChoices(language: string, has?: Set<ExtraKind>): PronMode[] {
  const en = language !== 'en' && (!has || has.has('en'));
  const ru = language !== 'ru' && (!has || has.has('ru'));
  return ['off', ...(en ? ['en' as const] : []), ...(ru ? ['ru' as const] : []), ...(en && ru ? ['en+ru' as const] : [])];
}

export function transChoices(language: string, has?: Set<ExtraKind>): TransMode[] {
  const en = language !== 'en' && (!has || has.has('meanEn'));
  const ru = language !== 'ru' && (!has || has.has('meanRu'));
  return ['off', ...(en ? ['en' as const] : []), ...(ru ? ['ru' as const] : [])];
}

/** Built-in defaults: English songs show nothing extra; other songs show English letters and meaning. */
export function builtInDefaults(language: string): { pron: PronMode; trans: TransMode } {
  if (language === 'en') return { pron: 'off', trans: 'off' };
  return { pron: 'en', trans: 'en' };
}

/** The default for a language: Settings first, then built-in. */
export function languageDefaults(language: string, data: DeviceData): { pron: PronMode; trans: TransMode } {
  const set = data.settings.langDefaults[language] ?? {};
  const built = builtInDefaults(language);
  return { pron: set.pron ?? built.pron, trans: set.trans ?? built.trans };
}

/** The nearest choice the song really offers ("en+ru" on a song with only @en lines → "en"). */
function fit<T extends string>(mode: T, choices: T[]): T {
  if (choices.includes(mode)) return mode;
  if (mode === 'en+ru') {
    const part = choices.find((c) => c === 'en' || c === 'ru');
    if (part) return part;
  }
  return 'off' as T;
}

/** What a song shows now: its own switch, else the language default; limited to what the song has. */
export function songModes(song: Song, data: DeviceData): { pron: PronMode; trans: TransMode; pronChoices: PronMode[]; transChoices: TransMode[] } {
  const has = songExtras(song);
  const lang = song.meta.language;
  const state = data.songs[song.id];
  const defaults = languageDefaults(lang, data);
  const pc = pronChoices(lang, has);
  const tc = transChoices(lang, has);
  return { pron: fit(state?.pron ?? defaults.pron, pc), trans: fit(state?.trans ?? defaults.trans, tc), pronChoices: pc, transChoices: tc };
}

/** Next pronunciation choice (the P key). */
export const nextPron = (mode: PronMode, choices: PronMode[]) => choices[(choices.indexOf(mode) + 1) % choices.length];

/** The extra lines to show, in order. */
export function shownExtras(pron: PronMode, trans: TransMode): ExtraKind[] {
  const out: ExtraKind[] = [];
  if (pron === 'en' || pron === 'en+ru') out.push('en');
  if (pron === 'ru' || pron === 'en+ru') out.push('ru');
  if (trans === 'en') out.push('meanEn');
  if (trans === 'ru') out.push('meanRu');
  return out;
}

// ---------- Word by word ----------

export interface WordColumn {
  /** The word, split where chords sit (each piece may start with a chord). */
  pieces: Chunk[];
  /** The word without its chords. */
  word: string;
  /** This word's respelling / meaning, per extra line that lines up. */
  extras: Partial<Record<ExtraKind, string>>;
}

export interface AlignedLine {
  columns: WordColumn[];
  /** Extra lines whose word count doesn't match: shown whole, under the line. */
  whole: Partial<Record<ExtraKind, string>>;
}

const wordsOf = (text: string) => text.split(/\s+/).filter(Boolean);

/** Splits a lyric line into words with their chords and lines up each extra line's words under them. */
export function alignLine(chunks: Chunk[], extras: LineExtras): AlignedLine | null {
  const text = chunks.map((c) => c.text).join('');
  const words = [...text.matchAll(/\S+/g)].map((m) => ({ start: m.index!, end: m.index! + m[0].length, text: m[0] }));
  if (!words.length) return null;

  // Each chord goes to the word it sits in; a chord in a gap goes to the next word.
  const perWord = words.map(() => [] as { off: number; name: string }[]);
  let pos = 0;
  for (const c of chunks) {
    if (c.chord !== undefined) {
      let w = words.findIndex((wd) => pos < wd.end);
      let off: number;
      if (w < 0) {
        w = words.length - 1;
        off = words[w].text.length;
      } else off = Math.max(0, pos - words[w].start);
      perWord[w].push({ off, name: c.chord });
    }
    pos += c.text.length;
  }

  const columns: WordColumn[] = words.map((wd, i) => {
    const marks = perWord[i];
    const pieces: Chunk[] = [];
    if (!marks.length || marks[0].off > 0) pieces.push({ text: wd.text.slice(0, marks[0]?.off ?? wd.text.length) });
    marks.forEach((m, j) => {
      const to = j + 1 < marks.length ? marks[j + 1].off : wd.text.length;
      pieces.push({ chord: m.name, text: wd.text.slice(m.off, to) });
    });
    return { pieces, word: wd.text, extras: {} };
  });

  const whole: AlignedLine['whole'] = {};
  for (const k of Object.keys(extras) as ExtraKind[]) {
    const value = extras[k];
    if (!value) continue;
    const ew = wordsOf(value);
    if (ew.length === words.length) ew.forEach((w, i) => (columns[i].extras[k] = w));
    else whole[k] = value;
  }
  return { columns, whole };
}

/** A word for the popup: without punctuation at its ends. */
export const bareWord = (w: string) => w.replace(/^[^\p{L}\p{N}]+|[^\p{L}\p{N}]+$/gu, '') || w;

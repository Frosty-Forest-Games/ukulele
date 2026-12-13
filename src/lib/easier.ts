// Making songs easier to play: simpler chords, and keys or capo positions
// whose chord shapes are easier on the ukulele.
import { parseChordName } from './chordTheory';
import { transposer } from './chords';
import { voicingsFor, type TuningId } from './voicings';

// Each chord type and the simpler type that sounds close enough.
const SIMPLER: Record<string, string> = {
  maj7: '',
  '6': '',
  '9': '7',
  add9: '',
  sus2: '',
  sus4: '',
  '5': '',
  maj9: '',
  '6/9': '',
  m7: 'm',
  m6: 'm',
  m9: 'm',
  mmaj7: 'm',
  '7sus4': '7',
  '7#5': '7',
  '7b9': '7',
  dim7: 'dim',
  m7b5: 'm',
};

/** The easy version of a chord: "Cmaj7" → "C", "Am7" → "Am", "G/B" → "G". Others stay as they are. */
export function simplifyChord(name: string): string {
  const info = parseChordName(name);
  if (!info || info.approximate) {
    const slash = name.match(/^([^/]+)\/[A-G][#b]?$/);
    return slash ? slash[1] : name;
  }
  const type = SIMPLER[info.type.id] ?? info.type.id;
  if (type === info.type.id && info.bass === undefined) return name;
  return info.rootName + type;
}

const UNKNOWN = 8;

/** How hard a chord is: the score of its easiest shape (lower is easier). */
export function chordDifficulty(name: string, tuning: TuningId): number {
  const info = parseChordName(name);
  if (!info) return 0; // N.C. and the like: nothing to play
  const best = voicingsFor(info, tuning)[0];
  return best ? best.score : UNKNOWN;
}

/** How hard a set of chords is: mostly the average, partly the hardest one. */
export function chordsDifficulty(chords: string[], tuning: TuningId): number {
  const scores = [...new Set(chords)].map((c) => chordDifficulty(c, tuning)).filter((s) => s > 0);
  if (!scores.length) return 0;
  const avg = scores.reduce((a, b) => a + b, 0) / scores.length;
  return Math.round((avg * 0.7 + Math.max(...scores) * 0.3) * 10) / 10;
}

export function difficultyWord(score: number): string {
  if (score <= 2) return 'very easy';
  if (score <= 3) return 'easy';
  if (score <= 4.5) return 'medium';
  return 'hard';
}

/** Keeps a shift between −11 and +11, nearest to zero (−6 rather than +6). */
export function normShift(steps: number): number {
  const s = ((steps % 12) + 12) % 12;
  return s > 6 ? s - 12 : s;
}

export interface KeyOption {
  /** Transpose setting for this option. */
  steps: number;
  /** Capo fret, or 0 for none. */
  capo: number;
  key?: string;
  chords: string[];
  score: number;
}

/**
 * Options that are easier than how the song is shown now (`steps`):
 * other keys (the song sounds higher or lower), and capo positions
 * (same pitch as now, easier shapes).
 */
export function easierOptions(
  chords: string[],
  originalKey: string | undefined,
  steps: number,
  tuning: TuningId,
  simplify = false,
): { now: number; keys: KeyOption[]; capos: KeyOption[] } {
  const shown = (s: number) => {
    const t = transposer(originalKey, chords, s);
    const list = [...new Set(chords.map(t.chord).map((c) => (simplify ? simplifyChord(c) : c)))];
    return list.filter((c) => parseChordName(c));
  };
  const option = (s: number, capo: number): KeyOption => {
    const list = shown(s);
    return {
      steps: s,
      capo,
      key: transposer(originalKey, chords, s).key,
      chords: list,
      score: chordsDifficulty(list, tuning),
    };
  };
  const now = chordsDifficulty(shown(steps), tuning);
  const keys: KeyOption[] = [];
  for (let s = -5; s <= 6; s++) {
    if (s === normShift(steps)) continue;
    keys.push(option(s, 0));
  }
  const capos: KeyOption[] = [];
  for (let capo = 1; capo <= 7; capo++) capos.push(option(normShift(steps - capo), capo));
  const better = (o: KeyOption) => o.score < now - 0.2;
  const byScore = (a: KeyOption, b: KeyOption) => a.score - b.score || Math.abs(a.steps) - Math.abs(b.steps) || a.capo - b.capo;
  return {
    now,
    keys: keys.filter(better).sort(byScore).slice(0, 3),
    capos: capos.filter(better).sort(byScore).slice(0, 2),
  };
}

/** How a song's chords are shown with its saved key, capo and easy-chords choices. */
export function songChords(
  song: { meta: { key?: string }; chords: string[] },
  state: { transpose?: number; easy?: boolean; capo?: number } | undefined,
) {
  const steps = state?.transpose ?? 0;
  const capo = state?.capo ?? 0;
  const easy = !!state?.easy;
  const t = transposer(song.meta.key, song.chords, steps);
  const chord = (raw: string) => (easy ? simplifyChord(t.chord(raw)) : t.chord(raw));
  const chordFrom = (raw: string) => {
    if (!easy) return undefined;
    const full = t.chord(raw);
    return simplifyChord(full) !== full ? full : undefined;
  };
  const soundsIn = capo ? transposer(song.meta.key, song.chords, steps + capo).key : undefined;
  return { t, steps, capo, easy, chord, chordFrom, soundsIn };
}

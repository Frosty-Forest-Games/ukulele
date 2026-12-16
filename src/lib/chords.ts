// Chord name maths: moving chords up or down by half-steps (transposing).

const SHARPS = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];
const FLATS = ['C', 'Db', 'D', 'Eb', 'E', 'F', 'Gb', 'G', 'Ab', 'A', 'Bb', 'B'];
const LETTER: Record<string, number> = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };

// Keys that are normally written with flats (b) rather than sharps (#).
const FLAT_MAJOR = new Set([5, 10, 3, 8, 1, 6]); // F Bb Eb Ab Db Gb
const FLAT_MINOR = new Set([2, 7, 0, 5, 10, 3]); // Dm Gm Cm Fm Bbm Ebm

const CHORD_PARTS = /^([A-G])([#b]?)(.*?)(?:\/([A-G])([#b]?))?$/;

export function noteIndex(letter: string, accidental = ''): number {
  const base = LETTER[letter];
  return (base + (accidental === '#' ? 1 : accidental === 'b' ? -1 : 0) + 12) % 12;
}

function noteName(index: number, flats: boolean): string {
  return (flats ? FLATS : SHARPS)[((index % 12) + 12) % 12];
}

export interface ParsedChord {
  root: number;
  suffix: string;
  bass?: number;
}

export function parseChord(name: string): ParsedChord | null {
  const m = name.match(CHORD_PARTS);
  if (!m) return null;
  return {
    root: noteIndex(m[1], m[2]),
    suffix: m[3],
    bass: m[4] ? noteIndex(m[4], m[5]) : undefined,
  };
}

export function isMinorSuffix(suffix: string): boolean {
  return /^(m|min|-)(?!aj)/.test(suffix);
}

/** Moves a chord up (positive) or down (negative) by half-steps. Unknown names (N.C.) stay as they are. */
export function transposeChord(name: string, steps: number, flats = false): string {
  if (steps % 12 === 0) return name;
  const c = parseChord(name);
  if (!c) return name;
  const bass = c.bass !== undefined ? `/${noteName(c.bass + steps, flats)}` : '';
  return noteName(c.root + steps, flats) + c.suffix + bass;
}

/** The song's key: from the file, or a guess from its first chord. */
export function songKey(key: string | undefined, chords: string[]): string | undefined {
  if (key) return key;
  const first = chords.find((c) => parseChord(c));
  if (!first) return undefined;
  const c = parseChord(first)!;
  const writtenWithFlat = first.match(CHORD_PARTS)![2] === 'b';
  return noteName(c.root, writtenWithFlat) + (isMinorSuffix(c.suffix) ? 'm' : '');
}

/** Whether chords in this key are normally written with flats. */
export function keyUsesFlats(key: string | undefined): boolean {
  if (!key) return false;
  const c = parseChord(key);
  if (!c) return false;
  return isMinorSuffix(c.suffix) ? FLAT_MINOR.has(c.root) : FLAT_MAJOR.has(c.root);
}

/** Everything needed to show a song in another key. */
export function transposer(key: string | undefined, chords: string[], steps: number) {
  const original = songKey(key, chords);
  const shiftedKey = original ? transposeChord(original, steps, false) : undefined;
  const flats = keyUsesFlats(shiftedKey);
  const newKey = original ? transposeChord(original, steps, flats) : undefined;
  return {
    originalKey: original,
    key: newKey,
    keyIsGuess: !key,
    chord: (name: string) => transposeChord(name, steps, flats),
  };
}

/** Steps after pressing + or −: stays between −11 and +11 (12 half-steps is the same key again). */
export function nextShift(steps: number, delta: number): number {
  const next = steps + delta;
  return Math.abs(next) >= 12 ? 0 : next;
}

/** "+½ tone", "−1 tone", "+1½ tones", "original" (each step is a half tone). */
export function formatShift(steps: number): string {
  if (!steps) return 'original';
  const n = Math.abs(steps);
  const whole = Math.floor(n / 2);
  const amount = `${whole || ''}${n % 2 ? '½' : ''}`;
  return `${steps > 0 ? '+' : '−'}${amount} ${n > 2 ? 'tones' : 'tone'}`;
}

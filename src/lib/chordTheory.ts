// What notes make up a chord, and how to read any chord name.
import { isMadeUpName, noteIndex } from './chords';

export interface ChordType {
  id: string; // also the suffix shown after the root, e.g. "m7"
  label: string;
  intervals: number[]; // half-steps above the root
  degrees: number[]; // scale step of each note (1 = root, 3 = third…), used to spell note names
}

// The chord types in the library, in the order shown.
export const CHORD_TYPES: ChordType[] = [
  { id: '', label: 'major', intervals: [0, 4, 7], degrees: [1, 3, 5] },
  { id: 'm', label: 'minor', intervals: [0, 3, 7], degrees: [1, 3, 5] },
  { id: '7', label: '7', intervals: [0, 4, 7, 10], degrees: [1, 3, 5, 7] },
  { id: 'm7', label: 'm7', intervals: [0, 3, 7, 10], degrees: [1, 3, 5, 7] },
  { id: 'maj7', label: 'maj7', intervals: [0, 4, 7, 11], degrees: [1, 3, 5, 7] },
  { id: '6', label: '6', intervals: [0, 4, 7, 9], degrees: [1, 3, 5, 6] },
  { id: 'm6', label: 'm6', intervals: [0, 3, 7, 9], degrees: [1, 3, 5, 6] },
  { id: '9', label: '9', intervals: [0, 4, 7, 10, 2], degrees: [1, 3, 5, 7, 2] },
  { id: 'add9', label: 'add9', intervals: [0, 4, 7, 2], degrees: [1, 3, 5, 2] },
  { id: 'sus2', label: 'sus2', intervals: [0, 2, 7], degrees: [1, 2, 5] },
  { id: 'sus4', label: 'sus4', intervals: [0, 5, 7], degrees: [1, 4, 5] },
  { id: '7sus4', label: '7sus4', intervals: [0, 5, 7, 10], degrees: [1, 4, 5, 7] },
  { id: 'dim', label: 'dim', intervals: [0, 3, 6], degrees: [1, 3, 5] },
  { id: 'dim7', label: 'dim7', intervals: [0, 3, 6, 9], degrees: [1, 3, 5, 7] },
  { id: 'aug', label: 'aug', intervals: [0, 4, 8], degrees: [1, 3, 5] },
  { id: 'm7b5', label: 'm7b5', intervals: [0, 3, 6, 10], degrees: [1, 3, 5, 7] },
  // Less common, but they turn up in songs.
  { id: '5', label: '5 (power)', intervals: [0, 7], degrees: [1, 5] },
  { id: 'm9', label: 'm9', intervals: [0, 3, 7, 10, 2], degrees: [1, 3, 5, 7, 2] },
  { id: 'maj9', label: 'maj9', intervals: [0, 4, 7, 11, 2], degrees: [1, 3, 5, 7, 2] },
  { id: 'mmaj7', label: 'm(maj7)', intervals: [0, 3, 7, 11], degrees: [1, 3, 5, 7] },
  { id: '7#5', label: '7#5', intervals: [0, 4, 8, 10], degrees: [1, 3, 5, 7] },
  { id: '7b9', label: '7b9', intervals: [0, 4, 7, 10, 1], degrees: [1, 3, 5, 7, 2] },
  { id: '6/9', label: '6/9', intervals: [0, 4, 7, 9, 2], degrees: [1, 3, 5, 6, 2] },
];

/** The 16 types from the plan, shown first in the chord picker. */
export const MAIN_TYPE_COUNT = 16;

const TYPE_BY_ID = new Map(CHORD_TYPES.map((t) => [t.id, t]));

// Other ways people write the same chord type.
const SUFFIX_ALIASES: Record<string, string> = {
  maj: '',
  M: '',
  min: 'm',
  '-': 'm',
  mi: 'm',
  min7: 'm7',
  '-7': 'm7',
  mi7: 'm7',
  M7: 'maj7',
  ma7: 'maj7',
  Maj7: 'maj7',
  'Δ': 'maj7',
  'Δ7': 'maj7',
  min6: 'm6',
  '-6': 'm6',
  add2: 'add9',
  '2': 'add9',
  sus: 'sus4',
  '7sus': '7sus4',
  '7sus2': '7sus4',
  '°': 'dim',
  o: 'dim',
  '°7': 'dim7',
  o7: 'dim7',
  '+': 'aug',
  '#5': 'aug',
  ø: 'm7b5',
  'ø7': 'm7b5',
  'm7-5': 'm7b5',
  'm7(b5)': 'm7b5',
  min7b5: 'm7b5',
  'mM7': 'mmaj7',
  'm(maj7)': 'mmaj7',
  minmaj7: 'mmaj7',
  'aug7': '7#5',
  '+7': '7#5',
  '7+': '7#5',
  '7(b9)': '7b9',
  '69': '6/9',
  '6add9': '6/9',
  min9: 'm9',
  M9: 'maj9',
};

export interface ChordInfo {
  name: string; // as written
  root: number; // 0 = C … 11 = B
  rootName: string; // as written, e.g. "Bb"
  type: ChordType;
  bass?: number;
  bassName?: string;
  /** True when the exact chord isn't known and a close, simpler one is shown. */
  approximate: boolean;
}

const NAME_RE = /^([A-G])([#b]?)(.*?)(?:\/([A-G])([#b]?))?$/;

/** Reads a chord name like "F#m7", "Bbmaj7", "Am/C#" or "C(add9)". Returns null for things like "N.C." or "Dreamy". */
export function parseChordName(name: string): ChordInfo | null {
  const m = name.trim().match(NAME_RE);
  if (!m || isMadeUpName(name.trim())) return null;
  const suffix = m[3];
  let type = lookupType(suffix);
  let approximate = false;
  if (!type) {
    type = closestType(suffix);
    approximate = true;
  }
  return {
    name,
    root: noteIndex(m[1], m[2]),
    rootName: m[1] + m[2],
    type,
    bass: m[4] ? noteIndex(m[4], m[5]) : undefined,
    bassName: m[4] ? m[4] + m[5] : undefined,
    approximate,
  };
}

function lookupType(suffix: string): ChordType | undefined {
  const tries = [suffix, suffix.replace(/[()]/g, ''), suffix.replace(/^\((.*)\)$/, '$1')];
  for (const s of tries) {
    const id = TYPE_BY_ID.has(s) ? s : SUFFIX_ALIASES[s];
    if (id !== undefined && TYPE_BY_ID.has(id)) return TYPE_BY_ID.get(id);
  }
  return undefined;
}

/** For chords the app doesn't know (like "13" or "7#11"), a simpler chord that sounds close. */
function closestType(suffix: string): ChordType {
  const start = suffix.match(/^(dim|aug|sus[24])/)?.[1];
  if (start) return TYPE_BY_ID.get(start)!;
  const minor = /^(m|min|-)(?!aj)/.test(suffix);
  const seventh = /7|9|11|13/.test(suffix);
  const majorSeventh = /maj|M7|Δ/.test(suffix);
  const id = minor ? (seventh ? 'm7' : 'm') : majorSeventh ? 'maj7' : seventh ? '7' : '';
  return TYPE_BY_ID.get(id)!;
}

/** A stable name for a chord, the same however it's written: "1:m7" for C#m7 or Dbm7. */
export function chordKey(c: ChordInfo): string {
  return `${c.root}:${c.type.id}${c.bass !== undefined && c.bass !== c.root ? `/${c.bass}` : ''}`;
}

/** The pitch classes (0–11) the chord uses. */
export function chordTones(c: ChordInfo): number[] {
  const tones = c.type.intervals.map((i) => (c.root + i) % 12);
  if (c.bass !== undefined && !tones.includes(c.bass)) tones.push(c.bass);
  return tones;
}

/**
 * Notes a chord shape must include. The 5th can be left out when the chord has
 * more notes than the ukulele has strings; for 5-note chords the root can go too.
 */
export function requiredTones(c: ChordInfo, strings = 4): number[] {
  let intervals = [...c.type.intervals];
  const extra = c.bass !== undefined && !intervals.includes((c.bass - c.root + 12) % 12) ? 1 : 0;
  if (intervals.length + extra > strings) intervals = intervals.filter((i) => i !== 7);
  if (intervals.length + extra > strings) intervals = intervals.filter((i) => i !== 0);
  const tones = intervals.map((i) => (c.root + i) % 12);
  if (c.bass !== undefined && !tones.includes(c.bass)) tones.push(c.bass);
  return tones;
}

const LETTERS = ['C', 'D', 'E', 'F', 'G', 'A', 'B'];
const LETTER_PC = [0, 2, 4, 5, 7, 9, 11];

/** Note names with correct spelling: Eb major = Eb G Bb (not D# G A#). */
export function spellChord(c: ChordInfo): string[] {
  const rootLetter = LETTERS.indexOf(c.rootName[0]);
  const names = c.type.intervals.map((interval, i) => {
    const letterIdx = (rootLetter + c.type.degrees[i] - 1) % 7;
    const target = (c.root + interval) % 12;
    let diff = (target - LETTER_PC[letterIdx] + 12) % 12;
    if (diff > 6) diff -= 12;
    const acc = diff > 0 ? '#'.repeat(diff) : 'b'.repeat(-diff);
    return LETTERS[letterIdx] + acc;
  });
  if (c.bassName && c.bass !== undefined && !c.type.intervals.some((i) => (c.root + i) % 12 === c.bass)) {
    names.push(c.bassName);
  }
  return names;
}

/** Chord name from root and type, e.g. (1, "m7", flats) → "Dbm7". */
export function chordName(root: number, typeId: string, flats = false): string {
  const SHARP = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];
  const FLAT = ['C', 'Db', 'D', 'Eb', 'E', 'F', 'Gb', 'G', 'Ab', 'A', 'Bb', 'B'];
  return (flats ? FLAT : SHARP)[root] + typeId;
}

export const ROOT_LABELS = ['C', 'C#/Db', 'D', 'D#/Eb', 'E', 'F', 'F#/Gb', 'G', 'G#/Ab', 'A', 'A#/Bb', 'B'];

// How each root is usually written: C#, Eb, F#, Ab, Bb.
const USUAL_FLAT = [false, false, false, true, false, false, false, false, true, false, true, false];
/** A chord name with the root written the usual way (Eb, not D#). */
export const usualChordName = (root: number, typeId: string) => chordName(root, typeId, USUAL_FLAT[root]);

// "What chord is this?": names the chord for a shape on the neck.
import { CHORD_TYPES, chordTones, parseChordName, requiredTones, spellChord, usualChordName, type ChordInfo } from './chordTheory';
import { shapeNotes } from './ownChords';
import { getTuning, isStandardShape, type TuningId } from './voicings';

export interface ChordMatch {
  name: string;
  info: ChordInfo;
  /** Notes of the full chord, spelled properly. */
  notes: string[];
  /** Chord notes the shape leaves out (usually the 5th). */
  missing: string[];
}

export type Identified =
  /** Nothing is being played. */
  | { kind: 'silent' }
  /** One or more correct names, most likely first. */
  | { kind: 'chord'; notes: string[]; matches: ChordMatch[] }
  /** A chord plus one extra note. `suggestion` is a short name, like "Cdim add4". */
  | { kind: 'added'; notes: string[]; base: ChordMatch; added: string; suggestion: string }
  /** No good name: the nearest chord the app knows. */
  | { kind: 'unknown'; notes: string[]; nearest: ChordMatch; suggestion: string };

const NOTE = (pc: number) => usualChordName(pc, '');

// How often each type turns up in songs, most common first. Decides between names that fit equally well.
const COMMON = ['', 'm', '7', 'm7', 'maj7', 'sus4', 'sus2', '6', 'add9', 'dim', 'm6', '9', '7sus4', 'aug', 'dim7', 'm7b5', 'm9', 'maj9', '6/9', 'mmaj7', '7#5', '7b9', '5'];

// What an extra note is called, by its distance from the root.
const ADDED = ['', 'b9', '9', '#9', '3', '4', '#4', '5', '#5', '6', 'b7', 'maj7'];

interface Candidate extends ChordMatch {
  root: number;
  typeId: string;
  tones: number[];
}

const ALL: Candidate[] = CHORD_TYPES.flatMap((type) =>
  Array.from({ length: 12 }, (_, root) => {
    const name = usualChordName(root, type.id);
    const info = parseChordName(name)!;
    return { name, info, root, typeId: type.id, tones: chordTones(info), notes: spellChord(info), missing: [] };
  }),
);

/** The chord as played: which of its notes the shape leaves out. */
function withMissing(c: Candidate, played: number[]): Candidate {
  return { ...c, missing: c.notes.filter((_, i) => !played.includes(c.tones[i])) };
}

/**
 * The chord fits: every played note belongs to it, and nothing important is missing.
 * The 5th may be left out of chords with four or more notes, as players often do.
 */
function fits(c: Candidate, played: number[]): boolean {
  if (!played.every((n) => c.tones.includes(n))) return false;
  const needed = requiredTones(c.info, c.tones.length > 3 ? 3 : 4).filter((n) => n !== (c.root + 7) % 12);
  const must = c.tones.length > 3 ? new Set([c.root, ...needed]) : new Set(c.tones);
  return [...must].every((n) => played.includes(n));
}

export function identify(frets: number[], tuning: TuningId): Identified {
  const played = shapeNotes(frets, tuning);
  if (!played.length) return { kind: 'silent' };
  const { midi } = getTuning(tuning);
  const lowest = Math.min(...frets.flatMap((f, i) => (f < 0 ? [] : [midi[i] + f]))) % 12;
  const allOpen = frets.every((f) => f === 0);

  const rank = (c: Candidate) =>
    COMMON.indexOf(c.typeId) * 0.1 +
    c.missing.length * 4 -
    (isStandardShape(`${c.root}:${c.typeId}`, frets, tuning) ? 3 : 0) -
    (c.root === lowest ? 2 : 0) -
    // All open strings are always called a 6 chord first (C6 on a normal ukulele).
    (allOpen && c.typeId === '6' ? 5 : 0);
  const best = (list: Candidate[]) => list.sort((a, b) => rank(a) - rank(b));

  const matches = best(ALL.filter((c) => fits(c, played)).map((c) => withMissing(c, played)));
  // When a name uses every note, names with a note left out only confuse.
  const complete = matches.filter((c) => !c.missing.length);
  const shown = complete.length ? complete : matches;
  if (shown.length) return { kind: 'chord', notes: spelledLike(played, shown[0]), matches: shown };

  // A chord with one extra note: "C with an added F#".
  if (played.length >= 3) {
    const added = best(
      played.flatMap((extra) => {
        const rest = played.filter((n) => n !== extra);
        return ALL.filter((c) => fits(c, rest) && c.tones.length <= 4).map((c) => withMissing(c, rest));
      }),
    )[0];
    if (added) {
      const extra = played.find((n) => !added.tones.includes(n))!;
      const degree = ADDED[(extra - added.root + 12) % 12];
      return {
        kind: 'added',
        notes: spelledLike(played, added),
        base: added,
        added: NOTE(extra),
        suggestion: `${added.name} add${degree}`,
      };
    }
  }

  const distance = (c: Candidate) => {
    const extra = played.filter((n) => !c.tones.includes(n)).length;
    // A missing 5th hardly changes the sound.
    const missing = c.tones.filter((n) => !played.includes(n)).reduce((sum, n) => sum + (n === (c.root + 7) % 12 ? 0.5 : 1), 0);
    // A full chord is a more useful answer than a power chord.
    return extra * 1.2 + missing + (played.includes(c.root) ? 0 : 1) + (c.typeId === '5' ? 1.1 : 0);
  };
  const near = ALL.map((c) => withMissing(c, played)).sort(
    (a, b) => distance(a) - distance(b) || rank({ ...a, missing: [] }) - rank({ ...b, missing: [] }),
  )[0];
  return { kind: 'unknown', notes: [...played].sort((a, b) => a - b).map(NOTE), nearest: near, suggestion: `My ${near.name}` };
}

/** Note names spelled the way the chord spells them (Eb in Cm, not D#). */
function spelledLike(played: number[], c: Candidate): string[] {
  const order = [...played].sort((a, b) => ((a - c.root + 12) % 12) - ((b - c.root + 12) % 12));
  return order.map((n) => (c.tones.includes(n) ? c.notes[c.tones.indexOf(n)] : NOTE(n)));
}

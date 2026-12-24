// What the Basics page teaches: chord types in plain words, chords that fit a
// key, common progressions, and picking patterns.
import { chordName } from './chordTheory';

export interface TypeHelp {
  id: string;
  /** How to say it: "C minor seven". */
  say: string;
  what: string;
  feel: string;
}

/** The chord types worth explaining, in the order to learn them. */
export const TYPE_HELP: TypeHelp[] = [
  { id: '', say: 'C, or C major', what: 'Just the letter. The plain, everyday chord.', feel: 'Happy, bright, settled' },
  { id: 'm', say: 'C minor', what: 'The middle note of the major chord moves down one fret.', feel: 'Sad, serious' },
  { id: '7', say: 'C seven', what: 'Major with one extra note that wants to move on. Often comes just before the "home" chord.', feel: 'Bluesy, restless' },
  { id: 'm7', say: 'C minor seven', what: 'Minor with the same extra note as in 7.', feel: 'Soft, mellow, a little sad' },
  { id: 'maj7', say: 'C major seven', what: 'Major with the note one fret below the root.', feel: 'Dreamy, warm, romantic' },
  { id: '6', say: 'C six', what: 'Major with the 6th note of the scale added.', feel: 'Sweet, old-time, Hawaiian' },
  { id: 'm6', say: 'C minor six', what: 'Minor with the 6th note of the scale added.', feel: 'Mysterious, like an old film' },
  { id: 'sus2', say: 'C sus two', what: '"Sus" means suspended: the middle note is swapped for the 2nd. Neither happy nor sad.', feel: 'Open, airy' },
  { id: 'sus4', say: 'C sus four', what: 'The middle note is swapped for the 4th. It usually relaxes back into the plain chord.', feel: 'Waiting, held breath' },
  { id: '7sus4', say: 'C seven sus four', what: 'A 7 chord and a sus4 chord together.', feel: 'Floating, expecting something' },
  { id: 'add9', say: 'C add nine', what: 'Major with the 9th added (the same note as the 2nd). Nothing is taken away.', feel: 'Sparkly, hopeful' },
  { id: '9', say: 'C nine', what: 'A 7 chord with the 9th added too.', feel: 'Funky, jazzy' },
  { id: 'dim', say: 'C diminished', what: 'Minor with the top note one fret lower. Sometimes written C°.', feel: 'Tense, scary' },
  { id: 'dim7', say: 'C diminished seven', what: 'Dim with one more note. All its notes are the same distance apart.', feel: 'Very tense, like a silent-film villain' },
  { id: 'm7b5', say: 'C minor seven flat five', what: 'A minor 7 chord with the 5th one fret lower. Also called half-diminished.', feel: 'Uneasy, longing' },
  { id: 'aug', say: 'C augmented', what: 'Major with the top note one fret higher. Sometimes written C+.', feel: 'Strange, dreamlike, unfinished' },
  { id: '5', say: 'C five, or C power chord', what: 'Only two different notes, without the one that makes it happy or sad.', feel: 'Strong, plain, rock' },
];

// ---------- Chords that go together ----------

export interface KeyChord {
  name: string;
  numeral: string;
}

const MAJOR_KEYS = ['C', 'Db', 'D', 'Eb', 'E', 'F', 'F#', 'G', 'Ab', 'A', 'Bb', 'B'];
const MINOR_KEYS = ['Cm', 'C#m', 'Dm', 'Ebm', 'Em', 'Fm', 'F#m', 'Gm', 'G#m', 'Am', 'Bbm', 'Bm'];
export const keyLabels = (minor: boolean) => (minor ? MINOR_KEYS : MAJOR_KEYS);

const MAJOR_SCALE: [number, string, string][] = [
  [0, '', 'I'], [2, 'm', 'ii'], [4, 'm', 'iii'], [5, '', 'IV'], [7, '', 'V'], [9, 'm', 'vi'], [11, 'dim', 'vii°'],
];
const MINOR_SCALE: [number, string, string][] = [
  [0, 'm', 'i'], [2, 'dim', 'ii°'], [3, '', 'III'], [5, 'm', 'iv'], [7, 'm', 'v'], [8, '', 'VI'], [10, '', 'VII'], [7, '7', 'V7'],
];

/** The chords that fit a key, with their Roman numerals. `root`: 0 = C … 11 = B. */
export function chordsInKey(root: number, minor: boolean): KeyChord[] {
  const key = keyLabels(minor)[root];
  const flats = key.includes('b') || ['F', 'Dm', 'Gm', 'Cm', 'Fm'].includes(key);
  return (minor ? MINOR_SCALE : MAJOR_SCALE).map(([step, type, numeral]) => ({
    name: chordName((root + step) % 12, type, flats),
    numeral,
  }));
}

export const PROGRESSIONS: { minor: boolean; numerals: string[]; note: string }[] = [
  { minor: false, numerals: ['I', 'IV', 'V', 'I'], note: 'Three chords, thousands of songs: folk, blues, rock and roll.' },
  { minor: false, numerals: ['I', 'V', 'vi', 'IV'], note: 'The pop favorite. You have heard it in countless hits.' },
  { minor: false, numerals: ['I', 'vi', 'IV', 'V'], note: 'The 1950s ballad sound.' },
  { minor: false, numerals: ['ii', 'V', 'I'], note: 'The jazz ending: it leads you home.' },
  { minor: true, numerals: ['i', 'iv', 'V7', 'i'], note: 'Classic and dramatic.' },
  { minor: true, numerals: ['i', 'VI', 'III', 'VII'], note: 'Sad but strong: modern pop and rock.' },
  { minor: true, numerals: ['i', 'VII', 'VI', 'V7'], note: 'Steps down one by one, with a Spanish flavor.' },
];

// ---------- Fingerpicking ----------

export interface PickPattern {
  name: string;
  time: string;
  beats: string[];
  /** For each step, the strings to pluck: 0 = first string on the chart (G) … 3 = last (A). */
  steps: number[][];
  note: string;
}

export const PICK_PATTERNS: PickPattern[] = [
  {
    name: 'One string at a time',
    time: '4/4',
    beats: ['1', '2', '3', '4'],
    steps: [[0], [1], [2], [3]],
    note: 'The first pattern to learn: one string on each beat, slowly and evenly.',
  },
  {
    name: 'Rolling',
    time: '4/4',
    beats: ['1', '&', '2', '&', '3', '&', '4', '&'],
    steps: [[0], [1], [2], [3], [0], [1], [2], [3]],
    note: 'The same, twice as fast. Lovely for slow songs.',
  },
  {
    name: 'Up and back',
    time: '3/4',
    beats: ['1', '&', '2', '&', '3', '&'],
    steps: [[0], [1], [2], [3], [2], [1]],
    note: 'For songs in 3/4 time: up through the strings and back down.',
  },
  {
    name: 'Alternating thumb',
    time: '4/4',
    beats: ['1', '&', '2', '&', '3', '&', '4', '&'],
    steps: [[0], [2], [1], [3], [0], [2], [1], [3]],
    note: 'The thumb keeps the beat on two strings while the fingers answer. A folk favorite.',
  },
  {
    name: 'Pinch and roll',
    time: '4/4',
    beats: ['1', '&', '2', '&', '3', '&', '4', '&'],
    steps: [[1, 3], [2], [0], [2], [1, 3], [2], [0], [2]],
    note: 'Pinch two strings together on 1 and 3, then fill in between.',
  },
];

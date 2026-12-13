// Finds every playable way to hold a chord on the ukulele ("voicings"),
// easiest first. Built from music theory, so no shape is missing.
import { chordKey, chordTones, requiredTones, type ChordInfo } from './chordTheory';

export type TuningId = 'standard' | 'lowG' | 'baritone';

export interface Tuning {
  id: TuningId;
  label: string;
  strings: string[]; // string names, left to right on the diagram
  midi: number[]; // open-string pitches (60 = middle C)
}

export const TUNINGS: Tuning[] = [
  { id: 'standard', label: 'Standard (high G)', strings: ['G', 'C', 'E', 'A'], midi: [67, 60, 64, 69] },
  { id: 'lowG', label: 'Low G', strings: ['G', 'C', 'E', 'A'], midi: [55, 60, 64, 69] },
  { id: 'baritone', label: 'Baritone (D G B E)', strings: ['D', 'G', 'B', 'E'], midi: [50, 55, 59, 64] },
];

export function getTuning(id: TuningId): Tuning {
  return TUNINGS.find((t) => t.id === id) ?? TUNINGS[0];
}

export interface Voicing {
  /** Fret per string, left to right; 0 = open, -1 = not played (×). */
  frets: number[];
  /** Finger per string: 1 = index … 4 = little finger; 0 = none. */
  fingers: number[];
  barre?: { fret: number; from: number; to: number };
  /** First fret shown on the diagram (1 = shows the nut). */
  baseFret: number;
  score: number;
  standard: boolean;
}

export const MAX_FRET = 12;
const MAX_SPAN = 3; // lowest to highest fretted note: 4 frets

// Well-known shapes for G C E A tuning (high or low G), written G C E A.
// They are tagged "standard" and put first.
const STANDARD_GCEA: Record<string, string[]> = {
  '0:': ['0003'], '1:': ['1114'], '2:': ['2220'], '3:': ['0331'], '4:': ['4442', '1402'],
  '5:': ['2010'], '6:': ['3121'], '7:': ['0232'], '8:': ['5343'], '9:': ['2100'], '10:': ['3211'], '11:': ['4322'],
  '0:m': ['0333'], '1:m': ['1104'], '2:m': ['2210'], '3:m': ['3321'], '4:m': ['0432'], '5:m': ['1013'],
  '6:m': ['2120'], '7:m': ['0231'], '8:m': ['1342'], '9:m': ['2000'], '10:m': ['3111'], '11:m': ['4222'],
  '0:7': ['0001'], '1:7': ['1112'], '2:7': ['2223'], '3:7': ['3334'], '4:7': ['1202'], '5:7': ['2313'],
  '6:7': ['3424'], '7:7': ['0212'], '8:7': ['1323'], '9:7': ['0100'], '10:7': ['1211'], '11:7': ['2322'],
  '0:m7': ['3333'], '2:m7': ['2213'], '4:m7': ['0202'], '7:m7': ['0211'], '9:m7': ['0000'], '11:m7': ['2222'],
  '0:maj7': ['0002'], '5:maj7': ['2413'], '7:maj7': ['0222'], '9:maj7': ['1100'],
  '0:6': ['0000'], '7:6': ['0202'], '9:6': ['2424'],
  '0:sus4': ['0013'], '0:sus2': ['0233'], '2:sus4': ['0230'], '2:sus2': ['2200'], '7:sus4': ['0233'], '7:sus2': ['0230'],
  '9:sus4': ['2200'], '9:sus2': ['2452'],
  '0:dim': ['5323'], '0:aug': ['1003'], '0:add9': ['0203'],
};

const cache = new Map<string, Voicing[]>();

export function voicingId(frets: number[]): string {
  return frets.join(',');
}

/** All playable shapes for a chord in a tuning, easiest first. */
export function voicingsFor(chord: ChordInfo, tuningId: TuningId): Voicing[] {
  const key = `${tuningId}|${chordKey(chord)}`;
  const hit = cache.get(key);
  if (hit) return hit;
  const tuning = getTuning(tuningId);
  let list = generate(chord, tuning);
  // A slash chord with no playable shape: show the plain chord.
  if (!list.length && chord.bass !== undefined) list = generate({ ...chord, bass: undefined }, tuning);
  cache.set(key, list);
  return list;
}

function generate(chord: ChordInfo, tuning: Tuning): Voicing[] {
  const required = requiredTones(chord, tuning.midi.length);
  const list = generateWith(chord, tuning, required);
  if (list.length || required.length < 4) return list;
  // Big chords (like m9) sometimes can't fit 4 must-have notes in 4 frets.
  // Then, as players do, leave out the root (unless it's the bass note).
  return generateWith(
    chord,
    tuning,
    required.filter((t) => t !== chord.root || t === chord.bass),
  );
}

function generateWith(chord: ChordInfo, tuning: Tuning, required: number[]): Voicing[] {
  const allowed = new Set(chordTones(chord));
  const open = tuning.midi.map((m) => m % 12);
  const n = open.length;
  const standard = tuning.id === 'baritone' ? [] : (STANDARD_GCEA[chordKey(chord)] ?? []);

  // For each string, the frets (and "not played") that give a chord note.
  const options = open.map((o) => {
    const frets = [-1];
    for (let f = 0; f <= MAX_FRET; f++) if (allowed.has((o + f) % 12)) frets.push(f);
    return frets;
  });

  const out: Voicing[] = [];
  const frets = new Array<number>(n);
  const walk = (s: number) => {
    if (s === n) {
      const v = evaluate(frets, open, required, standard);
      if (v) out.push(v);
      return;
    }
    for (const f of options[s]) {
      frets[s] = f;
      walk(s + 1);
    }
  };
  walk(0);

  return out.sort(
    (a, b) =>
      Number(b.standard) - Number(a.standard) ||
      standardRank(a, standard) - standardRank(b, standard) ||
      a.score - b.score ||
      a.baseFret - b.baseFret,
  );
}

function standardRank(v: Voicing, standard: string[]): number {
  const i = standard.indexOf(v.frets.join(''));
  return i < 0 ? 99 : i;
}

function evaluate(frets: number[], open: number[], required: number[], standard: string[]): Voicing | null {
  const muted = frets.filter((f) => f < 0).length;
  if (muted > 1) return null;
  // A muted string between played strings is hard to do on a ukulele: only allow it at the edge.
  if (muted === 1 && frets[0] >= 0 && frets[frets.length - 1] >= 0) return null;

  const played = new Set(frets.flatMap((f, i) => (f < 0 ? [] : [(open[i] + f) % 12])));
  if (!required.every((t) => played.has(t))) return null;

  const fretted = frets.filter((f) => f > 0);
  const minF = fretted.length ? Math.min(...fretted) : 0;
  const maxF = fretted.length ? Math.max(...fretted) : 0;
  if (maxF - minF > MAX_SPAN) return null;

  const fingering = assignFingers(frets, minF);
  if (!fingering) return null;

  const baseFret = maxF <= 4 ? 1 : minF;
  const span = maxF - minF;
  const score =
    fingering.used * 1.0 +
    span * 0.8 +
    (baseFret > 1 ? (minF - 1) * 0.35 : 0) +
    (fingering.barre ? 1.2 : 0) +
    muted * 10; // shapes with a muted string go to the end

  return {
    frets: [...frets],
    fingers: fingering.fingers,
    barre: fingering.barre,
    baseFret,
    score: Math.round(score * 100) / 100,
    standard: standard.includes(frets.join('')),
  };
}

/** Which finger goes where. Returns null if it needs more than 4 fingers. */
function assignFingers(frets: number[], minF: number) {
  const n = frets.length;
  const fingers = new Array<number>(n).fill(0);
  const fretted = frets.map((f, i) => ({ f, i })).filter((x) => x.f > 0);
  if (!fretted.length) return { fingers, used: 0, barre: undefined };

  // A barre (one finger pressing several strings) when all four strings are
  // fretted and the lowest fret is pressed on 2+ strings with nothing lower between.
  let barre: Voicing['barre'];
  const atMin = fretted.filter((x) => x.f === minF).map((x) => x.i);
  if (fretted.length === n && atMin.length >= 2) {
    const from = Math.min(...atMin);
    const to = Math.max(...atMin);
    const between = frets.slice(from, to + 1);
    if (between.every((f) => f >= minF)) barre = { fret: minF, from, to };
  }

  let prev = 0;
  if (barre) {
    for (let i = barre.from; i <= barre.to; i++) if (frets[i] === minF) fingers[i] = 1;
    prev = 1;
  }
  const rest = fretted
    .filter((x) => !(barre && x.f === minF && x.i >= barre.from && x.i <= barre.to))
    .sort((a, b) => a.f - b.f || a.i - b.i);
  for (const x of rest) {
    let finger = Math.max(prev + 1, x.f - minF + 1);
    if (finger > 4) finger = prev + 1;
    if (finger > 4) return null;
    fingers[x.i] = finger;
    prev = finger;
  }
  return { fingers, used: prev, barre };
}

/** Pitches (MIDI numbers) a shape sounds, for playing it. */
export function voicingPitches(v: Voicing, tuningId: TuningId): number[] {
  const t = getTuning(tuningId);
  return v.frets.flatMap((f, i) => (f < 0 ? [] : [t.midi[i] + f]));
}

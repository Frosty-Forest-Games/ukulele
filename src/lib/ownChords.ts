// The owner's own chords: shapes they saved with their own name. Songs use them
// by name, like any other chord. This file finds the chord behind a name and
// works out where its shape goes when a song is transposed.
import { chordPattern, isMadeUpName, type OwnNames } from './chords';
import { parseChordName } from './chordTheory';
import { sectionLabel } from './importText';
import { getDeviceData, updateData, type DeviceData, type OwnChord } from './store';
import { getTuning, moveShape, shapesWithNotes, voicingFromFrets, type TuningId, type Voicing } from './voicings';

export interface OwnView {
  id: string;
  chord: OwnChord;
  /** Half-steps from the saved chord to the one asked for (0 = as saved). */
  steps: number;
  /**
   * 'saved': exactly the saved shape. 'moved': the same shape elsewhere on the neck.
   * 'other': the shape can't be played there, so another one with the same notes.
   * 'none': no playable shape at all.
   */
  fit: 'saved' | 'moved' | 'other' | 'none';
  voicing?: Voicing;
}

const namesCache = new WeakMap<DeviceData['ownChords'], Map<string, string>>();

/** Every name the own chords go by → the name now. */
export function ownNames(data: DeviceData): OwnNames {
  let names = namesCache.get(data.ownChords);
  if (!names) {
    names = new Map();
    const all = Object.values(data.ownChords);
    for (const c of all) for (const old of c.aka ?? []) names.set(old, c.name);
    for (const c of all) names.set(c.name, c.name);
    namesCache.set(data.ownChords, names);
  }
  return names;
}

const openNote = (tuning: TuningId) => getTuning(tuning).midi[0] % 12;
const mod12 = (n: number) => ((n % 12) + 12) % 12;

/** The notes (0–11) of a shape, lowest string first, each once. */
export function shapeNotes(frets: number[], tuning: TuningId): number[] {
  const { midi } = getTuning(tuning);
  return [...new Set(frets.flatMap((f, i) => (f < 0 ? [] : [(midi[i] + f) % 12])))];
}

/** Finds the own chord behind a name: "Spooky C", "Spooky C +2", or "Ddim add4" when "Cdim add4" is saved. */
export function findOwn(name: string, data: DeviceData): { id: string; steps: number } | null {
  const all = Object.entries(data.ownChords);
  if (!all.length) return null;
  const exact = all.find(([, c]) => c.name === name) ?? all.find(([, c]) => c.aka?.includes(name));
  if (exact) return { id: exact[0], steps: 0 };

  const shifted = name.match(/^(.*) ([+−-])(\d{1,2})$/);
  if (shifted) {
    const base = all.find(([, c]) => c.name === shifted[1] && isMadeUpName(c.name));
    if (base) return { id: base[0], steps: (shifted[2] === '+' ? 1 : -1) * Number(shifted[3]) };
  }

  const wanted = chordPattern(name);
  // A chord the app knows has its own shapes.
  if (!wanted || !parseChordName(name)?.approximate) return null;
  let best: { id: string; steps: number } | null = null;
  for (const [id, c] of all) {
    const p = chordPattern(c.name);
    if (!p || p.pattern !== wanted.pattern) continue;
    const up = mod12(wanted.root - p.root);
    const steps = up > 6 ? up - 12 : up;
    if (!best || Math.abs(steps) < Math.abs(best.steps)) best = { id, steps };
  }
  return best;
}

/** The own chord behind a name, with its shape in the tuning now in use. Null if it isn't one. */
export function ownView(name: string, data: DeviceData): OwnView | null {
  const found = findOwn(name, data);
  if (!found) return null;
  const chord = data.ownChords[found.id];
  const tuning = data.settings.tuning;
  const base = { ...found, chord };
  // Tunings differ by the same amount on every string, so a shape saved in
  // another tuning only has to be moved to sound the same.
  const up = mod12(found.steps + openNote(chord.tuning) - openNote(tuning));
  if (up === 0) return { ...base, fit: 'saved', voicing: voicingFromFrets(chord.frets) };
  const moves = [up, up - 12].sort((a, b) => Math.abs(a) - Math.abs(b));
  for (const by of moves) {
    const frets = moveShape(chord.frets, by);
    if (frets) return { ...base, fit: 'moved', voicing: voicingFromFrets(frets) };
  }
  const notes = shapeNotes(chord.frets, chord.tuning).map((n) => mod12(n + found.steps));
  const other = shapesWithNotes(notes, tuning)[0];
  return other ? { ...base, fit: 'other', voicing: other } : { ...base, fit: 'none' };
}

/** What to tell the owner about how an own chord is shown (nothing to say when it is as saved). */
export function ownNote(v: OwnView): string | null {
  if (v.fit === 'saved') return null;
  const where = v.steps ? 'in this key' : 'in this tuning';
  if (v.fit === 'moved') return `Your shape for ${v.chord.name}, moved along the neck to fit ${where.slice(3)}.`;
  if (v.fit === 'other') return `Your shape for ${v.chord.name} can't be played ${where}. This is another shape with the same notes.`;
  return `${v.chord.name} can't be played ${where}.`;
}

/** The saved chord with this exact shape, if there is one. */
export function ownWithShape(frets: number[], tuning: TuningId, data: DeviceData): OwnChord | undefined {
  return Object.values(data.ownChords).find(
    (c) => c.frets.join() === frets.join() && openNote(c.tuning) === openNote(tuning),
  );
}

export const cleanName = (name: string) => name.trim().replace(/\s+/g, ' ');

/** Why a name can't be used, in plain words, or null when it's fine. */
export function nameProblem(raw: string, data: DeviceData, exceptId?: string): string | null {
  const name = cleanName(raw);
  if (!name) return 'Please type a name.';
  if (name.length > 24) return 'That name is too long: it has to fit above the words of a song. Use up to 24 letters.';
  if (/[[\]{}|]/.test(name)) return 'A name can\'t have these signs in it: [ ] { } |';
  const info = parseChordName(name);
  if (info && !info.approximate) return `"${name}" is already a chord in the app. Please choose another name.`;
  if (/^(N\.?C\.?|\(?x\d+\)?|[-+%/.\d\s]+)$/i.test(name) || sectionLabel(`[${name}]`)) {
    return `"${name}" already means something else in songs. Please choose another name.`;
  }
  const taken = Object.entries(data.ownChords).find(([id, c]) => id !== exceptId && (c.name === name || c.aka?.includes(name)));
  if (taken) {
    return taken[1].name === name
      ? `You already have a chord called "${name}". Please choose another name.`
      : `"${name}" is the old name of your chord "${taken[1].name}", and songs may still use it. Please choose another name.`;
  }
  return null;
}

/** A free name: "Cdim add4", or "Cdim add4 v2" when that's taken. */
export function freeName(name: string, data: DeviceData): string {
  let out = name;
  for (let n = 2; nameProblem(out, data) && n < 50; n++) out = `${name} v${n}`;
  return out;
}

export function addOwnChord(chord: { name: string; tuning: TuningId; frets: number[] }) {
  const { ownChords } = getDeviceData();
  const id = `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
  updateData({ ownChords: { ...ownChords, [id]: { ...chord, name: cleanName(chord.name), created: Date.now() } } });
}

export function renameOwnChord(id: string, raw: string) {
  const { ownChords } = getDeviceData();
  const chord = ownChords[id];
  const name = cleanName(raw);
  if (!chord || chord.name === name) return;
  const aka = [...new Set([...(chord.aka ?? []), chord.name])].filter((n) => n !== name);
  updateData({ ownChords: { ...ownChords, [id]: { ...chord, name, aka } } });
}

export function deleteOwnChord(id: string) {
  const ownChords = { ...getDeviceData().ownChords };
  delete ownChords[id];
  updateData({ ownChords });
}

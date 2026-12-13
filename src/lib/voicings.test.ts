import { describe, expect, it } from 'vitest';
import { CHORD_TYPES, chordName, parseChordName, requiredTones } from './chordTheory';
import { TUNINGS, getTuning, voicingPitches, voicingsFor, type TuningId } from './voicings';

const chord = (n: string) => parseChordName(n)!;
const shapes = (n: string, t: TuningId = 'standard') => voicingsFor(chord(n), t).map((v) => v.frets.join(''));

describe('voicingsFor', () => {
  it('puts the well-known shape first', () => {
    expect(shapes('C')[0]).toBe('0003');
    expect(shapes('Am')[0]).toBe('2000');
    expect(shapes('F')[0]).toBe('2010');
    expect(shapes('G')[0]).toBe('0232');
    expect(shapes('G7')[0]).toBe('0212');
    expect(shapes('Bb')[0]).toBe('3211');
    expect(shapes('E7')[0]).toBe('1202');
    expect(voicingsFor(chord('C'), 'standard')[0].standard).toBe(true);
  });

  it('finds several versions of a chord, up the neck', () => {
    const list = voicingsFor(chord('C'), 'standard');
    expect(list.length).toBeGreaterThan(4);
    expect(list.some((v) => v.baseFret > 1)).toBe(true);
  });

  it('finds the same chord whether written with sharps or flats', () => {
    expect(shapes('A#m')).toEqual(shapes('Bbm'));
  });

  it('has shapes for every chord type and root, in every tuning', () => {
    for (const tuning of TUNINGS) {
      for (const type of CHORD_TYPES) {
        for (let root = 0; root < 12; root++) {
          const name = chordName(root, type.id);
          expect(voicingsFor(chord(name), tuning.id).length, `${name} in ${tuning.id}`).toBeGreaterThan(0);
        }
      }
    }
  });

  it('every shape plays the chord, fits in 4 frets and needs at most 4 fingers', () => {
    for (const tuning of TUNINGS) {
      for (const name of ['C', 'F#m7', 'Bbmaj7', 'Ebdim7', 'G9', 'Am/C#', 'Dsus4', 'Cm7b5']) {
        const c = chord(name);
        for (const v of voicingsFor(c, tuning.id)) {
          const played = new Set(voicingPitches(v, tuning.id).map((p) => p % 12));
          for (const t of requiredTones(c, 4)) expect(played.has(t), `${name} ${v.frets}`).toBe(true);
          const fretted = v.frets.filter((f) => f > 0);
          if (fretted.length) expect(Math.max(...fretted) - Math.min(...fretted)).toBeLessThanOrEqual(3);
          expect(Math.max(...v.fingers)).toBeLessThanOrEqual(4);
          // Every fretted string has a finger; open and muted strings have none.
          v.frets.forEach((f, i) => expect(v.fingers[i] > 0).toBe(f > 0));
        }
      }
    }
  });

  it('draws a barre when one finger presses several strings', () => {
    const bm = voicingsFor(chord('Bm'), 'standard')[0];
    expect(bm.frets.join('')).toBe('4222');
    expect(bm.barre).toEqual({ fret: 2, from: 1, to: 3 });
    expect(bm.fingers).toEqual([3, 1, 1, 1]);
  });

  it('shows the starting fret for shapes higher up', () => {
    const high = voicingsFor(chord('C'), 'standard').find((v) => v.frets.join('') === '5433')!;
    expect(high.baseFret).toBe(3);
  });

  it('uses guitar-like shapes on a baritone', () => {
    // Baritone G chord, open: D G B E → 0003
    expect(shapes('G', 'baritone')[0]).toBe('0003');
    expect(getTuning('baritone').strings).toEqual(['D', 'G', 'B', 'E']);
  });

  it('big chords that cannot fit leave out the root, like players do', () => {
    const c = chord('D#m9');
    const list = voicingsFor(c, 'standard');
    expect(list.length).toBeGreaterThan(0);
    for (const v of list) {
      const played = new Set(voicingPitches(v, 'standard').map((p) => p % 12));
      for (const t of [6, 1, 5]) expect(played.has(t)).toBe(true); // F#, C#, F
    }
  });

  it('includes the bass note of a slash chord', () => {
    const c = chord('Am/B');
    for (const v of voicingsFor(c, 'standard')) {
      expect(voicingPitches(v, 'standard').some((p) => p % 12 === 11)).toBe(true);
    }
  });
});

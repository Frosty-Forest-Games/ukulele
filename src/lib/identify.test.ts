import { describe, expect, it } from 'vitest';
import { CHORD_TYPES, chordKey, chordName, parseChordName } from './chordTheory';
import { identify } from './identify';
import { TUNINGS, voicingsFor, type TuningId } from './voicings';

const id = (shape: string, tuning: TuningId = 'standard') =>
  identify([...shape].map((c) => (c === 'x' ? -1 : Number(c))), tuning);
const names = (shape: string, tuning?: TuningId) => {
  const r = id(shape, tuning);
  return r.kind === 'chord' ? r.matches.map((m) => m.name) : [];
};

describe('identify', () => {
  it('names everyday chords', () => {
    const known: Record<string, string> = {
      '0003': 'C', '2000': 'Am', '2010': 'F', '0232': 'G', '0212': 'G7', '2210': 'Dm', '0432': 'Em', '3211': 'Bb',
      '4222': 'Bm', '1202': 'E7', '0002': 'Cmaj7', '0202': 'Em7', '3333': 'Cm7', '2213': 'Dm7', '0013': 'Csus4', '0203': 'Cadd9',
    };
    for (const [shape, name] of Object.entries(known)) expect(names(shape)[0], shape).toBe(name);
  });

  it('all open strings: C6 first, then Am7', () => {
    expect(names('0000')).toEqual(['C6', 'Am7']);
    expect(names('0000', 'lowG')).toEqual(['C6', 'Am7']);
    expect(names('0000', 'baritone')).toEqual(['G6', 'Em7']);
  });

  it('gives the notes, spelled the way the chord is', () => {
    const r = id('0333');
    expect(r.kind === 'chord' && r.notes).toEqual(['C', 'Eb', 'G']);
  });

  it('follows the tuning', () => {
    expect(names('0003', 'baritone')[0]).toBe('G');
  });

  it('knows a chord with its 5th left out', () => {
    const r = id('x001'); // C E Bb
    expect(r.kind === 'chord' && r.matches[0]).toMatchObject({ name: 'C7', missing: ['G'] });
  });

  it('describes a chord with an extra note', () => {
    expect(id('0023')).toMatchObject({ kind: 'added', added: 'F#', suggestion: 'C5 add#4' });
    // G E(4) … C with an added F#: frets 0 4 2 3 = G E F# C
    expect(id('0423')).toMatchObject({ kind: 'added', base: { name: 'C' }, added: 'F#', suggestion: 'C add#4' });
    // Cdim with an added F: frets 5 3 2 3 = C Eb F# C … plus F
    expect(identify([-1, 3, 1, 9], 'standard')).toMatchObject({ kind: 'unknown' });
    expect(identify([5, 3, 1, 9], 'standard')).toMatchObject({ kind: 'added', base: { name: 'Cdim' }, added: 'F', suggestion: 'Cdim add4' });
  });

  it('falls back to the notes and the nearest chord', () => {
    const r = identify([5, 1, 10, 6], 'standard'); // C C# D D#
    expect(r.kind).toBe('unknown');
    if (r.kind === 'unknown') {
      expect(r.notes).toHaveLength(4);
      expect(r.nearest.name).toBeTruthy();
    }
    expect(id('0xxx')).toMatchObject({ kind: 'unknown', notes: ['G'], nearest: { name: 'G' } });
    expect(id('xxxx')).toEqual({ kind: 'silent' });
  });

  it('recognises the shapes the app itself suggests, for every chord in every tuning', () => {
    for (const { id: tuning } of TUNINGS) {
      for (const type of CHORD_TYPES) {
        for (let root = 0; root < 12; root++) {
          const info = parseChordName(chordName(root, type.id))!;
          for (const v of voicingsFor(info, tuning).slice(0, 4)) {
            const r = identify(v.frets, tuning);
            const pcs = new Set(v.frets.flatMap((f, i) => (f < 0 ? [] : [(TUNINGS.find((t) => t.id === tuning)!.midi[i] + f) % 12])));
            // Big chords without their root are rightly given another name.
            if (!pcs.has(root)) continue;
            expect(r.kind, `${info.name} ${v.frets}`).toBe('chord');
            if (r.kind === 'chord') {
              const all = r.matches.map((m) => chordKey(m.info));
              const complete = info.type.intervals.every((i) => pcs.has((root + i) % 12));
              if (complete) expect(all, `${info.name} ${v.frets}`).toContain(chordKey(info));
            }
          }
        }
      }
    }
  });
});

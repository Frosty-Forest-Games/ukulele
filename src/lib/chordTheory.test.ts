import { describe, expect, it } from 'vitest';
import { CHORD_TYPES, chordKey, chordName, chordTones, parseChordName, requiredTones, spellChord } from './chordTheory';

const parse = (n: string) => parseChordName(n)!;

describe('parseChordName', () => {
  it('reads common names', () => {
    expect(parse('C').type.id).toBe('');
    expect(parse('Am').type.id).toBe('m');
    expect(parse('F#m7').root).toBe(6);
    expect(parse('Bbmaj7').type.id).toBe('maj7');
    expect(parse('Cdim').type.id).toBe('dim');
    expect(parse('G7sus4').type.id).toBe('7sus4');
  });
  it('understands other ways of writing the same chord', () => {
    expect(parse('CM7').type.id).toBe('maj7');
    expect(parse('Cmin').type.id).toBe('m');
    expect(parse('C-7').type.id).toBe('m7');
    expect(parse('C°').type.id).toBe('dim');
    expect(parse('C+').type.id).toBe('aug');
    expect(parse('Csus').type.id).toBe('sus4');
    expect(parse('C(add9)').type.id).toBe('add9');
    expect(parse('Cø').type.id).toBe('m7b5');
  });
  it('reads slash chords', () => {
    const c = parse('Am/C#');
    expect([c.root, c.type.id, c.bass]).toEqual([9, 'm', 1]);
  });
  it('shows a close, simpler chord for unknown types', () => {
    expect(parse('G13')).toMatchObject({ approximate: true, type: { id: '7' } });
    expect(parse('Am11')).toMatchObject({ approximate: true, type: { id: 'm7' } });
    expect(parse('C').approximate).toBe(false);
  });
  it('returns null for things that are not chords', () => {
    expect(parseChordName('N.C.')).toBeNull();
  });
});

describe('chordKey', () => {
  it('is the same however the chord is written', () => {
    expect(chordKey(parse('C#m7'))).toBe(chordKey(parse('Dbm7')));
    expect(chordKey(parse('Am/C'))).toBe('9:m/0');
    expect(chordKey(parse('C/C'))).toBe('0:');
  });
});

describe('notes', () => {
  it('spells chords correctly', () => {
    expect(spellChord(parse('C'))).toEqual(['C', 'E', 'G']);
    expect(spellChord(parse('Eb'))).toEqual(['Eb', 'G', 'Bb']);
    expect(spellChord(parse('F#m'))).toEqual(['F#', 'A', 'C#']);
    expect(spellChord(parse('Cdim7'))).toEqual(['C', 'Eb', 'Gb', 'Bbb']);
    expect(spellChord(parse('G9'))).toEqual(['G', 'B', 'D', 'F', 'A']);
    expect(spellChord(parse('Am/B'))).toEqual(['A', 'C', 'E', 'B']);
  });
  it('lists the pitches and what must be played', () => {
    expect(chordTones(parse('C7'))).toEqual([0, 4, 7, 10]);
    expect(requiredTones(parse('C7'))).toEqual([0, 4, 7, 10]);
    expect(requiredTones(parse('C9'))).toEqual([0, 4, 10, 2]); // 5th left out
    expect(requiredTones(parse('Cm7/D'))).toEqual([0, 3, 10, 2]); // 5th left out, bass kept
  });
  it('every chord type has matching intervals and degrees', () => {
    for (const t of CHORD_TYPES) expect(t.degrees.length, t.id).toBe(t.intervals.length);
  });
  it('builds names', () => {
    expect(chordName(10, 'm7', true)).toBe('Bbm7');
    expect(chordName(1, '')).toBe('C#');
  });
});

it('shows the closest simple chord for names it does not know', () => {
  const close = (n: string) => parseChordName(n)?.type.id;
  expect(close('Cdim add4')).toBe('dim');
  expect(close('Caug add9')).toBe('aug');
  expect(close('Csus4 add6')).toBe('sus4');
  expect(close('C13')).toBe('7');
  expect(parseChordName('Dreamy')).toBeNull();
});

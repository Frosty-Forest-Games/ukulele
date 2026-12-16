import { describe, expect, it } from 'vitest';
import { formatShift, keyUsesFlats, nextShift, songKey, transposeChord, transposer } from './chords';

describe('transposeChord', () => {
  it('moves chords up and down', () => {
    expect(transposeChord('C', 2)).toBe('D');
    expect(transposeChord('Am', 3)).toBe('Cm');
    expect(transposeChord('G7', -2)).toBe('F7');
    expect(transposeChord('B', 1)).toBe('C');
    expect(transposeChord('C', -1)).toBe('B');
  });
  it('keeps the chord type and moves the bass note too', () => {
    expect(transposeChord('Am/C#', 2)).toBe('Bm/D#');
    expect(transposeChord('Cmaj7', 5)).toBe('Fmaj7');
    expect(transposeChord('Dm7b5', 2)).toBe('Em7b5');
    expect(transposeChord('C6/9', 2)).toBe('D6/9');
    expect(transposeChord('Esus4', 1)).toBe('Fsus4');
  });
  it('reads flats and writes flats when asked', () => {
    expect(transposeChord('Bb', 2)).toBe('C');
    expect(transposeChord('C', 1, true)).toBe('Db');
    expect(transposeChord('A#', 0)).toBe('A#'); // no shift: exactly as written
  });
  it('leaves N.C. and unknown names alone', () => {
    expect(transposeChord('N.C.', 3)).toBe('N.C.');
  });
});

describe('keys', () => {
  it('guesses the key from the first chord when the file has none', () => {
    expect(songKey(undefined, ['Am', 'F7'])).toBe('Am');
    expect(songKey(undefined, ['Bbm', 'F'])).toBe('Bbm');
    expect(songKey('G', ['C'])).toBe('G');
  });
  it('knows which keys use flats', () => {
    expect(keyUsesFlats('F')).toBe(true);
    expect(keyUsesFlats('Dm')).toBe(true);
    expect(keyUsesFlats('G')).toBe(false);
    expect(keyUsesFlats('Em')).toBe(false);
  });
  it('writes chords with flats in flat keys', () => {
    // Am up 1 = Bbm (a flat key), so its chords use flats.
    const t = transposer(undefined, ['Am', 'G#m', 'E7'], 1);
    expect(t.key).toBe('Bbm');
    expect(t.chord('G#m')).toBe('Am');
    expect(t.chord('E7')).toBe('F7');
    expect(t.chord('Am/C#')).toBe('Bbm/D');
  });
  it('writes chords with sharps in sharp keys', () => {
    const t = transposer('C', ['C', 'F'], 2);
    expect(t.key).toBe('D');
    expect(t.chord('F')).toBe('G');
    expect(t.chord('Bb')).toBe('C');
    expect(t.chord('C#')).toBe('D#');
  });
});

describe('nextShift / formatShift', () => {
  it('wraps around at 12 half-steps', () => {
    expect(nextShift(0, 1)).toBe(1);
    expect(nextShift(11, 1)).toBe(0);
    expect(nextShift(-11, -1)).toBe(0);
  });
  it('shows the shift', () => {
    expect(formatShift(1)).toBe('+½ tone');
    expect(formatShift(2)).toBe('+1 tone');
    expect(formatShift(-3)).toBe('−1½ tones');
    expect(formatShift(0)).toBe('original');
  });
});

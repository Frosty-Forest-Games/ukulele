import { describe, expect, it } from 'vitest';
import { chordDifficulty, easierOptions, normShift, simplifyChord } from './easier';

describe('simplifyChord', () => {
  it('drops the hard parts', () => {
    expect(simplifyChord('Cmaj7')).toBe('C');
    expect(simplifyChord('Am7')).toBe('Am');
    expect(simplifyChord('G/B')).toBe('G');
    expect(simplifyChord('Dsus4')).toBe('D');
    expect(simplifyChord('E7sus4')).toBe('E7');
    expect(simplifyChord('Bbmaj7')).toBe('Bb');
    expect(simplifyChord('G7')).toBe('G7');
    expect(simplifyChord('F#m')).toBe('F#m');
    expect(simplifyChord('N.C.')).toBe('N.C.');
  });
});

describe('easier keys', () => {
  it('rates C easier than E', () => {
    expect(chordDifficulty('C', 'standard')).toBeLessThan(chordDifficulty('E', 'standard'));
  });

  it('normalises shifts', () => {
    expect(normShift(7)).toBe(-5);
    expect(normShift(-7)).toBe(5);
    expect(normShift(12)).toBe(0);
  });

  it('suggests easier keys and a capo for a song in E', () => {
    const chords = ['E', 'A', 'B7', 'C#m'];
    const { now, keys, capos } = easierOptions(chords, 'E', 0, 'standard');
    expect(keys.length).toBeGreaterThan(0);
    expect(keys[0].score).toBeLessThan(now);
    // A capo keeps the pitch: shapes go down by the capo fret.
    for (const c of capos) expect(normShift(c.steps + c.capo)).toBe(0);
  });

  it('suggests nothing for a song that is already easy', () => {
    const { keys, capos } = easierOptions(['C', 'Am', 'F', 'G'], 'C', 0, 'standard');
    expect(keys.filter((k) => k.score < 1)).toEqual([]);
    expect(capos.every((c) => c.score >= 1)).toBe(true);
  });
});

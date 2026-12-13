import { describe, expect, it } from 'vitest';
import { beatsFromTime, clampBpm, tapTempo } from './metronome';

describe('metronome', () => {
  it('beats per bar from the time signature', () => {
    expect(beatsFromTime('3/4')).toBe(3);
    expect(beatsFromTime('6/8')).toBe(6);
    expect(beatsFromTime(undefined)).toBe(4);
    expect(beatsFromTime('waltz')).toBe(4);
  });

  it('tap tempo', () => {
    expect(tapTempo([0])).toBeNull();
    expect(tapTempo([0, 500, 1000, 1500])).toBe(120);
    expect(tapTempo([0, 1000])).toBe(60);
    // A long pause starts over: only the last taps count.
    expect(tapTempo([0, 300, 5000, 5400, 5800])).toBe(150);
    // Uses the latest taps only.
    expect(tapTempo([0, 1000, 2000, 2500, 3000, 3500, 4000, 4500, 5000])).toBe(120);
  });

  it('keeps the tempo in range', () => {
    expect(clampBpm(10)).toBe(30);
    expect(clampBpm(999)).toBe(260);
    expect(clampBpm(99.6)).toBe(100);
  });
});

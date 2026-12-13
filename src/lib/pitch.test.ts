import { describe, expect, it } from 'vitest';
import { detectPitch, hzFromMidi, median, readPitch } from './pitch';

const RATE = 48000;
/** A string-like sound: a note with overtones, fading out. */
function pluck(hz: number, n = 2048, noise = 0) {
  const buf = new Float32Array(n);
  let seed = 7;
  for (let i = 0; i < n; i++) {
    const t = i / RATE;
    const decay = Math.exp(-t * 3);
    buf[i] =
      decay * (0.6 * Math.sin(2 * Math.PI * hz * t) + 0.3 * Math.sin(4 * Math.PI * hz * t) + 0.15 * Math.sin(6 * Math.PI * hz * t)) +
      noise * (((seed = (seed * 16807) % 2147483647) / 2147483647) * 2 - 1);
  }
  return buf;
}

describe('finding the pitch', () => {
  it('finds each ukulele string within 2 cents, also with overtones and some noise', () => {
    for (const midi of [67, 60, 64, 69, 55, 50, 59]) {
      const hz = hzFromMidi(midi);
      const found = detectPitch(pluck(hz, 2048, 0.02), RATE)!;
      expect(Math.abs(1200 * Math.log2(found / hz))).toBeLessThan(2);
    }
  });

  it('silence and noise are not notes', () => {
    expect(detectPitch(new Float32Array(2048), RATE)).toBeNull();
    const noise = new Float32Array(2048).map(() => Math.random() * 2 - 1);
    expect(detectPitch(noise, RATE)).toBeNull();
  });

  it('names the nearest string and how far off it is', () => {
    const strings = [67, 60, 64, 69];
    expect(readPitch(440, strings)).toMatchObject({ note: 'A4', stringIndex: 3, target: 'A4', cents: 0 });
    const flatG = readPitch(hzFromMidi(66.8), strings);
    expect(flatG).toMatchObject({ stringIndex: 0, target: 'G4', cents: -20 });
    expect(readPitch(hzFromMidi(61), strings)).toMatchObject({ note: 'C#4', target: 'C4', cents: 100 });
  });

  it('a string picked by hand: far out of tune still counts against that string', () => {
    // A G string tuned way down to E4: the nearest string would be E, but G was picked.
    expect(readPitch(hzFromMidi(64), [67, 60, 64, 69], 0)).toMatchObject({ stringIndex: 0, target: 'G4', cents: -300 });
  });

  it('steadies readings', () => {
    expect(median([440, 441, 880, 439, 440])).toBe(440);
  });
});

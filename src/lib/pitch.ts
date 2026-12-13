// Finding the note being played, for the tuner. Uses the YIN method: compare
// the sound with itself shifted in time; the shift where it matches best is
// one vibration, which gives the pitch.

const NOTE_NAMES = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];

/** The pitch in Hz, or null when it's too quiet or not a clear note. */
export function detectPitch(buf: Float32Array, sampleRate: number, minHz = 60, maxHz = 1200): number | null {
  let rms = 0;
  for (let i = 0; i < buf.length; i++) rms += buf[i] * buf[i];
  rms = Math.sqrt(rms / buf.length);
  if (rms < 0.01) return null;

  const minTau = Math.floor(sampleRate / maxHz);
  const maxTau = Math.min(Math.floor(sampleRate / minHz), Math.floor(buf.length / 2));
  const w = buf.length - maxTau;
  const d = new Float32Array(maxTau + 1);
  for (let tau = 1; tau <= maxTau; tau++) {
    let sum = 0;
    for (let j = 0; j < w; j++) {
      const diff = buf[j] - buf[j + tau];
      sum += diff * diff;
    }
    d[tau] = sum;
  }
  // Cumulative mean normalised difference.
  const cmnd = new Float32Array(maxTau + 1);
  cmnd[0] = 1;
  let running = 0;
  for (let tau = 1; tau <= maxTau; tau++) {
    running += d[tau];
    cmnd[tau] = running ? (d[tau] * tau) / running : 1;
  }
  // First dip under the threshold, then its lowest point.
  const THRESHOLD = 0.15;
  let tau = -1;
  for (let t = Math.max(2, minTau); t < maxTau; t++) {
    if (cmnd[t] < THRESHOLD) {
      while (t + 1 < maxTau && cmnd[t + 1] < cmnd[t]) t++;
      tau = t;
      break;
    }
  }
  if (tau < 0) return null;
  // Between samples: fit a curve through the three nearest points.
  const a = cmnd[tau - 1];
  const b = cmnd[tau];
  const c = cmnd[tau + 1] ?? b;
  const shift = (a - c) / (2 * (a - 2 * b + c)) || 0;
  return sampleRate / (tau + (Math.abs(shift) < 1 ? shift : 0));
}

export const midiFromHz = (hz: number) => 69 + 12 * Math.log2(hz / 440);
export const hzFromMidi = (midi: number) => 440 * 2 ** ((midi - 69) / 12);
export const noteName = (midi: number) => `${NOTE_NAMES[((midi % 12) + 12) % 12]}${Math.floor(midi / 12) - 1}`;

export interface TunerReading {
  hz: number;
  note: string; // nearest note, e.g. "A4"
  stringIndex: number; // nearest string of the tuning
  target: string; // that string's note, e.g. "A4"
  cents: number; // how far from that string's note (−: too low, +: too high)
}

/**
 * What the tuner shows for a pitch: how far off it is from a string — the one
 * picked by hand, or else the nearest string of the tuning.
 */
export function readPitch(hz: number, strings: number[], picked?: number): TunerReading {
  const midi = midiFromHz(hz);
  let best = 0;
  if (picked !== undefined && picked >= 0 && picked < strings.length) best = picked;
  else for (let i = 1; i < strings.length; i++) if (Math.abs(midi - strings[i]) < Math.abs(midi - strings[best])) best = i;
  return {
    hz,
    note: noteName(Math.round(midi)),
    stringIndex: best,
    target: noteName(strings[best]),
    cents: Math.round((midi - strings[best]) * 100),
  };
}

/** Steadies a jumpy reading: the middle value of the last few. */
export function median(values: number[]): number {
  const s = [...values].sort((a, b) => a - b);
  const m = Math.floor(s.length / 2);
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
}

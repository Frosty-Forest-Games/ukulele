// A simple generated strum sound (no audio files needed).

let ctx: AudioContext | null = null;

function audio(): AudioContext | null {
  if (typeof window === 'undefined' || !('AudioContext' in window)) return null;
  ctx ??= new AudioContext();
  // Phones start sound "suspended" until a tap; this call happens on a tap.
  if (ctx.state === 'suspended') void ctx.resume();
  return ctx;
}

const freq = (midi: number) => 440 * 2 ** ((midi - 69) / 12);

/** Plays the notes one after another, like a down-strum (first string first). */
export function strum(midis: number[], gapSeconds = 0.035) {
  const a = audio();
  if (!a || !midis.length) return;
  const start = a.currentTime + 0.03;
  const master = a.createGain();
  master.gain.value = 0.9 / Math.sqrt(midis.length);
  master.connect(a.destination);
  midis.forEach((m, i) => pluck(a, master, freq(m), start + i * gapSeconds));
}

function pluck(a: AudioContext, out: AudioNode, hz: number, t: number) {
  const length = 1.8;
  const env = a.createGain();
  env.gain.setValueAtTime(0.0001, t);
  env.gain.exponentialRampToValueAtTime(0.5, t + 0.006);
  env.gain.exponentialRampToValueAtTime(0.0001, t + length);

  // A bright start that mellows, like a nylon string.
  const filter = a.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.setValueAtTime(Math.min(8000, hz * 8), t);
  filter.frequency.exponentialRampToValueAtTime(Math.max(400, hz * 1.5), t + 0.5);

  const body = a.createOscillator();
  body.type = 'triangle';
  body.frequency.value = hz;
  const overtone = a.createOscillator();
  overtone.type = 'sine';
  overtone.frequency.value = hz * 2;
  const overtoneGain = a.createGain();
  overtoneGain.gain.value = 0.25;

  body.connect(filter);
  overtone.connect(overtoneGain).connect(filter);
  filter.connect(env).connect(out);
  for (const o of [body, overtone]) {
    o.start(t);
    o.stop(t + length + 0.05);
  }
}

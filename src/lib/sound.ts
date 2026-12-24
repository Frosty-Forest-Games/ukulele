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

let playing: GainNode | null = null;

/** Plays one step after another (each a note or a chord), e.g. a chord progression or a picking pattern. */
export function playSteps(steps: number[][], stepSeconds: number, gapSeconds = 0.035) {
  const a = audio();
  if (!a) return;
  // Starting another example stops the one still playing.
  playing?.disconnect();
  const master = a.createGain();
  master.gain.value = 0.5;
  master.connect(a.destination);
  playing = master;
  const start = a.currentTime + 0.05;
  steps.forEach((midis, s) => midis.forEach((m, i) => pluck(a, master, freq(m), start + s * stepSeconds + i * gapSeconds)));
}

/** A short, soft two-note chime (a string is in tune). */
export function chime() {
  const a = audio();
  if (!a) return;
  const t = a.currentTime + 0.01;
  [1318.5, 1760].forEach((hz, i) => {
    const o = a.createOscillator();
    const g = a.createGain();
    o.type = 'sine';
    o.frequency.value = hz;
    g.gain.setValueAtTime(0.0001, t + i * 0.09);
    g.gain.exponentialRampToValueAtTime(0.12, t + i * 0.09 + 0.01);
    g.gain.exponentialRampToValueAtTime(0.0001, t + i * 0.09 + 0.25);
    o.connect(g).connect(a.destination);
    o.start(t + i * 0.09);
    o.stop(t + i * 0.09 + 0.3);
  });
}

// The metronome: clicks scheduled ahead on the audio clock, so the timing stays
// steady even when the page is busy. Beat 1 of each bar is accented.
import { useEffect, useState, useSyncExternalStore } from 'react';
import { getDeviceData, type MetronomeSound } from './store';

export const BPM_MIN = 30;
export const BPM_MAX = 260;
export const clampBpm = (bpm: number) => Math.round(Math.min(BPM_MAX, Math.max(BPM_MIN, bpm)));

/** Beats per bar from a time signature: "3/4" → 3, "6/8" → 6. Defaults to 4. */
export function beatsFromTime(time?: string): number {
  const n = Number(time?.match(/^\s*(\d+)\s*\//)?.[1]);
  return n >= 1 && n <= 12 ? n : 4;
}

/**
 * Tempo from taps (times in ms): the average of the latest gaps.
 * A pause of more than 2 seconds starts over. Null until there are two taps.
 */
export function tapTempo(taps: number[]): number | null {
  let start = taps.length - 1;
  while (start > 0 && taps[start] - taps[start - 1] <= 2000) start--;
  const recent = taps.slice(Math.max(start, taps.length - 6));
  if (recent.length < 2) return null;
  const gap = (recent[recent.length - 1] - recent[0]) / (recent.length - 1);
  return clampBpm(60000 / gap);
}

// ---------- The one metronome of the app ----------

interface State {
  running: boolean;
  bpm: number;
  beats: number;
  beat: number; // the beat now sounding (0 = first), -1 when stopped
}

let state: State = { running: false, bpm: 100, beats: 4, beat: -1 };
const listeners = new Set<() => void>();
const set = (change: Partial<State>) => {
  state = { ...state, ...change };
  listeners.forEach((l) => l());
};

let ctx: AudioContext | null = null;
let timer: ReturnType<typeof setInterval> | undefined;
let nextTime = 0;
let nextBeat = 0;
const visualTimers = new Set<ReturnType<typeof setTimeout>>();

const LOOKAHEAD_MS = 25;
const SCHEDULE_AHEAD = 0.12; // seconds

function click(time: number, accent: boolean, sound: MetronomeSound = getDeviceData().settings.metronomeSound) {
  const c = ctx!;
  if (sound === 'wood') {
    woodBlock(c, time, accent);
    return;
  }
  const osc = c.createOscillator();
  const gain = c.createGain();
  osc.frequency.value = accent ? 1600 : 1000;
  gain.gain.setValueAtTime(0.0001, time);
  gain.gain.exponentialRampToValueAtTime(accent ? 0.9 : 0.5, time + 0.002);
  gain.gain.exponentialRampToValueAtTime(0.0001, time + 0.05);
  osc.connect(gain).connect(c.destination);
  osc.start(time);
  osc.stop(time + 0.06);
}

/** A short, hollow "tok", like a wood block: two quickly fading tones. */
function woodBlock(c: AudioContext, time: number, accent: boolean) {
  const base = accent ? 1250 : 950;
  for (const [ratio, level, length] of [
    [1, accent ? 0.9 : 0.6, 0.045],
    [2.76, accent ? 0.35 : 0.25, 0.02],
  ] as const) {
    const osc = c.createOscillator();
    const gain = c.createGain();
    osc.type = 'sine';
    osc.frequency.value = base * ratio;
    gain.gain.setValueAtTime(0.0001, time);
    gain.gain.exponentialRampToValueAtTime(level, time + 0.001);
    gain.gain.exponentialRampToValueAtTime(0.0001, time + length);
    osc.connect(gain).connect(c.destination);
    osc.start(time);
    osc.stop(time + length + 0.01);
  }
}

/** Plays one beat in a sound, to hear what it's like. */
export function previewSound(sound: MetronomeSound) {
  ctx ??= new AudioContext();
  void ctx.resume();
  click(ctx.currentTime + 0.02, true, sound);
  click(ctx.currentTime + 0.42, false, sound);
}

function schedule() {
  const c = ctx!;
  while (nextTime < c.currentTime + SCHEDULE_AHEAD) {
    const beat = nextBeat;
    click(nextTime, beat === 0);
    // Light up the beat when it sounds.
    const t = setTimeout(() => {
      visualTimers.delete(t);
      if (state.running) set({ beat });
    }, Math.max(0, (nextTime - c.currentTime) * 1000));
    visualTimers.add(t);
    nextTime += 60 / state.bpm;
    nextBeat = (nextBeat + 1) % state.beats;
  }
}

export function startMetronome(bpm = state.bpm, beats = state.beats) {
  stopMetronome();
  ctx ??= new AudioContext();
  void ctx.resume();
  set({ running: true, bpm: clampBpm(bpm), beats, beat: -1 });
  nextTime = ctx.currentTime + 0.06;
  nextBeat = 0;
  schedule();
  timer = setInterval(schedule, LOOKAHEAD_MS);
}

export function stopMetronome() {
  clearInterval(timer);
  timer = undefined;
  visualTimers.forEach(clearTimeout);
  visualTimers.clear();
  if (state.running || state.beat !== -1) set({ running: false, beat: -1 });
}

/** Changes the tempo (takes effect from the next beat). */
export const setMetronomeBpm = (bpm: number) => set({ bpm: clampBpm(bpm) });

/** Changes beats per bar; restarts the bar. */
export function setMetronomeBeats(beats: number) {
  set({ beats });
  nextBeat = 0;
}

export function useMetronome(): State {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    () => state,
  );
}

/** Tap tempo: call tap() on each tap; returns the tempo once there are two taps. */
export function useTapTempo(onTempo: (bpm: number) => void) {
  const [taps, setTaps] = useState<number[]>([]);
  useEffect(() => {
    const bpm = tapTempo(taps);
    if (bpm) onTempo(bpm);
  }, [taps, onTempo]);
  return () => setTaps((t) => [...t.slice(-7), performance.now()]);
}

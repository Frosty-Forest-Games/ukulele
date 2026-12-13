// Chord change trainer: how many clean changes between two chords in one minute.
import type { Song } from './song';
import { getDeviceData, updateData } from './store';

export const TRAINER_SECONDS = 60;

/** Beginner pairs to start with. */
export const STARTER_PAIRS: [string, string][] = [
  ['C', 'Am'],
  ['C', 'F'],
  ['G', 'C'],
  ['Am', 'F'],
  ['C', 'G7'],
  ['G', 'Em'],
  ['F', 'G'],
  ['Am', 'Dm'],
  ['D', 'A'],
  ['G', 'D'],
];

export const pairKey = (a: string, b: string) => `${a}+${b}`;

export function splitPair(pair: string): [string, string] {
  const i = pair.indexOf('+', 1);
  return [pair.slice(0, i), pair.slice(i + 1)];
}

export interface PairStats {
  pair: string;
  best: number;
  last: number;
  lastAt: number;
  runs: number;
  /** Oldest first. */
  history: { at: number; count: number }[];
}

/** Results per pair, the pair practised most recently first. */
export function pairStats(trainer: Record<string, number>): PairStats[] {
  const byPair = new Map<string, { at: number; count: number }[]>();
  for (const [key, count] of Object.entries(trainer)) {
    const bar = key.lastIndexOf('|');
    const pair = key.slice(0, bar);
    const at = Number(key.slice(bar + 1));
    if (!pair || !Number.isFinite(at)) continue;
    byPair.set(pair, [...(byPair.get(pair) ?? []), { at, count }]);
  }
  return [...byPair]
    .map(([pair, history]) => {
      history.sort((x, y) => x.at - y.at);
      const last = history[history.length - 1];
      return {
        pair,
        best: Math.max(...history.map((h) => h.count)),
        last: last.count,
        lastAt: last.at,
        runs: history.length,
        history,
      };
    })
    .sort((x, y) => y.lastAt - x.lastAt);
}

/** Saves one minute's result. */
export function saveTrainerRun(a: string, b: string, count: number, at = Date.now()) {
  updateData({ trainer: { ...getDeviceData().trainer, [`${pairKey(a, b)}|${at}`]: count } });
}

/** The chord changes that come up most in the given songs (either order counts as one). */
export function changesInSongs(songs: Song[], limit = 8): [string, string][] {
  const counts = new Map<string, number>();
  for (const song of songs) {
    let prev: string | undefined;
    for (const section of song.sections) {
      for (const line of section.lines) {
        const chords =
          line.kind === 'lyric' ? line.chunks.flatMap((c) => (c.chord ? [c.chord] : [])) : line.kind === 'chords' ? line.chords : [];
        for (const ch of chords) {
          if (prev && prev !== ch) {
            const key = [prev, ch].sort().join('+');
            counts.set(key, (counts.get(key) ?? 0) + 1);
          }
          prev = ch;
        }
      }
    }
  }
  return [...counts]
    .sort((x, y) => y[1] - x[1])
    .slice(0, limit)
    .map(([k]) => splitPair(k));
}

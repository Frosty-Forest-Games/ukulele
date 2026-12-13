// Refresh reviews, "Play something" and the song of the day.
import type { Song } from './song';
import { DAY, REVIEW_GAPS_DAYS, statusOf, updateSong, type DeviceData, type SongState, type Status } from './store';

/** When a Learned song is next due for a refresh review (null for other songs). */
export function reviewDueAt(state: SongState | undefined, now = Date.now()): number | null {
  if (statusOf(state) !== 'learned') return null;
  // Learned before reviews existed: a week after it was last opened.
  return state?.reviewDue ?? (state?.lastOpened ?? state?.firstSeen ?? now) + REVIEW_GAPS_DAYS[0] * DAY;
}

/** Learned songs due for a refresh review, the longest-waiting first. */
export function dueReviews(songs: Song[], data: DeviceData, now = Date.now()): Song[] {
  return songs
    .map((s) => ({ s, due: reviewDueAt(data.songs[s.id], now) }))
    .filter((x): x is { s: Song; due: number } => x.due !== null && x.due <= now)
    .sort((a, b) => a.due - b.due)
    .map((x) => x.s);
}

/** The gap after this many good reviews in a row (the last gap repeats). */
export const gapDays = (step: number) => REVIEW_GAPS_DAYS[Math.min(step, REVIEW_GAPS_DAYS.length - 1)];

/** "Still got it": comes back after a longer gap. Returns the gap in days. */
export function stillGotIt(id: string, data: DeviceData, now = Date.now()): number {
  const step = (data.songs[id]?.reviewStep ?? 0) + 1;
  const days = gapDays(step);
  updateSong(id, { reviewStep: step, reviewDue: now + days * DAY });
  return days;
}

/** "Rusty": back to Learning. */
export function rusty(id: string) {
  updateSong(id, { status: 'learning' });
}

export const PLAY_STATUSES_DEFAULT: Status[] = ['unlearned', 'learning', 'learned'];

/**
 * A random song with one of these statuses, favouring songs not opened lately:
 * a song never opened or not opened for 2 months is 60 times likelier than one opened today.
 */
export function pickSomething(
  songs: Song[],
  data: DeviceData,
  statuses: Status[],
  now = Date.now(),
  random = Math.random,
  avoid?: string,
): Song | null {
  let pool = songs.filter((s) => statuses.includes(statusOf(data.songs[s.id])));
  if (pool.length > 1 && avoid) pool = pool.filter((s) => s.id !== avoid);
  if (!pool.length) return null;
  const weights = pool.map((s) => {
    const opened = data.songs[s.id]?.lastOpened;
    return opened ? Math.min(60, 1 + (now - opened) / DAY) : 60;
  });
  let r = random() * weights.reduce((a, b) => a + b, 0);
  for (let i = 0; i < pool.length; i++) {
    r -= weights[i];
    if (r < 0) return pool[i];
  }
  return pool[pool.length - 1];
}

/** The same song all day, a different one each day (archived songs left out). */
export function songOfTheDay(songs: Song[], data: DeviceData, date = new Date()): Song | null {
  const pool = songs.filter((s) => statusOf(data.songs[s.id]) !== 'archived').sort((a, b) => a.id.localeCompare(b.id));
  if (!pool.length) return null;
  const day = `${date.getFullYear()}-${date.getMonth() + 1}-${date.getDate()}`;
  let h = 2166136261;
  for (const ch of day) h = Math.imul(h ^ ch.charCodeAt(0), 16777619);
  return pool[(h >>> 0) % pool.length];
}

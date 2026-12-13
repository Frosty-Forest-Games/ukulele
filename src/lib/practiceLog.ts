// Practice time: saved per day, song and device, so every device's time counts.
import { useCallback, useEffect, useRef, useState } from 'react';
import { DAY, deviceId, getDeviceData, updateData } from './store';

/** "2026-12-13" for a date, in local time. */
export function dateKey(d = new Date()): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

/** Adds practice time (seconds) for a song, or "_" for practice without a song. */
export function addPractice(songId: string, seconds: number, when = new Date()) {
  if (seconds < 1) return;
  const key = `${dateKey(when)}|${songId}|${deviceId()}`;
  const log = getDeviceData().log;
  updateData({ log: { ...log, [key]: Math.round((log[key] ?? 0) + seconds) } });
}

const parts = (key: string) => {
  const [date, song] = key.split('|');
  return { date, song };
};

/** Seconds practised per day. */
export function dailyTotals(log: Record<string, number>): Map<string, number> {
  const out = new Map<string, number>();
  for (const [key, s] of Object.entries(log)) {
    const { date } = parts(key);
    out.set(date, (out.get(date) ?? 0) + s);
  }
  return out;
}

/** Seconds practised per song (since a date, if given). */
export function songTotals(log: Record<string, number>, since?: string): Map<string, number> {
  const out = new Map<string, number>();
  for (const [key, s] of Object.entries(log)) {
    const { date, song } = parts(key);
    if (since && date < since) continue;
    out.set(song, (out.get(song) ?? 0) + s);
  }
  return out;
}

/** A day counts for the streak with at least this much practice. */
export const STREAK_MIN_SECONDS = 60;

/** Days in a row with practice, up to today (today may still be to come). */
export function streak(totals: Map<string, number>, today = new Date()): number {
  const day = new Date(today.getFullYear(), today.getMonth(), today.getDate(), 12);
  const practised = (d: Date) => (totals.get(dateKey(d)) ?? 0) >= STREAK_MIN_SECONDS;
  if (!practised(day)) day.setDate(day.getDate() - 1);
  let n = 0;
  while (practised(day)) {
    n++;
    day.setDate(day.getDate() - 1);
  }
  return n;
}

/** "1 h 5 min", "12 min", "40 s". */
export function formatDuration(seconds: number): string {
  if (seconds < 60) return `${Math.round(seconds)} s`;
  const min = Math.round(seconds / 60);
  if (min < 60) return `${min} min`;
  return `${Math.floor(min / 60)} h${min % 60 ? ` ${min % 60} min` : ''}`;
}

/** The Monday-first weeks of the last `weeks` weeks, each a list of 7 date keys (future days included). */
export function calendarWeeks(weeks: number, today = new Date()): string[][] {
  const start = new Date(today.getFullYear(), today.getMonth(), today.getDate(), 12);
  const dow = (start.getDay() + 6) % 7; // Monday = 0
  start.setDate(start.getDate() - dow - (weeks - 1) * 7);
  return Array.from({ length: weeks }, (_, w) =>
    Array.from({ length: 7 }, (_, d) => dateKey(new Date(start.getTime() + (w * 7 + d) * DAY))),
  );
}

/** A practice timer: start, stop, and time saved every minute (and on leaving). */
export function usePracticeTimer(songId: string) {
  const [startedAt, setStartedAt] = useState<number | null>(null);
  const [now, setNow] = useState(Date.now());
  const savedUntil = useRef(0);

  const flush = useCallback(() => {
    if (startedAt === null) return;
    const t = Date.now();
    addPractice(songId, (t - savedUntil.current) / 1000);
    savedUntil.current = t;
  }, [songId, startedAt]);

  useEffect(() => {
    if (startedAt === null) return;
    const tick = setInterval(() => setNow(Date.now()), 1000);
    const save = setInterval(flush, 60_000);
    const onHide = () => document.visibilityState === 'hidden' && flush();
    document.addEventListener('visibilitychange', onHide);
    return () => {
      clearInterval(tick);
      clearInterval(save);
      document.removeEventListener('visibilitychange', onHide);
      flush(); // stopped, or left the song
    };
  }, [startedAt, flush]);

  const start = useCallback(() => {
    const t = Date.now();
    savedUntil.current = t;
    setNow(t);
    setStartedAt(t);
  }, []);
  const stop = useCallback(() => setStartedAt(null), []);

  return {
    running: startedAt !== null,
    elapsed: startedAt === null ? 0 : Math.max(0, Math.floor((now - startedAt) / 1000)),
    start,
    stop,
  };
}

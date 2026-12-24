import { describe, expect, it } from 'vitest';
import { dueReviews, gapDays, pickSomething, reviewDueAt, rusty, songOfTheDay, stillGotIt } from './practice';
import { parseSong } from './song';
import { DAY, DEFAULT_SETTINGS, getDeviceData, updateSong, type DeviceData, type SongState } from './store';

const song = (id: string) => parseSong(`{title: ${id}}\n{artist: A}\n\n[C]la`, id);
const songs = ['a', 'b', 'c', 'd'].map(song);
const data = (states: Record<string, SongState>): DeviceData => ({
  version: 1,
  songs: states,
  settings: { ...DEFAULT_SETTINGS },
  userSongs: {},
  setlists: {},
  log: {},
  trainer: {}, ownChords: {},
});
const NOW = 1_800_000_000_000;

describe('refresh reviews', () => {
  it('only Learned songs are reviewed; old ones a week after last opened', () => {
    expect(reviewDueAt({ status: 'learning' }, NOW)).toBeNull();
    expect(reviewDueAt({ status: 'learned', reviewDue: NOW + 5 }, NOW)).toBe(NOW + 5);
    expect(reviewDueAt({ status: 'learned', lastOpened: NOW - DAY }, NOW)).toBe(NOW + 6 * DAY);
  });

  it('lists due songs, longest waiting first', () => {
    const d = data({
      a: { status: 'learned', reviewDue: NOW - 2 * DAY },
      b: { status: 'learned', reviewDue: NOW + DAY },
      c: { status: 'learned', reviewDue: NOW - 5 * DAY },
      d: { status: 'learning', reviewDue: NOW - 9 * DAY },
    });
    expect(dueReviews(songs, d, NOW).map((s) => s.id)).toEqual(['c', 'a']);
  });

  it('marking Learned starts reviews; "still got it" grows the gap; "rusty" goes back to Learning', () => {
    updateSong('x', { status: 'learned' });
    const first = getDeviceData().songs.x;
    expect(first.reviewStep).toBe(0);
    expect(first.reviewDue! - Date.now()).toBeGreaterThan(6.9 * DAY);

    expect(stillGotIt('x', getDeviceData(), NOW)).toBe(21);
    expect(getDeviceData().songs.x).toMatchObject({ reviewStep: 1, reviewDue: NOW + 21 * DAY });
    expect(stillGotIt('x', getDeviceData(), NOW)).toBe(60);

    rusty('x');
    expect(getDeviceData().songs.x.status).toBe('learning');
    expect(getDeviceData().songs.x.reviewDue).toBeUndefined();
    expect(gapDays(99)).toBe(365);
  });
});

describe('play something', () => {
  it('picks only from the chosen statuses', () => {
    const d = data({ a: { status: 'archived' }, b: { status: 'learned' } });
    for (let i = 0; i < 20; i++) {
      const pick = pickSomething(songs, d, ['learned'], NOW, Math.random);
      expect(pick?.id).toBe('b');
    }
    expect(pickSomething(songs, d, [], NOW)).toBeNull();
  });

  it('favours songs not opened lately', () => {
    const d = data({ a: { lastOpened: NOW }, b: { lastOpened: NOW }, c: { lastOpened: NOW } });
    const counts: Record<string, number> = {};
    let seed = 1;
    const random = () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;
    for (let i = 0; i < 2000; i++) {
      const id = pickSomething(songs, d, ['unlearned'], NOW, random)!.id;
      counts[id] = (counts[id] ?? 0) + 1;
    }
    expect(counts.d).toBeGreaterThan(1600); // never opened: 60× likelier
  });

  it('does not pick the same song twice in a row', () => {
    const d = data({});
    for (let i = 0; i < 20; i++) expect(pickSomething(songs.slice(0, 2), d, ['unlearned'], NOW, Math.random, 'a')?.id).toBe('b');
  });
});

describe('song of the day', () => {
  it('stays the same all day and skips archived songs', () => {
    const d = data({ a: { status: 'archived' } });
    const morning = songOfTheDay(songs, d, new Date(2026, 11, 13, 8));
    expect(songOfTheDay(songs, d, new Date(2026, 11, 13, 22))?.id).toBe(morning?.id);
    const days = new Set(Array.from({ length: 30 }, (_, i) => songOfTheDay(songs, d, new Date(2026, 0, i + 1))?.id));
    expect(days.has('a')).toBe(false);
    expect(days.size).toBeGreaterThan(1);
  });
});

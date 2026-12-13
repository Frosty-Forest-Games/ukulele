import { describe, expect, it } from 'vitest';
import { addPractice, calendarWeeks, dailyTotals, dateKey, formatDuration, songTotals, streak } from './practiceLog';
import { getDeviceData } from './store';

describe('practice log', () => {
  it('adds up time per day and per song', () => {
    const log = { '2026-12-12|a|p': 300, '2026-12-12|b|c': 60, '2026-12-13|a|c': 120 };
    expect(dailyTotals(log).get('2026-12-12')).toBe(360);
    expect(songTotals(log).get('a')).toBe(420);
    expect(songTotals(log, '2026-12-13').get('a')).toBe(120);
  });

  it('streak: days in a row, today may still come', () => {
    const t = (days: string[]) => new Map(days.map((d) => [d, 600]));
    const today = new Date(2026, 11, 13, 9);
    expect(streak(t(['2026-12-11', '2026-12-12', '2026-12-13']), today)).toBe(3);
    expect(streak(t(['2026-12-11', '2026-12-12']), today)).toBe(2); // not yet today
    expect(streak(t(['2026-12-10', '2026-12-12']), today)).toBe(1);
    expect(streak(t([]), today)).toBe(0);
    expect(streak(new Map([['2026-12-13', 30]]), today)).toBe(0); // under a minute
  });

  it('saves practice for this device', () => {
    addPractice('departed', 90, new Date(2026, 11, 13, 10));
    addPractice('departed', 30, new Date(2026, 11, 13, 11));
    const entries = Object.entries(getDeviceData().log).filter(([k]) => k.startsWith('2026-12-13|departed|'));
    expect(entries).toHaveLength(1);
    expect(entries[0][1]).toBe(120);
  });

  it('formats durations', () => {
    expect(formatDuration(40)).toBe('40 s');
    expect(formatDuration(720)).toBe('12 min');
    expect(formatDuration(3900)).toBe('1 h 5 min');
    expect(formatDuration(7200)).toBe('2 h');
  });

  it('calendar: weeks from Monday, ending with this week', () => {
    const weeks = calendarWeeks(3, new Date(2026, 11, 13)); // a Sunday
    expect(weeks).toHaveLength(3);
    expect(weeks[2][0]).toBe('2026-12-07'); // Monday
    expect(weeks[2][6]).toBe('2026-12-13');
    expect(weeks[0][0]).toBe('2026-11-23');
    expect(dateKey(new Date(2026, 0, 5))).toBe('2026-01-05');
  });
});

import { describe, expect, it } from 'vitest';
import { applyEntries, flatten, merge, sameEntries, stamp, stampUnknown, type Entries } from './sync';
import { DEFAULT_SETTINGS, type DeviceData } from './store';

const empty = (): DeviceData => ({
  version: 1,
  songs: {},
  settings: { ...DEFAULT_SETTINGS },
  userSongs: {},
  setlists: {},
  log: {},
  trainer: {}, ownChords: {},
});

const device = (): DeviceData => ({
  version: 1,
  songs: { departed: { status: 'learning', notes: 'slow', lastOpened: 5, firstSeen: 1 } },
  settings: { ...DEFAULT_SETTINGS, theme: 'dark', myChords: ['9:m'], preferred: { standard: { '0:': '0,0,0,3' } } },
  userSongs: { mine: '{title: Mine}\n' },
  setlists: {},
  log: {},
  trainer: {}, ownChords: {},
});

/** One device making a change: stamp what changed. */
const change = (entries: Entries, before: DeviceData, after: DeviceData, t: number) =>
  stamp(entries, flatten(before), flatten(after), t);

describe('sync items', () => {
  it('turns synced things into items, leaving per-device things out', () => {
    expect(flatten(device())).toEqual({
      'song/departed/status': 'learning',
      'song/departed/notes': 'slow',
      'user/mine': '{title: Mine}\n',
      'pref/standard/0:': '0,0,0,3',
      'mine/9:m': true,
      'set/tuning': 'standard',
      'set/leftHanded': false,
      'set/langDefaults': {},
      'set/metronomeSound': 'click',
    });
  });

  it('applying items gives back the same data, keeping per-device things', () => {
    const d = device();
    const entries = stampUnknown({}, d, 1);
    const fresh = { ...empty(), songs: { departed: { lastOpened: 9 } } };
    const applied = applyEntries(fresh, entries);
    expect(flatten(applied)).toEqual(flatten(d));
    expect(applied.songs.departed.lastOpened).toBe(9); // this device's own
    expect(applied.settings.theme).toBe('system'); // theme stays per device
  });
});

describe('merging two devices', () => {
  it('keeps changes to different things from both devices', () => {
    const base = device();
    const start = stampUnknown({}, base, 1);
    // Phone: song learned. Computer: new note.
    const phone = change(start, base, { ...base, songs: { departed: { ...base.songs.departed, status: 'learned' } } }, 10);
    const computer = change(start, base, { ...base, songs: { departed: { ...base.songs.departed, notes: 'fast' } } }, 11);
    const merged = applyEntries(empty(), merge(phone, computer));
    expect(merged.songs.departed).toMatchObject({ status: 'learned', notes: 'fast' });
  });

  it('the newer change to the same thing wins, on both sides', () => {
    const base = device();
    const start = stampUnknown({}, base, 1);
    const a = change(start, base, { ...base, songs: { departed: { notes: 'A' } } }, 10);
    const b = change(start, base, { ...base, songs: { departed: { notes: 'B' } } }, 20);
    expect(merge(a, b)['song/departed/notes'].v).toBe('B');
    expect(merge(b, a)['song/departed/notes'].v).toBe('B');
    expect(sameEntries(merge(a, b), merge(b, a))).toBe(true);
  });

  it('a deleted song stays deleted everywhere', () => {
    const base = device();
    const start = stampUnknown({}, base, 1);
    const after = { ...base, userSongs: {}, songs: {} };
    const deleted = change(start, base, after, 10);
    expect(deleted['user/mine']).toEqual({ v: null, t: 10 });
    const other = applyEntries(base, merge(start, deleted));
    expect(other.userSongs).toEqual({});
    expect(other.songs.departed?.status).toBeUndefined();
  });

  it('a newly connected device adds its songs without removing others', () => {
    const cloud = stampUnknown({}, device(), 1);
    const newDevice: DeviceData = { ...empty(), userSongs: { other: '{title: Other}\n' } };
    const local = stampUnknown(cloud, newDevice, 5);
    const merged = applyEntries(newDevice, merge(cloud, local));
    expect(Object.keys(merged.userSongs).sort()).toEqual(['mine', 'other']);
    expect(merged.songs.departed.status).toBe('learning');
  });

  it('un-ticking a chord and removing a preferred version sync too', () => {
    const base = device();
    const start = stampUnknown({}, base, 1);
    const after = { ...base, settings: { ...base.settings, myChords: [], preferred: { standard: {} } } };
    const merged = applyEntries(base, merge(start, change(start, base, after, 3)));
    expect(merged.settings.myChords).toEqual([]);
    expect(merged.settings.preferred.standard?.['0:']).toBeUndefined();
  });
});

describe('setlists, practice log and trainer', () => {
  it('practice time from two devices adds up instead of overwriting', () => {
    const base = empty();
    const start = stampUnknown({}, base, 1);
    const phone = change(start, base, { ...base, log: { '2026-12-13|departed|phone': 300 } }, 10);
    const computer = change(start, base, { ...base, log: { '2026-12-13|departed|pc': 600 } }, 11);
    const merged = applyEntries(empty(), merge(phone, computer));
    expect(Object.values(merged.log).reduce((a, b) => a + b, 0)).toBe(900);
  });

  it('setlists and trainer results sync', () => {
    const d = { ...empty(), setlists: { gig: { name: 'Gig', songs: ['a', 'b'], created: 1 } }, trainer: { 'C+G7|5': 31 } };
    const applied = applyEntries(empty(), stampUnknown({}, d, 1));
    expect(applied.setlists.gig.songs).toEqual(['a', 'b']);
    expect(applied.trainer['C+G7|5']).toBe(31);
  });
});

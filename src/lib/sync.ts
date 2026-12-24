// The rules for syncing between devices. Everything worth syncing is turned
// into small items ("song/departed/notes" → "slow ending"), each with the time
// it last changed. Two devices' items are merged item by item: the newer one
// wins, so a status changed on the phone and a note written on the computer
// both survive. Removed things are kept as "removed" (null) so the removal
// reaches other devices too.
import type { DeviceData, SongState } from './store';
import type { TuningId } from './voicings';

export interface Entry {
  v: unknown; // the value; null = removed
  t: number; // when it changed (ms since 1970)
}
export type Entries = Record<string, Entry>;

/** What a sync file holds. */
export interface SyncFile {
  app: 'the-uke';
  syncVersion: 1;
  entries: Entries;
}

// Per-song things that sync. Not synced (per device): when a song was last
// opened or first seen.
export const SYNCED_SONG_FIELDS = [
  'status',
  'favorite',
  'transpose',
  'scrollSpeed',
  'view',
  'chordVersions',
  'edited',
  'notes',
  'pron',
  'trans',
  'reviewDue',
  'reviewStep',
  'easy',
  'capo',
  'myKey',
] as const satisfies readonly (keyof SongState)[];

// Settings that sync. Theme and text size stay per device (a phone and a
// computer often want different ones).
const SYNCED_SETTINGS = ['tuning', 'leftHanded', 'langDefaults', 'metronomeSound'] as const;

/** Everything that syncs, as items. */
export function flatten(data: DeviceData): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const [id, state] of Object.entries(data.songs)) {
    for (const f of SYNCED_SONG_FIELDS) {
      const v = state[f];
      if (v !== undefined) out[`song/${id}/${f}`] = v;
    }
  }
  for (const [id, text] of Object.entries(data.userSongs)) out[`user/${id}`] = text;
  for (const [tuning, map] of Object.entries(data.settings.preferred)) {
    for (const [key, frets] of Object.entries(map ?? {})) out[`pref/${tuning}/${key}`] = frets;
  }
  for (const key of data.settings.myChords) out[`mine/${key}`] = true;
  for (const s of SYNCED_SETTINGS) {
    const v = data.settings[s];
    if (v !== undefined) out[`set/${s}`] = v;
  }
  for (const [id, list] of Object.entries(data.setlists)) out[`setlist/${id}`] = list;
  for (const [key, seconds] of Object.entries(data.log)) out[`log/${key}`] = seconds;
  for (const [key, count] of Object.entries(data.trainer)) out[`trainer/${key}`] = count;
  for (const [id, chord] of Object.entries(data.ownChords)) out[`own/${id}`] = chord;
  return out;
}

const same = (a: unknown, b: unknown) => JSON.stringify(a ?? null) === JSON.stringify(b ?? null);

/** Stamps every item that differs between two snapshots with the time `now`. */
export function stamp(entries: Entries, before: Record<string, unknown>, after: Record<string, unknown>, now: number): Entries {
  let out = entries;
  for (const key of new Set([...Object.keys(before), ...Object.keys(after)])) {
    if (same(before[key], after[key])) continue;
    if (out === entries) out = { ...entries };
    out[key] = { v: after[key] ?? null, t: now };
  }
  return out;
}

/**
 * Items in `data` that the entries don't know about yet (or know differently),
 * stamped with `now`. Used when a device first connects.
 */
export function stampUnknown(entries: Entries, data: DeviceData, now: number): Entries {
  const known: Record<string, unknown> = {};
  for (const [k, e] of Object.entries(entries)) if (e.v !== null) known[k] = e.v;
  const current = flatten(data);
  // Only add or change: something missing on this device is not a removal.
  const additions: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(current)) if (!same(known[k], v)) additions[k] = v;
  let out = entries;
  for (const [k, v] of Object.entries(additions)) {
    if (out === entries) out = { ...entries };
    out[k] = { v, t: now };
  }
  return out;
}

/** Item by item, the newer one wins. Ties are settled the same way on every device. */
export function merge(a: Entries, b: Entries): Entries {
  const out: Entries = { ...a };
  for (const [k, eb] of Object.entries(b)) {
    const ea = out[k];
    if (!ea || eb.t > ea.t || (eb.t === ea.t && JSON.stringify(eb.v) > JSON.stringify(ea.v))) out[k] = eb;
  }
  return out;
}

export const sameEntries = (a: Entries, b: Entries) => {
  const ka = Object.keys(a);
  if (ka.length !== Object.keys(b).length) return false;
  return ka.every((k) => b[k] && b[k].t === a[k].t && same(a[k].v, b[k].v));
};

/** The device data with every synced thing set from the entries; per-device things are kept. */
export function applyEntries(data: DeviceData, entries: Entries): DeviceData {
  const songs: Record<string, SongState> = {};
  // Keep per-device fields (last opened, first seen).
  for (const [id, state] of Object.entries(data.songs)) {
    const kept: SongState = { ...state };
    for (const f of SYNCED_SONG_FIELDS) delete kept[f];
    if (Object.keys(kept).length) songs[id] = kept;
  }
  const userSongs: Record<string, string> = {};
  const preferred: DeviceData['settings']['preferred'] = {};
  const myChords: string[] = [];
  const settings: DeviceData['settings'] = { ...data.settings };
  const setlists: DeviceData['setlists'] = {};
  const log: DeviceData['log'] = {};
  const trainer: DeviceData['trainer'] = {};
  const ownChords: DeviceData['ownChords'] = {};

  for (const key of Object.keys(entries).sort()) {
    const { v } = entries[key];
    if (v === null || v === undefined) continue;
    const [kind, ...rest] = key.split('/');
    if (kind === 'song') {
      const field = rest.pop() as (typeof SYNCED_SONG_FIELDS)[number];
      const id = rest.join('/');
      if (!(SYNCED_SONG_FIELDS as readonly string[]).includes(field)) continue;
      songs[id] = { ...songs[id], [field]: v };
    } else if (kind === 'user' && typeof v === 'string') {
      userSongs[rest.join('/')] = v;
    } else if (kind === 'pref' && typeof v === 'string') {
      const [tuning, ...k] = rest;
      const t = tuning as TuningId;
      preferred[t] = { ...preferred[t], [k.join('/')]: v };
    } else if (kind === 'mine' && v === true) {
      myChords.push(rest.join('/'));
    } else if (kind === 'set' && (SYNCED_SETTINGS as readonly string[]).includes(rest[0])) {
      (settings as unknown as Record<string, unknown>)[rest[0]] = v;
    } else if (kind === 'setlist' && typeof v === 'object') {
      setlists[rest.join('/')] = v as DeviceData['setlists'][string];
    } else if (kind === 'log' && typeof v === 'number') {
      log[rest.join('/')] = v;
    } else if (kind === 'trainer' && typeof v === 'number') {
      trainer[rest.join('/')] = v;
    } else if (kind === 'own' && typeof v === 'object') {
      ownChords[rest.join('/')] = v as DeviceData['ownChords'][string];
    }
  }
  return { ...data, songs, userSongs, settings: { ...settings, preferred, myChords }, setlists, log, trainer, ownChords };
}

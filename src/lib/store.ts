// The owner's personal data, saved on this device (browser storage):
// song statuses, favourites, transpose, scroll speed, view mode and settings.
import { useSyncExternalStore } from 'react';
import type { TuningId } from './voicings';

export type Status = 'unlearned' | 'learning' | 'learned' | 'archived';
export type ViewMode = 'chords' | 'tabs' | 'lyrics' | 'chords-only';
export type Theme = 'system' | 'light' | 'dark';
export type MetronomeSound = 'click' | 'wood';
/** Pronunciation lines shown under the words. */
export type PronMode = 'off' | 'en' | 'ru' | 'en+ru';
/** Translation line shown under the words. */
export type TransMode = 'off' | 'en' | 'ru';

export const STATUSES: { value: Status; label: string }[] = [
  { value: 'unlearned', label: 'To learn' },
  { value: 'learning', label: 'Learning' },
  { value: 'learned', label: 'Learned' },
  { value: 'archived', label: 'Archived' },
];

export interface SongState {
  status?: Status;
  favorite?: boolean;
  lastOpened?: number;
  firstSeen?: number;
  transpose?: number;
  scrollSpeed?: number;
  view?: ViewMode;
  /** Chord versions chosen for this song only: "tuning|chordKey" → frets ("0,0,0,3"). */
  chordVersions?: Record<string, string>;
  /** The song as edited in the app (song-file text). The original is always kept. */
  edited?: string;
  /** The owner's own notes for this song. */
  notes?: string;
  /** Pronunciation and translation switches, when changed for this song. */
  pron?: PronMode;
  trans?: TransMode;
  /** Refresh reviews of Learned songs: when the next one is due, and how many went well in a row. */
  reviewDue?: number;
  reviewStep?: number;
  /** Show simpler chords (Cmaj7 → C). */
  easy?: boolean;
  /** Capo fret chosen in the app (the chords shown are then shapes). */
  capo?: number;
  /** "My key": the transpose (half-steps) the owner chose as this song's main version. */
  myKey?: number;
}

export interface Settings {
  theme: Theme;
  textSize: number;
  tuning: TuningId;
  leftHanded: boolean;
  /** Whether the chord diagrams above a song are shown. */
  chordSectionOpen: boolean;
  /** Preferred chord versions per tuning: chordKey → frets ("0,0,0,3"). */
  preferred: Partial<Record<TuningId, Record<string, string>>>;
  /** Chords the owner can play (chordKey without a bass note). */
  myChords: string[];
  /** Pronunciation and translation defaults per song language ("es" → …). */
  langDefaults: Record<string, { pron?: PronMode; trans?: TransMode }>;
  /** The metronome's sound. */
  metronomeSound: MetronomeSound;
  /** Text size in performance mode (rem). */
  perfTextSize: number;
  /** Statuses "Play something" picks from. */
  playStatuses: Status[];
}

/** A setlist: songs in order, to play through. */
export interface Setlist {
  name: string;
  songs: string[];
  created: number;
}

/** A chord shape the owner saved, with their own name for it. */
export interface OwnChord {
  name: string;
  /** Earlier names: songs written with one of them still find the chord. */
  aka?: string[];
  tuning: TuningId;
  /** Fret per string, left to right; 0 = open, -1 = muted. */
  frets: number[];
  created: number;
}

export interface DeviceData {
  version: 1;
  songs: Record<string, SongState>;
  settings: Settings;
  /** Songs added in the app (song-file text, as imported), by song id. */
  userSongs: Record<string, string>;
  setlists: Record<string, Setlist>;
  /** Practice time: "YYYY-MM-DD|songId|deviceId" → seconds ("_" for practice without a song). */
  log: Record<string, number>;
  /** Chord change trainer results: "C+G7|timestamp" → clean changes in a minute. */
  trainer: Record<string, number>;
  /** The owner's own chords, by id. */
  ownChords: Record<string, OwnChord>;
}

const KEY = 'ukulele-data';
export const DEFAULT_SETTINGS: Settings = {
  theme: 'system',
  textSize: 1.05,
  tuning: 'standard',
  leftHanded: false,
  chordSectionOpen: true,
  preferred: {},
  myChords: [],
  langDefaults: {},
  playStatuses: ['unlearned', 'learning', 'learned'],
  perfTextSize: 1.6,
  metronomeSound: 'click',
};
export const DEFAULT_SCROLL_SPEED = 5;

function load(): DeviceData {
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) {
      const data = JSON.parse(raw) as Partial<DeviceData>;
      return normalize(data);
    }
  } catch {
    // Unreadable data: start fresh rather than crash.
  }
  return normalize({});
}

/** Fills in anything missing, so older saved data (or a backup) still works. */
export function normalize(data: Partial<DeviceData>): DeviceData {
  return {
    version: 1,
    songs: data.songs ?? {},
    settings: { ...DEFAULT_SETTINGS, ...data.settings },
    userSongs: data.userSongs ?? {},
    setlists: data.setlists ?? {},
    log: data.log ?? {},
    trainer: data.trainer ?? {},
    ownChords: data.ownChords ?? {},
  };
}

let data: DeviceData = load();
const listeners = new Set<() => void>();

function save(next: DeviceData) {
  data = next;
  try {
    localStorage.setItem(KEY, JSON.stringify(data));
  } catch {
    // Storage full or blocked (e.g. private browsing): keep working in memory.
  }
  listeners.forEach((l) => l());
}

/** Called after every change to the data (used by syncing). */
export function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

// Another tab or window changed the data: pick it up.
if (typeof window !== 'undefined') {
  window.addEventListener('storage', (e) => {
    if (e.key === KEY) {
      data = load();
      listeners.forEach((l) => l());
    }
  });
}

export function useDeviceData(): DeviceData {
  return useSyncExternalStore(subscribe, () => data);
}

export function getDeviceData(): DeviceData {
  return data;
}

export const DAY = 24 * 60 * 60 * 1000;
/** Days until a Learned song comes back for a refresh review, after 0, 1, 2… good reviews. */
export const REVIEW_GAPS_DAYS = [7, 21, 60, 120, 240, 365];

export function updateSong(id: string, change: Partial<SongState>) {
  const before = data.songs[id] ?? {};
  let review: Partial<SongState> = {};
  // Newly Learned: first refresh review in a week. No longer Learned: no reviews.
  if (change.status === 'learned' && before.status !== 'learned') {
    review = { reviewStep: 0, reviewDue: Date.now() + REVIEW_GAPS_DAYS[0] * DAY };
  } else if (change.status && change.status !== 'learned' && before.status === 'learned') {
    review = { reviewStep: undefined, reviewDue: undefined };
  }
  save({ ...data, songs: { ...data.songs, [id]: { ...before, ...change, ...review } } });
}

/** Adds or replaces a song added in the app. */
export function saveUserSong(id: string, text: string) {
  save({ ...data, userSongs: { ...data.userSongs, [id]: text } });
}

/** Removes a song added in the app, with everything saved about it. */
export function deleteUserSong(id: string) {
  const userSongs = { ...data.userSongs };
  delete userSongs[id];
  const songs = { ...data.songs };
  delete songs[id];
  save({ ...data, userSongs, songs });
}

/** Replaces everything on this device (used when restoring a backup). */
export function replaceDeviceData(next: Partial<DeviceData>) {
  save(normalize(next));
}

/** A random name for this device, so practice time from different devices adds up. */
export function deviceId(): string {
  const KEY_ID = 'ukulele-device-id';
  try {
    let id = localStorage.getItem(KEY_ID);
    if (!id) {
      id = Math.random().toString(36).slice(2, 10);
      localStorage.setItem(KEY_ID, id);
    }
    return id;
  } catch {
    return 'here';
  }
}

/** Changes setlists, practice log, trainer results or own chords. */
export function updateData(change: Partial<Pick<DeviceData, 'setlists' | 'log' | 'trainer' | 'ownChords'>>) {
  save({ ...data, ...change });
}

export function updateSettings(change: Partial<Settings>) {
  save({ ...data, settings: { ...data.settings, ...change } });
}

export function statusOf(state: SongState | undefined): Status {
  return state?.status ?? 'unlearned';
}

/** Notes the first time this device sees each song (used for "recently added"). */
export function markSeen(ids: string[]) {
  const missing = ids.filter((id) => !data.songs[id]?.firstSeen);
  if (!missing.length) return;
  const now = Date.now();
  const songs = { ...data.songs };
  for (const id of missing) songs[id] = { ...songs[id], firstSeen: now };
  save({ ...data, songs });
}

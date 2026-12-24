// Backup files: everything saved on this device (song statuses, notes, edits,
// songs added in the app, settings) in one JSON file.
import { normalize, type DeviceData } from './store';

export const BACKUP_APP = 'the-uke';
export const BACKUP_VERSION = 1;

export interface Backup {
  app: typeof BACKUP_APP;
  backupVersion: number;
  exportedAt: string;
  data: DeviceData;
}

export interface BackupCounts {
  addedSongs: number;
  editedSongs: number;
  songsWithStatus: number;
  favorites: number;
  notes: number;
  myChords: number;
  setlists: number;
  ownChords: number;
}

export function makeBackup(data: DeviceData, now = new Date()): Backup {
  return { app: BACKUP_APP, backupVersion: BACKUP_VERSION, exportedAt: now.toISOString(), data };
}

/** the-uke-backup-2026-12-13.json */
export function backupFileName(now = new Date()): string {
  const d = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
  return `the-uke-backup-${d}.json`;
}

export function countBackup(data: DeviceData): BackupCounts {
  const states = Object.values(data.songs);
  return {
    addedSongs: Object.keys(data.userSongs).length,
    editedSongs: states.filter((s) => s.edited !== undefined).length,
    songsWithStatus: states.filter((s) => s.status && s.status !== 'unlearned').length,
    favorites: states.filter((s) => s.favorite).length,
    notes: states.filter((s) => s.notes).length,
    myChords: data.settings.myChords.length,
    setlists: Object.keys(data.setlists).length,
    ownChords: Object.keys(data.ownChords).length,
  };
}

const isObject = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);

/** Reads a backup file. Returns the data, or a plain-words reason it can't be used. */
export function readBackup(text: string): { ok: true; backup: Backup; counts: BackupCounts } | { ok: false; error: string } {
  let json: unknown;
  try {
    json = JSON.parse(text);
  } catch {
    return { ok: false, error: 'This file is not a backup from The Uke (it could not be read).' };
  }
  if (!isObject(json) || json.app !== BACKUP_APP || !isObject(json.data)) {
    return { ok: false, error: 'This file is not a backup from The Uke.' };
  }
  if (typeof json.backupVersion !== 'number' || json.backupVersion > BACKUP_VERSION) {
    return { ok: false, error: 'This backup was made by a newer version of the app. Reload the app and try again.' };
  }
  const raw = json.data;
  if (
    (raw.songs !== undefined && !isObject(raw.songs)) ||
    (raw.userSongs !== undefined && !isObject(raw.userSongs)) ||
    (raw.settings !== undefined && !isObject(raw.settings)) ||
    (raw.ownChords !== undefined && !isObject(raw.ownChords)) ||
    Object.values((raw.userSongs as Record<string, unknown>) ?? {}).some((t) => typeof t !== 'string')
  ) {
    return { ok: false, error: 'This backup file is damaged.' };
  }
  const data = normalize(raw as Partial<DeviceData>);
  return {
    ok: true,
    backup: { app: BACKUP_APP, backupVersion: json.backupVersion, exportedAt: String(json.exportedAt ?? ''), data },
    counts: countBackup(data),
  };
}

/** "2 added songs, 1 edited song, 3 favorites" (only what is there). */
export function describeCounts(c: BackupCounts): string {
  const part = (n: number, one: string, many: string) => (n ? `${n} ${n === 1 ? one : many}` : '');
  const parts = [
    part(c.addedSongs, 'added song', 'added songs'),
    part(c.editedSongs, 'edited song', 'edited songs'),
    part(c.songsWithStatus, 'song with a status', 'songs with a status'),
    part(c.favorites, 'favorite', 'favorites'),
    part(c.notes, 'song with notes', 'songs with notes'),
    part(c.myChords, 'chord in My chords', 'chords in My chords'),
    part(c.setlists, 'setlist', 'setlists'),
    part(c.ownChords, 'chord of your own', 'chords of your own'),
  ].filter(Boolean);
  return parts.length ? parts.join(', ') : 'settings only';
}

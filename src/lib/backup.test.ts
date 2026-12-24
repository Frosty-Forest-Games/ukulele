import { describe, expect, it } from 'vitest';
import { backupFileName, countBackup, describeCounts, makeBackup, readBackup } from './backup';
import { DEFAULT_SETTINGS, type DeviceData } from './store';

const data: DeviceData = {
  version: 1,
  songs: {
    departed: { status: 'learning', favorite: true, notes: 'slow', edited: '{title: D}' },
    other: { status: 'unlearned' },
  },
  settings: { ...DEFAULT_SETTINGS, myChords: ['9:m'] },
  userSongs: { mine: '{title: Mine}\n{artist: Me}\n' },
  setlists: {},
  log: {},
  trainer: {}, ownChords: {},
};

describe('backups', () => {
  it('round-trips', () => {
    const file = JSON.stringify(makeBackup(data, new Date('2026-12-13T10:00:00Z')));
    const r = readBackup(file);
    expect(r.ok).toBe(true);
    if (r.ok) {
      expect(r.backup.data).toEqual(data);
      expect(r.backup.exportedAt).toBe('2026-12-13T10:00:00.000Z');
    }
  });

  it('counts what is in it', () => {
    expect(countBackup(data)).toEqual({ addedSongs: 1, editedSongs: 1, songsWithStatus: 1, favorites: 1, notes: 1, myChords: 1, setlists: 0, ownChords: 0 });
    expect(describeCounts(countBackup(data))).toBe(
      '1 added song, 1 edited song, 1 song with a status, 1 favorite, 1 song with notes, 1 chord in My chords',
    );
    expect(describeCounts({ addedSongs: 0, editedSongs: 0, songsWithStatus: 0, favorites: 0, notes: 0, myChords: 0, setlists: 0, ownChords: 0 })).toBe('settings only');
  });

  it('refuses other files with a plain reason', () => {
    expect(readBackup('hello')).toMatchObject({ ok: false, error: expect.stringMatching(/not a backup/) });
    expect(readBackup('{"app":"other","data":{}}')).toMatchObject({ ok: false });
    expect(readBackup('{"app":"the-uke","backupVersion":99,"data":{}}')).toMatchObject({ ok: false, error: expect.stringMatching(/newer/) });
    expect(readBackup('{"app":"the-uke","backupVersion":1,"data":{"userSongs":{"a":5}}}')).toMatchObject({ ok: false, error: expect.stringMatching(/damaged/) });
  });

  it('fills in anything missing from older backups', () => {
    const r = readBackup('{"app":"the-uke","backupVersion":1,"data":{"songs":{}}}');
    expect(r.ok && r.backup.data.settings.tuning).toBe('standard');
  });

  it('names the file by date', () => {
    expect(backupFileName(new Date(2026, 11, 3))).toBe('the-uke-backup-2026-12-03.json');
  });
});

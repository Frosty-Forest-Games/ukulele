import { describe, expect, it } from 'vitest';
import { buildSongs, builtInText, currentText, isEdited, isUserSong, makeLibrary, originalText } from './library';
import { DEFAULT_SETTINGS, type DeviceData } from './store';

const data = (over: Partial<DeviceData> = {}): DeviceData => ({
  version: 1,
  songs: {},
  settings: { ...DEFAULT_SETTINGS },
  userSongs: {},
  setlists: {},
  log: {},
  trainer: {}, ownChords: {},
  ...over,
});

describe('library', () => {
  it('has the songs from the songs folder', () => {
    const ids = buildSongs(data()).map((s) => s.id);
    expect(ids).toContain('departed');
    expect(ids.length).toBe(Object.keys(builtInText).length);
  });

  it('adds songs imported in the app', () => {
    const d = data({ userSongs: { 'my-song': '{title: Aaa My Song}\n{artist: Me}\n[C]la' } });
    const songs = buildSongs(d);
    expect(songs[0].meta.title).toBe('Aaa My Song');
    expect(isUserSong('my-song', d)).toBe(true);
    expect(isUserSong('departed', d)).toBe(false);
    expect(makeLibrary(songs).artists.map((a) => a.name)).toContain('Me');
  });

  it('shows the edited version, keeps the original', () => {
    const edited = builtInText['departed'].replace('{key: Am}', '{key: Bm}');
    const d = data({ songs: { departed: { edited } } });
    expect(buildSongs(d).find((s) => s.id === 'departed')!.meta.key).toBe('Bm');
    expect(isEdited('departed', d)).toBe(true);
    expect(originalText('departed', d)).toBe(builtInText['departed']);
    expect(currentText('departed', d)).toBe(edited);
    // An "edit" identical to the original doesn't count as edited.
    expect(isEdited('departed', data({ songs: { departed: { edited: builtInText['departed'] } } }))).toBe(false);
  });

  it('reads an unchanged song only once', () => {
    const a = buildSongs(data()).find((s) => s.id === 'departed');
    const b = buildSongs(data({ songs: { departed: { lastOpened: 5 } } })).find((s) => s.id === 'departed');
    expect(a).toBe(b);
  });
});

import { describe, expect, it } from 'vitest';
import { allPlayable, chordView, setPreferred, setSongVersion, toggleMyChord } from './chordPrefs';
import { parseChordName } from './chordTheory';
import { getDeviceData, updateSettings } from './store';

const frets = (name: string, songId?: string) => {
  const v = chordView(name, getDeviceData(), songId)!;
  return { frets: v.list[v.index].frets.join(''), source: v.source };
};

describe('chord versions', () => {
  it('shows the easiest version until one is chosen', () => {
    expect(frets('C')).toEqual({ frets: '0003', source: 'easiest' });
  });

  it('a preferred version is used everywhere, a song version only in that song', () => {
    const c = parseChordName('C')!;
    const list = chordView('C', getDeviceData())!.list;
    setPreferred(c, list[1]);
    expect(frets('C')).toEqual({ frets: list[1].frets.join(''), source: 'preferred' });
    setSongVersion('song-a', c, list[2]);
    expect(frets('C', 'song-a')).toEqual({ frets: list[2].frets.join(''), source: 'song' });
    expect(frets('C', 'song-b').source).toBe('preferred');
    setSongVersion('song-a', c, null);
    setPreferred(c, null);
    expect(frets('C', 'song-a').source).toBe('easiest');
  });

  it('remembers preferred versions per tuning', () => {
    const c = parseChordName('G')!;
    setPreferred(c, chordView('G', getDeviceData())!.list[1]);
    updateSettings({ tuning: 'baritone' });
    expect(frets('G').source).toBe('easiest');
    updateSettings({ tuning: 'standard' });
    expect(frets('G').source).toBe('preferred');
  });
});

describe('my chords', () => {
  it('a song is playable when all its chords are ticked (bass notes ignored)', () => {
    expect(allPlayable(['Am', 'C'], getDeviceData())).toBe(false);
    toggleMyChord(parseChordName('Am')!);
    toggleMyChord(parseChordName('C')!);
    expect(allPlayable(['Am', 'C', 'Am/C', 'N.C.'], getDeviceData())).toBe(true);
    expect(allPlayable(['Am', 'G'], getDeviceData())).toBe(false);
    toggleMyChord(parseChordName('C')!);
    expect(allPlayable(['Am', 'C'], getDeviceData())).toBe(false);
  });
});

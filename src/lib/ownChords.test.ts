import { describe, expect, it } from 'vitest';
import { isMadeUpName, transposeChord } from './chords';
import { chordView, allPlayable } from './chordPrefs';
import { songChords } from './easier';
import { convertPaste } from './importPaste';
import { songToChordSheet } from './importText';
import { freeName, nameProblem, ownNames, ownNote, ownView } from './ownChords';
import { parseSong } from './song';
import { normalize, type DeviceData, type OwnChord } from './store';
import { applyEntries, flatten, merge, stamp } from './sync';
import type { TuningId } from './voicings';

const chord = (name: string, frets: number[], extra: Partial<OwnChord> = {}): OwnChord => ({ name, tuning: 'standard', frets, created: 1, ...extra });
const withOwn = (ownChords: Record<string, OwnChord>, tuning: TuningId = 'standard'): DeviceData => {
  const d = normalize({ ownChords });
  return { ...d, settings: { ...d.settings, tuning } };
};
const data = withOwn({
  s: chord('Spooky C', [0, 0, 0, 4]),
  d: chord('Cdim add4', [2, 3, 1, 3], { aka: ['Old name'] }),
  z: chord('Dreamy', [2, 2, 3, 3]),
});
const own = ownNames(data);

describe('names', () => {
  it('tells chord names from made-up ones', () => {
    for (const n of ['C', 'F#m7', 'Cdim add4', 'C7#11', 'Am/C#', 'C add F#', 'Cmaj7 no5', 'G7sus', 'E7 (hold)', 'Cm(maj7)', 'Bb°7', 'C add#4 v2'])
      expect(isMadeUpName(n), n).toBe(false);
    for (const n of ['Spooky C', 'Dreamy', 'Crazy', 'Baby', 'C spooky', 'Am sad', 'N.C.']) expect(isMadeUpName(n), n).toBe(true);
  });

  it('moves normal names, and shows the shift for made-up ones', () => {
    expect(transposeChord('Spooky C', 2, false, own)).toBe('Spooky C +2');
    expect(transposeChord('Spooky C', -3, false, own)).toBe('Spooky C −3');
    expect(transposeChord('Spooky C', 0, false, own)).toBe('Spooky C');
    expect(transposeChord('Cdim add4', 2, false, own)).toBe('Ddim add4');
    expect(transposeChord('Dreamy', 2, false, own)).toBe('Dreamy +2');
    expect(transposeChord('C add F#', 2)).toBe('D add G#');
    expect(transposeChord('N.C.', 2, false, own)).toBe('N.C.');
    // Songs written with an earlier name show the name it has now.
    expect(transposeChord('Old name', 2, false, own)).toBe('Ddim add4');
  });

  it('refuses names that would confuse songs', () => {
    expect(nameProblem('Spooky D', data)).toBeNull();
    expect(nameProblem('  ', data)).toContain('type a name');
    expect(nameProblem('Am7', data)).toContain('already a chord');
    expect(nameProblem('Spooky C', data)).toContain('already have');
    expect(nameProblem('Spooky C', data, 's')).toBeNull();
    expect(nameProblem('Old name', data)).toContain('old name');
    expect(nameProblem('My [C]', data)).toContain('signs');
    expect(nameProblem('N.C.', data)).toContain('means something');
    expect(nameProblem('Chorus', data)).toContain('means something');
    expect(nameProblem('A name that is much too long', data)).toContain('too long');
    expect(freeName('Cdim add4', data)).toBe('Cdim add4 v2');
  });
});

describe('shapes in another key', () => {
  it('shows the saved shape, then the same shape moved', () => {
    expect(ownView('Spooky C', data)).toMatchObject({ fit: 'saved', voicing: { frets: [0, 0, 0, 4] } });
    expect(ownView('Ddim add4', data)).toMatchObject({ steps: 2, fit: 'moved', voicing: { frets: [4, 5, 3, 5] } });
    expect(ownView('Bdim add4', data)).toMatchObject({ steps: -1, fit: 'moved', voicing: { frets: [1, 2, 0, 2] } });
    expect(ownView('Dreamy −2', data)).toMatchObject({ fit: 'moved', voicing: { frets: [0, 0, 1, 1] } });
  });

  it('says so when the shape cannot be played there, and finds the same notes elsewhere', () => {
    const v = ownView('Spooky C +2', data)!; // 2 2 2 6: too wide
    expect(v.fit).toBe('other');
    expect(ownNote(v)).toContain("can't be played in this key");
    const pcs = new Set(v.voicing!.frets.flatMap((f, i) => (f < 0 ? [] : [([67, 60, 64, 69][i] + f) % 12])));
    expect([...pcs].sort((a, b) => a - b)).toEqual([2, 3, 6, 9]); // C C# E G, two half-steps up
  });

  it('keeps the same notes in another tuning', () => {
    const v = ownView('Cdim add4', withOwn({ d: chord('Cdim add4', [2, 3, 1, 3]) }, 'baritone'))!;
    expect(v.voicing!.frets).toEqual([7, 8, 6, 8]);
  });

  it('leaves the chords the app knows alone', () => {
    expect(ownView('C', data)).toBeNull();
    expect(chordView('C', data)!.own).toBeUndefined();
  });
});

describe('own chords in songs', () => {
  const text = '{title: My song}\n{artist: Someone}\n\n{start_of_verse: Verse}\n[Am]Hello [Spooky C]my [Cdim add4]dear\n[Spooky C] [G]\n{end_of_verse}\n';
  const song = parseSong(text, 't');

  it('are shown and transposed with the rest', () => {
    expect(songChords(song, { transpose: 2 }, own).shown).toEqual(['Bm', 'Spooky C +2', 'Ddim add4', 'A']);
    expect(songChords(song, { easy: true }, own).shown).toEqual(['Am', 'Spooky C', 'Cdim add4', 'G']);
  });

  it('survive "Fill in this song" and pasting it back', () => {
    const sheet = songToChordSheet(song);
    const again = convertPaste(sheet, { title: '', artist: '', language: 'en', spotify: '', added: '' }, [...own.keys()]).song;
    expect(again.sections).toEqual(song.sections);
  });

  it('count as chords the owner can play', () => {
    const d = { ...data, settings: { ...data.settings, myChords: ['9:m'] } };
    expect(allPlayable(['Am', 'Spooky C'], d)).toBe(true);
    expect(allPlayable(['Am', 'Spooky C', 'G'], d)).toBe(false);
  });

  it('sync between devices, also when deleted', () => {
    const empty = withOwn({});
    const phone = stamp({}, flatten(empty), flatten(data), 100);
    const computer = applyEntries(empty, merge({}, phone));
    expect(computer.ownChords).toEqual(data.ownChords);
    const { s: _gone, ...rest } = data.ownChords;
    const later = stamp(phone, flatten(data), flatten({ ...data, ownChords: rest }), 200);
    expect(Object.keys(applyEntries(computer, merge(phone, later)).ownChords)).toEqual(['d', 'z']);
  });
});

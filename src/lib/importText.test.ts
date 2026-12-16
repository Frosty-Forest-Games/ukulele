import { describe, expect, it } from 'vitest';
import { convertChordSheet, fixLookalikes, isChordLine, keepSongDetails, mergeChords, sectionLabel } from './importText';
import { parseSong } from './song';

describe('isChordLine', () => {
  it.each([
    'Am',
    '           Am      Am/B        Am/C',
    '    Am/C#  Dm            Cdim     Adim',
    'Am  G#m Gm F  N.C.',
    'D7  D#7  F7  E7   Am',
    'A#                  C',
    'Fmaj7 Bbsus4 C7sus4 Dm7b5 Gadd9 E7(b9)',
  ])('chords: %s', (line) => expect(isChordLine(line)).toBe(true));

  it.each(['In alcohol', 'A man', 'But so am I', 'Am I wrong', 'Oh, when I die', ''])(
    'not chords: %s',
    (line) => expect(isChordLine(line)).toBe(false),
  );
});

describe('sectionLabel', () => {
  it('reads [Verse 1], [Chorus], Chorus: and Verse 2:', () => {
    expect(sectionLabel('[Verse 1]')).toBe('Verse 1');
    expect(sectionLabel('[Chorus]')).toBe('Chorus');
    expect(sectionLabel('Chorus:')).toBe('Chorus');
    expect(sectionLabel('Verse 2:')).toBe('Verse 2');
    expect(sectionLabel('[Interlude]')).toBe('Interlude');
  });
  it('ignores lyric lines', () => {
    expect(sectionLabel('He said:')).toBeNull();
    expect(sectionLabel('[laughs]')).toBeNull();
  });
});

describe('mergeChords', () => {
  it('pins each chord to the letter it sat over', () => {
    expect(mergeChords('      F7', 'In no flat top fancy shoes')).toBe('In no [F7]flat top fancy shoes');
    expect(mergeChords('Am  G#m Gm F', ' But so am I')).toBe('[Am] But[G#m] so [Gm]am [F]I');
  });
  it('keeps a chord placed past the end of the words', () => {
    expect(mergeChords('Am       G', 'Hi')).toBe('[Am]Hi       [G]');
  });
});

describe('fixLookalikes', () => {
  it('swaps a hidden Russian е inside an English word', () => {
    expect(fixLookalikes('Whеn I’m departed')).toEqual({ line: 'When I’m departed', fixed: 1 });
  });
  it('leaves real Russian words alone', () => {
    expect(fixLookalikes('Калинка моя')).toEqual({ line: 'Калинка моя', fixed: 0 });
  });
});

describe('convertChordSheet', () => {
  const sheet = [
    'My Song',
    'Some Band',
    '',
    '[Verse 1]',
    'Am',
    'Oh, when I die',
    '      F7',
    'In no flat top fancy shoes',
    ' ',
    '[Instrumental]',
    'Am   F7   E7',
    '',
    'Chorus:',
    '         Dm            Am',
    'Thеy say that heaven’s up above',
  ].join('\r\n');

  const result = convertChordSheet(sheet);
  const song = parseSong(result.text, 'my-song');

  it('reads title and artist from the first two lines', () => {
    expect(song.meta.title).toBe('My Song');
    expect(song.meta.artist).toBe('Some Band');
  });

  it('makes sections from the labels', () => {
    expect(song.sections.map((s) => [s.kind, s.label])).toEqual([
      ['verse', 'Verse 1'],
      ['instrumental', 'Instrumental'],
      ['chorus', 'Chorus'],
    ]);
  });

  it('turns a chords-only line into a chord line', () => {
    expect(song.sections[1].lines).toEqual([{ kind: 'chords', chords: ['Am', 'F7', 'E7'] }]);
  });

  it('keeps every word exactly', () => {
    const words = sheet
      .split('\r\n')
      .slice(2)
      .filter((l) => l.trim() && !isChordLine(l) && !sectionLabel(l))
      .join('\n')
      .replace('е', 'e');
    expect(song.plainText).toBe(words);
  });

  it('reports the swapped letter and a missing header', () => {
    expect(result.warnings.join(' ')).toMatch(/1 hidden look-alike/);
    const noHeader = convertChordSheet('[Chorus]\nAm\nla la');
    expect(noHeader.warnings.join(' ')).toMatch(/No title and artist/);
    expect(parseSong(noHeader.text, 'x').meta.title).toBe('Untitled');
  });

  it('notes a capo', () => {
    expect(parseSong(convertChordSheet('Title\nBand\nCapo 2\nC\nla').text, 'x').meta.capo).toBe(2);
  });
});

describe('keepSongDetails', () => {
  it('keeps key, tags and other details from the old song file', () => {
    const fresh = '{title: New Title}\n{artist: Band}\n{language: en}\n{added: 2027-01-01}\n\n{start_of_verse: Verse 1}\n[C]la\n{end_of_verse}\n';
    const old =
      '{title: Old Title}\n{artist: Old Band}\n{language: es}\n{added: 2026-12-13}\n{key: Am}\n{tags: folk, dark}\n\n[C]old words\n';
    const merged = keepSongDetails(fresh, old);
    const song = parseSong(merged, 'x');
    expect(song.meta).toMatchObject({
      title: 'New Title',
      artist: 'Band',
      language: 'es',
      added: '2026-12-13',
      key: 'Am',
      tags: ['folk', 'dark'],
    });
    expect(song.plainText).toBe('la'); // the words come from the new conversion
  });
});

import { parseSong as _parse } from './song';
import { convertPaste as _convert } from './importPaste';
import { songToChordSheet } from './importText';

describe('songToChordSheet', () => {
  it('round-trips a song through plain text without changing words or chords', async () => {
    const fs = await import('node:fs');
    for (const file of ['songs/departed.cho', 'songs/the-man-with-the-skeleton-arms.cho']) {
      const song = _parse(fs.readFileSync(file, 'utf8'), 'x');
      const sheet = songToChordSheet(song);
      const back = _parse(_convert(sheet, { title: '', artist: '', language: '', spotify: '', added: '' }).text, 'x');
      expect(back.meta.title).toBe(song.meta.title);
      expect(back.plainText.replace(/\s+/g, ' ').trim()).toBe(song.plainText.replace(/\s+/g, ' ').trim());
      expect(back.chords).toEqual(song.chords);
      expect(back.sections.map((s) => s.label)).toEqual(song.sections.map((s) => s.label));
    }
  });

  it('keeps pronunciation lines', () => {
    const song = _parse('{title: Hola song}\n{artist: Someone}\n[C]Hola amigo\n@en: OH-la ah-MEE-go', 'x');
    const back = _parse(_convert(songToChordSheet(song), { title: '', artist: '', language: '', spotify: '', added: '' }).text, 'x');
    const line = back.sections[0].lines[0];
    expect(line.kind === 'lyric' && line.extras.en).toBe('OH-la ah-MEE-go');
  });
});

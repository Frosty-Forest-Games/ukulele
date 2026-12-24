import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { alignLine, bareWord, nextPron, pronChoices, shownExtras, songExtras, songModes, transChoices } from './pronounce';
import { parseChunks, parseSong } from './song';
import { DEFAULT_SETTINGS, type DeviceData } from './store';

const fixture = (id: string) =>
  parseSong(readFileSync(join(__dirname, `../../tests/fixtures/songs/${id}.cho`), 'utf8'), id);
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

describe('switch choices', () => {
  it('Russian songs: English letters only; English songs: Russian letters only', () => {
    expect(pronChoices('ru')).toEqual(['off', 'en']);
    expect(pronChoices('en')).toEqual(['off', 'ru']);
    expect(pronChoices('es')).toEqual(['off', 'en', 'ru', 'en+ru']);
    expect(transChoices('ru')).toEqual(['off', 'en']);
  });

  it('offers only what the song has', () => {
    const kalinka = fixture('kalinka');
    expect([...songExtras(kalinka)].sort()).toEqual(['en', 'meanEn']);
    const m = songModes(kalinka, data());
    expect(m.pronChoices).toEqual(['off', 'en']);
    expect(m.transChoices).toEqual(['off', 'en']);
    expect(m).toMatchObject({ pron: 'en', trans: 'en' });
  });

  it('song switch, then language default, then built-in', () => {
    const cielito = fixture('cielito-lindo');
    expect(songModes(cielito, data())).toMatchObject({ pron: 'en', trans: 'en' });
    const withDefault = data({ settings: { ...DEFAULT_SETTINGS, langDefaults: { es: { pron: 'en+ru', trans: 'off' } } } });
    expect(songModes(cielito, withDefault)).toMatchObject({ pron: 'en+ru', trans: 'off' });
    const withSong = { ...withDefault, songs: { 'cielito-lindo': { pron: 'ru' as const } } };
    expect(songModes(cielito, withSong)).toMatchObject({ pron: 'ru', trans: 'off' });
  });

  it('"English + Russian" on a song with only English letters shows English', () => {
    const settings = { ...DEFAULT_SETTINGS, langDefaults: { ru: { pron: 'en+ru' as const } } };
    expect(songModes(fixture('kalinka'), data({ settings })).pron).toBe('en');
  });

  it('P cycles through the choices', () => {
    expect(nextPron('off', ['off', 'en', 'ru', 'en+ru'])).toBe('en');
    expect(nextPron('en+ru', ['off', 'en', 'ru', 'en+ru'])).toBe('off');
    expect(shownExtras('en+ru', 'ru')).toEqual(['en', 'ru', 'meanRu']);
  });
});

describe('word by word', () => {
  it('puts each respelled word under its word, chords stay on their letters', () => {
    const a = alignLine(parseChunks('Ay, ay, ay, [C]ay, canta y no [G7]llores'), {
      en: 'ai, ai, ai, ai, KAHN-tah ee noh YOH-res',
      ru: 'ай, ай, ай, ай, ка́нта и но йо́рес',
    })!;
    expect(a.columns).toHaveLength(8);
    expect(a.columns[3]).toEqual({ pieces: [{ chord: 'C', text: 'ay,' }], word: 'ay,', extras: { en: 'ai,', ru: 'ай,' } });
    expect(a.columns[4].extras).toEqual({ en: 'KAHN-tah', ru: 'ка́нта' });
    expect(a.columns[7].pieces).toEqual([{ chord: 'G7', text: 'llores' }]);
    expect(a.whole).toEqual({});
  });

  it('chords inside a word split it', () => {
    const a = alignLine(parseChunks('В саду ягода ма[Am]линка'), {})!;
    expect(a.columns[3].pieces).toEqual([{ text: 'ма' }, { chord: 'Am', text: 'линка' }]);
  });

  it('a chord in a gap goes to the next word; after the end, to the last word', () => {
    const a = alignLine(parseChunks('one [G] two[C]'), {})!;
    expect(a.columns[1].pieces).toEqual([{ chord: 'G', text: 'two' }, { chord: 'C', text: '' }]);
  });

  it('an extra line with a different word count is shown whole', () => {
    const a = alignLine(parseChunks('canta y no llores'), { meanEn: 'sing and do not cry' })!;
    expect(a.whole).toEqual({ meanEn: 'sing and do not cry' });
  });

  it('every sample line lines up word by word', () => {
    for (const id of ['cielito-lindo', 'kalinka']) {
      for (const s of fixture(id).sections)
        for (const l of s.lines)
          if (l.kind === 'lyric' && Object.keys(l.extras).length) expect(alignLine(l.chunks, l.extras)!.whole).toEqual({});
    }
  });

  it('bare words for the popup', () => {
    expect(bareWord('llores!')).toBe('llores');
    expect(bareWord('«Калинка,»')).toBe('Калинка');
    expect(bareWord('—')).toBe('—');
  });
});

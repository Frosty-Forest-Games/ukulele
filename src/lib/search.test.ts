import { describe, expect, it } from 'vitest';
import { parseSong } from './song';
import { countIn, filterOptions, filterSongs, normalize } from './search';
import { DEFAULT_SETTINGS, type DeviceData } from './store';

const make = (id: string, head: string, body = '[C]la la') => parseSong(`${head}\n${body}`, id);
const songs = [
  make('a', '{title: Canción}\n{artist: Zed}\n{language: es}\n{difficulty: 2}\n{key: C}\n{tags: waltz}\n{added: 2026-01-01}', '[C]Ay ay ay'),
  make('b', '{title: Banana}\n{artist: Amy}\n{difficulty: 1}\n{added: 2026-06-01}', '[G]yellow fruit\n{sot}\nA|--0--|\n{eot}'),
  make('c', '{title: Apple}\n{artist: Amy}\n{language: ru}', '[Am]Калинка моя́'),
];
const data = (songState: DeviceData['songs'] = {}): DeviceData => ({
  version: 1,
  songs: songState,
  settings: { ...DEFAULT_SETTINGS },
  userSongs: {},
  setlists: {},
  log: {},
  trainer: {}, ownChords: {},
});
const ids = (list: { id: string }[]) => list.map((s) => s.id);

describe('normalize', () => {
  it('ignores case and accents', () => {
    expect(normalize('Canción ÉTÉ моя́ ёлка')).toBe('cancion ete моя елка');
  });
});

describe('filterSongs', () => {
  it('sorts by title by default', () => {
    expect(ids(filterSongs(songs, {}, data()))).toEqual(['c', 'b', 'a']);
  });
  it('searches title, artist and lyrics, ignoring accents', () => {
    expect(ids(filterSongs(songs, { q: 'cancion' }, data()))).toEqual(['a']);
    expect(ids(filterSongs(songs, { q: 'amy' }, data()))).toEqual(['c', 'b']);
    expect(ids(filterSongs(songs, { q: 'yellow FRUIT' }, data()))).toEqual(['b']);
    expect(ids(filterSongs(songs, { q: 'моя' }, data()))).toEqual(['c']);
    expect(ids(filterSongs(songs, { q: 'nothing' }, data()))).toEqual([]);
  });
  it('combines filters', () => {
    expect(ids(filterSongs(songs, { artist: 'Amy', hasTabs: true }, data()))).toEqual(['b']);
    expect(ids(filterSongs(songs, { language: 'es', key: 'C', tag: 'waltz', difficulty: 2 }, data()))).toEqual(['a']);
  });
  it('hides archived songs except in the Archive', () => {
    const d = data({ a: { status: 'archived' }, b: { status: 'learning', favorite: true } });
    expect(ids(filterSongs(songs, {}, d))).toEqual(['c', 'b']);
    expect(ids(filterSongs(songs, { collection: 'archived' }, d))).toEqual(['a']);
    expect(ids(filterSongs(songs, { collection: 'learning' }, d))).toEqual(['b']);
    expect(ids(filterSongs(songs, { collection: 'unlearned' }, d))).toEqual(['c']);
    expect(ids(filterSongs(songs, { collection: 'favorites' }, d))).toEqual(['b']);
    expect(countIn(songs, 'all', d)).toBe(2);
  });
  it('sorts by recently opened, recently added, artist and difficulty', () => {
    const d = data({ a: { lastOpened: 1 }, c: { lastOpened: 5 } });
    expect(ids(filterSongs(songs, { collection: 'recent' }, d))).toEqual(['c', 'a']);
    expect(ids(filterSongs(songs, { sort: 'added' }, d))).toEqual(['b', 'a', 'c']);
    expect(ids(filterSongs(songs, { sort: 'artist' }, d))).toEqual(['c', 'b', 'a']);
    expect(ids(filterSongs(songs, { sort: 'difficulty' }, d))).toEqual(['b', 'a', 'c']);
  });
});

describe('filterOptions', () => {
  it('lists what exists in the library', () => {
    const o = filterOptions(songs);
    expect(o.artists).toEqual(['Amy', 'Zed']);
    expect(o.languages).toEqual(['en', 'es', 'ru']);
    expect(o.keys).toEqual(['C']);
    expect(o.tags).toEqual(['waltz']);
    expect(o.anyTabs).toBe(true);
  });
});

import { describe, expect, it } from 'vitest';
import { splitSongs, titleFromFileName } from './importMany';

describe('splitSongs', () => {
  it('splits at separator lines', () => {
    const parts = splitSongs('Song A\nArtist A\n\nC  G\nwords one\n---\nSong B\nArtist B\n\nAm F\nwords two\n');
    expect(parts).toHaveLength(2);
    expect(parts[0]).toContain('words one');
    expect(parts[1].startsWith('Song B')).toBe(true);
  });

  it('splits song files at each new title', () => {
    const parts = splitSongs('{title: A}\n[C]one [G]two\n{title: B}\n[Am]three [F]four');
    expect(parts).toEqual(['{title: A}\n[C]one [G]two', '{title: B}\n[Am]three [F]four']);
  });

  it('understands {new_song}', () => {
    expect(splitSongs('{t: A}\n[C]x [G]y\n{ns}\n{t: B}\n[C]x [G]y')).toHaveLength(2);
  });

  it('keeps one song whole, and drops empty parts', () => {
    expect(splitSongs('Title\nArtist\n\nC G\nwords\n\n---\n\n')).toHaveLength(1);
  });
});

describe('titleFromFileName', () => {
  it('drops the extension and underscores', () => {
    expect(titleFromFileName('My_Song.cho')).toBe('My Song');
  });
});

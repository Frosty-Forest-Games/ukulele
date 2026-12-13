import { describe, expect, it } from 'vitest';
import { convertPaste, guessLanguage, looksLikeChordPro, songIdFor, titleFromChordsLine } from './importPaste';

const fields = { title: '', artist: '', language: '', spotify: '', added: '2026-12-13' };

const SHEET = `Oh Susanna Chords by Stephen Foster
Key: G
Tuning: G C E A

[Verse 1]
G                          D
I come from Alabama with a banjo on my knee
G                    D        G
I'm going to Louisiana, my true love for to see
`;

describe('recognising the paste', () => {
  it('tells song-file text from chords-above-words', () => {
    expect(looksLikeChordPro('{title: X}\nHello')).toBe(true);
    expect(looksLikeChordPro('[G]Oh, I come from [D]Alabama')).toBe(true);
    expect(looksLikeChordPro('[Verse 1]\nG    D\nOh, I come')).toBe(false);
    expect(looksLikeChordPro('[G] [D] [C]\nla la')).toBe(false);
  });

  it('reads "X Chords by Y" lines', () => {
    expect(titleFromChordsLine('Hallelujah Chords by Leonard Cohen')).toEqual({ title: 'Hallelujah', artist: 'Leonard Cohen' });
    expect(titleFromChordsLine('Riptide ukulele chords by Vance Joy')).toEqual({ title: 'Riptide', artist: 'Vance Joy' });
    expect(titleFromChordsLine('I come from Alabama')).toBeNull();
  });

  it('guesses the language', () => {
    expect(guessLanguage('I come from Alabama with a banjo on my knee')).toBe('en');
    expect(guessLanguage('Калинка, калинка, калинка моя')).toBe('ru');
    expect(guessLanguage('Ой у лузі червона калина похилилася')).toBe('uk');
    expect(guessLanguage('De la Sierra Morena, cielito lindo, vienen bajando')).toBe('es');
    expect(guessLanguage('Je ne regrette rien, ni le bien qu’on m’a fait')).toBe('fr');
    expect(guessLanguage('Ich bin von Kopf bis Fuß auf Liebe eingestellt, und das ist meine Welt')).toBe('de');
    expect(guessLanguage('上を向いて歩こう')).toBe('ja');
  });

  it('makes unique, readable song ids', () => {
    expect(songIdFor('Cielito Lindo', [])).toBe('cielito-lindo');
    expect(songIdFor("Don't Stop", ['dont-stop'])).toBe('dont-stop-2');
    expect(songIdFor('Калинка', ['song-2'])).toBe('song-3');
  });
});

describe('converting a paste', () => {
  it('chords-above-words with a website header', () => {
    const r = convertPaste(SHEET, fields);
    expect(r.format).toBe('chord-sheet');
    expect(r.song.meta).toMatchObject({ title: 'Oh Susanna', artist: 'Stephen Foster', key: 'G', language: 'en', added: '2026-12-13' });
    expect(r.text).toContain('[G]I come from Alabama with a [D]banjo on my knee');
    expect(r.text).not.toMatch(/Tuning/);
    expect(r.warnings).toEqual([]);
  });

  it('typed fields win over guesses', () => {
    const r = convertPaste(SHEET, { ...fields, title: 'Susanna', artist: 'Me', language: 'es', spotify: 'https://open.spotify.com/track/1' });
    expect(r.song.meta).toMatchObject({ title: 'Susanna', artist: 'Me', language: 'es', spotify: 'https://open.spotify.com/track/1' });
  });

  it('two lyric lines at the top are not taken for title and artist', () => {
    const r = convertPaste('G\nI come from Alabama\nD\nwith a banjo on my knee\nG\nI go', fields);
    expect(r.song.plainText.split('\n')).toEqual(['I come from Alabama', 'with a banjo on my knee', 'I go']);
    expect(r.warnings).toContain('No title found: type one above.');
  });

  it('title and artist lines followed by a gap', () => {
    const r = convertPaste('Departed\nBridge City Sinners\n\nAm\nOh, when I die', fields);
    expect(r.song.meta).toMatchObject({ title: 'Departed', artist: 'Bridge City Sinners' });
    expect(r.song.plainText).toBe('Oh, when I die');
  });

  it('song-file text keeps its details', () => {
    const r = convertPaste('{title: Kalinka}\n{artist: Folk}\n{language: ru}\n{key: Am}\n\n[Am]Калинка, [E7]калинка', fields);
    expect(r.format).toBe('chordpro');
    expect(r.song.meta).toMatchObject({ title: 'Kalinka', artist: 'Folk', language: 'ru', key: 'Am' });
    expect(r.song.chords).toEqual(['Am', 'E7']);
  });

  it('warns about missing chords and odd Spotify links', () => {
    const r = convertPaste('Just some words\nand more words here\nand more', { ...fields, title: 'A', artist: 'B', spotify: 'spotify.com/x' });
    expect(r.warnings.join(' ')).toMatch(/No chords found/);
    expect(r.warnings.join(' ')).toMatch(/Spotify link/);
  });
});

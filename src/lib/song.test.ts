import { describe, expect, it } from 'vitest';
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { parseChunks, parseSong, serializeSong, type Line } from './song';

// Checks both the app's songs and the public-domain test songs.
const SONG_DIRS = [join(__dirname, '../../songs'), join(__dirname, '../../tests/fixtures/songs')];
const songFiles = SONG_DIRS.flatMap((dir) =>
  readdirSync(dir)
    .filter((f) => f.endsWith('.cho'))
    .map((f) => join(dir, f)),
);

const lyricLines = (lines: Line[]) => lines.filter((l) => l.kind === 'lyric');
const wordCount = (s: string) => s.trim().split(/\s+/).filter(Boolean).length;

describe('parseChunks', () => {
  it('pins each chord to the text right after it', () => {
    expect(parseChunks('Ay, ay, ay, [C]ay, canta y no [G7]llores')).toEqual([
      { text: 'Ay, ay, ay, ' },
      { chord: 'C', text: 'ay, canta y no ' },
      { chord: 'G7', text: 'llores' },
    ]);
  });

  it('handles a chord at the very start and at the very end', () => {
    expect(parseChunks('[C]la la[G]')).toEqual([
      { chord: 'C', text: 'la la' },
      { chord: 'G', text: '' },
    ]);
  });

  it('handles two chords in a row', () => {
    expect(parseChunks('cora[G7][C]zones')).toEqual([
      { text: 'cora' },
      { chord: 'G7', text: '' },
      { chord: 'C', text: 'zones' },
    ]);
  });

  it('returns plain text when there are no chords', () => {
    expect(parseChunks('just words')).toEqual([{ text: 'just words' }]);
  });
});

describe('parseSong', () => {
  const src = `
{title: Test Song}
{artist: Someone}
{language: es}
{key: C}
{tempo: 120}
{time: 3/4}
{difficulty: 9}
{tags: a, b ,c}
{capo: 2}
{mood: happy}

[C] [G7] [C]

{soc}
Ay, [C]ay, canta
@en: ai, ai, KAHN-tah
@ru: ай, ай, ка́нта
@mean-en: ay, ay, sing
@mean-ru: ай, ай, пой
{eoc}

{start_of_verse: Verse 2}
{c: slowly}
no chords here
# a note that is not shown
{end_of_verse}

{start_of_tab}
A|--0--|
E|-----|

C|--3--|
{end_of_tab}
`;
  const song = parseSong(src, 'test');

  it('reads the song details', () => {
    expect(song.id).toBe('test');
    expect(song.meta).toMatchObject({
      title: 'Test Song',
      artist: 'Someone',
      language: 'es',
      key: 'C',
      tempo: 120,
      time: '3/4',
      difficulty: 5, // capped at 5
      tags: ['a', 'b', 'c'],
      capo: 2,
      other: { mood: 'happy' },
    });
  });

  it('splits the song into sections with labels', () => {
    expect(song.sections.map((s) => [s.kind, s.label])).toEqual([
      ['other', ''],
      ['chorus', 'Chorus'],
      ['verse', 'Verse 2'],
      ['tab', 'Tab'],
    ]);
  });

  it('recognises a line of only chords', () => {
    expect(song.sections[0].lines).toEqual([{ kind: 'chords', chords: ['C', 'G7', 'C'] }]);
  });

  it('attaches pronunciation and translation to the lyric line above', () => {
    const line = song.sections[1].lines[0];
    expect(line.kind).toBe('lyric');
    if (line.kind !== 'lyric') return;
    expect(line.extras).toEqual({
      en: 'ai, ai, KAHN-tah',
      ru: 'ай, ай, ка́нта',
      meanEn: 'ay, ay, sing',
      meanRu: 'ай, ай, пой',
    });
  });

  it('keeps comments and skips # notes', () => {
    expect(song.sections[2].lines).toEqual([
      { kind: 'comment', text: 'slowly' },
      { kind: 'lyric', chunks: [{ text: 'no chords here' }], extras: {} },
    ]);
  });

  it('keeps tab lines exactly as written', () => {
    expect(song.sections[3].lines).toEqual([
      { kind: 'tab', text: 'A|--0--|' },
      { kind: 'tab', text: 'E|-----|' },
      { kind: 'tab', text: 'C|--3--|' },
    ]);
  });

  it('lists every chord once, in order', () => {
    expect(song.chords).toEqual(['C', 'G7']);
  });

  it('collects the lyric text for search', () => {
    expect(song.plainText).toBe('Ay, ay, canta\nno chords here');
  });

  it('copes with Windows line endings', () => {
    const s = parseSong('{title: X}\r\n[C]hello\r\n', 'x');
    expect(s.meta.title).toBe('X');
    expect(s.chords).toEqual(['C']);
  });
});

describe('sample song files', () => {
  it('there are sample songs', () => {
    expect(songFiles.length).toBeGreaterThanOrEqual(3);
  });

  for (const file of songFiles) {
    describe(file.split('/songs/').pop()!, () => {
      const song = parseSong(readFileSync(file, 'utf8'), file);

      it('writing it back and reading it again gives the same song', () => {
        const again = parseSong(serializeSong(song), song.id);
        expect(again).toEqual(song);
        // And writing that again gives the same text.
        expect(serializeSong(again)).toBe(serializeSong(song));
      });

      it('has a title, artist and some chords', () => {
        expect(song.meta.title).not.toBe('');
        expect(song.meta.artist).not.toBe('');
        expect(song.chords.length).toBeGreaterThan(0);
      });

      it('every pronunciation/translation line has one word per lyric word', () => {
        for (const section of song.sections) {
          for (const line of lyricLines(section.lines)) {
            if (line.kind !== 'lyric') continue;
            const words = wordCount(line.chunks.map((c) => c.text).join(''));
            for (const [key, value] of Object.entries(line.extras)) {
              expect(wordCount(value!), `${key}: "${value}"`).toBe(words);
            }
          }
        }
      });

      it('Russian-letter lines use no English letters', () => {
        for (const section of song.sections) {
          for (const line of lyricLines(section.lines)) {
            if (line.kind !== 'lyric') continue;
            for (const v of [line.extras.ru, line.extras.meanRu]) {
              if (v) expect(v).not.toMatch(/[A-Za-z]/);
            }
          }
        }
      });
    });
  }
});

describe('serializeSong', () => {
  it('writes details, sections, chord lines, extras, tabs and comments', () => {
    const src = `{title: T}
{artist: A}
{tags: x, y}
{mood: calm}

[C] [G]

{start_of_chorus: Chorus}
{comment: softly}
Ay, [C]ay
@en: ai, ai
{end_of_chorus}

{start_of_tab: Riff}
A|--0--|
{end_of_tab}

{start_of_interlude}
[F]la
{end_of_interlude}`;
    const song = parseSong(src, 's');
    const text = serializeSong(song);
    expect(text).toContain('{tags: x, y}');
    expect(text).toContain('{mood: calm}');
    expect(text).toContain('{start_of_chorus: Chorus}');
    expect(text).toContain('@en: ai, ai');
    expect(text).toContain('{start_of_tab: Riff}');
    expect(parseSong(text, 's')).toEqual(song);
  });
});

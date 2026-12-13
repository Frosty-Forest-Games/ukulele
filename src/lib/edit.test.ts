import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import {
  addChord,
  addChordLine,
  changeChord,
  copyChords,
  deleteChord,
  editableToText,
  moveChord,
  nudgeChord,
  record,
  redo,
  setMeta,
  startHistory,
  toEditable,
  undo,
  type ESong,
} from './edit';
import { parseSong, serializeSong } from './song';

const SRC = `{title: T}
{artist: A}

{start_of_verse: Verse 1}
[C]Oh when I [G]die
[Am]don't you dress me
{end_of_verse}

{start_of_verse: Verse 2}
Oh when you go
Please hold me close
{end_of_verse}

{start_of_intro: Intro}
[C] [G]
{end_of_intro}
`;

const edit = () => toEditable(parseSong(SRC, 't'));
const text = (es: ESong) => editableToText(es);
const lyric = (es: ESong, s: number, l: number) => {
  const line = es.sections[s].lines[l];
  if (line.kind !== 'lyric') throw new Error('not a lyric line');
  return line;
};

describe('converting', () => {
  it('editing nothing gives back the same song', () => {
    expect(text(edit())).toBe(serializeSong(parseSong(SRC, 't')));
  });

  it('round-trips the real songs', () => {
    for (const id of ['departed', 'the-man-with-the-skeleton-arms']) {
      const song = parseSong(readFileSync(join(__dirname, `../../songs/${id}.cho`), 'utf8'), id);
      expect(parseSong(text(toEditable(song)), id)).toEqual(song);
    }
  });

  it('knows where each chord sits', () => {
    expect(lyric(edit(), 0, 0)).toMatchObject({ text: 'Oh when I die', chords: [{ pos: 0, name: 'C' }, { pos: 10, name: 'G' }] });
  });
});

describe('changing chords', () => {
  it('adds a chord above any letter, also on a line without chords', () => {
    const { song } = addChord(edit(), 1, 0, 3, 'F');
    expect(parseSong(text(song), 't').sections[1].lines[0]).toMatchObject({
      chunks: [{ text: 'Oh ' }, { chord: 'F', text: 'when you go' }],
    });
  });

  it('moves a chord, and keeps it inside the line', () => {
    const es = edit();
    const g = lyric(es, 0, 0).chords[1];
    expect(lyric(moveChord(es, 0, 0, g.id, 3), 0, 0).chords[1].pos).toBe(3);
    expect(lyric(moveChord(es, 0, 0, g.id, 999), 0, 0).chords[1].pos).toBe(13); // after the last letter
    expect(lyric(nudgeChord(es, 0, 0, g.id, -1), 0, 0).chords[1].pos).toBe(9);
    const c = lyric(es, 0, 0).chords[0];
    expect(lyric(nudgeChord(es, 0, 0, c.id, -1), 0, 0).chords[0].pos).toBe(0); // can't go before the start
  });

  it('changes and deletes a chord', () => {
    const es = edit();
    const g = lyric(es, 0, 0).chords[1];
    expect(lyric(changeChord(es, 0, 0, g.id, 'G7'), 0, 0).chords[1].name).toBe('G7');
    expect(lyric(deleteChord(es, 0, 0, g.id), 0, 0).chords.map((c) => c.name)).toEqual(['C']);
  });

  it('chord-only lines: add, reorder, and remove the line when empty', () => {
    let es = edit();
    const line = es.sections[2].lines[0];
    if (line.kind !== 'chords') throw new Error();
    es = addChord(es, 2, 0, 0, 'F').song;
    expect(text(es)).toContain('[C] [G] [F]');
    es = nudgeChord(es, 2, 0, line.chords[0].id, 1);
    expect(text(es)).toContain('[G] [C] [F]');
    for (const c of (es.sections[2].lines[0] as { chords: { id: number }[] }).chords) es = deleteChord(es, 2, 0, c.id);
    expect(es.sections[2].lines).toHaveLength(0);
    es = addChordLine(es, 2, 'Am').song;
    expect(text(es)).toContain('{start_of_intro: Intro}\n[Am]\n{end_of_intro}');
  });

  it('copies chords to another verse at the same word positions', () => {
    const es = copyChords(edit(), 0, 1);
    // Verse 1 line 1: C on "Oh", G on "die" (4th word) → Verse 2: C on "Oh", G on "go".
    expect(lyric(es, 1, 0).chords.map((c) => [c.pos, c.name])).toEqual([
      [0, 'C'],
      [12, 'G'],
    ]);
    expect(lyric(es, 1, 1).chords.map((c) => [c.pos, c.name])).toEqual([[0, 'Am']]);
  });

  it('copying to a shorter line puts extra chords at its end', () => {
    let es = edit();
    es = { ...es, sections: es.sections.map((s, i) => (i === 1 ? { ...s, lines: [{ ...lyric(es, 1, 0), text: 'Oh no' }] } : s)) };
    expect(lyric(copyChords(es, 0, 1), 1, 0).chords.map((c) => [c.pos, c.name])).toEqual([
      [0, 'C'],
      [5, 'G'],
    ]);
  });

  it('changes song details', () => {
    expect(parseSong(text(setMeta(edit(), { key: 'G', tags: ['x'] })), 't').meta).toMatchObject({ key: 'G', tags: ['x'] });
  });
});

describe('undo / redo', () => {
  it('goes back and forth', () => {
    const a = edit();
    const { song: b } = addChord(a, 1, 0, 0, 'F');
    const c = setMeta(b, { key: 'D' });
    let h = record(record(startHistory(a), b), c);
    h = undo(h);
    expect(h.present).toBe(b);
    h = undo(h);
    expect(h.present).toBe(a);
    expect(undo(h)).toBe(h); // nothing more to undo
    h = redo(redo(h));
    expect(h.present).toBe(c);
    // A new change after undo clears what could be redone.
    h = record(undo(h), a);
    expect(h.future).toHaveLength(0);
  });
});

describe('chord spacing in the editor', () => {
  it('adds space only where chord tags would overlap', async () => {
    const { chordSpacing, chordTagWidth } = await import('./edit');
    // Far apart: nothing added.
    expect(chordSpacing([{ pos: 0, name: 'C' }, { pos: 10, name: 'G' }]).size).toBe(0);
    // "Am/C#" at 0 is about 5.55 letters wide; Dm at 2 needs to move right.
    const s = chordSpacing([{ pos: 0, name: 'Am/C#' }, { pos: 2, name: 'Dm' }, { pos: 20, name: 'G' }]);
    expect(s.get(2)).toBeCloseTo(chordTagWidth('Am/C#') - 2);
    expect(s.has(20)).toBe(false);
    // Space added earlier counts for later chords.
    const t = chordSpacing([{ pos: 0, name: 'Cmaj7' }, { pos: 1, name: 'Dm7' }, { pos: 2, name: 'E7' }]);
    expect(t.get(1)).toBeCloseTo(chordTagWidth('Cmaj7') - 1);
    expect(t.get(2)).toBeCloseTo(chordTagWidth('Dm7') - 1);
  });
});

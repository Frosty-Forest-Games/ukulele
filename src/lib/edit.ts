// The chord editor's rules. A song is edited as plain lines of text, each with
// chords pinned to a letter position. Every change returns a new song, so
// undo/redo is just going back and forth through earlier versions.
import { serializeSong, type Chunk, type Line, type LineExtras, type Section, type SectionKind, type Song, type SongMeta } from './song';

export interface EChord {
  id: number; // stays the same while the chord is moved or changed
  pos: number; // letter it sits on (0 = first letter; text length = after the last)
  name: string;
}

export type ELine =
  | { kind: 'lyric'; text: string; chords: EChord[]; extras: LineExtras }
  | { kind: 'chords'; chords: EChord[] }
  | { kind: 'tab'; text: string }
  | { kind: 'comment'; text: string };

export interface ESection {
  kind: SectionKind;
  label: string;
  lines: ELine[];
}

export interface ESong {
  meta: SongMeta;
  sections: ESection[];
}

let nextId = 1;
const newId = () => nextId++;

// ---------- Converting ----------

export function toEditable(song: Song): ESong {
  return {
    meta: structuredClone(song.meta),
    sections: song.sections.map((s) => ({
      kind: s.kind,
      label: s.label,
      lines: s.lines.map((l): ELine => {
        if (l.kind === 'lyric') {
          let pos = 0;
          const chords: EChord[] = [];
          for (const c of l.chunks) {
            if (c.chord !== undefined) chords.push({ id: newId(), pos, name: c.chord });
            pos += c.text.length;
          }
          return { kind: 'lyric', text: l.chunks.map((c) => c.text).join(''), chords, extras: { ...l.extras } };
        }
        if (l.kind === 'chords') return { kind: 'chords', chords: l.chords.map((name) => ({ id: newId(), pos: 0, name })) };
        return { ...l };
      }),
    })),
  };
}

function lineChunks(text: string, chords: EChord[]): Chunk[] {
  const sorted = chords.map((c, i) => ({ c, i })).sort((a, b) => a.c.pos - b.c.pos || a.i - b.i).map((x) => x.c);
  const chunks: Chunk[] = [];
  const first = sorted.length ? Math.min(sorted[0].pos, text.length) : text.length;
  if (first > 0 || !sorted.length) chunks.push({ text: text.slice(0, first) });
  sorted.forEach((c, i) => {
    const from = Math.min(c.pos, text.length);
    const to = i + 1 < sorted.length ? Math.min(sorted[i + 1].pos, text.length) : text.length;
    chunks.push({ chord: c.name, text: text.slice(from, to) });
  });
  return chunks;
}

/** Song-file text for an edited song. */
export function editableToText(es: ESong): string {
  const sections: Section[] = es.sections.map((s) => ({
    kind: s.kind,
    label: s.label,
    lines: s.lines.flatMap((l): Line[] => {
      if (l.kind === 'lyric') return [{ kind: 'lyric' as const, chunks: lineChunks(l.text, l.chords), extras: l.extras }];
      if (l.kind === 'chords') return l.chords.length ? [{ kind: 'chords' as const, chords: l.chords.map((c) => c.name) }] : [];
      return [l];
    }),
  }));
  return serializeSong({ id: '', meta: es.meta, sections, plainText: '', chords: [] });
}

// ---------- Changes ----------

function withLine(es: ESong, s: number, l: number, fn: (line: ELine) => ELine | null): ESong {
  return {
    ...es,
    sections: es.sections.map((sec, si) =>
      si !== s
        ? sec
        : {
            ...sec,
            lines: sec.lines.flatMap((line, li) => {
              if (li !== l) return [line];
              const next = fn(line);
              return next ? [next] : [];
            }),
          },
    ),
  };
}

const clampPos = (line: ELine, pos: number) => (line.kind === 'lyric' ? Math.max(0, Math.min(line.text.length, pos)) : 0);

/** Adds a chord above a letter (or at the end of a chord-only line). Returns the new chord's id too. */
export function addChord(es: ESong, s: number, l: number, pos: number, name: string): { song: ESong; id: number } {
  const id = newId();
  const song = withLine(es, s, l, (line) => {
    if (line.kind === 'lyric') return { ...line, chords: [...line.chords, { id, pos: clampPos(line, pos), name }] };
    if (line.kind === 'chords') return { ...line, chords: [...line.chords, { id, pos: 0, name }] };
    return line;
  });
  return { song, id };
}

export function moveChord(es: ESong, s: number, l: number, id: number, pos: number): ESong {
  return withLine(es, s, l, (line) =>
    line.kind === 'lyric'
      ? { ...line, chords: line.chords.map((c) => (c.id === id ? { ...c, pos: clampPos(line, pos) } : c)) }
      : line,
  );
}

/** One letter left (−1) or right (+1). In a chord-only line: swaps places with its neighbour. */
export function nudgeChord(es: ESong, s: number, l: number, id: number, delta: number): ESong {
  return withLine(es, s, l, (line) => {
    if (line.kind === 'lyric') {
      return { ...line, chords: line.chords.map((c) => (c.id === id ? { ...c, pos: clampPos(line, c.pos + delta) } : c)) };
    }
    if (line.kind === 'chords') {
      const i = line.chords.findIndex((c) => c.id === id);
      const j = i + delta;
      if (i < 0 || j < 0 || j >= line.chords.length) return line;
      const chords = [...line.chords];
      [chords[i], chords[j]] = [chords[j], chords[i]];
      return { ...line, chords };
    }
    return line;
  });
}

export function changeChord(es: ESong, s: number, l: number, id: number, name: string): ESong {
  return withLine(es, s, l, (line) =>
    line.kind === 'lyric' || line.kind === 'chords'
      ? { ...line, chords: line.chords.map((c) => (c.id === id ? { ...c, name } : c)) }
      : line,
  );
}

/** Removes a chord. A chord-only line with no chords left is removed too. */
export function deleteChord(es: ESong, s: number, l: number, id: number): ESong {
  return withLine(es, s, l, (line) => {
    if (line.kind === 'lyric') return { ...line, chords: line.chords.filter((c) => c.id !== id) };
    if (line.kind === 'chords') {
      const chords = line.chords.filter((c) => c.id !== id);
      return chords.length ? { ...line, chords } : null;
    }
    return line;
  });
}

/** Adds a chord-only line (intro, outro, instrumental) at the end of a section. */
export function addChordLine(es: ESong, s: number, name: string): { song: ESong; id: number } {
  const id = newId();
  return {
    id,
    song: {
      ...es,
      sections: es.sections.map((sec, si) =>
        si === s ? { ...sec, lines: [...sec.lines, { kind: 'chords', chords: [{ id, pos: 0, name }] }] } : sec,
      ),
    },
  };
}

const words = (text: string) => [...text.matchAll(/\S+/g)].map((m) => ({ start: m.index!, end: m.index! + m[0].length }));

/**
 * Copies chords from one section to another at the same word positions:
 * a chord on the 3rd letter of the 2nd word lands on the 3rd letter of the
 * 2nd word of the matching line. Lines are matched in order.
 */
export function copyChords(es: ESong, from: number, to: number): ESong {
  const source = es.sections[from].lines.filter((l) => l.kind === 'lyric');
  let i = 0;
  return {
    ...es,
    sections: es.sections.map((sec, si) =>
      si !== to
        ? sec
        : {
            ...sec,
            lines: sec.lines.map((line) => {
              if (line.kind !== 'lyric') return line;
              const src = source[i++];
              if (!src || src.kind !== 'lyric') return line;
              const srcWords = words(src.text);
              const dstWords = words(line.text);
              const chords = src.chords.map((c) => {
                const w = srcWords.findIndex((wd) => wd.end > c.pos);
                if (w < 0 || w >= dstWords.length) return { id: newId(), pos: line.text.length, name: c.name };
                const offset = Math.max(0, c.pos - srcWords[w].start);
                const target = dstWords[w];
                return { id: newId(), pos: target.start + Math.min(offset, target.end - target.start - 1), name: c.name };
              });
              return { ...line, chords };
            }),
          },
    ),
  };
}

export function setMeta(es: ESong, patch: Partial<SongMeta>): ESong {
  return { ...es, meta: { ...es.meta, ...patch } };
}

// ---------- Undo / redo ----------

export interface History {
  past: ESong[];
  present: ESong;
  future: ESong[];
}

const HISTORY_LIMIT = 100;

export const startHistory = (song: ESong): History => ({ past: [], present: song, future: [] });

export function record(h: History, next: ESong): History {
  if (next === h.present) return h;
  return { past: [...h.past, h.present].slice(-HISTORY_LIMIT), present: next, future: [] };
}

export function undo(h: History): History {
  if (!h.past.length) return h;
  return { past: h.past.slice(0, -1), present: h.past[h.past.length - 1], future: [h.present, ...h.future] };
}

export function redo(h: History): History {
  if (!h.future.length) return h;
  return { past: [...h.past, h.present], present: h.future[0], future: h.future.slice(1) };
}

// ---------- Spacing in the editor ----------

/** Width of a chord tag in letters (the editor uses evenly spaced letters). */
export const chordTagWidth = (name: string) => name.length * 0.85 + 1.3;

/**
 * Extra space (in letters) to put before some letters so chord tags never
 * overlap: pos → letters of space. Letters only move apart where needed.
 */
export function chordSpacing(chords: { pos: number; name: string }[]): Map<number, number> {
  const groups = new Map<number, number>(); // pos → total tag width
  for (const c of chords) groups.set(c.pos, (groups.get(c.pos) ?? 0) + chordTagWidth(c.name));
  const sorted = [...groups].sort((a, b) => a[0] - b[0]);
  const extra = new Map<number, number>();
  let shift = 0; // space added so far
  let reach = -Infinity; // where the last chord tag ends
  for (const [pos, width] of sorted) {
    const x = pos + shift;
    if (x < reach) {
      const gap = Math.round((reach - x) * 100) / 100;
      extra.set(pos, gap);
      shift += gap;
    }
    reach = pos + shift + width;
  }
  return extra;
}

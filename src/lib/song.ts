// Song data shapes and the song-file reader (parser).
//
// Song files use the ChordPro format, plus a few extra line types:
//   [C]     a chord, placed right before the syllable where it is struck
//   @en:    English-letter pronunciation of the lyric line above
//   @ru:    Russian-letter pronunciation of the lyric line above
//   @mean-en: / @mean-ru:  word-for-word translation of the lyric line above

export type SectionKind =
  | 'verse'
  | 'chorus'
  | 'bridge'
  | 'intro'
  | 'outro'
  | 'instrumental'
  | 'tab'
  | 'other';

/** A piece of a lyric line: an optional chord and the text that follows it. */
export interface Chunk {
  chord?: string;
  text: string;
}

/** Extra lines shown under a lyric line. */
export interface LineExtras {
  en?: string;
  ru?: string;
  meanEn?: string;
  meanRu?: string;
}

export type Line =
  | { kind: 'lyric'; chunks: Chunk[]; extras: LineExtras }
  | { kind: 'chords'; chords: string[] } // a line with chords and no words (intro, outro…)
  | { kind: 'tab'; text: string }
  | { kind: 'comment'; text: string };

export interface Section {
  kind: SectionKind;
  label: string;
  lines: Line[];
}

export interface SongMeta {
  title: string;
  artist: string;
  language: string;
  key?: string;
  tempo?: number;
  time?: string;
  difficulty?: number;
  tags: string[];
  strum?: string;
  spotify?: string;
  youtube?: string;
  capo?: number;
  /** Date the song was added (YYYY-MM-DD). */
  added?: string;
  /** Any {name: value} lines the app does not know yet, kept as-is. */
  other: Record<string, string>;
}

export interface Song {
  id: string;
  meta: SongMeta;
  sections: Section[];
  /** All lyric words in one string, used by search. */
  plainText: string;
  /** Every chord used in the song, in order of first appearance. */
  chords: string[];
}

const SECTION_LABELS: Record<SectionKind, string> = {
  verse: 'Verse',
  chorus: 'Chorus',
  bridge: 'Bridge',
  intro: 'Intro',
  outro: 'Outro',
  instrumental: 'Instrumental',
  tab: 'Tab',
  other: '',
};

// Short and long ChordPro names for the same instruction.
const ALIASES: Record<string, string> = {
  t: 'title',
  st: 'subtitle',
  a: 'artist',
  c: 'comment',
  ci: 'comment',
  comment_italic: 'comment',
  cb: 'comment',
  comment_box: 'comment',
  soc: 'start_of_chorus',
  eoc: 'end_of_chorus',
  sov: 'start_of_verse',
  eov: 'end_of_verse',
  sob: 'start_of_bridge',
  eob: 'end_of_bridge',
  sot: 'start_of_tab',
  eot: 'end_of_tab',
  lang: 'language',
};

const SECTION_KINDS = new Set<SectionKind>([
  'verse', 'chorus', 'bridge', 'intro', 'outro', 'instrumental', 'tab',
]);

function emptyMeta(): SongMeta {
  return { title: '', artist: '', language: 'en', tags: [], other: {} };
}

/** Splits "Ay, [C]ay, canta" into chunks: {text:"Ay, "}, {chord:"C", text:"ay, canta"}. */
export function parseChunks(line: string): Chunk[] {
  const chunks: Chunk[] = [];
  const re = /\[([^\]]*)\]/g;
  let last = 0;
  let chord: string | undefined;
  let m: RegExpExecArray | null;
  while ((m = re.exec(line))) {
    const text = line.slice(last, m.index);
    if (text || chord !== undefined) chunks.push(chord !== undefined ? { chord, text } : { text });
    chord = m[1].trim();
    last = re.lastIndex;
  }
  const rest = line.slice(last);
  if (rest || chord !== undefined) chunks.push(chord !== undefined ? { chord, text: rest } : { text: rest });
  return chunks;
}

export function parseSong(source: string, id: string): Song {
  const meta = emptyMeta();
  const sections: Section[] = [];
  let current: Section | null = null; // section opened with {start_of_…}
  let loose: Section | null = null; // lines outside any {start_of_…} block
  let lastLyric: Extract<Line, { kind: 'lyric' }> | null = null;

  const pushLine = (line: Line) => {
    if (current) {
      current.lines.push(line);
      return;
    }
    if (!loose) {
      loose = { kind: 'other', label: '', lines: [] };
      sections.push(loose);
    }
    loose.lines.push(line);
  };

  const lines = source.replace(/\r\n?/g, '\n').split('\n');
  for (const raw of lines) {
    const line = raw.replace(/\s+$/, '');
    const trimmed = line.trim();

    // Inside a tab block every line is kept exactly as written.
    if (current?.kind === 'tab') {
      const d = trimmed.match(/^\{\s*([\w-]+)\s*\}$/);
      if (d && (ALIASES[d[1].toLowerCase()] ?? d[1].toLowerCase()) === 'end_of_tab') {
        current = null;
      } else if (trimmed) {
        current.lines.push({ kind: 'tab', text: line });
      }
      continue;
    }

    // Blank line: ends a loose paragraph.
    if (!trimmed) {
      loose = null;
      lastLyric = null;
      continue;
    }

    // {name} or {name: value}
    const directive = trimmed.match(/^\{\s*([\w-]+)\s*(?::\s*(.*?))?\s*\}$/);
    if (directive) {
      const name = ALIASES[directive[1].toLowerCase()] ?? directive[1].toLowerCase();
      const value = directive[2] ?? '';
      lastLyric = null;

      const start = name.match(/^start_of_(\w+)$/);
      const end = name.match(/^end_of_(\w+)$/);
      if (start) {
        const kind = (SECTION_KINDS.has(start[1] as SectionKind) ? start[1] : 'other') as SectionKind;
        current = { kind, label: value || SECTION_LABELS[kind] || start[1], lines: [] };
        sections.push(current);
        loose = null;
        continue;
      }
      if (end) {
        current = null;
        loose = null;
        continue;
      }
      if (name === 'comment') {
        pushLine({ kind: 'comment', text: value });
        continue;
      }
      setMeta(meta, name, value);
      continue;
    }

    // Lines starting with # are notes for whoever edits the file; not shown.
    if (trimmed.startsWith('#')) continue;

    // @en: / @ru: / @mean-en: / @mean-ru: belong to the lyric line above.
    const extra = trimmed.match(/^@(en|ru|mean-en|mean-ru)\s*:\s?(.*)$/i);
    if (extra) {
      if (lastLyric) {
        const key = ({ en: 'en', ru: 'ru', 'mean-en': 'meanEn', 'mean-ru': 'meanRu' } as const)[
          extra[1].toLowerCase() as 'en' | 'ru' | 'mean-en' | 'mean-ru'
        ];
        lastLyric.extras[key] = extra[2];
      }
      continue;
    }

    const chunks = parseChunks(line);
    const hasWords = chunks.some((c) => c.text.replace(/[\s|/.\-x×\d()]/gi, '') !== '');
    if (!hasWords && chunks.some((c) => c.chord)) {
      pushLine({ kind: 'chords', chords: chunks.filter((c) => c.chord).map((c) => c.chord!) });
      lastLyric = null;
      continue;
    }
    const lyric: Extract<Line, { kind: 'lyric' }> = { kind: 'lyric', chunks, extras: {} };
    pushLine(lyric);
    lastLyric = lyric;
  }

  const kept = sections.filter((s) => s.lines.length > 0);
  return { id, meta, sections: kept, plainText: buildPlainText(kept), chords: collectChords(kept) };
}

function setMeta(meta: SongMeta, name: string, value: string) {
  switch (name) {
    case 'title':
      meta.title = value;
      break;
    case 'artist':
    case 'subtitle':
      if (!meta.artist) meta.artist = value;
      break;
    case 'language':
      meta.language = value.toLowerCase();
      break;
    case 'key':
      meta.key = value;
      break;
    case 'tempo': {
      const n = parseInt(value, 10);
      if (!Number.isNaN(n)) meta.tempo = n;
      break;
    }
    case 'time':
      meta.time = value;
      break;
    case 'difficulty': {
      const n = parseInt(value, 10);
      if (!Number.isNaN(n)) meta.difficulty = Math.min(5, Math.max(1, n));
      break;
    }
    case 'tags':
      meta.tags = value.split(',').map((t) => t.trim()).filter(Boolean);
      break;
    case 'strum':
      meta.strum = value;
      break;
    case 'spotify':
      meta.spotify = value;
      break;
    case 'youtube':
      meta.youtube = value;
      break;
    case 'added':
      meta.added = value;
      break;
    case 'capo': {
      const n = parseInt(value, 10);
      if (!Number.isNaN(n)) meta.capo = n;
      break;
    }
    default:
      meta.other[name] = value;
  }
}

function buildPlainText(sections: Section[]): string {
  const parts: string[] = [];
  for (const s of sections) {
    for (const l of s.lines) {
      if (l.kind === 'lyric') parts.push(l.chunks.map((c) => c.text).join(''));
    }
  }
  return parts.join('\n');
}

function collectChords(sections: Section[]): string[] {
  const seen = new Set<string>();
  for (const s of sections) {
    for (const l of s.lines) {
      const names = l.kind === 'lyric' ? l.chunks.map((c) => c.chord) : l.kind === 'chords' ? l.chords : [];
      for (const n of names) if (n) seen.add(n);
    }
  }
  return [...seen];
}

// ---------- Writing a song back to song-file text ----------

const META_ORDER: [keyof SongMeta, string][] = [
  ['title', 'title'],
  ['artist', 'artist'],
  ['language', 'language'],
  ['added', 'added'],
  ['key', 'key'],
  ['tempo', 'tempo'],
  ['time', 'time'],
  ['capo', 'capo'],
  ['difficulty', 'difficulty'],
  ['tags', 'tags'],
  ['strum', 'strum'],
  ['spotify', 'spotify'],
  ['youtube', 'youtube'],
];

/** Text for a lyric line, with each chord in brackets before its letter. */
export function chunksToText(chunks: Chunk[]): string {
  return chunks.map((c) => (c.chord !== undefined ? `[${c.chord}]` : '') + c.text).join('');
}

/** Turns a song back into song-file text. Reading it again gives the same song. */
export function serializeSong(song: Song): string {
  const out: string[] = [];
  for (const [field, name] of META_ORDER) {
    const v = song.meta[field];
    if (v === undefined || v === '' || (Array.isArray(v) && !v.length)) continue;
    out.push(`{${name}: ${Array.isArray(v) ? v.join(', ') : v}}`);
  }
  for (const [name, value] of Object.entries(song.meta.other)) out.push(`{${name}: ${value}}`);

  for (const section of song.sections) {
    out.push('');
    const env = section.kind === 'other' ? (section.label ? 'part' : null) : section.kind;
    if (env) out.push(`{start_of_${env}: ${section.label}}`);
    for (const line of section.lines) out.push(...lineToText(line));
    if (env) out.push(`{end_of_${env}}`);
  }
  return out.join('\n').trim() + '\n';
}

function lineToText(line: Line): string[] {
  switch (line.kind) {
    case 'comment':
      return [`{comment: ${line.text}}`];
    case 'tab':
      return [line.text];
    case 'chords':
      return [line.chords.map((c) => `[${c}]`).join(' ')];
    case 'lyric': {
      let text = chunksToText(line.chunks);
      // A line starting with { @ or # would be read as an instruction.
      if (/^[{@#]/.test(text)) text = ` ${text}`;
      const out = [text];
      const { en, ru, meanEn, meanRu } = line.extras;
      if (en !== undefined) out.push(`@en: ${en}`);
      if (ru !== undefined) out.push(`@ru: ${ru}`);
      if (meanEn !== undefined) out.push(`@mean-en: ${meanEn}`);
      if (meanRu !== undefined) out.push(`@mean-ru: ${meanRu}`);
      return out;
    }
  }
}

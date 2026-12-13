// Section loop: which sections can be looped, and their names in the menu.
import type { Section, Song } from './song';
import type { ViewMode } from './store';

const KIND_NAMES: Record<string, string> = {
  verse: 'Verse',
  chorus: 'Chorus',
  bridge: 'Bridge',
  intro: 'Intro',
  outro: 'Outro',
  instrumental: 'Instrumental',
  tab: 'Tab',
};

const hasChords = (s: Section) =>
  s.lines.some((l) => (l.kind === 'lyric' && l.chunks.some((c) => c.chord)) || (l.kind === 'chords' && l.chords.length));

/** Whether a section shows up in a view (the same rules as the song sheet). */
export function sectionShown(s: Section, view: ViewMode): boolean {
  if (view === 'chords-only') return hasChords(s);
  if (view === 'lyrics' && !s.lines.some((l) => l.kind === 'lyric')) return false;
  if (s.kind === 'tab' && view !== 'tabs') return false;
  return s.lines.length > 0;
}

/** The sections you can loop, named "Chorus", "Chorus (2)", "Part 3"… */
export function loopChoices(song: Song, view: ViewMode): { index: number; name: string }[] {
  const seen = new Map<string, number>();
  const out: { index: number; name: string }[] = [];
  song.sections.forEach((s, index) => {
    if (!sectionShown(s, view)) return;
    const base = s.label.trim() || KIND_NAMES[s.kind] || `Part ${out.length + 1}`;
    const n = (seen.get(base) ?? 0) + 1;
    seen.set(base, n);
    out.push({ index, name: n > 1 ? `${base} (${n})` : base });
  });
  return out;
}

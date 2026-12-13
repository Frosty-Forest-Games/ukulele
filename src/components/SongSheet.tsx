// Draws a song: chords above lyrics, lyrics only, or chords only.
import type { Chunk, Line, Section, Song } from '../lib/song';
import type { ViewMode } from '../lib/store';

interface Props {
  song: Song;
  view: ViewMode;
  chord: (name: string) => string; // shows a chord in the current key
}

export default function SongSheet({ song, view, chord }: Props) {
  return (
    <div className={`sheet view-${view}`}>
      {song.sections.map((section, i) => {
        if (view === 'chords-only') return <ChordsOnlySection key={i} section={section} chord={chord} />;
        if (view === 'lyrics' && !section.lines.some((l) => l.kind === 'lyric')) return null;
        return (
          <section key={i} className={`sheet-section kind-${section.kind}`}>
            {section.label && <h2 className="section-label">{section.label}</h2>}
            {section.kind === 'tab' ? (
              <pre className="tab">{section.lines.map((l) => (l.kind === 'tab' ? l.text : '')).join('\n')}</pre>
            ) : (
              section.lines.map((line, j) => <SheetLine key={j} line={line} view={view} chord={chord} />)
            )}
          </section>
        );
      })}
    </div>
  );
}

function SheetLine({ line, view, chord }: { line: Line; view: ViewMode; chord: (n: string) => string }) {
  switch (line.kind) {
    case 'comment':
      return <p className="sheet-comment">{line.text}</p>;
    case 'chords':
      if (view === 'lyrics') return null;
      return (
        <p className="chord-only">
          {line.chords.map((c, i) => (
            <span key={i} className="chord">
              {chord(c)}
            </span>
          ))}
        </p>
      );
    case 'tab':
      return <pre className="tab">{line.text}</pre>;
    case 'lyric': {
      const extras = (
        [
          ['en', line.extras.en],
          ['ru', line.extras.ru],
          ['mean-en', line.extras.meanEn],
          ['mean-ru', line.extras.meanRu],
        ] as const
      ).filter(([, v]) => v);
      const showChords = view === 'chords' && line.chunks.some((c) => c.chord);
      return (
        <div className="lyric-block">
          <div className={showChords ? 'lyric-line with-chords' : 'lyric-line'}>
            {showChords ? <ChordedLyric chunks={line.chunks} chord={chord} /> : line.chunks.map((c) => c.text).join('')}
          </div>
          {extras.map(([kind, text]) => (
            <div key={kind} className={`extra extra-${kind}`}>
              {text}
            </div>
          ))}
        </div>
      );
    }
  }
}

function ChordedLyric({ chunks, chord }: { chunks: Chunk[]; chord: (n: string) => string }) {
  return (
    <>
      {chunks.map((chunk, k) => {
        if (!chunk.chord) return <span key={k}>{chunk.text}</span>;
        // The chord and the first word after it form one unit, so the chord
        // always stays above that letter, at any text size. The rest of the
        // text is normal text that can wrap onto the next line.
        const [, first, rest] = chunk.text.match(/^(\S*\s?)([\s\S]*)$/)!;
        // When a chord is wider than the letters under it in the middle of a
        // word ("depa|rte|d"), a thin dash bridges the gap so it reads as one word.
        const next = chunks[k + 1];
        const prevText = chunks[k - 1]?.text ?? '';
        const midWord =
          !!next &&
          /^\S/.test(next.text) &&
          (chunk.text ? /\S$/.test(chunk.text) && !rest : /\S$/.test(prevText));
        return (
          <span key={k}>
            <span className={midWord ? 'chunk mid-word' : 'chunk'}>
              <span className="chord">{chord(chunk.chord)}</span>
              <span className="lyric-row">
                <span className="lyric">{first || ' '}</span>
              </span>
            </span>
            {rest}
          </span>
        );
      })}
    </>
  );
}

/** "Verse: C G Am F ×2": every line's chords, with repeated lines folded together. */
function ChordsOnlySection({ section, chord }: { section: Section; chord: (n: string) => string }) {
  const rows: string[][] = [];
  for (const line of section.lines) {
    const names =
      line.kind === 'lyric'
        ? line.chunks.flatMap((c) => (c.chord ? [c.chord] : []))
        : line.kind === 'chords'
          ? line.chords
          : [];
    if (names.length) rows.push(names.map(chord));
  }
  if (!rows.length) return null;
  const folded: { chords: string[]; times: number }[] = [];
  for (const row of rows) {
    const last = folded[folded.length - 1];
    if (last && last.chords.join(' ') === row.join(' ')) last.times++;
    else folded.push({ chords: row, times: 1 });
  }
  return (
    <section className={`sheet-section kind-${section.kind}`}>
      {section.label && <h2 className="section-label">{section.label}</h2>}
      {folded.map((r, i) => (
        <p key={i} className="chord-only">
          {r.chords.map((c, j) => (
            <span key={j} className="chord">
              {c}
            </span>
          ))}
          {r.times > 1 && <span className="times">×{r.times}</span>}
        </p>
      ))}
    </section>
  );
}

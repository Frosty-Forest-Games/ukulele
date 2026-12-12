import { Link, useParams } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';
import { findSong } from '../lib/library';
import type { Line } from '../lib/song';
import { DifficultyDots, LanguageBadge } from '../components/SongBits';

export default function SongPage() {
  const { id = '' } = useParams();
  const song = findSong(id);
  if (!song) {
    return (
      <div className="page">
        <h1>Song not found</h1>
        <Link to="/library">Back to the Library</Link>
      </div>
    );
  }
  const m = song.meta;
  const facts = [
    m.key && `Key ${m.key}`,
    m.tempo && `${m.tempo} BPM`,
    m.time,
    m.capo && `Capo ${m.capo}`,
    m.strum && `Strum ${m.strum}`,
  ].filter(Boolean);

  return (
    <div className="page">
      <Link to="/library" className="back-link">
        <ArrowLeft size={18} aria-hidden /> Library
      </Link>
      <h1 className="song-heading">{m.title}</h1>
      <p className="song-sub">
        <span>{m.artist}</span> <LanguageBadge code={m.language} /> <DifficultyDots level={m.difficulty} />
      </p>
      {facts.length > 0 && <p className="muted">{facts.join(' · ')}</p>}

      <div className="sheet">
        {song.sections.map((section, i) => (
          <section key={i} className={`sheet-section kind-${section.kind}`}>
            {section.label && <h2 className="section-label">{section.label}</h2>}
            {section.kind === 'tab' ? (
              <pre className="tab">{section.lines.map((l) => (l.kind === 'tab' ? l.text : '')).join('\n')}</pre>
            ) : (
              section.lines.map((line, j) => <SheetLine key={j} line={line} />)
            )}
          </section>
        ))}
      </div>
      <p className="muted small">
        This is a simple preview that proves the song files are read correctly. The full song page
        (transpose, text size, auto-scroll and more) comes in Phase 2.
      </p>
    </div>
  );
}

function SheetLine({ line }: { line: Line }) {
  switch (line.kind) {
    case 'comment':
      return <p className="sheet-comment">{line.text}</p>;
    case 'chords':
      return (
        <p className="chord-only">
          {line.chords.map((c, i) => (
            <span key={i} className="chord">
              {c}
            </span>
          ))}
        </p>
      );
    case 'tab':
      return <pre className="tab">{line.text}</pre>;
    case 'lyric': {
      const hasChords = line.chunks.some((c) => c.chord);
      const extras = [
        ['en', line.extras.en],
        ['ru', line.extras.ru],
        ['mean-en', line.extras.meanEn],
        ['mean-ru', line.extras.meanRu],
      ].filter(([, v]) => v) as [string, string][];
      return (
        <div className="lyric-block">
          <div className={hasChords ? 'lyric-line with-chords' : 'lyric-line'}>
            {line.chunks.map((chunk, k) => {
              if (!chunk.chord) return <span key={k}>{chunk.text}</span>;
              // The chord and the first word after it form one unit, so the chord
              // always stays above that letter, at any text size. The rest of the
              // text is normal text that can wrap onto the next line.
              const split = chunk.text.match(/^(\S*\s?)([\s\S]*)$/)!;
              return (
                <span key={k}>
                  <span className="chunk">
                    <span className="chord">{chunk.chord}</span>
                    <span className="lyric">{split[1] || '\u00a0'}</span>
                  </span>
                  {split[2]}
                </span>
              );
            })}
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

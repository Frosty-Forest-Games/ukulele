// Draws a song: chords above lyrics, lyrics only, or chords only.
import { createContext, useContext } from "react";
import type { Chunk, LineExtras, Line, Section, Song } from "../lib/song";
import type { ViewMode } from "../lib/store";
import { alignLine, type ExtraKind, type WordColumn } from "../lib/pronounce";

/** A tapped word, with everything known about it. */
export interface TappedWord {
  column: WordColumn;
  whole: Partial<Record<ExtraKind, string>>;
}
type OnWord = ((w: TappedWord) => void) | undefined;

const EXTRA_CLASS: Record<ExtraKind, string> = {
  en: "en",
  ru: "ru",
  meanEn: "mean-en",
  meanRu: "mean-ru",
};

type OnChord = ((name: string) => void) | undefined;

interface Props {
  song: Song;
  view: ViewMode;
  chord: (name: string) => string; // shows a chord in the current key
  onChord?: (name: string) => void; // tapping a chord
  extras?: ExtraKind[]; // pronunciation / translation lines to show, in order
  onWord?: (w: TappedWord) => void; // tapping a word that has pronunciation or meaning
  loop?: number | null; // index of the section being looped
  chordFrom?: (raw: string) => string | undefined; // for a simplified chord, the chord it replaces
}

/** A chord name; tappable when onChord is given. */
function ChordName({
  name,
  raw,
  onChord,
}: {
  name: string;
  raw?: string;
  onChord: OnChord;
}) {
  const from = useContext(ChordFromContext)?.(raw ?? "");
  const title = from ? `Easy version of ${from}` : undefined;
  const className = from ? "chord easy" : "chord";
  if (!onChord)
    return (
      <span className={className} title={title}>
        {name}
      </span>
    );
  return (
    <button
      type="button"
      title={title}
      className={className}
      onClick={(e) => {
        e.stopPropagation(); // don't also pause auto-scroll
        onChord(name);
      }}
    >
      {name}
    </button>
  );
}

const ChordFromContext = createContext<
  ((raw: string) => string | undefined) | undefined
>(undefined);

export default function SongSheet({
  song,
  view,
  chord,
  onChord,
  extras = [],
  onWord,
  loop,
  chordFrom,
}: Props) {
  return (
    <ChordFromContext.Provider value={chordFrom}>
      <div className={`sheet view-${view}`}>
        {song.sections.map((section, i) => {
          if (view === "chords-only")
            return (
              <ChordsOnlySection
                key={i}
                index={i}
                looping={loop === i}
                section={section}
                chord={chord}
                onChord={onChord}
              />
            );
          if (
            view === "lyrics" &&
            !section.lines.some((l) => l.kind === "lyric")
          )
            return null;
          // Tabs only in the "Chords + tabs" view.
          if (section.kind === "tab" && view !== "tabs") return null;
          return (
            <section
              key={i}
              data-section={i}
              className={`sheet-section kind-${section.kind}${loop === i ? " looping" : ""}`}
            >
              {section.label && (
                <h2 className="section-label">{section.label}</h2>
              )}
              {section.kind === "tab" ? (
                <pre className="tab">
                  {section.lines
                    .map((l) => (l.kind === "tab" ? l.text : ""))
                    .join("\n")}
                </pre>
              ) : (
                section.lines.map((line, j) => (
                  <SheetLine
                    key={j}
                    line={line}
                    view={view}
                    chord={chord}
                    onChord={onChord}
                    shown={extras}
                    onWord={onWord}
                  />
                ))
              )}
            </section>
          );
        })}
      </div>
    </ChordFromContext.Provider>
  );
}

function SheetLine({
  line,
  view,
  chord,
  onChord,
  shown,
  onWord,
}: {
  line: Line;
  view: ViewMode;
  chord: (n: string) => string;
  onChord: OnChord;
  shown: ExtraKind[];
  onWord: OnWord;
}) {
  switch (line.kind) {
    case "comment":
      return <p className="sheet-comment">{line.text}</p>;
    case "chords":
      if (view === "lyrics") return null;
      return (
        <p className="chord-only">
          {line.chords.map((c, i) => (
            <ChordName key={i} name={chord(c)} raw={c} onChord={onChord} />
          ))}
        </p>
      );
    case "tab":
      return view === "tabs" ? <pre className="tab">{line.text}</pre> : null;
    case "lyric": {
      const showChords =
        (view === "chords" || view === "tabs") &&
        line.chunks.some((c) => c.chord);
      const hasExtras = Object.values(line.extras).some(Boolean);
      if (hasExtras) {
        const aligned = alignLine(line.chunks, line.extras);
        if (aligned) {
          return (
            <AlignedLyric
              aligned={aligned}
              extras={line.extras}
              showChords={showChords}
              shown={shown}
              chord={chord}
              onChord={onChord}
              onWord={onWord}
            />
          );
        }
      }
      return (
        <div className="lyric-block">
          <div className={showChords ? "lyric-line with-chords" : "lyric-line"}>
            {showChords ? (
              <ChordedLyric
                chunks={line.chunks}
                chord={chord}
                onChord={onChord}
              />
            ) : (
              line.chunks.map((c) => c.text).join("")
            )}
          </div>
        </div>
      );
    }
  }
}

/**
 * A line with pronunciation or meaning: word by word, each respelled word
 * directly under its own word. Chords stay above the original words.
 */
function AlignedLyric({
  aligned,
  extras,
  showChords,
  shown,
  chord,
  onChord,
  onWord,
}: {
  aligned: NonNullable<ReturnType<typeof alignLine>>;
  extras: LineExtras;
  showChords: boolean;
  shown: ExtraKind[];
  chord: (n: string) => string;
  onChord: OnChord;
  onWord: OnWord;
}) {
  const rows = shown.filter((k) => extras[k]);
  const alignedRows = rows.filter((k) => !aligned.whole[k]);
  return (
    <div className="lyric-block">
      <div className={showChords ? "aligned-line with-chords" : "aligned-line"}>
        {aligned.columns.map((col, i) => (
          <span key={i} className="wcol" data-word={col.word}>
            <span
              className={onWord ? "wword tappable" : "wword"}
              onClick={
                onWord
                  ? (e) => {
                      e.stopPropagation(); // don't also pause auto-scroll
                      onWord({ column: col, whole: aligned.whole });
                    }
                  : undefined
              }
            >
              {showChords
                ? col.pieces.map((p, k) => (
                    // A piece followed by more of the same word gets the joining dash.
                    <span
                      key={k}
                      className={
                        k < col.pieces.length - 1 && p.text
                          ? "chunk mid-word"
                          : "chunk"
                      }
                    >
                      {p.chord !== undefined ? (
                        <ChordName
                          name={chord(p.chord)}
                          raw={p.chord}
                          onChord={onChord}
                        />
                      ) : (
                        <span className="chord chord-empty" aria-hidden>
                          {"\u00a0"}
                        </span>
                      )}
                      <span className="lyric-row">
                        <span className="lyric">{p.text}</span>
                      </span>
                    </span>
                  ))
                : col.word}
            </span>
            {alignedRows.map((k) => (
              <span key={k} className={`wx extra extra-${EXTRA_CLASS[k]}`}>
                {col.extras[k] ?? "\u00a0"}
              </span>
            ))}
          </span>
        ))}
      </div>
      {rows
        .filter((k) => aligned.whole[k])
        .map((k) => (
          <div key={k} className={`extra extra-${EXTRA_CLASS[k]}`}>
            {aligned.whole[k]}
          </div>
        ))}
    </div>
  );
}

function ChordedLyric({
  chunks,
  chord,
  onChord,
}: {
  chunks: Chunk[];
  chord: (n: string) => string;
  onChord: OnChord;
}) {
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
        const prevText = chunks[k - 1]?.text ?? "";
        const midWord =
          !!next &&
          /^\S/.test(next.text) &&
          (chunk.text ? /\S$/.test(chunk.text) && !rest : /\S$/.test(prevText));
        return (
          <span key={k}>
            <span className={midWord ? "chunk mid-word" : "chunk"}>
              <ChordName
                name={chord(chunk.chord)}
                raw={chunk.chord}
                onChord={onChord}
              />
              <span className="lyric-row">
                <span className="lyric">{first || " "}</span>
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
function ChordsOnlySection({
  index,
  looping,
  section,
  chord,
  onChord,
}: {
  index: number;
  looping: boolean;
  section: Section;
  chord: (n: string) => string;
  onChord: OnChord;
}) {
  const rows: string[][] = [];
  for (const line of section.lines) {
    const names =
      line.kind === "lyric"
        ? line.chunks.flatMap((c) => (c.chord ? [c.chord] : []))
        : line.kind === "chords"
          ? line.chords
          : [];
    if (names.length) rows.push(names);
  }
  if (!rows.length) return null;
  const folded: { chords: string[]; times: number }[] = [];
  for (const row of rows) {
    const last = folded[folded.length - 1];
    if (last && last.chords.map(chord).join(" ") === row.map(chord).join(" "))
      last.times++;
    else folded.push({ chords: row, times: 1 });
  }
  return (
    <section
      data-section={index}
      className={`sheet-section kind-${section.kind}${looping ? " looping" : ""}`}
    >
      {section.label && <h2 className="section-label">{section.label}</h2>}
      {folded.map((r, i) => (
        <p key={i} className="chord-only">
          {r.chords.map((c, j) => (
            <ChordName key={j} name={chord(c)} raw={c} onChord={onChord} />
          ))}
          {r.times > 1 && <span className="times">×{r.times}</span>}
        </p>
      ))}
    </section>
  );
}

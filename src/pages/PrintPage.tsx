import { useEffect } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, Printer } from 'lucide-react';
import ChordDiagram from '../components/ChordDiagram';
import SongSheet from '../components/SongSheet';
import { chordView } from '../lib/chordPrefs';
import { songChords } from '../lib/easier';
import { useLibrary } from '../lib/library';
import { shownExtras, songModes } from '../lib/pronounce';
import type { Song } from '../lib/song';
import { useDeviceData, type DeviceData } from '../lib/store';
import { getTuning } from '../lib/voicings';

/** A clean page to print or save as PDF: one song, or every song of a setlist. */
export default function PrintPage({ kind }: { kind: 'song' | 'setlist' }) {
  const { id = '' } = useParams();
  const data = useDeviceData();
  const { findSong } = useLibrary();
  const list = kind === 'setlist' ? data.setlists[id] : undefined;
  const songs = (kind === 'song' ? [id] : (list?.songs ?? [])).map((s) => findSong(s)).filter((s): s is Song => !!s);
  const back = kind === 'song' ? `/song/${encodeURIComponent(id)}` : `/setlist/${id}`;
  const title = kind === 'song' ? songs[0]?.meta.title : list?.name;

  useEffect(() => {
    if (!songs.length) return;
    const before = document.title;
    document.title = title ?? before;
    // Give the page a moment to draw, then open the print window.
    const t = setTimeout(() => window.print(), 400);
    return () => {
      clearTimeout(t);
      document.title = before;
    };
    // Only once, when the page opens.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  if (!songs.length) {
    return (
      <div className="page">
        <h1>Nothing to print</h1>
        <Link to={back}>Back</Link>
      </div>
    );
  }

  return (
    <div className="page print-page">
      <div className="print-controls">
        <Link to={back} className="back-link">
          <ArrowLeft size={18} aria-hidden /> Back
        </Link>
        <button className="button" onClick={() => window.print()}>
          <Printer size={18} aria-hidden /> Print or save as PDF
        </button>
        <p className="muted small">
          In the print window, pick your printer, or "Save as PDF" (on iPhone: tap Share, then Save to Files).
        </p>
      </div>
      {kind === 'setlist' && list && (
        <section className="print-cover">
          <h1>{list.name}</h1>
          <ol>
            {songs.map((s) => (
              <li key={s.id}>
                {s.meta.title} <span className="muted">· {s.meta.artist}</span>
              </li>
            ))}
          </ol>
        </section>
      )}
      {songs.map((s) => (
        <PrintSong key={s.id} song={s} data={data} />
      ))}
    </div>
  );
}

function PrintSong({ song, data }: { song: Song; data: DeviceData }) {
  const state = data.songs[song.id];
  const c = songChords(song, state);
  const m = song.meta;
  const modes = songModes(song, data);
  const tuning = getTuning(data.settings.tuning);
  const chords = [...new Set(song.chords.map(c.chord))].filter((x) => /^[A-G]/.test(x));
  const view = state?.view ?? 'chords';
  const facts = [
    c.capo ? `Capo ${c.capo} (sounds in ${c.soundsIn ?? '?'})` : undefined,
    c.t.key && `Key ${c.t.key}`,
    m.capo && !c.capo && `Capo ${m.capo}`,
    m.tempo && `${m.tempo} BPM`,
    m.time,
    m.strum && `Strum ${m.strum}`,
  ].filter(Boolean);

  return (
    <article className="print-song">
      <header>
        <h1>{m.title}</h1>
        <p className="print-sub">
          {m.artist}
          {facts.length > 0 && <> · {facts.join(' · ')}</>}
        </p>
      </header>
      {chords.length > 0 && (
        <ul className="print-chords">
          {chords.map((name) => {
            const v = chordView(name, data, song.id);
            const voicing = v?.list[v.index];
            return (
              <li key={name}>
                <span className="print-chord-name">{name}</span>
                {voicing && <ChordDiagram voicing={voicing} strings={tuning.strings} leftHanded={data.settings.leftHanded} name={name} />}
              </li>
            );
          })}
        </ul>
      )}
      <SongSheet song={song} view={view} chord={c.chord} chordFrom={c.chordFrom} extras={shownExtras(modes.pron, modes.trans)} />
    </article>
  );
}

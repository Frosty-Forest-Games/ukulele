import { ChevronDown, ChevronRight } from 'lucide-react';
import { chordView } from '../lib/chordPrefs';
import { updateSettings, useDeviceData } from '../lib/store';
import { getTuning } from '../lib/voicings';
import ChordDiagram from './ChordDiagram';

/** Every chord in the song as a small diagram, above the lyrics. Can be folded away. */
export default function ChordSection({
  chords,
  songId,
  onChord,
}: {
  chords: string[];
  songId: string;
  onChord: (name: string) => void;
}) {
  const data = useDeviceData();
  const open = data.settings.chordSectionOpen;
  const tuning = getTuning(data.settings.tuning);
  if (!chords.length) return null;

  return (
    <section className="chord-section">
      <button
        className="chord-section-toggle"
        aria-expanded={open}
        onClick={() => updateSettings({ chordSectionOpen: !open })}
      >
        {open ? <ChevronDown size={18} aria-hidden /> : <ChevronRight size={18} aria-hidden />}
        Chords in this song ({chords.length})
      </button>
      {open && (
        <ul className="chord-grid">
          {chords.map((name) => {
            const view = chordView(name, data, songId);
            const v = view?.list[view.index];
            return (
              <li key={name}>
                <button className="chord-card" onClick={() => onChord(name)} aria-label={`${name}: show chord`}>
                  <span className="chord-card-name">{name}</span>
                  {v ? (
                    <ChordDiagram voicing={v} strings={tuning.strings} leftHanded={data.settings.leftHanded} />
                  ) : (
                    <span className="muted small">no shape</span>
                  )}
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}

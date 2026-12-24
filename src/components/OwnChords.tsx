// "My own chords": the shapes the owner saved from Identify.
import { Link } from 'react-router-dom';
import { Pencil, Play, Trash2 } from 'lucide-react';
import { usualChordName } from '../lib/chordTheory';
import { askConfirm, askName } from '../lib/dialog';
import { useLibrary } from '../lib/library';
import { cleanName, deleteOwnChord, nameProblem, ownNote, ownView, renameOwnChord, shapeNotes } from '../lib/ownChords';
import { strum } from '../lib/sound';
import { getDeviceData, useDeviceData } from '../lib/store';
import { getTuning, voicingPitches } from '../lib/voicings';
import ChordDiagram from './ChordDiagram';

/** Asks for a chord name until it is one that can be used (or null when cancelled). */
export async function askOwnName(message: string, initial: string, exceptId?: string): Promise<string | null> {
  let text = initial;
  let question = message;
  for (;;) {
    const answer = await askName(question, 'Save', text, 'e.g. Spooky C');
    if (answer === null) return null;
    const problem = nameProblem(answer, getDeviceData(), exceptId);
    if (!problem) return cleanName(answer);
    question = problem;
    text = answer;
  }
}

export function OwnChordGroup() {
  const data = useDeviceData();
  const { songs } = useLibrary();
  const tuning = getTuning(data.settings.tuning);
  const list = Object.entries(data.ownChords).sort(([, a], [, b]) => a.name.localeCompare(b.name));

  const remove = async (id: string) => {
    const { name, aka = [] } = data.ownChords[id];
    const used = songs.filter((s) => s.chords.some((c) => c === name || aka.includes(c))).length;
    const warning = used
      ? ` ${used === 1 ? '1 song uses' : `${used} songs use`} it: the name stays there, but your shape will be gone.`
      : '';
    if (await askConfirm(`Delete your chord "${name}"?${warning}`, 'Delete', true)) deleteOwnChord(id);
  };

  return (
    <section aria-label="My own chords">
      <h2 className="sub-heading">My own chords{list.length > 0 && ` (${list.length})`}</h2>
      {list.length === 0 ? (
        <p className="muted small">
          Found a sound you like that isn't a standard chord? Put it in <Link to="/chords?tab=identify">Identify</Link> and
          save it here with your own name.
        </p>
      ) : (
        <>
          <p className="muted small">You can use these in any song: they are in the chord list when you edit a song.</p>
          <ul className="own-chords">
            {list.map(([id, c]) => {
              const view = ownView(c.name, data)!;
              const v = view.voicing;
              const note = ownNote(view);
              return (
                <li key={id} className="own-chord">
                  <strong className="own-chord-name">{c.name}</strong>
                  {v && <ChordDiagram voicing={v} strings={tuning.strings} leftHanded={data.settings.leftHanded} name={c.name} />}
                  <span className="muted small">
                    {shapeNotes(c.frets, c.tuning).map((n) => usualChordName(n, '')).join(' ')}
                  </span>
                  {note && <span className="muted small">{note}</span>}
                  <div className="version-actions">
                    {v && (
                      <button className="icon-button" aria-label={`Play ${c.name}`} onClick={() => strum(voicingPitches(v, tuning.id))}>
                        <Play size={18} aria-hidden />
                      </button>
                    )}
                    <button
                      className="icon-button"
                      aria-label={`Rename ${c.name}`}
                      onClick={async () => {
                        const name = await askOwnName('New name for this chord:', c.name, id);
                        if (name) renameOwnChord(id, name);
                      }}
                    >
                      <Pencil size={18} aria-hidden />
                    </button>
                    <button className="icon-button" aria-label={`Delete ${c.name}`} onClick={() => remove(id)}>
                      <Trash2 size={18} aria-hidden />
                    </button>
                  </div>
                </li>
              );
            })}
          </ul>
        </>
      )}
    </section>
  );
}

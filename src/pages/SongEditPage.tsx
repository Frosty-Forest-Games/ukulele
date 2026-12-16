// The song editor: move, add, change and delete chords, copy chords between
// verses, and change the song's details. Changes are kept on this device.
import { askConfirm } from '../lib/dialog';
import { useCallback, useEffect, useMemo, useRef, useState, type PointerEvent as ReactPointerEvent } from 'react';
import { Link, useBlocker, useNavigate, useParams } from 'react-router-dom';
import { ChevronLeft, ChevronRight, Download, Plus, Redo2, RotateCcw, Trash2, Undo2, X } from 'lucide-react';
import {
  addChord,
  addChordLine,
  changeChord,
  chordSpacing,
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
  type ELine,
  type ESection,
  type ESong,
  type History,
} from '../lib/edit';
import { isEdited, isUserSong, originalText, useLibrary } from '../lib/library';
import { parseSong, type SongMeta } from '../lib/song';
import { deleteUserSong, saveUserSong, updateSong, useDeviceData } from '../lib/store';
import ChordPicker from '../components/ChordPicker';
import RepastePanel from '../components/RepastePanel';
import LanguageField from '../components/LanguageField';

type Selected = { s: number; l: number; id: number };
type Picker =
  | { mode: 'add'; s: number; l: number; pos: number }
  | { mode: 'change'; s: number; l: number; id: number; name: string }
  | { mode: 'line'; s: number };

const LEAVE_WARNING = 'You have changes that are not saved. Leave without saving?';

/** Section name for menus: its label, or its kind ("Chorus"). */
const sectionName = (sec: ESection, i: number) =>
  sec.label || (sec.kind === 'other' ? `Part ${i + 1}` : sec.kind[0].toUpperCase() + sec.kind.slice(1));

const hasLyricChords = (sec: ESection) => sec.lines.some((l) => l.kind === 'lyric' && l.chords.length > 0);
const hasLyrics = (sec: ESection) => sec.lines.some((l) => l.kind === 'lyric');

export default function SongEditPage() {
  const { id = '' } = useParams();
  const { findSong } = useLibrary();
  const song = findSong(id);
  if (!song) {
    return (
      <div className="page">
        <h1>Song not found</h1>
        <Link to="/library">Back to the Library</Link>
      </div>
    );
  }
  // A fresh editor for each song.
  return <Editor key={song.id} id={song.id} start={toEditable(song)} />;
}

function Editor({ id, start }: { id: string; start: ESong }) {
  const data = useDeviceData();
  const navigate = useNavigate();
  const [history, setHistory] = useState<History>(() => startHistory(start));
  const [savedText] = useState(() => editableToText(start));
  const [selected, setSelected] = useState<Selected | null>(null);
  const [picker, setPicker] = useState<Picker | null>(null);
  const [tab, setTab] = useState<'chords' | 'details' | 'paste'>('chords');
  const lastTag = useRef<string | null>(null);
  const es = history.present;
  const text = useMemo(() => editableToText(es), [es]);
  const dirty = text !== savedText;
  const userSong = isUserSong(id, data);
  const steps = data.songs[id]?.transpose ?? 0;

  /** Records a change. Changes with the same tag in a row (typing in one box) undo together. */
  const apply = useCallback((next: ESong, tag: string | null = null) => {
    setHistory((h) =>
      tag && tag === lastTag.current && h.past.length ? { ...h, present: next } : record(h, next),
    );
    lastTag.current = tag;
  }, []);
  const doUndo = useCallback(() => {
    lastTag.current = null;
    setSelected(null);
    setHistory(undo);
  }, []);
  const doRedo = useCallback(() => {
    lastTag.current = null;
    setSelected(null);
    setHistory(redo);
  }, []);

  // Chords in the song, for quick picking.
  const songChords = useMemo(
    () =>
      es.sections.flatMap((s) =>
        s.lines.flatMap((l) => (l.kind === 'lyric' || l.kind === 'chords' ? l.chords.map((c) => c.name) : [])),
      ),
    [es],
  );
  const selectedLine = selected ? es.sections[selected.s]?.lines[selected.l] : undefined;
  const selectedChord = useMemo(() => {
    if (!selected) return null;
    const line = es.sections[selected.s]?.lines[selected.l];
    if (!line || (line.kind !== 'lyric' && line.kind !== 'chords')) return null;
    return line.chords.find((c) => c.id === selected.id) ?? null;
  }, [es, selected]);

  const nudge = useCallback(
    (delta: number) => {
      if (selected) apply(nudgeChord(es, selected.s, selected.l, selected.id, delta));
    },
    [apply, es, selected],
  );
  const removeSelected = useCallback(() => {
    if (!selected) return;
    apply(deleteChord(es, selected.s, selected.l, selected.id));
    setSelected(null);
  }, [apply, es, selected]);

  // Keyboard: Ctrl+Z / Ctrl+Shift+Z, arrows move the selected chord, Delete removes it, Escape lets go.
  useEffect(() => {
    if (picker) return;
    const onKey = (e: KeyboardEvent) => {
      const el = e.target as HTMLElement;
      if (el.closest('input, textarea, select')) return;
      const mod = e.ctrlKey || e.metaKey;
      if (mod && e.key.toLowerCase() === 'z') {
        e.preventDefault();
        if (e.shiftKey) doRedo();
        else doUndo();
      } else if (mod && e.key.toLowerCase() === 'y') {
        e.preventDefault();
        doRedo();
      } else if (selected && (e.key === 'ArrowLeft' || e.key === 'ArrowRight')) {
        e.preventDefault();
        nudge(e.key === 'ArrowLeft' ? -1 : 1);
      } else if (selected && (e.key === 'Delete' || e.key === 'Backspace')) {
        e.preventDefault();
        removeSelected();
      } else if (e.key === 'Escape') {
        setSelected(null);
      }
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [picker, selected, nudge, removeSelected, doUndo, doRedo]);

  // Warn before leaving with unsaved changes: Back button, swipe-back, links,
  // menu, or closing the tab. Saving, Cancel and Restore leave on purpose.
  const dirtyRef = useRef(dirty);
  dirtyRef.current = dirty;
  const leavingOnPurpose = useRef(false);
  const blocker = useBlocker(
    ({ currentLocation, nextLocation }) =>
      dirtyRef.current && !leavingOnPurpose.current && currentLocation.pathname !== nextLocation.pathname,
  );
  const asking = useRef(false);
  useEffect(() => {
    if (blocker.state !== 'blocked') {
      asking.current = false;
      return;
    }
    if (asking.current) return; // already asked about this one
    asking.current = true;
    void askConfirm(LEAVE_WARNING, 'Leave', true).then((yes) => (yes ? blocker.proceed?.() : blocker.reset?.()));
  }, [blocker]);
  useEffect(() => {
    if (!dirty) return;
    const onUnload = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener('beforeunload', onUnload);
    return () => window.removeEventListener('beforeunload', onUnload);
  }, [dirty]);

  const save = () => {
    if (userSong) {
      saveUserSong(id, text);
      updateSong(id, { edited: undefined });
    } else {
      const original = originalText(id, data);
      // Same as the song file (apart from spacing)? Then it isn't an edit.
      const same = original !== undefined && editableToText(toEditable(parseSong(original, id))) === text;
      updateSong(id, { edited: same ? undefined : text });
    }
    leavingOnPurpose.current = true;
    navigate(`/song/${encodeURIComponent(id)}`, { replace: true });
  };

  const leave = async () => {
    if (dirty && !(await askConfirm(LEAVE_WARNING, 'Leave', true))) return;
    leavingOnPurpose.current = true;
    navigate(`/song/${encodeURIComponent(id)}`, { replace: true });
  };

  const onPick = (name: string) => {
    if (!picker) return;
    if (picker.mode === 'add') {
      const r = addChord(es, picker.s, picker.l, picker.pos, name);
      apply(r.song);
      setSelected({ s: picker.s, l: picker.l, id: r.id });
    } else if (picker.mode === 'change') {
      apply(changeChord(es, picker.s, picker.l, picker.id, name));
    } else {
      const r = addChordLine(es, picker.s, name);
      apply(r.song);
      setSelected({ s: picker.s, l: es.sections[picker.s].lines.length, id: r.id });
    }
    setPicker(null);
  };

  const closePicker = useCallback(() => setPicker(null), []);

  return (
    <div className={selectedChord ? 'page edit-page has-actions' : 'page edit-page'}>
      <div className="edit-top" role="toolbar" aria-label="Editor">
        <button className="chip-button" onClick={leave}>
          <X size={18} aria-hidden /> {dirty ? 'Cancel' : 'Back'}
        </button>
        <span className="edit-top-gap" />
        <button className="icon-button" aria-label="Undo" disabled={!history.past.length} onClick={doUndo}>
          <Undo2 size={20} aria-hidden />
        </button>
        <button className="icon-button" aria-label="Redo" disabled={!history.future.length} onClick={doRedo}>
          <Redo2 size={20} aria-hidden />
        </button>
        <button className="button" disabled={!dirty} onClick={save}>
          Save
        </button>
      </div>

      <h1 className="edit-title">Edit: {es.meta.title || 'Untitled'}</h1>

      <div className="chip-row" role="tablist" aria-label="What to edit">
        <button role="tab" className="chip" aria-selected={tab === 'chords'} onClick={() => setTab('chords')}>
          Chords
        </button>
        <button role="tab" className="chip" aria-selected={tab === 'details'} onClick={() => {
            setTab('details');
            setSelected(null);
          }}>
          Song details
        </button>
        <button role="tab" className="chip" aria-selected={tab === 'paste'} onClick={() => {
            setTab('paste');
            setSelected(null);
          }}>
          Paste again
        </button>
      </div>

      {tab === 'chords' ? (
        <>
          <p className="muted small edit-help">
            Tap a letter to add a chord above it. Tap a chord to pick it, then tap a letter to move it there (or drag
            it, or use ◀ ▶).
            {steps !== 0 && ' Chords are shown in the song’s original key; your transpose setting still works when you play.'}
          </p>
          <div className="edit-sheet">
            {es.sections.map((sec, s) => (
              <EditSection
                key={s}
                es={es}
                sec={sec}
                s={s}
                selected={selected}
                onSelect={setSelected}
                onAddAt={(l, pos) => setPicker({ mode: 'add', s, l, pos })}
                onMove={(l, chordId, pos) => apply(moveChord(es, s, l, chordId, pos))}
                onCopyFrom={async (from) => {
                  if (hasLyricChords(sec) && !(await askConfirm(`Replace the chords in ${sectionName(sec, s)}?`, 'Replace')))
                    return;
                  apply(copyChords(es, from, s));
                  setSelected(null);
                }}
                onAddLine={() => setPicker({ mode: 'line', s })}
              />
            ))}
          </div>
        </>
      ) : tab === 'details' ? (
        <Details meta={es.meta} onChange={(patch, tag) => apply(setMeta(es, patch), tag)} />
      ) : (
        <RepastePanel
          current={parseSong(text, id)}
          currentText={text}
          onUse={(newText) => {
            lastTag.current = null;
            apply(toEditable(parseSong(newText, id)));
            setTab('chords');
            window.scrollTo(0, 0);
          }}
        />
      )}

      <section className="edit-more">
        <h2>More</h2>
        <div className="edit-more-buttons">
          <button className="chip-button" onClick={() => downloadSong(id, text)}>
            <Download size={16} aria-hidden /> Download song file
          </button>
          {!userSong && isEdited(id, data) && (
            <button
              className="chip-button"
              onClick={async () => {
                const yes = await askConfirm(
                  'Go back to the song as it was first added? Your chord and detail changes are removed.',
                  'Restore original',
                  true,
                );
                if (!yes) return;
                updateSong(id, { edited: undefined });
                leavingOnPurpose.current = true;
                navigate(`/song/${encodeURIComponent(id)}`, { replace: true });
              }}
            >
              <RotateCcw size={16} aria-hidden /> Restore original
            </button>
          )}
          {userSong && (
            <button
              className="chip-button danger"
              onClick={async () => {
                if (!(await askConfirm(`Delete "${es.meta.title}"? This can't be undone.`, 'Delete', true))) return;
                leavingOnPurpose.current = true;
                deleteUserSong(id);
                navigate('/library', { replace: true });
              }}
            >
              <Trash2 size={16} aria-hidden /> Delete song
            </button>
          )}
        </div>
        <p className="muted small">
          Tap Save to keep your changes. With sync on, they show up on your other devices too.
        </p>
      </section>

      {selectedChord && selected && !picker && (
        <div className="edit-panel">
          {selectedLine?.kind === 'lyric' && (
            <ZoomStrip
              line={selectedLine}
              chordId={selected.id}
              onPlace={(pos) => apply(moveChord(es, selected.s, selected.l, selected.id, pos))}
            />
          )}
        <div className="edit-actions" role="toolbar" aria-label={`Chord ${selectedChord.name}`}>
          <strong className="edit-actions-name">{selectedChord.name}</strong>
          <button className="icon-button" aria-label="Move chord left" onClick={() => nudge(-1)}>
            <ChevronLeft size={22} aria-hidden />
          </button>
          <button className="icon-button" aria-label="Move chord right" onClick={() => nudge(1)}>
            <ChevronRight size={22} aria-hidden />
          </button>
          <button
            className="chip-button"
            onClick={() => setPicker({ mode: 'change', ...selected, name: selectedChord.name })}
          >
            Change
          </button>
          <button className="icon-button" aria-label="Delete chord" onClick={removeSelected}>
            <Trash2 size={20} aria-hidden />
          </button>
          <button className="chip-button" onClick={() => setSelected(null)}>
            Done
          </button>
        </div>
        </div>
      )}

      {picker && (
        <ChordPicker
          title={picker.mode === 'change' ? 'Change chord' : 'Add a chord'}
          initial={picker.mode === 'change' ? picker.name : undefined}
          songChords={songChords}
          onPick={onPick}
          onDelete={
            picker.mode === 'change'
              ? () => {
                  apply(deleteChord(es, picker.s, picker.l, picker.id));
                  setSelected(null);
                  setPicker(null);
                }
              : undefined
          }
          onClose={closePicker}
        />
      )}
    </div>
  );
}

function downloadSong(id: string, text: string) {
  const url = URL.createObjectURL(new Blob([text], { type: 'text/plain;charset=utf-8' }));
  const a = document.createElement('a');
  a.href = url;
  a.download = `${id}.cho`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

// ---------- One section ----------

function EditSection({
  es,
  sec,
  s,
  selected,
  onSelect,
  onAddAt,
  onMove,
  onCopyFrom,
  onAddLine,
}: {
  es: ESong;
  sec: ESection;
  s: number;
  selected: Selected | null;
  onSelect: (sel: Selected | null) => void;
  onAddAt: (l: number, pos: number) => void;
  onMove: (l: number, id: number, pos: number) => void;
  onCopyFrom: (from: number) => void;
  onAddLine: () => void;
}) {
  const sources = es.sections
    .map((other, i) => ({ other, i }))
    .filter(({ other, i }) => i !== s && hasLyricChords(other));
  const name = sectionName(sec, s);

  return (
    <section className={`edit-section kind-${sec.kind}`} aria-label={name}>
      <div className="edit-section-head">
        <h2 className="section-label">{name}</h2>
        {hasLyrics(sec) && sources.length > 0 && (
          <select
            className="small-select"
            aria-label={`Copy chords into ${name}`}
            value=""
            onChange={(e) => e.target.value !== '' && onCopyFrom(Number(e.target.value))}
          >
            <option value="">Copy chords from…</option>
            {sources.map(({ other, i }) => (
              <option key={i} value={i}>
                {sectionName(other, i)}
              </option>
            ))}
          </select>
        )}
        <button className="chip-button small-chip" onClick={onAddLine}>
          <Plus size={14} aria-hidden /> Chord line
        </button>
      </div>
      {sec.lines.map((line, l) => (
        <EditLine
          key={l}
          line={line}
          s={s}
          l={l}
          selectedId={selected && selected.s === s && selected.l === l ? selected.id : null}
          anySelected={!!selected}
          onSelect={onSelect}
          onAddAt={(pos) => onAddAt(l, pos)}
          onMove={(id, pos) => onMove(l, id, pos)}
          movingFrom={selected && (selected.s !== s || selected.l !== l) ? selected : null}
        />
      ))}
      {!sec.lines.length && <p className="muted small">(empty)</p>}
    </section>
  );
}

// ---------- One line ----------

interface Drag {
  id: number;
  pointerId: number;
  x: number;
  y: number;
  moved: boolean;
  pos: number | null;
}

function EditLine({
  line,
  s,
  l,
  selectedId,
  anySelected,
  onSelect,
  onAddAt,
  onMove,
  movingFrom,
}: {
  line: ELine;
  s: number;
  l: number;
  selectedId: number | null;
  anySelected: boolean;
  onSelect: (sel: Selected | null) => void;
  onAddAt: (pos: number) => void;
  onMove: (id: number, pos: number) => void;
  movingFrom: Selected | null;
}) {
  const drag = useRef<Drag | null>(null);
  const suppressClick = useRef(false);
  const [dragPos, setDragPos] = useState<{ id: number; pos: number } | null>(null);
  const lineRef = useRef<HTMLDivElement>(null);

  if (line.kind === 'comment') return <p className="sheet-comment">{line.text}</p>;
  if (line.kind === 'tab') return <pre className="tab">{line.text}</pre>;

  const chordButton = (c: { id: number; name: string }, extra?: Record<string, unknown>) => (
    <button
      key={c.id}
      type="button"
      className={c.id === selectedId ? 'ed-chord selected' : 'ed-chord'}
      aria-pressed={c.id === selectedId}
      aria-label={`Chord ${c.name}`}
      onClick={(e) => {
        e.stopPropagation();
        if (suppressClick.current) {
          suppressClick.current = false;
          return;
        }
        onSelect(c.id === selectedId ? null : { s, l, id: c.id });
      }}
      {...extra}
    >
      {c.name}
    </button>
  );

  if (line.kind === 'chords') {
    return (
      <div className="ed-chordline">
        {line.chords.map((c) => chordButton(c))}
        <button className="ed-add" aria-label="Add a chord to this line" onClick={() => onAddAt(0)}>
          <Plus size={16} aria-hidden />
        </button>
      </div>
    );
  }

  // Lyric line: one cell per letter, plus one after the last letter.
  const chordsAt = new Map<number, { id: number; name: string }[]>();
  for (const c of line.chords) {
    const pos = dragPos && dragPos.id === c.id ? dragPos.pos : c.pos;
    chordsAt.set(pos, [...(chordsAt.get(pos) ?? []), c]);
  }

  const tapLetter = (pos: number) => {
    if (selectedId !== null) {
      onMove(selectedId, pos);
      onSelect(null);
    } else if (movingFrom) {
      // A chord on another line is picked: let go of it instead of adding.
      onSelect(null);
    } else if (!anySelected) {
      onAddAt(pos);
    }
  };

  const posAt = (x: number, y: number): number | null => {
    for (const el of document.elementsFromPoint(x, y)) {
      if ((el as HTMLElement).closest?.('.ed-chords')) continue; // a chord label, not a letter
      const cell = (el as HTMLElement).closest?.('[data-pos]') as HTMLElement | null;
      if (cell && lineRef.current?.contains(cell)) return Number(cell.dataset.pos);
    }
    // Pointer above or below the line: use the nearest cell in this line by x.
    let best: { pos: number; d: number } | null = null;
    lineRef.current?.querySelectorAll<HTMLElement>('[data-pos]').forEach((cell) => {
      const r = cell.getBoundingClientRect();
      const d = Math.abs(r.left + r.width / 2 - x) + Math.abs(r.top + r.height / 2 - y) / 4;
      if (!best || d < best.d) best = { pos: Number(cell.dataset.pos), d };
    });
    return best ? (best as { pos: number }).pos : null;
  };

  const dragHandlers = (id: number) => ({
    onPointerDown: (e: ReactPointerEvent<HTMLButtonElement>) => {
      if (e.button !== 0) return;
      const d: Drag = { id, pointerId: e.pointerId, x: e.clientX, y: e.clientY, moved: false, pos: null };
      drag.current = d;
      // Follow the finger on the whole page: the chord's button is redrawn as it moves.
      const move = (ev: PointerEvent) => {
        if (ev.pointerId !== d.pointerId) return;
        if (!d.moved && Math.hypot(ev.clientX - d.x, ev.clientY - d.y) < 8) return;
        d.moved = true;
        ev.preventDefault();
        const pos = posAt(ev.clientX, ev.clientY);
        if (pos !== null && pos !== d.pos) {
          d.pos = pos;
          setDragPos({ id, pos });
        }
      };
      const end = (ev: PointerEvent) => {
        if (ev.pointerId !== d.pointerId) return;
        window.removeEventListener('pointermove', move);
        window.removeEventListener('pointerup', end);
        window.removeEventListener('pointercancel', end);
        drag.current = null;
        setDragPos(null);
        if (!d.moved) return;
        suppressClick.current = true;
        setTimeout(() => (suppressClick.current = false), 0);
        if (ev.type === 'pointerup' && d.pos !== null) {
          onMove(id, d.pos);
          onSelect({ s, l, id });
        }
      };
      window.addEventListener('pointermove', move, { passive: false });
      window.addEventListener('pointerup', end);
      window.addEventListener('pointercancel', end);
    },
  });

  const spacing = chordSpacing([...chordsAt].flatMap(([pos, cs]) => cs.map((c) => ({ pos, name: c.name }))));
  const cells: React.ReactNode[] = [];
  // Words stay together when a long line wraps; spaces are where it may break.
  const tokens = [...line.text.matchAll(/\S+|\s+/g)];
  const cell = (pos: number, ch: string, end = false) => (
    <span
      key={pos}
      className={end ? 'ed-cell ed-end' : 'ed-cell'}
      data-pos={pos}
      style={spacing.has(pos) ? { marginLeft: `${spacing.get(pos)}ch` } : undefined}
    >
      <span className="ed-chords">{(chordsAt.get(pos) ?? []).map((c) => chordButton(c, dragHandlers(c.id)))}</span>
      <span
        className="ed-letter"
        onClick={() => tapLetter(pos)}
        aria-hidden={end || ch === ' ' ? true : undefined}
      >
        {ch === ' ' || ch === '\t' ? ' ' : ch}
      </span>
    </span>
  );
  for (const t of tokens) {
    const start = t.index!;
    const letters = [...t[0]].map((ch, i) => cell(start + i, ch));
    if (/\S/.test(t[0])) {
      cells.push(
        <span key={`w${start}`} className="ed-word">
          {letters}
        </span>,
      );
    } else cells.push(...letters);
  }
  cells.push(cell(line.text.length, ' ', true));

  return (
    <div ref={lineRef} className={selectedId !== null ? 'ed-line has-selected' : 'ed-line'}>
      {cells}
    </div>
  );
}

// ---------- Zoomed line for placing a chord exactly ----------

/** The picked chord's line with big letters: tap one to put the chord there. */
function ZoomStrip({
  line,
  chordId,
  onPlace,
}: {
  line: Extract<ELine, { kind: 'lyric' }>;
  chordId: number;
  onPlace: (pos: number) => void;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const chord = line.chords.find((c) => c.id === chordId);
  const pos = chord?.pos ?? 0;
  // Keep the chord in the middle of the strip.
  useEffect(() => {
    const strip = ref.current;
    const cell = strip?.querySelector<HTMLElement>(`[data-zpos="${pos}"]`);
    if (strip && cell) strip.scrollLeft = cell.offsetLeft - strip.clientWidth / 2 + cell.offsetWidth / 2;
  }, [pos, chordId]);
  if (!chord) return null;
  const others = new Map<number, string[]>();
  for (const c of line.chords) if (c.id !== chordId) others.set(c.pos, [...(others.get(c.pos) ?? []), c.name]);
  const letters = [...line.text, ''];
  return (
    <div ref={ref} className="zoom-strip" role="group" aria-label="Tap a letter to put the chord there">
      {letters.map((ch, i) => (
        <span key={i} className="zoom-cell" data-zpos={i}>
          <span className="zoom-chord">
            {i === pos ? <strong className="zoom-mine">{chord.name}</strong> : others.get(i)?.join(' ')}
          </span>
          <button
            type="button"
            className={i === pos ? 'zoom-letter here' : 'zoom-letter'}
            aria-label={ch.trim() ? `Put ${chord.name} on "${ch}" (letter ${i + 1})` : `Put ${chord.name} at letter ${i + 1}`}
            aria-pressed={i === pos}
            onClick={() => onPlace(i)}
          >
            {ch === '' ? '⏎' : ch.trim() ? ch : '·'}
          </button>
        </span>
      ))}
    </div>
  );
}

// ---------- Song details ----------

function Details({ meta, onChange }: { meta: SongMeta; onChange: (patch: Partial<SongMeta>, tag: string) => void }) {
  const { artists } = useLibrary();
  const text = (field: keyof SongMeta, label: string, opts: { placeholder?: string; type?: string; help?: string } = {}) => (
    <label className="field">
      <span>{label}</span>
      <input
        type={opts.type ?? 'text'}
        value={(meta[field] as string | number | undefined) ?? ''}
        placeholder={opts.placeholder}
        list={field === 'artist' ? 'artist-names' : undefined}
        onChange={(e) => {
          const v = e.target.value;
          if (opts.type === 'number') onChange({ [field]: v === '' ? undefined : Math.max(0, Number(v)) }, field);
          else onChange({ [field]: field === 'title' || field === 'artist' ? v : v.trim() ? v : undefined }, field);
        }}
      />
      {opts.help && <small className="muted">{opts.help}</small>}
    </label>
  );

  return (
    <div className="details-form">
      {text('title', 'Title')}
      {text('artist', 'Artist')}
      <datalist id="artist-names">
        {artists.map((a) => (
          <option key={a.name} value={a.name} />
        ))}
      </datalist>
      <label className="field">
        <span>Language</span>
        <LanguageField value={meta.language} onChange={(language) => onChange({ language }, 'language')} />
      </label>
      {text('key', 'Key', { placeholder: 'e.g. Am', help: 'Leave empty to guess it from the first chord.' })}
      {text('capo', 'Capo (fret)', { type: 'number' })}
      {text('tempo', 'Tempo (beats per minute)', { type: 'number' })}
      {text('time', 'Time signature', { placeholder: 'e.g. 3/4' })}
      {text('strum', 'Strumming pattern', { placeholder: 'e.g. D DU UDU' })}
      <label className="field">
        <span>Difficulty</span>
        <select
          value={meta.difficulty ?? ''}
          onChange={(e) => onChange({ difficulty: e.target.value ? Number(e.target.value) : undefined }, 'difficulty')}
        >
          <option value="">Not set</option>
          {[1, 2, 3, 4, 5].map((n) => (
            <option key={n} value={n}>
              {n} – {['very easy', 'easy', 'medium', 'hard', 'very hard'][n - 1]}
            </option>
          ))}
        </select>
      </label>
      <TagsField tags={meta.tags} onChange={(tags) => onChange({ tags }, 'tags')} />
      {text('spotify', 'Spotify link', { type: 'url', placeholder: 'https://open.spotify.com/track/…' })}
      {text('youtube', 'YouTube link', { type: 'url', placeholder: 'https://youtube.com/…' })}
    </div>
  );
}

const parseTags = (s: string) => [...new Set(s.split(',').map((t) => t.trim().toLowerCase()).filter(Boolean))];

function TagsField({ tags, onChange }: { tags: string[]; onChange: (tags: string[]) => void }) {
  const [raw, setRaw] = useState(tags.join(', '));
  // Undo/redo changed the tags: show them.
  useEffect(() => {
    setRaw((r) => (parseTags(r).join(',') === tags.join(',') ? r : tags.join(', ')));
  }, [tags]);
  return (
    <label className="field">
      <span>Tags</span>
      <input
        type="text"
        value={raw}
        placeholder="e.g. folk, campfire"
        autoCapitalize="off"
        onChange={(e) => {
          setRaw(e.target.value);
          onChange(parseTags(e.target.value));
        }}
      />
      <small className="muted">Separate tags with commas.</small>
    </label>
  );
}

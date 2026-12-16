import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  Maximize2,
  Timer,
  Star,
  Printer,
  WandSparkles,
  Hourglass,
  Square,
  Heart,
  Moon,
  Pencil,
  Pause,
  Play,
  RotateCcw,
  ScrollText,
  Sun,
  X,
} from 'lucide-react';
import { artistPath, isEdited, isUserSong, useLibrary } from '../lib/library';
import { formatShift, nextShift, transposer } from '../lib/chords';
import {
  DEFAULT_SCROLL_SPEED,
  getDeviceData,
  STATUSES,
  statusOf,
  updateSettings,
  updateSong,
  useDeviceData,
  type PronMode,
  type Status,
  type TransMode,
  type ViewMode,
} from '../lib/store';
import SetlistBar from '../components/SetlistBar';
import SetlistMenuButton from '../components/SetlistMenuButton';
import EasierPanel from '../components/EasierPanel';
import { simplifyChord } from '../lib/easier';
import { loopChoices } from '../lib/loop';
import { useAutoScroll } from '../lib/useAutoScroll';
import { hasTabs } from '../lib/search';
import { useIsDark } from '../lib/theme';
import { DifficultyDots, LanguageBadge } from '../components/SongBits';
import SongSheet, { type TappedWord } from '../components/SongSheet';
import WordPopup from '../components/WordPopup';
import PerformanceView from '../components/PerformanceView';
import MetronomePanel from '../components/MetronomePanel';
import FloatingMetronome from '../components/FloatingMetronome';
import { beatsFromTime } from '../lib/metronome';
import { formatDuration, songTotals, usePracticeTimer } from '../lib/practiceLog';
import ReviewButtons from '../components/ReviewButtons';
import { reviewDueAt } from '../lib/practice';
import { PRON_SHORT, TRANS_SHORT, nextPron, shownExtras, songModes } from '../lib/pronounce';
import ChordSection from '../components/ChordSection';
import ChordHoverCard from '../components/ChordHoverCard';
import ChordPopup from '../components/ChordPopup';
import SpotifyButton from '../components/SpotifyButton';

const TEXT_MIN = 0.8;
const TEXT_MAX = 2.2;
const TEXT_STEP = 0.1;

const VIEWS: { value: ViewMode; label: string }[] = [
  { value: 'chords', label: 'Chords + lyrics' },
  { value: 'tabs', label: 'Chords + tabs' },
  { value: 'lyrics', label: 'Lyrics only' },
  { value: 'chords-only', label: 'Chords only' },
];

export default function SongPage() {
  const { id = '' } = useParams();
  const { findSong } = useLibrary();
  const song = findSong(id);
  const songId = song?.id;
  const data = useDeviceData();
  const navigate = useNavigate();
  const location = useLocation();
  const state = data.songs[id];
  const settings = data.settings;
  const isDark = useIsDark(settings.theme);

  const steps = state?.transpose ?? 0;
  const songHasTabs = !!song && hasTabs(song);
  const savedView = state?.view ?? 'chords';
  const view = savedView === 'tabs' && !songHasTabs ? 'chords' : savedView;
  const speed = state?.scrollSpeed ?? DEFAULT_SCROLL_SPEED;
  const [scrollMode, setScrollMode] = useState(false);
  const [playing, setPlaying] = useState(false);
  const [popupChord, setPopupChord] = useState<string | null>(null);
  const closePopup = useCallback(() => setPopupChord(null), []);
  const [word, setWord] = useState<TappedWord | null>(null);
  const [performing, setPerforming] = useState(false);
  const [showEasier, setShowEasier] = useState(false);
  const [showMetronome, setShowMetronome] = useState(false);
  const timer = usePracticeTimer(id);
  const stopTimer = timer.stop;
  // Whether the metronome controls are on screen; when not, a floating control shows.
  const metronomeRef = useRef<HTMLDivElement>(null);
  const [metronomeInView, setMetronomeInView] = useState(true);
  useEffect(() => {
    const el = metronomeRef.current;
    if (!showMetronome || !el) return;
    const io = new IntersectionObserver(([e]) => setMetronomeInView(e.isIntersecting), {
      // The sticky toolbar covers the top of the page.
      rootMargin: '-120px 0px 0px 0px',
    });
    io.observe(el);
    return () => io.disconnect();
  }, [showMetronome]);
  const stopPerforming = useCallback(() => setPerforming(false), []);
  const closeWord = useCallback(() => setWord(null), []);
  // Whether a refresh review was due when the song was opened (stays until you leave).
  const [reviewOpen, setReviewOpen] = useState(false);
  useEffect(() => {
    const due = reviewDueAt(getDeviceData().songs[songId ?? '']);
    setReviewOpen(due !== null && due <= Date.now());
  }, [songId]);
  const modes = useMemo(() => (song ? songModes(song, data) : null), [song, data]);

  // P cycles the pronunciation switch.
  useEffect(() => {
    if (!songId || !modes || modes.pronChoices.length < 2) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key.toLowerCase() !== 'p' || e.ctrlKey || e.metaKey || e.altKey) return;
      if ((e.target as HTMLElement).closest('input, textarea, select, [contenteditable]')) return;
      updateSong(songId, { pron: nextPron(modes.pron, modes.pronChoices) });
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [songId, modes]);

  // Coming from the previous song of a setlist while it was scrolling: keep scrolling.
  const keepScrolling = !!(location.state as { scroll?: boolean } | null)?.scroll;
  useEffect(() => {
    if (songId) {
      // A song with "my key" always opens in it.
      const mine = getDeviceData().songs[songId]?.myKey;
      updateSong(songId, mine !== undefined ? { lastOpened: Date.now(), transpose: mine, capo: undefined } : { lastOpened: Date.now() });
    }
    setScrollMode(keepScrolling);
    setPlaying(keepScrolling);
    setPopupChord(null);
    setWord(null);
    setPerforming(false);
    setShowMetronome(false);
    setShowEasier(false);
    setLoop(null);
    stopTimer();
    // Only when the song changes; keepScrolling is read at that moment.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [songId, stopTimer]);

  const t = useMemo(
    () => (song ? transposer(song.meta.key, song.chords, steps) : null),
    [song, steps],
  );
  const stop = useCallback(() => setPlaying(false), []);
  const easy = !!state?.easy;
  const capo = state?.capo ?? 0;
  // A chord as shown: in the current key, and simpler when Easy chords is on.
  const chordFn = useMemo(
    () => (raw: string) => (t ? (easy ? simplifyChord(t.chord(raw)) : t.chord(raw)) : raw),
    [t, easy],
  );
  // For a simplified chord: the chord it stands in for.
  const chordFrom = useMemo(
    () => (raw: string) => {
      if (!t || !easy) return undefined;
      const full = t.chord(raw);
      return simplifyChord(full) !== full ? full : undefined;
    },
    [t, easy],
  );
  // Every chord in the song, in the current key, each once.
  const shownChords = useMemo(
    () => (song ? [...new Set(song.chords.map(chordFn))].filter((c) => /^[A-G]/.test(c)) : []),
    [song, chordFn],
  );
  const [loop, setLoop] = useState<number | null>(null);
  const sheetRef = useRef<HTMLDivElement>(null);
  const getLoop = useCallback(
    () => (loop === null ? null : sheetRef.current?.querySelector<HTMLElement>(`[data-section="${loop}"]`) ?? null),
    [loop],
  );
  useAutoScroll(playing, speed, stop, getLoop);

  if (!song || !t) {
    return (
      <div className="page">
        <h1>Song not found</h1>
        <Link to="/library">Back to the Library</Link>
      </div>
    );
  }

  const m = song.meta;
  const setId = new URLSearchParams(location.search).get('set');
  const practised = songTotals(data.log).get(song.id) ?? 0;
  const loops = loopChoices(song, view);
  const textSize = settings.textSize;
  const setText = (v: number) =>
    updateSettings({ textSize: Math.round(Math.min(TEXT_MAX, Math.max(TEXT_MIN, v)) * 10) / 10 });
  const setSteps = (v: number) => updateSong(song.id, { transpose: v });

  const myKey = state?.myKey;
  const atMyKey = myKey !== undefined && steps === myKey;
  const keyText = t.key
    ? atMyKey && steps
      ? `Key ${t.key} · my key (original ${t.originalKey})`
      : steps && t.originalKey
      ? `Key ${t.key} (from ${t.originalKey})`
      : `Key ${t.key}${t.keyIsGuess ? ' (guessed)' : ''}`
    : undefined;
  const soundsIn = capo ? transposer(m.key, song.chords, steps + capo).key : undefined;
  const facts = [
    capo ? `Capo ${capo} · shapes in ${t.key ?? '?'} · sounds in ${soundsIn ?? '?'}` : keyText,
    m.capo && `Capo ${m.capo}`,
    m.tempo && `${m.tempo} BPM`,
    m.time,
    m.strum && `Strum ${m.strum}`,
  ].filter(Boolean);

  return (
    <div className="page song-page">
      <button
        className="back-link"
        onClick={() => (location.key !== 'default' ? navigate(-1) : navigate('/library'))}
      >
        <ArrowLeft size={18} aria-hidden /> Back
      </button>

      {setId && <SetlistBar setId={setId} songId={song.id} scrolling={scrollMode} />}

      <header className="song-header">
        <h1 className="song-heading">{m.title}</h1>
        <p className="song-sub">
          <Link to={artistPath(m.artist)} className="artist-link">
            {m.artist}
          </Link>
          <LanguageBadge code={m.language} />
          <DifficultyDots level={m.difficulty} />
        </p>
        {facts.length > 0 && (
          <p className="muted song-facts" title={t.keyIsGuess ? 'Guessed from the first chord' : undefined}>
            {facts.join(' · ')}
          </p>
        )}
        {practised > 0 && <p className="muted small song-origin">Practiced {formatDuration(practised)} in all</p>}
        {(isEdited(song.id, data) || isUserSong(song.id, data)) && (
          <p className="muted small song-origin">
            {isUserSong(song.id, data) ? 'Added in the app' : 'Edited in the app'}
          </p>
        )}
        <div className="song-actions">
          <label className="status-select">
            <span className="visually-hidden">Status</span>
            <select
              value={statusOf(state)}
              onChange={(e) => updateSong(song.id, { status: e.target.value as Status })}
              aria-label="Status"
            >
              {STATUSES.map((s) => (
                <option key={s.value} value={s.value}>
                  {s.label}
                </option>
              ))}
            </select>
          </label>
          <button
            className={state?.favorite ? 'icon-button fav on' : 'icon-button fav'}
            aria-pressed={!!state?.favorite}
            aria-label={state?.favorite ? 'Remove from Favorites' : 'Add to Favorites'}
            onClick={() => updateSong(song.id, { favorite: !state?.favorite })}
          >
            <Heart size={22} aria-hidden fill={state?.favorite ? 'currentColor' : 'none'} />
          </button>
          <SpotifyButton url={m.spotify} search={`${m.title} ${m.artist}`} />
          <SetlistMenuButton songId={song.id} />
          <Link className="chip-button" to={`/song/${encodeURIComponent(song.id)}/print`}>
            <Printer size={16} aria-hidden /> Print
          </Link>
          <Link className="chip-button" to={`/song/${encodeURIComponent(song.id)}/edit`}>
            <Pencil size={16} aria-hidden /> Edit
          </Link>
          {m.youtube && (
            <a className="chip-button" href={m.youtube} target="_blank" rel="noopener noreferrer">
              YouTube
            </a>
          )}
        </div>
      </header>

      {reviewOpen && (
        <div className="review-banner">
          <span>Time for a refresh: can you still play this one?</span>
          <ReviewButtons id={song.id} />
        </div>
      )}

      <div className="toolbar" role="toolbar" aria-label="Song tools">
        <div className="tool-group" aria-label="Text size">
          <button
            className="icon-button"
            aria-label="Smaller text"
            disabled={textSize <= TEXT_MIN}
            onClick={() => setText(textSize - TEXT_STEP)}
          >
            <span className="text-a small-a">A</span>
          </button>
          <button
            className="icon-button"
            aria-label="Bigger text"
            disabled={textSize >= TEXT_MAX}
            onClick={() => setText(textSize + TEXT_STEP)}
          >
            <span className="text-a">A</span>
          </button>
        </div>

        <div className="tool-group" aria-label="Transpose">
          <button
            className="icon-button half-step"
            aria-label="Transpose down a half-step"
            title="Down half a tone"
            onClick={() => setSteps(nextShift(steps, -1))}
          >
            −½
          </button>
          <span className="shift" aria-live="polite" title="Each tap moves the song half a tone (one fret)">
            <span className="shift-key">{t.key ?? 'Key'}</span>{' '}
            <span className="shift-label" data-testid="shift">{formatShift(steps)}</span>
          </span>
          <button
            className="icon-button half-step"
            aria-label="Transpose up a half-step"
            title="Up half a tone"
            onClick={() => setSteps(nextShift(steps, 1))}
          >
            +½
          </button>
          <button
            className={easy || capo || showEasier ? 'chip-button active' : 'chip-button'}
            aria-expanded={showEasier}
            onClick={() => setShowEasier(!showEasier)}
          >
            <WandSparkles size={16} aria-hidden /> Easier
          </button>
          {(steps !== 0 || myKey !== undefined) && (
            <button
              className={atMyKey ? 'chip-button active' : 'chip-button'}
              aria-pressed={atMyKey}
              title={atMyKey ? 'This is your key for this song. Tap to stop using it.' : 'Keep this key as the main version of the song'}
              onClick={() => updateSong(song.id, { myKey: atMyKey ? undefined : steps })}
            >
              <Star size={16} aria-hidden fill={atMyKey ? 'currentColor' : 'none'} /> My key
            </button>
          )}
          {myKey !== undefined && !atMyKey && (
            <button
              className="icon-button"
              aria-label={`Back to my key (${transposer(m.key, song.chords, myKey).key ?? ''})`}
              title="Back to my key"
              onClick={() => updateSong(song.id, { transpose: myKey, capo: undefined })}
            >
              <Star size={18} aria-hidden />
            </button>
          )}
          {(steps !== 0 || capo > 0) && (
            <button
              className="icon-button"
              aria-label="Back to the original key"
              title="Back to the original key"
              onClick={() => updateSong(song.id, { transpose: 0, capo: undefined })}
            >
              <RotateCcw size={18} aria-hidden />
            </button>
          )}
        </div>

        <div className="tool-group">
          <select
            aria-label="View"
            value={view}
            onChange={(e) => updateSong(song.id, { view: e.target.value as ViewMode })}
          >
            {VIEWS.filter((v) => v.value !== 'tabs' || songHasTabs).map((v) => (
              <option key={v.value} value={v.value}>
                {v.label}
              </option>
            ))}
          </select>
        </div>

        <div className="tool-group" aria-label="Practice timer">
          {timer.running ? (
            <button className="chip-button active" onClick={timer.stop} aria-label="Stop practice timer">
              <Square size={14} aria-hidden fill="currentColor" />
              <span data-testid="practice-elapsed">
                {Math.floor(timer.elapsed / 60)}:{String(timer.elapsed % 60).padStart(2, '0')}
              </span>
            </button>
          ) : (
            <button className="chip-button" onClick={timer.start} title="Time your practice">
              <Hourglass size={16} aria-hidden /> Practice
            </button>
          )}
        </div>

        {modes && (modes.pronChoices.length > 1 || modes.transChoices.length > 1) && (
          <div className="tool-group" aria-label="Pronunciation and translation">
            {modes.pronChoices.length > 1 && (
              <select
                aria-label="Pronunciation"
                title="Pronunciation (press P to switch)"
                value={modes.pron}
                onChange={(e) => updateSong(song.id, { pron: e.target.value as PronMode })}
              >
                {modes.pronChoices.map((c) => (
                  <option key={c} value={c}>
                    Say: {PRON_SHORT[c]}
                  </option>
                ))}
              </select>
            )}
            {modes.transChoices.length > 1 && (
              <select
                aria-label="Translation"
                value={modes.trans}
                onChange={(e) => updateSong(song.id, { trans: e.target.value as TransMode })}
              >
                {modes.transChoices.map((c) => (
                  <option key={c} value={c}>
                    Meaning: {TRANS_SHORT[c]}
                  </option>
                ))}
              </select>
            )}
          </div>
        )}

        <div className="tool-group" aria-label="Auto-scroll">
          {scrollMode ? (
            <>
              <button
                className="icon-button active"
                aria-label={playing ? 'Pause scrolling' : 'Resume scrolling'}
                onClick={() => setPlaying(!playing)}
              >
                {playing ? <Pause size={18} aria-hidden /> : <Play size={18} aria-hidden />}
              </button>
              <input
                type="range"
                min={1}
                max={20}
                value={speed}
                aria-label="Scroll speed"
                onChange={(e) => updateSong(song.id, { scrollSpeed: Number(e.target.value) })}
              />
              {loops.length > 1 && (
                <select
                  aria-label="Loop a section"
                  value={loop ?? ''}
                  onChange={(e) => {
                    setLoop(e.target.value === '' ? null : Number(e.target.value));
                    setPlaying(true);
                  }}
                >
                  <option value="">Loop off</option>
                  {loops.map((c) => (
                    <option key={c.index} value={c.index}>
                      ↻ {c.name}
                    </option>
                  ))}
                </select>
              )}
              <button
                className="icon-button"
                aria-label="Turn off auto-scroll"
                onClick={() => {
                  setPlaying(false);
                  setScrollMode(false);
                  setLoop(null);
                }}
              >
                <X size={18} aria-hidden />
              </button>
            </>
          ) : (
            <button
              className="chip-button"
              onClick={() => {
                setScrollMode(true);
                setPlaying(true);
              }}
            >
              <ScrollText size={18} aria-hidden /> Scroll
            </button>
          )}
        </div>

        <div className="tool-group">
          <button
            className={showMetronome ? 'icon-button active' : 'icon-button'}
            aria-label="Metronome"
            aria-pressed={showMetronome}
            onClick={() => setShowMetronome(!showMetronome)}
          >
            <Timer size={18} aria-hidden />
          </button>
          <button
            className="chip-button"
            onClick={() => {
              setPlaying(false);
              setScrollMode(false);
              setPerforming(true);
            }}
          >
            <Maximize2 size={18} aria-hidden /> Perform
          </button>
          <button
            className="icon-button"
            aria-label={isDark ? 'Light theme' : 'Dark theme'}
            onClick={() => updateSettings({ theme: isDark ? 'light' : 'dark' })}
          >
            {isDark ? <Sun size={18} aria-hidden /> : <Moon size={18} aria-hidden />}
          </button>
        </div>
      </div>

      {showEasier && <EasierPanel song={song} onClose={() => setShowEasier(false)} />}
      {showMetronome && (
        <div ref={metronomeRef}>
          <MetronomePanel compact bpm={m.tempo} beats={beatsFromTime(m.time)} />
        </div>
      )}
      {showMetronome && !metronomeInView && <FloatingMetronome raised={scrollMode} />}

      <ChordSection chords={shownChords} songId={song.id} onChord={setPopupChord} />

      <div
        ref={sheetRef}
        className="sheet-wrap"
        style={{ fontSize: `${textSize}rem` }}
        onClick={() => {
          // While auto-scroll is on, tapping the song pauses or resumes it.
          if (scrollMode) setPlaying((p) => !p);
        }}
      >
        <SongSheet
          song={song}
          view={view}
          chord={chordFn}
          loop={loop}
          chordFrom={chordFrom}
          onChord={setPopupChord}
          extras={modes ? shownExtras(modes.pron, modes.trans) : []}
          onWord={setWord}
        />
      </div>
      {setId && <SetlistBar setId={setId} songId={song.id} scrolling={scrollMode} end />}
      <SongNotes key={song.id} id={song.id} notes={state?.notes ?? ''} />
      {performing && (
        <PerformanceView
          song={song}
          view={view}
          chord={chordFn}
          extras={modes ? shownExtras(modes.pron, modes.trans) : []}
          onExit={stopPerforming}
        />
      )}
      {!popupChord && !performing && <ChordHoverCard songId={song.id} within=".sheet-wrap" />}
      {word && <WordPopup tapped={word} onClose={closeWord} />}
      {popupChord && <ChordPopup key={popupChord} name={popupChord} songId={song.id} onClose={closePopup} />}
      {scrollMode && (
        <p className="scroll-hint muted small" aria-live="polite">
          {playing ? 'Tap the song to pause.' : 'Paused. Tap the song to continue.'}
        </p>
      )}
    </div>
  );
}

/** Your own notes for this song, saved on this device as you type. */
function SongNotes({ id, notes }: { id: string; notes: string }) {
  const [text, setText] = useState(notes);
  // Changed in another tab: show it.
  useEffect(() => setText(notes), [notes]);
  return (
    <section className="song-notes">
      <h2>
        <label htmlFor="song-notes">My notes</label>
      </h2>
      <textarea
        id="song-notes"
        value={text}
        placeholder="Anything to remember: strumming, tricky bits, where to breathe…"
        onChange={(e) => {
          setText(e.target.value);
          updateSong(id, { notes: e.target.value || undefined });
        }}
      />
      <p className="muted small">Saved as you type.</p>
    </section>
  );
}

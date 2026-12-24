# Ukulele App — Build Spec

Personal ukulele songbook and practice app. Personal use only, non-commercial.
Owner is not a programmer: explain things in plain words, no jargon.

---

## 1. Ground rules

- **One web app that works equally well in a desktop browser and on a phone.** Responsive layout: left sidebar on wide screens, bottom tab bar on phones. Every feature must work by mouse/keyboard AND by touch.
- **Installable on the phone** (PWA, "Add to Home Screen") and **works offline** after the first load.
- **Free only.** No paid services, no paid hosting, no paid APIs. Hosting on GitHub Pages (free).
- **Data:** song files live in the repository. The owner's personal data (statuses, preferred chord versions, notes, edits, practice log, settings) is saved on the device, with **Export / Import backup** as one file.
- **Lyrics:** the owner supplies song texts himself. Do not invent or download lyrics. Use only public-domain songs (e.g. "Cielito Lindo", traditional) as sample/test data.
- **Simple tech:** pick a common, well-supported stack (e.g. Vite + React + TypeScript, or similar). Keep it easy to maintain.

---

## 2. Song library

- **Songs list:** title, artist, language flag, difficulty dots, status badge.
- **Artists list:** artists with song counts. Tap an artist → artist page: name, short bio, Spotify link, all their songs with status badges.
- **The artist name is clickable everywhere** (song cards, song page) → opens the artist page.
- **Search:** one box matching title, artist and lyric text.
- **Filters (combinable):** artist, status, language, difficulty, has tabs, key, tags, "playable with my chords".
- **Sort:** title, artist, recently opened, recently added, difficulty, last practised.
- **Collections:** Favorites, Recently opened.

---

## 3. Learning status

| Status | Meaning |
| --- | --- |
| To learn | In the library, in regular rotation (default) |
| Learning | Practising now — pinned shelf on Home |
| Learned | Can play and sing it — comes back for refresh reviews |
| Archived | Out of rotation, hidden, restorable |

- Change status from the song page (dropdown) or the song card (long-press / swipe on phone, menu on desktop).
- Separate views/tabs for each status.
- **Refresh reviews:** Learned songs resurface after growing gaps (1 week, 3 weeks, 2 months…). "Still got it" → longer gap; "Rusty" → back to Learning.
- **Play something:** random pick from chosen statuses, favouring songs not opened lately.

---

## 4. Song page

**Header:** title, artist (link), key, tempo, time signature, strumming pattern, difficulty, status, Spotify button.

**Chord section (above the song):** every chord used in the song, drawn as small ukulele neck diagrams in the owner's **preferred version** (see Chord library). Can be collapsed/expanded; state remembered.

**Tap any chord in the lyrics** → small popup with that chord on the ukulele neck (preferred version), arrows to flip to other versions.

**View modes:**
1. Chords above lyrics (default) — chord sits exactly above the letter where it's struck; alignment must never drift at any text size.
2. Tabs + lyrics (only for songs that have tabs).
3. Lyrics only.
4. Chords only (progression per section, e.g. "Verse: C G Am F ×2").

**Toolbar:**
- Text size − / +.
- **Transpose by half-steps − / +**, showing the current shift ("+2"), with reset. All chords, the chord section and popups update automatically, like on good chords websites. Remembered per song.
- **Auto-scroll** on/off with a speed slider; tap the page to pause/resume. Speed remembered per song.
- Pronunciation switch and Translation switch (see section 6).
- One / two columns (wide screens).
- Light / dark theme.
- Performance mode: full screen, big text, screen stays awake, page turn by tapping edges or arrow keys / Bluetooth page-turner.

**Notes:** the owner's own notes per song, at the bottom.

---

## 5. Chord editor

Pencil button on the song page → edit mode. Chords become small tags above the letters.

- **Move a chord:** drag it left/right; it snaps to a letter. On phone also: tap it, then ◀ ▶ to nudge one letter.
- **Change a chord:** tap it → chord picker (root C…B, then type: major, m, 7, m7, maj7, 6, sus2, sus4, dim, aug, etc.) with a live diagram preview. Typing the name also works.
- **Delete a chord:** tap it → bin icon (for unwanted flourishes).
- **Add a chord:** tap above any letter → + → picker. Works on lines that have no chords at all.
- **Copy chords from another verse:** e.g. fill an empty Verse 2 with Verse 1's chords at the same word positions, then fine-tune.
- **Chord-only lines:** intro, outro, instrumental.
- **Undo / redo**, **Save**, and **Restore original** (the imported version is always kept).
- Edits are stored in the original key, so editing while transposed works correctly.

---

## 6. Pronunciation and translation (non-English songs)

Extra lines stacked under each lyric line, word-aligned (each respelled word directly under its original word). Chords stay above the original line only.

- **Pronunciation switch:** `Off | EN | RU | EN+RU`. Simplified phonetic respelling in English letters and/or Russian letters.
  - English respelling: stressed syllable in CAPITALS (KAHN-tah).
  - Russian respelling: accent mark on the stressed vowel (ка́нта).
- **Translation switch:** `Off | EN | RU` — literal (word-for-word, not poetic) line translation, shown if available.
- Pronunciation/translation lines are smaller, lighter, italic, a different colour per language.
- **Tap a word** → popup with its EN and RU respelling and meaning.
- Keyboard shortcut P cycles the pronunciation switch.
- Switch choices remembered per song; default per language in Settings.
- Russian songs: English respelling only. English songs: Russian respelling optional.

Example (EN+RU on):

```
        C                 G7
Ay, ay, ay, ay,   canta y no llores
ai, ai, ai, ai,   KAHN-tah ee noh YOH-res
ай, ай, ай, ай,   ка́нта и но йо́рес
```

---

## 7. Chord library (its own section)

- Pick a **root** (C, C#/Db, D … B) and a **type** (major, minor, 7, m7, maj7, 6, m6, 9, add9, sus2, sus4, 7sus4, dim, dim7, aug, m7b5). Typing a name ("Fmaj7") also works.
- **Neck diagram:** vertical chart, 4 strings G C E A, nut at top, dots with finger numbers, ○ open, × muted, barres drawn as a bar, starting fret shown when higher up ("5fr"). Optional full-neck view.
- **All versions of every chord**, in a scrollable row ("1 of 7"), easiest first. Generate them from music theory so none are missing; tag the common ones "standard".
- **Preferred version:** star a version → it becomes the default everywhere (song chord section, tap popup, editor). Until chosen, the easiest version is default. A single song may override it.
- Play button that strums the chord (generated sound, no audio files needed); list the notes (C = C E G).
- Tunings: standard high-G (default), low-G, baritone (D G B E). Diagrams redraw.
- Left-handed mirror mode.
- **My chords:** tick chords the owner can play → "playable now" badge and filter on songs.
- **Identify:** dots on an empty neck → chord name(s), notes, "Open in Find"; unknown shapes can be saved as **My own chords** and used in songs.
- **Basics:** strumming patterns (e.g. D-DU-UDU with arrows), how to read tabs, chord names explained, chords that go together, notes on the neck, fingerpicking.

---

## 8. Importing songs (copy-paste)

How the owner uses it:
1. Open any website that shows a song with chords written above the words.
2. Select the whole song and copy it.
3. In the app: Import → paste.
4. The app builds the song: it recognises which lines are chords, and pins each chord to the letter directly under it (by its position in the line).
5. A preview shows the result; fix anything with the chord editor; Save.

Rules:
- Recognise section labels ([Verse], [Chorus], Intro…) as section headers.
- Guitar chord pages work too — chord names are the same; the app draws ukulele shapes. If the text says "Capo 2", note it on the song.
- Title, artist, language, Spotify link: fields on the import screen, guessed where possible.
- Do not fetch from web addresses (most sites block it) — paste only.
- Also accept ChordPro text.
- Bulk import: a folder of `.txt` song files in the repo, converted by a script.

---

## 9. Spotify

- Each song stores a Spotify track link (owner pastes Spotify's "Copy song link"). Button opens it in the Spotify app on phone, or Spotify web/desktop on computer.
- Artist pages store an artist link.
- If no link saved: "Search on Spotify" button (opens Spotify search for title + artist).
- Optional YouTube link per song.

---

## 10. Practice tools

- **Tuner:** microphone-based, shows note + needle for the current tuning. Works in browser and on phone.
- **Metronome:** tap tempo, BPM from the song, accent on beat 1, can run with auto-scroll.
- **Chord change trainer:** pick two chords, 60-second timer, count clean switches, track progress.
- **Section loop:** select a verse/bridge, auto-scroll loops it.
- **Practice log:** timer on the song page, calendar heat-map, streak.
- **Setlists:** ordered lists played through with "next song".
- **Simplified chords toggle:** swaps hard chords for easier ones, marked as substitutes.
- **Capo / key suggestion:** which transposition gives the easiest chords.
- Print / PDF a song or setlist with chord diagrams.

---

## 11. Song file format

One file per song, ChordPro-based, in `songs/`. Chords inline in brackets before the syllable. Extra lines: `@en:`, `@ru:` (pronunciation), `@mean-en:`, `@mean-ru:` (translation), each directly under its lyric line.

```
{title: Cielito Lindo}
{artist: Traditional}
{language: es}
{key: C}
{tempo: 120}
{time: 3/4}
{difficulty: 1}
{tags: mexican, waltz}
{strum: D-DU-DU}
{spotify: https://open.spotify.com/track/...}

{start_of_chorus}
Ay, ay, ay, [C]ay, canta y no [G7]llores
@en: ai, ai, ai, ai, KAHN-tah ee noh YOH-res
@ru: ай, ай, ай, ай, ка́нта и но йо́рес
@mean-en: ay ay ay ay, sing and don't cry
{end_of_chorus}

{start_of_tab}
A|-----0---3---|
E|---0---------|
C|-0-----------|
G|-------------|
{end_of_tab}
```

- Artists in one file `artists.json` (name, bio, Spotify link, optional photo).
- Owner's edits made in the app are saved on the device and included in backup; Claude Code should also offer a way to write edited songs back into the song files.

---

## 12. Screens

| Section | Contents |
| --- | --- |
| Home | Learning shelf, refresh reviews due, Song of the day, Play something, recently opened |
| Library | Songs / Artists, search, filters, sort, status views (Learned / Learning / To learn / Archive) |
| Practice | Tuner, metronome, chord change trainer, practice log |
| Chords | Find, Identify, My chords, Basics |
| More | Import, setlists, settings (tuning, left-handed, theme, pronunciation defaults), backup |

---

## 13. Build phases

**Phase 1 — Foundation and deploy**
Project setup, responsive layout (sidebar / bottom bar), PWA + offline, GitHub Pages deployment, song file format + parser, 2–3 public-domain sample songs.

**Phase 2 — Library and song page**
Songs list, artist pages, search, filters, sort, statuses + archive, song page with chords above lyrics, lyrics-only view, text size, transpose, auto-scroll, dark mode, Spotify button.

**Phase 3 — Chord library**
Chord generation (all versions), neck diagrams, preferred version, chord section above songs, tap-a-chord popup, tunings, left-handed, My chords.

**Phase 4 — Editing and import**
Chord editor (move, add, change, delete, copy from verse, undo, restore), copy-paste import with preview, notes per song, backup export/import.

**Phase 5 — Pronunciation and translation**
Switches, word-aligned lines, tap-a-word popup, defaults in settings.

**Phase 6 — Practice tools**
Tuner, metronome, tabs view, two columns, performance mode, refresh reviews, Play something.

**Phase 7 — Extras**
Chord change trainer, section loop, practice log, setlists, simplified chords, capo suggestions, print/PDF, bulk import.

---

## 14. Reporting after each phase

After every phase, stop and report to the owner in plain words:

1. **Added:** what's new, what he can now do.
2. **Problems hit:** what went wrong during the build and how it was solved.
3. **Known problems:** what still doesn't work or is rough.
4. **Questions for you:** decisions he needs to make, things to discuss.
5. **Try it:** the live GitHub Pages link (works on phone and computer), and what to tap to test the new features.

Then wait for his go-ahead before starting the next phase.

---

## 15. Open questions (ask in Phase 1 report)

- Which ukulele: high-G, low-G, or baritone?
- Which languages will most songs be in?
- App name?
- Roughly how many songs to start with?

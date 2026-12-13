# The Uke

The Uke is a personal ukulele songbook and practice app. It works in a computer browser and on a phone,
can be added to the phone's home screen, and works offline. The full plan is in
[docs/UKULELE_APP_SPEC.md](docs/UKULELE_APP_SPEC.md).

## Adding a song

Put a song copied from a chords website into `song-imports/` as a `.txt` file (title on line 1,
artist on line 2, then the song), and run `node scripts/import-songs.ts`. It makes a song file in
`songs/` and adds new artists to `songs/artists.json`. Or write a `.cho` file in `songs/` by hand
(see `tests/fixtures/songs/cielito-lindo.cho` for an example).
Chords go in square brackets right before the syllable where they are played: `canta y no [G7]llores`.
Lines starting with `@en:`, `@ru:`, `@mean-en:` or `@mean-ru:` add pronunciation or a translation
for the lyric line above them. Artist details go in `songs/artists.json`.

## For developers

- `npm install`: install the tools (once)
- `npm run dev`: run the app on this computer while working on it
- `npm test`: check the song reader
- `npx playwright test`: check the app in a browser at phone and computer size (run `npm run build` first)
- Pushing to `main` publishes the app to GitHub Pages automatically (`.github/workflows/deploy.yml`).

## Songs added or edited in the app

Songs added with **Add a song** and chord edits are saved on the device. To make them part of the app
everywhere: in the app, **More → Backup → Save a backup**, then run

```
node scripts/apply-backup.ts path/to/the-uke-backup-YYYY-MM-DD.json --dry-run   # see what would change
node scripts/apply-backup.ts path/to/the-uke-backup-YYYY-MM-DD.json
```

New songs become files in `songs/` (existing files are never replaced), edited songs replace their file,
and new artists are added to `songs/artists.json`.

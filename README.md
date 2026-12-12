# Ukulele Songbook

A personal ukulele songbook and practice app. It works in a computer browser and on a phone,
can be added to the phone's home screen, and works offline. The full plan is in
[docs/UKULELE_APP_SPEC.md](docs/UKULELE_APP_SPEC.md).

## Adding a song

Add a `.cho` file to the `songs/` folder (see `songs/cielito-lindo.cho` for an example).
Chords go in square brackets right before the syllable where they are played: `canta y no [G7]llores`.
Lines starting with `@en:`, `@ru:`, `@mean-en:` or `@mean-ru:` add pronunciation or a translation
for the lyric line above them. Artist details go in `songs/artists.json`.

## For developers

- `npm install`: install the tools (once)
- `npm run dev`: run the app on this computer while working on it
- `npm test`: check the song reader
- `npx playwright test`: check the app in a browser at phone and computer size (run `npm run build` first)
- Pushing to `main` publishes the app to GitHub Pages automatically (`.github/workflows/deploy.yml`).

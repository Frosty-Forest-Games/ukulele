# The Uke

The Uke is a personal ukulele songbook and practice app. It works in a computer browser and on a phone,
can be added to the phone's home screen, and works offline. The full plan is in
[docs/UKULELE_APP_SPEC.md](docs/UKULELE_APP_SPEC.md).

## How to use it

Open the app: **https://frosty-forest-games.github.io/ukulele/**

To put it on your phone's home screen: on iPhone, tap Share, then **Add to Home Screen**. On Android
(Chrome), tap the ⋮ menu, then **Add to Home screen** or **Install app**. After one visit online it
works without internet too.

### Add songs

- **One song:** **Library → Add a song** (or **More → Add a song**). Paste the song copied from a
  chords website (chords on their own line above the words) or a song file. Check the preview, then
  tap **Save song**. If a chord sits on the wrong syllable, tap **Save and fix chords** instead.
- **Several songs at once:** **More → add several songs at once**. Paste songs with a line of `---`
  between them, or tap **Choose song files** and pick several files. Check the list (type a title or
  artist where one is missing, untick any you don't want), then tap **Save**.
- The words are never changed. To fix chords or details later, open the song and tap **Edit**.
- To replace a whole song, or change any of its words: open the song, tap **Edit → Paste again**. Paste
  the new version (or tap **Fill in this song** and change the text), tap **Use this version**, then
  **Save**. The song's key, tags, tempo and Spotify link are kept.

### Chords

- **Find:** pick or type a chord to see every way to play it.
- **Identify:** played something and wonder what it is? Put dots where your fingers were and tap **Identify**.
  If it isn't a standard chord, tap **Save to My chords** and give it a name.
- **My chords:** the chords you can play, and **My own chords**: the ones you saved. Rename or delete them here.
  To use one in a song: open the song, tap **Edit**, tap a letter, and pick it under **My own chords**.
- **Basics:** strumming, reading tabs, what chord names mean, chords that go together, the notes on the neck,
  and fingerpicking.

## Sync a new device

Sync keeps your songs, edits, statuses, notes, setlists and practice time the same on every device.
Each browser and the installed app count as a separate device, and each one is set up once.

1. On a device that is already connected, open **More → Sync between devices → Connect another
   device** and tap **Copy**. This copies a setup code.
2. Send the code to the new device (for example, email it to yourself). Treat it like a password.
3. On the new device, open the app, go to **More → Sync between devices**, paste the code into
   **Access key or setup code**, and tap **Connect this device**.

After that, changes are synced by themselves within a few seconds when you're online.

For the very first device, you need an access key from GitHub. The steps are in the app under
**More → Sync between devices → How to get an access key (once)**. Keep the key out of screenshots
and messages.

### Back up

Sync already copies everything between your devices. A backup file is an extra safety net, for
example if the sync repository is ever deleted by mistake.

- **Save a backup:** **More → Backup → Save a backup**. This downloads one file with everything.
  Keep it somewhere safe (cloud drive, email to yourself). Do this now and then, say once a month.
- **Restore:** **More → Backup → Restore a backup** and pick the file. Everything on that device is
  replaced by the backup, and with sync on it then goes to your other devices too.

## For developers

- `npm install`: install the tools (once)
- `npm run dev`: run the app on this computer while working on it
- `npm test`: check the song reader
- `npx playwright test`: check the app in a browser at phone and computer size (run `npm run build` first)
- Pushing to `main` publishes the app to GitHub Pages automatically (`.github/workflows/deploy.yml`).

## Adding songs as files (for developers)

Put a song copied from a chords website into `song-imports/` as a `.txt` file (title on line 1,
artist on line 2, then the song), and run `node scripts/import-songs.ts`. It makes a song file in
`songs/` and adds new artists to `songs/artists.json`. Or write a `.cho` file in `songs/` by hand
(see `tests/fixtures/songs/cielito-lindo.cho` for an example).
Chords go in square brackets right before the syllable where they are played: `canta y no [G7]llores`.
Lines starting with `@en:`, `@ru:`, `@mean-en:` or `@mean-ru:` add pronunciation or a translation
for the lyric line above them. Artist details go in `songs/artists.json`.


## Songs added or edited in the app (for developers)

Songs added with **Add a song** and chord edits live in your own data (on each device, and in the
sync repository), not in the `songs/` folder. To turn them into song files that are part of the app: in the app, **More → Backup → Save a backup**, then run

```
node scripts/apply-backup.ts path/to/the-uke-backup-YYYY-MM-DD.json --dry-run   # see what would change
node scripts/apply-backup.ts path/to/the-uke-backup-YYYY-MM-DD.json
```

New songs become files in `songs/` (existing files are never replaced), edited songs replace their file,
and new artists are added to `songs/artists.json`.

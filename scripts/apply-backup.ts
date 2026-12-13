// Copies songs from a backup file into the songs/ folder, so they become part
// of the app for every device.
//   node scripts/apply-backup.ts <backup.json>            add new songs and edits
//   node scripts/apply-backup.ts <backup.json> --dry-run  only show what would change
// Songs added in the app become new song files (an existing file with the same
// name is never replaced). Songs edited in the app replace their song file.
// New artists are added to songs/artists.json.
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const root = join(import.meta.dirname, '..');
const songsDir = join(root, 'songs');
const args = process.argv.slice(2);
const dryRun = args.includes('--dry-run');
const file = args.find((a) => !a.startsWith('--'));
if (!file) {
  console.error('Usage: node scripts/apply-backup.ts <backup.json> [--dry-run]');
  process.exit(1);
}

const backup = JSON.parse(readFileSync(file, 'utf8'));
if (backup?.app !== 'the-uke' || typeof backup.data !== 'object') {
  console.error(`${file} is not a backup from The Uke.`);
  process.exit(1);
}
const userSongs: Record<string, string> = backup.data.userSongs ?? {};
const songs: Record<string, { edited?: string }> = backup.data.songs ?? {};

const safeId = (id: string) => /^[a-z0-9][a-z0-9-]*$/.test(id);
const withNewline = (t: string) => (t.endsWith('\n') ? t : `${t}\n`);
const artistOf = (t: string) => t.match(/^\{\s*artist\s*:\s*(.*?)\s*\}\s*$/m)?.[1];
const write = (path: string, text: string) => {
  if (!dryRun) writeFileSync(path, text);
};

const written: string[] = [];
for (const [id, text] of Object.entries(userSongs)) {
  if (!safeId(id)) {
    console.log(`skip     ${id} (odd file name)`);
    continue;
  }
  const target = join(songsDir, `${id}.cho`);
  const finalText = songs[id]?.edited ?? text;
  if (existsSync(target)) {
    if (readFileSync(target, 'utf8') === withNewline(finalText)) console.log(`same     songs/${id}.cho`);
    else console.log(`skip     ${id} (songs/${id}.cho already exists and is a different song; rename one of them)`);
    continue;
  }
  write(target, withNewline(finalText));
  written.push(finalText);
  console.log(`added    songs/${id}.cho`);
}

for (const [id, state] of Object.entries(songs)) {
  if (state.edited === undefined || id in userSongs || !safeId(id)) continue;
  const target = join(songsDir, `${id}.cho`);
  if (!existsSync(target)) {
    console.log(`skip     ${id} (edited, but songs/${id}.cho is gone)`);
    continue;
  }
  if (readFileSync(target, 'utf8') === withNewline(state.edited)) {
    console.log(`same     songs/${id}.cho`);
    continue;
  }
  write(target, withNewline(state.edited));
  written.push(state.edited);
  console.log(`edited   songs/${id}.cho`);
}

const artistsPath = join(songsDir, 'artists.json');
const artists: { name: string }[] = JSON.parse(readFileSync(artistsPath, 'utf8'));
const known = new Set(artists.map((a) => a.name));
for (const text of written) {
  const name = artistOf(text);
  if (name && name !== 'Unknown artist' && !known.has(name)) {
    known.add(name);
    artists.push({ name });
    console.log(`artist   ${name}`);
  }
}
artists.sort((a, b) => a.name.localeCompare(b.name));
write(artistsPath, `${JSON.stringify(artists, null, 2)}\n`);
if (dryRun) console.log('(dry run: nothing was written)');

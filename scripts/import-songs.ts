// Converts every .txt file in song-imports/ into a song file in songs/.
//   node scripts/import-songs.ts            convert files that are not in songs/ yet
//   node scripts/import-songs.ts --force    convert all, replacing existing song files
// Title and artist come from the first two lines of each .txt file. Files
// without them get a title from the file name and "Unknown artist".
// Converting a song again keeps the details already in its song file
// (key, tags, language, tempo, Spotify link, date added).
// New artists are added to songs/artists.json.
import { existsSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { convertChordSheet, keepSongDetails } from '../src/lib/importText.ts';

const root = join(import.meta.dirname, '..');
const inDir = join(root, 'song-imports');
const outDir = join(root, 'songs');
const force = process.argv.includes('--force');

const SMALL = new Set(['a', 'an', 'and', 'the', 'of', 'with', 'in', 'on', 'to', 'for', 'at', 'by', 'or']);
const titleFromFile = (name: string) =>
  name
    .replace(/\.txt$/, '')
    .split(/[-_\s]+/)
    .map((w, i) => (i > 0 && SMALL.has(w) ? w : w.charAt(0).toUpperCase() + w.slice(1)))
    .join(' ');

const artistsPath = join(outDir, 'artists.json');
const artists: { name: string }[] = JSON.parse(readFileSync(artistsPath, 'utf8'));

for (const file of readdirSync(inDir).filter((f) => f.endsWith('.txt')).sort()) {
  const id = file.replace(/\.txt$/, '');
  const target = join(outDir, `${id}.cho`);
  if (existsSync(target) && !force) {
    console.log(`skip     ${file} (songs/${id}.cho already exists; use --force to replace)`);
    continue;
  }
  const added = new Date().toISOString().slice(0, 10);
  const source = readFileSync(join(inDir, file), 'utf8');
  let result = convertChordSheet(source, { added });
  if (!result.title) result = convertChordSheet(source, { title: titleFromFile(file), added });
  // Converting again: keep details added to the song file (key, tags, added date…).
  const text = existsSync(target) ? keepSongDetails(result.text, readFileSync(target, 'utf8')) : result.text;
  writeFileSync(target, text);
  console.log(`made     songs/${id}.cho  "${result.title}" by ${result.artist || 'Unknown artist'}`);
  for (const w of result.warnings) console.log(`         ! ${w}`);
  if (result.artist && !artists.some((a) => a.name === result.artist)) {
    artists.push({ name: result.artist });
    console.log(`         + added artist "${result.artist}" to artists.json`);
  }
}
writeFileSync(artistsPath, JSON.stringify(artists, null, 2) + '\n');

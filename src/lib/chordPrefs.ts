// Which version of a chord to show: chosen for this song, the owner's
// preferred version, or the easiest one.
import { chordKey, parseChordName, type ChordInfo } from './chordTheory';
import { getDeviceData, updateSettings, updateSong, type DeviceData } from './store';
import { voicingId, voicingsFor, type TuningId, type Voicing } from './voicings';

export type VersionSource = 'song' | 'preferred' | 'easiest';

export interface ChordView {
  info: ChordInfo;
  list: Voicing[];
  /** Position in `list` of the version to show. */
  index: number;
  source: VersionSource;
  preferredIndex: number; // -1 if none chosen
}

const songKeyFor = (tuning: TuningId, info: ChordInfo) => `${tuning}|${chordKey(info)}`;

export function chordView(name: string, data: DeviceData, songId?: string): ChordView | null {
  const info = parseChordName(name);
  if (!info) return null;
  const tuning = data.settings.tuning;
  const list = voicingsFor(info, tuning);
  const find = (id?: string) => (id ? list.findIndex((v) => voicingId(v.frets) === id) : -1);
  const preferredIndex = find(data.settings.preferred[tuning]?.[chordKey(info)]);
  const songIndex = songId ? find(data.songs[songId]?.chordVersions?.[songKeyFor(tuning, info)]) : -1;
  if (songIndex >= 0) return { info, list, index: songIndex, source: 'song', preferredIndex };
  if (preferredIndex >= 0) return { info, list, index: preferredIndex, source: 'preferred', preferredIndex };
  return { info, list, index: 0, source: 'easiest', preferredIndex };
}

/** Makes a version the default everywhere (or clears it with null). */
export function setPreferred(info: ChordInfo, v: Voicing | null) {
  const { settings } = getDeviceData();
  const tuning = settings.tuning;
  const forTuning = { ...settings.preferred[tuning] };
  if (v) forTuning[chordKey(info)] = voicingId(v.frets);
  else delete forTuning[chordKey(info)];
  updateSettings({ preferred: { ...settings.preferred, [tuning]: forTuning } });
}

/** Uses a version in one song only (or clears that with null). */
export function setSongVersion(songId: string, info: ChordInfo, v: Voicing | null) {
  const data = getDeviceData();
  const versions = { ...data.songs[songId]?.chordVersions };
  const key = songKeyFor(data.settings.tuning, info);
  if (v) versions[key] = voicingId(v.frets);
  else delete versions[key];
  updateSong(songId, { chordVersions: versions });
}

/** "My chords" ignore the bass note: knowing Am means Am/C is fine too. */
export function myChordKey(info: ChordInfo): string {
  return chordKey({ ...info, bass: undefined });
}

export function isMyChord(info: ChordInfo, data: DeviceData): boolean {
  return data.settings.myChords.includes(myChordKey(info));
}

export function toggleMyChord(info: ChordInfo) {
  const { settings } = getDeviceData();
  const key = myChordKey(info);
  const has = settings.myChords.includes(key);
  updateSettings({ myChords: has ? settings.myChords.filter((k) => k !== key) : [...settings.myChords, key] });
}

/** True when every chord in the list is one of "My chords" (and there are some). */
export function allPlayable(chordNames: string[], data: DeviceData): boolean {
  if (!data.settings.myChords.length) return false;
  const infos = chordNames.map(parseChordName).filter((c): c is ChordInfo => !!c);
  return infos.length > 0 && infos.every((c) => isMyChord(c, data));
}

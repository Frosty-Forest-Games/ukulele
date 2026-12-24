// Which version of a chord to show: chosen for this song, the owner's
// preferred version, or the easiest one.
import { chordKey, parseChordName, type ChordInfo } from './chordTheory';
import { ownView, type OwnView } from './ownChords';
import { getDeviceData, updateSettings, updateSong, type DeviceData } from './store';
import { voicingFromFrets, voicingId, voicingsFor, type TuningId, type Voicing } from './voicings';

export type VersionSource = 'song' | 'preferred' | 'easiest';

export interface ChordView {
  /** Null for the owner's own chords. */
  info: ChordInfo | null;
  /** Set when this is one of the owner's own chords. */
  own?: OwnView;
  list: Voicing[];
  /** Position in `list` of the version to show. */
  index: number;
  source: VersionSource;
  preferredIndex: number; // -1 if none chosen
}

const songKeyFor = (tuning: TuningId, info: ChordInfo) => `${tuning}|${chordKey(info)}`;

export function chordView(name: string, data: DeviceData, songId?: string): ChordView | null {
  const own = ownView(name, data);
  if (own) return { info: null, own, list: own.voicing ? [own.voicing] : [], index: 0, source: 'easiest', preferredIndex: -1 };
  const info = parseChordName(name);
  if (!info) return null;
  const tuning = data.settings.tuning;
  let list = voicingsFor(info, tuning);
  // A version the owner chose from Identify may be one the app wouldn't suggest itself.
  for (const id of [
    data.settings.preferred[tuning]?.[chordKey(info)],
    songId && data.songs[songId]?.chordVersions?.[songKeyFor(tuning, info)],
  ]) {
    if (id) list = withShape(list, id.split(',').map(Number));
  }
  const find = (id?: string) => (id ? list.findIndex((v) => voicingId(v.frets) === id) : -1);
  const preferredIndex = find(data.settings.preferred[tuning]?.[chordKey(info)]);
  const songIndex = songId ? find(data.songs[songId]?.chordVersions?.[songKeyFor(tuning, info)]) : -1;
  if (songIndex >= 0) return { info, list, index: songIndex, source: 'song', preferredIndex };
  if (preferredIndex >= 0) return { info, list, index: preferredIndex, source: 'preferred', preferredIndex };
  return { info, list, index: 0, source: 'easiest', preferredIndex };
}

/** The list with this shape in it (added at the end if the app didn't have it). */
export function withShape(list: Voicing[], frets: number[]): Voicing[] {
  return list.some((v) => voicingId(v.frets) === voicingId(frets)) ? list : [...list, voicingFromFrets(frets)];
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

/** True when every chord in the list is one of "My chords" or the owner's own (and there are some). */
export function allPlayable(chordNames: string[], data: DeviceData): boolean {
  let some = false;
  for (const name of chordNames) {
    const own = ownView(name, data);
    const info = own ? null : parseChordName(name);
    if (!own && !info) continue; // N.C. and the like
    if (own ? !own.voicing : !isMyChord(info!, data)) return false;
    some = true;
  }
  return some;
}

// Setlists: named lists of songs, in order, to play through.
import { getDeviceData, updateData, type Setlist } from './store';

const lists = () => getDeviceData().setlists;
const put = (id: string, list: Setlist | null) => {
  const next = { ...lists() };
  if (list) next[id] = list;
  else delete next[id];
  updateData({ setlists: next });
};

/** Makes a new setlist and returns its id. */
export function createSetlist(name: string, songs: string[] = []): string {
  const id = `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
  put(id, { name: name.trim() || 'New setlist', songs, created: Date.now() });
  return id;
}

export function renameSetlist(id: string, name: string) {
  const list = lists()[id];
  if (list && name.trim()) put(id, { ...list, name: name.trim() });
}

export function deleteSetlist(id: string) {
  put(id, null);
}

export function addToSetlist(id: string, songId: string) {
  const list = lists()[id];
  if (list && !list.songs.includes(songId)) put(id, { ...list, songs: [...list.songs, songId] });
}

export function removeFromSetlist(id: string, songId: string) {
  const list = lists()[id];
  if (list) put(id, { ...list, songs: list.songs.filter((s) => s !== songId) });
}

/** Moves the song at `from` to `to`. */
export function moveInSetlist(id: string, from: number, to: number) {
  const list = lists()[id];
  if (!list || to < 0 || to >= list.songs.length) return;
  const songs = [...list.songs];
  const [s] = songs.splice(from, 1);
  songs.splice(to, 0, s);
  put(id, { ...list, songs });
}

/** Puts the given songs in this order (songs not on this device keep their place at the end). */
export function setSetlistOrder(id: string, order: string[]) {
  const list = lists()[id];
  if (!list) return;
  const rest = list.songs.filter((s) => !order.includes(s));
  put(id, { ...list, songs: [...order.filter((s) => list.songs.includes(s)), ...rest] });
}

/** Setlists, newest first. */
export function sortedSetlists(all: Record<string, Setlist>): [string, Setlist][] {
  return Object.entries(all).sort((a, b) => b[1].created - a[1].created);
}

/** Link to a song while playing through a setlist. */
export function setlistSongPath(id: string, songId: string) {
  return `/song/${encodeURIComponent(songId)}?set=${encodeURIComponent(id)}`;
}

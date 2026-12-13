import { describe, expect, it } from 'vitest';
import { addToSetlist, createSetlist, deleteSetlist, moveInSetlist, removeFromSetlist, renameSetlist } from './setlists';
import { getDeviceData } from './store';

describe('setlists', () => {
  it('creates, fills, reorders, renames and deletes', () => {
    const id = createSetlist('  Friday  ');
    addToSetlist(id, 'a');
    addToSetlist(id, 'b');
    addToSetlist(id, 'c');
    addToSetlist(id, 'a'); // no doubles
    expect(getDeviceData().setlists[id]).toMatchObject({ name: 'Friday', songs: ['a', 'b', 'c'] });
    moveInSetlist(id, 2, 0);
    expect(getDeviceData().setlists[id].songs).toEqual(['c', 'a', 'b']);
    moveInSetlist(id, 0, -1); // nowhere to go
    expect(getDeviceData().setlists[id].songs).toEqual(['c', 'a', 'b']);
    removeFromSetlist(id, 'a');
    renameSetlist(id, 'Gig');
    expect(getDeviceData().setlists[id]).toMatchObject({ name: 'Gig', songs: ['c', 'b'] });
    deleteSetlist(id);
    expect(getDeviceData().setlists[id]).toBeUndefined();
  });
});

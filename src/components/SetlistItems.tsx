import { askName } from '../lib/dialog';
import { Check, Plus } from 'lucide-react';
import { addToSetlist, createSetlist, removeFromSetlist, sortedSetlists } from '../lib/setlists';
import { useDeviceData } from '../lib/store';

/** Menu items: tick a setlist to add the song to it, or make a new one. */
export default function SetlistItems({ songId, onDone }: { songId: string; onDone: () => void }) {
  const data = useDeviceData();
  const lists = sortedSetlists(data.setlists);
  return (
    <>
      {lists.map(([id, list]) => {
        const has = list.songs.includes(songId);
        return (
          <button
            key={id}
            role="menuitemcheckbox"
            aria-checked={has}
            className="menu-item"
            onClick={() => {
              if (has) removeFromSetlist(id, songId);
              else addToSetlist(id, songId);
              onDone();
            }}
          >
            <span className="menu-check">{has && <Check size={16} aria-hidden />}</span>
            {list.name}
          </button>
        );
      })}
      <button
        role="menuitem"
        className="menu-item"
        onClick={async () => {
          onDone();
          const name = await askName('Name for the new setlist', 'Create', '', 'e.g. Friday jam');
          if (name !== null) createSetlist(name, [songId]);
        }}
      >
        <span className="menu-check">
          <Plus size={16} aria-hidden />
        </span>
        New setlist…
      </button>
    </>
  );
}

import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ListMusic, Plus } from 'lucide-react';
import { createSetlist, sortedSetlists } from '../lib/setlists';
import { useDeviceData } from '../lib/store';

/** All setlists, and a box to start a new one. */
export default function SetlistsPage() {
  const data = useDeviceData();
  const navigate = useNavigate();
  const [name, setName] = useState('');
  const lists = sortedSetlists(data.setlists);

  return (
    <div className="page">
      <h1>Setlists</h1>
      <p className="muted">Songs in the order you want to play them. Open one and tap Play through.</p>
      <form
        className="setlist-new"
        onSubmit={(e) => {
          e.preventDefault();
          const id = createSetlist(name);
          setName('');
          navigate(`/setlist/${id}`);
        }}
      >
        <input
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="Name, e.g. Friday jam"
          aria-label="Name for a new setlist"
        />
        <button className="button" type="submit">
          <Plus size={18} aria-hidden /> New setlist
        </button>
      </form>
      {lists.length ? (
        <ul className="setlist-list">
          {lists.map(([id, list]) => (
            <li key={id}>
              <Link to={`/setlist/${id}`} className="setlist-link">
                <ListMusic size={20} aria-hidden />
                <span className="setlist-name">{list.name}</span>
                <span className="muted small">
                  {list.songs.length} {list.songs.length === 1 ? 'song' : 'songs'}
                </span>
              </Link>
            </li>
          ))}
        </ul>
      ) : (
        <p className="muted">No setlists yet.</p>
      )}
    </div>
  );
}

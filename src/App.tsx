import DialogHost from './components/DialogHost';
import { useEffect } from 'react';
import { Link, NavLink, Route, Routes, useLocation } from 'react-router-dom';
import { BookOpen, Home, Music, Timer, Menu } from 'lucide-react';
import HomePage from './pages/HomePage';
import LibraryPage from './pages/LibraryPage';
import SongPage from './pages/SongPage';
import SongEditPage from './pages/SongEditPage';
import ImportPage from './pages/ImportPage';
import ArtistPage from './pages/ArtistPage';
import ChordsPage from './pages/ChordsPage';
import ComingSoon from './pages/ComingSoon';
import MorePage from './pages/MorePage';
import SetlistsPage from './pages/SetlistsPage';
import SetlistPage from './pages/SetlistPage';
import PrintPage from './pages/PrintPage';
import ImportManyPage from './pages/ImportManyPage';
import PracticePage from './pages/PracticePage';
import UpdateBanner from './components/UpdateBanner';
import ErrorBoundary from './components/ErrorBoundary';
import { markSeen, useDeviceData } from './lib/store';
import { useApplyTheme } from './lib/theme';
import { allSongIds } from './lib/library';
import { useSyncStatus } from './lib/syncClient';

const SECTIONS = [
  { to: '/', label: 'Home', icon: Home },
  { to: '/library', label: 'Library', icon: BookOpen },
  { to: '/practice', label: 'Practice', icon: Timer },
  { to: '/chords', label: 'Chords', icon: Music },
  { to: '/more', label: 'More', icon: Menu },
];

export default function App() {
  const data = useDeviceData();
  const { settings } = data;
  useApplyTheme(settings.theme);
  const { pathname } = useLocation();
  const sync = useSyncStatus();

  // Note when each song was first seen on this device (for "recently added").
  const ids = allSongIds(data).join('\n');
  useEffect(() => {
    markSeen(ids.split('\n'));
  }, [ids]);
  // Each new page starts at the top. (Braces matter: in new browsers scrollTo
  // returns a value, and React must not receive it.)
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [pathname]);

  return (
    <div className="shell">
      <nav className="nav" aria-label="Main">
        <div className="nav-brand">
          <img src={`${import.meta.env.BASE_URL}icon-192.png`} alt="" width={36} height={36} />
          <span>The Uke</span>
        </div>
        {SECTIONS.map(({ to, label, icon: Icon }) => (
          <NavLink
            key={to}
            to={to}
            end={to === '/'}
            className={({ isActive }) =>
              isActive || (to === '/library' && /^\/(song|artist)\//.test(pathname)) ? 'nav-link active' : 'nav-link'
            }
          >
            <Icon aria-hidden size={22} />
            <span>{label}</span>
          </NavLink>
        ))}
      </nav>
      <main className="main">
        <UpdateBanner />
        <DialogHost />
        {sync.state === 'error' && pathname !== '/more' && (
          <p className="sync-banner" role="alert">
            Sync stopped: {sync.message} <Link to="/more">Open sync settings</Link>
          </p>
        )}
        <ErrorBoundary key={pathname}>
        <Routes>
          <Route path="/" element={<HomePage />} />
          <Route path="/library" element={<LibraryPage />} />
          <Route path="/song/:id" element={<SongPage />} />
          <Route path="/song/:id/edit" element={<SongEditPage />} />
          <Route path="/import" element={<ImportPage />} />
          <Route path="/import/many" element={<ImportManyPage />} />
          <Route path="/artist/:name" element={<ArtistPage />} />
          <Route path="/practice" element={<PracticePage />} />
          <Route path="/chords" element={<ChordsPage />} />
          <Route path="/more" element={<MorePage />} />
          <Route path="/setlists" element={<SetlistsPage />} />
          <Route path="/setlist/:id" element={<SetlistPage />} />
          <Route path="/song/:id/print" element={<PrintPage kind="song" />} />
          <Route path="/setlist/:id/print" element={<PrintPage kind="setlist" />} />
          <Route path="*" element={<ComingSoon title="Page not found" items={[]} />} />
        </Routes>
        </ErrorBoundary>
      </main>
    </div>
  );
}

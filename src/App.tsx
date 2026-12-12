import { NavLink, Route, Routes } from 'react-router-dom';
import { BookOpen, Home, Music, Timer, Menu } from 'lucide-react';
import HomePage from './pages/HomePage';
import LibraryPage from './pages/LibraryPage';
import SongPage from './pages/SongPage';
import ComingSoon from './pages/ComingSoon';
import MorePage from './pages/MorePage';
import UpdateBanner from './components/UpdateBanner';

const SECTIONS = [
  { to: '/', label: 'Home', icon: Home },
  { to: '/library', label: 'Library', icon: BookOpen },
  { to: '/practice', label: 'Practice', icon: Timer },
  { to: '/chords', label: 'Chords', icon: Music },
  { to: '/more', label: 'More', icon: Menu },
];

export default function App() {
  return (
    <div className="shell">
      <nav className="nav" aria-label="Main">
        <div className="nav-brand">
          <img src={`${import.meta.env.BASE_URL}icon-192.png`} alt="" width={36} height={36} />
          <span>Ukulele</span>
        </div>
        {SECTIONS.map(({ to, label, icon: Icon }) => (
          <NavLink key={to} to={to} end={to === '/'} className="nav-link">
            <Icon aria-hidden size={22} />
            <span>{label}</span>
          </NavLink>
        ))}
      </nav>
      <main className="main">
        <UpdateBanner />
        <Routes>
          <Route path="/" element={<HomePage />} />
          <Route path="/library" element={<LibraryPage />} />
          <Route path="/song/:id" element={<SongPage />} />
          <Route
            path="/practice"
            element={
              <ComingSoon
                title="Practice"
                items={[
                  ['Tuner and metronome', 6],
                  ['Chord change trainer, practice log, setlists', 7],
                ]}
              />
            }
          />
          <Route
            path="/chords"
            element={
              <ComingSoon
                title="Chords"
                items={[['Chord library with neck diagrams, My chords, tunings', 3]]}
              />
            }
          />
          <Route path="/more" element={<MorePage />} />
          <Route path="*" element={<ComingSoon title="Page not found" items={[]} />} />
        </Routes>
      </main>
    </div>
  );
}

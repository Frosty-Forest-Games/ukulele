import { useSearchParams } from 'react-router-dom';
import Tuner from '../components/Tuner';
import MetronomePanel from '../components/MetronomePanel';

const TABS = [
  { id: 'tuner', label: 'Tuner' },
  { id: 'metronome', label: 'Metronome' },
] as const;

export default function PracticePage() {
  const [params, setParams] = useSearchParams();
  const tab = params.get('tab') === 'metronome' ? 'metronome' : 'tuner';
  return (
    <div className="page">
      <h1>Practice</h1>
      <div className="chip-row" role="tablist" aria-label="Practice tools">
        {TABS.map((t) => (
          <button
            key={t.id}
            role="tab"
            className="chip"
            aria-selected={tab === t.id}
            onClick={() => setParams(t.id === 'tuner' ? {} : { tab: t.id }, { replace: true })}
          >
            {t.label}
          </button>
        ))}
      </div>
      <div className="card practice-card">{tab === 'tuner' ? <Tuner /> : <MetronomePanel />}</div>
      <div className="card">
        <p className="muted">Coming in Phase 7:</p>
        <ul className="plain-list">
          <li>
            <span className="phase-badge">Phase 7</span> Chord change trainer, section loop, practice log, setlists
          </li>
        </ul>
      </div>
    </div>
  );
}

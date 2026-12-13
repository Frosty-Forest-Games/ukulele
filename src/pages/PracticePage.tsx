import { useSearchParams } from 'react-router-dom';
import Tuner from '../components/Tuner';
import MetronomePanel from '../components/MetronomePanel';
import ChordTrainer from '../components/ChordTrainer';
import PracticeLog from '../components/PracticeLog';

const TABS = [
  { id: 'tuner', label: 'Tuner' },
  { id: 'metronome', label: 'Metronome' },
  { id: 'trainer', label: 'Chord changes' },
  { id: 'log', label: 'Log' },
] as const;
type TabId = (typeof TABS)[number]['id'];

export default function PracticePage() {
  const [params, setParams] = useSearchParams();
  const tab = (TABS.find((t) => t.id === params.get('tab'))?.id ?? 'tuner') as TabId;
  return (
    <div className="page">
      <h1>Practice</h1>
      <div className="chip-row practice-tabs" role="tablist" aria-label="Practice tools">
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
      <div className="card practice-card">
        {tab === 'tuner' && <Tuner />}
        {tab === 'metronome' && <MetronomePanel />}
        {tab === 'trainer' && <ChordTrainer />}
        {tab === 'log' && <PracticeLog />}
      </div>
      <div className="card">
        <p className="muted">Coming in Phase 7:</p>
        <ul className="plain-list">
          <li>
            <span className="phase-badge">Phase 7</span> Section loop, setlists
          </li>
        </ul>
      </div>
    </div>
  );
}

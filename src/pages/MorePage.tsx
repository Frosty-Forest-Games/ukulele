import { Link } from 'react-router-dom';
import { useOfflineReady } from '../lib/offline';
import { InstrumentSettings } from './ChordsPage';
import BackupCard from '../components/BackupCard';
import SyncCard from '../components/SyncCard';
import { DEFAULT_SETTINGS, updateSettings, useDeviceData, type Theme } from '../lib/store';

const THEMES: { value: Theme; label: string }[] = [
  { value: 'system', label: 'Same as device' },
  { value: 'light', label: 'Light' },
  { value: 'dark', label: 'Dark' },
];

export default function MorePage() {
  const offlineReady = useOfflineReady();
  const { settings } = useDeviceData();

  return (
    <div className="page">
      <h1>More</h1>
      <div className="card">
        <h2>Settings</h2>
        <div className="setting">
          <span id="theme-label">Theme</span>
          <div className="segmented" role="radiogroup" aria-labelledby="theme-label">
            {THEMES.map((t) => (
              <button
                key={t.value}
                role="radio"
                aria-checked={settings.theme === t.value}
                onClick={() => updateSettings({ theme: t.value })}
              >
                {t.label}
              </button>
            ))}
          </div>
        </div>
        <InstrumentSettings />
        <div className="setting">
          <span>Song text size: {Math.round((settings.textSize / DEFAULT_SETTINGS.textSize) * 100)}%</span>
          <button
            className="button ghost"
            disabled={settings.textSize === DEFAULT_SETTINGS.textSize}
            onClick={() => updateSettings({ textSize: DEFAULT_SETTINGS.textSize })}
          >
            Reset
          </button>
        </div>
      </div>
      <div className="card">
        <h2>Songs</h2>
        <p>
          <Link to="/import" className="button">
            Add a song
          </Link>
        </p>
        <p className="muted small">Paste a song from a chords website or a song file.</p>
      </div>
      <SyncCard />
      <BackupCard />
      <div className="card">
        <h2>Offline use</h2>
        <p>
          {offlineReady
            ? '✓ Saved on this device. The app works without internet.'
            : 'Saving the app on this device… (needs one visit while online)'}
        </p>
        <p className="muted small">
          To put the app on your phone's home screen: iPhone: tap Share, then "Add to Home Screen". Android
          (Chrome): tap the ⋮ menu, then "Add to Home screen" or "Install app".
        </p>
      </div>
      <div className="card">
        <p className="muted">Coming in later phases:</p>
        <ul className="plain-list">
          <li>
            <span className="phase-badge">Phase 7</span> Setlists
          </li>
          <li>
            <span className="phase-badge">Phase 5</span> Pronunciation defaults
          </li>
        </ul>
      </div>
      <p className="muted small">Version {__APP_VERSION__}</p>
    </div>
  );
}

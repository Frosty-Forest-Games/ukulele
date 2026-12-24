import { Link } from 'react-router-dom';
import { useOfflineReady } from '../lib/offline';
import InstrumentSettings from '../components/InstrumentSettings';
import BackupCard from '../components/BackupCard';
import SyncCard from '../components/SyncCard';
import LanguageDefaults from '../components/LanguageDefaults';
import { DEFAULT_SETTINGS, updateSettings, useDeviceData, type MetronomeSound, type Theme } from '../lib/store';
import { previewSound } from '../lib/metronome';

const METRONOME_SOUNDS: { value: MetronomeSound; label: string }[] = [
  { value: 'click', label: 'Click' },
  { value: 'wood', label: 'Wood block' },
];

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
          <span id="metronome-sound-label">Metronome sound</span>
          <div className="segmented" role="radiogroup" aria-labelledby="metronome-sound-label">
            {METRONOME_SOUNDS.map((m) => (
              <button
                key={m.value}
                role="radio"
                aria-checked={settings.metronomeSound === m.value}
                onClick={() => {
                  updateSettings({ metronomeSound: m.value });
                  previewSound(m.value);
                }}
              >
                {m.label}
              </button>
            ))}
          </div>
        </div>
        <LanguageDefaults />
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
        <p className="muted small">
          Paste a song from a chords website or a song file. Or <Link to="/import/many">add several songs at once</Link>.
        </p>
      </div>
      <div className="card">
        <h2>Setlists</h2>
        <p>
          <Link to="/setlists" className="button">
            Open setlists
          </Link>
        </p>
        <p className="muted small">Songs in order for a jam or a gig, to play through one after another.</p>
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
      <p className="muted small">Version {__APP_VERSION__}</p>
    </div>
  );
}

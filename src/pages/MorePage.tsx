import { useOfflineReady } from '../lib/offline';

export default function MorePage() {
  const offlineReady = useOfflineReady();

  return (
    <div className="page">
      <h1>More</h1>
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
            <span className="phase-badge">Phase 4</span> Import songs by copy-paste, backup export / import
          </li>
          <li>
            <span className="phase-badge">Phase 7</span> Setlists
          </li>
          <li>
            <span className="phase-badge">Phase 2+</span> Settings (theme, tuning, left-handed, pronunciation)
          </li>
        </ul>
      </div>
      <p className="muted small">Version {__APP_VERSION__}</p>
    </div>
  );
}

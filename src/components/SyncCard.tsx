import { askConfirm } from '../lib/dialog';
import { useState } from 'react';
import { Check, Cloud, CloudOff, Copy, RefreshCw } from 'lucide-react';
import { connect, disconnect, readSetupCode, setupCode, syncNow, useSyncStatus } from '../lib/syncClient';

const DEFAULT_REPO = 'nidhorghoggen/ukulele-data';

const timeAgo = (t?: number) => {
  if (!t) return 'not yet';
  const s = Math.round((Date.now() - t) / 1000);
  if (s < 60) return 'just now';
  if (s < 3600) return `${Math.round(s / 60)} min ago`;
  return new Date(t).toLocaleString();
};

/** Sync between devices: set up once per device, then it runs by itself. */
export default function SyncCard() {
  const status = useSyncStatus();
  const [repo, setRepo] = useState(DEFAULT_REPO);
  const [key, setKey] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [showCode, setShowCode] = useState(false);
  const [copied, setCopied] = useState(false);

  if (status.state === 'off') {
    const fromCode = readSetupCode(key);
    return (
      <div className="card sync-card">
        <h2>
          <CloudOff size={20} aria-hidden /> Sync between devices
        </h2>
        <p className="small">
          Keep songs, edits, statuses, notes, chord choices, setlists and practice time the same on your phone, computer and installed app. Set up
          once on each device (each browser and the installed app count separately).
        </p>
        <details className="sync-help">
          <summary>How to get an access key (once)</summary>
          <ol className="small">
            <li>
              On a computer, open{' '}
              <a href="https://github.com/settings/personal-access-tokens/new" target="_blank" rel="noopener noreferrer">
                GitHub → new access key
              </a>{' '}
              and sign in.
            </li>
            <li>Name: The Uke sync. Expiration: the longest offered (or No expiration).</li>
            <li>Repository access: Only select repositories → ukulele-data.</li>
            <li>
              Permissions: click "Add permissions", type "con" and tick Contents. Then, next to Contents in the list,
              change "Read-only" to "Read and write". (Metadata: Read-only may be added by itself; that's fine.)
            </li>
            <li>Press Generate, then copy the key (it starts with github_pat_). GitHub shows it only once.</li>
          </ol>
          <p className="small muted">
            On your other devices you don't need GitHub: on a connected device, tap "Connect another device" and paste
            that setup code here.
          </p>
        </details>
        <form
          className="details-form sync-form"
          onSubmit={async (e) => {
            e.preventDefault();
            setBusy(true);
            setError(null);
            const parsed = readSetupCode(key);
            const err = await connect(parsed?.repo ?? repo, parsed?.token ?? key);
            setBusy(false);
            if (err) setError(err);
            else setKey('');
          }}
        >
          {!fromCode && (
            <label className="field">
              <span>Repository</span>
              <input type="text" value={repo} onChange={(e) => setRepo(e.target.value)} autoCapitalize="off" autoCorrect="off" spellCheck={false} />
            </label>
          )}
          <label className="field">
            <span>Access key or setup code</span>
            <input
              type="password"
              value={key}
              onChange={(e) => setKey(e.target.value)}
              placeholder="github_pat_… or uke-sync:…"
              autoComplete="off"
              autoCapitalize="off"
              autoCorrect="off"
              spellCheck={false}
            />
            {fromCode && <small className="muted">Setup code for {fromCode.repo}.</small>}
          </label>
          <div>
            <button className="button" type="submit" disabled={busy || !key.trim()}>
              {busy ? 'Connecting…' : 'Connect this device'}
            </button>
          </div>
          {error && (
            <p className="error-text small" role="alert">
              {error}
            </p>
          )}
        </form>
      </div>
    );
  }

  const code = showCode ? setupCode() : null;
  return (
    <div className="card sync-card">
      <h2>
        <Cloud size={20} aria-hidden /> Sync between devices
      </h2>
      <p className={status.state === 'error' ? 'error-text' : ''} role="status" data-testid="sync-status">
        {status.state === 'syncing' && 'Syncing…'}
        {status.state === 'ok' && (
          <>
            <Check size={16} aria-hidden /> On. Last synced {timeAgo(status.lastSynced)}.
          </>
        )}
        {status.state === 'offline' && 'Offline: changes are kept and sync when you are back online.'}
        {status.state === 'error' && status.message}
      </p>
      <p className="muted small">
        Saved to the private repository {status.repo}. Changes go out a moment after you make them; other devices pick
        them up when you open or switch back to the app, and every minute while it's open.
      </p>
      <div className="backup-buttons">
        <button className="chip-button" onClick={() => void syncNow()} disabled={status.state === 'syncing'}>
          <RefreshCw size={16} aria-hidden /> Sync now
        </button>
        <button className="chip-button" onClick={() => setShowCode(!showCode)}>
          Connect another device
        </button>
        <button
          className="chip-button"
          onClick={async () => {
            if (await askConfirm('Stop syncing on this device? Everything stays on this device.', 'Stop syncing')) disconnect();
          }}
        >
          Disconnect
        </button>
      </div>
      {code && (
        <div className="setup-code">
          <p className="small">
            On the other device open More → Sync between devices and paste this code. Keep it private: it lets a device
            change your songs.
          </p>
          <div className="setup-code-row">
            <input type="text" readOnly value={code} aria-label="Setup code" onFocus={(e) => e.target.select()} />
            <button
              className="chip-button"
              onClick={async () => {
                try {
                  await navigator.clipboard.writeText(code);
                  setCopied(true);
                  setTimeout(() => setCopied(false), 2000);
                } catch {
                  // Clipboard blocked: the code can still be selected and copied by hand.
                }
              }}
            >
              <Copy size={16} aria-hidden /> {copied ? 'Copied' : 'Copy'}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

import { askConfirm } from '../lib/dialog';
import { useRef, useState } from 'react';
import { Download, Upload } from 'lucide-react';
import { backupFileName, countBackup, describeCounts, makeBackup, readBackup } from '../lib/backup';
import { getDeviceData, replaceDeviceData, useDeviceData } from '../lib/store';

const LAST_KEY = 'ukulele-last-backup';

/** Save everything on this device to a file, or bring it back from one. */
export default function BackupCard() {
  const data = useDeviceData();
  const fileRef = useRef<HTMLInputElement>(null);
  const [message, setMessage] = useState<{ text: string; error?: boolean } | null>(null);
  const [last, setLast] = useState(() => localStorage.getItem(LAST_KEY));
  const counts = countBackup(data);

  const saveBackup = async () => {
    const name = backupFileName();
    const json = JSON.stringify(makeBackup(getDeviceData()), null, 1);
    const file = new File([json], name, { type: 'application/json' });
    const done = () => {
      const now = new Date().toLocaleDateString();
      localStorage.setItem(LAST_KEY, now);
      setLast(now);
      setMessage({ text: `Backup saved as ${name}.` });
    };
    // Phones: the share sheet ("Save to Files", Drive, email…). Computers: a download.
    const touch = window.matchMedia('(pointer: coarse)').matches;
    if (touch && navigator.canShare?.({ files: [file] })) {
      try {
        await navigator.share({ files: [file], title: 'The Uke backup' });
        done();
        return;
      } catch (e) {
        if ((e as Error).name === 'AbortError') return; // closed the share sheet
      }
    }
    const url = URL.createObjectURL(file);
    const a = document.createElement('a');
    a.href = url;
    a.download = name;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    done();
  };

  const restore = async (file: File) => {
    const r = readBackup(await file.text());
    if (!r.ok) {
      setMessage({ text: r.error, error: true });
      return;
    }
    const when = r.backup.exportedAt ? new Date(r.backup.exportedAt).toLocaleString() : 'an unknown date';
    const ok = await askConfirm(
      `Restore the backup from ${when}?\n\nIt has: ${describeCounts(r.counts)}.\n\nEverything now saved on this device is replaced by it.`,
      'Restore',
      true,
    );
    if (!ok) return;
    replaceDeviceData(r.backup.data);
    setMessage({ text: `Backup restored: ${describeCounts(r.counts)}.` });
  };

  return (
    <div className="card">
      <h2>Backup</h2>
      <p className="small">
        A backup is one file with everything: your songs, statuses, favorites, notes, chord edits, setlists and practice
        log. Sync already copies all of this between your devices; a backup is an extra safety net. Save one now and then
        and keep it somewhere safe.
      </p>
      <p className="muted small" data-testid="backup-summary">
        On this device: {describeCounts(counts)}.{last && ` Last backup: ${last}.`}
      </p>
      <div className="backup-buttons">
        <button className="button" onClick={saveBackup}>
          <Download size={18} aria-hidden /> Save a backup
        </button>
        <button className="chip-button" onClick={() => fileRef.current?.click()}>
          <Upload size={18} aria-hidden /> Restore a backup
        </button>
        <input
          ref={fileRef}
          type="file"
          accept=".json,application/json"
          hidden
          aria-label="Backup file"
          onChange={(e) => {
            const f = e.target.files?.[0];
            e.target.value = '';
            if (f) void restore(f);
          }}
        />
      </div>
      {message && (
        <p className={message.error ? 'error-text small' : 'small'} role="status">
          {message.text}
        </p>
      )}
    </div>
  );
}

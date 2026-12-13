// Automatic syncing through a private GitHub repository: the app keeps one
// file there (data.json) with everything worth syncing. Each device reads it,
// merges it with its own changes (see sync.ts) and writes it back.
import { useSyncExternalStore } from 'react';
import { getDeviceData, replaceDeviceData, subscribe } from './store';
import { applyEntries, flatten, merge, sameEntries, stamp, stampUnknown, type Entries, type SyncFile } from './sync';

const CONF_KEY = 'ukulele-sync';
const FILE = 'data.json';
const PUSH_DELAY = 1500;
const PULL_EVERY = 60_000;

export interface SyncConfig {
  repo: string; // "owner/name"
  token: string;
  entries: Entries;
  lastSynced?: number;
}

export type SyncState = 'off' | 'syncing' | 'ok' | 'offline' | 'error';
export interface SyncStatus {
  state: SyncState;
  repo?: string;
  lastSynced?: number;
  message?: string;
}

// ---------- Saved settings ----------

function loadConfig(): SyncConfig | null {
  try {
    const c = JSON.parse(localStorage.getItem(CONF_KEY) ?? 'null');
    return c && typeof c.repo === 'string' && typeof c.token === 'string' ? { entries: {}, ...c } : null;
  } catch {
    return null;
  }
}

function saveConfig() {
  try {
    if (config) localStorage.setItem(CONF_KEY, JSON.stringify(config));
    else localStorage.removeItem(CONF_KEY);
  } catch {
    // storage full: keep going in memory
  }
}

// ---------- Status, for the screen ----------

let config: SyncConfig | null = null;
let status: SyncStatus = { state: 'off' };
const listeners = new Set<() => void>();
function setStatus(next: SyncStatus) {
  status = next;
  listeners.forEach((l) => l());
}
export function useSyncStatus(): SyncStatus {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    () => status,
  );
}
export const getSyncStatus = () => status;

// ---------- Talking to GitHub ----------

class SyncError extends Error {
  constructor(
    public kind: 'auth' | 'access' | 'conflict' | 'offline' | 'other',
    message: string,
  ) {
    super(message);
  }
}

const API = 'https://api.github.com';

async function gh(path: string, init: RequestInit & { raw?: boolean } = {}): Promise<Response> {
  if (!config) throw new SyncError('other', 'Not connected');
  let res: Response;
  try {
    res = await fetch(`${API}${path}`, {
      ...init,
      cache: 'no-store',
      headers: {
        Authorization: `Bearer ${config.token}`,
        Accept: init.raw ? 'application/vnd.github.raw+json' : 'application/vnd.github+json',
        'X-GitHub-Api-Version': '2022-11-28',
        ...(init.body ? { 'Content-Type': 'application/json' } : {}),
      },
    });
  } catch {
    throw new SyncError('offline', 'No internet connection. Changes are kept and sync when you are back online.');
  }
  if (res.status === 401) {
    throw new SyncError('auth', 'GitHub did not accept the access key. It may have expired: make a new one and connect again.');
  }
  return res;
}

function toBase64(text: string): string {
  const bytes = new TextEncoder().encode(text);
  let bin = '';
  for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(bin);
}

function fromBase64(b64: string): string {
  const bin = atob(b64.replace(/\s/g, ''));
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return new TextDecoder().decode(bytes);
}

/** The sync file in the repository, or null if there is none yet. */
async function readRemote(): Promise<{ sha: string; entries: Entries } | null> {
  const path = `/repos/${config!.repo}/contents/${FILE}`;
  const res = await gh(path);
  if (res.status === 404) {
    // No file yet, or no access to the repository: tell them apart.
    const repo = await gh(`/repos/${config!.repo}`);
    if (!repo.ok) {
      throw new SyncError('access', `Can't open the repository "${config!.repo}". Check its name, and that the access key may use it.`);
    }
    return null;
  }
  if (res.status === 403) throw new SyncError('access', 'The access key may not read this repository.');
  if (!res.ok) throw new SyncError('other', `GitHub answered ${res.status}. Trying again later.`);
  const meta = (await res.json()) as { sha: string; content?: string; encoding?: string };
  let text: string;
  if (meta.encoding === 'base64' && meta.content) text = fromBase64(meta.content);
  else {
    // Files over 1 MB come without content: fetch them as they are.
    const raw = await gh(path, { raw: true });
    if (!raw.ok) throw new SyncError('other', `GitHub answered ${raw.status}. Trying again later.`);
    text = await raw.text();
  }
  try {
    const file = JSON.parse(text) as SyncFile;
    return { sha: meta.sha, entries: file.entries ?? {} };
  } catch {
    throw new SyncError('other', `The file ${FILE} in the repository is damaged. Restore a backup to fix it.`);
  }
}

async function writeRemote(entries: Entries, sha: string | undefined) {
  const file: SyncFile = { app: 'the-uke', syncVersion: 1, entries };
  const res = await gh(`/repos/${config!.repo}/contents/${FILE}`, {
    method: 'PUT',
    body: JSON.stringify({
      message: 'Sync from The Uke',
      content: toBase64(JSON.stringify(file, null, 1)),
      ...(sha ? { sha } : {}),
    }),
  });
  if (res.status === 409 || res.status === 422) throw new SyncError('conflict', 'Changed elsewhere at the same moment');
  if (res.status === 403 || res.status === 404) {
    throw new SyncError('access', 'The access key may read but not save. Give it "Contents: Read and write" for this repository.');
  }
  if (!res.ok) throw new SyncError('other', `GitHub answered ${res.status}. Trying again later.`);
}

// ---------- Keeping track of changes on this device ----------

let lastFlat: Record<string, unknown> = {};
let pushTimer: ReturnType<typeof setTimeout> | undefined;
let pending = false; // changes not yet sent

function onDataChange() {
  if (!config) return;
  const next = flatten(getDeviceData());
  const stamped = stamp(config.entries, lastFlat, next, Date.now());
  lastFlat = next;
  if (stamped !== config.entries) {
    config.entries = stamped;
    saveConfig();
    pending = true;
    clearTimeout(pushTimer);
    pushTimer = setTimeout(() => void syncNow(), PUSH_DELAY);
  }
}

// ---------- One sync round ----------

let running: Promise<void> | null = null;
let again = false;

/** Reads the repository, merges, updates this device, and saves back. */
export function syncNow(): Promise<void> {
  if (!config) return Promise.resolve();
  if (running) {
    again = true;
    return running;
  }
  running = (async () => {
    setStatus({ ...status, state: 'syncing', repo: config!.repo });
    try {
      for (let attempt = 0; ; attempt++) {
        again = false;
        const remote = await readRemote();
        const local = config!.entries;
        const merged = remote ? merge(local, remote.entries) : local;
        if (!sameEntries(merged, local)) {
          // Changes from other devices: show them here.
          const applied = applyEntries(getDeviceData(), merged);
          lastFlat = flatten(applied);
          config!.entries = merged;
          saveConfig();
          replaceDeviceData(applied);
        }
        if (!remote || !sameEntries(merged, remote.entries)) {
          try {
            await writeRemote(merged, remote?.sha);
          } catch (e) {
            if (e instanceof SyncError && e.kind === 'conflict' && attempt < 4) continue;
            throw e;
          }
        }
        if (again && attempt < 4) continue;
        break;
      }
      pending = false;
      config!.lastSynced = Date.now();
      saveConfig();
      setStatus({ state: 'ok', repo: config!.repo, lastSynced: config!.lastSynced });
    } catch (e) {
      const err = e instanceof SyncError ? e : new SyncError('other', 'Something went wrong while syncing. Trying again later.');
      setStatus({
        state: err.kind === 'offline' ? 'offline' : 'error',
        repo: config?.repo,
        lastSynced: config?.lastSynced,
        message: err.message,
      });
    } finally {
      running = null;
    }
  })();
  return running;
}

// ---------- Connecting this device ----------

const SETUP_PREFIX = 'uke-sync:';

/** A one-line code with the repository and key, to connect another device by pasting it. */
export function setupCode(): string | null {
  return config ? SETUP_PREFIX + toBase64(JSON.stringify({ repo: config.repo, token: config.token })) : null;
}

/** Reads a pasted setup code, or null if it isn't one. */
export function readSetupCode(code: string): { repo: string; token: string } | null {
  const c = code.trim();
  if (!c.startsWith(SETUP_PREFIX)) return null;
  try {
    const v = JSON.parse(fromBase64(c.slice(SETUP_PREFIX.length)));
    return typeof v.repo === 'string' && typeof v.token === 'string' ? v : null;
  } catch {
    return null;
  }
}

/** Connects this device and syncs once. Resolves with an error message, or null when it worked. */
export async function connect(repo: string, token: string): Promise<string | null> {
  const r = repo.trim().replace(/^https:\/\/github\.com\//, '').replace(/\.git$/, '').replace(/\/$/, '');
  if (!/^[\w.-]+\/[\w.-]+$/.test(r)) return 'The repository should look like owner/name, for example nidhorghoggen/ukulele-data.';
  if (!token.trim()) return 'Paste the access key.';
  const previous = config;
  // What's on this device joins what's already in the repository.
  config = { repo: r, token: token.trim(), entries: stampUnknown({}, getDeviceData(), Date.now()) };
  lastFlat = flatten(getDeviceData());
  await syncNow();
  if (status.state === 'error' || status.state === 'offline') {
    const message = status.message ?? 'Could not connect.';
    config = previous;
    setStatus(previous ? { state: 'ok', repo: previous.repo, lastSynced: previous.lastSynced } : { state: 'off' });
    return message;
  }
  saveConfig();
  return null;
}

/** Stops syncing on this device. Everything stays on the device. */
export function disconnect() {
  clearTimeout(pushTimer);
  config = null;
  saveConfig();
  setStatus({ state: 'off' });
}

export const hasUnsentChanges = () => pending;

// ---------- Starting ----------

let started = false;
export function startSync() {
  if (started || typeof window === 'undefined') return;
  started = true;
  config = loadConfig();
  subscribe(onDataChange);
  if (config) {
    // Anything changed while syncing was off (or not yet recorded) gets recorded now.
    config.entries = stampUnknown(config.entries, getDeviceData(), Date.now());
    lastFlat = flatten(getDeviceData());
    setStatus({ state: 'ok', repo: config.repo, lastSynced: config.lastSynced });
    void syncNow();
  }
  const syncIfVisible = () => {
    if (config && document.visibilityState === 'visible') void syncNow();
  };
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') syncIfVisible();
    else if (pending && config) void syncNow(); // leaving the app: send changes now
  });
  window.addEventListener('online', syncIfVisible);
  setInterval(syncIfVisible, PULL_EVERY);
  // Connected or disconnected in another tab.
  window.addEventListener('storage', (e) => {
    if (e.key !== CONF_KEY) return;
    const other = loadConfig();
    if (!other) {
      if (config) disconnect();
    } else {
      config = config ? { ...other, entries: merge(config.entries, other.entries) } : other;
      lastFlat = flatten(getDeviceData());
      setStatus({ state: 'ok', repo: config.repo, lastSynced: config.lastSynced });
    }
  });
}

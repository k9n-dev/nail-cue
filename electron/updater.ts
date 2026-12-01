/**
 * Update check, main process only.
 * - auto (Windows NSIS, Linux AppImage): electron-updater downloads in the background and installs on quit.
 * - notify (macOS, Linux deb): one GET to the GitHub releases API, the result is shown in Settings.
 * - off: unpackaged (dev) runs and when the user disabled the check. No network call at all.
 * Failures never throw out of here, they become the 'error' state.
 */
import { app, shell } from 'electron';
import { autoUpdater } from 'electron-updater';
import {
  decideUpdateMode,
  isNewerVersion,
  latestReleaseApiUrl,
  parseLatestRelease,
  releasesUrlPrefix,
  type UpdateMode,
} from '@nailcue/core';
import type { UpdateStatus } from './ipc-channels';

/** Replaced by esbuild (scripts/build-electron.mjs) with package.json "repository". */
declare const __NAILCUE_REPO_URL__: string;

const FIRST_CHECK_DELAY_MS = 30_000;
const CHECK_INTERVAL_MS = 24 * 60 * 60 * 1000;
const REQUEST_TIMEOUT_MS = 15_000;
const MAX_RESPONSE_BYTES = 1_000_000;

const repoUrl = typeof __NAILCUE_REPO_URL__ === 'string' ? __NAILCUE_REPO_URL__ : '';

let enabled = false;
let applied = false;
let status: UpdateStatus = { mode: 'off', state: 'idle' };
let onChange: (status: UpdateStatus) => void = () => undefined;
let firstTimer: ReturnType<typeof setTimeout> | null = null;
let intervalTimer: ReturnType<typeof setInterval> | null = null;
let autoWired = false;
let inFlight: Promise<void> | null = null;

function currentMode(): UpdateMode {
  return decideUpdateMode({
    platform: process.platform,
    packaged: app.isPackaged,
    isAppImage: Boolean(process.env['APPIMAGE']),
    enabled,
  });
}

function setStatus(next: UpdateStatus): void {
  status = next;
  onChange(status);
}

export function getUpdateStatus(): UpdateStatus {
  return status;
}

function wireAutoUpdater(): void {
  if (autoWired) return;
  autoWired = true;
  autoUpdater.autoDownload = true;
  autoUpdater.autoInstallOnAppQuit = true;
  autoUpdater.allowDowngrade = false;
  autoUpdater.logger = null;
  // Events of a disabled updater (for example a download that was already running) are ignored.
  const whileAuto = (fn: () => void) => () => {
    if (status.mode === 'auto') fn();
  };
  autoUpdater.on('checking-for-update', whileAuto(() => setStatus({ mode: 'auto', state: 'checking' })));
  autoUpdater.on('update-not-available', whileAuto(() => setStatus({ mode: 'auto', state: 'up-to-date' })));
  autoUpdater.on('update-available', (info) => {
    if (status.mode === 'auto') setStatus({ mode: 'auto', state: 'available', version: String(info.version) });
  });
  autoUpdater.on('update-downloaded', (info) => {
    if (status.mode === 'auto') setStatus({ mode: 'auto', state: 'downloaded', version: String(info.version) });
  });
  autoUpdater.on('error', whileAuto(() => setStatus({ mode: 'auto', state: 'error' })));
}

async function checkAuto(): Promise<void> {
  wireAutoUpdater();
  try {
    await autoUpdater.checkForUpdates();
  } catch {
    setStatus({ mode: 'auto', state: 'error' });
  }
}

async function readLimitedJson(res: Response): Promise<unknown> {
  const text = await res.text();
  if (text.length > MAX_RESPONSE_BYTES) throw new Error('response too large');
  return JSON.parse(text) as unknown;
}

async function checkNotify(): Promise<void> {
  const apiUrl = latestReleaseApiUrl(repoUrl);
  if (!apiUrl) {
    setStatus({ mode: 'notify', state: 'error' });
    return;
  }
  setStatus({ mode: 'notify', state: 'checking' });
  try {
    // No credentials, no cookies, no custom identifiers: a plain unauthenticated GET.
    const res = await fetch(apiUrl, {
      headers: { Accept: 'application/vnd.github+json', 'User-Agent': `NailCue/${app.getVersion()}` },
      redirect: 'error',
      signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const latest = parseLatestRelease(await readLimitedJson(res), repoUrl);
    if (!latest) throw new Error('unexpected response');
    setStatus(
      isNewerVersion(latest.version, app.getVersion())
        ? { mode: 'notify', state: 'available', version: latest.version, url: latest.url }
        : { mode: 'notify', state: 'up-to-date' },
    );
  } catch {
    setStatus({ mode: 'notify', state: 'error' });
  }
}

/** Runs one check. Concurrent calls share the running check. Does nothing when the mode is off. */
export function checkForUpdatesNow(): Promise<UpdateStatus> {
  const mode = currentMode();
  if (mode === 'off') {
    setStatus({ mode: 'off', state: 'idle' });
    return Promise.resolve(status);
  }
  if (!inFlight) {
    inFlight = (mode === 'auto' ? checkAuto() : checkNotify()).finally(() => {
      inFlight = null;
    });
  }
  return inFlight.then(() => status);
}

function stopTimers(): void {
  if (firstTimer) clearTimeout(firstTimer);
  if (intervalTimer) clearInterval(intervalTimer);
  firstTimer = null;
  intervalTimer = null;
}

/** Applies the checkForUpdates setting: starts the delayed first check and the daily schedule, or stops both. */
export function applyUpdateSetting(isEnabled: boolean): void {
  if (applied && isEnabled === enabled) return; // unrelated settings change
  applied = true;
  enabled = isEnabled;
  stopTimers();
  const mode = currentMode();
  if (mode === 'off') {
    setStatus({ mode: 'off', state: 'idle' });
    return;
  }
  setStatus({ mode, state: 'idle' });
  firstTimer = setTimeout(() => {
    firstTimer = null;
    void checkForUpdatesNow();
  }, FIRST_CHECK_DELAY_MS);
  intervalTimer = setInterval(() => void checkForUpdatesNow(), CHECK_INTERVAL_MS);
  firstTimer.unref();
  intervalTimer.unref();
}

/** Registers the status listener and applies the initial setting. */
export function initUpdater(isEnabled: boolean, listener: (status: UpdateStatus) => void): void {
  onChange = listener;
  applyUpdateSetting(isEnabled);
}

/** Opens the release page from the last notify result. Only URLs below the repo's releases page are opened. */
export async function openReleasePage(): Promise<void> {
  const url = status.url;
  if (status.mode !== 'notify' || !url || !url.startsWith(releasesUrlPrefix(repoUrl))) return;
  await shell.openExternal(url);
}

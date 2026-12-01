import { app, BrowserWindow, ipcMain, session } from 'electron';
import Store from 'electron-store';
import { join } from 'node:path';
import {
  DEFAULT_SETTINGS,
  IPC,
  THRESHOLD_MAX,
  THRESHOLD_MIN,
  type NailCueSettings,
} from './ipc-channels';
import { installPermissionHandlers, openCameraSettings, requestCameraAccess } from './permissions';
import { APP_ORIGIN, originOf, registerAppProtocol, registerPrivilegedScheme } from './protocol';

const isDev = process.env['NAILCUE_DEV'] === '1';
const uiRoot = join(__dirname, '..', 'ui', 'browser');

/**
 * Content security policy. connect-src 'self' means the renderer cannot reach any remote host,
 * which enforces the "no network at runtime" promise. 'wasm-unsafe-eval' is required by MediaPipe.
 */
const CSP = [
  "default-src 'self'",
  "script-src 'self' 'wasm-unsafe-eval'",
  "connect-src 'self'",
  "img-src 'self' data: blob:",
  "media-src 'self' blob:",
  "style-src 'self' 'unsafe-inline'",
  "font-src 'self'",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'none'",
].join('; ');

registerPrivilegedScheme();

if (!app.requestSingleInstanceLock()) {
  app.quit();
}

const store = new Store<NailCueSettings>({ defaults: DEFAULT_SETTINGS });

function readSettings(): NailCueSettings {
  return { consentGiven: store.get('consentGiven'), threshold: store.get('threshold') };
}

function applySettingsPatch(patch: unknown): NailCueSettings {
  if (typeof patch === 'object' && patch !== null) {
    const p = patch as Record<string, unknown>;
    if (typeof p['consentGiven'] === 'boolean') store.set('consentGiven', p['consentGiven']);
    if (typeof p['threshold'] === 'number' && Number.isFinite(p['threshold'])) {
      store.set('threshold', Math.min(THRESHOLD_MAX, Math.max(THRESHOLD_MIN, p['threshold'])));
    }
  }
  return readSettings();
}

function registerIpc(): void {
  ipcMain.handle(IPC.cameraRequestAccess, () => requestCameraAccess());
  ipcMain.handle(IPC.cameraOpenSystemSettings, () => openCameraSettings());
  ipcMain.handle(IPC.settingsGet, () => readSettings());
  ipcMain.handle(IPC.settingsSet, (_event, patch: unknown) => applySettingsPatch(patch));
}

function createWindow(): BrowserWindow {
  const win = new BrowserWindow({
    width: 1000,
    height: 760,
    minWidth: 720,
    minHeight: 560,
    title: 'NailCue',
    backgroundColor: '#F1EBFF',
    icon: join(__dirname, '..', '..', 'assets', 'icons', 'icon.png'),
    webPreferences: {
      preload: join(__dirname, 'preload.cjs'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      webSecurity: true,
      // Keep detection running when the window is hidden or covered.
      backgroundThrottling: false,
    },
  });

  win.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
  win.webContents.on('will-navigate', (event, url) => {
    if (originOf(url) !== APP_ORIGIN) event.preventDefault();
  });
  win.webContents.on('console-message', (event) => {
    // Forwarded to stdout so dev runs can be checked without opening DevTools.
    console.log(`[renderer:${event.level}] ${event.message}`);
  });

  void win.loadURL(`${APP_ORIGIN}/index.html`);
  if (isDev) win.webContents.openDevTools({ mode: 'detach' });
  return win;
}

void app.whenReady().then(() => {
  registerAppProtocol(uiRoot);
  installPermissionHandlers();
  // Hard network block: only the bundled app, devtools and in-memory URLs are allowed.
  // MediaPipe tries to send telemetry to a Google host; this (plus CSP connect-src) stops it.
  session.defaultSession.webRequest.onBeforeRequest((details, callback) => {
    const allowed = /^(app|devtools|data|blob|chrome-extension):/.test(details.url);
    if (!allowed) console.log(`[net-block] ${details.url}`);
    callback({ cancel: !allowed });
  });
  session.defaultSession.webRequest.onHeadersReceived((details, callback) => {
    callback({
      responseHeaders: { ...details.responseHeaders, 'Content-Security-Policy': [CSP] },
    });
  });
  registerIpc();
  createWindow();

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow();
  });
});

app.on('second-instance', () => {
  const [win] = BrowserWindow.getAllWindows();
  if (win) {
    if (win.isMinimized()) win.restore();
    win.focus();
  }
});

app.on('window-all-closed', () => {
  app.quit();
});

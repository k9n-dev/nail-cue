import { app, powerMonitor, session } from 'electron';
import { join } from 'node:path';
import { broadcastCounter, broadcastSettings, broadcastStatus, broadcastUpdateStatus, registerIpc } from './ipc';
import {
  getStatus,
  hostWindowClosed,
  onMonitoringChange,
  runCommand,
  screenLocked,
  screenUnlocked,
  showDebug,
  systemResumed,
  systemSuspended,
} from './monitoring';
import { onCounterChange, readCounter } from './counter-store';
import { installPermissionHandlers } from './permissions';
import { registerAppProtocol, registerPrivilegedScheme } from './protocol';
import { isRequestAllowed } from './request-policy';
import { overlayWindowClosed, resolveUiLanguage } from './reminders';
import { applyLaunchAtLogin, readSettings } from './settings-store';
import { createTray, destroyTray, updateTray, type TrayActions } from './tray';
import { applyUpdateSetting, initUpdater } from './updater';
import { createDetectorWindow, onWindowClosed, openSettingsWindow, setCaptureExclusion } from './windows';

const uiRoot = join(__dirname, '..', 'ui', 'browser');

/**
 * Content security policy. connect-src 'self' means the renderer cannot reach any remote host.
 * The only network access is the main-process update check (see updater.ts, request-policy.ts). 'wasm-unsafe-eval' is required by MediaPipe.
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
app.setAppUserModelId('de.nailcue.app');

const trayActions: TrayActions = {
  start: () => void runCommand('start'),
  pause: () => void runCommand('pause'),
  stop: () => void runCommand('stop'),
  openSettings: () => void openSettingsWindow(),
  openStatistics: () => void openSettingsWindow('statistics'),
  openDebug: () => showDebug(),
  quit: () => app.quit(),
};

function refreshTray(): void {
  updateTray(getStatus(), resolveUiLanguage(readSettings()), readCounter(), trayActions);
}

function onSettingsChanged(): void {
  setCaptureExclusion(readSettings().excludeWindowsFromCapture);
  applyUpdateSetting(readSettings().checkForUpdates);
  broadcastSettings();
  refreshTray();
}

if (!app.requestSingleInstanceLock()) {
  app.quit();
} else {
  // Tray app: no dock icon on macOS (LSUIElement covers the packaged app).
  app.dock?.hide();

  void app.whenReady().then(() => {
    registerAppProtocol(uiRoot);
    installPermissionHandlers();
    // Hard network block: only the bundled app, devtools and in-memory URLs are allowed.
    // MediaPipe tries to send telemetry to a Google host; this (plus CSP connect-src) stops it.
    // Renderers (requests with a webContents) never reach a remote host. Only main-process requests
    // (the update check) may reach the GitHub release hosts, see request-policy.ts.
    session.defaultSession.webRequest.onBeforeRequest((details, callback) => {
      const allowed = isRequestAllowed(details.url, details.webContentsId !== undefined);
      if (!allowed) console.log(`[net-block] ${details.url}`);
      callback({ cancel: !allowed });
    });
    session.defaultSession.webRequest.onHeadersReceived((details, callback) => {
      callback({
        responseHeaders: { ...details.responseHeaders, 'Content-Security-Policy': [CSP] },
      });
    });

    registerIpc(onSettingsChanged);
    // Live updates: windows get the new counter, the tray menu shows the new summary.
    onCounterChange(() => {
      broadcastCounter();
      refreshTray();
    });
    onMonitoringChange(() => {
      broadcastStatus();
      refreshTray();
    });
    onWindowClosed((role) => {
      if (role === 'debug' || role === 'detector') hostWindowClosed(role);
      if (role === 'overlay') overlayWindowClosed();
    });

    // No camera start while the system sleeps or is locked; restarted afterwards if it was active.
    powerMonitor.on('suspend', systemSuspended);
    powerMonitor.on('resume', systemResumed);
    powerMonitor.on('lock-screen', screenLocked);
    powerMonitor.on('unlock-screen', screenUnlocked);

    const settings = readSettings();
    // Autostart only registers the app; the camera never starts on its own.
    applyLaunchAtLogin(settings.launchAtLogin);
    // Before any window exists, so no window is ever capturable against the user's choice.
    setCaptureExclusion(settings.excludeWindowsFromCapture);
    // Unpackaged runs and a disabled setting make this a no-op without any network call.
    initUpdater(settings.checkForUpdates, broadcastUpdateStatus);

    createTray(getStatus(), resolveUiLanguage(settings), readCounter(), trayActions);
    createDetectorWindow();
    if (!settings.consentGiven) openSettingsWindow();

    app.on('activate', () => {
      openSettingsWindow();
    });
  });

  app.on('second-instance', () => {
    openSettingsWindow();
  });

  // Tray app: closing every window must not quit. Quit is only available from the tray menu.
  app.on('window-all-closed', () => undefined);

  app.on('before-quit', () => {
    // Stops every engine host (and with it all camera tracks) before windows are torn down.
    void runCommand('stop');
    destroyTray();
  });
}

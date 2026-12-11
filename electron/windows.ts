import { BrowserWindow, nativeTheme, screen, type WebPreferences } from 'electron';
import { placeOverlay, type OverlayPosition } from '@nailcue/core';
import { join } from 'node:path';
import type { WindowRole } from './ipc-guard';
import { IPC_EVENTS, SETTINGS_PAGES, type SettingsPage } from './ipc-channels';
import { APP_ORIGIN, originOf } from './protocol';

/** webContents id -> role. Assigned here when a window is created, never taken from a renderer. */
export const roleRegistry = new Map<number, WindowRole>();

const windows = new Map<WindowRole, BrowserWindow>();
const closedListeners: Array<(role: WindowRole) => void> = [];

const OVERLAY_SIZE = { width: 440, height: 150 };

/** Mirrors settings.excludeWindowsFromCapture; set by setCaptureExclusion. Protected until told otherwise. */
let captureExcluded = true;

/** Matches `--nc-canvas` in ui/src/styles.scss, so a window does not flash the wrong theme while loading. */
const CANVAS = { light: '#fdfcff', dark: '#17132b' } as const;
function windowBackground(): string {
  return nativeTheme.shouldUseDarkColors ? CANVAS.dark : CANVAS.light;
}

/** Shared hardened web preferences for every window. */
function webPreferences(extra: WebPreferences = {}): WebPreferences {
  return {
    preload: join(__dirname, 'preload.cjs'),
    contextIsolation: true,
    nodeIntegration: false,
    sandbox: true,
    webSecurity: true,
    ...extra,
  };
}

function viewUrl(role: WindowRole, page?: SettingsPage): string {
  const pageParam = role === 'settings' && page && SETTINGS_PAGES.includes(page) ? `&page=${page}` : '';
  return `${APP_ORIGIN}/index.html?view=${role}${pageParam}`;
}

/** Creates a window with the common hardening and registers its role. */
function createWindow(
  role: WindowRole,
  options: Electron.BrowserWindowConstructorOptions,
  page?: SettingsPage,
): BrowserWindow {
  const win = new BrowserWindow({
    ...options,
    webPreferences: webPreferences(options.webPreferences),
  });
  win.setContentProtection(captureExcluded);
  const id = win.webContents.id;
  roleRegistry.set(id, role);
  windows.set(role, win);

  win.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
  win.webContents.on('will-navigate', (event, url) => {
    if (originOf(url) !== APP_ORIGIN) event.preventDefault();
  });
  win.webContents.on('console-message', (event) => {
    // Forwarded to stdout so dev runs can be checked without opening DevTools.
    console.log(`[renderer:${event.level}] ${event.message}`);
  });
  win.on('closed', () => {
    roleRegistry.delete(id);
    // A window that was replaced (recreateDetectorWindow) must not report its role as closed.
    if (windows.get(role) !== win) return;
    windows.delete(role);
    for (const cb of closedListeners) cb(role);
  });

  void win.loadURL(viewUrl(role, page));
  return win;
}

export function onWindowClosed(cb: (role: WindowRole) => void): void {
  closedListeners.push(cb);
}

export function getWindow(role: WindowRole): BrowserWindow | undefined {
  const win = windows.get(role);
  return win && !win.isDestroyed() ? win : undefined;
}

/** Sends a push message to the window with `role`, if it exists. */
export function sendTo(role: WindowRole, channel: string, payload?: unknown): void {
  getWindow(role)?.webContents.send(channel, payload);
}

function reveal(win: BrowserWindow): void {
  if (win.isMinimized()) win.restore();
  win.show();
  win.focus();
}

/** Opens the settings window, optionally directly on `page` (new window: URL, existing: push). */
export function openSettingsWindow(page?: SettingsPage): BrowserWindow {
  const existing = getWindow('settings');
  if (existing) {
    reveal(existing);
    if (page) sendTo('settings', IPC_EVENTS.navigate, page);
    return existing;
  }
  return createWindow(
    'settings',
    {
      width: 760,
      height: 780,
      minWidth: 520,
      minHeight: 480,
      title: 'NailCue',
      backgroundColor: windowBackground(),
      icon: join(__dirname, '..', '..', 'assets', 'icons', 'icon.png'),
    },
    page,
  );
}

/** Returns true if the window was newly created. */
export function openDebugWindow(): { window: BrowserWindow; created: boolean } {
  const existing = getWindow('debug');
  if (existing) {
    reveal(existing);
    return { window: existing, created: false };
  }
  const win = createWindow('debug', {
    width: 1000,
    height: 760,
    minWidth: 720,
    minHeight: 560,
    title: 'NailCue – Debug',
    backgroundColor: windowBackground(),
    icon: join(__dirname, '..', '..', 'assets', 'icons', 'icon.png'),
    // Keep detection running when the window is covered.
    webPreferences: { backgroundThrottling: false },
  });
  return { window: win, created: true };
}

/** The hidden engine host. Never shown; it only owns the camera and runs the detector. */
export function createDetectorWindow(): BrowserWindow {
  const win = createWindow('detector', {
    show: false,
    skipTaskbar: true,
    width: 320,
    height: 240,
    webPreferences: { backgroundThrottling: false },
  });
  win.webContents.once('did-finish-load', () => {
    console.log('[main] detector window loaded');
  });
  return win;
}

/**
 * Replaces the hidden detector window with a fresh renderer. Needed when its getUserMedia hangs:
 * Chromium serves those calls one after another per frame, so only a new renderer recovers.
 * The old window is unregistered first, so its late messages and its close are ignored.
 */
export function recreateDetectorWindow(): BrowserWindow {
  const old = windows.get('detector');
  if (old) {
    if (!old.isDestroyed()) {
      roleRegistry.delete(old.webContents.id);
      old.destroy();
    }
    windows.delete('detector');
  }
  return createDetectorWindow();
}

/** The overlay position for the current cursor/display situation. */
function overlayOrigin(mode: OverlayPosition): { x: number; y: number } {
  return placeOverlay({
    mode,
    cursor: screen.getCursorScreenPoint(),
    size: OVERLAY_SIZE,
    displays: screen.getAllDisplays(),
    primary: screen.getPrimaryDisplay(),
  });
}

/** Small frameless, non-focusable reminder window. Positioned on every reminder, see positionOverlay. */
export function createOverlayWindow(mode: OverlayPosition = 'corner'): BrowserWindow {
  const win = createWindow('overlay', {
    show: false,
    frame: false,
    transparent: true,
    resizable: false,
    movable: false,
    minimizable: false,
    maximizable: false,
    fullscreenable: false,
    hasShadow: false,
    focusable: false,
    skipTaskbar: true,
    alwaysOnTop: true,
    acceptFirstMouse: true,
    width: OVERLAY_SIZE.width,
    height: OVERLAY_SIZE.height,
    ...overlayOrigin(mode),
  });
  if (process.platform === 'darwin') {
    // Without this the overlay lives on the Space where it was created and never shows over
    // another app's fullscreen Space. skipTransformProcessType keeps the app out of the Dock.
    win.setVisibleOnAllWorkspaces(true, { visibleOnFullScreen: true, skipTransformProcessType: true });
    win.setAlwaysOnTop(true, 'screen-saver');
  }
  return win;
}

/** Re-places the overlay (near the cursor or in the corner) right before it is shown. */
export function positionOverlay(win: BrowserWindow, mode: OverlayPosition): void {
  const { x, y } = overlayOrigin(mode);
  win.setBounds({ x, y, width: OVERLAY_SIZE.width, height: OVERLAY_SIZE.height });
}

/**
 * Best effort, same mechanism as e.g. KeePassXC: asks the OS to leave every NailCue window out of
 * screenshots and screen sharing (macOS sharing type none, Windows WDA_EXCLUDEFROMCAPTURE).
 * Applies to open windows right away and to every window created later.
 */
export function setCaptureExclusion(excluded: boolean): void {
  captureExcluded = excluded;
  for (const win of windows.values()) {
    if (!win.isDestroyed()) win.setContentProtection(excluded);
  }
}

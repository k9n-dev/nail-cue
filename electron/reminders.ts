import { app, Notification } from 'electron';
import { reminderText, resolveLanguage, type Language, type NailCueSettings, type OverlayPosition } from '@nailcue/core';
import { IPC_EVENTS, type OverlayPayload } from './ipc-channels';
import { mainTexts } from './main-texts';
import { applyCaptureExclusion, createOverlayWindow, getWindow, positionOverlay } from './windows';

interface OverlayRequest {
  payload: OverlayPayload;
  position: OverlayPosition;
  excludeFromCapture: boolean;
}

const OVERLAY_DURATION_MS = 8000;
/** Extra time for the renderer's fade-out before the window is hidden. */
const FADE_OUT_MS = 500;

let overlayReady = false;
let pending: OverlayRequest | null = null;
let hideTimer: NodeJS.Timeout | null = null;

export function resolveUiLanguage(settings: Pick<NailCueSettings, 'language'>): Language {
  return resolveLanguage(settings.language, app.getLocale());
}

function showNotification(text: string, lang: Language): void {
  if (!Notification.isSupported()) return;
  new Notification({ title: mainTexts(lang).notificationTitle, body: text, silent: true }).show();
}

function deliver(request: OverlayRequest): void {
  const { payload } = request;
  const win = getWindow('overlay');
  if (!win) return;
  applyCaptureExclusion(win, request.excludeFromCapture);
  positionOverlay(win, request.position);
  win.webContents.send(IPC_EVENTS.overlayShow, payload);
  win.showInactive();
  if (hideTimer) clearTimeout(hideTimer);
  hideTimer = setTimeout(hideOverlay, payload.durationMs + FADE_OUT_MS);
}

function showOverlay(text: string, lang: Language, settings: NailCueSettings): void {
  const request: OverlayRequest = {
    payload: { text, durationMs: OVERLAY_DURATION_MS, language: lang },
    position: settings.overlayPosition,
    excludeFromCapture: settings.excludeOverlayFromCapture,
  };
  if (!getWindow('overlay')) {
    overlayReady = false;
    createOverlayWindow(request.position);
  }
  if (overlayReady) deliver(request);
  else pending = request;
}

/** Called when the overlay renderer registered its listener. */
export function overlayRendererReady(): void {
  overlayReady = true;
  if (pending) {
    const request = pending;
    pending = null;
    deliver(request);
  }
}

export function hideOverlay(): void {
  if (hideTimer) clearTimeout(hideTimer);
  hideTimer = null;
  getWindow('overlay')?.hide();
}

/** The overlay window was closed or destroyed; a new one is created on the next reminder. */
export function overlayWindowClosed(): void {
  overlayReady = false;
  pending = null;
  if (hideTimer) clearTimeout(hideTimer);
  hideTimer = null;
}

/** Shows a reminder in the style chosen in the settings. Text only, never any image data. */
export function showReminder(settings: NailCueSettings): void {
  const lang = resolveUiLanguage(settings);
  const text = reminderText(settings, lang);
  if (settings.reminderStyle === 'notification') showNotification(text, lang);
  else showOverlay(text, lang, settings);
}

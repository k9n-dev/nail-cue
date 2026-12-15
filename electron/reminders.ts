import { app, BrowserWindow, Notification } from 'electron';
import {
  getOverlayTemplate,
  overlayText,
  pickJiggle,
  pickTemplate,
  reminderText,
  resolveLanguage,
  type Language,
  type NailCueSettings,
  type OverlayPosition,
  type ReminderSource,
} from '@nailcue/core';
import { recordReminder } from './counter-store';
import { IPC_EVENTS, type OverlayPayload } from './ipc-channels';
import { mainTexts } from './main-texts';
import { nextNotificationStatus, type NotificationOutcome, type NotificationStatus } from './notification-status';
import { createOverlayWindow, getWindow, positionOverlay } from './windows';

interface OverlayRequest {
  payload: OverlayPayload;
  position: OverlayPosition;
}

const OVERLAY_DURATION_MS = 8000;
/** Extra time for the renderer's fade-out before the window is hidden. */
const FADE_OUT_MS = 500;
const NOTIFICATION_RELEASE_MS = 60_000;

let overlayReady = false;
let pending: OverlayRequest | null = null;
let hideTimer: NodeJS.Timeout | null = null;
/** Last template shown, kept in memory only, so the same one is not shown twice in a row. */
let lastTemplateId: string | null = null;

export function resolveUiLanguage(settings: Pick<NailCueSettings, 'language'>): Language {
  return resolveLanguage(settings.language, app.getLocale());
}

let notificationStatus: NotificationStatus = 'unknown';
/** Strong references, so a notification is not garbage collected before its events fire. */
const liveNotifications = new Set<Notification>();

export function getNotificationStatus(): NotificationStatus {
  return notificationStatus;
}

function setNotificationStatus(outcome: NotificationOutcome): void {
  const next = nextNotificationStatus(outcome);
  if (next === notificationStatus) return;
  notificationStatus = next;
  for (const win of BrowserWindow.getAllWindows()) {
    if (!win.isDestroyed()) win.webContents.send(IPC_EVENTS.notificationStatus, next);
  }
}

/**
 * Tries a system notification. If the OS refuses it (e.g. macOS does not allow notifications for an
 * ad-hoc signed app), the reminder is shown as overlay instead, so it is never lost silently.
 * Every attempt is a real try, so enabling notifications in the OS settings takes effect right away.
 */
function showNotification(text: string, lang: Language, settings: NailCueSettings): void {
  if (!Notification.isSupported()) {
    setNotificationStatus('unsupported');
    showOverlay(text, lang, settings);
    return;
  }
  const n = new Notification({ title: mainTexts(lang).notificationTitle, body: text, silent: true });
  liveNotifications.add(n);
  const release = (): void => {
    liveNotifications.delete(n);
  };
  n.once('show', () => setNotificationStatus('shown'));
  n.once('failed', (_event, error) => {
    console.log(`[main] notification failed, showing overlay instead: ${error}`);
    release();
    setNotificationStatus('failed');
    showOverlay(text, lang, settings);
  });
  n.once('close', release);
  n.once('click', release);
  // Drop the reference eventually even if the OS never reports close.
  setTimeout(release, NOTIFICATION_RELEASE_MS);
  n.show();
}

function deliver(request: OverlayRequest): void {
  const { payload } = request;
  const win = getWindow('overlay');
  if (!win) return;
  positionOverlay(win, request.position);
  win.webContents.send(IPC_EVENTS.overlayShow, payload);
  win.showInactive();
  if (hideTimer) clearTimeout(hideTimer);
  hideTimer = setTimeout(hideOverlay, payload.durationMs + FADE_OUT_MS);
}

/** Text typed for a template wins, then explicit custom wording, then the template's own text. */
function overlayPayload(text: string, lang: Language, settings: NailCueSettings): OverlayPayload {
  const templateId = pickTemplate(settings.overlayTemplates, lastTemplateId);
  lastTemplateId = templateId;
  const hasCustomWording = settings.reminderPreset === 'custom' && settings.customWording.trim() !== '';
  const template = getOverlayTemplate(templateId);
  return {
    text: overlayText(template, settings.overlayTemplateTexts, text, hasCustomWording, lang),
    durationMs: OVERLAY_DURATION_MS,
    language: lang,
    templateId,
    jiggle: pickJiggle(settings.overlayJiggle),
  };
}
function showOverlay(text: string, lang: Language, settings: NailCueSettings): void {
  const request: OverlayRequest = {
    payload: overlayPayload(text, lang, settings),
    position: settings.overlayPosition,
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

/**
 * Shows a reminder in the style chosen in the settings. Text only, never any image data.
 * A detection reminder is counted once, whether it ends up as notification or as overlay fallback.
 */
export function showReminder(settings: NailCueSettings, source: ReminderSource): void {
  const lang = resolveUiLanguage(settings);
  const text = reminderText(settings, lang);
  if (settings.reminderStyle === 'notification') showNotification(text, lang, settings);
  else showOverlay(text, lang, settings);
  recordReminder(source, settings);
}

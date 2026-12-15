import { app } from 'electron';
import Store from 'electron-store';
import {
  applyPatch,
  DEFAULT_SETTINGS,
  isLegacySettings,
  sanitizeSettings,
  type NailCueSettings,
} from '@nailcue/core';

/** Only validated settings are stored: no frames, no detection history. */
// The cast is only for typing: conf derives dotted-path keys from `Record<string, string>` fields
// (overlayTemplateTexts), which NailCueSettings cannot satisfy. Values are always whole-store and sanitised.
const store = new Store<NailCueSettings>({ defaults: DEFAULT_SETTINGS as never });

/** Reads through sanitizeSettings, so a hand-edited or older file can never yield invalid values. */
export function readSettings(): NailCueSettings {
  const raw: unknown = store.store;
  const settings = sanitizeSettings(raw);
  // Persist the migration once, so the legacy key is gone and the migration never re-applies.
  if (isLegacySettings(raw)) store.store = settings;
  return settings;
}

/** Applies an untrusted patch, persists the validated result and returns it. */
export function patchSettings(patch: unknown): NailCueSettings {
  const next = applyPatch(readSettings(), patch);
  store.store = next;
  return next;
}

/** Autostart only makes sense for the installed app; dev runs would register the electron binary. */
export function isLaunchAtLoginSupported(): boolean {
  return app.isPackaged;
}

/** Applies launchAtLogin. Returns whether it was applied. Never starts the camera. */
export function applyLaunchAtLogin(enabled: boolean): boolean {
  if (!isLaunchAtLoginSupported()) return false;
  app.setLoginItemSettings({ openAtLogin: enabled });
  return true;
}

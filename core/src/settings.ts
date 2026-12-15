import { DEFAULT_QUIET_HOURS, type QuietHours } from './quiet-hours';
import { DEFAULT_OVERLAY_TEMPLATES, OVERLAY_TEMPLATE_IDS, sanitizeOverlayTemplates } from './overlay-templates';
import { OVERLAY_POSITIONS, type OverlayPosition } from './overlay-position';

/** Single source of truth for settings defaults, ranges and validation. Pure, no I/O. */

export type ReminderStyle = 'overlay' | 'notification';
export type ReminderPreset = 'fingers' | 'pause' | 'hands' | 'breath' | 'custom';
export type LanguageSetting = 'system' | 'de' | 'en';

export const REMINDER_STYLES: readonly ReminderStyle[] = ['overlay', 'notification'];
export const REMINDER_PRESETS: readonly ReminderPreset[] = ['fingers', 'pause', 'hands', 'breath', 'custom'];
export const LANGUAGE_SETTINGS: readonly LanguageSetting[] = ['system', 'de', 'en'];

export interface NailCueSettings {
  /** The user has read and accepted the privacy explanation at least once. */
  consentGiven: boolean;
  /** Near-mouth threshold in eye distances (higher = more sensitive). */
  threshold: number;
  /** Seconds the hand must stay near the mouth before a reminder. */
  dwellSeconds: number;
  /** Minimum seconds between two reminders. */
  cooldownSeconds: number;
  quietHours: QuietHours;
  reminderStyle: ReminderStyle;
  reminderPreset: ReminderPreset;
  /** Used when reminderPreset is 'custom'; empty falls back to the default preset. */
  customWording: string;
  /** Overlay placement: near the mouse cursor or fixed top-right corner. Native notifications cannot be placed. */
  overlayPosition: OverlayPosition;
  /**
   * Best effort: ask the OS to leave all NailCue windows (settings, debug view with camera image,
   * overlay) out of screenshots and screen sharing. Off is needed for own screenshots/bug reports.
   */
  excludeWindowsFromCapture: boolean;
  /**
   * Ids of the selected built-in overlay templates (colours and text). One is picked at random per
   * overlay reminder. Empty falls back to the classic look. Ignored by the notification style.
   */
  overlayTemplates: string[];
  /**
   * Own text per template id, typed directly into the template's preview. A missing or empty entry
   * means the template's default text. Wins over the template text and over the general custom wording.
   */
  overlayTemplateTexts: Record<string, string>;
  /** Randomly shake the overlay briefly when it appears. Never when the OS asks for reduced motion. */
  overlayJiggle: boolean;
  language: LanguageSetting;
  launchAtLogin: boolean;
  /**
   * Preferred camera (MediaDeviceInfo.deviceId). Empty = "Automatic selection": follow the system
   * default camera. A stored id is kept even while that camera is unplugged and used again once it is back.
   */
  cameraDeviceId: string;
  /** Ask GitHub (main process only) whether a newer release exists. Nothing else is sent. */
  checkForUpdates: boolean;
}

export const THRESHOLD_RANGE = { min: 0.1, max: 1.0, step: 0.05 } as const;
export const DWELL_SECONDS_RANGE = { min: 0.5, max: 10, step: 0.5 } as const;
export const COOLDOWN_SECONDS_RANGE = { min: 5, max: 3600, step: 1 } as const;
export const MINUTE_OF_DAY_MAX = 1439;
export const CUSTOM_WORDING_MAX_LENGTH = 80;
export const CAMERA_DEVICE_ID_MAX_LENGTH = 512;

export const DEFAULT_SETTINGS: NailCueSettings = {
  consentGiven: false,
  threshold: 0.2,
  dwellSeconds: 1.5,
  cooldownSeconds: 10,
  quietHours: { ...DEFAULT_QUIET_HOURS },
  reminderStyle: 'overlay',
  reminderPreset: 'fingers',
  customWording: '',
  overlayPosition: 'cursor',
  excludeWindowsFromCapture: true,
  overlayTemplates: [...DEFAULT_OVERLAY_TEMPLATES],
  overlayTemplateTexts: {},
  overlayJiggle: false,
  language: 'system',
  launchAtLogin: false,
  cameraDeviceId: '',
  checkForUpdates: true,
};

function isRecord(v: unknown): v is Record<string, unknown> {
  return typeof v === 'object' && v !== null && !Array.isArray(v);
}

function has(obj: Record<string, unknown>, key: string): boolean {
  return Object.prototype.hasOwnProperty.call(obj, key);
}

function clampNumber(v: unknown, min: number, max: number, fallback: number): number {
  if (typeof v !== 'number' || !Number.isFinite(v)) return fallback;
  return Math.min(max, Math.max(min, v));
}

function minuteOfDay(v: unknown, fallback: number): number {
  if (typeof v !== 'number' || !Number.isFinite(v)) return fallback;
  return Math.min(MINUTE_OF_DAY_MAX, Math.max(0, Math.round(v)));
}

function oneOf<T extends string>(v: unknown, allowed: readonly T[], fallback: T): T {
  return typeof v === 'string' && (allowed as readonly string[]).includes(v) ? (v as T) : fallback;
}

/** Trims, strips control characters, collapses whitespace and limits the length. */
export function sanitizeCustomWording(v: unknown): string {
  if (typeof v !== 'string') return '';
  // eslint-disable-next-line no-control-regex
  const cleaned = v.replace(/[\u0000-\u001f\u007f-\u009f]+/g, ' ').replace(/\s+/g, ' ').trim();
  return Array.from(cleaned).slice(0, CUSTOM_WORDING_MAX_LENGTH).join('').trim();
}

/** Keeps entries of known template ids with non-empty, sanitised text; anything else is dropped. */
export function sanitizeOverlayTemplateTexts(v: unknown): Record<string, string> {
  const result: Record<string, string> = {};
  if (!isRecord(v)) return result;
  for (const id of OVERLAY_TEMPLATE_IDS) {
    if (!has(v, id)) continue;
    const text = sanitizeCustomWording(v[id]);
    if (text !== '') result[id] = text;
  }
  return result;
}

/** Device ids are opaque strings; keep printable ones of sane length, anything else means "automatic". */
export function sanitizeCameraDeviceId(v: unknown): string {
  if (typeof v !== 'string' || v.length > CAMERA_DEVICE_ID_MAX_LENGTH) return '';
  // eslint-disable-next-line no-control-regex
  return /[\u0000-\u001f\u007f-\u009f]/.test(v) ? '' : v.trim();
}

function sanitizeQuietHours(raw: unknown, base: QuietHours): QuietHours {
  if (!isRecord(raw)) return { ...base };
  return {
    isEnabled: has(raw, 'isEnabled') && typeof raw['isEnabled'] === 'boolean' ? raw['isEnabled'] : base.isEnabled,
    startMinute: has(raw, 'startMinute') ? minuteOfDay(raw['startMinute'], base.startMinute) : base.startMinute,
    endMinute: has(raw, 'endMinute') ? minuteOfDay(raw['endMinute'], base.endMinute) : base.endMinute,
  };
}

/** Applies only the fields present in `patch` on top of a valid `base`; everything else is kept. */
function merge(base: NailCueSettings, raw: unknown): NailCueSettings {
  if (!isRecord(raw)) {
    return {
      ...base,
      quietHours: { ...base.quietHours },
      overlayTemplates: [...base.overlayTemplates],
      overlayTemplateTexts: { ...base.overlayTemplateTexts },
    };
  }
  const r = raw;
  const pick = <K extends keyof NailCueSettings>(key: K, fn: (v: unknown) => NailCueSettings[K]): NailCueSettings[K] =>
    has(r, key) ? fn(r[key]) : base[key];
  return {
    consentGiven: pick('consentGiven', (v) => (typeof v === 'boolean' ? v : base.consentGiven)),
    threshold: pick('threshold', (v) =>
      clampNumber(v, THRESHOLD_RANGE.min, THRESHOLD_RANGE.max, base.threshold),
    ),
    dwellSeconds: pick('dwellSeconds', (v) =>
      clampNumber(v, DWELL_SECONDS_RANGE.min, DWELL_SECONDS_RANGE.max, base.dwellSeconds),
    ),
    cooldownSeconds: pick('cooldownSeconds', (v) =>
      clampNumber(v, COOLDOWN_SECONDS_RANGE.min, COOLDOWN_SECONDS_RANGE.max, base.cooldownSeconds),
    ),
    quietHours: has(r, 'quietHours') ? sanitizeQuietHours(r['quietHours'], base.quietHours) : { ...base.quietHours },
    reminderStyle: pick('reminderStyle', (v) => oneOf(v, REMINDER_STYLES, base.reminderStyle)),
    reminderPreset: pick('reminderPreset', (v) => oneOf(v, REMINDER_PRESETS, base.reminderPreset)),
    customWording: pick('customWording', (v) => (typeof v === 'string' ? sanitizeCustomWording(v) : base.customWording)),
    overlayPosition: pick('overlayPosition', (v) => oneOf(v, OVERLAY_POSITIONS, base.overlayPosition)),
    excludeWindowsFromCapture: pick('excludeWindowsFromCapture', (v) =>
      typeof v === 'boolean' ? v : base.excludeWindowsFromCapture,
    ),
    overlayTemplates:
      has(r, 'overlayTemplates') && Array.isArray(r['overlayTemplates'])
        ? sanitizeOverlayTemplates(r['overlayTemplates'])
        : [...base.overlayTemplates],
    overlayTemplateTexts:
      has(r, 'overlayTemplateTexts') && isRecord(r['overlayTemplateTexts'])
        ? sanitizeOverlayTemplateTexts(r['overlayTemplateTexts'])
        : { ...base.overlayTemplateTexts },
    overlayJiggle: pick('overlayJiggle', (v) => (typeof v === 'boolean' ? v : base.overlayJiggle)),
    language: pick('language', (v) => oneOf(v, LANGUAGE_SETTINGS, base.language)),
    launchAtLogin: pick('launchAtLogin', (v) => (typeof v === 'boolean' ? v : base.launchAtLogin)),
    cameraDeviceId: pick('cameraDeviceId', sanitizeCameraDeviceId),
    checkForUpdates: pick('checkForUpdates', (v) => (typeof v === 'boolean' ? v : base.checkForUpdates)),
  };
}

/** Old defaults, used to tell "never changed" from an explicit choice when migrating. */
const LEGACY_DEFAULT_COOLDOWN_MINUTES = 10;
const LEGACY_DEFAULT_PRESET: ReminderPreset = 'pause';

/** Keys of older settings files that are renamed or converted by migrateSettings. */
const LEGACY_KEYS = ['cooldownMinutes', 'excludeOverlayFromCapture'] as const;

/** True for settings that still contain a key from an older version. */
export function isLegacySettings(raw: unknown): boolean {
  return isRecord(raw) && LEGACY_KEYS.some((key) => has(raw, key));
}

/**
 * Migrates pre-seconds settings: an explicitly changed cooldown is converted to seconds, the old
 * defaults (10 minutes, preset 'pause') become the new defaults (10 seconds, preset 'fingers').
 * Non-legacy input is returned unchanged.
 */
export function migrateSettings(raw: unknown): unknown {
  if (!isLegacySettings(raw)) return raw;
  const source = raw as Record<string, unknown>;
  const { cooldownMinutes, excludeOverlayFromCapture, ...rest } = source;
  const migrated: Record<string, unknown> = { ...rest };

  if (has(source, 'cooldownMinutes')) {
    if (typeof cooldownMinutes === 'number' && Number.isFinite(cooldownMinutes)) {
      migrated['cooldownSeconds'] =
        cooldownMinutes === LEGACY_DEFAULT_COOLDOWN_MINUTES ? DEFAULT_SETTINGS.cooldownSeconds : cooldownMinutes * 60;
    } else {
      delete migrated['cooldownSeconds'];
    }
    if (migrated['reminderPreset'] === LEGACY_DEFAULT_PRESET) {
      migrated['reminderPreset'] = DEFAULT_SETTINGS.reminderPreset;
    }
  }

  // The overlay-only switch now covers all windows. The old key wins, because electron-store
  // already merged the new key's default into the file.
  if (has(source, 'excludeOverlayFromCapture')) migrated['excludeWindowsFromCapture'] = excludeOverlayFromCapture;

  return migrated;
}

/** Repairs untrusted/stored data field by field. Unknown keys are dropped, bad values reset to defaults. */
export function sanitizeSettings(raw: unknown): NailCueSettings {
  return merge(DEFAULT_SETTINGS, migrateSettings(raw));
}

/** Applies an untrusted partial patch to valid settings. Invalid fields keep their current value. */
export function applyPatch(current: NailCueSettings, patch: unknown): NailCueSettings {
  return merge(sanitizeSettings(current), patch);
}

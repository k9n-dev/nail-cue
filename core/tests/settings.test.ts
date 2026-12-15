import { describe, expect, it } from 'vitest';
import {
  DEFAULT_SETTINGS,
  applyPatch,
  isLegacySettings,
  sanitizeCustomWording,
  sanitizeSettings,
} from '../src/settings';
import { PRESET_TEXTS } from '../src/wording';
import { DEFAULT_NEAR_THRESHOLD } from '../src/features';

describe('defaults', () => {
  it('uses threshold 0.2 everywhere', () => {
    expect(DEFAULT_SETTINGS.threshold).toBe(0.2);
    expect(DEFAULT_NEAR_THRESHOLD).toBe(0.2);
  });

  it('has the documented defaults', () => {
    expect(DEFAULT_SETTINGS).toMatchObject({
      consentGiven: false,
      dwellSeconds: 1.5,
      cooldownSeconds: 10,
      reminderStyle: 'overlay',
      reminderPreset: 'fingers',
      overlayPosition: 'cursor',
      excludeWindowsFromCapture: true,
      customWording: '',
      language: 'system',
      launchAtLogin: false,
      checkForUpdates: true,
      quietHours: { isEnabled: false, startMinute: 1320, endMinute: 420 },
    });
  });

  it('uses the requested default wording', () => {
    expect(PRESET_TEXTS.de.fingers).toBe('Psst, deine Finger sind schon wieder am Mund 🙈 Alles gut, nur ein freundlicher Stups.');
  });

  it('sanitizing garbage yields the defaults', () => {
    for (const raw of [undefined, null, 42, 'x', [], {}]) {
      expect(sanitizeSettings(raw)).toEqual(DEFAULT_SETTINGS);
    }
  });
});

describe('sanitizeSettings', () => {
  it('clamps numbers into range', () => {
    const s = sanitizeSettings({ threshold: 5, dwellSeconds: -1, cooldownSeconds: 99999 });
    expect(s.threshold).toBe(1.0);
    expect(s.dwellSeconds).toBe(0.5);
    expect(s.cooldownSeconds).toBe(3600);
    expect(sanitizeSettings({ threshold: 0 }).threshold).toBe(0.1);
  });

  it('falls back to defaults for wrong types and NaN', () => {
    const s = sanitizeSettings({
      threshold: '0.5',
      dwellSeconds: NaN,
      cooldownSeconds: Infinity,
      consentGiven: 'yes',
      reminderStyle: 'popup',
      reminderPreset: 7,
      language: 'fr',
      launchAtLogin: 1,
      checkForUpdates: 'yes',
      customWording: 5,
      quietHours: 'always',
    });
    expect(s).toEqual(DEFAULT_SETTINGS);
  });

  it('keeps valid values', () => {
    const s = sanitizeSettings({
      consentGiven: true,
      threshold: 0.4,
      reminderStyle: 'notification',
      reminderPreset: 'custom',
      language: 'de',
      launchAtLogin: true,
      checkForUpdates: false,
      quietHours: { isEnabled: true, startMinute: 60, endMinute: 120 },
    });
    expect(s.consentGiven).toBe(true);
    expect(s.threshold).toBe(0.4);
    expect(s.reminderStyle).toBe('notification');
    expect(s.reminderPreset).toBe('custom');
    expect(s.language).toBe('de');
    expect(s.launchAtLogin).toBe(true);
    expect(s.checkForUpdates).toBe(false);
    expect(s.quietHours).toEqual({ isEnabled: true, startMinute: 60, endMinute: 120 });
  });

  it('rounds and clamps quiet-hour minutes to integers 0..1439', () => {
    const q = sanitizeSettings({ quietHours: { isEnabled: true, startMinute: -5, endMinute: 1500.4 } }).quietHours;
    expect(q.startMinute).toBe(0);
    expect(q.endMinute).toBe(1439);
    expect(sanitizeSettings({ quietHours: { startMinute: 10.6 } }).quietHours.startMinute).toBe(11);
    expect(sanitizeSettings({ quietHours: { startMinute: NaN } }).quietHours.startMinute).toBe(1320);
  });

  it('drops unknown keys and ignores prototype pollution', () => {
    const raw = JSON.parse('{"__proto__":{"polluted":true},"constructor":{"x":1},"evil":1,"threshold":0.3}');
    const s = sanitizeSettings(raw) as unknown as Record<string, unknown>;
    expect(Object.keys(s).sort()).toEqual(Object.keys(DEFAULT_SETTINGS).sort());
    expect(s['evil']).toBeUndefined();
    expect(s['polluted']).toBeUndefined();
    expect(({} as Record<string, unknown>)['polluted']).toBeUndefined();
    expect(s['threshold']).toBe(0.3);
  });

  it('does not mutate or share the default quiet hours object', () => {
    const s = sanitizeSettings({});
    s.quietHours.isEnabled = true;
    expect(DEFAULT_SETTINGS.quietHours.isEnabled).toBe(false);
  });
});

describe('applyPatch', () => {
  it('changes only the patched fields', () => {
    const cur = { ...DEFAULT_SETTINGS, threshold: 0.4, language: 'de' as const };
    const next = applyPatch(cur, { cooldownSeconds: 30 });
    expect(next).toEqual({ ...cur, cooldownSeconds: 30 });
  });

  it('keeps the current value for invalid patch fields', () => {
    const cur = { ...DEFAULT_SETTINGS, threshold: 0.4 };
    const next = applyPatch(cur, { threshold: 'x', reminderStyle: 'nope', dwellSeconds: 99 });
    expect(next.threshold).toBe(0.4);
    expect(next.reminderStyle).toBe('overlay');
    expect(next.dwellSeconds).toBe(10);
  });

  it('merges partial quiet hours', () => {
    const cur = { ...DEFAULT_SETTINGS, quietHours: { isEnabled: true, startMinute: 100, endMinute: 200 } };
    expect(applyPatch(cur, { quietHours: { endMinute: 300 } }).quietHours).toEqual({
      isEnabled: true,
      startMinute: 100,
      endMinute: 300,
    });
  });

  it('ignores non-object patches and pollution keys', () => {
    expect(applyPatch(DEFAULT_SETTINGS, null)).toEqual(DEFAULT_SETTINGS);
    expect(applyPatch(DEFAULT_SETTINGS, JSON.parse('{"__proto__":{"a":1}}'))).toEqual(DEFAULT_SETTINGS);
  });
});

describe('custom wording', () => {
  it('trims, collapses whitespace and strips control characters', () => {
    expect(sanitizeCustomWording('  hello \n\t  world\u0007! ')).toBe('hello world !');
  });

  it('limits to 80 characters', () => {
    expect(sanitizeCustomWording('a'.repeat(200))).toHaveLength(80);
    expect(sanitizeSettings({ customWording: 'b'.repeat(200) }).customWording).toHaveLength(80);
  });

  it('returns an empty string for non-strings', () => {
    expect(sanitizeCustomWording(null)).toBe('');
  });
});

describe('overlay settings and migration', () => {
  it('keeps an explicit stored preset; only the default changed', () => {
    expect(sanitizeSettings({ reminderPreset: 'pause' }).reminderPreset).toBe('pause');
    expect(sanitizeSettings({ reminderPreset: 'custom', customWording: 'Hi' }).reminderPreset).toBe('custom');
  });
  it('old files without the new keys get the new defaults', () => {
    const old = { threshold: 0.4, reminderStyle: 'notification' };
    const s = sanitizeSettings(old);
    expect(s.overlayPosition).toBe('cursor');
    expect(s.excludeWindowsFromCapture).toBe(true);
    expect(s.reminderPreset).toBe('fingers');
    expect(s.threshold).toBe(0.4);
    expect(s.reminderStyle).toBe('notification');
  });
  it('rejects invalid values', () => {
    const s = sanitizeSettings({ overlayPosition: 'middle', excludeWindowsFromCapture: 'yes', reminderPreset: 'x' });
    expect(s.overlayPosition).toBe('cursor');
    expect(s.excludeWindowsFromCapture).toBe(true);
    expect(s.reminderPreset).toBe('fingers');
  });
  it('patches the new fields', () => {
    const s = applyPatch(DEFAULT_SETTINGS, { overlayPosition: 'corner', excludeWindowsFromCapture: false });
    expect(s.overlayPosition).toBe('corner');
    expect(s.excludeWindowsFromCapture).toBe(false);
  });
  it('sanitizes custom wording incl. emoji and length', () => {
    expect(sanitizeCustomWording('  Hi\n\tthere 🙈  ')).toBe('Hi there 🙈');
    expect(Array.from(sanitizeCustomWording('🙈'.repeat(200))).length).toBe(80);
  });
});

describe('migration from cooldown minutes to seconds', () => {
  it('detects legacy settings by the old key only', () => {
    expect(isLegacySettings({ cooldownMinutes: 10 })).toBe(true);
    expect(isLegacySettings({ cooldownSeconds: 10 })).toBe(false);
    expect(isLegacySettings(null)).toBe(false);
  });

  it('turns the old defaults into the new defaults', () => {
    // electron-store merges current defaults into old files, so cooldownSeconds may already be present.
    const s = sanitizeSettings({ cooldownMinutes: 10, cooldownSeconds: 10, reminderPreset: 'pause' });
    expect(s.cooldownSeconds).toBe(10);
    expect(s.reminderPreset).toBe('fingers');
    expect(Object.keys(s)).not.toContain('cooldownMinutes');
  });

  it('converts an explicitly changed cooldown to seconds and clamps it', () => {
    expect(sanitizeSettings({ cooldownMinutes: 2, cooldownSeconds: 10 }).cooldownSeconds).toBe(120);
    expect(sanitizeSettings({ cooldownMinutes: 120 }).cooldownSeconds).toBe(3600);
    expect(sanitizeSettings({ cooldownMinutes: 'x', cooldownSeconds: 42 }).cooldownSeconds).toBe(10);
  });

  it('keeps other explicit presets and custom text', () => {
    const s = sanitizeSettings({ cooldownMinutes: 10, reminderPreset: 'custom', customWording: 'Hey 🙈' });
    expect(s.reminderPreset).toBe('custom');
    expect(s.customWording).toBe('Hey 🙈');
    expect(sanitizeSettings({ cooldownMinutes: 10, reminderPreset: 'hands' }).reminderPreset).toBe('hands');
  });

  it('migrated settings are no longer legacy, so the migration runs once', () => {
    const once = sanitizeSettings({ cooldownMinutes: 10, reminderPreset: 'pause' });
    expect(isLegacySettings(once)).toBe(false);
    const pausedLater = applyPatch(once, { reminderPreset: 'pause' });
    expect(sanitizeSettings(pausedLater).reminderPreset).toBe('pause');
  });
});

describe('migration of the capture switch to all windows', () => {
  it('protects all windows by default', () => {
    expect(DEFAULT_SETTINGS.excludeWindowsFromCapture).toBe(true);
  });

  it('carries an explicit "off" from the old overlay-only key over, despite the merged new default', () => {
    const s = sanitizeSettings({ excludeOverlayFromCapture: false, excludeWindowsFromCapture: true });
    expect(s.excludeWindowsFromCapture).toBe(false);
    expect(Object.keys(s)).not.toContain('excludeOverlayFromCapture');
  });

  it('does not touch the cooldown when only the capture key is legacy', () => {
    const s = sanitizeSettings({ excludeOverlayFromCapture: true, cooldownSeconds: 45, reminderPreset: 'pause' });
    expect(isLegacySettings({ excludeOverlayFromCapture: true })).toBe(true);
    expect(s.cooldownSeconds).toBe(45);
    expect(s.reminderPreset).toBe('pause');
    expect(s.excludeWindowsFromCapture).toBe(true);
  });

  it('falls back to the default for an invalid old value', () => {
    expect(sanitizeSettings({ excludeOverlayFromCapture: 'no' }).excludeWindowsFromCapture).toBe(true);
  });
});
describe('overlay templates settings and migration', () => {
  it('defaults to the classic template without jiggle', () => {
    expect(DEFAULT_SETTINGS.overlayTemplates).toEqual(['classic']);
    expect(DEFAULT_SETTINGS.overlayJiggle).toBe(false);
  });
  it('keeps the old look for settings written before the feature', () => {
    const old = { threshold: 0.3, reminderStyle: 'overlay', reminderPreset: 'hands' };
    const s = sanitizeSettings(old);
    expect(s.overlayTemplates).toEqual(['classic']);
    expect(s.overlayJiggle).toBe(false);
    expect(s.threshold).toBe(0.3);
  });
  it('adds the new defaults to legacy cooldownMinutes settings', () => {
    const s = sanitizeSettings({ cooldownMinutes: 5 });
    expect(s.cooldownSeconds).toBe(300);
    expect(s.overlayTemplates).toEqual(['classic']);
    expect(s.overlayJiggle).toBe(false);
  });
  it('cleans garbage', () => {
    expect(sanitizeSettings({ overlayTemplates: 'x', overlayJiggle: 1 })).toMatchObject({
      overlayTemplates: ['classic'],
      overlayJiggle: false,
    });
    expect(sanitizeSettings({ overlayTemplates: [1, null, 'nope', 'sky', 'sky', 'ocean'] }).overlayTemplates).toEqual([
      'ocean',
      'sky',
    ]);
  });
  it('keeps an empty selection', () => {
    expect(sanitizeSettings({ overlayTemplates: [] }).overlayTemplates).toEqual([]);
    expect(applyPatch(DEFAULT_SETTINGS, { overlayTemplates: [] }).overlayTemplates).toEqual([]);
  });
  it('applyPatch accepts a multi-selection and rejects invalid values', () => {
    const next = applyPatch(DEFAULT_SETTINGS, { overlayTemplates: ['sky', 'classic'], overlayJiggle: true });
    expect(next.overlayTemplates).toEqual(['classic', 'sky']);
    expect(next.overlayJiggle).toBe(true);
    const kept = applyPatch(next, { overlayTemplates: 'nope', overlayJiggle: 'yes' });
    expect(kept.overlayTemplates).toEqual(['classic', 'sky']);
    expect(kept.overlayJiggle).toBe(true);
  });
  it('keeps per-template texts clean and ignores garbage', () => {
    expect(DEFAULT_SETTINGS.overlayTemplateTexts).toEqual({});
    expect(sanitizeSettings({ threshold: 0.3 }).overlayTemplateTexts).toEqual({});
    expect(sanitizeSettings({ overlayTemplateTexts: 'x' }).overlayTemplateTexts).toEqual({});
    const s = sanitizeSettings({ overlayTemplateTexts: { sky: '  Hallo\n  Welt ', nope: 'x', ocean: '   ', plum: 5 } });
    expect(s.overlayTemplateTexts).toEqual({ sky: 'Hallo Welt' });
  });
  it('applyPatch replaces per-template texts and keeps them on invalid input', () => {
    const next = applyPatch(DEFAULT_SETTINGS, { overlayTemplateTexts: { sky: 'Hi' } });
    expect(next.overlayTemplateTexts).toEqual({ sky: 'Hi' });
    expect(applyPatch(next, { overlayTemplateTexts: 'nope' }).overlayTemplateTexts).toEqual({ sky: 'Hi' });
    expect(applyPatch(next, { overlayTemplateTexts: {} }).overlayTemplateTexts).toEqual({});
    expect(DEFAULT_SETTINGS.overlayTemplateTexts).toEqual({});
  });
  it('does not share the default array', () => {
    sanitizeSettings({}).overlayTemplates.push('sky');
    expect(DEFAULT_SETTINGS.overlayTemplates).toEqual(['classic']);
  });
});

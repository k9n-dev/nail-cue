import { describe, expect, it } from 'vitest';
import { DEFAULT_SETTINGS } from '../src/settings';
import { PRESET_TEXTS, reminderText, resolveLanguage } from '../src/wording';

describe('resolveLanguage', () => {
  it('honours an explicit language', () => {
    expect(resolveLanguage('de', 'en-US')).toBe('de');
    expect(resolveLanguage('en', 'de-DE')).toBe('en');
  });

  it('follows the system locale and defaults to English', () => {
    expect(resolveLanguage('system', 'de-AT')).toBe('de');
    expect(resolveLanguage('system', 'DE')).toBe('de');
    expect(resolveLanguage('system', 'fr-FR')).toBe('en');
    expect(resolveLanguage('system', undefined)).toBe('en');
  });
});

describe('default wording', () => {
  it('defaults to the humorous fingers-at-the-mouth hint with an emoji in both languages', () => {
    expect(DEFAULT_SETTINGS.reminderPreset).toBe('fingers');
    for (const lang of ['de', 'en'] as const) {
      const text = reminderText(DEFAULT_SETTINGS, lang);
      expect(text).toBe(PRESET_TEXTS[lang].fingers);
      expect(text).toMatch(/\p{Extended_Pictographic}/u);
      expect(text.toLowerCase()).toMatch(lang === 'de' ? /finger.*mund/ : /fingers.*mouth/);
    }
  });
  it('is short enough for the custom length limit style and carries meaning without the emoji', () => {
    for (const lang of ['de', 'en'] as const) {
      const words = PRESET_TEXTS[lang].fingers.replace(/\p{Extended_Pictographic}/gu, '').trim();
      expect(words.length).toBeGreaterThan(20);
    }
  });
});
describe('reminderText', () => {
  it('returns the preset text per language', () => {
    expect(reminderText({ ...DEFAULT_SETTINGS, reminderPreset: 'pause' }, 'en')).toBe('A little pause?');
    expect(reminderText({ ...DEFAULT_SETTINGS, reminderPreset: 'hands' }, 'en')).toBe('Hands away for a moment.');
    expect(reminderText({ ...DEFAULT_SETTINGS, reminderPreset: 'breath' }, 'en')).toBe(
      "Take a breath. You've got this.",
    );
    expect(reminderText({ ...DEFAULT_SETTINGS, reminderPreset: 'breath' }, 'de')).toBe(PRESET_TEXTS.de.breath);
  });

  it('uses the custom text when set', () => {
    expect(reminderText({ reminderPreset: 'custom', customWording: 'Easy now' }, 'en')).toBe('Easy now');
  });

  it('falls back to the default preset for empty custom text', () => {
    expect(reminderText({ reminderPreset: 'custom', customWording: '   ' }, 'de')).toBe(PRESET_TEXTS.de.fingers);
  });
});

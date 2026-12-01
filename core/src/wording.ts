import type { LanguageSetting, NailCueSettings, ReminderPreset } from './settings';

export type Language = 'de' | 'en';

type PresetKey = Exclude<ReminderPreset, 'custom'>;

/** Calm, non-shaming reminder texts. */
export const PRESET_TEXTS: Record<Language, Record<PresetKey, string>> = {
  en: {
    fingers: 'Psst, your fingers are visiting your mouth again 🙈 Totally fine, just a friendly nudge.',
    pause: 'A little pause?',
    hands: 'Hands away for a moment.',
    breath: "Take a breath. You've got this.",
  },
  de: {
    fingers: 'Psst, deine Finger sind schon wieder am Mund 🙈 Alles gut, nur ein freundlicher Stups.',
    pause: 'Kurze Pause?',
    hands: 'Hände kurz entspannen.',
    breath: 'Atme kurz durch. Du schaffst das.',
  },
};

/** Maps the language setting and a system locale such as "de-DE" to a supported language. */
export function resolveLanguage(setting: LanguageSetting, locale: string | undefined): Language {
  if (setting === 'de' || setting === 'en') return setting;
  return typeof locale === 'string' && locale.toLowerCase().startsWith('de') ? 'de' : 'en';
}

/** The reminder text to show. An empty custom text . */
export function reminderText(
  settings: Pick<NailCueSettings, 'reminderPreset' | 'customWording'>,
  lang: Language,
): string {
  if (settings.reminderPreset === 'custom') {
    const custom = settings.customWording.trim();
    return custom !== '' ? custom : PRESET_TEXTS[lang].fingers;
  }
  return PRESET_TEXTS[lang][settings.reminderPreset];
}

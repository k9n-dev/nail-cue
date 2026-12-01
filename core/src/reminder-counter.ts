import { decideReminder } from './reminder-policy';
import type { QuietHours } from './quiet-hours';
import type { Language } from './wording';

/**
 * Global reminder counter: how many reminders NailCue delivered, and the calendar day of the first
 * one. Nothing else is kept: no per-event timestamps, no history. It counts reminders, it does not
 * measure whether biting was prevented.
 */
export interface ReminderCounter {
  total: number;
  /** Local calendar day of the first counted reminder as `YYYY-MM-DD`, null while total is 0. */
  since: string | null;
}

export const EMPTY_COUNTER: ReminderCounter = { total: 0, since: null };

/** Upper bound, so a hand-edited file cannot produce absurd or unsafe numbers. */
export const MAX_COUNTER_TOTAL = 999_999_999;

/** Where a reminder came from. Only `detection` reminders are counted. */
export type ReminderSource = 'detection' | 'test';

const DAY_KEY = /^(\d{4})-(\d{2})-(\d{2})$/;

/** Local calendar day as `YYYY-MM-DD` (no time of day is stored). */
export function localDayKey(date: Date): string {
  const p = (n: number, width: number): string => String(n).padStart(width, '0');
  return `${p(date.getFullYear(), 4)}-${p(date.getMonth() + 1, 2)}-${p(date.getDate(), 2)}`;
}

/** Parses a day key into a local date, or null if it is not a real calendar day. */
export function parseDayKey(value: unknown): Date | null {
  if (typeof value !== 'string') return null;
  const match = DAY_KEY.exec(value);
  if (!match) return null;
  const [year, month, day] = [Number(match[1]), Number(match[2]), Number(match[3])];
  const date = new Date(year, month - 1, day);
  const isReal = date.getFullYear() === year && date.getMonth() === month - 1 && date.getDate() === day;
  return isReal ? date : null;
}

/** Repairs untrusted/stored data. Unknown keys are dropped, invalid values fall back to empty. */
export function sanitizeReminderCounter(raw: unknown): ReminderCounter {
  if (typeof raw !== 'object' || raw === null) return { ...EMPTY_COUNTER };
  const r = raw as Record<string, unknown>;
  const total =
    typeof r['total'] === 'number' && Number.isFinite(r['total'])
      ? Math.min(MAX_COUNTER_TOTAL, Math.max(0, Math.floor(r['total'])))
      : 0;
  if (total === 0) return { ...EMPTY_COUNTER };
  const since = parseDayKey(r['since']) ? (r['since'] as string) : null;
  return { total, since };
}

/** Adds one reminder. The first one also fixes the "since" day; later ones never change it. */
export function incrementCounter(counter: ReminderCounter, now: Date): ReminderCounter {
  const current = sanitizeReminderCounter(counter);
  const since = current.since ?? localDayKey(now);
  return { total: Math.min(MAX_COUNTER_TOTAL, current.total + 1), since };
}

export function resetCounter(): ReminderCounter {
  return { ...EMPTY_COUNTER };
}

/**
 * Which reminders count: only real ones from detection, and never while quiet hours suppress
 * reminders. The "test reminder" button never counts.
 */
export function countsTowardsCounter(source: ReminderSource, quietHours: QuietHours, now: Date): boolean {
  return source === 'detection' && decideReminder(quietHours, now) === 'show';
}

const SUMMARY_TEXTS: Record<Language, { none: string; one: string; many: string }> = {
  de: {
    none: 'Noch keine Erinnerungen gezählt',
    one: '{count} Erinnerung seit {date}',
    many: '{count} Erinnerungen seit {date}',
  },
  en: {
    none: 'No reminders counted yet',
    one: '{count} reminder since {date}',
    many: '{count} reminders since {date}',
  },
};

const SUMMARY_NO_DATE: Record<Language, { one: string; many: string }> = {
  de: { one: '{count} Erinnerung', many: '{count} Erinnerungen' },
  en: { one: '{count} reminder', many: '{count} reminders' },
};

/** Locale-aware date, without the year when it is the current one ("3. Dez." / "Dec 3"). */
export function formatCounterDate(since: string | null, lang: Language, now: Date): string | null {
  const date = parseDayKey(since);
  if (!date) return null;
  return new Intl.DateTimeFormat(lang, {
    day: 'numeric',
    month: 'short',
    ...(date.getFullYear() === now.getFullYear() ? {} : { year: 'numeric' }),
  }).format(date);
}

const CAPTION_TEXTS: Record<Language, { none: string; one: string; many: string }> = {
  de: { none: 'noch keine Erinnerungen', one: 'Erinnerung seit {date}', many: 'Erinnerungen seit {date}' },
  en: { none: 'no reminders yet', one: 'reminder since {date}', many: 'reminders since {date}' },
};

const CAPTION_NO_DATE: Record<Language, { one: string; many: string }> = {
  de: { one: 'Erinnerung', many: 'Erinnerungen' },
  en: { one: 'reminder', many: 'reminders' },
};

/**
 * Big number plus a one-line caption for the sidebar, e.g. "1.234" / "Erinnerungen seit 3. Dez.".
 * Both parts together say the same as `counterSummary`.
 */
export function counterDisplay(
  counter: ReminderCounter,
  lang: Language,
  now: Date = new Date(),
): { value: string; caption: string } {
  const { total, since } = sanitizeReminderCounter(counter);
  const value = new Intl.NumberFormat(lang).format(total);
  if (total === 0) return { value, caption: CAPTION_TEXTS[lang].none };
  const date = formatCounterDate(since, lang, now);
  const caption = date
    ? (total === 1 ? CAPTION_TEXTS[lang].one : CAPTION_TEXTS[lang].many).replace('{date}', date)
    : total === 1
      ? CAPTION_NO_DATE[lang].one
      : CAPTION_NO_DATE[lang].many;
  return { value, caption };
}

/** One line for the tray and the settings window, e.g. "12 Erinnerungen seit 3. Dez.". */
export function counterSummary(counter: ReminderCounter, lang: Language, now: Date = new Date()): string {
  const { total, since } = sanitizeReminderCounter(counter);
  if (total === 0) return SUMMARY_TEXTS[lang].none;
  const count = new Intl.NumberFormat(lang).format(total);
  const date = formatCounterDate(since, lang, now);
  const template = date
    ? total === 1
      ? SUMMARY_TEXTS[lang].one
      : SUMMARY_TEXTS[lang].many
    : total === 1
      ? SUMMARY_NO_DATE[lang].one
      : SUMMARY_NO_DATE[lang].many;
  return template.replace('{count}', count).replace('{date}', date ?? '');
}

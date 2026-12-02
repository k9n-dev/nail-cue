import Store from 'electron-store';
import {
  countsTowardsCounter,
  recordReminderEvent,
  resetStoredReminderData,
  sanitizeReminderCounter,
  sanitizeStoredReminderData,
  type NailCueSettings,
  type ReminderCounter,
  type ReminderHistory,
  type ReminderSource,
  type StoredReminderData,
} from '@nailcue/core';

/**
 * The reminder counter lives in its own file, separate from the settings. It holds the total, the
 * first day and an hourly history (reminders per local hour and day, kept for three years): no
 * per-event timestamps, no minutes or seconds. Stored locally, never sent anywhere.
 */
const store = new Store<StoredReminderData>({
  name: 'reminder-counter',
  defaults: { total: 0, since: null, days: {} },
});

let listener: ((counter: ReminderCounter) => void) | null = null;

/** Called after every change (count or reset), so windows and the tray can refresh. */
export function onCounterChange(cb: (counter: ReminderCounter) => void): void {
  listener = cb;
}

/** Reads through sanitizeReminderCounter, so a hand-edited file can never yield invalid values. */
export function readCounter(): ReminderCounter {
  return sanitizeReminderCounter(store.store);
}

/** The hourly history, repaired and pruned. Old files without it yield an empty history. */
export function readHistory(now: Date = new Date()): ReminderHistory {
  return sanitizeStoredReminderData(store.store, now).days;
}

/** Persists total, first day and history; listeners only ever see the counter part. */
function write(next: StoredReminderData): ReminderCounter {
  store.store = next;
  const counter = sanitizeReminderCounter(next);
  listener?.(counter);
  return counter;
}

/** Counts a delivered reminder if the rule allows it (real reminder, not a test, not quiet hours). */
export function recordReminder(
  source: ReminderSource,
  settings: Pick<NailCueSettings, 'quietHours'>,
  now: Date = new Date(),
): void {
  if (!countsTowardsCounter(source, settings.quietHours, now)) return;
  write(recordReminderEvent(sanitizeStoredReminderData(store.store, now), now));
}

/** Resets the total, the first day and the whole history. */
export function clearCounter(): ReminderCounter {
  return write(resetStoredReminderData());
}

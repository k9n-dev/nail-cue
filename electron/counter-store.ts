import Store from 'electron-store';
import {
  countsTowardsCounter,
  incrementCounter,
  resetCounter,
  sanitizeReminderCounter,
  type NailCueSettings,
  type ReminderCounter,
  type ReminderSource,
} from '@nailcue/core';

/**
 * The reminder counter lives in its own file, separate from the settings. Only a total and the
 * first day are stored: no per-event timestamps, no history. Never sent anywhere.
 */
const store = new Store<ReminderCounter>({ name: 'reminder-counter', defaults: { total: 0, since: null } });

let listener: ((counter: ReminderCounter) => void) | null = null;

/** Called after every change (count or reset), so windows and the tray can refresh. */
export function onCounterChange(cb: (counter: ReminderCounter) => void): void {
  listener = cb;
}

/** Reads through sanitizeReminderCounter, so a hand-edited file can never yield invalid values. */
export function readCounter(): ReminderCounter {
  return sanitizeReminderCounter(store.store);
}

function write(next: ReminderCounter): ReminderCounter {
  store.store = next;
  listener?.(next);
  return next;
}

/** Counts a delivered reminder if the rule allows it (real reminder, not a test, not quiet hours). */
export function recordReminder(
  source: ReminderSource,
  settings: Pick<NailCueSettings, 'quietHours'>,
  now: Date = new Date(),
): void {
  if (!countsTowardsCounter(source, settings.quietHours, now)) return;
  write(incrementCounter(readCounter(), now));
}

export function clearCounter(): ReminderCounter {
  return write(resetCounter());
}

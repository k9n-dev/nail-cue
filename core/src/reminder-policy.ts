import { isQuiet, localMinuteOfDay, type QuietHours } from './quiet-hours';

/** Decides whether a confirmed reminder may be shown right now. */
export type ReminderDecision = 'show' | 'suppressedByQuietHours';

export function decideReminder(
  quietHours: QuietHours,
  date: Date,
  minuteOfDay: (d: Date) => number = localMinuteOfDay,
): ReminderDecision {
  return isQuiet(quietHours, date, minuteOfDay) ? 'suppressedByQuietHours' : 'show';
}

/**
 * Daily quiet-hours window in minutes since midnight. Start is inclusive, end is exclusive.
 *
 * - start < end: same-day range (e.g. 13:00-15:00).
 * - start > end: overnight range that wraps midnight (e.g. 22:00-07:00).
 * - start == end: treated as empty (never quiet).
 */
export interface QuietHours {
  isEnabled: boolean;
  startMinute: number;
  endMinute: number;
}

export const DEFAULT_QUIET_HOURS: QuietHours = {
  isEnabled: false,
  startMinute: 22 * 60,
  endMinute: 7 * 60,
};

export function quietHoursContain(q: QuietHours, minuteOfDay: number): boolean {
  if (!q.isEnabled || q.startMinute === q.endMinute) return false;
  if (q.startMinute < q.endMinute) {
    return minuteOfDay >= q.startMinute && minuteOfDay < q.endMinute;
  }
  return minuteOfDay >= q.startMinute || minuteOfDay < q.endMinute;
}

/** Local-time minute of day. Injectable in tests via `minuteOfDay`. */
export function localMinuteOfDay(date: Date): number {
  return date.getHours() * 60 + date.getMinutes();
}

export function isQuiet(
  q: QuietHours,
  date: Date,
  minuteOfDay: (d: Date) => number = localMinuteOfDay,
): boolean {
  return quietHoursContain(q, minuteOfDay(date));
}

import {
  incrementCounter,
  localDayKey,
  parseDayKey,
  sanitizeReminderCounter,
  type ReminderCounter,
} from './reminder-counter';

/**
 * Reminder history: how many reminders were delivered in each local hour of each local day.
 * Only hour buckets are kept: no per-event timestamps, no minutes or seconds. Sparse (days without
 * a reminder are absent), pruned to HISTORY_RETENTION_DAYS, stored locally and never sent anywhere.
 */
export type ReminderHistory = Record<string /* YYYY-MM-DD */, number[] /* 24 hour counts */>;

/** What the counter file holds: the global counter plus the hourly history. */
export type StoredReminderData = ReminderCounter & { days: ReminderHistory };

/** Three years, so a year-over-year view works while the data stays minimal. */
export const HISTORY_RETENTION_DAYS = 1096;

/** Upper bound for one hour bucket, so a hand-edited file cannot produce absurd numbers. */
export const MAX_HOUR_COUNT = 9999;

export type PeriodPreset = 'today' | '7d' | '30d' | '90d' | 'year' | 'all' | 'custom';
export type Resolution = 'day' | 'month' | 'year';

/** Inclusive range of local day keys. */
export interface DayRange {
  from: string;
  to: string;
}

export interface Bucket {
  /** `YYYY-MM-DD`, `YYYY-MM` or `YYYY`, depending on the resolution. */
  key: string;
  /** First and last day of the bucket, clipped to the range. */
  from: string;
  to: string;
  count: number;
}

export interface StatsSummary {
  sum: number;
  days: number;
  hours: number;
  avgPerDay: number;
  avgPerHour: number;
  peak: { day: string; count: number } | null;
}

export type ReminderTrendKind = 'insufficient' | 'down' | 'up' | 'similar';

export interface ReminderTrend {
  kind: ReminderTrendKind;
  /** Change of the second half against the first, in percent. Null when it cannot be computed. */
  percent: number | null;
  firstAvg: number;
  secondAvg: number;
}

/** Days needed before a trend is shown. */
export const TREND_MIN_DAYS = 14;
/** Changes within this band count as "similar". */
export const TREND_SIMILAR_PERCENT = 10;
/** Resolution `day` is only offered up to this many days. */
export const MAX_DAY_RESOLUTION_DAYS = 366;

const zeroHours = (): number[] => Array.from({ length: 24 }, () => 0);

function addDays(date: Date, n: number): Date {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate() + n);
}

/** Whole days from a to b (DST safe), both being day keys. */
function dayDiff(a: string, b: string): number {
  const da = parseDayKey(a);
  const db = parseDayKey(b);
  if (!da || !db) return 0;
  const utc = (d: Date): number => Date.UTC(d.getFullYear(), d.getMonth(), d.getDate());
  return Math.round((utc(db) - utc(da)) / 86_400_000);
}

function dayTotal(hours: number[] | undefined): number {
  return hours ? hours.reduce((sum, n) => sum + n, 0) : 0;
}

function oldestKeptDay(now: Date): string {
  return localDayKey(addDays(now, -(HISTORY_RETENTION_DAYS - 1)));
}

function repairHours(raw: unknown[]): number[] {
  const hours = zeroHours();
  for (let i = 0; i < 24; i++) {
    const v = raw[i];
    if (typeof v === 'number' && Number.isFinite(v)) hours[i] = Math.min(MAX_HOUR_COUNT, Math.max(0, Math.floor(v)));
  }
  return hours;
}

/**
 * Repairs untrusted/stored history. Drops invalid day keys, days outside the retention window or
 * in the future and days without any reminder; repairs the hour arrays.
 */
export function sanitizeReminderHistory(raw: unknown, now: Date): ReminderHistory {
  if (typeof raw !== 'object' || raw === null || Array.isArray(raw)) return {};
  const oldest = oldestKeptDay(now);
  const today = localDayKey(now);
  const result: ReminderHistory = {};
  for (const [key, value] of Object.entries(raw)) {
    if (!parseDayKey(key) || !Array.isArray(value)) continue;
    if (key < oldest || key > today) continue;
    const hours = repairHours(value);
    if (dayTotal(hours) > 0) result[key] = hours;
  }
  return result;
}

/**
 * True for a file from before the history existed: it has a total but no `days`. Its reminders
 * carry no day or hour, so total and history would never match.
 */
export function isLegacyReminderData(raw: unknown): boolean {
  if (typeof raw !== 'object' || raw === null) return false;
  const days = (raw as Record<string, unknown>)['days'];
  const hasDays = typeof days === 'object' && days !== null && !Array.isArray(days);
  return !hasDays && sanitizeReminderCounter(raw).total > 0;
}

/** Repairs a stored file. A legacy file (total without history) is reset once, see above. */
export function sanitizeStoredReminderData(raw: unknown, now: Date): StoredReminderData {
  if (isLegacyReminderData(raw)) return resetStoredReminderData();
  const counter = sanitizeReminderCounter(raw);
  const days =
    counter.total === 0 || typeof raw !== 'object' || raw === null
      ? {}
      : sanitizeReminderHistory((raw as Record<string, unknown>)['days'], now);
  return { ...counter, days };
}

/** Counts one reminder in the total and in the hour bucket of `now`, then prunes old days. */
export function recordReminderEvent(stored: StoredReminderData, now: Date): StoredReminderData {
  const current = sanitizeStoredReminderData(stored, now);
  const counter = incrementCounter(current, now);
  const key = localDayKey(now);
  const hours = [...(current.days[key] ?? zeroHours())];
  const hour = now.getHours();
  hours[hour] = Math.min(MAX_HOUR_COUNT, (hours[hour] ?? 0) + 1);
  const days = sanitizeReminderHistory({ ...current.days, [key]: hours }, now);
  return { ...counter, days };
}

export function resetStoredReminderData(): StoredReminderData {
  return { total: 0, since: null, days: {} };
}

function firstHistoryDay(history: ReminderHistory): string | null {
  const keys = Object.keys(history).sort();
  return keys[0] ?? null;
}

/** Turns a preset into an inclusive day range ending today at the latest. */
export function resolvePeriod(
  preset: PeriodPreset,
  now: Date,
  history: ReminderHistory,
  custom?: { from: string; to: string },
): DayRange {
  const today = localDayKey(now);
  const oldest = oldestKeptDay(now);
  switch (preset) {
    case 'today':
      return { from: today, to: today };
    case '7d':
      return { from: localDayKey(addDays(now, -6)), to: today };
    case '30d':
      return { from: localDayKey(addDays(now, -29)), to: today };
    case '90d':
      return { from: localDayKey(addDays(now, -89)), to: today };
    case 'year':
      return { from: `${String(now.getFullYear()).padStart(4, '0')}-01-01`, to: today };
    case 'all':
      return { from: firstHistoryDay(history) ?? today, to: today };
    case 'custom': {
      let from = parseDayKey(custom?.from) ? (custom?.from as string) : today;
      let to = parseDayKey(custom?.to) ? (custom?.to as string) : today;
      if (from > to) [from, to] = [to, from];
      const clamp = (key: string): string => (key < oldest ? oldest : key > today ? today : key);
      return { from: clamp(from), to: clamp(to) };
    }
  }
}

/**
 * The part of the period that has data: the start moves up to the first history day so empty time
 * before the history began does not dilute averages. Null when there is no history in the period.
 */
export function effectiveRange(period: DayRange, history: ReminderHistory): DayRange | null {
  const first = firstHistoryDay(history);
  if (!first) return null;
  const from = period.from < first ? first : period.from;
  return from > period.to ? null : { from, to: period.to };
}

export function rangeDays(range: DayRange): number {
  return dayDiff(range.from, range.to) + 1;
}

/** `day` only up to 366 days; longer ranges fall back to `month`. */
export function effectiveResolution(range: DayRange, requested: Resolution): Resolution {
  return requested === 'day' && rangeDays(range) > MAX_DAY_RESOLUTION_DAYS ? 'month' : requested;
}

function bucketKey(dayKey: string, resolution: Resolution): string {
  if (resolution === 'day') return dayKey;
  return resolution === 'month' ? dayKey.slice(0, 7) : dayKey.slice(0, 4);
}

/** Contiguous buckets over the range, zero buckets included. */
export function aggregate(history: ReminderHistory, range: DayRange, resolution: Resolution): Bucket[] {
  const start = parseDayKey(range.from);
  if (!start) return [];
  const total = rangeDays(range);
  const buckets: Bucket[] = [];
  for (let i = 0; i < total; i++) {
    const day = localDayKey(addDays(start, i));
    const key = bucketKey(day, resolution);
    const last = buckets[buckets.length - 1];
    const count = dayTotal(history[day]);
    if (last && last.key === key) {
      last.to = day;
      last.count += count;
    } else {
      buckets.push({ key, from: day, to: day, count });
    }
  }
  return buckets;
}

function dailyCounts(history: ReminderHistory, range: DayRange): number[] {
  return aggregate(history, range, 'day').map((b) => b.count);
}

/** Sum, averages and busiest day. Daylight saving time is ignored (a day is 24 hours). */
export function statsSummary(history: ReminderHistory, range: DayRange, now: Date): StatsSummary {
  const counts = dailyCounts(history, range);
  const days = counts.length;
  const sum = counts.reduce((s, n) => s + n, 0);
  const endsToday = range.to === localDayKey(now);
  const hours = days > 0 ? (days - 1) * 24 + (endsToday ? now.getHours() + 1 : 24) : 0;
  let peak: StatsSummary['peak'] = null;
  const start = parseDayKey(range.from);
  if (start) {
    counts.forEach((count, i) => {
      if (count > 0 && (!peak || count > peak.count)) peak = { day: localDayKey(addDays(start, i)), count };
    });
  }
  return {
    sum,
    days,
    hours,
    avgPerDay: days > 0 ? sum / days : 0,
    avgPerHour: hours > 0 ? sum / hours : 0,
    peak,
  };
}

/** Trailing moving average; null until the window is filled. */
export function movingAverage(counts: readonly number[], window = 7): Array<number | null> {
  return counts.map((_, i) => {
    if (i < window - 1) return null;
    let sum = 0;
    for (let j = i - window + 1; j <= i; j++) sum += counts[j] ?? 0;
    return sum / window;
  });
}

/**
 * Average per day of the second half of the range against the first half (for an odd number of
 * days the middle day is left out). Needs at least 14 days. Changes within ±10 % are "similar".
 */
export function trend(history: ReminderHistory, range: DayRange): ReminderTrend {
  const counts = dailyCounts(history, range);
  const n = counts.length;
  if (n < TREND_MIN_DAYS) return { kind: 'insufficient', percent: null, firstAvg: 0, secondAvg: 0 };
  const half = Math.floor(n / 2);
  const avg = (part: number[]): number => part.reduce((s, c) => s + c, 0) / half;
  const firstAvg = avg(counts.slice(0, half));
  const secondAvg = avg(counts.slice(n - half));
  if (firstAvg === 0) {
    return secondAvg === 0
      ? { kind: 'similar', percent: 0, firstAvg, secondAvg }
      : { kind: 'up', percent: null, firstAvg, secondAvg };
  }
  const change = ((secondAvg - firstAvg) / firstAvg) * 100;
  const kind: ReminderTrendKind =
    change > TREND_SIMILAR_PERCENT ? 'up' : change < -TREND_SIMILAR_PERCENT ? 'down' : 'similar';
  return { kind, percent: Math.round(change), firstAvg, secondAvg };
}

/** Smallest "nice" axis maximum (1, 2, 5 times a power of ten) that is not below `max`. */
export function niceMax(max: number): number {
  if (!Number.isFinite(max) || max <= 1) return 1;
  const exponent = Math.floor(Math.log10(max));
  const base = 10 ** exponent;
  const fraction = max / base;
  const nice = fraction <= 1 ? 1 : fraction <= 2 ? 2 : fraction <= 5 ? 5 : 10;
  return nice * base;
}

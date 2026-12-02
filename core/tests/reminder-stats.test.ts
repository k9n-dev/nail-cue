import { describe, expect, it } from 'vitest';
import {
  aggregate,
  effectiveRange,
  effectiveResolution,
  HISTORY_RETENTION_DAYS,
  isLegacyReminderData,
  MAX_HOUR_COUNT,
  movingAverage,
  niceMax,
  recordReminderEvent,
  resetStoredReminderData,
  resolvePeriod,
  sanitizeReminderHistory,
  sanitizeStoredReminderData,
  statsSummary,
  trend,
  type ReminderHistory,
} from '../src/reminder-stats';

const at = (y: number, m: number, d: number, h = 12): Date => new Date(y, m - 1, d, h, 0, 0);

/** One reminder in hour 10 on each given day key, with the given count. */
const hist = (entries: Record<string, number>): ReminderHistory => {
  const result: ReminderHistory = {};
  for (const [key, count] of Object.entries(entries)) {
    const hours = Array.from({ length: 24 }, () => 0);
    hours[10] = count;
    result[key] = hours;
  }
  return result;
};

/** `n` consecutive days starting at 2026-03-01 with the given daily counts. */
const series = (counts: number[]): ReminderHistory => {
  const entries: Record<string, number> = {};
  counts.forEach((count, i) => {
    if (count > 0) entries[`2026-03-${String(i + 1).padStart(2, '0')}`] = count;
  });
  return hist(entries);
};

describe('sanitizeStoredReminderData (migration)', () => {
  const now = at(2026, 12, 20);

  it('resets an old file without days once, so total and history always match', () => {
    const old = { total: 12, since: '2026-11-20' };
    expect(isLegacyReminderData(old)).toBe(true);
    expect(sanitizeStoredReminderData(old, now)).toEqual({ total: 0, since: null, days: {} });
    expect(isLegacyReminderData({ total: 0, since: null, days: {} })).toBe(false);
    expect(isLegacyReminderData({ total: 3, since: '2026-12-01', days: hist({ '2026-12-01': 3 }) })).toBe(false);
    expect(isLegacyReminderData({})).toBe(false);
  });

  it.each([null, undefined, 'x', 5, []])('falls back to empty for %j', (raw) => {
    expect(sanitizeStoredReminderData(raw, now)).toEqual({ total: 0, since: null, days: {} });
  });

  it('has no history while the total is zero', () => {
    expect(sanitizeStoredReminderData({ total: 0, since: null, days: hist({ '2026-12-01': 3 }) }, now).days).toEqual({});
  });

  it('keeps a valid history', () => {
    const days = hist({ '2026-12-01': 3 });
    expect(sanitizeStoredReminderData({ total: 5, since: '2026-12-01', days }, now)).toEqual({
      total: 5,
      since: '2026-12-01',
      days,
    });
  });
});

describe('sanitizeReminderHistory', () => {
  const now = at(2026, 12, 20);

  it('drops garbage: non-objects, bad keys, non-array values, all-zero days', () => {
    expect(sanitizeReminderHistory('x', now)).toEqual({});
    expect(sanitizeReminderHistory([1, 2], now)).toEqual({});
    const raw = {
      '2026-02-30': [1],
      'not-a-day': [1],
      __proto__: [1],
      '2026-12-01': 'many',
      '2026-12-02': { 0: 5 },
      '2026-12-03': Array.from({ length: 24 }, () => 0),
      '2026-12-04': [0, 0, 2],
    };
    const result = sanitizeReminderHistory(raw, now);
    expect(Object.keys(result)).toEqual(['2026-12-04']);
  });

  it('repairs hour arrays: length, fractions, negatives, NaN, huge values', () => {
    const result = sanitizeReminderHistory({ '2026-12-04': [1.9, -3, NaN, 'x', 1e9, ...Array(30).fill(1)] }, now);
    const hours = result['2026-12-04'];
    expect(hours).toHaveLength(24);
    expect(hours?.slice(0, 5)).toEqual([1, 0, 0, 0, MAX_HOUR_COUNT]);
    expect(hours?.[23]).toBe(1);
  });

  it('prunes at the retention boundary and drops the future', () => {
    const oldest = new Date(2026, 11, 20 - (HISTORY_RETENTION_DAYS - 1));
    const key = (d: Date): string =>
      `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
    const justOutside = new Date(oldest.getFullYear(), oldest.getMonth(), oldest.getDate() - 1);
    const raw = hist({ [key(oldest)]: 1, [key(justOutside)]: 1, '2026-12-21': 1, '2026-12-20': 1 });
    expect(Object.keys(sanitizeReminderHistory(raw, now)).sort()).toEqual([key(oldest), '2026-12-20'].sort());
  });
});

describe('recordReminderEvent', () => {
  it('counts total and hour bucket together and fixes since', () => {
    const first = recordReminderEvent(resetStoredReminderData(), at(2026, 12, 3, 14));
    expect(first.total).toBe(1);
    expect(first.since).toBe('2026-12-03');
    expect(first.days['2026-12-03']?.[14]).toBe(1);
    const second = recordReminderEvent(first, at(2026, 12, 3, 14));
    expect(second.total).toBe(2);
    expect(second.days['2026-12-03']?.[14]).toBe(2);
    expect(second.days['2026-12-03']?.reduce((a, b) => a + b, 0)).toBe(2);
  });

  it('starts from zero after an old file and adds one bucket', () => {
    const old = sanitizeStoredReminderData({ total: 12, since: '2026-11-20' }, at(2026, 12, 3));
    const next = recordReminderEvent(old, at(2026, 12, 3, 9));
    expect(next.total).toBe(1);
    expect(next.since).toBe('2026-12-03');
    expect(next.days).toEqual({ '2026-12-03': expect.any(Array) });
    expect(next.days['2026-12-03']?.[9]).toBe(1);
  });

  it('does not mutate its input and prunes expired days', () => {
    const input = { total: 5, since: '2020-01-01', days: hist({ '2020-01-01': 5 }) };
    const copy = structuredClone(input);
    const next = recordReminderEvent(input, at(2026, 12, 3));
    expect(input).toEqual(copy);
    expect(Object.keys(next.days)).toEqual(['2026-12-03']);
  });

  it('caps one hour bucket', () => {
    const hours = Array.from({ length: 24 }, () => 0);
    hours[8] = MAX_HOUR_COUNT;
    const next = recordReminderEvent({ total: 5, since: '2026-12-03', days: { '2026-12-03': hours } }, at(2026, 12, 3, 8));
    expect(next.days['2026-12-03']?.[8]).toBe(MAX_HOUR_COUNT);
  });
});

describe('resetStoredReminderData', () => {
  it('empties counter and history', () => {
    expect(resetStoredReminderData()).toEqual({ total: 0, since: null, days: {} });
  });
});

describe('resolvePeriod and effectiveRange', () => {
  const now = at(2026, 3, 15);
  const history = hist({ '2026-03-10': 2, '2026-03-12': 1 });

  it('resolves presets', () => {
    expect(resolvePeriod('today', now, history)).toEqual({ from: '2026-03-15', to: '2026-03-15' });
    expect(resolvePeriod('7d', now, history)).toEqual({ from: '2026-03-09', to: '2026-03-15' });
    expect(resolvePeriod('30d', now, history)).toEqual({ from: '2026-02-14', to: '2026-03-15' });
    expect(resolvePeriod('90d', now, history)).toEqual({ from: '2025-12-16', to: '2026-03-15' });
    expect(resolvePeriod('year', now, history)).toEqual({ from: '2026-01-01', to: '2026-03-15' });
    expect(resolvePeriod('all', now, history)).toEqual({ from: '2026-03-10', to: '2026-03-15' });
  });

  it('swaps a reversed custom period and clamps it to the retention window and today', () => {
    expect(resolvePeriod('custom', now, history, { from: '2026-03-12', to: '2026-03-01' })).toEqual({
      from: '2026-03-01',
      to: '2026-03-12',
    });
    const clamped = resolvePeriod('custom', now, history, { from: '1990-01-01', to: '2030-01-01' });
    expect(clamped.to).toBe('2026-03-15');
    expect(clamped.from).toBe('2023-03-16');
    expect(resolvePeriod('custom', now, history, { from: 'x', to: 'y' })).toEqual({ from: '2026-03-15', to: '2026-03-15' });
  });

  it('clamps the start to the first history day', () => {
    const period = resolvePeriod('30d', now, history);
    expect(effectiveRange(period, history)).toEqual({ from: '2026-03-10', to: '2026-03-15' });
  });

  it('keeps a later start and returns null without history or without overlap', () => {
    expect(effectiveRange({ from: '2026-03-12', to: '2026-03-15' }, history)).toEqual({
      from: '2026-03-12',
      to: '2026-03-15',
    });
    expect(effectiveRange({ from: '2026-03-01', to: '2026-03-15' }, {})).toBeNull();
    expect(effectiveRange({ from: '2026-03-01', to: '2026-03-05' }, history)).toBeNull();
  });
});

describe('effectiveResolution', () => {
  it('allows day up to 366 days and switches to month beyond', () => {
    expect(effectiveResolution({ from: '2026-01-01', to: '2026-12-31' }, 'day')).toBe('day');
    expect(effectiveResolution({ from: '2024-01-01', to: '2024-12-31' }, 'day')).toBe('day'); // 366 days, leap year
    expect(effectiveResolution({ from: '2025-12-30', to: '2026-12-31' }, 'day')).toBe('month'); // 367 days
    expect(effectiveResolution({ from: '2020-01-01', to: '2026-12-31' }, 'month')).toBe('month');
    expect(effectiveResolution({ from: '2020-01-01', to: '2026-12-31' }, 'year')).toBe('year');
  });
});

describe('aggregate', () => {
  it('returns contiguous day buckets including zero days', () => {
    const buckets = aggregate(hist({ '2026-03-02': 4 }), { from: '2026-03-01', to: '2026-03-04' }, 'day');
    expect(buckets.map((b) => [b.key, b.count])).toEqual([
      ['2026-03-01', 0],
      ['2026-03-02', 4],
      ['2026-03-03', 0],
      ['2026-03-04', 0],
    ]);
  });

  it('groups by month across month and year boundaries, with zero months', () => {
    const history = hist({ '2025-12-31': 1, '2026-01-01': 2, '2026-03-05': 4 });
    const buckets = aggregate(history, { from: '2025-12-30', to: '2026-03-10' }, 'month');
    expect(buckets.map((b) => [b.key, b.count])).toEqual([
      ['2025-12', 1],
      ['2026-01', 2],
      ['2026-02', 0],
      ['2026-03', 4],
    ]);
    expect(buckets[0]).toMatchObject({ from: '2025-12-30', to: '2025-12-31' });
    expect(buckets[3]).toMatchObject({ from: '2026-03-01', to: '2026-03-10' });
  });

  it('handles the leap day and groups by year', () => {
    const history = hist({ '2028-02-29': 3, '2028-03-01': 1, '2029-01-01': 5 });
    const days = aggregate(history, { from: '2028-02-28', to: '2028-03-01' }, 'day');
    expect(days.map((b) => b.key)).toEqual(['2028-02-28', '2028-02-29', '2028-03-01']);
    expect(days[1]?.count).toBe(3);
    const years = aggregate(history, { from: '2027-06-01', to: '2029-02-01' }, 'year');
    expect(years.map((b) => [b.key, b.count])).toEqual([
      ['2027', 0],
      ['2028', 4],
      ['2029', 5],
    ]);
  });

  it('returns nothing for an invalid range', () => {
    expect(aggregate({}, { from: 'x', to: 'y' }, 'day')).toEqual([]);
  });
});

describe('statsSummary', () => {
  it('computes sum, averages per day and hour and the peak day for finished days', () => {
    const history = hist({ '2026-03-01': 2, '2026-03-02': 6, '2026-03-03': 4 });
    const s = statsSummary(history, { from: '2026-03-01', to: '2026-03-03' }, at(2026, 3, 10));
    expect(s).toEqual({ sum: 12, days: 3, hours: 72, avgPerDay: 4, avgPerHour: 12 / 72, peak: { day: '2026-03-02', count: 6 } });
  });

  it('counts the current day only up to the current hour', () => {
    const history = hist({ '2026-03-09': 10, '2026-03-10': 2 });
    const s = statsSummary(history, { from: '2026-03-09', to: '2026-03-10' }, at(2026, 3, 10, 5));
    expect(s.hours).toBe(24 + 6);
    expect(s.avgPerHour).toBeCloseTo(12 / 30);
    expect(s.avgPerDay).toBe(6);
  });

  it('has no peak when nothing was counted', () => {
    const s = statsSummary({}, { from: '2026-03-01', to: '2026-03-02' }, at(2026, 3, 10));
    expect(s.sum).toBe(0);
    expect(s.peak).toBeNull();
    expect(s.avgPerDay).toBe(0);
  });
});

describe('movingAverage', () => {
  it('is null until the window is filled, then averages the last seven values', () => {
    const result = movingAverage([1, 2, 3, 4, 5, 6, 7, 14], 7);
    expect(result.slice(0, 6)).toEqual([null, null, null, null, null, null]);
    expect(result[6]).toBe(4);
    expect(result[7]).toBeCloseTo(41 / 7);
  });

  it('uses 7 as default and copes with short input', () => {
    expect(movingAverage([1, 2, 3])).toEqual([null, null, null]);
    expect(movingAverage([])).toEqual([]);
  });
});

describe('trend', () => {
  const range = (days: number) => ({ from: '2026-03-01', to: `2026-03-${String(days).padStart(2, '0')}` });
  const halves = (first: number, second: number, days = 14): number[] =>
    Array.from({ length: days }, (_, i) => (i < days / 2 ? first : second));

  it('is insufficient below 14 days', () => {
    const t = trend(series(halves(5, 1, 13)), range(13));
    expect(t.kind).toBe('insufficient');
    expect(t.percent).toBeNull();
  });

  it('detects a decrease', () => {
    expect(trend(series(halves(10, 5)), range(14))).toMatchObject({ kind: 'down', percent: -50, firstAvg: 10, secondAvg: 5 });
  });

  it('detects an increase', () => {
    expect(trend(series(halves(5, 10)), range(14))).toMatchObject({ kind: 'up', percent: 100 });
  });

  it('treats exactly ±10 % as similar, but not beyond', () => {
    expect(trend(series(halves(10, 11)), range(14)).kind).toBe('similar');
    expect(trend(series(halves(10, 9)), range(14)).kind).toBe('similar');
    expect(trend(series(halves(100, 111)), range(14)).kind).toBe('up');
    expect(trend(series(halves(100, 89)), range(14)).kind).toBe('down');
  });

  it('handles an empty first half', () => {
    expect(trend(series(halves(0, 3)), range(14))).toMatchObject({ kind: 'up', percent: null });
    expect(trend(series(halves(0, 0)), range(14))).toMatchObject({ kind: 'similar', percent: 0 });
  });

  it('leaves out the middle day for an odd range', () => {
    const counts = [...Array(7).fill(4), 100, ...Array(7).fill(4)] as number[];
    expect(trend(series(counts), range(15))).toMatchObject({ kind: 'similar', firstAvg: 4, secondAvg: 4 });
  });
});

describe('niceMax', () => {
  it.each([
    [0, 1],
    [-4, 1],
    [1, 1],
    [1.2, 2],
    [2, 2],
    [3, 5],
    [5, 5],
    [6, 10],
    [10, 10],
    [11, 20],
    [47, 50],
    [51, 100],
    [999, 1000],
    [Number.NaN, 1],
  ])('niceMax(%j) = %j', (input, expected) => {
    expect(niceMax(input)).toBe(expected);
  });
});

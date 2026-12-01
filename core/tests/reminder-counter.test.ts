import { describe, expect, it } from 'vitest';
import {
  counterDisplay,
  counterSummary,
  countsTowardsCounter,
  EMPTY_COUNTER,
  incrementCounter,
  localDayKey,
  MAX_COUNTER_TOTAL,
  parseDayKey,
  resetCounter,
  sanitizeReminderCounter,
} from '../src/reminder-counter';
import { DEFAULT_QUIET_HOURS } from '../src/quiet-hours';

const day = (y: number, m: number, d: number, h = 12): Date => new Date(y, m - 1, d, h, 0, 0);

describe('incrementCounter', () => {
  it('starts at one and fixes the first day', () => {
    expect(incrementCounter(EMPTY_COUNTER, day(2026, 12, 3))).toEqual({ total: 1, since: '2026-12-03' });
  });

  it('keeps the first day on later increments', () => {
    const first = incrementCounter(EMPTY_COUNTER, day(2026, 12, 3));
    expect(incrementCounter(first, day(2027, 1, 9))).toEqual({ total: 2, since: '2026-12-03' });
  });

  it('does not mutate its input', () => {
    const before = { total: 4, since: '2026-01-01' };
    incrementCounter(before, day(2026, 5, 5));
    expect(before).toEqual({ total: 4, since: '2026-01-01' });
  });

  it('repairs a broken counter instead of propagating it', () => {
    expect(incrementCounter({ total: -5, since: 'x' }, day(2026, 2, 2))).toEqual({ total: 1, since: '2026-02-02' });
  });

  it('is capped', () => {
    expect(incrementCounter({ total: MAX_COUNTER_TOTAL, since: '2026-01-01' }, day(2026, 5, 5)).total).toBe(
      MAX_COUNTER_TOTAL,
    );
  });
});

describe('resetCounter', () => {
  it('empties total and date, and returns a fresh object', () => {
    const reset = resetCounter();
    expect(reset).toEqual({ total: 0, since: null });
    expect(reset).not.toBe(EMPTY_COUNTER);
  });

  it('lets the next reminder set a new first day', () => {
    expect(incrementCounter(resetCounter(), day(2027, 3, 1))).toEqual({ total: 1, since: '2027-03-01' });
  });
});

describe('sanitizeReminderCounter', () => {
  it('keeps valid data', () => {
    expect(sanitizeReminderCounter({ total: 12, since: '2026-12-03' })).toEqual({ total: 12, since: '2026-12-03' });
  });

  it.each([null, undefined, 'x', 5, [], {}, { total: 'many' }, { total: NaN }, { total: Infinity }, { total: -3 }])(
    'falls back to empty for %j',
    (raw) => {
      expect(sanitizeReminderCounter(raw)).toEqual({ total: 0, since: null });
    },
  );

  it('floors fractions and caps huge values', () => {
    expect(sanitizeReminderCounter({ total: 7.9, since: '2026-01-01' }).total).toBe(7);
    expect(sanitizeReminderCounter({ total: 1e15, since: '2026-01-01' }).total).toBe(MAX_COUNTER_TOTAL);
  });

  it('drops an invalid or impossible date but keeps the total', () => {
    expect(sanitizeReminderCounter({ total: 3, since: '2026-02-30' })).toEqual({ total: 3, since: null });
    expect(sanitizeReminderCounter({ total: 3, since: '2026-12-03T10:00:00Z' })).toEqual({ total: 3, since: null });
    expect(sanitizeReminderCounter({ total: 3, since: 20261203 })).toEqual({ total: 3, since: null });
  });

  it('has no date while the total is zero, and drops unknown keys', () => {
    expect(sanitizeReminderCounter({ total: 0, since: '2026-01-01', log: [1, 2] })).toEqual({ total: 0, since: null });
    expect(sanitizeReminderCounter({ total: 2, since: '2026-01-01', log: [1, 2] })).toEqual({
      total: 2,
      since: '2026-01-01',
    });
  });
});

describe('day keys', () => {
  it('formats the local day with padding', () => {
    expect(localDayKey(day(2026, 3, 4))).toBe('2026-03-04');
  });

  it('accepts real days only', () => {
    expect(parseDayKey('2028-02-29')).not.toBeNull();
    expect(parseDayKey('2026-02-29')).toBeNull();
    expect(parseDayKey('2026-13-01')).toBeNull();
    expect(parseDayKey(null)).toBeNull();
  });
});

describe('countsTowardsCounter', () => {
  const quiet = { isEnabled: true, startMinute: 22 * 60, endMinute: 7 * 60 };

  it('counts a real reminder', () => {
    expect(countsTowardsCounter('detection', DEFAULT_QUIET_HOURS, day(2026, 1, 1, 12))).toBe(true);
    expect(countsTowardsCounter('detection', quiet, day(2026, 1, 1, 12))).toBe(true);
  });

  it('never counts the test reminder', () => {
    expect(countsTowardsCounter('test', DEFAULT_QUIET_HOURS, day(2026, 1, 1, 12))).toBe(false);
  });

  it('does not count during quiet hours', () => {
    expect(countsTowardsCounter('detection', quiet, day(2026, 1, 1, 23))).toBe(false);
    expect(countsTowardsCounter('detection', quiet, day(2026, 1, 1, 6))).toBe(false);
  });
});

describe('counterSummary', () => {
  const now = day(2026, 12, 20);

  it('says so when nothing was counted', () => {
    expect(counterSummary(EMPTY_COUNTER, 'de', now)).toBe('Noch keine Erinnerungen gezählt');
    expect(counterSummary(EMPTY_COUNTER, 'en', now)).toBe('No reminders counted yet');
  });

  it('formats number and date for German', () => {
    const text = counterSummary({ total: 1234, since: '2026-12-03' }, 'de', now);
    expect(text).toContain('1.234 Erinnerungen seit');
    expect(text).toContain('3.');
    expect(text).toContain('Dez');
  });

  it('formats number and date for English', () => {
    const text = counterSummary({ total: 1234, since: '2026-12-03' }, 'en', now);
    expect(text).toContain('1,234 reminders since');
    expect(text).toContain('Dec');
  });

  it('uses the singular and adds the year for an earlier year', () => {
    expect(counterSummary({ total: 1, since: '2025-12-03' }, 'en', now)).toContain('1 reminder since');
    expect(counterSummary({ total: 1, since: '2025-12-03' }, 'en', now)).toContain('2025');
    expect(counterSummary({ total: 1, since: '2026-12-03' }, 'en', now)).not.toContain('2026');
  });

  it('omits the date when it is unknown', () => {
    expect(counterSummary({ total: 5, since: null }, 'de', now)).toBe('5 Erinnerungen');
  });
});

describe('counterDisplay', () => {
  const now = day(2026, 12, 20);

  it('shows 0 with a neutral caption when nothing was counted', () => {
    expect(counterDisplay(EMPTY_COUNTER, 'de', now)).toEqual({ value: '0', caption: 'noch keine Erinnerungen' });
    expect(counterDisplay(EMPTY_COUNTER, 'en', now)).toEqual({ value: '0', caption: 'no reminders yet' });
  });

  it('formats number and caption per locale', () => {
    const de = counterDisplay({ total: 1234, since: '2026-12-03' }, 'de', now);
    expect(de.value).toBe('1.234');
    expect(de.caption).toMatch(/^Erinnerungen seit 3\. Dez/);
    const en = counterDisplay({ total: 1234, since: '2026-12-03' }, 'en', now);
    expect(en.value).toBe('1,234');
    expect(en.caption).toMatch(/^reminders since Dec 3/);
  });

  it('uses the singular, adds the year for earlier years and copes with a missing date', () => {
    expect(counterDisplay({ total: 1, since: '2025-12-03' }, 'en', now).caption).toMatch(/^reminder since .*2025/);
    expect(counterDisplay({ total: 5, since: null }, 'de', now).caption).toBe('Erinnerungen');
    expect(counterDisplay({ total: 1, since: null }, 'en', now).caption).toBe('reminder');
  });

  it('repairs invalid input instead of showing garbage', () => {
    expect(counterDisplay({ total: -4, since: 'x' }, 'en', now).value).toBe('0');
  });
});

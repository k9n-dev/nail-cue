import { describe, expect, it } from 'vitest';
import { isQuiet, quietHoursContain, type QuietHours } from '../src/quiet-hours';
import { decideReminder } from '../src/reminder-policy';

const hm = (h: number, m = 0) => h * 60 + m;
const q = (start: number, end: number, isEnabled = true): QuietHours => ({
  isEnabled,
  startMinute: start,
  endMinute: end,
});

describe('quiet hours', () => {
  it('same-day range', () => {
    const r = q(hm(13), hm(15));
    expect(quietHoursContain(r, hm(12, 59))).toBe(false);
    expect(quietHoursContain(r, hm(13))).toBe(true); // start inclusive
    expect(quietHoursContain(r, hm(14, 59))).toBe(true);
    expect(quietHoursContain(r, hm(15))).toBe(false); // end exclusive
  });

  it('overnight range', () => {
    const r = q(hm(22), hm(7));
    expect(quietHoursContain(r, hm(23, 30))).toBe(true);
    expect(quietHoursContain(r, hm(0))).toBe(true);
    expect(quietHoursContain(r, hm(3))).toBe(true);
    expect(quietHoursContain(r, hm(12))).toBe(false);
    expect(quietHoursContain(r, hm(22))).toBe(true);
    expect(quietHoursContain(r, hm(21, 59))).toBe(false);
    expect(quietHoursContain(r, hm(6, 59))).toBe(true);
    expect(quietHoursContain(r, hm(7))).toBe(false);
  });

  it('start == end is empty', () => {
    const r = q(hm(9), hm(9));
    expect(quietHoursContain(r, hm(9))).toBe(false);
    expect(quietHoursContain(r, hm(20))).toBe(false);
  });

  it('disabled is never quiet', () => {
    expect(quietHoursContain(q(hm(22), hm(7), false), hm(23))).toBe(false);
  });

  it('isQuiet uses the injected minute-of-day function', () => {
    const r = q(hm(22), hm(7));
    const fixed = (h: number, m = 0) => () => hm(h, m);
    expect(isQuiet(r, new Date(0), fixed(23, 30))).toBe(true);
    expect(isQuiet(r, new Date(0), fixed(12))).toBe(false);
  });

  it('isQuiet defaults to local time', () => {
    const r = q(hm(22), hm(7));
    expect(isQuiet(r, new Date(2025, 0, 10, 23, 30))).toBe(true);
    expect(isQuiet(r, new Date(2025, 0, 10, 12, 0))).toBe(false);
  });
});

describe('reminder policy', () => {
  it('suppresses in quiet hours and shows otherwise', () => {
    const r = q(hm(22), hm(7));
    expect(decideReminder(r, new Date(2025, 0, 10, 2))).toBe('suppressedByQuietHours');
    expect(decideReminder(r, new Date(2025, 0, 10, 12))).toBe('show');
  });
});

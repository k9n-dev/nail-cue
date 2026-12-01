import { describe, expect, it } from 'vitest';
import { minutesToTime, timeToMinutes } from './time-of-day';

describe('time-of-day', () => {
  it('converts minutes to HH:MM', () => {
    expect(minutesToTime(0)).toBe('00:00');
    expect(minutesToTime(1320)).toBe('22:00');
    expect(minutesToTime(1439)).toBe('23:59');
  });
  it('parses HH:MM and rejects invalid values', () => {
    expect(timeToMinutes('07:00')).toBe(420);
    expect(timeToMinutes('23:59')).toBe(1439);
    expect(timeToMinutes('')).toBeNull();
    expect(timeToMinutes('24:00')).toBeNull();
  });
});

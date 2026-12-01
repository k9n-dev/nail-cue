import { describe, expect, it } from 'vitest';
import { ReminderPipeline, closenessScore, type PipelineSettings } from '../src/pipeline';
import { DEFAULT_SETTINGS } from '../src/settings';

const base: PipelineSettings = {
  threshold: 0.25,
  dwellSeconds: 1.5,
  cooldownSeconds: 600,
  quietHours: { isEnabled: false, startMinute: 1320, endMinute: 420 },
};

function at(hour: number, minute = 0): Date {
  return new Date(2026, 0, 15, hour, minute, 0);
}

/** Feeds `distance` every 0.1 s from t0 to t1 (inclusive); returns the number of reminders. */
function feed(p: ReminderPipeline, distance: number | null, t0: number, t1: number): number {
  let n = 0;
  for (let i = 0; t0 + i * 0.1 <= t1 + 1e-9; i++) {
    if (p.process({ distance, timestampSeconds: t0 + i * 0.1 }) === 'reminderDue') n++;
  }
  return n;
}

describe('closenessScore', () => {
  it('is 1 at 0, 0.5 at the threshold, 0 at twice the threshold', () => {
    expect(closenessScore(0, 0.25)).toBe(1);
    expect(closenessScore(0.25, 0.25)).toBeCloseTo(0.5);
    expect(closenessScore(0.5, 0.25)).toBe(0);
    expect(closenessScore(2, 0.25)).toBe(0);
  });

  it('is 0 for unknown distance', () => {
    expect(closenessScore(null, 0.25)).toBe(0);
    expect(closenessScore(NaN, 0.25)).toBe(0);
  });
});

describe('ReminderPipeline', () => {
  it('does nothing without a hand', () => {
    const p = new ReminderPipeline(base, () => at(12));
    expect(feed(p, null, 0, 30)).toBe(0);
  });

  it('does nothing for a hand far away', () => {
    const p = new ReminderPipeline(base, () => at(12));
    expect(feed(p, 0.6, 0, 30)).toBe(0);
  });

  it('does not fire for a brief approach shorter than the dwell time', () => {
    const p = new ReminderPipeline(base, () => at(12));
    expect(feed(p, 0.05, 0, 1.0)).toBe(0);
    expect(feed(p, null, 1.1, 5)).toBe(0);
  });

  it('fires exactly once after sustained nearness', () => {
    const p = new ReminderPipeline(base, () => at(12));
    expect(feed(p, 0.05, 0, 1.4)).toBe(0);
    expect(feed(p, 0.05, 1.5, 20)).toBe(1);
  });

  it('cooldown blocks a second reminder and allows one afterwards', () => {
    const p = new ReminderPipeline(base, () => at(12));
    expect(feed(p, 0.05, 0, 2)).toBe(1);
    expect(feed(p, null, 2.1, 3)).toBe(0);
    expect(feed(p, 0.05, 3.1, 300)).toBe(0); // 10 min cooldown from t=1.5
    expect(feed(p, 0.05, 601.6, 610)).toBe(1);
  });

  it('suppresses during overnight quiet hours and does not consume cooldown', () => {
    let now = at(23);
    const quiet = { ...base, quietHours: { isEnabled: true, startMinute: 22 * 60, endMinute: 7 * 60 } };
    const p = new ReminderPipeline(quiet, () => now);
    expect(feed(p, 0.05, 0, 10)).toBe(0);
    now = at(3);
    expect(feed(p, 0.05, 10.1, 20)).toBe(0);
    now = at(8);
    // Not in cooldown: a fresh sustained approach right after quiet hours fires.
    expect(feed(p, 0.05, 20.1, 24)).toBe(1);
  });

  it('is active outside the quiet window', () => {
    const quiet = { ...base, quietHours: { isEnabled: true, startMinute: 22 * 60, endMinute: 7 * 60 } };
    const p = new ReminderPipeline(quiet, () => at(12));
    expect(p.isQuietNow).toBe(false);
    expect(feed(p, 0.05, 0, 3)).toBe(1);
  });

  it('applies a changed threshold', () => {
    const p = new ReminderPipeline(base, () => at(12));
    expect(feed(p, 0.4, 0, 5)).toBe(0); // 0.4 > threshold 0.25 -> low score
    p.updateSettings({ ...base, threshold: 0.6 });
    expect(feed(p, 0.4, 5.1, 8)).toBe(1);
  });

  it('applies a changed dwell time and cooldown', () => {
    const p = new ReminderPipeline({ ...base, dwellSeconds: 5 }, () => at(12));
    expect(feed(p, 0.05, 0, 4)).toBe(0);
    p.updateSettings({ ...base, dwellSeconds: 0.5, cooldownSeconds: 60 });
    expect(feed(p, 0.05, 10, 11)).toBe(1);
    expect(feed(p, 0.05, 11.1, 60)).toBe(0);
    expect(feed(p, 0.05, 72, 74)).toBe(1);
  });

  it('reset clears a pending candidate', () => {
    const p = new ReminderPipeline(base, () => at(12));
    feed(p, 0.05, 0, 1.2);
    p.reset();
    expect(feed(p, 0.05, 1.3, 2.5)).toBe(0);
  });

  it('accepts DEFAULT_SETTINGS directly', () => {
    const p = new ReminderPipeline(DEFAULT_SETTINGS, () => at(12));
    expect(feed(p, 0.05, 0, 3)).toBe(1);
  });
});

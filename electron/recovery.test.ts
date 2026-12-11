import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { PowerHold, StartWatchdog } from './recovery';

beforeEach(() => vi.useFakeTimers());
afterEach(() => vi.useRealTimers());

describe('StartWatchdog', () => {
  const make = () => {
    const onRetry = vi.fn();
    const onGiveUp = vi.fn();
    return { onRetry, onGiveUp, dog: new StartWatchdog({ onRetry, onGiveUp }, 1000, 1) };
  };

  it('does nothing while it was disarmed in time', () => {
    const { dog, onRetry, onGiveUp } = make();
    dog.arm();
    vi.advanceTimersByTime(999);
    dog.disarm();
    vi.advanceTimersByTime(5000);
    expect(onRetry).not.toHaveBeenCalled();
    expect(onGiveUp).not.toHaveBeenCalled();
  });

  it('retries once and then gives up', () => {
    const { dog, onRetry, onGiveUp } = make();
    dog.arm();
    vi.advanceTimersByTime(1000);
    expect(onRetry).toHaveBeenCalledTimes(1);
    expect(onGiveUp).not.toHaveBeenCalled();
    dog.arm();
    vi.advanceTimersByTime(1000);
    expect(onRetry).toHaveBeenCalledTimes(1);
    expect(onGiveUp).toHaveBeenCalledTimes(1);
  });

  it('shares the retry budget with tryRetry and refills it on reset', () => {
    const { dog } = make();
    expect(dog.tryRetry()).toBe(true);
    expect(dog.tryRetry()).toBe(false);
    dog.reset();
    expect(dog.tryRetry()).toBe(true);
  });

  it('restarts the countdown when armed again', () => {
    const { dog, onRetry } = make();
    dog.arm();
    vi.advanceTimersByTime(800);
    dog.arm();
    vi.advanceTimersByTime(800);
    expect(onRetry).not.toHaveBeenCalled();
    vi.advanceTimersByTime(200);
    expect(onRetry).toHaveBeenCalledTimes(1);
  });
});

describe('PowerHold', () => {
  const make = (active: boolean) => {
    const state = { active };
    const stop = vi.fn(() => {
      state.active = false;
    });
    const restart = vi.fn();
    return { state, stop, restart, hold: new PowerHold({ isActive: () => state.active, stop, restart }, 2000) };
  };

  it('stops on suspend and restarts after the resume delay when it was active', () => {
    const { hold, stop, restart } = make(true);
    hold.suspend();
    expect(stop).toHaveBeenCalledTimes(1);
    hold.resume();
    vi.advanceTimersByTime(1999);
    expect(restart).not.toHaveBeenCalled();
    vi.advanceTimersByTime(1);
    expect(restart).toHaveBeenCalledTimes(1);
  });

  it('never restarts when monitoring was not active', () => {
    const { hold, stop, restart } = make(false);
    hold.suspend();
    hold.lock();
    hold.resume();
    hold.unlock();
    vi.advanceTimersByTime(10_000);
    expect(stop).not.toHaveBeenCalled();
    expect(restart).not.toHaveBeenCalled();
  });

  it('waits for both resume and unlock (suspend then lock-screen)', () => {
    const { hold, stop, restart } = make(true);
    hold.suspend();
    hold.lock();
    expect(stop).toHaveBeenCalledTimes(1);
    hold.resume();
    vi.advanceTimersByTime(10_000);
    expect(restart).not.toHaveBeenCalled();
    hold.unlock();
    vi.advanceTimersByTime(2000);
    expect(restart).toHaveBeenCalledTimes(1);
  });

  it('keeps the restart wish when a lock arrives during the resume delay', () => {
    const { hold, restart } = make(true);
    hold.suspend();
    hold.resume();
    vi.advanceTimersByTime(1000);
    hold.lock();
    vi.advanceTimersByTime(10_000);
    expect(restart).not.toHaveBeenCalled();
    hold.unlock();
    vi.advanceTimersByTime(2000);
    expect(restart).toHaveBeenCalledTimes(1);
  });

  it('does not restart after the user decided in the meantime', () => {
    const { hold, restart } = make(true);
    hold.suspend();
    hold.resume();
    hold.cancel();
    vi.advanceTimersByTime(10_000);
    expect(restart).not.toHaveBeenCalled();
  });

  it('ignores resume or unlock without a matching suspend or lock', () => {
    const { hold, restart } = make(true);
    hold.resume();
    hold.unlock();
    vi.advanceTimersByTime(10_000);
    expect(restart).not.toHaveBeenCalled();
  });
});

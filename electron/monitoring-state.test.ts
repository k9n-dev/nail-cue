import { describe, expect, it } from 'vitest';
import {
  canPause,
  canStart,
  canStop,
  currentHost,
  INITIAL_MODEL,
  toStatus,
  transition,
  type MonitoringEvent,
  type MonitoringModel,
} from './monitoring-state';

const run = (events: MonitoringEvent[], from: MonitoringModel = INITIAL_MODEL): MonitoringModel =>
  events.reduce(transition, from);

describe('monitoring transitions', () => {
  it('starts, loads and runs', () => {
    expect(run([{ type: 'start' }]).state).toBe('starting');
    expect(run([{ type: 'start' }, { type: 'hostLoading' }]).state).toBe('starting');
    expect(run([{ type: 'start' }, { type: 'hostRunning' }]).state).toBe('running');
  });

  it('pause and stop end the session, resume starts again', () => {
    const running = run([{ type: 'start' }, { type: 'hostRunning' }]);
    expect(run([{ type: 'pause' }], running).state).toBe('paused');
    expect(run([{ type: 'stop' }], running).state).toBe('stopped');
    expect(run([{ type: 'pause' }, { type: 'start' }], running).state).toBe('starting');
  });

  it('ignores late host reports after pause or stop', () => {
    const paused = run([{ type: 'start' }, { type: 'pause' }]);
    expect(run([{ type: 'hostRunning' }], paused).state).toBe('paused');
    expect(run([{ type: 'hostLoading' }], paused).state).toBe('paused');
    const stopped = run([{ type: 'start' }, { type: 'stop' }]);
    expect(run([{ type: 'hostError', errorKind: 'in-use', errorSource: 'camera' }], stopped).state).toBe('stopped');
  });

  it('records errors with kind and source, and recovers via start', () => {
    const failed = run([
      { type: 'start' },
      { type: 'hostError', errorKind: 'not-found', errorSource: 'camera' },
    ]);
    expect(failed).toEqual({ state: 'error', errorKind: 'not-found', errorSource: 'camera' });
    expect(toStatus(failed).cameraActive).toBe(false);
    const again = run([{ type: 'start' }], failed);
    expect(again).toEqual({ state: 'starting', errorKind: null, errorSource: null });
  });

  it('flags an OS block only while starting', () => {
    expect(run([{ type: 'start' }, { type: 'osBlocked' }]).errorKind).toBe('os-blocked');
    expect(run([{ type: 'osBlocked' }]).state).toBe('stopped');
  });

  it('keeps running through a host switch (running -> loading -> running)', () => {
    const m = run([{ type: 'start' }, { type: 'hostRunning' }, { type: 'hostLoading' }, { type: 'hostRunning' }]);
    expect(m.state).toBe('running');
    expect(toStatus(m).cameraActive).toBe(true);
  });

  it('start while active changes nothing', () => {
    const running = run([{ type: 'start' }, { type: 'hostRunning' }]);
    expect(run([{ type: 'start' }], running)).toBe(running);
  });
});

describe('monitoring helpers', () => {
  it('derives which commands are available', () => {
    expect(canStart('stopped') && canStart('paused') && canStart('error')).toBe(true);
    expect(canStart('running') || canStart('starting')).toBe(false);
    expect(canPause('running') && canPause('starting')).toBe(true);
    expect(canPause('stopped') || canPause('paused') || canPause('error')).toBe(false);
    expect(canStop('stopped')).toBe(false);
    expect(canStop('paused') && canStop('error')).toBe(true);
  });

  it('picks the debug window as host while it is open', () => {
    expect(currentHost(true)).toBe('debug');
    expect(currentHost(false)).toBe('detector');
  });
});

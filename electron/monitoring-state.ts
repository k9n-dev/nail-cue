/**
 * Pure monitoring state machine (no electron import). Main owns one model; engine hosts only
 * report what happened and never decide the state themselves.
 */
import type { CameraErrorKind } from '@nailcue/core';
import type { MonitoringState, MonitoringStatus } from './ipc-channels';

export interface MonitoringModel {
  state: MonitoringState;
  errorKind: CameraErrorKind | null;
  errorSource: 'camera' | 'detector' | null;
}

export type MonitoringEvent =
  | { type: 'start' }
  | { type: 'pause' }
  | { type: 'stop' }
  /** The OS pre-check reported denied/restricted before any host was started. */
  | { type: 'osBlocked' }
  | { type: 'hostLoading' }
  | { type: 'hostRunning' }
  | { type: 'hostError'; errorKind: CameraErrorKind; errorSource: 'camera' | 'detector' };

export type HostRole = 'detector' | 'debug';

export const INITIAL_MODEL: MonitoringModel = { state: 'stopped', errorKind: null, errorSource: null };

const isActive = (state: MonitoringState): boolean => state === 'starting' || state === 'running';

export function transition(model: MonitoringModel, event: MonitoringEvent): MonitoringModel {
  switch (event.type) {
    case 'start':
      return isActive(model.state) ? model : { state: 'starting', errorKind: null, errorSource: null };
    case 'pause':
      return isActive(model.state) ? { state: 'paused', errorKind: null, errorSource: null } : model;
    case 'stop':
      return model.state === 'stopped' ? model : { state: 'stopped', errorKind: null, errorSource: null };
    case 'osBlocked':
      return model.state === 'starting'
        ? { state: 'error', errorKind: 'os-blocked', errorSource: 'camera' }
        : model;
    // Also while 'running': a host switch (debug window opened/closed) reloads the engine.
    case 'hostLoading':
      return isActive(model.state) ? { state: 'starting', errorKind: null, errorSource: null } : model;
    case 'hostRunning':
      return isActive(model.state) ? { state: 'running', errorKind: null, errorSource: null } : model;
    case 'hostError':
      return isActive(model.state)
        ? { state: 'error', errorKind: event.errorKind, errorSource: event.errorSource }
        : model;
  }
}

export const canStart = (state: MonitoringState): boolean =>
  state === 'stopped' || state === 'paused' || state === 'error';
export const canPause = (state: MonitoringState): boolean => isActive(state);
export const canStop = (state: MonitoringState): boolean => state !== 'stopped';

/** Debug window wins as host while it exists; otherwise the hidden detector window hosts. */
export function currentHost(debugWindowOpen: boolean): HostRole {
  return debugWindowOpen ? 'debug' : 'detector';
}

export function toStatus(model: MonitoringModel): MonitoringStatus {
  return {
    state: model.state,
    errorKind: model.errorKind,
    errorSource: model.errorSource,
    cameraActive: model.state === 'running',
  };
}

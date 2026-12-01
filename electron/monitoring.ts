import { classifyCameraError, type NailCueSettings } from '@nailcue/core';
import {
  IPC_EVENTS,
  type EngineCommand,
  type EngineStatus,
  type MonitoringCommand,
  type MonitoringStatus,
} from './ipc-channels';
import {
  canPause,
  canStart,
  canStop,
  currentHost,
  INITIAL_MODEL,
  toStatus,
  transition,
  type HostRole,
  type MonitoringEvent,
  type MonitoringModel,
} from './monitoring-state';
import { getCameraStatus, requestCameraAccess } from './permissions';
import { readSettings } from './settings-store';
import { getWindow, openDebugWindow, openSettingsWindow, sendTo } from './windows';

/**
 * Monitoring controller. Exactly one engine host (hidden detector window or debug window) owns
 * the camera at a time. Main only exchanges commands and numbers with hosts, never frames.
 */
let model: MonitoringModel = INITIAL_MODEL;
const listeners: Array<(status: MonitoringStatus) => void> = [];
/** Hosts whose renderer registered its command listener (first 'stopped' status after load). */
const readyHosts = new Set<HostRole>();
/** True once the OS pre-check passed for the current start; hosts may then be told to start. */
let osCheckPassed = false;
/** Incremented on every start/stop so an in-flight OS pre-check can notice it was superseded. */
let session = 0;

export function onMonitoringChange(cb: (status: MonitoringStatus) => void): void {
  listeners.push(cb);
}

export function getStatus(): MonitoringStatus {
  return toStatus(model);
}

function host(): HostRole {
  return currentHost(getWindow('debug') !== undefined);
}

function isActive(): boolean {
  return model.state === 'starting' || model.state === 'running';
}

function apply(event: MonitoringEvent): void {
  const next = transition(model, event);
  if (next === model) return;
  model = next;
  const status = toStatus(model);
  for (const cb of listeners) cb(status);
}

function sendCommand(role: HostRole, command: EngineCommand): void {
  sendTo(role, IPC_EVENTS.engineCommand, command);
}

function stopHosts(): void {
  sendCommand('detector', { type: 'stop' });
  sendCommand('debug', { type: 'stop' });
}

function startCurrentHost(): void {
  const role = host();
  if (!osCheckPassed || !readyHosts.has(role)) return;
  sendCommand(role, { type: 'start', settings: readSettings() });
}

async function start(): Promise<void> {
  if (!readSettings().consentGiven) {
    // The camera never starts without the consent step.
    openSettingsWindow();
    return;
  }
  if (!canStart(model.state)) return;
  apply({ type: 'start' });
  osCheckPassed = false;
  const mine = ++session;
  const os = await requestCameraAccess();
  if (mine !== session || model.state !== 'starting') return;
  if (os === 'denied' || os === 'restricted') {
    apply({ type: 'osBlocked' });
    return;
  }
  osCheckPassed = true;
  startCurrentHost();
}

function endSession(event: MonitoringEvent): void {
  session++;
  osCheckPassed = false;
  stopHosts();
  apply(event);
}

export async function runCommand(command: MonitoringCommand): Promise<MonitoringStatus> {
  switch (command) {
    case 'start':
    case 'resume':
      await start();
      break;
    case 'pause':
      if (canPause(model.state)) endSession({ type: 'pause' });
      break;
    case 'stop':
      if (canStop(model.state)) endSession({ type: 'stop' });
      break;
  }
  return getStatus();
}

/** Engine host -> main status report. `role` comes from the sender registry, not the payload. */
export function handleEngineStatus(role: HostRole, status: EngineStatus): void {
  if (status.phase === 'stopped') {
    // The first 'stopped' after load is the "listener registered" signal.
    if (!readyHosts.has(role)) {
      readyHosts.add(role);
      if (role === host() && isActive()) startCurrentHost();
    }
    return;
  }
  if (role !== host()) return;
  switch (status.phase) {
    case 'loading':
      apply({ type: 'hostLoading' });
      break;
    case 'running':
      apply({ type: 'hostRunning' });
      break;
    case 'error': {
      const errorKind =
        status.source === 'camera'
          ? classifyCameraError({ osStatus: getCameraStatus(), errorName: status.errorName })
          : 'other';
      session++;
      osCheckPassed = false;
      stopHosts();
      apply({ type: 'hostError', errorKind, errorSource: status.source });
      break;
    }
  }
}

/** True when a reminder from `role` should be shown now. */
export function acceptsReminderFrom(role: HostRole): boolean {
  return model.state === 'running' && role === host();
}

/** Pushes changed settings to the active engine host. */
export function settingsChanged(settings: NailCueSettings): void {
  if (isActive()) sendCommand(host(), { type: 'settings', settings });
}

/** Opens (or focuses) the debug window and hands the camera over to it if monitoring is active. */
export function showDebug(): void {
  const { created } = openDebugWindow();
  if (!created) return;
  readyHosts.delete('debug');
  // The debug host starts itself as soon as it reports ready.
  if (isActive()) sendCommand('detector', { type: 'stop' });
}

/** Called when a host window was closed; hands the camera back to the hidden detector window. */
export function hostWindowClosed(role: HostRole): void {
  readyHosts.delete(role);
  if (role === 'debug' && isActive()) startCurrentHost();
}

import { app, BrowserWindow, ipcMain, type IpcMainEvent, type IpcMainInvokeEvent } from 'electron';
import { resolveLanguage } from '@nailcue/core';
import {
  CHANNEL_ROLES,
  IPC,
  IPC_EVENTS,
  type AppInfo,
  type EngineStatus,
  type MonitoringCommand,
} from './ipc-channels';
import { isTrustedSender, type WindowRole } from './ipc-guard';
import {
  acceptsReminderFrom,
  getStatus,
  handleEngineStatus,
  runCommand,
  settingsChanged,
  showDebug,
} from './monitoring';
import type { HostRole } from './monitoring-state';
import { clearCounter, readCounter, readHistory } from './counter-store';
import { openCameraSettings, openNotificationSettings } from './permissions';
import { getNotificationStatus, hideOverlay, overlayRendererReady, showReminder } from './reminders';
import { applyLaunchAtLogin, isLaunchAtLoginSupported, patchSettings, readSettings } from './settings-store';
import { checkForUpdatesNow, getUpdateStatus, openReleasePage } from './updater';
import { openSettingsWindow, roleRegistry } from './windows';

const COMMANDS: readonly MonitoringCommand[] = ['start', 'pause', 'resume', 'stop'];

type AnyEvent = IpcMainEvent | IpcMainInvokeEvent;

/** Returns the sender's role if it passes the guard for `channel`, otherwise undefined. */
function authorise(event: AnyEvent, channel: string): WindowRole | undefined {
  const allowed = CHANNEL_ROLES[channel] ?? [];
  const trusted = isTrustedSender(
    {
      senderUrl: event.senderFrame?.url,
      isMainFrame: event.senderFrame !== null && event.senderFrame === event.sender.mainFrame,
      webContentsId: event.sender.id,
    },
    roleRegistry,
    allowed,
  );
  if (!trusted) {
    console.log(`[ipc] rejected ${channel} from webContents ${event.sender.id}`);
    return undefined;
  }
  return roleRegistry.get(event.sender.id);
}

/** ipcMain.handle with the sender guard. Untrusted callers get a rejected promise. */
function handle<R>(channel: string, fn: (role: WindowRole, ...args: unknown[]) => R | Promise<R>): void {
  ipcMain.handle(channel, (event, ...args: unknown[]) => {
    const role = authorise(event, channel);
    if (!role) throw new Error('Untrusted sender');
    return fn(role, ...args);
  });
}

/** ipcMain.on with the sender guard. Untrusted messages are dropped. */
function listen(channel: string, fn: (role: WindowRole, ...args: unknown[]) => void): void {
  ipcMain.on(channel, (event, ...args: unknown[]) => {
    const role = authorise(event, channel);
    if (role) fn(role, ...args);
  });
}

function isHostRole(role: WindowRole): role is HostRole {
  return role === 'detector' || role === 'debug';
}

function isEngineStatus(v: unknown): v is EngineStatus {
  if (typeof v !== 'object' || v === null) return false;
  const s = v as Record<string, unknown>;
  switch (s['phase']) {
    case 'loading':
    case 'running':
    case 'stopped':
      return true;
    case 'error':
      return (
        (s['source'] === 'camera' || s['source'] === 'detector') &&
        (s['errorName'] === null || typeof s['errorName'] === 'string')
      );
    default:
      return false;
  }
}

/** Called after settings were changed by anyone, to push them to windows and the engine. */
export type SettingsChangeHandler = () => void;

export function registerIpc(onSettingsChanged: SettingsChangeHandler): void {
  handle(IPC.settingsGet, () => readSettings());
  handle(IPC.settingsSet, (_role, patch) => {
    const before = readSettings();
    const next = patchSettings(patch);
    if (next.launchAtLogin !== before.launchAtLogin) applyLaunchAtLogin(next.launchAtLogin);
    settingsChanged(next);
    onSettingsChanged();
    return next;
  });
  handle(IPC.monitoringGet, () => getStatus());
  handle(IPC.monitoringCommand, (_role, command) => {
    if (typeof command !== 'string' || !COMMANDS.includes(command as MonitoringCommand)) {
      throw new Error('Unknown command');
    }
    return runCommand(command as MonitoringCommand);
  });
  handle(IPC.cameraOpenSystemSettings, () => openCameraSettings());
  handle(IPC.notificationStatusGet, () => getNotificationStatus());
  handle(IPC.notificationOpenSystemSettings, () => openNotificationSettings());
  handle(IPC.updateStatusGet, () => getUpdateStatus());
  handle(IPC.updateCheck, () => checkForUpdatesNow());
  handle(IPC.updateOpenRelease, () => openReleasePage());
  handle(IPC.windowOpenDebug, () => showDebug());
  handle(IPC.windowOpenSettings, () => {
    openSettingsWindow();
  });
  handle(IPC.counterGet, () => readCounter());
  handle(IPC.counterReset, () => clearCounter());
  handle(IPC.statsGet, () => readHistory());
  // The test button shows a reminder but is never counted.
  handle(IPC.reminderTest, () => showReminder(readSettings(), 'test'));
  handle<AppInfo>(IPC.appInfo, () => ({
    language: resolveLanguage(readSettings().language, app.getLocale()),
    launchAtLoginSupported: isLaunchAtLoginSupported(),
    platform: process.platform,
  }));

  listen(IPC.engineStatus, (role, status) => {
    if (isHostRole(role) && isEngineStatus(status)) handleEngineStatus(role, status);
  });
  listen(IPC.engineReminderDue, (role) => {
    if (isHostRole(role) && acceptsReminderFrom(role)) showReminder(readSettings(), 'detection');
  });
  listen(IPC.overlayReady, () => overlayRendererReady());
  listen(IPC.overlayDismiss, () => hideOverlay());
}

/** Pushes a message to every open window that may listen to it. */
export function broadcastToWindows(channel: string, payload: unknown): void {
  for (const win of BrowserWindow.getAllWindows()) {
    if (!win.isDestroyed()) win.webContents.send(channel, payload);
  }
}

export const broadcastSettings = (): void => broadcastToWindows(IPC_EVENTS.settingsChanged, readSettings());
export const broadcastUpdateStatus = (): void => broadcastToWindows(IPC_EVENTS.updateStatus, getUpdateStatus());
export const broadcastCounter = (): void => broadcastToWindows(IPC_EVENTS.counterChanged, readCounter());
export const broadcastStatus = (): void => broadcastToWindows(IPC_EVENTS.monitoringStatus, getStatus());

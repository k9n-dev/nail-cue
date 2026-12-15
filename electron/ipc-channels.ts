/**
 * Typed IPC contract (Milestone 2) shared by main, preload and (via a d.ts) the UI.
 * Only numbers, status values, settings and text cross IPC. Frames and images never do.
 */
import type {
  CameraErrorKind,
  Language,
  NailCueSettings,
  ReminderCounter,
  ReminderHistory,
  UpdateMode,
} from '@nailcue/core';
import type { WindowRole } from './ipc-guard';
import type { NotificationStatus } from './notification-status';

export type { NotificationStatus, WindowRole };

/** Invoke channels (renderer -> main, request/response). */
export const IPC = {
  settingsGet: 'settings:get',
  settingsSet: 'settings:set',
  monitoringGet: 'monitoring:get',
  monitoringCommand: 'monitoring:command',
  cameraOpenSystemSettings: 'camera:openSystemSettings',
  windowOpenDebug: 'window:openDebug',
  windowOpenSettings: 'window:openSettings',
  reminderTest: 'reminder:test',
  engineStatus: 'engine:status',
  engineReminderDue: 'engine:reminderDue',
  overlayDismiss: 'overlay:dismiss',
  overlayReady: 'overlay:ready',
  appInfo: 'app:info',
  notificationStatusGet: 'notifications:status',
  notificationOpenSystemSettings: 'notifications:openSystemSettings',
  updateStatusGet: 'update:status',
  updateCheck: 'update:check',
  updateOpenRelease: 'update:openRelease',
  counterGet: 'counter:get',
  counterReset: 'counter:reset',
  statsGet: 'stats:get',
} as const;

/** Push channels (main -> renderer). */
export const IPC_EVENTS = {
  settingsChanged: 'settings:changed',
  monitoringStatus: 'monitoring:status',
  engineCommand: 'engine:command',
  overlayShow: 'overlay:show',
  notificationStatus: 'notifications:statusChanged',
  updateStatus: 'update:statusChanged',
  counterChanged: 'counter:changed',
  navigate: 'window:navigate',
} as const;

/** Pages of the settings window that can be opened directly (tray, URL parameter, push). */
export const SETTINGS_PAGES = ['settings', 'statistics', 'privacy'] as const;
export type SettingsPage = (typeof SETTINGS_PAGES)[number];

/** Which window roles may use which channel. Enforced in main with isTrustedSender. */
export const CHANNEL_ROLES: Record<string, readonly WindowRole[]> = {
  [IPC.settingsGet]: ['settings', 'debug', 'detector', 'overlay'],
  [IPC.settingsSet]: ['settings', 'debug'],
  [IPC.monitoringGet]: ['settings', 'debug'],
  [IPC.monitoringCommand]: ['settings', 'debug'],
  [IPC.cameraOpenSystemSettings]: ['settings', 'debug'],
  [IPC.windowOpenDebug]: ['settings'],
  [IPC.windowOpenSettings]: ['debug'],
  [IPC.reminderTest]: ['settings'],
  [IPC.engineStatus]: ['detector', 'debug'],
  [IPC.engineReminderDue]: ['detector', 'debug'],
  [IPC.overlayDismiss]: ['overlay'],
  [IPC.overlayReady]: ['overlay'],
  [IPC.appInfo]: ['settings', 'debug', 'detector', 'overlay'],
  [IPC.notificationStatusGet]: ['settings'],
  [IPC.notificationOpenSystemSettings]: ['settings'],
  [IPC.updateStatusGet]: ['settings'],
  [IPC.updateCheck]: ['settings'],
  [IPC.updateOpenRelease]: ['settings'],
  // Only the settings window reads or resets the counter. Counting happens in main, never via IPC.
  [IPC.counterGet]: ['settings'],
  [IPC.counterReset]: ['settings'],
  // Read-only: the history is written in main only (recordReminder), never via IPC.
  [IPC.statsGet]: ['settings'],
};

export type MonitoringState = 'stopped' | 'starting' | 'running' | 'paused' | 'error';

export interface MonitoringStatus {
  state: MonitoringState;
  /** Set when state is 'error'. */
  errorKind: CameraErrorKind | null;
  /** What failed when state is 'error': the camera or the local detector models. */
  errorSource: 'camera' | 'detector' | null;
  /** True while the camera is on (the "camera on" indicator). */
  cameraActive: boolean;
}

export type MonitoringCommand = 'start' | 'pause' | 'resume' | 'stop';

/** Main -> engine host. */
export type EngineCommand =
  | { type: 'start'; settings: NailCueSettings }
  | { type: 'stop' }
  | { type: 'settings'; settings: NailCueSettings };

/** Engine host -> main. Never contains frames. */
export type EngineStatus =
  | { phase: 'loading' }
  | { phase: 'running' }
  /** Also sent once after a host attached, as its "ready for commands" signal. */
  | { phase: 'stopped' }
  /** `errorName` is the DOMException name from getUserMedia; main classifies it with the OS status. */
  | { phase: 'error'; source: 'camera' | 'detector'; errorName: string | null };

export interface OverlayPayload {
  text: string;
  /** Auto-hide delay in milliseconds. */
  durationMs: number;
  language: 'de' | 'en';
  /** Id of the chosen built-in overlay template; the renderer looks the colours up in core. */
  templateId: string;
  /** Random shake intensity for this reminder. */
  jiggle: 'none' | 'light' | 'strong';
}

export interface AppInfo {
  /** UI language resolved by main from settings.language and the system locale. */
  language: Language;
  /** True only in the installed app; autostart is not applied in dev runs. */
  launchAtLoginSupported: boolean;
  platform: string;
}

export type UpdateState = 'idle' | 'checking' | 'up-to-date' | 'available' | 'downloaded' | 'error';

/** Update check state. Contains only the mode, a state and the release version/page, never user data. */
export interface UpdateStatus {
  mode: UpdateMode;
  state: UpdateState;
  /** Newer version, set for 'available' and 'downloaded'. */
  version?: string;
  /** Release page of that version, only set in notify mode. */
  url?: string;
}

export type Unsubscribe = () => void;

/** API exposed to renderers as `window.nailcue` (roles limit what main actually accepts). */
export interface NailCueApi {
  settings: {
    get(): Promise<NailCueSettings>;
    set(patch: Partial<NailCueSettings>): Promise<NailCueSettings>;
    onChanged(cb: (settings: NailCueSettings) => void): Unsubscribe;
  };
  monitoring: {
    get(): Promise<MonitoringStatus>;
    command(command: MonitoringCommand): Promise<MonitoringStatus>;
    onStatus(cb: (status: MonitoringStatus) => void): Unsubscribe;
  };
  app: {
    info(): Promise<AppInfo>;
  };
  notifications: {
    /** Whether the OS let the last system notification through. */
    status(): Promise<NotificationStatus>;
    onStatus(cb: (status: NotificationStatus) => void): Unsubscribe;
    openSystemSettings(): Promise<void>;
  };
  update: {
    status(): Promise<UpdateStatus>;
    /** Manual check. Resolves with the status after the check finished. */
    check(): Promise<UpdateStatus>;
    /** Opens the release page main knows about (notify mode). The renderer never passes a URL. */
    openRelease(): Promise<void>;
    onStatus(cb: (status: UpdateStatus) => void): Unsubscribe;
  };
  counter: {
    get(): Promise<ReminderCounter>;
    /** Sets the counter back to zero. Main accepts this from the settings window only. */
    reset(): Promise<ReminderCounter>;
    onChanged(cb: (counter: ReminderCounter) => void): Unsubscribe;
  };
  stats: {
    /** Hourly reminder history (local days, 24 counts each). Read-only. */
    get(): Promise<ReminderHistory>;
  };
  navigation: {
    /** Main asks the settings window to show a page (e.g. from the tray menu). */
    onShow(cb: (page: SettingsPage) => void): Unsubscribe;
  };
  openCameraSettings(): Promise<void>;
  openDebug(): Promise<void>;
  openSettings(): Promise<void>;
  testReminder(): Promise<void>;
  /** Used by engine hosts (detector and debug windows). */
  engine: {
    onCommand(cb: (command: EngineCommand) => void): Unsubscribe;
    sendStatus(status: EngineStatus): void;
    sendReminder(): void;
  };
  overlay: {
    onShow(cb: (payload: OverlayPayload) => void): Unsubscribe;
    /** Tells main the show listener is registered, so a pending reminder can be delivered. */
    ready(): void;
    dismiss(): void;
  };
}

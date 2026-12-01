/** Typed IPC contract shared by main, preload and (via a d.ts) the UI. */

export const IPC = {
  cameraRequestAccess: 'camera:requestAccess',
  cameraOpenSystemSettings: 'camera:openSystemSettings',
  settingsGet: 'settings:get',
  settingsSet: 'settings:set',
} as const;

export type CameraAccess = 'granted' | 'denied' | 'restricted' | 'not-determined';

export interface NailCueSettings {
  /** The user has read and accepted the privacy explanation at least once. */
  consentGiven: boolean;
  /** Near-mouth threshold in eye distances. */
  threshold: number;
}

export const THRESHOLD_MIN = 0.2;
export const THRESHOLD_MAX = 2.0;
export const DEFAULT_SETTINGS: NailCueSettings = { consentGiven: false, threshold: 0.6 };

export interface NailCueApi {
  requestCameraAccess(): Promise<CameraAccess>;
  openCameraSettings(): Promise<void>;
  getSettings(): Promise<NailCueSettings>;
  setSettings(patch: Partial<NailCueSettings>): Promise<NailCueSettings>;
}

import { session, shell, systemPreferences } from 'electron';
import { APP_ORIGIN, originOf } from './protocol';
import type { OsCameraStatus } from '@nailcue/core';

/** Allow only camera/microphone-style `media` requests, and only from the app origin. */
export function installPermissionHandlers(): void {
  const ses = session.defaultSession;
  ses.setPermissionRequestHandler((_wc, permission, callback, details) => {
    const origin = originOf(details.requestingUrl);
    const mediaTypes = (details as { mediaTypes?: string[] }).mediaTypes ?? [];
    const videoOnly = mediaTypes.every((t) => t === 'video');
    callback(permission === 'media' && origin === APP_ORIGIN && videoOnly);
  });
  ses.setPermissionCheckHandler((_wc, permission, requestingOrigin) => {
    return permission === 'media' && originOf(requestingOrigin) === APP_ORIGIN;
  });
}

/** OS-level camera permission. Only macOS and Windows can be queried; elsewhere it is 'unknown'. */
export function getCameraStatus(): OsCameraStatus {
  if (process.platform !== 'darwin' && process.platform !== 'win32') return 'unknown';
  return systemPreferences.getMediaAccessStatus('camera');
}

/** macOS asks the OS for camera access when it is not determined yet; otherwise returns the status. */
export async function requestCameraAccess(): Promise<OsCameraStatus> {
  const status = getCameraStatus();
  if (process.platform === 'darwin' && status === 'not-determined') {
    return (await systemPreferences.askForMediaAccess('camera')) ? 'granted' : 'denied';
  }
  return status;
}

export async function openNotificationSettings(): Promise<void> {
  if (process.platform === 'darwin') {
    await shell.openExternal('x-apple.systempreferences:com.apple.Notifications-Settings.extension');
  } else if (process.platform === 'win32') {
    await shell.openExternal('ms-settings:notifications');
  }
}

export async function openCameraSettings(): Promise<void> {
  if (process.platform === 'darwin') {
    await shell.openExternal('x-apple.systempreferences:com.apple.preference.security?Privacy_Camera');
  } else if (process.platform === 'win32') {
    await shell.openExternal('ms-settings:privacy-webcam');
  }
}

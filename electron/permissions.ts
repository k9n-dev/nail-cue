import { session, shell, systemPreferences } from 'electron';
import { APP_ORIGIN, originOf } from './protocol';
import type { CameraAccess } from './ipc-channels';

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

/** macOS asks the OS for camera access; other platforms are handled by the browser prompt. */
export async function requestCameraAccess(): Promise<CameraAccess> {
  if (process.platform !== 'darwin') return 'granted';
  const status = systemPreferences.getMediaAccessStatus('camera');
  if (status === 'not-determined') {
    const granted = await systemPreferences.askForMediaAccess('camera');
    return granted ? 'granted' : 'denied';
  }
  // 'unknown' is reported for unsupported states; let the browser prompt decide.
  return status === 'unknown' ? 'not-determined' : status;
}

export async function openCameraSettings(): Promise<void> {
  if (process.platform === 'darwin') {
    await shell.openExternal('x-apple.systempreferences:com.apple.preference.security?Privacy_Camera');
  } else if (process.platform === 'win32') {
    await shell.openExternal('ms-settings:privacy-webcam');
  }
}

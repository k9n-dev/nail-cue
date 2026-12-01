export type CameraErrorKind = 'os-blocked' | 'app-blocked' | 'not-found' | 'in-use' | 'other';

/** OS-level camera permission as reported by the main process ('unknown' where not queryable). */
export type OsCameraStatus = 'granted' | 'denied' | 'restricted' | 'not-determined' | 'unknown';

export interface CameraErrorInput {
  osStatus: OsCameraStatus;
  /** DOMException name from getUserMedia, if any. */
  errorName?: string | null;
}

/** Classifies why the camera could not be used. An OS-level block wins over any renderer error. */
export function classifyCameraError({ osStatus, errorName }: CameraErrorInput): CameraErrorKind {
  if (osStatus === 'denied' || osStatus === 'restricted') return 'os-blocked';
  switch (errorName) {
    case 'NotAllowedError':
    case 'SecurityError':
    case 'PermissionDeniedError':
      return 'app-blocked';
    case 'NotFoundError':
    case 'DevicesNotFoundError':
    case 'OverconstrainedError':
      return 'not-found';
    case 'NotReadableError':
    case 'TrackStartError':
    case 'AbortError':
      return 'in-use';
    default:
      return 'other';
  }
}

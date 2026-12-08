/** Pure camera selection logic. No DOM access: callers pass in what `enumerateDevices` returned. */

export interface CameraDeviceRef {
  deviceId: string;
}

/** Which camera should be active: a specific remembered device, or the system default. */
export type CameraTarget = { kind: 'device'; deviceId: string } | { kind: 'default' };

/**
 * Resolves the stored preference against the currently connected cameras. An empty preference or a
 * camera that is not connected means the system default. The stored preference itself is never
 * changed here, so the camera is used again as soon as it returns.
 */
export function resolveCameraTarget(preferredId: string, devices: readonly CameraDeviceRef[]): CameraTarget {
  if (preferredId !== '' && devices.some((d) => d.deviceId === preferredId)) {
    return { kind: 'device', deviceId: preferredId };
  }
  return { kind: 'default' };
}

/** Order-sensitive signature of the connected cameras; a change means hot-plug or a new default. */
export function cameraListSignature(devices: readonly CameraDeviceRef[]): string {
  return devices.map((d) => d.deviceId).join('|');
}

/** Option for the settings select. `available` is false for a remembered but unplugged camera. */
export interface CameraOption {
  deviceId: string;
  label: string;
  available: boolean;
}

/** Builds the select entries (without the "Automatic" entry). Unnamed cameras get `fallbackLabel(n)`. */
export function buildCameraOptions(
  devices: readonly (CameraDeviceRef & { label?: string })[],
  preferredId: string,
  fallbackLabel: (n: number) => string,
  unavailableLabel: string,
): CameraOption[] {
  const options: CameraOption[] = devices.map((d, i) => ({
    deviceId: d.deviceId,
    label: d.label?.trim() ? d.label.trim() : fallbackLabel(i + 1),
    available: true,
  }));
  if (preferredId !== '' && !options.some((o) => o.deviceId === preferredId)) {
    options.push({ deviceId: preferredId, label: unavailableLabel, available: false });
  }
  return options;
}

import { DestroyRef, Injectable, signal } from '@angular/core';

/** Connected cameras for the settings select. Refreshes on hot-plug (devicechange). Only ids and labels. */
@Injectable({ providedIn: 'root' })
export class CameraDevicesService {
  readonly devices = signal<MediaDeviceInfo[]>([]);
  private started = false;

  /** Loads the list once and keeps it current while the calling component lives. */
  watch(destroyRef: DestroyRef): void {
    const mediaDevices = navigator.mediaDevices;
    if (!mediaDevices || this.started) return;
    this.started = true;
    const refresh = (): void => {
      mediaDevices
        .enumerateDevices()
        .then((list) => this.devices.set(list.filter((d) => d.kind === 'videoinput')))
        .catch(() => this.devices.set([]));
    };
    refresh();
    mediaDevices.addEventListener('devicechange', refresh);
    destroyRef.onDestroy(() => {
      mediaDevices.removeEventListener('devicechange', refresh);
      this.started = false;
    });
  }
}

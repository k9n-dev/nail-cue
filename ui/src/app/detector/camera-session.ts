import { resolveCameraTarget } from '@nailcue/core';

export type CameraState = 'off' | 'starting' | 'on' | 'error';

/**
 * Owns the camera stream. Frames are only shown in the <video> element; nothing is copied,
 * recorded or stored. stop() ends every track so the camera indicator light goes off.
 */
export class CameraSession {
  private stream: MediaStream | null = null;
  private _state: CameraState = 'off';
  error: string | null = null;

  constructor(private readonly onState: (state: CameraState) => void = () => undefined) {}

  get state(): CameraState {
    return this._state;
  }

  /** deviceId of the camera that is streaming right now (the real device, also in automatic mode). */
  get activeDeviceId(): string | null {
    return this.stream?.getVideoTracks()[0]?.getSettings().deviceId ?? null;
  }

  /** `deviceId` '' = automatic (system default). A remembered camera that cannot be opened falls back to it. */
  async start(video: HTMLVideoElement, deviceId = ''): Promise<void> {
    if (this._state === 'starting' || this._state === 'on') return;
    this.setState('starting');
    this.error = null;
    try {
      this.stream = await this.openPreferred(deviceId);
      video.srcObject = this.stream;
      await video.play();
      this.setState('on');
    } catch (e) {
      this.stop(video);
      this.error = e instanceof Error ? e.name : 'unknown';
      this.setState('error');
    }
  }

  /**
   * Re-checks which camera should be used (hot-plug, changed system default, changed setting) and
   * switches if needed. The new stream is opened before the old one is closed, so a failed switch
   * keeps the working camera. Returns 'lost' when the active camera is gone and no other opens.
   */
  async reconcile(video: HTMLVideoElement, preferredId: string): Promise<'unchanged' | 'switched' | 'lost'> {
    if (this._state !== 'on') return 'unchanged';
    const devices = await this.listCameras();
    const target = resolveCameraTarget(preferredId, devices);
    const activeId = this.activeDeviceId;
    if (target.kind === 'device' && target.deviceId === activeId) return 'unchanged';
    let next: MediaStream;
    try {
      next = await this.open(target.kind === 'device' ? target.deviceId : null);
    } catch {
      return this.isLive() ? 'unchanged' : 'lost';
    }
    // Automatic mode: opening "no specific device" yields the current system default. Same device = no change.
    if (target.kind === 'default' && next.getVideoTracks()[0]?.getSettings().deviceId === activeId && this.isLive()) {
      next.getTracks().forEach((t) => t.stop());
      return 'unchanged';
    }
    const previous = this.stream;
    this.stream = next;
    video.srcObject = next;
    try {
      await video.play();
    } catch {
      next.getTracks().forEach((t) => t.stop());
      this.stream = previous;
      video.srcObject = previous;
      return this.isLive() ? 'unchanged' : 'lost';
    }
    previous?.getTracks().forEach((t) => t.stop());
    return 'switched';
  }

  /** Connected cameras as the browser reports them; empty when the list cannot be read. */
  async listCameras(): Promise<MediaDeviceInfo[]> {
    try {
      return (await navigator.mediaDevices.enumerateDevices()).filter((d) => d.kind === 'videoinput');
    } catch {
      return [];
    }
  }

  private isLive(): boolean {
    return this.stream?.getVideoTracks().some((t) => t.readyState === 'live') ?? false;
  }

  private async openPreferred(deviceId: string): Promise<MediaStream> {
    if (deviceId === '') return this.open(null);
    try {
      return await this.open(deviceId);
    } catch (e) {
      // Remembered camera is unplugged or its id is stale: use the system default, keep the preference.
      if (e instanceof Error && ['OverconstrainedError', 'NotFoundError'].includes(e.name)) return this.open(null);
      throw e;
    }
  }

  private open(deviceId: string | null): Promise<MediaStream> {
    return navigator.mediaDevices.getUserMedia({
      video: {
        width: { ideal: 320 },
        height: { ideal: 240 },
        frameRate: { ideal: 8, max: 10 },
        ...(deviceId ? { deviceId: { exact: deviceId } } : {}),
      },
      audio: false,
    });
  }

  stop(video?: HTMLVideoElement): void {
    this.stream?.getTracks().forEach((t) => t.stop());
    this.stream = null;
    if (video) {
      video.pause();
      video.srcObject = null;
    }
    if (this._state !== 'error') this.setState('off');
  }

  private setState(state: CameraState): void {
    this._state = state;
    this.onState(state);
  }
}

import { resolveCameraTarget } from '@nailcue/core';

export type CameraState = 'off' | 'starting' | 'on' | 'error';

/** A getUserMedia call that settles later than this is treated as hung (normally ~40 ms to 1 s). */
export const GET_USER_MEDIA_TIMEOUT_MS = 8000;
/** video.play() on a fresh stream that does not settle in this time is treated as hung. */
export const VIDEO_PLAY_TIMEOUT_MS = 5000;

/**
 * Rejects with a `TimeoutError` when `promise` does not settle in `ms`. A value that arrives after
 * the timeout is handed to `onLate` so the caller can release it (e.g. stop a late MediaStream).
 */
export function withTimeout<T>(promise: Promise<T>, ms: number, onLate?: (late: T) => void): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    let timedOut = false;
    const timer = setTimeout(() => {
      timedOut = true;
      reject(Object.assign(new Error(`timed out after ${ms} ms`), { name: 'TimeoutError' }));
    }, ms);
    promise.then(
      (value) => {
        clearTimeout(timer);
        if (timedOut) onLate?.(value);
        else resolve(value);
      },
      (error: unknown) => {
        clearTimeout(timer);
        if (!timedOut) reject(error);
      },
    );
  });
}

const stopStream = (stream: MediaStream): void => stream.getTracks().forEach((t) => t.stop());

/**
 * Owns the camera stream. Frames are only shown in the <video> element; nothing is copied,
 * recorded or stored. stop() ends every track so the camera indicator light goes off.
 */
export class CameraSession {
  private stream: MediaStream | null = null;
  private _state: CameraState = 'off';
  /** Incremented by stop(); an open that finishes after a stop() must close its stream. */
  private generation = 0;
  private unwatch: (() => void) | null = null;
  error: string | null = null;

  /** `onEnded` fires when the active track ended on its own (device gone, system sleep). */
  constructor(
    private readonly onState: (state: CameraState) => void = () => undefined,
    private readonly onEnded: () => void = () => undefined,
  ) {}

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
    const generation = this.generation;
    try {
      const stream = await this.openPreferred(deviceId);
      if (generation !== this.generation) {
        stopStream(stream);
        return;
      }
      this.adopt(stream);
      video.srcObject = stream;
      await withTimeout(video.play(), VIDEO_PLAY_TIMEOUT_MS);
      if (generation !== this.generation) return;
      this.setState('on');
    } catch (e) {
      if (generation !== this.generation) return;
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
    const generation = this.generation;
    const devices = await this.listCameras();
    const target = resolveCameraTarget(preferredId, devices);
    const activeId = this.activeDeviceId;
    // An ended track still reports its deviceId, so "same device" only counts while it is live.
    if (target.kind === 'device' && target.deviceId === activeId && this.isLive()) return 'unchanged';
    if (generation !== this.generation) return 'unchanged';
    let next: MediaStream;
    try {
      next = await this.open(target.kind === 'device' ? target.deviceId : null);
    } catch (e) {
      if (generation !== this.generation) return 'unchanged';
      this.error = e instanceof Error ? e.name : 'unknown';
      return this.isLive() ? 'unchanged' : 'lost';
    }
    if (generation !== this.generation) {
      // stop() ran while the camera was opening: nobody owns this stream anymore.
      stopStream(next);
      return 'unchanged';
    }
    // Automatic mode: opening "no specific device" yields the current system default. Same device = no change.
    if (target.kind === 'default' && next.getVideoTracks()[0]?.getSettings().deviceId === activeId && this.isLive()) {
      stopStream(next);
      return 'unchanged';
    }
    const previous = this.stream;
    this.adopt(next);
    video.srcObject = next;
    try {
      await withTimeout(video.play(), VIDEO_PLAY_TIMEOUT_MS);
    } catch (e) {
      stopStream(next);
      if (generation !== this.generation) return 'unchanged';
      this.error = e instanceof Error ? e.name : 'unknown';
      if (previous) this.adopt(previous);
      video.srcObject = previous;
      return this.isLive() ? 'unchanged' : 'lost';
    }
    if (generation !== this.generation) {
      stopStream(next);
      return 'unchanged';
    }
    if (previous) stopStream(previous);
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
    const request = navigator.mediaDevices.getUserMedia({
      video: {
        width: { ideal: 320 },
        height: { ideal: 240 },
        frameRate: { ideal: 8, max: 10 },
        ...(deviceId ? { deviceId: { exact: deviceId } } : {}),
      },
      audio: false,
    });
    return withTimeout(request, GET_USER_MEDIA_TIMEOUT_MS, stopStream);
  }

  /** Makes `stream` the active one and watches its video track for an unexpected end. */
  private adopt(stream: MediaStream): void {
    this.unwatch?.();
    this.stream = stream;
    const track = stream.getVideoTracks()[0];
    if (!track) return;
    const listener = (): void => {
      if (this.stream === stream) this.onEnded();
    };
    track.addEventListener('ended', listener);
    this.unwatch = () => track.removeEventListener('ended', listener);
  }

  stop(video?: HTMLVideoElement): void {
    this.generation++;
    this.unwatch?.();
    this.unwatch = null;
    if (this.stream) stopStream(this.stream);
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

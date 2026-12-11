import { Injectable, signal } from '@angular/core';
import { cameraListSignature, DEFAULT_SETTINGS, type Trend } from '@nailcue/core';
import { CameraSession, type CameraState } from '../detector/camera-session';
import type { GestureDetector } from '../detector/detector';
import { HeuristicDetector } from '../detector/heuristic-detector';
import { MediapipeLandmarker } from '../detector/mediapipe-landmarker';
import { clearOverlay, drawOverlay } from '../overlay';

/** Analysis runs at most this often (about 8 fps) to keep CPU usage low. */
const MIN_FRAME_INTERVAL_MS = 125;

/** Delay before an ended track triggers a camera re-check, see onCameraEnded. */
export const CAMERA_ENDED_RECHECK_MS = 500;

export type Phase = 'idle' | 'loading' | 'starting' | 'running' | 'error';
export type ErrorKind = 'camera' | 'detector' | null;

export interface Metrics {
  distance: number | null;
  trend: Trend;
  slope: number | null;
  dwellSeconds: number;
  handNearMouth: boolean;
  mouthHeld: boolean;
  confidence: number;
}

/** Per-frame result handed to the reminder pipeline. Numbers only, never image data. */
export interface FrameResult {
  distance: number | null;
  /** Seconds, monotonic (performance.now() / 1000). */
  timestampSeconds: number;
}

const EMPTY: Metrics = {
  distance: null,
  trend: 'unknown',
  slope: null,
  dwellSeconds: 0,
  handNearMouth: false,
  mouthHeld: false,
  confidence: 0,
};

@Injectable({ providedIn: 'root' })
export class DetectionService {
  readonly phase = signal<Phase>('idle');
  readonly errorKind = signal<ErrorKind>(null);
  readonly metrics = signal<Metrics>(EMPTY);
  readonly fps = signal(0);
  readonly delegate = signal<string | null>(null);
  readonly cameraState = signal<CameraState>('off');
  /** DOMException name of the last camera failure (e.g. NotAllowedError), if any. */
  readonly cameraErrorName = signal<string | null>(null);

  private readonly camera = new CameraSession(
    (s) => this.cameraState.set(s),
    () => this.onCameraEnded(),
  );
  private landmarker: MediapipeLandmarker | null = null;
  private detector: GestureDetector | null = null;
  private video: HTMLVideoElement | null = null;
  private ctx: CanvasRenderingContext2D | null = null;
  private threshold: number = DEFAULT_SETTINGS.threshold;
  private running = false;
  private lastVideoTime = -1;
  private timer: ReturnType<typeof setTimeout> | null = null;
  private frameCallback: ((frame: FrameResult) => void) | null = null;
  private frameTimes: number[] = [];
  private cameraDeviceId = '';
  private cameraSignature = '';
  private cameraLostCallback: (() => void) | null = null;
  private reconciling = false;
  private reconcileAgain = false;
  private endedTimer: ReturnType<typeof setTimeout> | null = null;
  private readonly onDeviceChange = (): void => void this.onDevicesChanged();
  /** Incremented by stop() so an in-flight start() can notice it was cancelled. */
  private session = 0;

  setThreshold(value: number): void {
    this.threshold = value;
    this.detector?.setThreshold(value);
  }

  /** Preferred camera ('' = automatic). Switches the running camera right away if it changed. */
  setCameraDeviceId(deviceId: string): void {
    if (deviceId === this.cameraDeviceId) return;
    this.cameraDeviceId = deviceId;
    if (this.running) void this.reconcileCamera();
  }

  /** Called when the active camera disappeared and no other camera could be opened. */
  setCameraLostCallback(cb: (() => void) | null): void {
    this.cameraLostCallback = cb;
  }

  /** Registers the per-frame callback used by the reminder pipeline (engine host only). */
  setFrameCallback(cb: ((frame: FrameResult) => void) | null): void {
    this.frameCallback = cb;
  }

  /**
   * Starts camera and analysis. The OS permission pre-check is done by the main process before
   * a host is asked to start. `canvas` is optional (the hidden host draws nothing).
   */
  async start(video: HTMLVideoElement, canvas?: HTMLCanvasElement | null): Promise<void> {
    if (this.running || ['loading', 'starting'].includes(this.phase())) return;
    const session = ++this.session;
    this.errorKind.set(null);
    this.cameraErrorName.set(null);
    this.video = video;
    this.ctx = canvas?.getContext('2d') ?? null;

    this.phase.set('loading');
    try {
      if (!this.detector) {
        this.landmarker = new MediapipeLandmarker();
        const detector = new HeuristicDetector(this.landmarker, this.threshold);
        await detector.init();
        this.detector = detector;
        this.delegate.set(this.landmarker.delegate);
      }
    } catch (e) {
      console.error('Detector init failed', e);
      this.errorKind.set('detector');
      this.phase.set('error');
      return;
    }
    if (session !== this.session) return;
    this.detector.setThreshold(this.threshold);

    this.phase.set('starting');
    await this.camera.start(video, this.cameraDeviceId);
    if (session !== this.session) {
      this.camera.stop(video);
      return;
    }
    if (this.camera.state !== 'on') {
      this.errorKind.set('camera');
      this.cameraErrorName.set(this.camera.error);
      this.phase.set('error');
      return;
    }

    this.running = true;
    this.cameraSignature = cameraListSignature(await this.camera.listCameras());
    if (session !== this.session) return;
    navigator.mediaDevices?.addEventListener('devicechange', this.onDeviceChange);
    this.phase.set('running');
    this.scheduleNext();
  }

  /** Stops the camera tracks and the analysis loop. Safe to call at any time. */
  stop(): void {
    this.session++;
    this.running = false;
    // An in-flight reconcile belongs to the old session; it must not block the next one.
    this.reconciling = false;
    this.reconcileAgain = false;
    if (this.endedTimer) clearTimeout(this.endedTimer);
    this.endedTimer = null;
    navigator.mediaDevices?.removeEventListener('devicechange', this.onDeviceChange);
    if (this.timer) clearTimeout(this.timer);
    this.timer = null;
    this.lastVideoTime = -1;
    this.camera.stop(this.video ?? undefined);
    this.detector?.reset();
    if (this.ctx) clearOverlay(this.ctx);
    this.metrics.set(EMPTY);
    this.fps.set(0);
    this.frameTimes = [];
    if (this.phase() !== 'error') this.phase.set('idle');
  }

  /** Hot-plug or a new system default: re-check the camera, but only when the camera list changed. */
  private async onDevicesChanged(): Promise<void> {
    if (!this.running) return;
    const signature = cameraListSignature(await this.camera.listCameras());
    if (signature === this.cameraSignature) return;
    this.cameraSignature = signature;
    await this.reconcileCamera();
  }

  /**
   * The active track ended by itself (system sleep, device removed). Checked after a short delay so
   * a stop() that is already on its way (suspend/lock from main) wins over a new getUserMedia.
   */
  private onCameraEnded(): void {
    if (!this.running || this.endedTimer) return;
    this.endedTimer = setTimeout(() => {
      this.endedTimer = null;
      if (this.running) void this.reconcileCamera();
    }, CAMERA_ENDED_RECHECK_MS);
  }

  private async reconcileCamera(): Promise<void> {
    const video = this.video;
    if (!video) return;
    if (this.reconciling) {
      this.reconcileAgain = true;
      return;
    }
    this.reconciling = true;
    const owner = this.session;
    try {
      do {
        this.reconcileAgain = false;
        const session = this.session;
        const result = await this.camera.reconcile(video, this.cameraDeviceId);
        if (session !== this.session) return;
        if (result === 'switched') this.detector?.reset();
        if (result === 'lost') {
          const errorName = this.camera.error ?? 'NotFoundError';
          this.stop();
          this.errorKind.set('camera');
          this.cameraErrorName.set(errorName);
          this.phase.set('error');
          this.cameraLostCallback?.();
          return;
        }
      } while (this.reconcileAgain);
    } finally {
      // stop() already reset the flag; a newer session may own it by now.
      if (owner === this.session) this.reconciling = false;
    }
  }

  /**
   * Polls at the analysis rate with a timer instead of requestVideoFrameCallback: the hidden
   * host window is never visible, where frame callbacks may not be delivered.
   */
  private scheduleNext(): void {
    if (!this.running) return;
    this.timer = setTimeout(() => this.onFrame(), MIN_FRAME_INTERVAL_MS);
  }

  private onFrame(): void {
    const video = this.video;
    if (!this.running || !video || !this.detector) return;
    if (video.readyState >= 2 && video.videoWidth > 0 && video.currentTime !== this.lastVideoTime) {
      this.lastVideoTime = video.currentTime;
      try {
        this.process(performance.now());
      } catch (e) {
        console.error('Frame processing failed', e);
      }
    }
    this.scheduleNext();
  }

  private process(now: number): void {
    const video = this.video;
    const detector = this.detector;
    if (!video || !detector) return;
    const result = detector.detect(video, now);

    if (this.ctx) {
      const canvas = this.ctx.canvas;
      if (canvas.width !== video.videoWidth || canvas.height !== video.videoHeight) {
        canvas.width = video.videoWidth;
        canvas.height = video.videoHeight;
      }
      drawOverlay(this.ctx, result.hands, result.face);
    }

    const f = result.features;
    this.metrics.set({
      distance: f.distance,
      trend: f.trend,
      slope: f.slope,
      dwellSeconds: f.dwellSeconds,
      handNearMouth: f.handNearMouth,
      mouthHeld: f.mouthHeld,
      confidence: f.confidence,
    });

    this.frameCallback?.({ distance: f.distance, timestampSeconds: now / 1000 });

    this.frameTimes.push(now);
    this.frameTimes = this.frameTimes.filter((t) => now - t <= 2000);
    if (this.frameTimes.length > 1) {
      const first = this.frameTimes[0] ?? now;
      this.fps.set(((this.frameTimes.length - 1) * 1000) / Math.max(1, now - first));
    }
  }
}

import { Injectable, signal } from '@angular/core';
import type { Trend } from '@nailcue/core';
import { CameraSession, type CameraState } from '../detector/camera-session';
import type { GestureDetector } from '../detector/detector';
import { HeuristicDetector } from '../detector/heuristic-detector';
import { MediapipeLandmarker } from '../detector/mediapipe-landmarker';
import { clearOverlay, drawOverlay } from '../overlay';

/** Analysis runs at most this often (about 8 fps) to keep CPU usage low. */
const MIN_FRAME_INTERVAL_MS = 125;

export type Phase = 'idle' | 'requesting' | 'loading' | 'starting' | 'running' | 'denied' | 'error';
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

  private readonly camera = new CameraSession((s) => this.cameraState.set(s));
  private landmarker: MediapipeLandmarker | null = null;
  private detector: GestureDetector | null = null;
  private video: HTMLVideoElement | null = null;
  private ctx: CanvasRenderingContext2D | null = null;
  private threshold = 0.6;
  private running = false;
  private lastFrameMs = 0;
  private frameTimes: number[] = [];
  /** Incremented by stop() so an in-flight start() can notice it was cancelled. */
  private session = 0;

  setThreshold(value: number): void {
    this.threshold = value;
    this.detector?.setThreshold(value);
  }

  async start(video: HTMLVideoElement, canvas: HTMLCanvasElement): Promise<void> {
    if (this.running || ['requesting', 'loading', 'starting'].includes(this.phase())) return;
    const session = ++this.session;
    this.errorKind.set(null);
    this.video = video;
    this.ctx = canvas.getContext('2d');

    this.phase.set('requesting');
    const access = (await window.nailcue?.requestCameraAccess()) ?? 'granted';
    if (session !== this.session) return;
    if (access === 'denied' || access === 'restricted') {
      this.phase.set('denied');
      return;
    }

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
    await this.camera.start(video);
    if (session !== this.session) {
      this.camera.stop(video);
      return;
    }
    if (this.camera.state !== 'on') {
      this.errorKind.set('camera');
      this.phase.set(this.camera.error === 'NotAllowedError' ? 'denied' : 'error');
      return;
    }

    this.running = true;
    this.phase.set('running');
    this.scheduleNext();
  }

  /** Stops the camera tracks and the analysis loop. Safe to call at any time. */
  stop(): void {
    this.session++;
    this.running = false;
    this.camera.stop(this.video ?? undefined);
    this.detector?.reset();
    if (this.ctx) clearOverlay(this.ctx);
    this.metrics.set(EMPTY);
    this.fps.set(0);
    this.frameTimes = [];
    if (this.phase() !== 'denied' && this.phase() !== 'error') this.phase.set('idle');
  }

  private scheduleNext(): void {
    const video = this.video;
    if (!this.running || !video) return;
    video.requestVideoFrameCallback(() => this.onFrame());
  }

  private onFrame(): void {
    if (!this.running || !this.video || !this.detector) return;
    const now = performance.now();
    if (now - this.lastFrameMs >= MIN_FRAME_INTERVAL_MS && this.video.videoWidth > 0) {
      this.lastFrameMs = now;
      try {
        this.process(now);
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

    this.frameTimes.push(now);
    this.frameTimes = this.frameTimes.filter((t) => now - t <= 2000);
    if (this.frameTimes.length > 1) {
      const first = this.frameTimes[0] ?? now;
      this.fps.set(((this.frameTimes.length - 1) * 1000) / Math.max(1, now - first));
    }
  }
}

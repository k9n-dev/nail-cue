import { inject, Injectable } from '@angular/core';
import { DEFAULT_SETTINGS, ReminderPipeline, type NailCueSettings } from '@nailcue/core';
import type { EngineCommand } from '../../../../electron/ipc-channels';
import { DetectionService } from './detection.service';

/**
 * Runs the detection engine inside a window that main picked as the camera host (the hidden
 * detector window or the debug window). Main sends commands; this service reports status and
 * "reminder due" back. Only numbers, status values and events cross IPC, never frames.
 */
@Injectable({ providedIn: 'root' })
export class EngineHostService {
  private readonly detection = inject(DetectionService);

  private pipeline = new ReminderPipeline(DEFAULT_SETTINGS);
  private video: HTMLVideoElement | null = null;
  private canvas: HTMLCanvasElement | null = null;
  private ownsVideo = false;
  /**
   * Session-only camera choice (debug window). Wins over the saved setting until detach, is never
   * written to settings. null = follow the setting.
   */
  private cameraOverride: string | null = null;
  private unsubscribe: (() => void) | null = null;
  private readonly onBeforeUnload = (): void => this.stop();

  /**
   * Starts listening for engine commands. Without a `video` the host creates an off-screen
   * element (headless detector window). Reports 'stopped' once, which main treats as "ready".
   */
  attach(video?: HTMLVideoElement, canvas?: HTMLCanvasElement | null): void {
    if (this.unsubscribe) return;
    if (video) {
      this.video = video;
    } else {
      this.video = this.createHiddenVideo();
      this.ownsVideo = true;
    }
    this.canvas = canvas ?? null;
    this.detection.setFrameCallback((frame) => {
      if (this.pipeline.process(frame) === 'reminderDue') window.nailcue?.engine.sendReminder();
    });
    this.detection.setCameraLostCallback(() =>
      window.nailcue?.engine.sendStatus({ phase: 'error', source: 'camera', errorName: this.detection.cameraErrorName() }),
    );
    window.addEventListener('beforeunload', this.onBeforeUnload);
    this.unsubscribe = window.nailcue?.engine.onCommand((c) => void this.onCommand(c)) ?? (() => undefined);
    window.nailcue?.engine.sendStatus({ phase: 'stopped' });
  }

  /** Stops the camera and stops listening. Safe to call repeatedly. */
  detach(): void {
    this.stop();
    this.unsubscribe?.();
    this.unsubscribe = null;
    window.removeEventListener('beforeunload', this.onBeforeUnload);
    this.detection.setFrameCallback(null);
    this.detection.setCameraLostCallback(null);
    if (this.ownsVideo) this.video?.remove();
    this.video = null;
    this.canvas = null;
    this.ownsVideo = false;
    this.cameraOverride = null;
  }

  /** Ends every camera track via DetectionService.stop -> CameraSession.stop and resets the pipeline. */
  private stop(): void {
    this.detection.stop();
    this.pipeline.reset();
  }

  private async onCommand(command: EngineCommand): Promise<void> {
    switch (command.type) {
      case 'start':
        await this.startEngine(command.settings);
        break;
      case 'stop':
        this.stop();
        window.nailcue?.engine.sendStatus({ phase: 'stopped' });
        break;
      case 'settings':
        this.applySettings(command.settings);
        break;
    }
  }

  private applySettings(settings: NailCueSettings): void {
    this.pipeline.updateSettings(settings);
    this.detection.setThreshold(settings.threshold);
    this.detection.setCameraDeviceId(this.cameraOverride ?? settings.cameraDeviceId);
  }

  /** Switches the camera of this host only ('' = automatic). Not saved; cleared on detach. */
  setCameraOverride(deviceId: string): void {
    this.cameraOverride = deviceId;
    this.detection.setCameraDeviceId(deviceId);
  }

  private async startEngine(settings: NailCueSettings): Promise<void> {
    const video = this.video;
    if (!video || ['loading', 'starting', 'running'].includes(this.detection.phase())) return;
    this.pipeline = new ReminderPipeline(settings);
    this.detection.setThreshold(settings.threshold);
    this.detection.setCameraDeviceId(this.cameraOverride ?? settings.cameraDeviceId);
    window.nailcue?.engine.sendStatus({ phase: 'loading' });
    await this.detection.start(video, this.canvas);
    const phase = this.detection.phase();
    if (phase === 'running') {
      window.nailcue?.engine.sendStatus({ phase: 'running' });
    } else if (phase === 'error') {
      window.nailcue?.engine.sendStatus({
        phase: 'error',
        source: this.detection.errorKind() === 'detector' ? 'detector' : 'camera',
        errorName: this.detection.cameraErrorName(),
      });
    }
    // Any other phase means stop() cancelled this start; main already knows.
  }

  private createHiddenVideo(): HTMLVideoElement {
    const video = document.createElement('video');
    video.muted = true;
    video.playsInline = true;
    video.setAttribute('aria-hidden', 'true');
    video.style.cssText = 'position:fixed;left:-9999px;top:0;width:320px;height:240px;';
    document.body.appendChild(video);
    return video;
  }
}

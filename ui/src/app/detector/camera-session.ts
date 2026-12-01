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

  async start(video: HTMLVideoElement): Promise<void> {
    if (this._state === 'starting' || this._state === 'on') return;
    this.setState('starting');
    this.error = null;
    try {
      this.stream = await navigator.mediaDevices.getUserMedia({
        video: { width: { ideal: 640 }, height: { ideal: 480 }, frameRate: { ideal: 10, max: 10 } },
        audio: false,
      });
      video.srcObject = this.stream;
      await video.play();
      this.setState('on');
    } catch (e) {
      this.stop(video);
      this.error = e instanceof Error ? e.name : 'unknown';
      this.setState('error');
    }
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

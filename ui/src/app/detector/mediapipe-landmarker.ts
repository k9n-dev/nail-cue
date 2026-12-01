import { FaceLandmarker, FilesetResolver, HandLandmarker } from '@mediapipe/tasks-vision';
import type { Landmark } from '@nailcue/core';
import type { LandmarkFrame, LandmarkSource, VideoFrameSource } from './detector';

type Delegate = 'GPU' | 'CPU';

/**
 * MediaPipe HandLandmarker + FaceLandmarker in VIDEO mode.
 * WASM runtime and models are bundled with the app (served from the same origin).
 * There is no CDN access and no runtime download.
 */
export class MediapipeLandmarker implements LandmarkSource {
  private hand: HandLandmarker | null = null;
  private face: FaceLandmarker | null = null;
  /** Which delegate ended up in use, for the debug view. */
  delegate: Delegate | null = null;

  async init(): Promise<void> {
    const base = new URL('./mediapipe/', document.baseURI).href;
    const fileset = await FilesetResolver.forVisionTasks(`${base}wasm`);
    try {
      await this.create(fileset, base, 'GPU');
    } catch {
      this.dispose();
      await this.create(fileset, base, 'CPU');
    }
  }

  private async create(
    fileset: Awaited<ReturnType<typeof FilesetResolver.forVisionTasks>>,
    base: string,
    delegate: Delegate,
  ): Promise<void> {
    this.hand = await HandLandmarker.createFromOptions(fileset, {
      baseOptions: { modelAssetPath: `${base}models/hand_landmarker.task`, delegate },
      runningMode: 'VIDEO',
      numHands: 2,
    });
    this.face = await FaceLandmarker.createFromOptions(fileset, {
      baseOptions: { modelAssetPath: `${base}models/face_landmarker.task`, delegate },
      runningMode: 'VIDEO',
      numFaces: 1,
    });
    this.delegate = delegate;
  }

  detect(frame: VideoFrameSource, timestampMs: number): LandmarkFrame {
    if (!this.hand || !this.face) throw new Error('Landmarker not initialised');
    const hands = this.hand.detectForVideo(frame, timestampMs).landmarks;
    const faces = this.face.detectForVideo(frame, timestampMs).faceLandmarks;
    const firstFace = faces[0];
    return {
      hands: hands.map((h) => h.map(toLandmark)),
      face: firstFace ? firstFace.map(toLandmark) : null,
    };
  }

  dispose(): void {
    this.hand?.close();
    this.face?.close();
    this.hand = null;
    this.face = null;
  }
}

function toLandmark(l: { x: number; y: number; z: number }): Landmark {
  return { x: l.x, y: l.y, z: l.z };
}

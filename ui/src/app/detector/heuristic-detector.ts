import { DEFAULT_SETTINGS, FeatureTracker, heuristicConfidence } from '@nailcue/core';
import type {
  DetectorResult,
  GestureDetector,
  LandmarkSource,
  VideoFrameSource,
} from './detector';

/**
 * Stage 1 detector: landmarks -> normalised fingertip-to-mouth distance, trend and dwell.
 * Uncalibrated heuristic. It cannot tell biting from chin-resting, drinking or eating.
 */
export class HeuristicDetector implements GestureDetector {
  private readonly tracker: FeatureTracker;
  private threshold: number;

  constructor(
    private readonly landmarks: LandmarkSource,
    threshold: number = DEFAULT_SETTINGS.threshold,
  ) {
    this.threshold = threshold;
    this.tracker = new FeatureTracker({ threshold });
  }

  init(): Promise<void> {
    return this.landmarks.init();
  }

  detect(frame: VideoFrameSource, timestampMs: number): DetectorResult {
    const { hands, face } = this.landmarks.detect(frame, timestampMs);
    const aspect = frame.videoHeight > 0 ? frame.videoWidth / frame.videoHeight : 4 / 3;
    const snapshot = this.tracker.update({ t: timestampMs / 1000, face, hands, aspect });
    const confidence = heuristicConfidence(snapshot.distance, snapshot.dwellSeconds, this.threshold);
    return { hands, face, features: { ...snapshot, confidence } };
  }

  setThreshold(threshold: number): void {
    this.threshold = threshold;
    this.tracker.threshold = threshold;
  }

  reset(): void {
    this.tracker.reset();
  }

  dispose(): void {
    this.landmarks.dispose();
  }
}

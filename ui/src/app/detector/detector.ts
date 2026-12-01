import type { FeatureSnapshot, Landmark } from '@nailcue/core';

/** Anything a landmarker can read a frame from. Frames are never copied or stored. */
export type VideoFrameSource = HTMLVideoElement;

export interface DetectorFeatures extends FeatureSnapshot {
  /** 0..1 heuristic score. Uncalibrated, not a probability and not a reliability claim. */
  confidence: number;
}

export interface DetectorResult {
  hands: Landmark[][];
  face: Landmark[] | null;
  features: DetectorFeatures;
}

/**
 * Replaceable gesture detector.
 *
 * Stage 1 is a landmark heuristic (HeuristicDetector). Stage 2 can implement this same
 * interface with a learned sequence model (e.g. GRU/1D-CNN over landmark sequences) without
 * changing the UI or core/.
 */
export interface GestureDetector {
  init(): Promise<void>;
  /** Processes one frame. `timestampMs` must be monotonic. */
  detect(frame: VideoFrameSource, timestampMs: number): DetectorResult;
  /** Near-mouth threshold in eye distances. */
  setThreshold(threshold: number): void;
  /** Forget temporal state, e.g. after the camera was stopped. */
  reset(): void;
  dispose(): void;
}

/** Raw landmark output, independent of MediaPipe. */
export interface LandmarkFrame {
  hands: Landmark[][];
  face: Landmark[] | null;
}

export interface LandmarkSource {
  init(): Promise<void>;
  detect(frame: VideoFrameSource, timestampMs: number): LandmarkFrame;
  dispose(): void;
}

import { midpoint, pixelDistance, type Landmark, type Point } from './geometry';

/**
 * Heuristic feature computation (stage 1). Pure and time-injected: no DOM, no clocks.
 *
 * Everything here is an UNCALIBRATED heuristic. It has not been evaluated against labelled
 * data and must not be presented as reliable nail-biting recognition.
 */

/** FaceLandmarker indices. 13/14 are the inner upper/lower lip centres. */
export const MOUTH_UPPER_INNER = 13;
export const MOUTH_LOWER_INNER = 14;
/** Outer eye corners, used as a face size reference (eye distance). */
export const EYE_OUTER_RIGHT = 33;
export const EYE_OUTER_LEFT = 263;
/** HandLandmarker fingertip indices: thumb, index, middle, ring, pinky. */
export const FINGERTIPS: readonly number[] = [4, 8, 12, 16, 20];

/** Default distance (in eye distances) under which a hand counts as "near the mouth". */
export const DEFAULT_NEAR_THRESHOLD = 0.25;
/** Dwell resets only when the distance rises above threshold * this factor. */
export const DWELL_RESET_FACTOR = 1.15;
/** Slope (eye distances per second) beyond which the trend counts as approaching/receding. */
export const TREND_SLOPE_THRESHOLD = 0.15;
export const TREND_WINDOW_SECONDS = 0.8;
export const MOUTH_HOLD_SECONDS = 0.7;
export const DWELL_TARGET_SECONDS = 1.5;

export interface FaceMetrics {
  mouth: Point;
  /** Eye distance in pixel units (height-normalised), the unit for all distances. */
  faceSize: number;
}

/** Mouth centre and face size from FaceLandmarker landmarks, or null if unusable. */
export function computeFaceMetrics(face: readonly Landmark[], aspect: number): FaceMetrics | null {
  const upper = face[MOUTH_UPPER_INNER];
  const lower = face[MOUTH_LOWER_INNER];
  const eyeR = face[EYE_OUTER_RIGHT];
  const eyeL = face[EYE_OUTER_LEFT];
  if (!upper || !lower || !eyeR || !eyeL) return null;
  const faceSize = pixelDistance(eyeR, eyeL, aspect);
  if (!(faceSize > 1e-6)) return null;
  return { mouth: midpoint(upper, lower), faceSize };
}

/**
 * Smallest fingertip-to-mouth distance over all hands and fingertips, divided by face size.
 * Returns null when no fingertip is available.
 */
export function minFingertipDistance(
  hands: readonly (readonly Landmark[])[],
  metrics: FaceMetrics,
  aspect: number,
): number | null {
  let best: number | null = null;
  for (const hand of hands) {
    for (const idx of FINGERTIPS) {
      const tip = hand[idx];
      if (!tip) continue;
      const d = pixelDistance(tip, metrics.mouth, aspect) / metrics.faceSize;
      if (best === null || d < best) best = d;
    }
  }
  return best;
}

export type Trend = 'approaching' | 'steady' | 'receding' | 'unknown';

export interface FeatureSample {
  /** Seconds, monotonic. */
  t: number;
  /** FaceLandmarker landmarks of the first face, or null when no face was found. */
  face: readonly Landmark[] | null;
  hands: readonly (readonly Landmark[])[];
  /** width / height of the frame. */
  aspect: number;
}

export interface FeatureSnapshot {
  /** Normalised min fingertip distance (in eye distances), null if unknown. */
  distance: number | null;
  trend: Trend;
  /** Slope of the distance in eye distances per second, null if unknown. */
  slope: number | null;
  /** Continuous seconds below the near threshold. */
  dwellSeconds: number;
  handNearMouth: boolean;
  /** True while the mouth position is taken from an earlier frame (face occluded). */
  mouthHeld: boolean;
}

export interface FeatureTrackerOptions {
  threshold?: number;
  mouthHoldSeconds?: number;
  trendWindowSeconds?: number;
}

export class FeatureTracker {
  threshold: number;
  private readonly mouthHoldSeconds: number;
  private readonly trendWindowSeconds: number;
  private lastMetrics: FaceMetrics | null = null;
  private lastMetricsT = 0;
  private window: { t: number; d: number }[] = [];
  private dwellStart: number | null = null;

  constructor(options: FeatureTrackerOptions = {}) {
    this.threshold = options.threshold ?? DEFAULT_NEAR_THRESHOLD;
    this.mouthHoldSeconds = options.mouthHoldSeconds ?? MOUTH_HOLD_SECONDS;
    this.trendWindowSeconds = options.trendWindowSeconds ?? TREND_WINDOW_SECONDS;
  }

  reset(): void {
    this.lastMetrics = null;
    this.window = [];
    this.dwellStart = null;
  }

  update(sample: FeatureSample): FeatureSnapshot {
    const fresh = sample.face ? computeFaceMetrics(sample.face, sample.aspect) : null;
    let metrics = fresh;
    let mouthHeld = false;
    if (fresh) {
      this.lastMetrics = fresh;
      this.lastMetricsT = sample.t;
    } else if (this.lastMetrics && sample.t - this.lastMetricsT <= this.mouthHoldSeconds) {
      metrics = this.lastMetrics;
      mouthHeld = true;
    } else {
      this.lastMetrics = null;
    }

    const distance = metrics ? minFingertipDistance(sample.hands, metrics, sample.aspect) : null;
    const { trend, slope } = this.updateTrend(sample.t, distance);
    const dwellSeconds = this.updateDwell(sample.t, distance);
    return {
      distance,
      trend,
      slope,
      dwellSeconds,
      handNearMouth: distance !== null && distance < this.threshold,
      mouthHeld,
    };
  }

  private updateTrend(t: number, distance: number | null): { trend: Trend; slope: number | null } {
    if (distance === null) {
      this.window = [];
      return { trend: 'unknown', slope: null };
    }
    this.window.push({ t, d: distance });
    const cutoff = t - this.trendWindowSeconds;
    this.window = this.window.filter((p) => p.t >= cutoff);
    if (this.window.length < 3) return { trend: 'unknown', slope: null };

    // Least-squares slope of distance over time.
    const n = this.window.length;
    const meanT = this.window.reduce((s, p) => s + p.t, 0) / n;
    const meanD = this.window.reduce((s, p) => s + p.d, 0) / n;
    let num = 0;
    let den = 0;
    for (const p of this.window) {
      num += (p.t - meanT) * (p.d - meanD);
      den += (p.t - meanT) ** 2;
    }
    if (den === 0) return { trend: 'unknown', slope: null };
    const slope = num / den;
    const trend: Trend =
      slope <= -TREND_SLOPE_THRESHOLD ? 'approaching' : slope >= TREND_SLOPE_THRESHOLD ? 'receding' : 'steady';
    return { trend, slope };
  }

  private updateDwell(t: number, distance: number | null): number {
    if (distance === null) {
      this.dwellStart = null;
      return 0;
    }
    if (distance < this.threshold) {
      this.dwellStart ??= t;
    } else if (distance > this.threshold * DWELL_RESET_FACTOR) {
      this.dwellStart = null;
    }
    return this.dwellStart === null ? 0 : t - this.dwellStart;
  }
}

/**
 * Maps features to a 0..1 score for the state machine.
 * closeness: 1 at distance 0, falling linearly to 0 at 2 * threshold.
 * dwell progress: dwell / DWELL_TARGET_SECONDS, capped at 1.
 * score = 0.6 * closeness + 0.4 * dwell progress. Weights are guesses, not calibrated.
 */
export function heuristicConfidence(distance: number | null, dwellSeconds: number, threshold: number): number {
  if (distance === null) return 0;
  const closeness = Math.min(1, Math.max(0, 1 - distance / (2 * threshold)));
  const dwell = Math.min(1, Math.max(0, dwellSeconds / DWELL_TARGET_SECONDS));
  return 0.6 * closeness + 0.4 * dwell;
}

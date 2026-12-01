import { describe, expect, it } from 'vitest';
import {
  computeFaceMetrics,
  EYE_OUTER_LEFT,
  EYE_OUTER_RIGHT,
  FeatureTracker,
  FINGERTIPS,
  heuristicConfidence,
  minFingertipDistance,
  MOUTH_LOWER_INNER,
  MOUTH_UPPER_INNER,
  type Landmark,
} from '../src/index';

/** Builds a face where eye distance (in pixel units, aspect 1) is `eye` and the mouth sits at (mx, my). */
function face(mx = 0.5, my = 0.6, eye = 0.2): Landmark[] {
  const f: Landmark[] = Array.from({ length: 478 }, () => ({ x: 0, y: 0 }));
  f[EYE_OUTER_RIGHT] = { x: mx - eye / 2, y: 0.4 };
  f[EYE_OUTER_LEFT] = { x: mx + eye / 2, y: 0.4 };
  f[MOUTH_UPPER_INNER] = { x: mx, y: my - 0.005 };
  f[MOUTH_LOWER_INNER] = { x: mx, y: my + 0.005 };
  return f;
}

/** A hand whose fingertips are all at the given point except the ones overridden. */
function hand(p: { x: number; y: number }, overrides: Record<number, { x: number; y: number }> = {}): Landmark[] {
  const h: Landmark[] = Array.from({ length: 21 }, () => ({ x: 5, y: 5 }));
  for (const i of FINGERTIPS) h[i] = overrides[i] ?? p;
  return h;
}

describe('face metrics and distance', () => {
  it('computes mouth centre and eye distance', () => {
    const m = computeFaceMetrics(face(0.5, 0.6, 0.2), 1)!;
    expect(m.mouth.x).toBeCloseTo(0.5);
    expect(m.mouth.y).toBeCloseTo(0.6);
    expect(m.faceSize).toBeCloseTo(0.2);
  });

  it('returns null for an incomplete face', () => {
    expect(computeFaceMetrics([], 1)).toBeNull();
  });

  it('normalises by face size (scale invariance)', () => {
    const small = computeFaceMetrics(face(0.5, 0.6, 0.1), 1)!;
    const big = computeFaceMetrics(face(0.5, 0.6, 0.2), 1)!;
    const dSmall = minFingertipDistance([hand({ x: 0.5, y: 0.65 })], small, 1)!;
    const dBig = minFingertipDistance([hand({ x: 0.5, y: 0.7 })], big, 1)!;
    expect(dSmall).toBeCloseTo(0.5, 5);
    expect(dBig).toBeCloseTo(0.5, 5);
  });

  it('takes the minimum over fingers and hands', () => {
    const m = computeFaceMetrics(face(0.5, 0.6, 0.2), 1)!;
    const far = hand({ x: 0.9, y: 0.9 });
    const near = hand({ x: 0.9, y: 0.9 }, { 12: { x: 0.5, y: 0.7 } });
    expect(minFingertipDistance([far, near], m, 1)).toBeCloseTo(0.5, 5);
  });

  it('returns null without hands', () => {
    const m = computeFaceMetrics(face(), 1)!;
    expect(minFingertipDistance([], m, 1)).toBeNull();
  });

  it('accounts for the aspect ratio', () => {
    // Two points differing only in x: pixel distance scales with aspect.
    const f = face(0.5, 0.6, 0.2);
    const m1 = computeFaceMetrics(f, 1)!;
    const m2 = computeFaceMetrics(f, 2)!;
    expect(m2.faceSize).toBeCloseTo(m1.faceSize * 2);
    const h = [hand({ x: 0.6, y: 0.6 })];
    // dx = 0.1 -> 0.1/0.2 = 0.5 at aspect 1; at aspect 2 both numerator and size double, same ratio.
    expect(minFingertipDistance(h, m1, 1)).toBeCloseTo(0.5, 5);
    expect(minFingertipDistance(h, m2, 2)).toBeCloseTo(0.5, 5);
    // A purely vertical offset is not scaled by aspect, so the ratio halves.
    const v = [hand({ x: 0.5, y: 0.7 })];
    expect(minFingertipDistance(v, m2, 2)).toBeCloseTo(0.25, 5);
  });
});

describe('FeatureTracker', () => {
  const f = face(0.5, 0.6, 0.2);
  // distance d (in eye distances) straight below the mouth
  const at = (t: number, d: number | null) => ({
    t,
    face: f,
    hands: d === null ? [] : [hand({ x: 0.5, y: 0.6 + d * 0.2 })],
    aspect: 1,
  });

  it('reports unknown without a hand', () => {
    const tr = new FeatureTracker();
    const s = tr.update(at(0, null));
    expect(s.distance).toBeNull();
    expect(s.trend).toBe('unknown');
    expect(s.handNearMouth).toBe(false);
  });

  it('detects approaching, steady and receding', () => {
    const approach = new FeatureTracker();
    let s = approach.update(at(0, 2));
    for (let i = 1; i <= 6; i++) s = approach.update(at(i * 0.1, 2 - i * 0.2));
    expect(s.trend).toBe('approaching');
    expect(s.slope!).toBeLessThan(0);

    const steady = new FeatureTracker();
    let s2 = steady.update(at(0, 1.0));
    for (let i = 1; i <= 6; i++) s2 = steady.update(at(i * 0.1, 1.0));
    expect(s2.trend).toBe('steady');

    const recede = new FeatureTracker();
    let s3 = recede.update(at(0, 0.3));
    for (let i = 1; i <= 6; i++) s3 = recede.update(at(i * 0.1, 0.3 + i * 0.2));
    expect(s3.trend).toBe('receding');
  });

  it('accumulates dwell while near', () => {
    const tr = new FeatureTracker({ threshold: 0.6 });
    tr.update(at(0, 0.3));
    tr.update(at(1, 0.3));
    const s = tr.update(at(2, 0.3));
    expect(s.handNearMouth).toBe(true);
    expect(s.dwellSeconds).toBeCloseTo(2);
  });

  it('keeps dwell inside the hysteresis band and resets above it', () => {
    const tr = new FeatureTracker({ threshold: 0.6 });
    tr.update(at(0, 0.3));
    let s = tr.update(at(1, 0.65)); // above threshold, below 0.6 * 1.15 = 0.69
    expect(s.handNearMouth).toBe(false);
    expect(s.dwellSeconds).toBeCloseTo(1);
    s = tr.update(at(2, 0.8));
    expect(s.dwellSeconds).toBe(0);
  });

  it('holds the mouth position during short occlusion and expires', () => {
    const tr = new FeatureTracker({ mouthHoldSeconds: 0.7 });
    tr.update(at(0, 0.3));
    const hands = [hand({ x: 0.5, y: 0.62 })];
    let s = tr.update({ t: 0.5, face: null, hands, aspect: 1 });
    expect(s.mouthHeld).toBe(true);
    expect(s.distance).not.toBeNull();
    s = tr.update({ t: 0.9, face: null, hands, aspect: 1 });
    expect(s.mouthHeld).toBe(false);
    expect(s.distance).toBeNull();
    expect(s.dwellSeconds).toBe(0);
  });
});

describe('heuristicConfidence', () => {
  it('is 0 without distance and grows with closeness and dwell', () => {
    expect(heuristicConfidence(null, 5, 0.6)).toBe(0);
    expect(heuristicConfidence(1.2, 0, 0.6)).toBe(0);
    expect(heuristicConfidence(0, 0, 0.6)).toBeCloseTo(0.6);
    expect(heuristicConfidence(0, 1.5, 0.6)).toBeCloseTo(1);
    expect(heuristicConfidence(0.3, 1.5, 0.6)).toBeGreaterThan(heuristicConfidence(0.5, 1.5, 0.6));
  });
});

import { describe, expect, it } from 'vitest';
import { EYE_OUTER_LEFT, EYE_OUTER_RIGHT, FINGERTIPS, MOUTH_LOWER_INNER, MOUTH_UPPER_INNER } from '@nailcue/core';
import type { Landmark } from '@nailcue/core';
import type { LandmarkFrame, LandmarkSource, VideoFrameSource } from './detector';
import { HeuristicDetector } from './heuristic-detector';

const face = (): Landmark[] => {
  const f: Landmark[] = Array.from({ length: 478 }, () => ({ x: 0, y: 0 }));
  f[EYE_OUTER_RIGHT] = { x: 0.4, y: 0.4 };
  f[EYE_OUTER_LEFT] = { x: 0.6, y: 0.4 };
  f[MOUTH_UPPER_INNER] = { x: 0.5, y: 0.595 };
  f[MOUTH_LOWER_INNER] = { x: 0.5, y: 0.605 };
  return f;
};
const handAt = (y: number): Landmark[] => {
  const h: Landmark[] = Array.from({ length: 21 }, () => ({ x: 5, y: 5 }));
  for (const i of FINGERTIPS) h[i] = { x: 0.5, y };
  return h;
};

class FakeSource implements LandmarkSource {
  next: LandmarkFrame = { hands: [], face: null };
  init(): Promise<void> {
    return Promise.resolve();
  }
  detect(): LandmarkFrame {
    return this.next;
  }
  dispose(): void {
    /* nothing to release */
  }
}

const frame = { videoWidth: 640, videoHeight: 480 } as unknown as VideoFrameSource;

describe('HeuristicDetector', () => {
  it('produces higher confidence for a dwelling hand near the mouth than for a far hand', () => {
    const src = new FakeSource();
    const det = new HeuristicDetector(src, 0.6);
    src.next = { hands: [handAt(0.95)], face: face() };
    const far = det.detect(frame, 0).features;
    det.reset();
    src.next = { hands: [handAt(0.63)], face: face() };
    det.detect(frame, 0);
    const near = det.detect(frame, 2000).features;
    expect(far.handNearMouth).toBe(false);
    expect(near.handNearMouth).toBe(true);
    expect(near.confidence).toBeGreaterThan(far.confidence);
  });

  it('returns null distance when no hand is visible', () => {
    const src = new FakeSource();
    const det = new HeuristicDetector(src);
    src.next = { hands: [], face: face() };
    expect(det.detect(frame, 0).features.distance).toBeNull();
  });
});

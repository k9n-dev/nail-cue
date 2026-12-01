import { describe, expect, it } from 'vitest';
import { classifyCameraError } from '../src/camera-error';

describe('classifyCameraError', () => {
  it('os-blocked when the OS denies or restricts, even with NotAllowedError', () => {
    expect(classifyCameraError({ osStatus: 'denied', errorName: null })).toBe('os-blocked');
    expect(classifyCameraError({ osStatus: 'restricted', errorName: 'NotAllowedError' })).toBe('os-blocked');
    expect(classifyCameraError({ osStatus: 'denied', errorName: 'NotAllowedError' })).toBe('os-blocked');
  });

  it('app-blocked for NotAllowedError when the OS does not block', () => {
    for (const osStatus of ['granted', 'not-determined', 'unknown'] as const) {
      expect(classifyCameraError({ osStatus, errorName: 'NotAllowedError' })).toBe('app-blocked');
    }
  });

  it('not-found', () => {
    for (const errorName of ['NotFoundError', 'DevicesNotFoundError', 'OverconstrainedError']) {
      expect(classifyCameraError({ osStatus: 'granted', errorName })).toBe('not-found');
    }
  });

  it('in-use', () => {
    for (const errorName of ['NotReadableError', 'TrackStartError', 'AbortError']) {
      expect(classifyCameraError({ osStatus: 'granted', errorName })).toBe('in-use');
    }
  });

  it('other for anything else', () => {
    expect(classifyCameraError({ osStatus: 'granted', errorName: 'TypeError' })).toBe('other');
    expect(classifyCameraError({ osStatus: 'unknown' })).toBe('other');
  });
});

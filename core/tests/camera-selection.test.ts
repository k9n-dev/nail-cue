import { describe, expect, it } from 'vitest';
import { buildCameraOptions, cameraListSignature, resolveCameraTarget } from '../src/camera-selection';
import { DEFAULT_SETTINGS, applyPatch, sanitizeSettings } from '../src/settings';

const cams = [{ deviceId: 'a', label: 'FaceTime' }, { deviceId: 'b', label: '' }];

describe('resolveCameraTarget', () => {
  it('follows the system default when nothing is stored', () => {
    expect(resolveCameraTarget('', cams)).toEqual({ kind: 'default' });
  });
  it('uses the remembered camera when it is connected', () => {
    expect(resolveCameraTarget('b', cams)).toEqual({ kind: 'device', deviceId: 'b' });
  });
  it('falls back to the system default when the remembered camera is missing', () => {
    expect(resolveCameraTarget('gone', cams)).toEqual({ kind: 'default' });
    expect(resolveCameraTarget('gone', [])).toEqual({ kind: 'default' });
  });
});

describe('cameraListSignature', () => {
  it('changes on hot-plug and on reordering', () => {
    expect(cameraListSignature(cams)).toBe('a|b');
    expect(cameraListSignature([cams[1]!, cams[0]!])).toBe('b|a');
    expect(cameraListSignature(cams.slice(0, 1))).toBe('a');
  });
});

describe('buildCameraOptions', () => {
  const fb = (n: number): string => `Camera ${n}`;
  it('labels unnamed cameras', () => {
    expect(buildCameraOptions(cams, '', fb, 'Missing').map((o) => o.label)).toEqual(['FaceTime', 'Camera 2']);
  });
  it('keeps an unplugged remembered camera selectable', () => {
    const o = buildCameraOptions(cams, 'gone', fb, 'Missing');
    expect(o[2]).toEqual({ deviceId: 'gone', label: 'Missing', available: false });
  });
});

describe('cameraDeviceId setting', () => {
  it('defaults to automatic selection', () => {
    expect(DEFAULT_SETTINGS.cameraDeviceId).toBe('');
    expect(sanitizeSettings({}).cameraDeviceId).toBe('');
  });
  it('persists a valid id and resets garbage to automatic', () => {
    expect(sanitizeSettings({ cameraDeviceId: 'abc123' }).cameraDeviceId).toBe('abc123');
    expect(sanitizeSettings({ cameraDeviceId: 5 }).cameraDeviceId).toBe('');
    expect(sanitizeSettings({ cameraDeviceId: 'a\u0000b' }).cameraDeviceId).toBe('');
    expect(sanitizeSettings({ cameraDeviceId: 'x'.repeat(513) }).cameraDeviceId).toBe('');
  });
  it('is only changed by a patch that contains it', () => {
    const chosen = applyPatch(DEFAULT_SETTINGS, { cameraDeviceId: 'abc' });
    expect(applyPatch(chosen, { threshold: 0.5 }).cameraDeviceId).toBe('abc');
    expect(applyPatch(chosen, { cameraDeviceId: '' }).cameraDeviceId).toBe('');
  });
});

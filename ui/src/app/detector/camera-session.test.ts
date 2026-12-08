import { afterEach, describe, expect, it, vi } from 'vitest';
import { CameraSession } from './camera-session';

interface FakeTrack {
  readyState: 'live' | 'ended';
  stop: () => void;
  getSettings: () => { deviceId: string };
}

function fakeStream(deviceId: string): { stream: MediaStream; track: FakeTrack } {
  const track: FakeTrack = {
    readyState: 'live',
    stop: () => {
      track.readyState = 'ended';
    },
    getSettings: () => ({ deviceId }),
  };
  const stream = { getTracks: () => [track], getVideoTracks: () => [track] } as unknown as MediaStream;
  return { stream, track };
}

/** Fake browser: `systemDefault` is what getUserMedia without a deviceId opens. */
function setup(initial: { ids: string[]; systemDefault: string }) {
  const world = { ...initial, opened: [] as string[], streams: [] as FakeTrack[] };
  const getUserMedia = vi.fn(async (c: MediaStreamConstraints) => {
    const wanted = ((c.video as MediaTrackConstraints).deviceId as { exact?: string } | undefined)?.exact;
    if (wanted && !world.ids.includes(wanted)) throw Object.assign(new Error('x'), { name: 'OverconstrainedError' });
    if (!wanted && world.ids.length === 0) throw Object.assign(new Error('x'), { name: 'NotFoundError' });
    const id = wanted ?? world.systemDefault;
    world.opened.push(id);
    const f = fakeStream(id);
    world.streams.push(f.track);
    return f.stream;
  });
  const enumerateDevices = vi.fn(async () => world.ids.map((deviceId) => ({ deviceId, kind: 'videoinput' })));
  vi.stubGlobal('navigator', { mediaDevices: { getUserMedia, enumerateDevices } });
  const video = { play: async () => undefined, pause: () => undefined, srcObject: null } as unknown as HTMLVideoElement;
  return { world, video };
}

afterEach(() => vi.unstubAllGlobals());

describe('CameraSession', () => {
  it('starts on the system default in automatic mode', async () => {
    const { world, video } = setup({ ids: ['a', 'b'], systemDefault: 'a' });
    const s = new CameraSession();
    await s.start(video, '');
    expect(s.state).toBe('on');
    expect(world.opened).toEqual(['a']);
  });

  it('opens the remembered camera and falls back to the default when it is missing', async () => {
    const first = setup({ ids: ['a', 'b'], systemDefault: 'a' });
    const s1 = new CameraSession();
    await s1.start(first.video, 'b');
    expect(s1.activeDeviceId).toBe('b');
    const second = setup({ ids: ['a'], systemDefault: 'a' });
    const s2 = new CameraSession();
    await s2.start(second.video, 'b');
    expect(s2.state).toBe('on');
    expect(s2.activeDeviceId).toBe('a');
  });

  it('switches when the system default changes in automatic mode', async () => {
    const { world, video } = setup({ ids: ['a', 'b'], systemDefault: 'a' });
    const s = new CameraSession();
    await s.start(video, '');
    world.systemDefault = 'b';
    expect(await s.reconcile(video, '')).toBe('switched');
    expect(s.activeDeviceId).toBe('b');
    expect(world.streams[0]?.readyState).toBe('ended');
  });

  it('keeps the stream and closes the probe when the default did not change', async () => {
    const { world, video } = setup({ ids: ['a', 'b'], systemDefault: 'a' });
    const s = new CameraSession();
    await s.start(video, '');
    expect(await s.reconcile(video, '')).toBe('unchanged');
    expect(world.streams[0]?.readyState).toBe('live');
    expect(world.streams[1]?.readyState).toBe('ended');
  });

  it('returns to the remembered camera once it is plugged in again', async () => {
    const { world, video } = setup({ ids: ['a'], systemDefault: 'a' });
    const s = new CameraSession();
    await s.start(video, 'b');
    expect(s.activeDeviceId).toBe('a');
    world.ids = ['a', 'b'];
    expect(await s.reconcile(video, 'b')).toBe('switched');
    expect(s.activeDeviceId).toBe('b');
  });

  it('falls back to the default when the remembered camera is unplugged', async () => {
    const { world, video } = setup({ ids: ['a', 'b'], systemDefault: 'a' });
    const s = new CameraSession();
    await s.start(video, 'b');
    world.ids = ['a'];
    expect(await s.reconcile(video, 'b')).toBe('switched');
    expect(s.activeDeviceId).toBe('a');
  });

  it('reports a lost camera when nothing else can be opened', async () => {
    const { world, video } = setup({ ids: ['a'], systemDefault: 'a' });
    const s = new CameraSession();
    await s.start(video, '');
    world.streams[0]!.readyState = 'ended';
    world.ids = [];
    expect(await s.reconcile(video, '')).toBe('lost');
  });
});

import { afterEach, describe, expect, it, vi } from 'vitest';
import { CameraSession, GET_USER_MEDIA_TIMEOUT_MS, VIDEO_PLAY_TIMEOUT_MS } from './camera-session';

interface FakeTrack {
  readyState: 'live' | 'ended';
  stop: () => void;
  getSettings: () => { deviceId: string };
  addEventListener: (type: string, cb: () => void) => void;
  removeEventListener: (type: string, cb: () => void) => void;
  /** Simulates the OS ending the track (sleep, unplugged). */
  end: () => void;
}

function fakeStream(deviceId: string): { stream: MediaStream; track: FakeTrack } {
  const listeners = new Set<() => void>();
  const track: FakeTrack = {
    readyState: 'live',
    addEventListener: (_type, cb) => listeners.add(cb),
    removeEventListener: (_type, cb) => listeners.delete(cb),
    end: () => {
      track.readyState = 'ended';
      listeners.forEach((cb) => cb());
    },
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

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

const hang = <T>(): Promise<T> => new Promise<T>(() => undefined);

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

  it('reports the ended event of the active track', async () => {
    const { world, video } = setup({ ids: ['a'], systemDefault: 'a' });
    const onEnded = vi.fn();
    const s = new CameraSession(undefined, onEnded);
    await s.start(video, '');
    world.streams[0]!.end();
    expect(onEnded).toHaveBeenCalledTimes(1);
  });

  it('ignores ended of a stream that was stopped or replaced', async () => {
    const { world, video } = setup({ ids: ['a', 'b'], systemDefault: 'a' });
    const onEnded = vi.fn();
    const s = new CameraSession(undefined, onEnded);
    await s.start(video, '');
    world.systemDefault = 'b';
    await s.reconcile(video, '');
    world.streams[0]!.end();
    expect(onEnded).not.toHaveBeenCalled();
    s.stop(video);
    world.streams[1]!.end();
    expect(onEnded).not.toHaveBeenCalled();
  });

  it('reopens the camera when the active track ended although the device is still listed', async () => {
    const { world, video } = setup({ ids: ['a'], systemDefault: 'a' });
    const s = new CameraSession();
    await s.start(video, 'a');
    world.streams[0]!.end();
    expect(await s.reconcile(video, 'a')).toBe('switched');
    expect(world.streams[1]?.readyState).toBe('live');
  });

  it('closes the stream of a reconcile that was cancelled by stop() while opening', async () => {
    const { video } = setup({ ids: ['a', 'b'], systemDefault: 'a' });
    const s = new CameraSession();
    await s.start(video, '');
    const late = fakeStream('b');
    let deliver: (stream: MediaStream) => void = () => undefined;
    vi.stubGlobal('navigator', {
      mediaDevices: {
        getUserMedia: () => new Promise<MediaStream>((resolve) => (deliver = resolve)),
        enumerateDevices: async () => [{ deviceId: 'a', kind: 'videoinput' }, { deviceId: 'b', kind: 'videoinput' }],
      },
    });
    const pending = s.reconcile(video, 'b');
    await Promise.resolve();
    await Promise.resolve();
    s.stop(video);
    deliver(late.stream);
    expect(await pending).toBe('unchanged');
    expect(late.track.readyState).toBe('ended');
  });

  it('closes the stream of a start that was cancelled by stop()', async () => {
    const { world, video } = setup({ ids: ['a'], systemDefault: 'a' });
    const s = new CameraSession();
    const pending = s.start(video, '');
    s.stop(video);
    await pending;
    expect(world.streams[0]?.readyState).toBe('ended');
    expect(s.state).toBe('off');
  });

  it('turns a hung getUserMedia into a TimeoutError', async () => {
    vi.useFakeTimers();
    const { video } = setup({ ids: ['a'], systemDefault: 'a' });
    vi.stubGlobal('navigator', {
      mediaDevices: { getUserMedia: () => hang<MediaStream>(), enumerateDevices: async () => [] },
    });
    const s = new CameraSession();
    const started = s.start(video, '');
    await vi.advanceTimersByTimeAsync(GET_USER_MEDIA_TIMEOUT_MS);
    await started;
    expect(s.state).toBe('error');
    expect(s.error).toBe('TimeoutError');
  });

  it('closes a stream that arrives after the getUserMedia timeout', async () => {
    vi.useFakeTimers();
    const late = fakeStream('a');
    let deliver: (stream: MediaStream) => void = () => undefined;
    vi.stubGlobal('navigator', {
      mediaDevices: {
        getUserMedia: () => new Promise<MediaStream>((resolve) => (deliver = resolve)),
        enumerateDevices: async () => [],
      },
    });
    const video = { play: async () => undefined, pause: () => undefined, srcObject: null } as unknown as HTMLVideoElement;
    const s = new CameraSession();
    const started = s.start(video, '');
    await vi.advanceTimersByTimeAsync(GET_USER_MEDIA_TIMEOUT_MS);
    await started;
    deliver(late.stream);
    await vi.advanceTimersByTimeAsync(0);
    expect(late.track.readyState).toBe('ended');
  });

  it('turns a hung video.play into a TimeoutError and releases the camera', async () => {
    vi.useFakeTimers();
    const { world } = setup({ ids: ['a'], systemDefault: 'a' });
    const video = { play: () => hang<void>(), pause: () => undefined, srcObject: null } as unknown as HTMLVideoElement;
    const s = new CameraSession();
    const started = s.start(video, '');
    await vi.advanceTimersByTimeAsync(VIDEO_PLAY_TIMEOUT_MS);
    await started;
    expect(s.error).toBe('TimeoutError');
    expect(world.streams[0]?.readyState).toBe('ended');
  });

  it('reports a TimeoutError as lost when reconcile cannot open the camera in time', async () => {
    vi.useFakeTimers();
    const { world, video } = setup({ ids: ['a'], systemDefault: 'a' });
    const s = new CameraSession();
    await s.start(video, 'a');
    world.streams[0]!.end();
    vi.stubGlobal('navigator', {
      mediaDevices: {
        getUserMedia: () => hang<MediaStream>(),
        enumerateDevices: async () => [{ deviceId: 'a', kind: 'videoinput' }],
      },
    });
    const pending = s.reconcile(video, 'a');
    await vi.advanceTimersByTimeAsync(GET_USER_MEDIA_TIMEOUT_MS);
    expect(await pending).toBe('lost');
    expect(s.error).toBe('TimeoutError');
  });
});

import { describe, expect, it } from 'vitest';
import { isTrustedSender, type WindowRole } from './ipc-guard';
import { APP_ORIGIN, originOf } from './origin';

const registry = new Map<number, WindowRole>([
  [1, 'settings'],
  [2, 'detector'],
  [3, 'overlay'],
]);
const good = { senderUrl: 'app://nailcue/index.html?view=settings', isMainFrame: true, webContentsId: 1 };

describe('isTrustedSender', () => {
  it('accepts the app origin, main frame, registered and allowed role', () => {
    expect(isTrustedSender(good, registry, ['settings'])).toBe(true);
    expect(isTrustedSender({ ...good, webContentsId: 2 }, registry, ['settings', 'detector'])).toBe(true);
  });

  it('rejects a wrong origin', () => {
    for (const senderUrl of ['https://evil.example/', 'app://evil/index.html', 'file:///x', '', undefined, 'garbage']) {
      expect(isTrustedSender({ ...good, senderUrl }, registry, ['settings'])).toBe(false);
    }
  });

  it('rejects subframes', () => {
    expect(isTrustedSender({ ...good, isMainFrame: false }, registry, ['settings'])).toBe(false);
  });

  it('rejects unknown webContents', () => {
    expect(isTrustedSender({ ...good, webContentsId: 99 }, registry, ['settings'])).toBe(false);
  });

  it('rejects a role that is not allowed for the channel', () => {
    expect(isTrustedSender({ ...good, webContentsId: 3 }, registry, ['settings', 'detector'])).toBe(false);
    expect(isTrustedSender(good, registry, [])).toBe(false);
  });
});

describe('originOf', () => {
  it('compares custom-scheme origins without URL.origin', () => {
    expect(originOf('app://nailcue/index.html')).toBe(APP_ORIGIN);
    expect(originOf('app://nailcue:8080/x')).not.toBe(APP_ORIGIN);
    expect(originOf(undefined)).toBe('');
  });
});

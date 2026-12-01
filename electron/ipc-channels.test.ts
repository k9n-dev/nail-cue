import { describe, expect, it } from 'vitest';
import { CHANNEL_ROLES, IPC } from './ipc-channels';

describe('counter channels', () => {
  it('can only be read and reset from the settings window', () => {
    expect(CHANNEL_ROLES[IPC.counterGet]).toEqual(['settings']);
    expect(CHANNEL_ROLES[IPC.counterReset]).toEqual(['settings']);
  });

  it('offers no channel for detector, debug or overlay to write the counter', () => {
    const writers = Object.entries(CHANNEL_ROLES)
      .filter(([channel]) => channel.startsWith('counter:'))
      .flatMap(([, roles]) => roles);
    expect(writers).not.toContain('detector');
    expect(writers).not.toContain('debug');
    expect(writers).not.toContain('overlay');
  });

  it('keeps the test reminder reachable from the settings window only', () => {
    expect(CHANNEL_ROLES[IPC.reminderTest]).toEqual(['settings']);
  });
});

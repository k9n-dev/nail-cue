import { describe, expect, it } from 'vitest';
import { CHANNEL_ROLES, IPC, IPC_EVENTS, SETTINGS_PAGES } from './ipc-channels';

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

describe('stats channel', () => {
  it('can only be read from the settings window', () => {
    expect(CHANNEL_ROLES[IPC.statsGet]).toEqual(['settings']);
  });

  it('is not open to detector, debug or overlay, and there is no stats channel besides get', () => {
    const statsChannels = Object.entries(CHANNEL_ROLES).filter(([channel]) => channel.startsWith('stats:'));
    expect(statsChannels.map(([channel]) => channel)).toEqual([IPC.statsGet]);
    const roles = statsChannels.flatMap(([, allowed]) => allowed);
    expect(roles).not.toContain('detector');
    expect(roles).not.toContain('debug');
    expect(roles).not.toContain('overlay');
  });
});

describe('navigation', () => {
  it('has a push event and a whitelist of settings pages', () => {
    expect(IPC_EVENTS.navigate).toBe('window:navigate');
    expect(SETTINGS_PAGES).toEqual(['settings', 'statistics', 'privacy']);
  });
});

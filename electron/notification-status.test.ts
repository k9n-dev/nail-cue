import { describe, expect, it } from 'vitest';
import { nextNotificationStatus } from './notification-status';

describe('nextNotificationStatus', () => {
  it('is allowed after a shown notification', () => {
    expect(nextNotificationStatus('shown')).toBe('allowed');
  });

  it('is blocked after a failure or when unsupported', () => {
    expect(nextNotificationStatus('failed')).toBe('blocked');
    expect(nextNotificationStatus('unsupported')).toBe('blocked');
  });
});

/**
 * Whether the OS lets NailCue show system notifications. Pure, so it can be tested without Electron.
 *
 * - 'unknown': no notification has been tried since start.
 * - 'allowed': the last notification was shown.
 * - 'blocked': the last notification failed (e.g. macOS "UNErrorDomain error 1": not allowed),
 *   or notifications are not supported at all. Reminders then fall back to the overlay.
 */
export type NotificationStatus = 'unknown' | 'allowed' | 'blocked';

export type NotificationOutcome = 'shown' | 'failed' | 'unsupported';

export function nextNotificationStatus(outcome: NotificationOutcome): NotificationStatus {
  return outcome === 'shown' ? 'allowed' : 'blocked';
}

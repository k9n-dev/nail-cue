import { APP_ORIGIN, originOf } from './origin';

/** Role of a window, assigned by main when it creates the window (never taken from a renderer). */
export type WindowRole = 'settings' | 'detector' | 'debug' | 'overlay';

export interface SenderInfo {
  /** URL of the frame that sent the message. */
  senderUrl: string | undefined;
  isMainFrame: boolean;
  webContentsId: number;
}

/**
 * True only for the main frame of a window that main registered, served from the app origin,
 * whose role is allowed for the channel. Uses originOf, never URL.origin.
 */
export function isTrustedSender(
  info: SenderInfo,
  registry: ReadonlyMap<number, WindowRole>,
  allowedRoles: readonly WindowRole[],
): boolean {
  if (!info.isMainFrame) return false;
  if (originOf(info.senderUrl) !== APP_ORIGIN) return false;
  const role = registry.get(info.webContentsId);
  return role !== undefined && allowedRoles.includes(role);
}

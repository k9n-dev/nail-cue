/** Pure origin helpers (no electron import) so they can be unit-tested. */
export const APP_ORIGIN = 'app://nailcue';

/**
 * Origin of a URL as "scheme://host". Node's `URL.origin` returns "null" for custom schemes
 * such as `app:` (Chromium's "standard" scheme registration does not apply to Node), so it
 * must not be used to compare against APP_ORIGIN.
 */
export function originOf(url: string | undefined): string {
  if (!url) return '';
  try {
    const u = new URL(url);
    return `${u.protocol}//${u.host}`;
  } catch {
    return '';
  }
}

/** Decides which requests the default session may make. Pure, so it can be tested without Electron. */

/** Schemes of the bundled app, devtools and in-memory data. Everything a renderer may load. */
const LOCAL_SCHEME = /^(app|devtools|data|blob|chrome-extension):/;

/** The only remote hosts, and only for requests made by the main process (update check / download). */
export const MAIN_PROCESS_HOSTS: readonly string[] = [
  'api.github.com',
  'github.com',
  'objects.githubusercontent.com',
  'release-assets.githubusercontent.com',
];

/**
 * @param fromRenderer true when the request belongs to a web contents (every app window).
 * Renderers never get remote access. Main-process requests may reach GitHub release hosts over https.
 */
export function isRequestAllowed(url: string, fromRenderer: boolean): boolean {
  if (LOCAL_SCHEME.test(url)) return true;
  if (fromRenderer) return false;
  let parsed: URL;
  try {
    parsed = new URL(url);
  } catch {
    return false;
  }
  return parsed.protocol === 'https:' && parsed.port === '' && parsed.username === '' && MAIN_PROCESS_HOSTS.includes(parsed.hostname);
}

/** Pure update-check logic: version parsing/comparison, mode decision, validation of untrusted API JSON. No I/O. */

export interface ParsedVersion {
  major: number;
  minor: number;
  patch: number;
  /** Dot-separated prerelease identifiers, empty for a stable release. */
  prerelease: readonly string[];
}

/**
 * auto: the app downloads and installs updates itself (electron-updater).
 * notify: the app only tells the user a newer release exists.
 * off: no update check at all.
 */
export type UpdateMode = 'auto' | 'notify' | 'off';

const VERSION_RE = /^v?(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)(?:-([0-9A-Za-z-]+(?:\.[0-9A-Za-z-]+)*))?(?:\+[0-9A-Za-z-]+(?:\.[0-9A-Za-z-]+)*)?$/;
const MAX_VERSION_LENGTH = 64;

/** Parses "1.2.3", "v1.2.3-beta.1", "1.2.3+build". Returns null for anything else. */
export function parseVersion(input: unknown): ParsedVersion | null {
  if (typeof input !== 'string' || input.length > MAX_VERSION_LENGTH) return null;
  const m = VERSION_RE.exec(input.trim());
  if (!m) return null;
  const [major, minor, patch] = [m[1], m[2], m[3]].map(Number) as [number, number, number];
  if (![major, minor, patch].every(Number.isSafeInteger)) return null;
  return { major, minor, patch, prerelease: m[4] ? m[4].split('.') : [] };
}

function comparePrereleaseId(a: string, b: string): number {
  const aNum = /^\d+$/.test(a);
  const bNum = /^\d+$/.test(b);
  if (aNum && bNum) return Math.sign(Number(a) - Number(b));
  if (aNum) return -1; // numeric identifiers sort before alphanumeric ones
  if (bNum) return 1;
  return a < b ? -1 : a > b ? 1 : 0;
}

/** Semver precedence. Returns -1, 0 or 1; null when either side is not a valid version. */
export function compareVersions(a: unknown, b: unknown): -1 | 0 | 1 | null {
  const pa = parseVersion(a);
  const pb = parseVersion(b);
  if (!pa || !pb) return null;
  for (const key of ['major', 'minor', 'patch'] as const) {
    if (pa[key] !== pb[key]) return pa[key] < pb[key] ? -1 : 1;
  }
  // A release without prerelease outranks one with.
  if (pa.prerelease.length === 0 && pb.prerelease.length === 0) return 0;
  if (pa.prerelease.length === 0) return 1;
  if (pb.prerelease.length === 0) return -1;
  const len = Math.min(pa.prerelease.length, pb.prerelease.length);
  for (let i = 0; i < len; i++) {
    const c = comparePrereleaseId(pa.prerelease[i]!, pb.prerelease[i]!);
    if (c !== 0) return c as -1 | 1;
  }
  if (pa.prerelease.length === pb.prerelease.length) return 0;
  return pa.prerelease.length < pb.prerelease.length ? -1 : 1;
}

/** True only if `candidate` is a valid version strictly newer than `current`. */
export function isNewerVersion(candidate: unknown, current: unknown): boolean {
  return compareVersions(candidate, current) === 1;
}

export interface UpdateModeInput {
  /** process.platform */
  platform: string;
  /** app.isPackaged: dev runs never check. */
  packaged: boolean;
  /** Linux AppImage (APPIMAGE env set); a deb cannot replace itself. */
  isAppImage: boolean;
  /** The user's checkForUpdates setting. */
  enabled: boolean;
}

/**
 * Windows (NSIS) and Linux AppImage update themselves. macOS stays on notify, because Squirrel.Mac
 * needs a properly signed app and NailCue is only ad-hoc signed. Linux deb is managed by the package manager.
 */
export function decideUpdateMode(input: UpdateModeInput): UpdateMode {
  if (!input.enabled || !input.packaged) return 'off';
  if (input.platform === 'win32') return 'auto';
  if (input.platform === 'linux') return input.isAppImage ? 'auto' : 'notify';
  return 'notify';
}

export interface LatestRelease {
  /** Normalised version without leading "v". */
  version: string;
  /** Release page on the configured repository. */
  url: string;
}

const MAX_URL_LENGTH = 300;

/** Prefix every release page URL must start with, derived from the repo URL ("https://github.com/o/r[.git]"). */
export function releasesUrlPrefix(repoUrl: string): string {
  return `${repoUrl.replace(/\.git$/, '').replace(/\/+$/, '')}/releases/`;
}

const REPO_URL_RE = /^https:\/\/github\.com\/([A-Za-z0-9_.-]+)\/([A-Za-z0-9_.-]+?)(?:\.git)?\/?$/;

/** GitHub API URL of the latest release for a "https://github.com/<owner>/<repo>" URL, or null if it is not one. */
export function latestReleaseApiUrl(repoUrl: string): string | null {
  const m = REPO_URL_RE.exec(repoUrl);
  return m ? `https://api.github.com/repos/${m[1]}/${m[2]}/releases/latest` : null;
}

/**
 * Validates the untrusted GitHub "latest release" JSON. Accepts only a valid version tag and a
 * release page URL below `<repoUrl>/releases/`. Returns null for anything else (never throws).
 */
export function parseLatestRelease(json: unknown, repoUrl: string): LatestRelease | null {
  if (typeof json !== 'object' || json === null || Array.isArray(json)) return null;
  const r = json as Record<string, unknown>;
  if (r['draft'] === true || r['prerelease'] === true) return null;
  const tag = r['tag_name'];
  const url = r['html_url'];
  const parsed = parseVersion(tag);
  if (!parsed || typeof tag !== 'string') return null;
  if (typeof url !== 'string' || url.length > MAX_URL_LENGTH) return null;
  if (!url.startsWith(releasesUrlPrefix(repoUrl))) return null;
  // Printable ASCII without spaces only.
  if (/[^!-~]/.test(url)) return null;
  return { version: tag.trim().replace(/^v/, ''), url };
}

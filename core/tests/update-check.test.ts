import { describe, expect, it } from 'vitest';
import {
  compareVersions,
  decideUpdateMode,
  isNewerVersion,
  latestReleaseApiUrl,
  parseLatestRelease,
  parseVersion,
  releasesUrlPrefix,
} from '../src/update-check';

const REPO = 'https://github.com/d-koppenhagen/nail-cue.git';

describe('parseVersion', () => {
  it('parses plain, v-prefixed, prerelease and build versions', () => {
    expect(parseVersion('1.2.3')).toEqual({ major: 1, minor: 2, patch: 3, prerelease: [] });
    expect(parseVersion('v0.10.0')).toMatchObject({ major: 0, minor: 10, patch: 0 });
    expect(parseVersion('1.0.0-beta.1')?.prerelease).toEqual(['beta', '1']);
    expect(parseVersion('1.0.0+abc.1')?.prerelease).toEqual([]);
  });

  it('rejects malformed input', () => {
    for (const bad of ['', '1', '1.2', '1.2.3.4', 'x.y.z', '01.2.3', '1.2.3-', 'vv1.2.3', ' ', null, undefined, 5, {}, 'a'.repeat(100)]) {
      expect(parseVersion(bad)).toBeNull();
    }
  });
});

describe('compareVersions', () => {
  it('orders numerically, not lexically', () => {
    expect(compareVersions('1.10.0', '1.9.0')).toBe(1);
    expect(compareVersions('1.2.3', '1.2.4')).toBe(-1);
    expect(compareVersions('2.0.0', '1.99.99')).toBe(1);
  });

  it('treats equal versions and a leading v as equal', () => {
    expect(compareVersions('1.2.3', 'v1.2.3')).toBe(0);
    expect(compareVersions('1.2.3+a', '1.2.3+b')).toBe(0);
  });

  it('orders prereleases by semver rules', () => {
    const ordered = ['1.0.0-alpha', '1.0.0-alpha.1', '1.0.0-alpha.beta', '1.0.0-beta', '1.0.0-beta.2', '1.0.0-beta.11', '1.0.0-rc.1', '1.0.0'];
    for (let i = 0; i < ordered.length - 1; i++) {
      expect(compareVersions(ordered[i], ordered[i + 1])).toBe(-1);
      expect(compareVersions(ordered[i + 1], ordered[i])).toBe(1);
    }
  });

  it('returns null if either side is invalid', () => {
    expect(compareVersions('1.0.0', 'nope')).toBeNull();
    expect(compareVersions(undefined, '1.0.0')).toBeNull();
  });

  it('isNewerVersion is strict and false for invalid input', () => {
    expect(isNewerVersion('0.2.0', '0.1.0')).toBe(true);
    expect(isNewerVersion('0.1.0', '0.1.0')).toBe(false);
    expect(isNewerVersion('0.1.0', '0.2.0')).toBe(false);
    expect(isNewerVersion('1.0.0-rc.1', '1.0.0')).toBe(false);
    expect(isNewerVersion('garbage', '0.1.0')).toBe(false);
  });
});

describe('decideUpdateMode', () => {
  const base = { packaged: true, isAppImage: false, enabled: true };

  it('is off when disabled or not packaged, on every platform', () => {
    for (const platform of ['win32', 'darwin', 'linux']) {
      expect(decideUpdateMode({ ...base, platform, enabled: false })).toBe('off');
      expect(decideUpdateMode({ ...base, platform, packaged: false })).toBe('off');
    }
  });

  it('updates itself on Windows', () => {
    expect(decideUpdateMode({ ...base, platform: 'win32' })).toBe('auto');
  });

  it('updates itself on a Linux AppImage but only notifies for deb', () => {
    expect(decideUpdateMode({ ...base, platform: 'linux', isAppImage: true })).toBe('auto');
    expect(decideUpdateMode({ ...base, platform: 'linux', isAppImage: false })).toBe('notify');
  });

  it('only notifies on macOS, even if isAppImage is set', () => {
    expect(decideUpdateMode({ ...base, platform: 'darwin' })).toBe('notify');
    expect(decideUpdateMode({ ...base, platform: 'darwin', isAppImage: true })).toBe('notify');
  });
});

describe('latestReleaseApiUrl', () => {
  it('maps a GitHub repo URL to the API URL', () => {
    expect(latestReleaseApiUrl(REPO)).toBe('https://api.github.com/repos/d-koppenhagen/nail-cue/releases/latest');
    expect(latestReleaseApiUrl('https://github.com/a/b')).toBe('https://api.github.com/repos/a/b/releases/latest');
  });

  it('rejects anything that is not a plain GitHub repo URL', () => {
    for (const bad of ['', 'https://example.com/a/b', 'http://github.com/a/b', 'https://github.com/a', 'https://github.com/a/b/c', 'https://github.com/a/b?x=1']) {
      expect(latestReleaseApiUrl(bad)).toBeNull();
    }
  });
});

describe('parseLatestRelease', () => {
  const good = { tag_name: 'v0.2.0', html_url: 'https://github.com/d-koppenhagen/nail-cue/releases/tag/v0.2.0' };

  it('derives the releases prefix from the repo URL', () => {
    expect(releasesUrlPrefix(REPO)).toBe('https://github.com/d-koppenhagen/nail-cue/releases/');
    expect(releasesUrlPrefix('https://github.com/d-koppenhagen/nail-cue/')).toBe('https://github.com/d-koppenhagen/nail-cue/releases/');
  });

  it('accepts a valid release', () => {
    expect(parseLatestRelease(good, REPO)).toEqual({
      version: '0.2.0',
      url: 'https://github.com/d-koppenhagen/nail-cue/releases/tag/v0.2.0',
    });
  });

  it('rejects non-objects and missing fields', () => {
    for (const bad of [null, undefined, 5, 'x', [], {}, { tag_name: 'v1.0.0' }, { html_url: good.html_url }]) {
      expect(parseLatestRelease(bad, REPO)).toBeNull();
    }
  });

  it('rejects wrong types and invalid tags', () => {
    expect(parseLatestRelease({ ...good, tag_name: 2 }, REPO)).toBeNull();
    expect(parseLatestRelease({ ...good, tag_name: 'latest' }, REPO)).toBeNull();
    expect(parseLatestRelease({ ...good, html_url: 42 }, REPO)).toBeNull();
  });

  it('rejects URLs outside the configured repository', () => {
    for (const html_url of [
      'https://evil.example/d-koppenhagen/nail-cue/releases/tag/v0.2.0',
      'https://github.com/other/nail-cue/releases/tag/v0.2.0',
      'https://github.com/d-koppenhagen/nail-cue-evil/releases/tag/v0.2.0',
      'http://github.com/d-koppenhagen/nail-cue/releases/tag/v0.2.0',
      'javascript:alert(1)',
      'https://github.com/d-koppenhagen/nail-cue/releases/tag/v0.2.0 \n',
      `https://github.com/d-koppenhagen/nail-cue/releases/${'a'.repeat(400)}`,
    ]) {
      expect(parseLatestRelease({ ...good, html_url }, REPO)).toBeNull();
    }
  });

  it('ignores drafts and prereleases', () => {
    expect(parseLatestRelease({ ...good, draft: true }, REPO)).toBeNull();
    expect(parseLatestRelease({ ...good, prerelease: true }, REPO)).toBeNull();
  });
});

import { describe, expect, it } from 'vitest';
import { isRequestAllowed } from './request-policy';

const GITHUB = [
  'https://api.github.com/repos/d-koppenhagen/nail-cue/releases/latest',
  'https://github.com/d-koppenhagen/nail-cue/releases/download/v1.0.0/latest.yml',
  'https://objects.githubusercontent.com/github-production-release-asset/1',
  'https://release-assets.githubusercontent.com/github-production-release-asset/2',
];

describe('isRequestAllowed', () => {
  it('lets renderers load only the bundled app and in-memory URLs', () => {
    for (const url of ['app://nailcue/index.html', 'devtools://devtools/x', 'data:text/plain,hi', 'blob:app://nailcue/1', 'chrome-extension://abc/x']) {
      expect(isRequestAllowed(url, true)).toBe(true);
    }
  });

  it('blocks every remote URL for renderers, GitHub included', () => {
    for (const url of [...GITHUB, 'https://example.com/', 'http://localhost:4200/', 'https://storage.googleapis.com/x', 'file:///etc/passwd', 'ws://127.0.0.1:1/']) {
      expect(isRequestAllowed(url, true)).toBe(false);
    }
  });

  it('lets the main process reach the GitHub release hosts over https', () => {
    for (const url of GITHUB) expect(isRequestAllowed(url, false)).toBe(true);
  });

  it('still blocks everything else for the main process', () => {
    for (const url of [
      'https://example.com/',
      'http://api.github.com/repos/x/y/releases/latest',
      'https://api.github.com.evil.example/',
      'https://evil.example/api.github.com',
      'https://user@evil.example@github.com/',
      'https://github.com:8443/x',
      'https://raw.githubusercontent.com/x',
      'https://storage.googleapis.com/x',
      'not a url',
      '',
    ]) {
      expect(isRequestAllowed(url, false)).toBe(false);
    }
  });

  it('keeps allowing the local schemes for the main process', () => {
    expect(isRequestAllowed('app://nailcue/index.html', false)).toBe(true);
  });
});

import { describe, expect, it } from 'vitest';
import { buildValues, parseSums, renderTarget, renderTemplate, repoFromUrl } from './render-packaging.mjs';

const hash = (digit) => digit.repeat(64);
const SUMS = [
  `${hash('a')}  NailCue-1.2.3-mac-arm64.dmg`,
  `${hash('b')}  NailCue-1.2.3-mac-x64.dmg`,
  `${hash('c')}  NailCue-1.2.3-win-x64.exe`,
  `${hash('D')} *NailCue-1.2.3-win-arm64.exe`,
  `${hash('e')}  latest.yml`,
].join('\n');
const base = { version: '1.2.3', repo: 'octo/nail-cue', sumsText: SUMS, date: '2030-01-02' };

describe('render-packaging', () => {
  it('parses sums in both text and binary mode and lowercases hashes', () => {
    const sums = parseSums(SUMS);
    expect(sums['NailCue-1.2.3-mac-arm64.dmg']).toBe(hash('a'));
    expect(sums['NailCue-1.2.3-win-arm64.exe']).toBe(hash('d'));
  });

  it('derives owner/repo from the package.json repository url', () => {
    expect(repoFromUrl('https://github.com/d-koppenhagen/nail-cue.git')).toBe('d-koppenhagen/nail-cue');
    expect(() => repoFromUrl('https://example.com/x/y')).toThrow();
  });

  it('renders the cask with real version, repo and hashes', () => {
    const [cask] = renderTarget(Object.assign({ target: 'cask' }, base));
    expect(cask.name).toBe('nailcue.rb');
    expect(cask.content).toContain('version "1.2.3"');
    expect(cask.content).toContain('repo = "octo/nail-cue"');
    expect(cask.content).toContain(`arm:   "${hash('a')}"`);
    expect(cask.content).toContain(`intel: "${hash('b')}"`);
    expect(cask.content).not.toMatch(/\{\{/);
  });

  it('renders a valid scoop manifest with both architectures', () => {
    const [scoop] = renderTarget(Object.assign({ target: 'scoop' }, base));
    const manifest = JSON.parse(scoop.content);
    expect(manifest.version).toBe('1.2.3');
    expect(manifest.architecture['64bit'].hash).toBe(hash('c'));
    expect(manifest.architecture.arm64.hash).toBe(hash('d'));
    expect(manifest.architecture['64bit'].url).toBe(
      'https://github.com/octo/nail-cue/releases/download/v1.2.3/NailCue-1.2.3-win-x64.exe#/dl.7z',
    );
  });

  it('renders the three winget manifests', () => {
    const files = renderTarget(Object.assign({ target: 'winget' }, base));
    expect(files.map((file) => file.name)).toEqual([
      'NailCue.NailCue.installer.yaml',
      'NailCue.NailCue.locale.en-US.yaml',
      'NailCue.NailCue.yaml',
    ]);
    const installer = files[0].content;
    expect(installer).toContain(`InstallerSha256: ${hash('c')}`);
    expect(installer).toContain(`InstallerSha256: ${hash('d')}`);
    expect(installer).toContain('ReleaseDate: 2030-01-02');
    expect(files.every((file) => file.content.includes('PackageVersion: 1.2.3'))).toBe(true);
  });

  it('fails when a required installer hash is missing', () => {
    expect(() => buildValues({ version: '1.2.3', repo: 'a/b', sums: {}, date: '2030-01-02' })).toThrow(/no entry/);
  });

  it('rejects prerelease versions and unknown placeholders', () => {
    expect(() => buildValues({ version: '1.2.3-beta.1', repo: 'a/b', sums: {}, date: 'x' })).toThrow(/stable version/);
    expect(() => renderTemplate('{{NOPE}}', {})).toThrow(/Unknown placeholder/);
  });
});

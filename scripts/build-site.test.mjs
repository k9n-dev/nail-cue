import { mkdirSync, mkdtempSync, readFileSync, existsSync, writeFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { buildSite, buildValues, repoFromUrl, substitute } from './build-site.mjs';

const values = buildValues({ repo: 'o/r', version: '1.2.3' });

describe('site build', () => {
  it('derives owner/repo', () => {
    expect(repoFromUrl('https://github.com/k9n-dev/nail-cue.git')).toBe('k9n-dev/nail-cue');
    expect(() => repoFromUrl('https://example.com/x/y')).toThrow();
  });

  it('substitutes known placeholders', () => {
    expect(substitute('{{REPO_URL}}/releases {{REPO}} {{VERSION}}', values)).toBe('https://github.com/o/r/releases o/r 1.2.3');
  });

  it('provides an absolute site url from homepage, with a GitHub Pages default', () => {
    expect(buildValues({ repo: 'o/r', version: '1.0.0', siteUrl: 'https://nailcue.k9n.dev/' }).SITE_URL).toBe('https://nailcue.k9n.dev');
    expect(values.SITE_URL).toBe('https://o.github.io/r');
    expect(() => buildValues({ repo: 'o/r', version: '1.0.0', siteUrl: 'http://x.dev' })).toThrow(/https/);
    expect(() => buildValues({ repo: 'o/r', version: '1.0.0', siteUrl: 'https://x.dev/"><script>' })).toThrow();
  });

  it('rejects unknown placeholders', () => {
    expect(() => substitute('{{NOPE}}', values)).toThrow(/Unknown/);
    expect(() => substitute('{{ bad }}', values)).toThrow(/left over/);
  });

  it('builds a directory, writes .nojekyll and fails on leftovers', () => {
    const base = mkdtempSync(join(tmpdir(), 'nailcue-site-'));
    try {
      const src = join(base, 'site');
      mkdirSync(join(src, 'de'), { recursive: true });
      writeFileSync(join(src, 'index.html'), '<a href="{{REPO_URL}}">x</a>');
      writeFileSync(join(src, 'de', 'index.html'), '{{VERSION}}');
      buildSite({ siteDir: src, outDir: join(base, 'out'), values });
      expect(readFileSync(join(base, 'out', 'de', 'index.html'), 'utf8')).toBe('1.2.3');
      expect(existsSync(join(base, 'out', '.nojekyll'))).toBe(true);
      writeFileSync(join(src, 'index.html'), '{{MISSING}}');
      expect(() => buildSite({ siteDir: src, outDir: join(base, 'out'), values })).toThrow();
    } finally {
      rmSync(base, { recursive: true, force: true });
    }
  });
});

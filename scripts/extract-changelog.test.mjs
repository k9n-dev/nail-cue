import { describe, expect, it } from 'vitest';
import { extractChangelog } from './extract-changelog.mjs';

const changelog = `# nailcue

## 0.2.0

### Minor Changes

- Add a thing

## 0.1.1

### Patch Changes

- Fix a thing

## 0.1.0

## 0.0.9
`;

describe('extractChangelog', () => {
  it('returns only the section of the requested version', () => {
    expect(extractChangelog(changelog, '0.2.0')).toBe('### Minor Changes\n\n- Add a thing');
    expect(extractChangelog(changelog, '0.1.1')).toBe('### Patch Changes\n\n- Fix a thing');
  });

  it('returns null for unknown or empty sections', () => {
    expect(extractChangelog(changelog, '0.3.0')).toBeNull();
    expect(extractChangelog(changelog, '0.1.0')).toBeNull();
    expect(extractChangelog('', '0.1.0')).toBeNull();
  });

  it('does not match a version prefix', () => {
    expect(extractChangelog('## 0.10.0\n\n- x\n', '0.1.0')).toBeNull();
  });
});

import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
const scss = readFileSync(new URL('./overlay-view.scss', import.meta.url), 'utf8');
describe('overlay dismiss button colours', () => {
  const start = scss.indexOf('\nbutton {');
  const end = scss.indexOf('@media (forced-colors', start);
  const rule = scss.slice(start, end);
  it('follows the template foreground, not fixed brand colours', () => {
    expect(rule).toContain('color: var(--nc-t-fg');
    expect(rule).toContain('border-color: var(--nc-t-fg');
    expect(rule).toContain('outline-color: var(--nc-t-fg');
    expect(rule).not.toMatch(/rgb\(255 255 255/);
  });
  it('has an explicit forced-colours block with system colours', () => {
    expect(scss).toMatch(/@media \(forced-colors: active\)[\s\S]*ButtonText/);
  });
});

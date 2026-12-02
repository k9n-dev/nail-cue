import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

/** WCAG 2.x contrast ratio between two #rrggbb colours. */
function luminance(hex: string): number {
  const [r = 0, g = 0, b = 0] = [1, 3, 5].map((i) => {
    const c = parseInt(hex.slice(i, i + 2), 16) / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function contrast(a: string, b: string): number {
  const la = luminance(a);
  const lb = luminance(b);
  return (Math.max(la, lb) + 0.05) / (Math.min(la, lb) + 0.05);
}

type Scheme = 'light' | 'dark';

/**
 * Reads the palette from ui/src/styles.scss itself, so the test cannot drift from the real values.
 * Fixed brand colours are `--nc-x: #hex;` and apply to both schemes. Semantic tokens are
 * `--nc-x: light-dark(#light, #dark);`.
 */
function readPalette(): Record<Scheme, Record<string, string>> {
  const css = readFileSync(new URL('../styles.scss', import.meta.url), 'utf8');
  const palette: Record<Scheme, Record<string, string>> = { light: {}, dark: {} };
  for (const m of css.matchAll(/--nc-([a-z-]+):\s*(#[0-9a-f]{6});/gi)) {
    palette.light[m[1]!] = m[2]!;
    palette.dark[m[1]!] = m[2]!;
  }
  for (const m of css.matchAll(/--nc-([a-z-]+):\s*light-dark\((#[0-9a-f]{6}),\s*(#[0-9a-f]{6})\);/gi)) {
    palette.light[m[1]!] = m[2]!;
    palette.dark[m[1]!] = m[3]!;
  }
  return palette;
}

const palette = readPalette();
const schemes: Scheme[] = ['light', 'dark'];

/** Resolves a token name for a scheme; throws if the token is missing so typos fail loudly. */
function token(scheme: Scheme, name: string): string {
  const value = palette[scheme][name];
  if (!value) throw new Error(`Token --nc-${name} not found as a hex colour in styles.scss`);
  return value;
}

// [description, foreground token, background token]
const textPairs: [string, string, string][] = [
  ['body text on canvas', 'ink', 'canvas'],
  ['body text on sidebar', 'ink', 'sidebar'],
  ['body text on field', 'ink', 'field'],
  ['body text on hover row', 'ink', 'hover'],
  ['muted help text on canvas', 'ink-muted', 'canvas'],
  ['muted help text on sidebar', 'ink-muted', 'sidebar'],
  ['muted help text on hover row', 'ink-muted', 'hover'],
  ['muted text on disabled/transparent field (canvas)', 'ink-muted', 'canvas'],
  ['sidebar counter number (large, muted) on sidebar', 'ink-muted', 'sidebar'],
  ['sidebar counter caption (small, muted) on sidebar', 'ink-muted', 'sidebar'],
  ['headings on canvas', 'ink-strong', 'canvas'],
  ['headings on sidebar', 'ink-strong', 'sidebar'],
  ['current nav item text on its field background', 'ink-strong', 'field'],
  ['nav item hover on sidebar', 'ink', 'hover-strong'],
  ['button text on hover', 'ink', 'hover-strong'],
  ['button text on pressed', 'ink', 'line'],
  ['primary button text', 'on-accent', 'accent'],
  ['primary button text (hover)', 'on-accent', 'accent-hover'],
  ['primary button text (pressed)', 'on-accent', 'accent-active'],
  ['negative text on canvas', 'negative', 'canvas'],
  ['negative text on negative background (alert, hover)', 'negative', 'negative-bg'],
  ['body text on negative background', 'ink', 'negative-bg'],
  ['positive text on field', 'positive', 'field'],
  ['skip link text', 'canvas', 'ink-strong'],
];

// UI components, state indicators and focus rings need 3:1 against what they sit on.
const uiPairs: [string, string, string][] = [
  ['field/button edge on canvas', 'edge', 'canvas'],
  ['field edge on field', 'edge', 'field'],
  ['button edge on hover row', 'edge', 'hover'],
  ['field edge on hover (hovered input background)', 'edge', 'hover'],
  ['field edge on sidebar', 'edge', 'sidebar'],
  ['current nav marker (accent) on sidebar', 'accent', 'sidebar'],
  ['accent (checked controls, preview bar) on canvas', 'accent', 'canvas'],
  ['accent on hover row', 'accent', 'hover'],
  ['accent on field', 'accent', 'field'],
  ['primary button fill on canvas', 'accent', 'canvas'],
  ['focus ring on canvas', 'focus', 'canvas'],
  ['focus ring on sidebar', 'focus', 'sidebar'],
  ['focus ring on hover row', 'focus', 'hover'],
  ['focus ring on hover-strong (nav hover)', 'focus', 'hover-strong'],
  ['statistics chart: bars (accent) on canvas', 'accent', 'canvas'],
  ['statistics chart: moving-average line on canvas', 'ink-strong', 'canvas'],
  // Where the line crosses a bar, the canvas-coloured halo separates them (line vs halo is the pair above).
  ['statistics chart: line halo (canvas) on bars', 'canvas', 'accent'],
  ['statistics chart: axis line on canvas', 'edge', 'canvas'],
  ['negative border on canvas', 'negative', 'canvas'],
  ['negative border on negative background', 'negative', 'negative-bg'],
];

describe.each(schemes)('settings palette, %s scheme (WCAG 2.2 AA)', (scheme) => {
  it.each(textPairs)('text: %s >= 4.5:1', (_name, fg, bg) => {
    expect(contrast(token(scheme, fg), token(scheme, bg))).toBeGreaterThanOrEqual(4.5);
  });

  it.each(uiPairs)('non-text: %s >= 3:1', (_name, fg, bg) => {
    expect(contrast(token(scheme, fg), token(scheme, bg))).toBeGreaterThanOrEqual(3);
  });
});

describe('fixed brand colours (overlay toast)', () => {
  const brand = (name: string) => token('light', name);
  it('overlay text on deep purple >= 4.5:1', () => {
    expect(contrast(brand('white'), brand('deep'))).toBeGreaterThanOrEqual(4.5);
  });
  it('overlay border (lavender) on deep purple >= 3:1', () => {
    expect(contrast(brand('lavender'), brand('deep'))).toBeGreaterThanOrEqual(3);
  });
  it('overlay focus ring (white) on deep purple >= 3:1', () => {
    expect(contrast(brand('white'), brand('deep'))).toBeGreaterThanOrEqual(3);
  });
});

describe('palette parsing', () => {
  it('finds both schemes for the semantic tokens', () => {
    expect(palette.light['canvas']).toBeDefined();
    expect(palette.dark['canvas']).toBeDefined();
    expect(palette.light['canvas']).not.toBe(palette.dark['canvas']);
  });
});

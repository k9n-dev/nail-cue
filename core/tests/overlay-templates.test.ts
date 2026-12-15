import { describe, expect, it } from 'vitest';
import {
  OVERLAY_TEMPLATES,
  OVERLAY_TEMPLATE_IDS,
  getOverlayTemplate,
  overlayText,
  pickJiggle,
  pickTemplate,
  templateText,
} from '../src/overlay-templates';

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
/** Deterministic generator (mulberry32). */
function seeded(seed: number): () => number {
  let a = seed;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

describe('built-in overlay templates', () => {
  it('ships 20 templates with unique ids', () => {
    expect(OVERLAY_TEMPLATES).toHaveLength(20);
    expect(new Set(OVERLAY_TEMPLATE_IDS).size).toBe(20);
  });
  it('keeps the existing look as classic', () => {
    expect(OVERLAY_TEMPLATES[0]).toMatchObject({ id: 'classic', fg: '#ffffff', bg: '#37239b', text: null });
  });
  it.each(OVERLAY_TEMPLATES.map((t) => [t.id, t] as const))('%s: valid colours and at least 7:1 contrast', (id, t) => {
    expect(t.fg).toMatch(/^#[0-9a-f]{6}$/);
    expect(t.bg).toMatch(/^#[0-9a-f]{6}$/);
    expect(contrast(t.fg, t.bg), `${id} contrast`).toBeGreaterThanOrEqual(7);
  });
  it('has names and short texts in German and English', () => {
    for (const t of OVERLAY_TEMPLATES) {
      expect(t.name.de.length, t.id).toBeGreaterThan(0);
      expect(t.name.en.length, t.id).toBeGreaterThan(0);
      if (t.text) {
        for (const lang of ['de', 'en'] as const) {
          expect(t.text[lang].length, `${t.id} ${lang}`).toBeGreaterThan(0);
          expect(t.text[lang].length, `${t.id} ${lang}`).toBeLessThanOrEqual(80);
        }
      }
    }
  });
  it('uses the user wording for templates without text', () => {
    expect(templateText(getOverlayTemplate('classic'), 'mine', 'en')).toBe('mine');
    expect(templateText(getOverlayTemplate('sky'), 'mine', 'de')).not.toBe('mine');
  });
  it('resolves the text: own > custom wording > template text', () => {
    const sky = getOverlayTemplate('sky');
    expect(overlayText(sky, { sky: 'mein Text' }, 'wording', true, 'de')).toBe('mein Text');
    expect(overlayText(sky, {}, 'wording', true, 'de')).toBe('wording');
    expect(overlayText(sky, {}, 'wording', false, 'en')).toBe(sky.text!.en);
    expect(overlayText(sky, { sky: '  ' }, 'wording', false, 'en')).toBe(sky.text!.en);
    expect(overlayText(getOverlayTemplate('classic'), {}, 'wording', false, 'en')).toBe('wording');
  });
  it('falls back to classic for unknown ids', () => {
    expect(getOverlayTemplate('nope').id).toBe('classic');
  });
});

describe('pickTemplate', () => {
  it('only returns selected ids', () => {
    const rng = seeded(1);
    const selected = ['sky', 'rose', 'lime'];
    for (let i = 0; i < 200; i++) expect(selected).toContain(pickTemplate(selected, null, rng));
  });
  it('avoids the previous template when there is a choice', () => {
    const rng = seeded(2);
    let last: string | null = 'sky';
    for (let i = 0; i < 200; i++) {
      const next = pickTemplate(['sky', 'rose'], last, rng);
      expect(next).not.toBe(last);
      last = next;
    }
  });
  it('reaches every selected template', () => {
    const rng = seeded(3);
    const seen = new Set<string>();
    let last: string | null = null;
    for (let i = 0; i < 200; i++) {
      last = pickTemplate(['sky', 'rose', 'lime'], last, rng);
      seen.add(last);
    }
    expect(seen.size).toBe(3);
  });
  it('repeats when only one is selected', () => {
    expect(pickTemplate(['sky'], 'sky', seeded(4))).toBe('sky');
  });
  it('falls back to classic when nothing valid is selected', () => {
    expect(pickTemplate([], null, seeded(5))).toBe('classic');
    expect(pickTemplate(['nope', 'x'], 'classic', seeded(5))).toBe('classic');
  });
  it('ignores unknown ids mixed with valid ones', () => {
    const rng = seeded(6);
    for (let i = 0; i < 50; i++) expect(pickTemplate(['nope', 'sky'], null, rng)).toBe('sky');
  });
  it('handles an rng that returns values at the edges', () => {
    expect(pickTemplate(['sky', 'rose'], null, () => 0)).toBe('sky');
    expect(pickTemplate(['sky', 'rose'], null, () => 0.999999)).toBe('rose');
  });
});

describe('pickJiggle', () => {
  it('is always none when disabled', () => {
    const rng = seeded(7);
    for (let i = 0; i < 100; i++) expect(pickJiggle(false, rng)).toBe('none');
  });
  it('reaches all intensities when enabled', () => {
    const rng = seeded(8);
    const seen = new Set<string>();
    for (let i = 0; i < 200; i++) seen.add(pickJiggle(true, rng));
    expect([...seen].sort()).toEqual(['light', 'none', 'strong']);
  });
});

/**
 * Procedural tray glyphs (no binary assets). The shape, not the colour, encodes the state:
 *   on     = filled disc
 *   paused = two vertical bars
 *   off    = ring
 * Pure: returns a BGRA bitmap suitable for nativeImage.createFromBitmap.
 */
export type TrayIconState = 'on' | 'paused' | 'off';
export type TrayIconStyle = 'template' | 'color';

/** #37239B, the deep brand colour. */
const GLYPH_RGB: readonly [number, number, number] = [0x37, 0x23, 0x9b];

/** Coverage 0..1 of the glyph at a point; coordinates are in units of `size` (0..1). */
function glyphCoverage(state: TrayIconState, x: number, y: number): number {
  const dx = x - 0.5;
  const dy = y - 0.5;
  const r = Math.sqrt(dx * dx + dy * dy);
  switch (state) {
    case 'on':
      return r <= 0.34 ? 1 : 0;
    case 'off':
      return r <= 0.34 && r >= 0.22 ? 1 : 0;
    case 'paused': {
      const inY = y >= 0.17 && y <= 0.83;
      const bar = (x >= 0.22 && x <= 0.4) || (x >= 0.6 && x <= 0.78);
      return inY && bar ? 1 : 0;
    }
  }
}

/** Same shape grown by a margin, used as a white outline in colour style. */
function outlineCoverage(state: TrayIconState, x: number, y: number, margin: number): number {
  const steps = 8;
  for (let i = 0; i < steps; i++) {
    const a = (i / steps) * Math.PI * 2;
    if (glyphCoverage(state, x + Math.cos(a) * margin, y + Math.sin(a) * margin) > 0) return 1;
  }
  return glyphCoverage(state, x, y);
}

export function renderTrayBitmap(state: TrayIconState, size: number, style: TrayIconStyle): Buffer {
  const buf = Buffer.alloc(size * size * 4);
  const margin = Math.max(1, size / 16) / size;
  for (let py = 0; py < size; py++) {
    for (let px = 0; px < size; px++) {
      const x = (px + 0.5) / size;
      const y = (py + 0.5) / size;
      const glyph = glyphCoverage(state, x, y);
      let b = 0;
      let g = 0;
      let r = 0;
      let a = 0;
      if (glyph > 0) {
        [r, g, b] = style === 'template' ? [0, 0, 0] : GLYPH_RGB;
        a = 255;
      } else if (style === 'color' && outlineCoverage(state, x, y, margin) > 0) {
        r = g = b = 255;
        a = 255;
      }
      const o = (py * size + px) * 4;
      buf[o] = b;
      buf[o + 1] = g;
      buf[o + 2] = r;
      buf[o + 3] = a;
    }
  }
  return buf;
}

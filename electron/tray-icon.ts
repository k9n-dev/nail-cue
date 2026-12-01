/**
 * Procedural tray glyphs (no binary assets), derived from the app icon: an outlined fingertip with
 * its nail, coming in from the bottom left. The fingertip never changes; a badge at the top right
 * encodes the state by shape, not colour:
 *   on     = solid dot (camera running, like a recording indicator)
 *   paused = two pause bars
 *   off    = no badge
 * Drawn with signed distance fields, so edges are anti-aliased at 16 and 32 px.
 * Pure: returns a BGRA bitmap suitable for nativeImage.createFromBitmap.
 */
export type TrayIconState = 'on' | 'paused' | 'off';
export type TrayIconStyle = 'template' | 'color';

/** #37239B, the deep brand colour. */
const GLYPH_RGB: readonly [number, number, number] = [0x37, 0x23, 0x9b];

type Vec = readonly [number, number];

/** Geometry in units of the icon size (0..1, y pointing down). */
const TIP: Vec = [0.46, 0.5];
const BASE: Vec = [0.02, 1.2]; // off canvas: the finger enters from the bottom left
const FINGER_RADIUS = 0.185;
const STROKE = 0.075;
/** The nail is a solid capsule near the tip. */
const NAIL_RADIUS = 0.08;
const AXIS = normalize([TIP[0] - BASE[0], TIP[1] - BASE[1]]);
const NAIL_FROM: Vec = [TIP[0] - AXIS[0] * 0.16, TIP[1] - AXIS[1] * 0.16];
const NAIL_TO: Vec = [TIP[0] - AXIS[0] * 0.03, TIP[1] - AXIS[1] * 0.03];

/** "Camera on" badge: a solid dot, the familiar recording indicator. */
const ACTIVE_DOT: Vec = [0.84, 0.18];
const ACTIVE_DOT_RADIUS = 0.13;

const BAR_RADIUS = 0.045;
const PAUSE_BARS: ReadonlyArray<readonly [Vec, Vec]> = [
  [
    [0.76, 0.07],
    [0.76, 0.29],
  ],
  [
    [0.92, 0.07],
    [0.92, 0.29],
  ],
];

function normalize([x, y]: Vec): Vec {
  const len = Math.hypot(x, y);
  return [x / len, y / len];
}

/** Signed distance from p to a capsule (segment a-b with radius r). Negative inside. */
function capsule(px: number, py: number, a: Vec, b: Vec, r: number): number {
  const bax = b[0] - a[0];
  const bay = b[1] - a[1];
  const pax = px - a[0];
  const pay = py - a[1];
  const h = Math.min(1, Math.max(0, (pax * bax + pay * bay) / (bax * bax + bay * bay)));
  return Math.hypot(pax - bax * h, pay - bay * h) - r;
}

/** A closed outline of a shape with signed distance d. */
const stroke = (d: number): number => Math.abs(d) - STROKE / 2;

/** Signed distance of the whole glyph for a state. */
export function glyphDistance(state: TrayIconState, x: number, y: number): number {
  const fingertip = Math.min(
    stroke(capsule(x, y, BASE, TIP, FINGER_RADIUS)),
    capsule(x, y, NAIL_FROM, NAIL_TO, NAIL_RADIUS),
  );
  switch (state) {
    case 'on':
      return Math.min(fingertip, Math.hypot(x - ACTIVE_DOT[0], y - ACTIVE_DOT[1]) - ACTIVE_DOT_RADIUS);
    case 'paused':
      return Math.min(fingertip, ...PAUSE_BARS.map(([a, b]) => capsule(x, y, a, b, BAR_RADIUS)));
    case 'off':
      return fingertip;
  }
}

/** Pixel coverage 0..1 from a signed distance in icon units. */
function coverage(distance: number, size: number): number {
  return Math.min(1, Math.max(0, 0.5 - distance * size));
}

export function renderTrayBitmap(state: TrayIconState, size: number, style: TrayIconStyle): Buffer {
  const buf = Buffer.alloc(size * size * 4);
  const margin = Math.max(1, size / 16) / size;
  for (let py = 0; py < size; py++) {
    for (let px = 0; px < size; px++) {
      const x = (px + 0.5) / size;
      const y = (py + 0.5) / size;
      const d = glyphDistance(state, x, y);
      const glyph = coverage(d, size);
      let rgb: readonly [number, number, number] = [0, 0, 0];
      let alpha = glyph;
      if (style === 'color') {
        // White halo keeps the deep colour readable on dark taskbars.
        const outline = coverage(d - margin, size);
        alpha = Math.max(glyph, outline);
        rgb = glyph >= 0.5 ? GLYPH_RGB : [255, 255, 255];
      }
      const a = Math.round(alpha * 255);
      if (a === 0) continue;
      const o = (py * size + px) * 4;
      buf[o] = rgb[2];
      buf[o + 1] = rgb[1];
      buf[o + 2] = rgb[0];
      buf[o + 3] = a;
    }
  }
  return buf;
}

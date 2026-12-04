import { describe, expect, it } from 'vitest';
import {
  CURSOR_OFFSET,
  clampToWorkArea,
  cornerPosition,
  cursorPosition,
  pickDisplay,
  placeOverlay,
  type DisplayInfo,
} from '../src/overlay-position';

const size = { width: 360, height: 120 };
const main: DisplayInfo = { workArea: { x: 0, y: 25, width: 1920, height: 1055 } };
const right: DisplayInfo = { workArea: { x: 1920, y: 0, width: 1280, height: 1024 } };
const left: DisplayInfo = { workArea: { x: -1440, y: -200, width: 1440, height: 900 } };

describe('cursorPosition', () => {
  it('sits below-right of the cursor', () => {
    expect(cursorPosition({ x: 500, y: 400 }, size, main.workArea)).toEqual({
      x: 500 + CURSOR_OFFSET,
      y: 400 + CURSOR_OFFSET,
    });
  });
  it('flips to the left when the right edge would be crossed', () => {
    const p = cursorPosition({ x: 1800, y: 400 }, size, main.workArea);
    expect(p.x).toBe(1800 - CURSOR_OFFSET - size.width);
    expect(p.x + size.width).toBeLessThanOrEqual(1920);
  });
  it('flips above the cursor at the bottom edge', () => {
    const p = cursorPosition({ x: 500, y: 1050 }, size, main.workArea);
    expect(p.y).toBe(1050 - CURSOR_OFFSET - size.height);
  });
  it('stays inside in the bottom-right corner', () => {
    const p = cursorPosition({ x: 1919, y: 1079 }, size, main.workArea);
    expect(p.x + size.width).toBeLessThanOrEqual(1920);
    expect(p.y + size.height).toBeLessThanOrEqual(1080);
  });
  it('respects the work area origin (menu bar / negative coordinates)', () => {
    const p = cursorPosition({ x: -1430, y: -190 }, size, left.workArea);
    expect(p.x).toBeGreaterThanOrEqual(-1440);
    expect(p.y).toBeGreaterThanOrEqual(-200);
  });
});

describe('clampToWorkArea', () => {
  it('clamps all four sides', () => {
    expect(clampToWorkArea({ x: -50, y: -50 }, size, main.workArea)).toEqual({ x: 0, y: 25 });
    expect(clampToWorkArea({ x: 5000, y: 5000 }, size, main.workArea)).toEqual({ x: 1560, y: 960 });
  });
  it('prefers the top-left when the overlay is larger than the area', () => {
    expect(clampToWorkArea({ x: 100, y: 100 }, size, { x: 10, y: 20, width: 100, height: 50 })).toEqual({ x: 10, y: 20 });
  });
});

describe('cornerPosition', () => {
  it('is top-right with margin', () => {
    expect(cornerPosition(size, main.workArea)).toEqual({ x: 1920 - 360 - 16, y: 25 + 16 });
  });
});

describe('pickDisplay', () => {
  it('finds the display containing the point', () => {
    expect(pickDisplay([main, right, left], { x: 2000, y: 10 }, main)).toBe(right);
    expect(pickDisplay([main, right, left], { x: -5, y: 100 }, main)).toBe(left);
  });
  it('uses the nearest display when the point is in a gap', () => {
    expect(pickDisplay([main, right], { x: 1919.5, y: 5000 }, main)).toBe(main);
    expect(pickDisplay([main, right], { x: 3300, y: 500 }, main)).toBe(right);
  });
  it('keeps a cursor in the dock strip on its own display when bounds are known', () => {
    // Dock on the left edge of the right display: outside its work area, but closer to the main work area.
    const a: DisplayInfo = { bounds: { x: 0, y: 0, width: 1920, height: 1080 }, workArea: { x: 0, y: 25, width: 1920, height: 1055 } };
    const b: DisplayInfo = { bounds: { x: 1920, y: 0, width: 1280, height: 1024 }, workArea: { x: 2000, y: 0, width: 1200, height: 1024 } };
    expect(pickDisplay([a, b], { x: 1930, y: 500 }, a)).toBe(b);
    // Without bounds the nearest work area wins, which is the old, wrong display.
    expect(pickDisplay([{ workArea: a.workArea }, { workArea: b.workArea }], { x: 1930, y: 500 }, a)).not.toBe(b);
  });
  it('falls back for an empty list', () => {
    expect(pickDisplay([], { x: 0, y: 0 }, main)).toBe(main);
  });
});

describe('placeOverlay', () => {
  it('follows the cursor onto the secondary display', () => {
    const p = placeOverlay({ mode: 'cursor', cursor: { x: 2500, y: 300 }, size, displays: [main, right], primary: main });
    expect(p).toEqual({ x: 2500 + CURSOR_OFFSET, y: 300 + CURSOR_OFFSET });
  });
  it('clamps at the right edge of the secondary display', () => {
    const p = placeOverlay({ mode: 'cursor', cursor: { x: 3199, y: 300 }, size, displays: [main, right], primary: main });
    expect(p.x + size.width).toBeLessThanOrEqual(3200);
    expect(p.x).toBeGreaterThanOrEqual(1920);
  });
  it('uses the primary corner in corner mode regardless of the cursor', () => {
    const p = placeOverlay({ mode: 'corner', cursor: { x: 2500, y: 300 }, size, displays: [main, right], primary: main });
    expect(p).toEqual(cornerPosition(size, main.workArea));
  });
});

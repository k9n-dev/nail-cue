/** Pure placement of the reminder overlay. No Electron imports, so it is unit-testable. */
export type OverlayPosition = 'cursor' | 'corner';
export const OVERLAY_POSITIONS: readonly OverlayPosition[] = ['cursor', 'corner'];
import type { Point } from './geometry';
export interface Size {
  width: number;
  height: number;
}
export interface Rect extends Point, Size {}
export interface DisplayInfo {
  /** Usable area without menu bar / taskbar, in the shared virtual desktop coordinates. */
  workArea: Rect;
  /**
   * Full display rectangle including menu bar and dock. Used to decide which display holds the
   * cursor: a cursor in the dock or menu bar strip lies outside the work area but still belongs
   * to this display, even if a neighbouring display's work area is closer.
   */
  bounds?: Rect;
}
/** Distance between the cursor tip and the overlay so the pointer never sits under the toast. */
export const CURSOR_OFFSET = 20;
export const CORNER_MARGIN = 16;
function contains(r: Rect, p: Point): boolean {
  return p.x >= r.x && p.x < r.x + r.width && p.y >= r.y && p.y < r.y + r.height;
}
function distanceSquared(r: Rect, p: Point): number {
  const dx = Math.max(r.x - p.x, 0, p.x - (r.x + r.width));
  const dy = Math.max(r.y - p.y, 0, p.y - (r.y + r.height));
  return dx * dx + dy * dy;
}
/** The display containing the point (by full bounds when known, else work area), else the nearest one. Falls back to `fallback` when the list is empty. */
export function pickDisplay<T extends DisplayInfo>(displays: readonly T[], point: Point, fallback: T): T {
  const hit =
    displays.find((d) => d.bounds !== undefined && contains(d.bounds, point)) ??
    displays.find((d) => contains(d.workArea, point));
  if (hit) return hit;
  let best = fallback;
  let bestDistance = Number.POSITIVE_INFINITY;
  for (const d of displays) {
    const dist = distanceSquared(d.workArea, point);
    if (dist < bestDistance) {
      best = d;
      bestDistance = dist;
    }
  }
  return best;
}
function clamp(v: number, min: number, max: number): number {
  // If the overlay is larger than the area, prefer showing its top-left corner.
  return Math.max(min, Math.min(v, Math.max(min, max)));
}
/** Keeps the whole overlay inside the work area. */
export function clampToWorkArea(pos: Point, size: Size, workArea: Rect): Point {
  return {
    x: Math.round(clamp(pos.x, workArea.x, workArea.x + workArea.width - size.width)),
    y: Math.round(clamp(pos.y, workArea.y, workArea.y + workArea.height - size.height)),
  };
}
/** Top-right corner of the work area. */
export function cornerPosition(size: Size, workArea: Rect): Point {
  return clampToWorkArea(
    { x: workArea.x + workArea.width - size.width - CORNER_MARGIN, y: workArea.y + CORNER_MARGIN },
    size,
    workArea,
  );
}
/**
 * Places the overlay just below-right of the cursor on the display that holds the cursor.
 * If it would not fit there it is flipped to the other side of the cursor, then clamped.
 */
export function cursorPosition(cursor: Point, size: Size, workArea: Rect): Point {
  const right = workArea.x + workArea.width;
  const bottom = workArea.y + workArea.height;
  let x = cursor.x + CURSOR_OFFSET;
  let y = cursor.y + CURSOR_OFFSET;
  if (x + size.width > right) x = cursor.x - CURSOR_OFFSET - size.width;
  if (y + size.height > bottom) y = cursor.y - CURSOR_OFFSET - size.height;
  return clampToWorkArea({ x, y }, size, workArea);
}
export interface PlacementInput<T extends DisplayInfo> {
  mode: OverlayPosition;
  cursor: Point;
  size: Size;
  displays: readonly T[];
  primary: T;
}
/** Chooses the display and the position for the given mode. */
export function placeOverlay<T extends DisplayInfo>(input: PlacementInput<T>): Point {
  if (input.mode === 'corner') return cornerPosition(input.size, input.primary.workArea);
  const display = pickDisplay(input.displays, input.cursor, input.primary);
  return cursorPosition(input.cursor, input.size, display.workArea);
}

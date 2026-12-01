/** Normalized image coordinates (0..1), as produced by MediaPipe landmarkers. */
export interface Landmark {
  x: number;
  y: number;
  z?: number;
}

export interface Point {
  x: number;
  y: number;
}

/** Euclidean distance in pixel units. `aspect` = width / height of the frame. */
export function pixelDistance(a: Point, b: Point, aspect: number): number {
  const dx = (a.x - b.x) * aspect;
  const dy = a.y - b.y;
  return Math.hypot(dx, dy);
}

export function midpoint(a: Point, b: Point): Point {
  return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
}

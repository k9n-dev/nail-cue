import { FaceLandmarker, HandLandmarker } from '@mediapipe/tasks-vision';
import type { Landmark } from '@nailcue/core';

const HAND_COLOR = '#BE8FFF';
const TIP_COLOR = '#FFFFFF';
const LIP_COLOR = '#FF8AA8';

/** Draws hand skeletons and the lip contour onto a canvas sized like the video. */
export function drawOverlay(
  ctx: CanvasRenderingContext2D,
  hands: readonly (readonly Landmark[])[],
  face: readonly Landmark[] | null,
): void {
  const { width: w, height: h } = ctx.canvas;
  ctx.clearRect(0, 0, w, h);
  ctx.lineWidth = 2;

  if (face) {
    ctx.strokeStyle = LIP_COLOR;
    for (const c of FaceLandmarker.FACE_LANDMARKS_LIPS) {
      const a = face[c.start];
      const b = face[c.end];
      if (a && b) line(ctx, a, b, w, h);
    }
  }

  for (const hand of hands) {
    ctx.strokeStyle = HAND_COLOR;
    for (const c of HandLandmarker.HAND_CONNECTIONS) {
      const a = hand[c.start];
      const b = hand[c.end];
      if (a && b) line(ctx, a, b, w, h);
    }
    hand.forEach((p, i) => {
      const tip = i === 4 || i === 8 || i === 12 || i === 16 || i === 20;
      ctx.fillStyle = tip ? TIP_COLOR : HAND_COLOR;
      ctx.beginPath();
      ctx.arc(p.x * w, p.y * h, tip ? 4 : 2.5, 0, Math.PI * 2);
      ctx.fill();
    });
  }
}

function line(ctx: CanvasRenderingContext2D, a: Landmark, b: Landmark, w: number, h: number): void {
  ctx.beginPath();
  ctx.moveTo(a.x * w, a.y * h);
  ctx.lineTo(b.x * w, b.y * h);
  ctx.stroke();
}

export function clearOverlay(ctx: CanvasRenderingContext2D): void {
  ctx.clearRect(0, 0, ctx.canvas.width, ctx.canvas.height);
}

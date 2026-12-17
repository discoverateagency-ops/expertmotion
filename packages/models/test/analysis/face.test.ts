// QA 2026-11-28: the prep measures the face centre (skin region in the upper frame) instead of guessing it.
import { describe, expect, it } from 'vitest';
import { faceCentreFromRgb, medianFace } from '../../src/analysis/face.js';

/** A grey frame with a skin-coloured ellipse (the face) and an optional skin box low in the frame (the hands). */
function frame(w: number, h: number, face: { cx: number; cy: number; rx: number; ry: number } | null, hands = false): Uint8Array {
  const out = new Uint8Array(w * h * 3);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const i = (y * w + x) * 3; let c = [200, 200, 205];
    if (face && ((x - face.cx) / face.rx) ** 2 + ((y - face.cy) / face.ry) ** 2 <= 1) c = [205, 150, 120];
    if (hands && y > h * 0.8 && x > w * 0.4 && x < w * 0.6) c = [205, 150, 120];
    out.set(c, i);
  }
  return out;
}

describe('faceCentreFromRgb / medianFace', () => {
  it('finds the centre of the skin region in the upper frame and ignores hands in the lap', () => {
    const f = faceCentreFromRgb(frame(72, 128, { cx: 32, cy: 44, rx: 10, ry: 13 }, true), 72, 128)!;
    expect(f.x).toBeCloseTo(32.5 / 72, 2); expect(f.y).toBeCloseTo(44.5 / 128, 2);
    expect(f.area).toBeGreaterThan(0.02);
  });
  it('no skin → null; the median of several frames skips the misses', () => {
    expect(faceCentreFromRgb(frame(72, 128, null), 72, 128)).toBeNull();
    expect(medianFace([{ x: 0.4, y: 0.3, area: 0.05 }, null, { x: 0.5, y: 0.34, area: 0.06 }, { x: 0.45, y: 0.32, area: 0.05 }])).toEqual({ x: 0.45, y: 0.32, area: 0.05 });
    expect(medianFace([null, null])).toBeNull();
  });
});

// Build kit S12: the graphics push-in at an absolute frame — the playing clip's graphicsZoom over the clip, snaps settle.
import { describe, expect, it } from 'vitest';
import { graphicsZoomAt } from '../src/transform.js';

describe('graphicsZoomAt', () => {
  const clips = [{}, { graphicsZoom: { from: 1, to: 1.05 } }, { graphicsZoom: { from: 1, to: 1.05, pops: [{ atMs: 1000, amount: 0.05, durationMs: 400 }] } }];
  const starts = [0, 90, 180], lengths = [90, 90, 90];
  it('1 outside a push-in; from → to across the clip', () => {
    expect(graphicsZoomAt(clips, starts, lengths, 10, 30)).toBe(1);
    expect(graphicsZoomAt(clips, starts, lengths, 90, 30)).toBe(1);
    expect(graphicsZoomAt(clips, starts, lengths, 179, 30)).toBe(1.05);
    expect(graphicsZoomAt(clips, starts, lengths, 135, 30)).toBeCloseTo(1.025, 2);
    expect(graphicsZoomAt(clips, starts, lengths, 400, 30)).toBe(1);
  });
  it('a snap on a key number adds up to +0.05 and settles within its length', () => {
    const at = 180 + 30;                                                                 // 1000 ms into the third clip
    const base = (f: number) => 1 + 0.05 * ((f - 180) / 89);
    expect(graphicsZoomAt(clips, starts, lengths, at, 30) - base(at)).toBeCloseTo(0.05, 2);
    expect(graphicsZoomAt(clips, starts, lengths, at + 13, 30)).toBeCloseTo(base(at + 13), 3);
  });
});

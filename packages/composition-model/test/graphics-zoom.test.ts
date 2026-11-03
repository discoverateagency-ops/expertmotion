// Build kit S12: Clip.graphicsZoom — the slow push-in of a scene's graphics (1.00 → 1.05 + snaps on key numbers), set with
// op:scene.add / op:clip.insert, kept by Duplicate, stored rounded, absent at the identity; a model round-trips with it.
import { describe, expect, it } from 'vitest';
import { applyOperations, CompositionModel, createEmptyModel, duplicationSteps } from '../src/index.js';
import { ctx, must, op } from './helpers.js';

describe('Clip.graphicsZoom (build kit S12)', () => {
  const scene = (gz?: unknown) => must(createEmptyModel('p', { autoRatio: false }), [op('op:scene.add', { durationMs: 4000, background: 'preset:background.solid', ...(gz ? { graphicsZoom: gz } : {}) }, { kind: 'sequence' })]);
  it('op:scene.add stores the push-in rounded, with its snaps sorted', () => {
    const m = scene({ from: 1, to: 1.050004, pops: [{ atMs: 2000, amount: 0.05 }, { atMs: 900, amount: 0.05, durationMs: 400 }] });
    expect(m.tracks.video[0]!.graphicsZoom).toEqual({ from: 1, to: 1.05, pops: [{ atMs: 900, amount: 0.05, durationMs: 400 }, { atMs: 2000, amount: 0.05 }] });
    expect(CompositionModel.parse(JSON.parse(JSON.stringify(m))).tracks.video[0]!.graphicsZoom).toEqual(m.tracks.video[0]!.graphicsZoom);
  });
  it('the identity (1 → 1, no snaps) stores nothing (no key in the clip)', () => {
    expect('graphicsZoom' in scene({ from: 1, to: 1 }).tracks.video[0]!).toBe(false);
    expect('graphicsZoom' in scene().tracks.video[0]!).toBe(false);
  });
  it('a bad value is refused (EM-2102) and Duplicate keeps the push-in', () => {
    const r = applyOperations(createEmptyModel('p', { autoRatio: false }), [op('op:scene.add', { durationMs: 4000, graphicsZoom: { from: 1, to: 99 } }, { kind: 'sequence' })], ctx());
    expect(r.ok).toBe(false);
    const m = scene({ from: 1, to: 1.05 });
    const dup = must(m, duplicationSteps(m, [{ kind: 'clip', id: m.tracks.video[0]!.id }]).map((s) => s.op));
    expect(dup.tracks.video.map((c) => c.graphicsZoom)).toEqual([{ from: 1, to: 1.05 }, { from: 1, to: 1.05 }]);
  });
});

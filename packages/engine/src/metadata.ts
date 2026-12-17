// React-free calculateMetadata shared by the Player (apps/ui) and the renderer (Root.tsx) — ADR-001 "one code path".
import { deriveFrameTiming } from '@expertmotion/composition-model';
import { resolveDimensions } from './formats.js';
import type { EngineInputProps } from './inputs.js';

/** Short side (px) of the draft preview composition. */
export const DRAFT_SHORT_SIDE = 540;
export interface EngineMetadata { width: number; height: number; fps: number; durationInFrames: number; props: EngineInputProps }
export function calculateMetadata({ props }: { props: EngineInputProps }): EngineMetadata {
  const s = props.model.settings;
  // Draft preview (PERFORMANCE.md §3): QA 2026-11-28 ("preview harus lancar bahkan di laptop kentang") — the Player draws the
  // composition at a 540 short side (a quarter of 1080p's pixels; the layout unit u scales with it), then fits it to its box;
  // exports always use the project resolution (no Trial Mode cap).
  const full = resolveDimensions(s.ratio, props.quality === 'draft' ? '720p' : s.resolution, s.customRatio);
  const k = props.quality === 'draft' ? DRAFT_SHORT_SIDE / Math.min(full.width, full.height) : 1;
  const even = (n: number) => Math.max(2, Math.round(n / 2) * 2);
  const { width, height } = k === 1 ? full : { width: even(full.width * k), height: even(full.height * k) };
  const f = deriveFrameTiming(props.model);
  return { width, height, fps: f.fps, durationInFrames: f.durationInFrames, props };
}

// preset:shape.kinetic (ADR-043) — 40 bouncy "non-footage" beats in five groups (morph, bounce, burst, rhythm, draw): a transition
// accent, a logo beat, something that moves while the voice-over lands. Each `kind` is a pure function of the loop phase
// (closed-form maths, a seeded hash instead of Math.random, no keyframes), so preview = render frame by frame and the loop closes on
// itself. Two ways to close: "periodic" kinds are continuous maths (state at phase 1 = state at phase 0); "envelope" kinds start from
// nothing and are wrapped in a group whose opacity is 0 at both ends. Colours come from the theme (accent2, text) unless `fill` /
// `stroke` / `accent` are given. Own implementation of motion ideas shown in a public "40 shape animations" showcase; no code was
// copied from it.
import React from 'react';
import { useCurrentFrame, useVideoConfig } from 'remotion';
import { KINETIC_KINDS, isKineticKind, kineticInfo } from '@expertmotion/catalogue';
import { useTheme } from '../theme.js';
import type { ShapeProps } from './shapes.js';

export { KINETIC_KINDS };
export type KineticKind = string;

const TAU = Math.PI * 2;
const num = (v: unknown, d: number) => (typeof v === 'number' && Number.isFinite(v) ? v : d);
const clamp01 = (x: number) => Math.min(1, Math.max(0, x));
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const r2 = (n: number) => Math.round(n * 100) / 100;
/** 0 → 1 between phases a and b (clamped). */
const seg = (ph: number, a: number, b: number) => clamp01((ph - a) / (b - a));
const tri = (ph: number) => 1 - Math.abs(2 * ph - 1);                  // 0 → 1 → 0 over the loop
const outQuad = (t: number) => 1 - (1 - t) * (1 - t);
const inQuad = (t: number) => t * t;
const outCubic = (t: number) => 1 - Math.pow(1 - t, 3);
const eio = (t: number) => -(Math.cos(Math.PI * t) - 1) / 2;           // ease in-out sine
const outBack = (t: number) => { const c1 = 1.70158, c3 = c1 + 1; return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2); };
const outElastic = (t: number) => (t <= 0 ? 0 : t >= 1 ? 1 : Math.pow(2, -10 * t) * Math.sin((t * 10 - 0.75) * (TAU / 3)) + 1);
/** A smooth 0 → 1 → 0 bump inside the window [a, a + w] (0 outside). */
const bump = (ph: number, a: number, w: number) => (ph <= a || ph >= a + w ? 0 : Math.pow(Math.sin((Math.PI * (ph - a)) / w), 2));
/** Deterministic 0…1 hash of an integer (confetti pieces); same value in preview and render. */
export const hash01 = (n: number): number => { const s = Math.sin(n * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); };

/** Loop phase 0…1 at `frame` for a loop of `loopMs`; the last frame equals the first, so the loop has no seam. */
export const loopPhase = (frame: number, fps: number, loopMs: number): number => {
  const n = Math.max(1, Math.round((loopMs / 1000) * fps));
  return (((frame % n) + n) % n) / n;
};

type Ctx = { s: number; ph: number; c1: string; c2: string; c3: string };
type Node = React.ReactNode;

// ───────────────────────────── geometry helpers ─────────────────────────────
type RFn = (theta: number) => number;
/** A closed polygon of `n` points at radius R·fn(θ) around (cx, cy). */
const polar = (fn: RFn, cx: number, cy: number, R: number, n = 72): string => {
  let d = '';
  for (let i = 0; i < n; i++) { const t = (i / n) * TAU; const r = R * fn(t); d += `${i ? 'L' : 'M'}${r2(cx + r * Math.cos(t))} ${r2(cy + r * Math.sin(t))} `; }
  return d + 'Z';
};
const circleR: RFn = () => 1;
const squareR: RFn = (t) => 0.8 / Math.max(Math.abs(Math.cos(t)), Math.abs(Math.sin(t)));
const polyR = (n: number): RFn => (t) => { const a = TAU / n; const u = ((((t + Math.PI / 2) % a) + a) % a) - a / 2; return Math.cos(Math.PI / n) / Math.cos(u) * 1.05; };
const starR: RFn = (t) => 0.64 + 0.36 * Math.cos(5 * (t + Math.PI / 2));
const heartPath = (cx: number, cy: number, size: number, n = 72): string => {
  let d = '';
  for (let i = 0; i < n; i++) { const t = (i / n) * TAU; const x = 16 * Math.pow(Math.sin(t), 3), y = -(13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t)); d += `${i ? 'L' : 'M'}${r2(cx + (x / 34) * size)} ${r2(cy + (y / 34) * size + size * 0.04)} `; }
  return d + 'Z';
};
/** An open polyline path through points. */
const poly = (pts: readonly (readonly [number, number])[]): string => pts.map((p, i) => `${i ? 'L' : 'M'}${r2(p[0])} ${r2(p[1])}`).join(' ');
/** The stroke window [tail, head] (0…1 of the path length) via pathLength=1 + dash; round caps vanish at head = tail. */
const win = (tail: number, head: number) => ({ pathLength: 1, strokeDasharray: `${r2(Math.max(0, head - tail) * 1000) / 1000} 2`, strokeDashoffset: r2(-tail * 1000) / 1000 });

// ───────────────────────────── MORPH ─────────────────────────────
function circleToSquare({ s, ph, c1, c2 }: Ctx): Node {
  const k = eio(tri(ph)), w = s * 0.42;
  return (<g transform={`rotate(${r2(90 * k)} ${s / 2} ${s / 2})`}>
    <rect x={s / 2 - w / 2} y={s / 2 - w / 2} width={w} height={w} rx={r2(lerp(w / 2, w * 0.1, k))} fill={c1} />
    <circle cx={s / 2} cy={s / 2} r={w * 0.08} fill={c2} />
  </g>);
}
function shapeCycle({ s, ph, c1 }: Ctx): Node {
  const fns = [circleR, squareR, polyR(3), starR], idx = ph * fns.length, i = Math.floor(idx) % fns.length, f = eio(seg(idx - Math.floor(idx), 0.4, 1));
  const a = fns[i]!, b = fns[(i + 1) % fns.length]!;
  return <path d={polar((t) => lerp(a(t), b(t), f), s / 2, s / 2, s * 0.24)} fill={c1} />;
}
function blobMorph({ s, ph, c1, c2 }: Ctx): Node {
  const p = TAU * ph;
  const blob = (amp: number) => (t: number) => 1 + amp * (0.14 * Math.sin(2 * t + p) + 0.1 * Math.sin(3 * t - 2 * p) + 0.06 * Math.sin(5 * t + 3 * p));
  return (<>
    <path d={polar(blob(1.3), s / 2, s / 2, s * 0.27)} fill={c2} opacity={0.35} />
    <path d={polar(blob(1), s / 2, s / 2, s * 0.22)} fill={c1} />
  </>);
}
function splitMerge({ s, ph, c1, c2 }: Ctx): Node {
  const k = eio(tri(ph)), d = k * s * 0.19, r = s * (0.17 - 0.045 * k);
  return (<>
    <circle cx={s / 2 - d} cy={s / 2} r={r} fill={c1} />
    <circle cx={s / 2 + d} cy={s / 2} r={r} fill={c2} />
  </>);
}
function paperFold({ s, ph, c1, c2 }: Ctx): Node {
  const k = eio(tri(ph)), w = s * 0.4, x0 = s / 2 - w / 2, y0 = s / 2 - w / 2;
  return (<>
    <rect x={x0} y={y0} width={w / 2} height={w} rx={s * 0.015} fill={c1} />
    <rect x={s / 2} y={y0} width={w / 2} height={w} rx={s * 0.015} fill={c2} transform={`translate(${s / 2} 0) scale(${r2(Math.cos(Math.PI * k))} 1) translate(${-s / 2} 0)`} />
  </>);
}
function starMorph({ s, ph, c1 }: Ctx): Node {
  const k = eio(tri(ph));
  return <path d={polar((t) => lerp(circleR(t) * 0.78, starR(t), k), s / 2, s / 2, s * 0.27)} fill={c1} transform={`rotate(${r2(72 * k)} ${s / 2} ${s / 2})`} />;
}
function cornerTwist({ s, ph, c1, c2, c3 }: Ctx): Node {
  const k = eio(tri(ph));
  return (<>{[0, 1, 2, 3].map((i) => {
    const w = s * (0.44 - i * 0.09), col = i % 3 === 0 ? c1 : i % 3 === 1 ? c2 : c3;
    return <rect key={i} x={s / 2 - w / 2} y={s / 2 - w / 2} width={w} height={w} rx={s * 0.02} fill="none" stroke={col} strokeWidth={s * 0.03} transform={`rotate(${r2(k * 90 * (i + 1) * 0.5)} ${s / 2} ${s / 2})`} />;
  })}</>);
}
function flipTiles({ s, ph, c1, c2 }: Ctx): Node {
  const n = 3, t = s * 0.2, g = s * 0.035, x0 = s / 2 - (n * t + (n - 1) * g) / 2;
  return (<>{Array.from({ length: n * n }, (_, i) => {
    const cx = i % n, cy = Math.floor(i / n), k = eio(clamp01(tri(ph) * 1.7 - (cx + cy) * 0.14));
    const sx = Math.abs(Math.cos(Math.PI * k)), px = x0 + cx * (t + g) + t / 2, py = x0 + cy * (t + g) + t / 2;
    return <rect key={i} x={r2(px - (t * sx) / 2)} y={r2(py - t / 2)} width={r2(t * sx)} height={t} rx={s * 0.02} fill={k > 0.5 ? c2 : c1} />;
  })}</>);
}

// ───────────────────────────── BOUNCE ─────────────────────────────
/** A ball dropping with a stretch on the fall and a squash on impact, a shadow that follows the height. */
function bounceDrop({ s, ph, c1, c3 }: Ctx): Node {
  const r = s * 0.14, ground = s * 0.86;
  let y: number, sx = 1, sy = 1;
  if (ph < 0.55) { const t = ph / 0.55; y = lerp(s * 0.12, ground - r, inQuad(t)); sy = 1 + 0.25 * t; sx = 1 - 0.12 * t; }
  else if (ph < 0.7) { const t = (ph - 0.55) / 0.15; y = ground - r; const q = Math.sin(Math.PI * t); sy = 1.25 - 0.55 * q - 0.25 * t; sx = 0.88 + 0.45 * q + 0.12 * t; }
  else { const t = (ph - 0.7) / 0.3; y = lerp(ground - r, s * 0.12, outQuad(t)); }
  const h = clamp01((ground - r - y) / (ground - r - s * 0.12));
  return (<>
    <ellipse cx={s / 2} cy={ground + r * 0.35} rx={r * (1.3 - 0.5 * h)} ry={r * 0.22} fill={c3} opacity={0.35 - 0.2 * h} />
    <ellipse cx={s / 2} cy={y} rx={r * sx} ry={r * sy} fill={c1} />
  </>);
}
function squashStretch({ s, ph, c1, c3 }: Ctx): Node {
  const r = s * 0.1, v = Math.abs(Math.sin(TAU * ph)), sx = 1 + 0.5 * v - 0.28 * Math.pow(1 - v, 4), x = s / 2 + Math.cos(TAU * ph) * s * 0.3;
  return (<>
    <rect x={s * 0.1} y={s * 0.64} width={s * 0.8} height={s * 0.012} rx={s * 0.006} fill={c3} opacity={0.4} />
    <ellipse cx={r2(x)} cy={s * 0.64 - r / sx} rx={r2(r * sx)} ry={r2(r / sx)} fill={c1} />
  </>);
}
function elasticPop({ s, ph, c1, c2 }: Ctx): Node {
  const k = outElastic(seg(ph, 0.02, 0.55)) * (1 - inQuad(seg(ph, 0.86, 1)));
  return (<>
    <circle cx={s / 2} cy={s / 2} r={r2(s * 0.19 * k)} fill={c1} />
    <circle cx={s / 2} cy={s / 2} r={r2(s * 0.29 * k)} fill="none" stroke={c2} strokeWidth={s * 0.015} opacity={clamp01(k) * 0.7} />
  </>);
}
/** Newton's cradle: five balls, the outer ones swing in turns. */
function newtonCradle({ s, ph, c1, c3 }: Ctx): Node {
  const n = 5, r = s * 0.06, top = s * 0.2, len = s * 0.36, max = 0.45, swing = Math.sin(TAU * ph);
  const left = Math.max(0, -swing) * max, right = Math.max(0, swing) * max;
  return (<>
    <rect x={s * 0.2} y={top - s * 0.02} width={s * 0.6} height={s * 0.02} rx={s * 0.01} fill={c3} />
    {Array.from({ length: n }, (_, i) => {
      const a = i === 0 ? -left : i === n - 1 ? right : 0, px = s / 2 + (i - (n - 1) / 2) * r * 2;
      const x2 = px + Math.sin(a) * len, y2 = top + Math.cos(a) * len;
      return <g key={i}><line x1={px} y1={top} x2={r2(x2)} y2={r2(y2)} stroke={c3} strokeWidth={s * 0.006} /><circle cx={r2(x2)} cy={r2(y2)} r={r} fill={c1} /></g>;
    })}
  </>);
}
/** A rounded square that wobbles like jelly: a damped sine on x / y scale with opposite phases. */
function jellyWobble({ s, ph, c1 }: Ctx): Node {
  const k = Math.exp(-4.2 * ph) * Math.sin(TAU * 3 * ph), sx = 1 + 0.32 * k, sy = 1 - 0.32 * k, w = s * 0.42;
  return <rect x={r2(s / 2 - (w * sx) / 2)} y={r2(s / 2 - (w * sy) / 2 + (w * (1 - sy)) / 2)} width={r2(w * sx)} height={r2(w * sy)} rx={w * 0.26} fill={c1} transform={`rotate(${r2(6 * k)} ${s / 2} ${s / 2})`} />;
}
function spinSnap({ s, ph, c1, c2 }: Ctx): Node {
  const a = outBack(seg(ph, 0.02, 0.42)), b = outBack(seg(ph, 0.52, 0.92)), rot = 90 * (a - b), w = s * 0.36;
  return <rect x={s / 2 - w / 2} y={s / 2 - w / 2} width={w} height={w} rx={w * 0.2} fill={a - b > 0.5 ? c2 : c1} transform={`rotate(${r2(rot)} ${s / 2} ${s / 2})`} />;
}
function slideThrough({ s, ph, c1, c2 }: Ctx): Node {
  if (ph < 0.05 || ph > 0.95) return <g />;                              // off stage at both ends of the loop
  const u = eio(seg(ph, 0.05, 0.95)), x = lerp(-0.3 * s, 1.3 * s, u), st = 1 + 0.9 * Math.sin(Math.PI * u), w = s * 0.2 * st, h = s * 0.13 / Math.sqrt(st);
  return (<g clipPath="url(#em-kin-clip)">
    <clipPath id="em-kin-clip"><rect x={0} y={0} width={s} height={s} /></clipPath>
    <rect x={r2(x - w * 1.5)} y={r2(s / 2 - h / 4)} width={r2(w)} height={r2(h / 2)} rx={h / 4} fill={c2} opacity={0.4} />
    <rect x={r2(x - w / 2)} y={r2(s / 2 - h / 2)} width={r2(w)} height={r2(h)} rx={r2(h / 2)} fill={c1} />
  </g>);
}
function heartbeat({ s, ph, c1, c2 }: Ctx): Node {
  const b = 0.16 * bump(ph, 0.05, 0.2) + 0.11 * bump(ph, 0.3, 0.2), sc = 1 + b;
  return (<>
    <circle cx={s / 2} cy={s / 2} r={r2(s * (0.26 + 0.1 * (bump(ph, 0.05, 0.3) + bump(ph, 0.3, 0.3))))} fill="none" stroke={c2} strokeWidth={s * 0.012} opacity={r2(0.55 * (bump(ph, 0.05, 0.3) + bump(ph, 0.3, 0.3)))} />
    <path d={heartPath(s / 2, s / 2, s * 0.5)} fill={c1} transform={`translate(${s / 2} ${s / 2}) scale(${r2(sc)}) translate(${-s / 2} ${-s / 2})`} />
  </>);
}

// ───────────────────────────── BURST ─────────────────────────────
function confettiBurst({ s, ph, c1, c2, c3 }: Ctx): Node {
  const cols = [c1, c2, c3], t = Math.min(1, ph / 0.85), fade = ph < 0.85 ? 1 : 1 - (ph - 0.85) / 0.15;
  return (<g opacity={r2(fade * 1000) / 1000}>{Array.from({ length: 28 }, (_, i) => {
    const ang = hash01(i + 1) * TAU, sp = 0.18 + hash01(i + 41) * 0.3, size = s * (0.02 + hash01(i + 81) * 0.025), e = outQuad(t);
    const x = s / 2 + Math.cos(ang) * sp * s * e, y = s / 2 + Math.sin(ang) * sp * s * e + s * 0.35 * t * t;
    return <rect key={i} x={-size} y={-size / 2} width={size * 2} height={size} rx={size * 0.25} fill={cols[i % 3]} transform={`translate(${r2(x)} ${r2(y)}) rotate(${r2(hash01(i + 121) * 360 + 540 * t * (i % 2 ? 1 : -1))})`} />;
  })}</g>);
}
function shapeExplosion({ s, ph, c1, c2, c3 }: Ctx): Node {
  const cols = [c1, c2, c3], t = seg(ph, 0.04, 0.85), e = outCubic(t), n = 14;
  return (<>
    <circle cx={s / 2} cy={s / 2} r={r2(s * 0.3 * outCubic(seg(ph, 0.04, 0.22)))} fill={c2} opacity={r2(1 - seg(ph, 0.04, 0.22))} />
    {Array.from({ length: n }, (_, i) => {
      const ang = (i / n) * TAU + hash01(i + 5) * 0.3, dist = (0.16 + 0.26 * hash01(i + 17)) * s * e, size = s * 0.05 * (1 - 0.55 * t), x = s / 2 + Math.cos(ang) * dist, y = s / 2 + Math.sin(ang) * dist;
      const rot = r2(360 * t * (i % 2 ? 1 : -1)), tr = `translate(${r2(x)} ${r2(y)}) rotate(${rot})`;
      return <g key={i} transform={tr} opacity={r2(1 - inQuad(seg(ph, 0.6, 0.9)))}>{i % 3 === 0 ? <circle r={size} fill={cols[i % 3]} /> : i % 3 === 1 ? <rect x={-size} y={-size} width={size * 2} height={size * 2} rx={size * 0.2} fill={cols[i % 3]} /> : <path d={polar(polyR(3), 0, 0, size * 1.2, 3)} fill={cols[i % 3]} />}</g>;
    })}
  </>);
}
function firework({ s, ph, c1, c2, c3 }: Ctx): Node {
  const rocket = outQuad(seg(ph, 0.02, 0.28)), head = outCubic(seg(ph, 0.28, 0.72)), tail = outCubic(seg(ph, 0.4, 0.9)), R = s * 0.34, n = 16, fade = 1 - seg(ph, 0.78, 0.97);
  return (<>
    {ph < 0.3 && <line x1={s / 2} y1={r2(lerp(s * 0.95, s * 0.52, rocket))} x2={s / 2} y2={r2(lerp(s * 0.98, s * 0.56, rocket))} stroke={c3} strokeWidth={s * 0.02} strokeLinecap="round" />}
    {ph >= 0.28 && <g opacity={r2(fade * 1000) / 1000}>{Array.from({ length: n }, (_, i) => {
      const a = (i / n) * TAU, g = s * 0.07 * inQuad(seg(ph, 0.4, 1));
      const x1 = s / 2 + Math.cos(a) * R * tail, y1 = s * 0.5 + Math.sin(a) * R * tail + g, x2 = s / 2 + Math.cos(a) * R * head, y2 = s * 0.5 + Math.sin(a) * R * head + g;
      return <line key={i} x1={r2(x1)} y1={r2(y1)} x2={r2(x2)} y2={r2(y2)} stroke={i % 2 ? c1 : c2} strokeWidth={s * 0.022} strokeLinecap="round" />;
    })}</g>}
  </>);
}
function bubblePop({ s, ph, c1, c2 }: Ctx): Node {
  const grow = outBack(seg(ph, 0.02, 0.5)), pop = seg(ph, 0.55, 0.95), wob = 1 + 0.05 * Math.sin(TAU * 4 * ph) * (1 - seg(ph, 0.4, 0.55));
  return (<>
    {ph < 0.55 && <><circle cx={s / 2} cy={s / 2} r={r2(s * 0.2 * grow * wob)} fill={c1} opacity={0.85} /><circle cx={r2(s / 2 - s * 0.06 * grow)} cy={r2(s / 2 - s * 0.07 * grow)} r={r2(s * 0.035 * grow)} fill="#FFFFFF" opacity={0.7} /></>}
    {ph >= 0.55 && <>
      <circle cx={s / 2} cy={s / 2} r={r2(s * (0.2 + 0.2 * outCubic(pop)))} fill="none" stroke={c1} strokeWidth={r2(s * 0.03 * (1 - pop) + 0.5)} opacity={r2(1 - pop)} />
      {Array.from({ length: 8 }, (_, i) => { const a = (i / 8) * TAU, d = s * (0.2 + 0.22 * outCubic(pop)); return <circle key={i} cx={r2(s / 2 + Math.cos(a) * d)} cy={r2(s / 2 + Math.sin(a) * d)} r={r2(s * 0.022 * (1 - pop) + 0.2)} fill={c2} opacity={r2(1 - pop)} />; })}
    </>}
  </>);
}
function shockwave({ s, ph, c1, c2 }: Ctx): Node {
  return (<>
    <circle cx={s / 2} cy={s / 2} r={s * 0.04} fill={c2} />
    {[0, 1 / 3, 2 / 3].map((o, i) => { const t = (ph + o) % 1; return <circle key={i} cx={s / 2} cy={s / 2} r={r2(s * (0.05 + 0.42 * outQuad(t)))} fill="none" stroke={c1} strokeWidth={r2(s * 0.03 * (1 - t) + 1)} opacity={r2((1 - t) * Math.min(1, t / 0.1) * 1000) / 1000} />; })}
  </>);
}
function radialFan({ s, ph, c1, c2 }: Ctx): Node {
  const n = 8;
  return (<>{Array.from({ length: n }, (_, i) => {
    const len = s * (0.12 + 0.3 * (0.5 + 0.5 * Math.sin(TAU * (ph - i / n)))), a0 = (i / n) * TAU - 0.22, a1 = (i / n) * TAU + 0.22;
    const d = `M${s / 2} ${s / 2} L${r2(s / 2 + Math.cos(a0) * len)} ${r2(s / 2 + Math.sin(a0) * len)} A${r2(len)} ${r2(len)} 0 0 1 ${r2(s / 2 + Math.cos(a1) * len)} ${r2(s / 2 + Math.sin(a1) * len)} Z`;
    return <path key={i} d={d} fill={i % 2 ? c2 : c1} />;
  })}</>);
}
function particleOrbit({ s, ph, c1, c2, c3 }: Ctx): Node {
  return (<>
    <circle cx={s / 2} cy={s / 2} r={s * 0.045} fill={c2} />
    {[0, 1, 2].map((j) => {
      const R = s * (0.14 + 0.1 * j), cnt = 2 + j * 2, dir = j % 2 ? -1 : 1;
      return <g key={j}><circle cx={s / 2} cy={s / 2} r={R} fill="none" stroke={c3} strokeWidth={s * 0.004} opacity={0.25} />
        {Array.from({ length: cnt }, (_, i) => { const a = TAU * (dir * ph * (j + 1) + i / cnt); return <circle key={i} cx={r2(s / 2 + Math.cos(a) * R)} cy={r2(s / 2 + Math.sin(a) * R)} r={s * 0.03} fill={j === 1 ? c2 : c1} />; })}</g>;
    })}
  </>);
}
function spiralOut({ s, ph, c1, c2 }: Ctx): Node {
  const n = 24;
  return (<>{Array.from({ length: n }, (_, i) => {
    const t = (ph + i / n) % 1, r = t * s * 0.46, a = TAU * 2.2 * t + (i % 2) * 0.0, op = r2((1 - t * t) * Math.min(1, t / 0.12) * 1000) / 1000;
    return <circle key={i} cx={r2(s / 2 + Math.cos(a) * r)} cy={r2(s / 2 + Math.sin(a) * r)} r={r2(s * 0.045 * (1 - 0.4 * t))} fill={i % 3 === 0 ? c2 : c1} opacity={op} />;
  })}</>);
}

// ───────────────────────────── RHYTHM ─────────────────────────────
function dominoFall({ s, ph, c1, c2 }: Ctx): Node {
  const n = 9, w = s * 0.05, h = s * 0.2, base = s * 0.7;
  return (<>
    <rect x={s * 0.08} y={base} width={s * 0.84} height={s * 0.012} rx={s * 0.006} fill={c2} opacity={0.4} />
    {Array.from({ length: n }, (_, i) => {
      const k = eio(seg(ph, 0.04 * i, 0.04 * i + 0.15)) - eio(seg(ph, 0.5 + 0.04 * i, 0.65 + 0.04 * i)), x = s * 0.1 + i * s * 0.075;
      return <rect key={i} x={r2(x)} y={base - h} width={w} height={h} rx={w * 0.2} fill={i % 2 ? c2 : c1} transform={`rotate(${r2(74 * k)} ${r2(x + w)} ${base})`} />;
    })}
  </>);
}
function waveDots({ s, ph, c1, c2 }: Ctx): Node {
  const n = 9;
  return (<>{Array.from({ length: n }, (_, i) => {
    const w = Math.sin(TAU * (ph - i / n));
    return <circle key={i} cx={r2(s * 0.12 + i * s * 0.095)} cy={r2(s / 2 + w * s * 0.14)} r={r2(s * 0.036 * (1 + 0.25 * w))} fill={i % 2 ? c2 : c1} />;
  })}</>);
}
function gridCascade({ s, ph, c1, c2 }: Ctx): Node {
  const n = 5, g = s * 0.14, x0 = s / 2 - ((n - 1) * g) / 2;
  return (<>{Array.from({ length: n * n }, (_, i) => {
    const cx = i % n, cy = Math.floor(i / n), v = 0.5 + 0.5 * Math.sin(TAU * (ph - (cx + cy) / 10));
    return <circle key={i} cx={r2(x0 + cx * g)} cy={r2(x0 + cy * g)} r={r2(s * 0.05 * (0.3 + 0.7 * v))} fill={v > 0.8 ? c2 : c1} />;
  })}</>);
}
function equalizer({ s, ph, c1, c2 }: Ctx): Node {
  const n = 7, bw = s * 0.07, gap = bw * 0.7, total = n * bw + (n - 1) * gap;
  return (<>{Array.from({ length: n }, (_, i) => {
    const cycles = 1 + ((i * 3) % 4), v = 0.2 + 0.8 * (0.5 + 0.5 * Math.sin(TAU * cycles * ph + i * 1.7)), h = s * 0.5 * v;
    return <rect key={i} x={r2(s / 2 - total / 2 + i * (bw + gap))} y={r2(s * 0.75 - h)} width={bw} height={r2(h)} rx={bw / 2} fill={i % 3 === 1 ? c2 : c1} />;
  })}</>);
}
function shapeParade({ s, ph, c1, c2, c3 }: Ctx): Node {
  const z = s * 0.075, base = s * 0.62, hop = (i: number) => bump(ph, i / 3, 0.3);
  const y = (i: number) => base - hop(i) * s * 0.22;
  return (<>
    <rect x={s * 0.1} y={base + z} width={s * 0.8} height={s * 0.012} rx={s * 0.006} fill={c3} opacity={0.35} />
    <circle cx={s * 0.25} cy={r2(y(0))} r={z} fill={c1} />
    <rect x={s * 0.5 - z} y={r2(y(1) - z)} width={z * 2} height={z * 2} rx={z * 0.2} fill={c2} transform={`rotate(${r2(90 * hop(1))} ${s * 0.5} ${r2(y(1))})`} />
    <path d={polar(polyR(3), s * 0.75, y(2) + z * 0.1, z * 1.45, 3)} fill={c3} />
  </>);
}
function stackUp({ s, ph, c1, c2 }: Ctx): Node {
  const n = 5, h = s * 0.085, w = s * 0.36, ground = s * 0.82;
  return (<g opacity={r2((1 - seg(ph, 0.9, 1)) * 1000) / 1000}>{Array.from({ length: n }, (_, i) => {
    const t0 = 0.06 + 0.15 * i, k = seg(ph, t0, t0 + 0.12), yT = ground - (i + 1) * (h + s * 0.008), y = lerp(yT - s * 0.5, yT, k < 1 ? inQuad(k) : 1);
    return <rect key={i} x={r2(s / 2 - w / 2)} y={r2(y)} width={w} height={h} rx={h * 0.25} fill={i % 2 ? c2 : c1} opacity={r2(seg(ph, t0, t0 + 0.03) * 1000) / 1000} />;
  })}</g>);
}
function stairHop({ s, ph, c1, c2 }: Ctx): Node {
  const stepW = s * 0.2, x0 = s * 0.1, yBase = s * 0.82, stepH = s * 0.1, r = s * 0.05;
  const pos = (i: number): [number, number] => [x0 + stepW * i + stepW / 2, yBase - stepH * (i + 1) - r];
  const u = seg(ph, 0.06, 0.8) * 3, i = Math.min(2, Math.floor(u)), f = u - i, a = pos(i), b = pos(i + 1);
  const x = lerp(a[0], b[0], f), y = lerp(a[1], b[1], f) - Math.sin(Math.PI * f) * s * 0.16, air = Math.sin(Math.PI * f), sx = 1 - 0.12 * air, sy = 1 + 0.15 * air;
  return (<>
    {[0, 1, 2, 3].map((j) => <rect key={j} x={r2(x0 + stepW * j)} y={r2(yBase - stepH * (j + 1))} width={stepW} height={r2(stepH * (j + 1))} fill={c2} opacity={0.5} />)}
    <ellipse cx={r2(x)} cy={r2(y)} rx={r2(r * sx)} ry={r2(r * sy)} fill={c1} />
  </>);
}
function loaderDots({ s, ph, c1 }: Ctx): Node {
  const r = s * 0.06;
  return (<>{[0, 1, 2].map((i) => {
    const t = (ph - i * 0.14 + 1) % 1, up = t < 0.4 ? Math.sin(Math.PI * (t / 0.4)) : 0;
    return <circle key={i} cx={r2(s / 2 + (i - 1) * r * 3.2)} cy={r2(s / 2 - up * s * 0.16)} r={r2(r * (1 + 0.15 * up))} fill={c1} />;
  })}</>);
}

// ───────────────────────────── DRAW ─────────────────────────────
const strokeProps = (s: number, col: string, w = 0.045) => ({ fill: 'none', stroke: col, strokeWidth: s * w, strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const });
function squiggleDraw({ s, ph, c1, c2 }: Ctx): Node {
  const pts = Array.from({ length: 49 }, (_, i): [number, number] => [s * 0.1 + (i / 48) * s * 0.8, s / 2 + Math.sin((i / 48) * TAU * 2.5) * s * 0.12]);
  const head = eio(seg(ph, 0.05, 0.6)), tail = eio(seg(ph, 0.62, 0.95));
  return (<>
    <path d={poly(pts)} {...strokeProps(s, c2, 0.03)} opacity={0.18} />
    <path d={poly(pts)} {...strokeProps(s, c1)} {...win(tail, head)} />
  </>);
}
function circleDraw({ s, ph, c1, c2 }: Ctx): Node {
  const head = eio(seg(ph, 0.05, 0.55)), tail = eio(seg(ph, 0.55, 0.95)), r = s * 0.3;
  const d = `M${s / 2} ${s / 2 - r} A${r} ${r} 0 1 1 ${s / 2 - 0.001} ${s / 2 - r}`;
  return (<>
    <circle cx={s / 2} cy={s / 2} r={r} {...strokeProps(s, c2, 0.025)} opacity={0.18} />
    <path d={d} {...strokeProps(s, c1, 0.05)} {...win(tail, head)} />
  </>);
}
function checkDraw({ s, ph, c1, c2 }: Ctx): Node {
  const r = s * 0.3, circ = TAU * r, a = eio(clamp01(ph / 0.45)), b = outQuad(clamp01((ph - 0.4) / 0.25)), out = clamp01((ph - 0.9) / 0.1), pop = 1 + 0.08 * Math.sin(Math.PI * clamp01((ph - 0.62) / 0.15));
  const cp = `M ${s * 0.36} ${s * 0.52} L ${s * 0.47} ${s * 0.63} L ${s * 0.66} ${s * 0.4}`, cl = Math.hypot(s * 0.11, s * 0.11) + Math.hypot(s * 0.19, s * 0.23);
  return (<g opacity={r2((1 - out) * 1000) / 1000} transform={`translate(${s / 2} ${s / 2}) scale(${r2(pop)}) translate(${-s / 2} ${-s / 2})`}>
    <circle cx={s / 2} cy={s / 2} r={r} {...strokeProps(s, c1)} strokeDasharray={circ} strokeDashoffset={r2(circ * (1 - a))} transform={`rotate(-90 ${s / 2} ${s / 2})`} />
    <path d={cp} {...strokeProps(s, c2, 0.06)} strokeDasharray={cl} strokeDashoffset={r2(cl * (1 - b))} />
  </g>);
}
function underlineSwipe({ s, ph, c1, c3 }: Ctx): Node {
  const head = outCubic(seg(ph, 0.1, 0.42)), tail = outCubic(seg(ph, 0.62, 0.94)), x0 = s * 0.12, W = s * 0.76;
  return (<>
    {[0.3, 0.42].map((y, i) => <rect key={i} x={x0} y={s * y} width={W * (i ? 0.62 : 1)} height={s * 0.045} rx={s * 0.022} fill={c3} opacity={0.22} />)}
    <rect x={r2(x0 + tail * W)} y={s * 0.6} width={r2(Math.max(0, (head - tail) * W))} height={s * 0.055} rx={s * 0.027} fill={c1} />
  </>);
}
function arrowDraw({ s, ph, c1 }: Ctx): Node {
  const P = (t: number): [number, number] => { const a: [number, number] = [s * 0.15, s * 0.72], c: [number, number] = [s * 0.5, s * 0.08], b: [number, number] = [s * 0.85, s * 0.6]; return [(1 - t) * (1 - t) * a[0] + 2 * (1 - t) * t * c[0] + t * t * b[0], (1 - t) * (1 - t) * a[1] + 2 * (1 - t) * t * c[1] + t * t * b[1]]; };
  const pts = Array.from({ length: 33 }, (_, i) => P(i / 32)), head = eio(seg(ph, 0.06, 0.5)), tail = eio(seg(ph, 0.7, 0.96));
  const end = P(1), ang = Math.atan2(s * 0.6 - s * 0.08, s * 0.85 - s * 0.5), hd = s * 0.1, hk = outBack(seg(ph, 0.46, 0.62)) * (1 - seg(ph, 0.8, 0.96));
  const wing = (sgn: number) => `M${r2(end[0])} ${r2(end[1])} L${r2(end[0] - Math.cos(ang + sgn * 0.5) * hd * hk)} ${r2(end[1] - Math.sin(ang + sgn * 0.5) * hd * hk)}`;
  return (<>
    <path d={poly(pts)} {...strokeProps(s, c1, 0.045)} {...win(tail, head)} />
    <path d={`${wing(1)} ${wing(-1)}`} {...strokeProps(s, c1, 0.045)} />
  </>);
}
function spirograph({ s, ph, c1, c2 }: Ctx): Node {
  const Rr = 5, r = 3, d = 5, pts = Array.from({ length: 241 }, (_, i): [number, number] => { const t = (i / 240) * TAU * 3; return [Math.cos(t) * (Rr - r) + d * Math.cos(((Rr - r) / r) * t), Math.sin(t) * (Rr - r) - d * Math.sin(((Rr - r) / r) * t)]; });
  const sc = (s * 0.42) / 9, path = poly(pts.map((p): [number, number] => [s / 2 + p[0] * sc, s / 2 + p[1] * sc])), head = eio(seg(ph, 0.04, 0.7)), tail = eio(seg(ph, 0.72, 0.97));
  return (<>
    <path d={path} {...strokeProps(s, c2, 0.012)} {...win(tail, head)} opacity={0.6} transform={`rotate(${r2(20 * ph)} ${s / 2} ${s / 2})`} />
    <path d={path} {...strokeProps(s, c1, 0.016)} {...win(tail, head)} />
  </>);
}
/** A point at arc-length fraction u (0…1, clockwise from the top middle) on a rounded square of half-size a and corner radius rr centred in s. */
function roundSquarePoint(s: number, u: number): [number, number] {
  const a = s * 0.3, rr = s * 0.12, st = 2 * (a - rr), arc = (Math.PI / 2) * rr, per = 4 * st + 4 * arc;
  let d = ((((u % 1) + 1) % 1) * per + st / 2) % per;                  // u = 0 is the middle of the top edge
  const cx = s / 2, cy = s / 2, k = a - rr;
  const corner: [number, number][] = [[1, -1], [1, 1], [-1, 1], [-1, -1]];
  const dirs: [number, number][] = [[1, 0], [0, 1], [-1, 0], [0, -1]];
  const start: [number, number][] = [[-k, -a], [a, -k], [k, a], [-a, k]];
  for (let i = 0; i < 4; i++) {
    if (d <= st) return [cx + start[i]![0] + dirs[i]![0] * d, cy + start[i]![1] + dirs[i]![1] * d];
    d -= st;
    if (d <= arc) { const ang = (d / rr) + (i - 1) * (Math.PI / 2), c = corner[i]!; return [cx + c[0] * k + Math.cos(ang) * rr, cy + c[1] * k + Math.sin(ang) * rr]; }
    d -= arc;
  }
  return [cx, cy - a];
}
function pathFollow({ s, ph, c1, c2, c3 }: Ctx): Node {
  const ring = Array.from({ length: 121 }, (_, i) => roundSquarePoint(s, i / 120));
  return (<>
    <path d={`${poly(ring)} Z`} {...strokeProps(s, c3, 0.012)} opacity={0.3} />
    {Array.from({ length: 9 }, (_, k) => { const p = roundSquarePoint(s, ph - k * 0.012), rr = s * 0.04 * (1 - k * 0.09); return <circle key={k} cx={r2(p[0])} cy={r2(p[1])} r={r2(rr)} fill={k === 0 ? c1 : c2} opacity={r2((1 - k / 9) * 100) / 100} />; })}
  </>);
}
function infinityDraw({ s, ph, c1, c2 }: Ctx): Node {
  const pts = Array.from({ length: 121 }, (_, i): [number, number] => { const t = (i / 120) * TAU, d = 1 + Math.sin(t) * Math.sin(t); return [s / 2 + ((Math.cos(t) / d) * s * 0.38), s / 2 + ((Math.sin(t) * Math.cos(t)) / d) * s * 0.38 * 1.3]; });
  const path = poly(pts), head = eio(seg(ph, 0.05, 0.55)), tail = eio(seg(ph, 0.5, 0.95));
  return (<>
    <path d={path} {...strokeProps(s, c2, 0.025)} opacity={0.18} />
    <path d={path} {...strokeProps(s, c1, 0.05)} {...win(tail, head)} />
  </>);
}

interface KindDef { readonly fn: (c: Ctx) => Node; /** true = starts from nothing: wrapped in a group whose opacity is 0 at both ends of the loop (no pop at the seam). */ readonly env?: boolean }
const KINDS: Record<string, KindDef> = {
  'circle-to-square': { fn: circleToSquare }, 'shape-cycle': { fn: shapeCycle }, 'blob-morph': { fn: blobMorph }, 'split-merge': { fn: splitMerge },
  'paper-fold': { fn: paperFold }, 'star-morph': { fn: starMorph }, 'corner-twist': { fn: cornerTwist }, 'flip-tiles': { fn: flipTiles },
  'bounce-drop': { fn: bounceDrop }, 'squash-stretch': { fn: squashStretch }, 'elastic-pop': { fn: elasticPop }, 'newton-cradle': { fn: newtonCradle },
  'jelly-wobble': { fn: jellyWobble }, 'spin-snap': { fn: spinSnap }, 'slide-through': { fn: slideThrough }, heartbeat: { fn: heartbeat },
  'confetti-burst': { fn: confettiBurst, env: true }, 'shape-explosion': { fn: shapeExplosion, env: true }, firework: { fn: firework, env: true }, 'bubble-pop': { fn: bubblePop, env: true },
  shockwave: { fn: shockwave }, 'radial-fan': { fn: radialFan }, 'particle-orbit': { fn: particleOrbit }, 'spiral-out': { fn: spiralOut },
  'domino-fall': { fn: dominoFall }, 'wave-dots': { fn: waveDots }, 'grid-cascade': { fn: gridCascade }, equalizer: { fn: equalizer },
  'shape-parade': { fn: shapeParade }, 'stack-up': { fn: stackUp }, 'stair-hop': { fn: stairHop, env: true }, 'loader-dots': { fn: loaderDots },
  'squiggle-draw': { fn: squiggleDraw, env: true }, 'circle-draw': { fn: circleDraw, env: true }, 'check-draw': { fn: checkDraw, env: true }, 'underline-swipe': { fn: underlineSwipe, env: true },
  'arrow-draw': { fn: arrowDraw, env: true }, spirograph: { fn: spirograph, env: true }, 'path-follow': { fn: pathFollow }, 'infinity-draw': { fn: infinityDraw, env: true },
};
/** loops = false: the phase a one-pass beat holds at (the finished drawing); absent = the end of the pass. */
const HOLD: Record<string, number> = { 'squiggle-draw': 0.6, 'circle-draw': 0.55, 'check-draw': 0.7, 'underline-swipe': 0.55, 'arrow-draw': 0.66, spirograph: 0.7, 'infinity-draw': 0.5, 'stair-hop': 0.8 };
/** Seam envelope: 0 at both ends of the loop, 1 in between (4 % ramps). */
const envelope = (ph: number) => clamp01(Math.min(ph / 0.04, (1 - ph) / 0.04));

/** The beat as SVG children at phase `ph` in an s × s box (pure; the seam test and the component both use it). */
export function kineticFrame(kind: string, ph: number, colours: { c1: string; c2: string; c3: string }, s = 100): React.ReactNode {
  const def = KINDS[kind] ?? KINDS['bounce-drop']!;
  const node = def.fn({ s, ph, ...colours });
  return def.env ? <g opacity={r2(envelope(ph) * 1000) / 1000}>{node}</g> : node;
}

/** preset:shape.kinetic — `kind` picks the motion, `loopMs` the loop length (default: the beat's own), `loops` = false plays one pass then holds the last frame. */
export const Kinetic: React.FC<ShapeProps> = (p) => {
  const frame = useCurrentFrame(); const { fps } = useVideoConfig(); const t = useTheme();
  const kind = isKineticKind(p.params['kind']) ? p.params['kind'] : 'bounce-drop';
  const loopMs = Math.max(300, num(p.params['loopMs'], kineticInfo(kind)?.loopMs ?? 2000));
  const n = Math.max(1, Math.round((loopMs / 1000) * fps));
  const looping = p.params['loops'] !== false;
  const ph = looping ? loopPhase(frame, fps, loopMs) : Math.min(HOLD[kind] ?? 1 - 1e-6, frame / n);
  const s = Math.min(p.w, p.h);
  const accent = typeof p.params['accent'] === 'string' ? (p.params['accent'] as string) : t.accent2;
  return (
    <svg data-em-kinetic={kind} data-em-phase={ph.toFixed(4)} width={p.w} height={p.h} viewBox={`0 0 ${s} ${s}`} preserveAspectRatio="xMidYMid meet" style={{ overflow: 'visible', display: 'block' }}>
      {kineticFrame(kind, ph, { c1: p.fill, c2: accent, c3: p.stroke ?? t.text }, s)}
    </svg>
  );
};

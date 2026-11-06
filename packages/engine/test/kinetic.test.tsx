// @vitest-environment jsdom
// ADR-043: preset:shape.kinetic — 40 bouncy beats. Pure helpers, a REAL seam test for every kind (phase 0 vs the instant before
// phase 1, after hiding faded elements), motion / visibility / determinism / colour tests, and the real timeline for a few kinds.
import { describe, expect, it, afterEach } from 'vitest';
import React, { act } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { createRoot, type Root } from 'react-dom/client';
import { Thumbnail } from '@remotion/player';
import { applyOperations, createEmptyModel, type CompositionModelT, type OperationT } from '@expertmotion/composition-model';
import { KINETIC_CATALOGUE, KINETIC_GROUPS, validateParams, getPreset } from '@expertmotion/catalogue';
import { ExpertmotionTimeline, EMPTY_INPUT, KINETIC_KINDS, kineticFrame, loopPhase, hash01, type EngineInputProps } from '../src/index.js';

(globalThis as Record<string, unknown>)['IS_REACT_ACT_ENVIRONMENT'] = true;
let root: Root | null = null;
afterEach(() => { act(() => root?.unmount()); root = null; document.body.innerHTML = ''; });

const COL = { c1: '#FF5A1F', c2: '#22D3A5', c3: '#F4EFE6' };
const markup = (kind: string, ph: number) => renderToStaticMarkup(<svg>{kineticFrame(kind, ph, COL, 100)}</svg>);
/** What is visible: elements with opacity < 0.02 removed, every number rounded to 0.1 (the seam may differ by 1e-6 phase only). */
function visible(html: string): string {
  const d = document.createElement('div'); d.innerHTML = html;
  for (const el of Array.from(d.querySelectorAll('[opacity]'))) if (Number(el.getAttribute('opacity')) < 0.02) el.remove();
  for (let again = true; again;) { again = false; for (const g of Array.from(d.querySelectorAll('g'))) if (!g.firstElementChild) { g.remove(); again = true; } }   // an empty group draws nothing
  return d.innerHTML.replace(/-?\d+\.\d+/g, (m) => { const v = Math.round(Number(m) * 10) / 10; return String(Object.is(v, -0) ? 0 : v); });
}
const SEAM = 1 - 1e-9;

describe('kinetic helpers (pure)', () => {
  it('loopPhase wraps once per loop and never reaches 1', () => {
    expect(loopPhase(0, 30, 2000)).toBe(0); expect(loopPhase(30, 30, 2000)).toBe(0.5); expect(loopPhase(60, 30, 2000)).toBe(0); expect(loopPhase(59, 30, 2000)).toBeLessThan(1);
  });
  it('hash01 is deterministic and in 0…1', () => {
    for (let i = 0; i < 50; i++) { const v = hash01(i); expect(v).toBe(hash01(i)); expect(v).toBeGreaterThanOrEqual(0); expect(v).toBeLessThan(1); }
  });
  it('the catalogue lists 40 beats, eight per group, unique ids, positive loop lengths', () => {
    expect(KINETIC_CATALOGUE.length).toBe(40); expect(new Set(KINETIC_KINDS).size).toBe(40);
    for (const g of KINETIC_GROUPS) expect(KINETIC_CATALOGUE.filter((x) => x.group === g).length).toBe(8);
    for (const x of KINETIC_CATALOGUE) { expect(x.loopMs).toBeGreaterThanOrEqual(300); expect(x.en.length * x.idn.length).toBeGreaterThan(0); }
  });
  it('catalogue params: kind enum has all 40, loopMs 300–12000, unknown kind rejected', () => {
    for (const k of KINETIC_KINDS) expect(validateParams('preset:shape.kinetic', { kind: k }).ok, k).toBe(true);
    expect(validateParams('preset:shape.kinetic', { kind: 'nope' }).ok).toBe(false);
    expect(validateParams('preset:shape.kinetic', { loopMs: 100 }).ok).toBe(false);
    expect(getPreset('preset:shape.kinetic')!.defaults).toMatchObject({ kind: 'bounce-drop', loops: true });
  });
});

describe('every kinetic kind (40)', () => {
  for (const kind of KINETIC_KINDS) {
    it(`${kind}: loop closes at the seam, moves, shows something, is deterministic and uses the colours`, () => {
      expect(visible(markup(kind, 0)), 'seam').toBe(visible(markup(kind, SEAM)));
      let moved = false, shown = false;
      for (let i = 1; i < 20; i++) { const ph = i / 20, a = markup(kind, ph); if (visible(a) !== visible(markup(kind, 0))) moved = true; if (visible(a).replace(/<\/?svg>/g, '').length > 0) shown = true; expect(markup(kind, ph)).toBe(a); }
      expect(moved, 'moves').toBe(true); expect(shown, 'draws something').toBe(true);
      const all = Array.from({ length: 40 }, (_, i) => markup(kind, i / 40)).join('');
      expect(all.includes(COL.c1) || all.includes(COL.c2), 'uses a theme colour').toBe(true);
      expect(all).not.toMatch(/NaN|undefined|Infinity/);
    });
  }
  it('no kind leaves the box by more than half its size at any phase (coordinates stay sane)', () => {
    for (const kind of KINETIC_KINDS) for (let i = 0; i < 40; i++) {
      for (const m of markup(kind, i / 40).matchAll(/(?:cx|cy|x|y)="(-?\d+(?:\.\d+)?)"/g)) { const v = Number(m[1]); if (kind === 'slide-through') continue; expect(Math.abs(v - 50), `${kind} @${i}/40`).toBeLessThan(160); }
    }
  });
});

function model(kind: string, extra: Record<string, unknown> = {}): CompositionModelT {
  let n = 0;
  const ops: OperationT[] = [
    { op: 'op:theme.set', args: { paletteId: 'preset:palette.high-contrast', fontPairId: 'preset:fontpair.poppins-inter' } },
    { op: 'op:scene.add', target: { kind: 'sequence' }, args: { durationMs: 6000, background: 'preset:background.solid', backgroundParams: {} } },
    { op: 'op:shape.add', args: { presetId: 'preset:shape.kinetic', atMs: 0, durationMs: 5000, size: 600, fill: '#FF5A1F', params: { kind, loopMs: 2000, ...extra }, motion: { presetId: 'preset:motion.none' } } },
  ];
  const r = applyOperations(createEmptyModel('p', { autoRatio: false, ratio: '9:16' }), ops, { assets: [], tier: 'T1', newId: () => `e${++n}` });
  if (!r.ok) throw new Error(JSON.stringify(r.issues));
  return r.value.model;
}
function svgAt(m: CompositionModelT, frame: number): string {
  const host = document.createElement('div'); document.body.appendChild(host);
  const r = createRoot(host);
  const props: EngineInputProps = { ...EMPTY_INPUT, model: m, assets: {}, quality: 'full' };
  act(() => r.render(<Thumbnail component={ExpertmotionTimeline} inputProps={props} compositionWidth={1080} compositionHeight={1920} durationInFrames={180} fps={30} frameToDisplay={frame} />));
  const html = host.querySelector('[data-em-kinetic]')!.outerHTML; act(() => r.unmount()); host.remove();
  return html;
}

describe('preset:shape.kinetic in the timeline', () => {
  for (const kind of ['bounce-drop', 'confetti-burst', 'circle-to-square', 'check-draw', 'equalizer', 'firework', 'path-follow']) {
    it(`${kind}: the loop repeats every loopMs (frame 0 === frame 60 at 2 s / 30 fps) and moves in between`, () => {
      const m = model(kind);
      expect(svgAt(m, 60)).toBe(svgAt(m, 0)); expect(svgAt(m, 20)).not.toBe(svgAt(m, 0));
    });
  }
  it('the default loop length is the beat\'s own (domino-fall 3 s: frame 90 === frame 0)', () => {
    let n = 0;
    const r = applyOperations(createEmptyModel('p', { autoRatio: false, ratio: '9:16' }), [
      { op: 'op:scene.add', target: { kind: 'sequence' }, args: { durationMs: 6000, background: 'preset:background.solid', backgroundParams: {} } },
      { op: 'op:shape.add', args: { presetId: 'preset:shape.kinetic', atMs: 0, durationMs: 5000, size: 600, fill: '#FF5A1F', params: { kind: 'domino-fall' }, motion: { presetId: 'preset:motion.none' } } },
    ], { assets: [], tier: 'T1', newId: () => `e${++n}` });
    if (!r.ok) throw new Error(JSON.stringify(r.issues));
    expect(svgAt(r.value.model, 90)).toBe(svgAt(r.value.model, 0)); expect(svgAt(r.value.model, 45)).not.toBe(svgAt(r.value.model, 0));
  });
  it('loops:false plays one pass and holds (a drawing keeps its finished state)', () => {
    const m = model('check-draw', { loops: false });
    expect(svgAt(m, 100)).toBe(svgAt(m, 140));
    expect(svgAt(m, 100)).toContain('stroke-dashoffset="0"');
  });
  it('the fill colour is the main colour of the beat; accent overrides the second colour', () => {
    expect(svgAt(model('loader-dots'), 5)).toContain('#FF5A1F');
    expect(svgAt(model('shockwave', { accent: '#112233' }), 10)).toContain('#112233');
  });
});

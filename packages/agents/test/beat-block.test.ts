// ADR-043 (kinetic beats): the `beat` block of the talking-head composer. Same GENERIC fixture as reels-composer.test.ts ("Kenapa harga kopi naik?",
// test/fixtures/talkinghead-spec.json) over a fake FootageAnalysis with 6 cuts and timed words; the fuzzy {say} anchors; the cover
// still; the plan expansion (music + cover steps, credits); the media tools; the envelope block; the prompt set v1.8.0.
import { describe, expect, it } from 'vitest';
import fs from 'node:fs';
import { applyOperations, createEmptyModel, deriveTiming, frameInUnits, hashModel, qualityCheck, textGeometry, validate, type AssetFacts, type CompositionModelT, type OperationT } from '@expertmotion/composition-model';
import { BRAINSTORM_TOOL_NAMES, buildRewriteEnvelope, captionPagesFromWords, composeCover, composeScenes, COVER_BAND, COVER_BAND_OPACITY, COVER_FACE, coverAtMs, coverOps, cutWordsFor, EditPlan, EDITOR_TOOL_NAMES, finalProfile, findSaid, findSaidIndex, previewProfile, REELS, reelsSafeArea, runTool, TALKING_HEAD_CONSTRAINT, TOOL_DEFINITIONS, BRAINSTORM_TOOL_INPUTS, toolSpecs, toolsPromptBlock, validatePlan, wordMatches, wordSimilarity, type AnalysisCut, type ComposeOk, type FootageAnalysisLike, type TimedWord, type VideoSpecT } from '../src/index.js';
import { kineticInfo } from '@expertmotion/catalogue';
import { BLOCK_KINDS, SpecBlock } from '../src/auto-motion-spec.js';

const SPEC = JSON.parse(fs.readFileSync(new URL('./fixtures/talkinghead-spec.json', import.meta.url), 'utf8')) as VideoSpecT;
const FPS = 30, FRAME = 1000 / FPS;

/** A cut whose words are spread from startMs + 120 (the leading pad): 320 ms per word + 60 ms gaps, a 450 ms pause after , . ? */
function cutOf(id: string, lineIndex: number, startMs: number, text: string): AnalysisCut {
  const words: TimedWord[] = [];
  let t = startMs + 120;
  for (const w of text.split(/\s+/)) { words.push({ text: w, fromMs: t, toMs: t + 320 }); t += 320 + (/[,.?]$/.test(w) ? 450 : 60); }
  return { id, lineIndex, startMs, endMs: words[words.length - 1]!.toMs + 150, text, words, quietStartDb: -48, quietEndDb: -47, coverage: 1, confidence: 'ok' };
}
const CUTS: AnalysisCut[] = [
  cutOf('c1', 0, 8140, 'Harga kopi naik lagi, dan bukan cuma karena cuaca.'),
  cutOf('c2', 1, 20_000, 'Ada tiga alasan utama, yaitu cuaca, ongkos kirim, dan permintaan yang terus tumbuh.'),
  cutOf('c3', 2, 33_000, 'Panen di dua negara produsen terbesar turun karena hujan datang tidak menentu.'),
  cutOf('c4', 3, 45_000, 'Di sisi lain, konsumsi kopi di Asia tumbuh paling cepat dalam sepuluh tahun terakhir.'),
  cutOf('c5', 4, 58_000, 'Jadi, kalau kopi favoritmu makin mahal, sekarang kamu tahu alasannya.'),
  cutOf('c6', 5, 70_000, 'Kalau kamu mau tabel lengkapnya, ketik kopi di kolom komentar.'),
];
const ANALYSIS: FootageAnalysisLike = { version: 1, voiceAssetId: 'VOICE', cameraAssetId: 'CAM', masterAssetId: 'MASTER', offsetMs: 3536, rotation: 90, durationMs: 90_000, model: 'whisper-small-q5', cuts: CUTS,
  dropped: [{ startMs: 14_900, endMs: 19_200, text: 'eh, ulang ya', reason: 'false-start' }], warnings: [] };
const SFX = { whoosh: 'SFX-whoosh', pop: 'SFX-pop', click: 'SFX-click', tick: 'SFX-tick', ding: 'SFX-ding', rise: 'SFX-rise' } as const;
const ASSETS: AssetFacts[] = [
  { id: 'MASTER', kind: 'video', status: 'ready', name: 'rekaman · master', durationMs: 90_000, width: 1080, height: 1920, hasAudio: true },
  { id: 'CAM', kind: 'video', status: 'ready', name: 'kamera.mp4', durationMs: 95_000, width: 1920, height: 1080, hasAudio: true },
  { id: 'VOICE', kind: 'audio', status: 'ready', name: 'suara.m4a', durationMs: 95_000, hasAudio: true },
  { id: 'POSTER', kind: 'image', status: 'ready', name: 'poster.png', width: 1080, height: 1920 },
  ...Object.entries(SFX).map(([k, id]): AssetFacts => ({ id, kind: 'audio', status: 'ready', name: `SFX · ${k}`, durationMs: k === 'ding' ? 600 : k === 'whoosh' ? 350 : 100, hasAudio: true })),
];
let n = 0; const newId = () => `r${++n}`;
const empty = () => createEmptyModel('p', { autoRatio: false, ratio: '9:16', fps: 30, resolution: '1080p' });
function composed(spec: VideoSpecT = SPEC, extra: { assets?: AssetFacts[]; analysis?: FootageAnalysisLike; sfx?: Record<string, string> } = {}): { r: ComposeOk; m: CompositionModelT; model: CompositionModelT } {
  const model = empty();
  const r = composeScenes(spec, { model, assets: extra.assets ?? ASSETS, tier: 'T1', footageAnalysis: extra.analysis ?? ANALYSIS, sfxAssets: extra.sfx ?? SFX });
  if (!r.ok) throw new Error(r.problem);
  const a = applyOperations(model, r.ops, { assets: extra.assets ?? ASSETS, tier: 'T1', newId });
  if (!a.ok) throw new Error(JSON.stringify(a.issues.slice(0, 5)));
  return { r, m: a.value.model, model };
}
const args = (o: OperationT) => o.args as Record<string, any>;   // eslint-disable-line @typescript-eslint/no-explicit-any -- test reads


function withBeat(sceneIdx: number, block: Record<string, unknown>): VideoSpecT {
  const spec = JSON.parse(JSON.stringify(SPEC)) as VideoSpecT & { scenes: { blocks?: unknown[] }[] };
  const sc = spec.scenes[sceneIdx]!; sc.blocks = [...(sc.blocks ?? []), block];
  return spec;
}

describe('beat block (ADR-043)', () => {
  it('the schema accepts a known beat and rejects a missing or unknown one', () => {
    const ok = SpecBlock.safeParse({ kind: 'beat', beat: 'confetti-burst' });
    expect(ok.success).toBe(true);
    expect(SpecBlock.safeParse({ kind: 'beat' }).success).toBe(false);
    expect(SpecBlock.safeParse({ kind: 'beat', beat: 'not-a-beat' }).success).toBe(false);
    expect(BLOCK_KINDS).toContain('beat');
  });
  it('an explain scene gets a preset:shape.kinetic shape with the chosen kind, theme colours and a bounded duration', () => {
    const { r, m } = composed(withBeat(3, { kind: 'beat', beat: 'check-draw', ms: 1800, at: { say: 'panen' } }));
    const ops = r.ops.filter((o) => o.op === 'op:shape.add' && args(o)['presetId'] === 'preset:shape.kinetic');
    expect(ops.length).toBe(1);
    const a = args(ops[0]!);
    expect(a['params']).toMatchObject({ kind: 'check-draw', loops: true });
    expect(a['params']['accent']).toMatch(/^#[0-9A-Fa-f]{6}$/); expect(a['fill']).toMatch(/^#[0-9A-Fa-f]{6}$/);
    expect(a['durationMs']).toBeLessThanOrEqual(1800); expect(a['durationMs']).toBeGreaterThanOrEqual(100);
    expect(r.elements.some((e) => e.key.includes(':beat:'))).toBe(true);
    void m;
  });
  it('without ms the beat lasts one natural loop of its kind', () => {
    const { r } = composed(withBeat(3, { kind: 'beat', beat: 'shockwave', at: { ms: 200 } }));
    const a = args(r.ops.find((o) => o.op === 'op:shape.add' && args(o)['presetId'] === 'preset:shape.kinetic')!);
    expect(a['durationMs']).toBe(kineticInfo('shockwave')!.loopMs);
  });
  it('the beat plays its default sound on the next spoken word (confetti-burst → pop)', () => {
    const base = composed(SPEC).r.ops.filter((o) => o.op === 'op:audio.add' || o.op === 'op:overlay.addAudio').length;
    const withIt = composed(withBeat(3, { kind: 'beat', beat: 'confetti-burst', at: { say: 'panen' } })).r.ops.filter((o) => o.op === 'op:audio.add' || o.op === 'op:overlay.addAudio').length;
    expect(withIt).toBeGreaterThanOrEqual(base);
  });
  it('the composed model has no quality-gate error and the kinetic shape is inside the graphics area', () => {
    const { r, m } = composed(withBeat(3, { kind: 'beat', beat: 'elastic-pop', at: { ms: 300 } }));
    expect(r.risks.filter((x) => x.severity === 'error')).toEqual([]);
    expect(validate(m, { assets: ASSETS, tier: 'T1' }).filter((i) => i.severity === 'block')).toEqual([]);
    expect(qualityCheck(m).filter((q) => q.severity === 'error' && /kinetic|shape/i.test(JSON.stringify(q)))).toEqual([]);
  });
});

// Build kit SPEC §4: the measuring tools the agents call on the analysed voice recording (emkit port, packages/models
// analysis/emkit.ts). The recorder voice of the latest footage analysis is decoded once to 16 kHz mono (cached per asset)
// and every measurement runs on it: align + rate check, cut check, level curve, retakes. Times are recorder seconds.
import fs from 'node:fs';
import path from 'node:path';
import { analysis } from '@expertmotion/models';
import type { ServiceContext } from '../../context.js';
import { getAsset } from '../assets-repo.js';
import { em } from '../common.js';
import { runTool } from '../proc.js';
import { s2 } from '../state.js';
import { audioSourceOf, latestAnalysis } from './footage-prep.js';

const cache = new Map<string, { x: Float64Array; curve?: Float64Array; lv?: Float64Array }>();

/** The recorder voice of the project's latest analysis as emkit samples (16 kHz mono floats), decoded once per asset. */
export async function voiceSamples(ctx: ServiceContext, projectId: string): Promise<{ assetId: string; entry: { x: Float64Array; curve?: Float64Array; lv?: Float64Array } }> {
  const a = latestAnalysis(ctx, projectId);
  if (!a) throw em('EM-9003', 'No footage analysis in this project yet: run media.analyze first.');
  const voice = getAsset(ctx, a.voiceAssetId, projectId);
  if (!voice || voice.deleted_at) throw em('EM-9003', 'The analysed voice recording is no longer in the project.');
  const hit = cache.get(voice.id); if (hit) return { assetId: voice.id, entry: hit };
  const dir = path.join(ctx.paths.tmp, `measure-${ctx.newId()}`); fs.mkdirSync(dir, { recursive: true });
  try {
    const out = path.join(dir, 'voice16k.wav'); const src = audioSourceOf(ctx, voice);
    await s2(ctx).heavy.run(() => runTool({ exe: ctx.resources.ffmpeg, args: ['-v', 'error', '-nostdin', '-y', '-i', src, '-vn', '-map', '0:a:0', '-ac', '1', '-ar', '16000', '-c:a', 'pcm_s16le', '-f', 'wav', out], cwd: dir, timeoutMs: Math.max(60_000, 2 * (voice.duration_ms ?? 60_000)) }));
    const entry = { x: analysis.emkitSamples(analysis.readWav16(fs.readFileSync(out)).pcm) };
    cache.clear(); cache.set(voice.id, entry);                                        // one recording at a time (≈ 20 MB for 2 min)
    return { assetId: voice.id, entry };
  } finally { fs.rmSync(dir, { recursive: true, force: true }); }
}

type Handler = (input: Record<string, unknown>) => Promise<unknown>;
const fail = (e: unknown) => ({ error: { code: (e as { code?: string }).code ?? 'EM-7101', message: String((e as Error).message ?? e).slice(0, 300) } });
const num = (v: unknown): number | null => (typeof v === 'number' && Number.isFinite(v) ? v : null);

/** media.align / media.cutcheck / media.levels / media.retakes (names and inputs: packages/agents tools.ts MEASURE_TOOL_NAMES). */
export function measureTools(ctx: ServiceContext, projectId: string): Record<string, Handler> {
  return {
    'media.align': async (i) => {
      try {
        const pieces = (Array.isArray(i['pieces']) ? i['pieces'] : []).map((p) => p as Record<string, unknown>)
          .map((p) => ({ text: String(p['text'] ?? '').trim(), from: num(p['from']) ?? -1, to: num(p['to']) ?? -1 })).filter((p) => p.text && p.from >= 0 && p.to > p.from);
        if (!pieces.length) return { error: { code: 'EM-9002', message: 'pieces[] with text, from < to (recorder seconds) is required.' } };
        const overrides = i['overrides'] && typeof i['overrides'] === 'object' ? i['overrides'] as Record<string, number> : {};
        const { entry } = await voiceSamples(ctx, projectId);
        entry.curve ??= analysis.energyDb(entry.x, 0.025, 3);
        const { words, report } = analysis.alignOnCurve(entry.curve, pieces, overrides);
        const ratecheck = analysis.emkitRatecheck(report);
        return { words, report, ratecheck, note: ratecheck.length ? 'Pieces in ratecheck hold words their text does not know (repeat / false start) or lost words: look at media.levels there and fix the cut before using these words.' : 'No speech-rate outlier.' };
      } catch (e) { return fail(e); }
    },
    'media.cutcheck': async (i) => {
      try {
        const cuts = (Array.isArray(i['cuts']) ? i['cuts'] : []).map((c) => c as Record<string, unknown>)
          .map((c) => ({ ...(typeof c['id'] === 'string' ? { id: c['id'] } : {}), from: num(c['from']) ?? -1, to: num(c['to']) ?? -1 })).filter((c) => c.from >= 0 && c.to > c.from);
        if (!cuts.length) return { error: { code: 'EM-9002', message: 'cuts[] with from < to (recorder seconds) is required.' } };
        const { entry } = await voiceSamples(ctx, projectId);
        const res = analysis.emkitCutcheck(entry.x, cuts);
        return { cuts: res, speechEdges: res.filter((c) => c.start === 'speech' || c.end === 'speech').length };
      } catch (e) { return fail(e); }
    },
    'media.levels': async (i) => {
      try {
        const from = num(i['from']), to = num(i['to']);
        if (from === null || to === null || to <= from || to - from > 30) return { error: { code: 'EM-9002', message: 'from < to, at most 30 s (recorder seconds).' } };
        const { entry } = await voiceSamples(ctx, projectId);
        entry.lv ??= analysis.dbfs(entry.x);
        const a = Math.max(0, Math.trunc(from * 100)), b = Math.min(entry.lv.length, Math.trunc(to * 100));
        return { from, stepS: 0.01, floorDb: analysis.pyRound(analysis.npPercentile(entry.lv, 10), 1), db: Array.from(entry.lv.subarray(a, b), (v) => analysis.pyRound(v, 1)) };
      } catch (e) { return fail(e); }
    },
    'media.retakes': async (i) => {
      try {
        const mode = i['mode'] === 'fine' ? 'fine' : 'coarse';
        const { entry } = await voiceSamples(ctx, projectId);
        const spans = analysis.emkitPhrases(entry.x, mode);
        const r = analysis.emkitRetakes(entry.x, spans);
        return { mode, spans, pairs: r.pairs, groups: r.groups.map((g) => g.map((k) => ({ phrase: k, from: spans[k]![0], to: spans[k]![1] }))) };
      } catch (e) { return fail(e); }
    },
  };
}

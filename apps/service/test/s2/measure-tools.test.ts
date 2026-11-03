// Build kit SPEC §4 / M5: the agents' measuring tools (media.align, media.cutcheck, media.levels, media.retakes) run on the
// recorder voice of the project's footage analysis, through the Service (asset ingest, ffmpeg decode, cache). The voice is the
// real Reels 44 recorder audio of the kit (docs/build-kit/tests/data/a44.wav); the answers must be the golden numbers.
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { health } from '../../src/modules/health.js';
import { createAssetsModule } from '../../src/modules/assets.js';
import { mediaModule } from '../../src/modules/media.js';
import { mediaTools } from '../../src/modules/agents.js';
import { json, startS2, type S2Service } from './harness.js';

const ROOT = path.resolve(fileURLToPath(new URL('.', import.meta.url)), '../../../..');
const KIT = path.join(ROOT, 'docs/build-kit/tests');
const FFMPEG = [path.join(ROOT, 'resources/bin-win32-x64/ffmpeg.exe'), path.join(ROOT, 'resources/bin-linux-x64/ffmpeg')].find((p) => fs.existsSync(p));
const FFPROBE = FFMPEG ? path.join(path.dirname(FFMPEG), process.platform === 'win32' ? 'ffprobe.exe' : 'ffprobe') : undefined;
const ok = (() => { try { if (!FFMPEG || !FFPROBE || !fs.existsSync(path.join(KIT, 'data/a44.wav'))) return false; execFileSync(FFMPEG, ['-version'], { stdio: 'ignore' }); return true; } catch { return false; } })();
const G = JSON.parse(fs.readFileSync(path.join(KIT, 'golden.json'), 'utf8'));

describe.skipIf(!ok)('measuring tools on the real Reels 44 recorder voice (build kit SPEC §4)', () => {
  let s: S2Service; let pid: string; let tools: ReturnType<typeof mediaTools>;
  beforeAll(async () => {
    s = await startS2([health, createAssetsModule(), mediaModule]);
    s.ctx.resources.ffmpeg = FFMPEG!; s.ctx.resources.ffprobe = FFPROBE!;
    pid = s.project('Reels 44');
    const r = await s.api(`/projects/${pid}/assets`, { method: 'POST', body: new Uint8Array(fs.readFileSync(path.join(KIT, 'data/a44.wav'))), headers: { 'content-type': 'application/octet-stream', 'x-expertmotion-filename': 'Reels 44 .wav' } });
    const id = (await json<{ items: Array<{ id: string }> }>(r)).items[0]!.id;
    await s.waitEvent((e) => e.name === 'ingest.done' && (e.data['asset'] as { id: string }).id === id, 60_000);
    // a stored analysis that names this voice (the prep job writes the same row)
    s.ctx.db.prepare('INSERT INTO footage_analyses (id, project_id, voice_asset_id, camera_asset_id, master_asset_id, json, created_at) VALUES (?,?,?,?,?,?,?)')
      .run('an1', pid, id, null, null, JSON.stringify({ version: 1, voiceAssetId: id, offsetMs: 0, rotation: 0, rotationSource: 'none', phrases: [], words: [], lines: [], takes: [], cuts: [], dropped: [], durationMs: 140_000, model: 'x', warnings: [] }), s.ctx.now());
    tools = mediaTools(s.ctx, pid);
  }, 120_000);
  afterAll(async () => { await s?.close(); });

  it('media.align: the approved Reels 44 words; the rate check catches the double "tanpa" in the buggy cut list', async () => {
    const ref = JSON.parse(fs.readFileSync(path.join(KIT, 'data/reels44-words.json'), 'utf8')) as Array<{ text: string; startMs: number }>;
    const fixed = await tools['media.align']!({ pieces: G.reels44.align_pieces_final, overrides: G.reels44.syllable_overrides }) as { words: Array<{ text: string; startMs: number }>; ratecheck: unknown[] };
    expect(fixed.words.map((w) => w.text.trim())).toEqual(ref.map((w) => w.text.trim()));
    expect(Math.max(...fixed.words.map((w, i) => Math.abs(w.startMs - ref[i]!.startMs)))).toBeLessThanOrEqual(15);
    expect(fixed.ratecheck).toEqual([]);
    const bug = await tools['media.align']!({ pieces: G.reels44.align_pieces_buggy, overrides: G.reels44.syllable_overrides }) as { ratecheck: Array<{ from: number; ratio_to_median: number }> };
    expect(bug.ratecheck.map((f) => [f.from, f.ratio_to_median])).toEqual([[118.81, 1.91]]);
  }, 120_000);

  it('media.cutcheck: the approved cuts are clean except the planned edge; a cut inside speech is caught', async () => {
    const r = await tools['media.cutcheck']!({ cuts: G.reels44.cuts_final }) as { cuts: Array<{ to: number; start: string; end: string }>; speechEdges: number };
    expect(r.cuts.filter((c) => c.start === 'speech' || (c.end === 'speech' && !G.reels44.cutcheck_speech_edges_allowed.includes(c.to)))).toEqual([]);
    const bad = await tools['media.cutcheck']!({ cuts: [{ id: 'bad', from: 16, to: 17 }] }) as { speechEdges: number };
    expect(bad.speechEdges).toBe(1);
  });

  it('media.levels: a 10 ms dB curve with the floor; bounded to 30 s', async () => {
    const r = await tools['media.levels']!({ from: 118.0, to: 119.5 }) as { db: number[]; floorDb: number; stepS: number };
    expect(r.db).toHaveLength(150); expect(r.stepS).toBe(0.01); expect(r.floorDb).toBeCloseTo(-47.6, 1);
    expect(await tools['media.levels']!({ from: 0, to: 40 })).toMatchObject({ error: { code: 'EM-9002' } });
  });

  it('media.retakes: coarse spans and the groups of the reference (librosa) run', async () => {
    const ref = JSON.parse(fs.readFileSync(path.join(KIT, 'parity-retakes.json'), 'utf8'));
    const r = await tools['media.retakes']!({}) as { spans: number[][]; groups: Array<Array<{ phrase: number }>> };
    expect(r.spans).toEqual(ref.reels44.spans);
    expect(r.groups.map((g) => g.map((x) => x.phrase))).toEqual(ref.reels44.groups);
  }, 120_000);

  it('without an analysis the tools answer EM-9003 (run media.analyze first)', async () => {
    const other = s.project('Kosong');
    expect(await mediaTools(s.ctx, other)['media.cutcheck']!({ cuts: [{ from: 1, to: 2 }] })).toMatchObject({ error: { code: 'EM-9003' } });
  });
});

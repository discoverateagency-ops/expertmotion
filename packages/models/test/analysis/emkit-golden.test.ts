// Build kit M1 (docs/build-kit/SPEC.md §10, §11): the TypeScript port of emkit must pass the kit's golden tests on the real
// Reels 44 / 46 recordings (tests/test_emkit.py, tests/golden.json) AND reproduce the reference emkit.py outputs on the same
// audio (tests/parity.json, made by tests/make_parity.py with numpy / scipy).
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { beforeAll, describe, expect, it } from 'vitest';
import {
  emkitAlign, emkitCutcheck, emkitJoinForListening, emkitRetakes, mfcc, emkitPhrases, emkitRatecheck, emkitSamples, emkitSync, energyDb, dbfs, readWav16,
  type AlignPiece, type CutIn,
} from '../../src/analysis/index.js';

const KIT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../../../docs/build-kit/tests');
const json = (f: string) => JSON.parse(fs.readFileSync(path.join(KIT, f), 'utf8'));
const G = json('golden.json');
const P = json('parity.json');
const load = (f: string) => { const w = readWav16(new Uint8Array(fs.readFileSync(path.join(KIT, 'data', f)))); expect(w.sampleRate).toBe(16000); return emkitSamples(w.pcm); };
let a44: Float64Array, v44: Float64Array, a46: Float64Array, v46: Float64Array;
beforeAll(() => { a44 = load('a44.wav'); v44 = load('v44.wav'); a46 = load('a46.wav'); v46 = load('v46.wav'); });

describe('emkit port: loudness curves match numpy', () => {
  it('energy_db (smooth 3) and dbfs first frames', () => {
    const e = energyDb(a44, 0.025, 3), d = dbfs(a44);
    P.energy_probe.a44_db_s3_first.forEach((v: number, i: number) => expect(e[i]).toBeCloseTo(v, 3));
    P.energy_probe.a44_dbfs_first.forEach((v: number, i: number) => expect(d[i]).toBeCloseTo(v, 3));
  });
});

describe('emkit port: golden tests (tests/test_emkit.py)', () => {
  it('1. sync Reels 44: offset 3.938 ±0.010 s and the gate is ok', () => {
    const s = emkitSync(a44, v44);
    expect(Math.abs(s.offset - G.reels44.offset)).toBeLessThanOrEqual(0.01);
    expect(s.ok).toBe(true);
  }, 120_000);

  it('2. align reproduces the approved reels44-words.json (102 words, ≤ 15 ms)', () => {
    const { words } = emkitAlign(a44, G.reels44.align_pieces_final as AlignPiece[], G.reels44.syllable_overrides);
    const ref = json('data/reels44-words.json') as Array<{ text: string; startMs: number }>;
    expect(words.map((w) => w.text.trim())).toEqual(ref.map((w) => w.text.trim()));
    const maxErr = Math.max(...words.map((w, i) => Math.abs(w.startMs - ref[i]!.startMs)));
    expect(words).toHaveLength(102);
    expect(maxErr).toBeLessThanOrEqual(15);
  });

  it('3. ratecheck flags the hidden repeat (the 118.81 s piece, ≈1.9×) and is quiet on the fixed cut', () => {
    const bug = emkitAlign(a44, G.reels44.align_pieces_buggy as AlignPiece[], G.reels44.syllable_overrides);
    const flags = emkitRatecheck(bug.report);
    expect(flags.some((f) => Math.abs(f.from - 118.81) < 0.01)).toBe(true);
    expect(flags.find((f) => Math.abs(f.from - 118.81) < 0.01)!.ratio_to_median).toBeCloseTo(1.91, 2);
    const fixed = emkitAlign(a44, G.reels44.align_pieces_final as AlignPiece[], G.reels44.syllable_overrides);
    expect(emkitRatecheck(fixed.report).some((f) => Math.abs(f.from - 118.81) < 0.01)).toBe(false);
  });

  it('4. Reels 46: sync 8.476 ±0.010 s; 24 ±2 coarse phrases', () => {
    expect(Math.abs(emkitSync(a46, v46).offset - G.reels46.offset)).toBeLessThanOrEqual(0.01);
    expect(Math.abs(emkitPhrases(a46, 'coarse').length - G.reels46.coarse_phrases)).toBeLessThanOrEqual(2);
  }, 120_000);

  it('5. cutcheck passes the approved Reels 44 cuts (except the planned edge) and catches a cut inside speech', () => {
    const cc = emkitCutcheck(a44, G.reels44.cuts_final as CutIn[]);
    const allowed: number[] = G.reels44.cutcheck_speech_edges_allowed;
    expect(cc.filter((c) => c.start === 'speech' || (c.end === 'speech' && !allowed.includes(c.to)))).toEqual([]);
    const mid = emkitCutcheck(a44, [{ id: 'bad', from: 16.0, to: 17.0 }])[0]!;
    expect(mid.start === 'speech' || mid.end === 'speech').toBe(true);
  });
});

describe('emkit port: parity with the reference emkit.py (tests/parity.json)', () => {
  it('sync: offset, coarse, peak, every refine window, gate', () => {
    for (const [name, a, v] of [['reels44', a44, v44], ['reels46', a46, v46]] as const) {
      const s = emkitSync(a, v); const r = P[name].sync;
      expect({ offset: s.offset, coarse: s.coarse, coarse_peak: s.coarse_peak, good: s.good_points, ok: s.ok }).toEqual({ offset: r.offset, coarse: r.coarse, coarse_peak: r.coarse_peak, good: r.good_points, ok: r.ok });
      expect(s.checks).toEqual(r.checks);
    }
  }, 240_000);

  it('phrases: every span of every mode, both Reels', () => {
    for (const name of ['reels44', 'reels46'] as const) {
      const a = name === 'reels44' ? a44 : a46;
      for (const mode of ['coarse', 'fine', 'strict'] as const) expect(emkitPhrases(a, mode)).toEqual(P[name].phrases[mode]);
    }
  });

  it('align: every word time and the per-piece report (final and buggy cut lists); ratecheck flags', () => {
    for (const k of ['final', 'buggy'] as const) {
      const r = emkitAlign(a44, G.reels44[`align_pieces_${k}`] as AlignPiece[], G.reels44.syllable_overrides);
      expect(r.words).toEqual(P.reels44[`align_${k}`].words);
      expect(r.report).toEqual(P.reels44[`align_${k}`].report);
      expect(emkitRatecheck(r.report)).toEqual(P.reels44[`align_${k}`].ratecheck);
    }
  });

  it('cutcheck: levels and grades of every edge', () => {
    expect(emkitCutcheck(a44, [...G.reels44.cuts_final, { id: 'bad', from: 16.0, to: 17.0 }] as CutIn[])).toEqual(P.reels44.cutcheck);
  });

  it('listening file: length and the join map', () => {
    const { samples, map } = emkitJoinForListening(a46, emkitPhrases(a46, 'coarse'));
    expect(samples.length).toBe(P.reels46.join.samples);
    expect(map).toEqual(P.reels46.join.map);
  });
});

describe('emkit port: retakes parity with librosa (tests/parity-retakes.json)', () => {
  const R = json('parity-retakes.json');
  it('MFCC of the first phrase head matches librosa', () => {
    const i0 = R.reels44.index[0]; const a = R.reels44.spans[i0][0];
    const m = mfcc(a44.subarray(Math.trunc((a + 0.03) * 16000), Math.trunc((a + 0.03 + 0.7) * 16000)));
    R.reels44.mfcc_first.forEach((row: number[], k: number) => row.forEach((v, t) => expect(Math.abs(m[k]![t]! - v)).toBeLessThan(0.01)));
  });
  it('same kept phrases, pairs and groups; S within 0.01', () => {
    for (const name of ['reels44', 'reels46'] as const) {
      const a = name === 'reels44' ? a44 : a46; const r = emkitRetakes(a, R[name].spans);
      expect(r.index).toEqual(R[name].index);
      expect(r.groups).toEqual(R[name].groups);
      expect(r.pairs.map(([i, j]) => [i, j])).toEqual(R[name].pairs.map(([i, j]: number[]) => [i, j]));
      r.S.forEach((row, i) => row.forEach((v, j) => { const ref = R[name].S[i][j]; if (ref === null) expect(v).toBeNull(); else expect(Math.abs(v! - ref)).toBeLessThan(0.01); }));
    }
  }, 120_000);
});

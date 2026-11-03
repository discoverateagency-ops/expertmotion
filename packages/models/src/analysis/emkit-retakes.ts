// emkit port, retakes (build kit SPEC S6): phrases that OPEN the same way are attempts at one line. librosa MFCC + banded
// DTW, reproduced for docs/build-kit/tests/parity-retakes.json (librosa 1.0.0). A hint for the listening step, not a
// decision: it misses a fix that re-says only the end of a sentence; the rate check is the gate for hidden repeats.
import { EMKIT_SR, pyRound, type EmkitSpan } from './emkit.js';

const MFCC = { nFft: 400, hop: 160, nMels: 128, nMfcc: 20 } as const;
let melBank: Float64Array[] | null = null;
const FSP = 200 / 3, MIN_LOG_HZ = 1000, MIN_LOG_MEL = MIN_LOG_HZ / FSP, LOGSTEP = Math.log(6.4) / 27;
const hzToMel = (f: number): number => (f >= MIN_LOG_HZ ? MIN_LOG_MEL + Math.log(f / MIN_LOG_HZ) / LOGSTEP : f / FSP);
const melToHz = (m: number): number => (m >= MIN_LOG_MEL ? MIN_LOG_HZ * Math.exp(LOGSTEP * (m - MIN_LOG_MEL)) : FSP * m);
function linspace(a: number, b: number, n: number): number[] { const step = (b - a) / (n - 1); const out = Array.from({ length: n }, (_, i) => i * step + a); out[n - 1] = b; return out; }
function meanStd(a: ArrayLike<number>): { mean: number; std: number } {
  let s = 0; for (let i = 0; i < a.length; i++) s += a[i]!; const mean = s / a.length;
  let v = 0; for (let i = 0; i < a.length; i++) { const d = a[i]! - mean; v += d * d; } return { mean, std: Math.sqrt(v / a.length) };
}

/** librosa.filters.mel(sr 16000, n_fft 400, n_mels 128), Slaney mel scale and Slaney area normalisation. */
function melFilters(): Float64Array[] {
  if (melBank) return melBank;
  const { nFft, nMels } = MFCC; const nBins = 1 + nFft / 2;
  const melF = linspace(hzToMel(0), hzToMel(EMKIT_SR / 2), nMels + 2).map(melToHz);
  const freqs = Array.from({ length: nBins }, (_, k) => (k * EMKIT_SR) / nFft);
  melBank = Array.from({ length: nMels }, (_, i) => {
    const w = new Float64Array(nBins); const enorm = 2 / (melF[i + 2]! - melF[i]!);
    for (let k = 0; k < nBins; k++) {
      const lower = -(melF[i]! - freqs[k]!) / (melF[i + 1]! - melF[i]!), upper = (melF[i + 2]! - freqs[k]!) / (melF[i + 2]! - melF[i + 1]!);
      w[k] = Math.max(0, Math.min(lower, upper)) * enorm;
    }
    return w;
  });
  return melBank;
}

let trig: { cos: Float64Array[]; sin: Float64Array[]; win: Float64Array; dct: Float64Array[] } | null = null;
function tables() {
  if (trig) return trig;
  const { nFft, nMels, nMfcc } = MFCC; const nBins = 1 + nFft / 2;
  trig = {
    cos: Array.from({ length: nBins }, (_, k) => Float64Array.from({ length: nFft }, (_, n) => Math.cos((2 * Math.PI * k * n) / nFft))),
    sin: Array.from({ length: nBins }, (_, k) => Float64Array.from({ length: nFft }, (_, n) => Math.sin((2 * Math.PI * k * n) / nFft))),
    win: Float64Array.from({ length: nFft }, (_, n) => 0.5 - 0.5 * Math.cos((2 * Math.PI * n) / nFft)),     // periodic hann
    dct: Array.from({ length: nMfcc }, (_, k) => Float64Array.from({ length: nMels }, (_, n) => (k === 0 ? Math.sqrt(1 / nMels) : Math.sqrt(2 / nMels)) * Math.cos((Math.PI * k * (2 * n + 1)) / (2 * nMels)))),
  };
  return trig;
}

/** librosa.feature.mfcc(y, sr 16000, n_mfcc 20, hop 160, n_fft 400): centred zero-padded hann STFT → mel power → dB (top 80 dB) → DCT-II ortho. [coef][frame] */
export function mfcc(y: ArrayLike<number>): Float64Array[] {
  const { nFft, hop, nMels, nMfcc } = MFCC; const pad = nFft / 2; const nBins = 1 + nFft / 2; const T = tables();
  const padded = new Float64Array(y.length + 2 * pad); for (let i = 0; i < y.length; i++) padded[pad + i] = y[i]!;
  const nFrames = 1 + Math.floor((padded.length - nFft) / hop);
  const bank = melFilters(); const melDb: Float64Array[] = Array.from({ length: nMels }, () => new Float64Array(nFrames));
  const frame = new Float64Array(nFft); const power = new Float64Array(nBins); let top = -Infinity;
  for (let t = 0; t < nFrames; t++) {
    for (let n = 0; n < nFft; n++) frame[n] = padded[t * hop + n]! * T.win[n]!;
    for (let k = 0; k < nBins; k++) { let re = 0, im = 0; const c = T.cos[k]!, s = T.sin[k]!; for (let n = 0; n < nFft; n++) { re += frame[n]! * c[n]!; im -= frame[n]! * s[n]!; } power[k] = re * re + im * im; }
    for (let m = 0; m < nMels; m++) { let v = 0; const w = bank[m]!; for (let k = 0; k < nBins; k++) v += w[k]! * power[k]!; const db = 10 * Math.log10(Math.max(1e-10, v)); melDb[m]![t] = db; if (db > top) top = db; }
  }
  for (const row of melDb) for (let t = 0; t < nFrames; t++) row[t] = Math.max(row[t]!, top - 80);
  return T.dct.slice(0, nMfcc).map((basis) => {
    const out = new Float64Array(nFrames);
    for (let t = 0; t < nFrames; t++) { let s = 0; for (let n = 0; n < nMels; n++) s += melDb[n]![t]! * basis[n]!; out[t] = s; }
    return out;
  });
}

/** librosa.sequence.dtw(X, Y, metric euclidean, global_constraints with band_rad): the accumulated cost D[-1, -1]. X, Y: [feature][frame]. */
export function dtwCost(X: readonly Float64Array[], Y: readonly Float64Array[], bandRad = 0.25): number {
  const nx = X[0]!.length, ny = Y[0]!.length; const d = X.length;
  const radius = pyRound(bandRad * Math.min(nx, ny)); const offset = Math.abs(nx - ny);
  // librosa.util.fill_off_diagonal: cells outside the band cost +inf
  const outside = (i: number, j: number): boolean => (nx < ny ? j - i >= radius + offset || j - i <= -radius : j - i >= radius || j - i <= -radius - offset);
  const cost = (i: number, j: number): number => { if (outside(i, j)) return Infinity; let s = 0; for (let f = 0; f < d; f++) { const v = X[f]![i]! - Y[f]![j]!; s += v * v; } return Math.sqrt(s); };
  let prev = new Float64Array(ny).fill(Infinity), cur = new Float64Array(ny);
  for (let i = 0; i < nx; i++) {
    cur.fill(Infinity);
    for (let j = 0; j < ny; j++) {
      const c = cost(i, j);
      if (i === 0 && j === 0) { cur[0] = c; continue; }
      cur[j] = Math.min(i && j ? prev[j - 1]! : Infinity, i ? prev[j]! : Infinity, j ? cur[j - 1]! : Infinity) + c;
    }
    [prev, cur] = [cur, prev];
  }
  return prev[ny - 1]!;
}

export interface Retakes { pairs: Array<[number, number, number]>; groups: number[][]; S: Array<Array<number | null>>; index: number[] }
/**
 * First `head` s of every phrase ≥ 0.6 s: 20 MFCC without c0, normalised per phrase, banded DTW (radius 0.25), cost / path
 * length, hub-corrected S = C − (rowmean_i + rowmean_j) / 2; S < `thr` (−0.6) → same opening; union-find groups.
 */
export function emkitRetakes(rec: Float64Array, spans: readonly EmkitSpan[], head = 0.7, thr = -0.6): Retakes {
  const keep = spans.map((s, i) => [i, s] as const).filter(([, [a, b]]) => b - a >= 0.6).map(([i]) => i);
  const feat = (a: number): Float64Array[] => mfcc(rec.subarray(Math.trunc((a + 0.03) * EMKIT_SR), Math.trunc((a + 0.03 + head) * EMKIT_SR))).slice(1)
    .map((row) => { const { mean, std } = meanStd(row); return row.map((v) => (v - mean) / (std + 1e-6)); });
  const F = keep.map((i) => feat(spans[i]![0])); const n = F.length;
  const C: number[][] = Array.from({ length: n }, () => new Array<number>(n).fill(NaN));
  for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) if (i !== j) C[i]![j] = dtwCost(F[i]!, F[j]!) / (F[i]![0]!.length + F[j]![0]!.length);
  const r = C.map((row) => { const v = row.filter((x) => !Number.isNaN(x)); return v.reduce((s, x) => s + x, 0) / v.length; });
  const S = C.map((row, i) => row.map((c, j) => c - (r[i]! + r[j]!) / 2));
  const pairs: Array<[number, number, number]> = [];
  for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) if (S[i]![j]! < thr) pairs.push([keep[i]!, keep[j]!, pyRound(S[i]![j]!, 2)]);
  const parent = new Map(keep.map((k) => [k, k])); const find = (k0: number): number => { let k = k0; while (parent.get(k) !== k) k = parent.get(k)!; return k; };
  for (const [i, j] of pairs) parent.set(find(j), find(i));
  const groups = new Map<number, number[]>(); for (const k of keep) { const g = find(k); if (!groups.has(g)) groups.set(g, []); groups.get(g)!.push(k); }
  return { pairs, groups: [...groups.values()].filter((g) => g.length > 1), S: S.map((row) => row.map((v) => (Number.isNaN(v) ? null : v))), index: keep };
}

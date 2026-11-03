// emkit port (build kit, docs/build-kit/reference/emkit/emkit.py): the deterministic "ears and measuring tape" of the Reels
// pipeline. Every timing number an agent uses comes from here, never from the LLM and never from raw Whisper timestamps.
// The port keeps emkit's arithmetic (seconds, 10 ms hops, numpy percentile / median, scipy Butterworth band-pass with
// sosfiltfilt, the same rounding) so it reproduces the golden numbers (docs/build-kit/tests/golden.json) and the reference
// outputs (docs/build-kit/tests/parity.json, made by tests/make_parity.py) on the real Reels 44 / 46 recordings.
// Input: mono samples at 16 kHz as floats in [-1, 1) (`emkitSamples` from 16-bit PCM). Times are recorder seconds.

export const EMKIT_SR = 16000;
const HOP = 0.01;

/** 16-bit PCM → the float samples emkit works on (int16 / 32768, as `load_wav`). */
export function emkitSamples(pcm: Int16Array): Float64Array {
  const x = new Float64Array(pcm.length);
  for (let i = 0; i < pcm.length; i++) x[i] = Math.fround(pcm[i]! / 32768);
  return x;
}

// ── numpy helpers ───────────────────────────────────────────────────────────────────────────────────────────────────────
/** numpy.percentile (linear method, q in 0..100), including numpy's two-sided lerp. */
export function npPercentile(a: ArrayLike<number>, q: number): number {
  const s = Float64Array.from(a).sort(); const n = s.length;
  if (!n) return NaN;
  const idx = ((n - 1) * q) / 100; const lo = Math.floor(idx); const hi = Math.min(n - 1, lo + 1); const t = idx - lo;
  const A = s[lo]!, B = s[hi]!; const d = B - A;
  return t >= 0.5 ? B - d * (1 - t) : A + d * t;
}
export const npMedian = (a: ArrayLike<number>): number => npPercentile(a, 50);
/** Python's round(x, n) for the values emkit rounds (binary value, half to even). */
export function pyRound(x: number, n = 0): number {
  const m = 10 ** n; const y = x * m; const r = Math.round(y);
  const out = Math.abs(y - Math.trunc(y)) === 0.5 && r % 2 !== 0 ? r - 1 : r;
  return out / m;
}
function meanStd(a: ArrayLike<number>, from = 0, to = a.length): { mean: number; std: number } {
  let s = 0; for (let i = from; i < to; i++) s += a[i]!;
  const mean = s / (to - from); let v = 0;
  for (let i = from; i < to; i++) { const d = a[i]! - mean; v += d * d; }
  return { mean, std: Math.sqrt(v / (to - from)) };
}

// ── loudness curves ─────────────────────────────────────────────────────────────────────────────────────────────────────
/** 10 ms steps, 25 ms window, 10·log10(sum of squares); `smooth` > 1 = centred moving average (numpy convolve "same"). */
export function energyDb(x: ArrayLike<number>, win = 0.025, smooth = 3): Float64Array {
  const h = Math.round(EMKIT_SR * HOP), ww = Math.trunc(EMKIT_SR * win);
  const n = Math.max(0, Math.floor((x.length - ww) / h));
  const e = new Float64Array(n);
  for (let i = 0; i < n; i++) { let s = 0; const o = i * h; for (let j = 0; j < ww; j++) { const v = x[o + j]!; s += v * v; } e[i] = 10 * Math.log10(s + 1e-9); }
  return smooth > 1 ? convolveSame(e, smooth) : e;
}
function convolveSame(e: Float64Array, k: number): Float64Array {
  const out = new Float64Array(e.length); const half = Math.floor((k - 1) / 2); const w = 1 / k;
  for (let i = 0; i < e.length; i++) { let s = 0; for (let j = -half; j <= k - 1 - half; j++) { const t = i + j; if (t >= 0 && t < e.length) s += e[t]! * w; } out[i] = s; }
  return out;
}
/** RMS level in dBFS per 10 ms step (20 ms window): the "is this cut point silent?" curve. */
export function dbfs(x: ArrayLike<number>, win = 0.02): Float64Array {
  const h = Math.round(EMKIT_SR * HOP), ww = Math.trunc(EMKIT_SR * win);
  const n = Math.max(0, Math.floor((x.length - ww) / h)); const out = new Float64Array(n);
  for (let i = 0; i < n; i++) { let s = 0; const o = i * h; for (let j = 0; j < ww; j++) { const v = x[o + j]!; s += v * v; } out[i] = 10 * Math.log10(s / ww + 1e-12); }
  return out;
}

// ── signal processing: FFT correlation, Butterworth band-pass, sosfiltfilt ─────────────────────────────────────────────
function fft(re: Float64Array, im: Float64Array, inverse: boolean): void {
  const n = re.length;
  for (let i = 1, j = 0; i < n; i++) { let bit = n >> 1; for (; j & bit; bit >>= 1) j ^= bit; j ^= bit; if (i < j) { [re[i], re[j]] = [re[j]!, re[i]!]; [im[i], im[j]] = [im[j]!, im[i]!]; } }
  for (let len = 2; len <= n; len <<= 1) {
    const ang = ((inverse ? 2 : -2) * Math.PI) / len; const wr = Math.cos(ang), wi = Math.sin(ang);
    for (let i = 0; i < n; i += len) {
      let cr = 1, ci = 0;
      for (let k = 0; k < len / 2; k++) {
        const a = i + k, b = a + len / 2; const xr = re[b]! * cr - im[b]! * ci, xi = re[b]! * ci + im[b]! * cr;
        re[b] = re[a]! - xr; im[b] = im[a]! - xi; re[a] = re[a]! + xr; im[a] = im[a]! + xi;
        const t = cr * wr - ci * wi; ci = cr * wi + ci * wr; cr = t;
      }
    }
  }
  if (inverse) for (let i = 0; i < n; i++) { re[i] = re[i]! / n; im[i] = im[i]! / n; }
}
/** c[k] = Σ_i a[i + k] · b[i] for k = 0 … a.length − b.length ("valid" correlation, = fftconvolve(a, b[::-1], 'valid')). */
export function correlateValid(a: ArrayLike<number>, b: ArrayLike<number>): Float64Array {
  const nOut = a.length - b.length + 1; if (nOut <= 0) return new Float64Array(0);
  let n = 1; while (n < a.length + b.length) n <<= 1;
  const ar = new Float64Array(n), ai = new Float64Array(n), br = new Float64Array(n), bi = new Float64Array(n);
  for (let i = 0; i < a.length; i++) ar[i] = a[i]!;
  for (let i = 0; i < b.length; i++) br[i] = b[b.length - 1 - i]!;
  fft(ar, ai, false); fft(br, bi, false);
  for (let i = 0; i < n; i++) { const r = ar[i]! * br[i]! - ai[i]! * bi[i]!, m = ar[i]! * bi[i]! + ai[i]! * br[i]!; ar[i] = r; ai[i] = m; }
  fft(ar, ai, true);
  const out = new Float64Array(nOut); for (let k = 0; k < nOut; k++) out[k] = ar[k + b.length - 1]!;
  return out;
}
/** Full cross-correlation of `v` against `a`: lag L (v[i] ↔ a[i − L]) for L = −(a.length − 1) … v.length − 1 (direct sum). */
function correlateFull(v: Float64Array, a: Float64Array): { lagOfMax: number; max: number } {
  let best = -Infinity, bestLag = 0;
  for (let L = -(a.length - 1); L <= v.length - 1; L++) {
    const i0 = Math.max(0, L), i1 = Math.min(v.length, a.length + L); let s = 0;
    for (let i = i0; i < i1; i++) s += v[i]! * a[i - L]!;
    if (s > best) { best = s; bestLag = L; }
  }
  return { lagOfMax: bestLag, max: best };
}
type Sos = Array<[number, number, number, number, number, number]>;
type Cx = { re: number; im: number };
const cx = (re: number, im = 0): Cx => ({ re, im });
const cAdd = (a: Cx, b: Cx): Cx => cx(a.re + b.re, a.im + b.im), cSub = (a: Cx, b: Cx): Cx => cx(a.re - b.re, a.im - b.im);
const cMul = (a: Cx, b: Cx): Cx => cx(a.re * b.re - a.im * b.im, a.re * b.im + a.im * b.re);
const cDiv = (a: Cx, b: Cx): Cx => { const d = b.re * b.re + b.im * b.im; return cx((a.re * b.re + a.im * b.im) / d, (a.im * b.re - a.re * b.im) / d); };
const cSqrt = (a: Cx): Cx => { const r = Math.hypot(a.re, a.im); const re = Math.sqrt((r + a.re) / 2); const im = Math.sqrt(Math.max(0, (r - a.re) / 2)); return cx(re, a.im < 0 ? -im : im); };
/** scipy.signal.butter(order, [lo, hi], 'band', fs, output='sos'): analog prototype → band-pass → bilinear, conjugate pole pairs. */
export function butterBandpassSos(order: number, lo: number, hi: number, fs: number): Sos {
  const warp = (f: number) => 4 * Math.tan((Math.PI * (2 * f / fs)) / 2);             // fs = 2 normalisation, as scipy
  const w1 = warp(lo), w2 = warp(hi), bw = w2 - w1, wo = Math.sqrt(w1 * w2);
  const proto: Cx[] = []; for (let m = -order + 1; m < order; m += 2) { const th = (Math.PI * m) / (2 * order); proto.push(cx(-Math.cos(th), -Math.sin(th))); }
  const poles: Cx[] = [];
  for (const p of proto) { const pl = cMul(p, cx(bw / 2)); const r = cSqrt(cSub(cMul(pl, pl), cx(wo * wo))); poles.push(cAdd(pl, r), cSub(pl, r)); }
  // bilinear (fs2 = 4): zeros at z = +1 (the band-pass zeros at s = 0) and z = −1 (the degree difference)
  const zp = poles.map((p) => cDiv(cAdd(cx(4), p), cSub(cx(4), p)));
  let num = cx(1), den = cx(1); for (let i = 0; i < order; i++) num = cMul(num, cx(4)); for (const p of poles) den = cMul(den, cSub(cx(4), p));
  const k = (bw ** order) * cDiv(num, den).re;
  const upper = zp.filter((p) => p.im > 0).sort((a, b) => Math.hypot(a.re, a.im) - Math.hypot(b.re, b.im));
  return upper.map((p, i) => [i === 0 ? k : 1, 0, i === 0 ? -k : -1, 1, -2 * p.re, p.re * p.re + p.im * p.im]);
}
function sosfilt(sos: Sos, x: Float64Array, zi: number[][]): Float64Array {
  let y = Float64Array.from(x);
  sos.forEach(([b0, b1, b2, , a1, a2], s) => {
    let z0 = zi[s]![0]!, z1 = zi[s]![1]!; const out = new Float64Array(y.length);
    for (let i = 0; i < y.length; i++) { const xi = y[i]!; const yi = b0 * xi + z0; z0 = b1 * xi - a1 * yi + z1; z1 = b2 * xi - a2 * yi; out[i] = yi; }
    y = out;
  });
  return y;
}
/** scipy.signal.sosfiltfilt with its default odd padding and sosfilt_zi initial conditions. */
export function sosfiltfilt(sos: Sos, x: ArrayLike<number>): Float64Array {
  const nZeroB = sos.filter((s) => s[2] === 0).length, nZeroA = sos.filter((s) => s[5] === 0).length;
  const padlen = Math.min(x.length - 1, 3 * (2 * sos.length + 1 - Math.min(nZeroB, nZeroA)));
  const n = x.length; const ext = new Float64Array(n + 2 * padlen);
  for (let i = 0; i < padlen; i++) ext[i] = 2 * x[0]! - x[padlen - i]!;
  for (let i = 0; i < n; i++) ext[padlen + i] = x[i]!;
  for (let i = 0; i < padlen; i++) ext[padlen + n + i] = 2 * x[n - 1]! - x[n - 2 - i]!;
  // sosfilt_zi: steady state of each section for a unit step, scaled by the DC gain of the sections before it
  const zi: number[][] = []; let scale = 1;
  for (const [b0, b1, b2, , a1, a2] of sos) {
    // lfilter_zi for a biquad: (I − companion(a)ᵀ) zi = b[1:] − a[1:]·b0
    const B1 = b1 - a1 * b0, B2 = b2 - a2 * b0;                                     // [[1 + a1, −1], [a2, 1]] zi = [B1, B2]
    const det = (1 + a1) * 1 - (-1) * a2; const z0 = (B1 * 1 - (-1) * B2) / det; const z1 = ((1 + a1) * B2 - a2 * B1) / det;
    zi.push([z0 * scale, z1 * scale]);
    scale *= (b0 + b1 + b2) / (1 + a1 + a2);
  }
  const fwd = sosfilt(sos, ext, zi.map((z) => z.map((v) => v * ext[0]!)));
  const rev = Float64Array.from(fwd).reverse();
  const back = sosfilt(sos, rev, zi.map((z) => z.map((v) => v * rev[0]!)));
  back.reverse();
  return back.subarray(padlen, padlen + n).slice();
}

// ── sync ────────────────────────────────────────────────────────────────────────────────────────────────────────────────
export interface EmkitSyncCheck { t: number; offset: number; peak: number }
export interface EmkitSync { offset: number; coarse: number; coarse_peak: number; checks: EmkitSyncCheck[]; good_points: number; spread_s: number | null; drift_s_per_min: number | null; ok: boolean }
function norm(e: Float64Array): Float64Array { const { mean, std } = meanStd(e); const out = new Float64Array(e.length); for (let i = 0; i < e.length; i++) out[i] = (e[i]! - mean) / (std + 1e-9); return out; }
function linspace(a: number, b: number, n: number): number[] { if (n === 1) return [a]; const step = (b - a) / (n - 1); const out = Array.from({ length: n }, (_, i) => i * step + a); out[n - 1] = b; return out; }
/**
 * Offset = seconds the CAMERA started before the RECORDER (camera time − offset = recorder time). Coarse: cross-correlation of
 * the normalised loudness curves; refine: band-pass 250–3000 Hz waveforms, 6 s windows at `points` places, ±0.3 s search;
 * windows with peak ≥ 0.2 count, offset = their median, gate = ≥ 4 good windows, spread ≤ 5 ms, coarse peak ≥ 0.5 (SPEC S3).
 */
export function emkitSync(rec: Float64Array, cam: Float64Array, points = 6, win = 6.0): EmkitSync {
  const ea = norm(energyDb(rec, 0.025, 1)), ev = norm(energyDb(cam, 0.025, 1));
  const c = correlateFull(ev, ea);
  const coarse = c.lagOfMax * HOP; const coarsePeak = c.max / ea.length;
  const sos = butterBandpassSos(4, 250, 3000, EMKIT_SR);
  const a = sosfiltfilt(sos, rec), v = sosfiltfilt(sos, cam);
  const dur = rec.length / EMKIT_SR;
  const checks: EmkitSyncCheck[] = [];
  for (const t0 of linspace(Math.min(15, dur * 0.1), dur - win - 3, points)) {
    const s0 = Math.trunc(t0 * EMKIT_SR), s1 = Math.trunc((t0 + win) * EMKIT_SR);
    const st = meanStd(a, s0, Math.min(s1, a.length)).std; if (st < 1e-4) continue;
    const seg = a.slice(s0, s1).map((x) => x / st);
    const c0 = Math.trunc((t0 + coarse - 0.3) * EMKIT_SR), c1 = Math.trunc((t0 + win + coarse + 0.3) * EMKIT_SR);
    if (c0 < 0 || c1 > v.length) continue;
    const rs = meanStd(v, c0, c1).std; const ref = v.slice(c0, c1).map((x) => x / (rs + 1e-9));
    const cc = correlateValid(ref, seg); let k = 0; for (let i = 1; i < cc.length; i++) if (cc[i]! > cc[k]!) k = i;
    checks.push({ t: pyRound(t0, 2), offset: pyRound((c0 + k) / EMKIT_SR - t0, 4), peak: pyRound(cc[k]! / seg.length, 3) });
  }
  const good = checks.filter((p) => p.peak >= 0.2 && Math.abs(p.offset - coarse) < 0.1).map((p) => p.offset);
  const offset = good.length ? npMedian(good) : coarse;
  const spread = good.length > 1 ? Math.max(...good) - Math.min(...good) : null;
  let drift: number | null = null;
  if (good.length >= 3) {
    const ts = checks.filter((p) => good.includes(p.offset)).map((p) => p.t);
    const mx = ts.reduce((s, x) => s + x, 0) / ts.length, my = good.reduce((s, y) => s + y, 0) / good.length;
    let sxy = 0, sxx = 0; ts.forEach((x, i) => { sxy += (x - mx) * (good[i]! - my); sxx += (x - mx) ** 2; });
    drift = sxx ? (sxy / sxx) * 60 : 0;
  }
  return { offset: pyRound(offset, 3), coarse: pyRound(coarse, 3), coarse_peak: pyRound(coarsePeak, 3), checks, good_points: good.length, spread_s: spread, drift_s_per_min: drift,
    ok: good.length >= 4 && (spread === null || spread <= 0.005) && coarsePeak >= 0.5 };
}

// ── phrases ─────────────────────────────────────────────────────────────────────────────────────────────────────────────
export type PhraseMode = 'coarse' | 'fine' | 'strict';
/** frac of (p97 − p10) above p10, merge gap (s), min length (s), smoothing (SPEC S5). */
export const PHRASE_MODES: Readonly<Record<PhraseMode, readonly [number, number, number, number]>> = Object.freeze({
  coarse: [0.15, 0.45, 0.4, 5], fine: [0.2, 0.22, 0.3, 3], strict: [0.35, 0.35, 0.3, 5],
});
export type EmkitSpan = [number, number];
/** Speech spans in recorder seconds (2 decimals). coarse = whole sentences (listening file), fine = sub-phrases (cuts, pieces). */
export function emkitPhrases(rec: Float64Array, mode: PhraseMode = 'coarse'): EmkitSpan[] {
  const [frac, gap, minLen, smooth] = PHRASE_MODES[mode];
  const e = energyDb(rec, 0.025, smooth); const p10 = npPercentile(e, 10), p97 = npPercentile(e, 97); const thr = p10 + frac * (p97 - p10);
  const runs: EmkitSpan[] = []; let i = 0;
  while (i < e.length) { if (e[i]! > thr) { let j = i; while (j < e.length && e[j]! > thr) j++; runs.push([i * HOP, j * HOP]); i = j; } else i++; }
  const m: EmkitSpan[] = [];
  for (const s of runs) { const last = m[m.length - 1]; if (last && s[0] - last[1] < gap) last[1] = s[1]; else m.push([s[0], s[1]]); }
  return m.filter(([a, b]) => b - a >= minLen).map(([a, b]) => [pyRound(a, 2), pyRound(b, 2)]);
}

// ── listening file ──────────────────────────────────────────────────────────────────────────────────────────────────────
export interface JoinMapEntry { i: number; rec_start: number; rec_end: number; speech_start: number; speech_end: number; j_start: number; j_end: number }
/** All pieces in one file (Whisper loads once): 0.5 s lead-in, 0.35 s tail (never into the neighbour), 0.8 s gaps (SPEC S7). */
export function emkitJoinForListening(rec: Float64Array, spans: readonly EmkitSpan[], o: { pre?: number; post?: number; gap?: number; lead?: number } = {}): { samples: Float64Array; map: JoinMapEntry[] } {
  const pre = o.pre ?? 0.5, post = o.post ?? 0.35, gap = o.gap ?? 0.8, lead = o.lead ?? 0.8;
  const total = rec.length / EMKIT_SR; const parts: Float64Array[] = [new Float64Array(Math.trunc(EMKIT_SR * lead))];
  let t = lead; const map: JoinMapEntry[] = [];
  spans.forEach(([s, e], i) => {
    const lo = i ? spans[i - 1]![1] : 0, hi = i + 1 < spans.length ? spans[i + 1]![0] : total;
    const s2 = s - lo < pre ? Math.max(s - pre, (lo + s) / 2) : s - pre;
    const e2 = hi - e < post ? Math.min(e + post, (e + hi) / 2) : e + post;
    const seg = rec.slice(Math.max(0, Math.trunc(s2 * EMKIT_SR)), Math.trunc(e2 * EMKIT_SR));
    map.push({ i, rec_start: pyRound(s2, 3), rec_end: pyRound(e2, 3), speech_start: s, speech_end: e, j_start: pyRound(t, 3), j_end: pyRound(t + seg.length / EMKIT_SR, 3) });
    parts.push(seg, new Float64Array(Math.trunc(EMKIT_SR * gap)));
    t += seg.length / EMKIT_SR + gap;
  });
  const len = parts.reduce((s, p) => s + p.length, 0); const samples = new Float64Array(len); let off = 0;
  for (const p of parts) { samples.set(p, off); off += p.length; }
  return { samples, map };
}
export interface EmkitCaption { text: string; startMs: number; endMs: number; timestampMs: number | null; confidence: number | null }
/** Whisper captions on the joined file → text per piece (times for READING only, ±0.5 s; never for cuts or subtitles). */
export function emkitMapBack(captions: ReadonlyArray<Pick<EmkitCaption, 'text' | 'startMs'>>, map: readonly JoinMapEntry[]): Array<{ i: number; rec_start: number; rec_end: number; text: string; approx_word_times: number[] }> {
  return map.map((p) => {
    const ws = captions.filter((c) => p.j_start - 0.3 <= c.startMs / 1000 && c.startMs / 1000 <= p.j_end + 0.1);
    return { i: p.i, rec_start: p.rec_start, rec_end: p.rec_end, text: ws.map((c) => c.text).join('').trim(), approx_word_times: ws.map((c) => pyRound(c.startMs / 1000 - p.j_start + p.rec_start, 2)) };
  });
}

// ── syllables (Bahasa Indonesia) ────────────────────────────────────────────────────────────────────────────────────────
/** Spoken form → syllables; add per Reel for every acronym, number or loan word said aloud (SPEC S11). */
export const EMKIT_SYLLABLE_OVERRIDES: Readonly<Record<string, number>> = Object.freeze({
  5: 2, 24: 6, ai: 2, dm: 2, smr: 3, yaitu: 3, reaktor: 3, cuaca: 3, realistis: 4, operasionalnya: 7, kalian: 3, bikin: 2, ya: 1, yang: 1, chatgpt: 4,
});
export const emkitNormWord = (w: string): string => w.toLowerCase().replace(/[^a-z0-9]/g, '');
export function emkitSyllables(w: string, overrides: Readonly<Record<string, number>> = {}): number {
  const k = emkitNormWord(w); const o = { ...EMKIT_SYLLABLE_OVERRIDES, ...overrides };
  if (Object.prototype.hasOwnProperty.call(o, k)) return o[k]!;
  return Math.max(1, (k.match(/[aeiou]+/g) ?? []).length);
}

// ── aligning (subtitle word times from the voice) ───────────────────────────────────────────────────────────────────────
function voiced(db: Float64Array, a: number, b: number, thr: number, gap = 0.18, minFrames = 8): EmkitSpan[] {
  const i = pyRound(a * 100), j = pyRound(b * 100); const runs: Array<[number, number]> = []; let s: number | null = null;
  const n = Math.max(0, Math.min(j, db.length) - i);
  for (let k = 0; k < n; k++) { const x = db[i + k]! > thr; if (x && s === null) s = k; if (!x && s !== null) { runs.push([s, k]); s = null; } }
  if (s !== null) runs.push([s, n]);
  const m: Array<[number, number]> = [];
  for (const [s0, e0] of runs) { const last = m[m.length - 1]; if (last && (s0 - last[1]) / 100 < gap) last[1] = e0; else m.push([s0, e0]); }
  return m.filter(([s0, e0]) => e0 - s0 >= minFrames).map(([s0, e0]) => [a + s0 / 100, a + e0 / 100]);
}
export interface AlignPiece { text: string; from: number; to: number }
export interface AlignReport { from: number; to: number; text: string; voiced: EmkitSpan[]; syllables: number; voiced_s: number; s_per_syllable: number | null }
/**
 * Subtitle words timed from the VOICE: each word starts at its syllable-proportional position inside the voiced ranges of
 * its piece (pieces = sub-phrases between pauses with their exact spoken text). Returns @remotion/captions words (recorder
 * ms) and a per-piece report for `emkitRatecheck` (SPEC S9.2, S11).
 */
export function emkitAlign(rec: Float64Array, pieces: readonly AlignPiece[], overrides: Readonly<Record<string, number>> = {}, frac = 0.2): { words: EmkitCaption[]; report: AlignReport[] } {
  return alignOnCurve(energyDb(rec, 0.025, 3), pieces, overrides, frac);
}
/** `emkitAlign` on a precomputed energy curve (energyDb smooth 3), for repeated calls on one recording. */
export function alignOnCurve(db: Float64Array, pieces: readonly AlignPiece[], overrides: Readonly<Record<string, number>> = {}, frac = 0.2): { words: EmkitCaption[]; report: AlignReport[] } {
  const fl = npPercentile(db, 10), pk = npPercentile(db, 97); const thr = fl + frac * (pk - fl);
  const out: EmkitCaption[] = []; const report: AlignReport[] = [];
  for (const p of pieces) {
    const { text, from: a, to: b } = p;
    let R: EmkitSpan[] = voiced(db, a, b, thr).map(([s, e]) => [Math.max(a, s), Math.min(b, e)]);
    if (!R.length) R = [[a, b]];
    const words = text.split(/\s+/).filter(Boolean); const syl = words.map((w) => emkitSyllables(w, overrides));
    const tot = syl.reduce((s, x) => s + x, 0); const vtTotal = R.reduce((s, [x, y]) => s + (y - x), 0);
    const vt = (v0: number): number => { let v = v0; for (const [s, e] of R) { if (v <= e - s) return s + v; v -= e - s; } return R[R.length - 1]![1]; };
    let acc = 0; const st: number[] = [];
    for (const n of syl) { st.push(vt((vtTotal * acc) / tot)); acc += n; }
    for (let i = 0; i < words.length; i++) {
      let t = st[i]!;
      for (let k = 0; k < R.length; k++) { const e = R[k]![1]; if (k + 1 < R.length && e <= t && t < R[k + 1]![0]) t = R[k + 1]![0]; }
      t = Math.min(Math.max(t, a), b - 0.08);
      if (i && t < st[i - 1]! + 0.08) t = st[i - 1]! + 0.08;
      st[i] = t;
    }
    words.forEach((w, i) => {
      let e = i + 1 < words.length ? st[i + 1]! : b;
      for (const [s_, e_] of R) if (s_ <= st[i]! && st[i]! < e_ && e > e_) e = e_;
      out.push({ text: (out.length ? ' ' : '') + w, startMs: pyRound(st[i]! * 1000), endMs: pyRound(e * 1000), timestampMs: null, confidence: null });
    });
    report.push({ from: a, to: b, text, voiced: R.map(([s, e]) => [pyRound(s, 2), pyRound(e, 2)]), syllables: tot, voiced_s: pyRound(vtTotal, 2), s_per_syllable: tot ? pyRound(vtTotal / tot, 3) : null });
  }
  return { words: out, report };
}

// ── checks ──────────────────────────────────────────────────────────────────────────────────────────────────────────────
export type EdgeGrade = 'ok' | 'breath' | 'speech';
export interface CutIn { id?: string; from: number; to: number; [k: string]: unknown }
export type CutCheck = CutIn & { floor_db: number; before_db: number; after_db: number; start: EdgeGrade; end: EdgeGrade };
/**
 * Every kept piece should start and end in silence: the loudest 10 ms step in the 0.1 s just OUTSIDE each edge against the
 * recording's noise floor (10th percentile): ok ≤ floor + 6 dB, breath ≤ floor + 15 dB, speech above (SPEC S9.1, F22).
 */
export function emkitCutcheck(rec: Float64Array, cuts: readonly CutIn[], look = 0.1, breathDb = 6.0, speechDb = 15.0): CutCheck[] {
  const lv = dbfs(rec); const floor = npPercentile(lv, 10);
  const grade = (v: number): EdgeGrade => (v <= floor + breathDb ? 'ok' : v <= floor + speechDb ? 'breath' : 'speech');
  const maxOf = (from: number, to: number): number => { let m = -Infinity; for (let i = Math.max(0, from); i < Math.min(to, lv.length); i++) m = Math.max(m, lv[i]!); return m === -Infinity ? -99 : m; };
  return cuts.map((c) => {
    const mb = maxOf(Math.max(0, Math.trunc((c.from - look) * 100)), Math.trunc(c.from * 100));
    const ma = maxOf(Math.trunc(c.to * 100), Math.trunc((c.to + look) * 100));
    return { ...c, floor_db: pyRound(floor, 1), before_db: pyRound(mb, 1), after_db: pyRound(ma, 1), start: grade(mb), end: grade(ma) };
  });
}
export type RateFlag = AlignReport & { ratio_to_median: number; why: string };
/**
 * Speech-rate sanity after align: a piece whose seconds-per-syllable is far from the speaker's median holds words its text
 * does not know about (a repeat / false start, too slow) or lost words (too fast). Catches Reels 44's double "tanpa" (F1).
 */
export function emkitRatecheck(report: readonly AlignReport[], low = 0.7, high = 1.4): RateFlag[] {
  const rates = report.filter((r) => r.s_per_syllable && r.syllables >= 4).map((r) => r.s_per_syllable!);
  const med = rates.length ? npMedian(rates) : 0; const flags: RateFlag[] = [];
  for (const r of report) {
    if (!r.s_per_syllable || r.syllables < 4) continue;
    const ratio = r.s_per_syllable / med;
    if (ratio > high || ratio < low) flags.push({ ...r, ratio_to_median: pyRound(ratio, 2), why: ratio > high ? 'too slow: hidden extra words (repeat/false start?)' : 'too fast: words in the text that are not in this audio' });
  }
  return flags;
}

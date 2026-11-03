import type { Caption } from "@remotion/captions";
import { FPS, TOTAL_FRAMES, sec, windowOf } from "./edit";
import type { PieceId } from "./edit";

// =====================================================================
// Reels-44 timing. Each graphic moves on a key word that you SAY, found in the transcript of the
// EDITED video (only searched inside the piece it belongs to).
// If a word is not found, the graphic uses "piece start + fallback" seconds.
// =====================================================================

const ANCHORS = [
  { key: "dataH", piece: "hook", re: /^data$/, fallback: 0.8 },
  { key: "cepatH", piece: "hook", re: /^cepat$/, fallback: 2.2 },
  { key: "listrikH", piece: "hook", re: /^listrik$/, fallback: 5.2 },
  { key: "tahunH", piece: "hook", re: /^tahun$/, fallback: 8.0 },
  { key: "masalahJ", piece: "judul", re: /^masalah$/, fallback: 0.5 },
  { key: "krisisJ", piece: "judul", re: /^krisis$/, fallback: 3.2 },
  { key: "powerJ", piece: "judul", re: /^power$/, fallback: 4.4 },
  { key: "bottleJ", piece: "judul", re: /^bottleneck$/, fallback: 5.2 },
  { key: "bangunB", piece: "bangun", re: /^membangun$/, fallback: 0.1 },
  { key: "bulanB", piece: "bangun", re: /^bulan$/, fallback: 3.4 },
  { key: "tapiB", piece: "bangun", re: /^tapi$/, fallback: 4.4 },
  { key: "garduB", piece: "bangun", re: /^gardu$/, fallback: 4.7 },
  { key: "jaringanN", piece: "beban", re: /^jaringan$/, fallback: 0.3 },
  { key: "lamaN", piece: "beban", re: /^lama$/, fallback: 1.9 },
  { key: "sanggupN", piece: "beban", re: /^sanggup$/, fallback: 3.2 },
  { key: "lonjakanN", piece: "beban", re: /^lonjakan$/, fallback: 4.6 },
  { key: "bebanN", piece: "beban", re: /^beban$/, fallback: 5.5 },
  { key: "tibaN", piece: "beban", re: /^tibatiba$/, fallback: 6.8 },
  { key: "tigaT", piece: "tiga", re: /^tiga$/, fallback: 0.2 },
  { key: "baruT", piece: "tiga", re: /^baru$/, fallback: 1.9 },
  { key: "terhambatT", piece: "tiga", re: /^terhambat$/, fallback: 2.5 },
  { key: "menungguT", piece: "tiga", re: /^menunggu$/, fallback: 4.8 },
  { key: "pemerintahT", piece: "tiga", re: /^pemerintah$/, fallback: 6.9 },
  { key: "tanpaM", piece: "modern", re: /^tanpa$/, fallback: 0.1 },
  { key: "modernM", piece: "modern", re: /^modernisasi$/, fallback: 0.5 },
  { key: "krisisM", piece: "modern", re: /^krisis$/, fallback: 4.0 },
  { key: "parahM", piece: "modern", re: /^parah$/, fallback: 6.5 },
  { key: "gimanaQ", piece: "tanya", re: /^gimana$/, fallback: 0.15 },
  { key: "solusiQ", piece: "tanya", re: /^solusi$/, fallback: 1.9 },
  { key: "masalahQ", piece: "tanya", re: /^masalah$/, fallback: 3.3 },
  { key: "solusiC", piece: "cta", re: /^solusi$/, fallback: 1.4 },
  { key: "dmC", piece: "cta", re: /^dm$/, fallback: 2.5 },
  { key: "ya", piece: "cta", re: /^ya$/, fallback: 3.1 },
] as const satisfies readonly { key: string; piece: PieceId; re: RegExp; fallback: number }[];

export type Key = (typeof ANCHORS)[number]["key"];

const norm = (t: string) => t.toLowerCase().replace(/[^a-z0-9]/g, "");

export type Cues = Record<Key, number>; // seconds on the edited timeline

export const detectCues = (words: Caption[] | null): Cues => {
  const out = {} as Cues;
  for (const a of ANCHORS) {
    const [w0, w1] = windowOf(a.piece);
    const t0 = w0 / FPS;
    const t1 = w1 / FPS;
    let found: number | null = null;
    if (words) {
      for (const w of words) {
        const t = w.startMs / 1000;
        if (t < t0 - 0.01 || t >= t1) continue;
        if (a.re.test(norm(w.text))) {
          found = t;
          break;
        }
      }
    }
    out[a.key] = found ?? t0 + a.fallback;
  }
  return out;
};

export type Win = [number, number];

export type Timeline = Record<PieceId, Win> & {
  /** frames from the start of each graphic to its key word */
  at: Record<Key, number>;
};

const MIN = 40; // shortest allowed graphic (frames)

const IDS: PieceId[] = ["hook", "clip", "judul", "bangun", "beban", "tiga", "modern", "tanya", "tahan", "cta", "poster"];

export const buildTimeline = (c: Cues): Timeline => {
  const T = {} as Record<PieceId, Win>;
  for (const id of IDS) {
    const [a, b] = windowOf(id);
    T[id] = [a, Math.max(b, a + MIN)];
  }
  const at = {} as Record<Key, number>;
  for (const a of ANCHORS) {
    const g = T[a.piece];
    at[a.key] = Math.max(6, sec(c[a.key] - 0.05) - g[0]);
  }
  return { ...T, at };
};

export { TOTAL_FRAMES };

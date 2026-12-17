// QA 2026-11-28 (Reels 58: "wajah di bubble tidak di tengah — fix biar tidak balik-balik"): the face position used to be a guess
// (the agent's or the default 0.5 / 0.33), so every slightly wrong number put the face off-centre. The prep now MEASURES it:
// small RGB frames of each cut, a skin mask (YCbCr box, the classic Chai & Ngan ranges), the largest skin region in the upper part
// of the frame (the face; hands in the lap sit lower), its centroid. No model, no download, deterministic, ~1 ms per frame.

/** The face centre as fractions of the frame (0…1), with the share of the frame the face region covers. */
export interface FacePoint { x: number; y: number; area: number }

const SKIN = { cbMin: 77, cbMax: 127, crMin: 133, crMax: 173 } as const;
/** Faces are looked for in the upper part of the frame; a talking head's hands usually sit below it. */
export const FACE_SEARCH_TOP_SHARE = 0.68;
/** A region smaller than this share of the searched area is noise (a lamp, a hand edge). */
const MIN_AREA_SHARE = 0.004;

/** The face centre in one RGB24 frame (`w` × `h`), or null when no skin region is large enough. */
export function faceCentreFromRgb(rgb: Uint8Array, w: number, h: number): FacePoint | null {
  const rows = Math.max(1, Math.floor(h * FACE_SEARCH_TOP_SHARE));
  const mask = new Uint8Array(w * rows);
  for (let y = 0; y < rows; y++) for (let x = 0; x < w; x++) {
    const i = (y * w + x) * 3, r = rgb[i]!, g = rgb[i + 1]!, b = rgb[i + 2]!;
    const cb = 128 - 0.168736 * r - 0.331264 * g + 0.5 * b, cr = 128 + 0.5 * r - 0.418688 * g - 0.081312 * b;
    if (cb >= SKIN.cbMin && cb <= SKIN.cbMax && cr >= SKIN.crMin && cr <= SKIN.crMax) mask[y * w + x] = 1;
  }
  // largest 4-connected region (iterative flood fill)
  const seen = new Uint8Array(w * rows); const stack: number[] = [];
  let best = { n: 0, sx: 0, sy: 0 };
  for (let s = 0; s < mask.length; s++) {
    if (!mask[s] || seen[s]) continue;
    let n = 0, sx = 0, sy = 0; stack.push(s); seen[s] = 1;
    while (stack.length) {
      const p = stack.pop()!, x = p % w, y = (p - x) / w;
      n++; sx += x; sy += y;
      const nb = [x > 0 ? p - 1 : -1, x < w - 1 ? p + 1 : -1, y > 0 ? p - w : -1, y < rows - 1 ? p + w : -1];
      for (const q of nb) if (q >= 0 && mask[q] && !seen[q]) { seen[q] = 1; stack.push(q); }
    }
    if (n > best.n) best = { n, sx, sy };
  }
  if (best.n < MIN_AREA_SHARE * w * rows) return null;
  return { x: (best.sx / best.n + 0.5) / w, y: (best.sy / best.n + 0.5) / h, area: best.n / (w * h) };
}

/** The face of a cut from several frames: the median x and y of the frames that found one (null when none did). */
export function medianFace(points: ReadonlyArray<FacePoint | null>): FacePoint | null {
  const ok = points.filter((p): p is FacePoint => p !== null);
  if (!ok.length) return null;
  const med = (v: number[]) => { const s = [...v].sort((a, b) => a - b); const m = s.length >> 1; return s.length % 2 ? s[m]! : (s[m - 1]! + s[m]!) / 2; };
  const r = (v: number) => Math.round(v * 1000) / 1000;
  return { x: r(med(ok.map((p) => p.x))), y: r(med(ok.map((p) => p.y))), area: r(med(ok.map((p) => p.area))) };
}

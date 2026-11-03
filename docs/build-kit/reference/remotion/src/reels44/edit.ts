import type { Caption } from "@remotion/captions";

// =====================================================================
// Reels-44 edit list ("Krisis jaringan listrik: power grid bottleneck").
// "Reels 44.mp4" (public/) is your whole raw video, turned upright, with your recorder audio on it.
// The camera started 3.938 s BEFORE the audio recorder, so the master skips the first 3.938 s of the
// video: master time = recorder time, and every time below is the time in that recording (what the PRD says).
//
//   { kind: "seg", from: 13.2, to: 18.37 }  -> use that piece of the recording (with its sound)
//   { kind: "gap", seconds: 2.0 }           -> a graphic-only moment (cards, poster)
//
// These are your last clean takes (see the PRD). Every cut sits inside a silence (checked on the loudness curve).
// =====================================================================

export const FPS = 30;
/** recorder time minus this = time in "Reels 44.mp4" (0: the master is already cut to the recorder) */
export const OFFSET = 0;

export type PieceId = "hook" | "clip" | "judul" | "bangun" | "beban" | "tiga" | "modern" | "tanya" | "tahan" | "cta" | "poster";

/** where your face is in this piece of the recording: [x, y, zoom]  */
export type Face = [number, number, number];

export type Item =
  | { kind: "seg"; id: PieceId; from: number; to: number; note?: string; face?: Face }
  | { kind: "gap"; id: PieceId; seconds: number; note?: string };

export const ITEMS: Item[] = [
  // the hook is the 2nd try: the 1st ends with "...kabel listrik biasa?" (wrong word); "Bikin" is the short start of the 2nd try, a 1.1 s pause follows
  { kind: "seg", id: "hook", from: 13.88, to: 14.45, note: "Bikin" },
  { kind: "seg", id: "hook", from: 15.35, to: 23.39, note: "gedung data center AI itu sangat cepat, tapi kenapa menyambungkannya ke kabel listrik bisa nunggu sampai 5 tahun?" },
  // the EBS clip (08:25-08:33) cannot be checked: a silent drawn card is used instead
  { kind: "gap", id: "clip", seconds: 2.8, note: "drawn card (replaces the source clip)" },
  // 2nd try of "Inilah masalah..." (the 1st, 32.64-34.27, stops after "masalah tersembunyi"); the pause between the two halves is shortened
  { kind: "seg", id: "judul", from: 34.55, to: 37.46, note: "Inilah masalah tersembunyi yang jarang dibahas:" },
  { kind: "seg", id: "judul", from: 37.74, to: 40.74, note: "krisis jaringan listrik atau power grid bottleneck!" },
  // the sentence breaks after "tapi gardu" (50.27); you carry on with "dan jaringan transmisi..." after a pause: the join is clean (checked by listening)
  { kind: "seg", id: "bangun", from: 44.90, to: 50.27, note: "Membangun server AI memang bisa selesai dalam hitungan bulan, tapi gardu" },
  // 3rd try (the 1st two, 65.15-67.57 and 68.12-68.90, stop after "jaringan transmisi" / "jaring-")
  { kind: "seg", id: "beban", from: 69.10, to: 77.63, note: "dan jaringan transmisi listrik lama tidak sanggup menampung lonjakan beban daya yang tiba-tiba atau dadakan." },
  { kind: "seg", id: "tiga", from: 85.19, to: 93.43, note: "Tiga perempat data center baru terhambat operasionalnya hanya karena menunggu giliran sambungan listrik dari pemerintah." },
  // last of 4 tries (96.9, 105.45 and 111.28 each stop after a few words)
  // the 4th try is kept whole: it starts "Tanpa modernisasi jaringan ..." (an earlier short "Tanpa modernisasi" at 117.1-118.5 was a false start and is dropped, it made "tanpa" heard twice)
  { kind: "seg", id: "modern", from: 118.81, to: 125.04, note: "Tanpa modernisasi jaringan transmisi daya, krisis energi AI bakal makin parah." },
  // your closing question: a 2.3 s pause in the middle is shortened
  // in this take you look down while saying "Gimana menurut kalian": the face bubble is hidden for this piece
  { kind: "seg", id: "tanya", from: 125.04, to: 126.7, note: "Gimana menurut kalian" },
  { kind: "seg", id: "tanya", from: 128.74, to: 131.72, note: "solusi mengatasi masalah ini?" },
  { kind: "gap", id: "tahan", seconds: 0.8, note: "silent hold on the question card" },
  // your own call to action ("Tulis pendapat kalian di kolom komentar ya" and "Link aku ada di bio" are skipped to stay under 1 minute)
  { kind: "seg", id: "cta", from: 136.04, to: 139.58, note: "Dan kalau kalian butuh solusi data center, bisa DM aku ya." },
  // silent class poster, music up (time to scan the QR code)
  { kind: "gap", id: "poster", seconds: 3.2, note: "class poster" },
];

export const sec = (s: number) => Math.round(s * FPS);

export type Placed = { item: Item; start: number; frames: number; index: number };

export const PLACED: Placed[] = (() => {
  let t = 0;
  return ITEMS.map((item, index) => {
    const frames = item.kind === "gap" ? Math.max(1, sec(item.seconds)) : Math.max(1, sec(item.to - item.from));
    const p = { item, start: t, frames, index };
    t += frames;
    return p;
  });
})();

export const TOTAL_FRAMES = PLACED.reduce((n, p) => n + p.frames, 0);

/** first and last frame of everything that belongs to one id */
export const windowOf = (id: PieceId): [number, number] => {
  const ps = PLACED.filter((p) => p.item.id === id);
  return [ps[0].start, ps[ps.length - 1].start + ps[ps.length - 1].frames];
};

/**
 * Moves every transcript word (recorder time) onto the edited timeline (output time).
 * Words whose middle falls outside every kept piece are dropped (they were cut).
 */
export const mapWords = (words: Caption[]): Caption[] => {
  const out: Caption[] = [];
  for (const w of words) {
    const mid = (w.startMs + w.endMs) / 2000;
    const t0 = w.startMs / 1000;
    const home =
      PLACED.find((p) => p.item.kind === "seg" && t0 >= p.item.from - 0.03 && t0 < p.item.to) ??
      PLACED.find((p) => p.item.kind === "seg" && mid >= p.item.from && mid < p.item.to);
    if (!home || home.item.kind !== "seg") continue;
    const shift = home.start / FPS - home.item.from;
    out.push({
      ...w,
      startMs: Math.max((home.start / FPS) * 1000, w.startMs + shift * 1000),
      endMs: Math.min(((home.start + home.frames) / FPS) * 1000, w.endMs + shift * 1000),
      timestampMs: w.timestampMs === null ? null : w.timestampMs + shift * 1000,
    });
  }
  return out;
};

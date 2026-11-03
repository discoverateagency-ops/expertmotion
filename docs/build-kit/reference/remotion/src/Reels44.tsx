import React, { useMemo } from "react";
import { AbsoluteFill, Easing, Sequence, interpolate, staticFile, useCurrentFrame } from "remotion";
import { Audio, Video } from "@remotion/media";
import type { Caption } from "@remotion/captions";
import { CaptionsView, prepareCaptions, useCaptionFile } from "./reels2/Captions";
import type { WordFix } from "./reels2/Captions";
import { videoSrc } from "./videoSrc";
import { Backdrop } from "./reels2/graphics";
import { FPS, OFFSET, PLACED, TOTAL_FRAMES, mapWords, sec } from "./reels44/edit";
import type { Face, PieceId } from "./reels44/edit";
import { buildTimeline, detectCues } from "./reels44/cues";
import type { Timeline } from "./reels44/cues";
import { AskCard, BangunScene, BebanScene, ClipCard, CtaOverlay, HookChip, HookIcons, JudulScene, ModernScene, PosterCta, TigaScene } from "./reels44/graphics";

// Reels-44: "Krisis jaringan listrik (power grid bottleneck)".
// Portrait 1080 x 1920, 30 fps. The video is built from your raw recording ("Reels 44.mp4"):
//   - src/reels44/edit.ts      = which pieces of the recording are used (the cut list, = the PRD)
//   - src/reels44/cues.ts      = the key words that move each graphic
//   - src/reels44/graphics.tsx = the graphics (full page, you stay in a face bubble)
// Subtitles are drawn here (Bahasa Indonesia). Their text is what you said; the timing comes from your voice
// (public/reels44-words.json).
// Music: public/reels44/music.mp3 (CC0, same track as Reels 34 and 42; see the PRD for the source).
// Sound effects: public/reels44/*.wav (synthesised tones and filtered noise, no copyright).
// Zoom: every piece of you has a slow punch-in / punch-out, and a quick "zoom pop" on key words (see ZOOM_POPS below).
// Tip: drag a <Sequence> in the Studio timeline to move a graphic or a sound.

const FIXES: WordFix[] = [[/^ai$/i, "AI"], [/^dm$/i, "DM"]];

const SAFE_WORDS = ["modernisasi", "solusi"];
const DANGER_WORDS = ["krisis", "bottleneck", "terhambat", "parah", "tahun"];

// Music level (0-1). The install step evens the track out to a standard loudness.
const MUSIC_VOLUME = 0.3;
// Sound-effect level (0-1): about 15 dB under your voice.
const SFX_VOLUME = 0.55;

// Your face bubble (shown while a full-page graphic is on screen)
const BUBBLE = 260;
const BUBBLE_TOP = 1640;
const DEFAULT_FACE: Face = [520, 610, 0.62];

const SEG_FADE = 2; // frames of audio fade at each cut (no clicks)

const cleanTranscript = (raw: Caption[]): Caption[] => prepareCaptions(raw, FIXES);

const bump = (f: number, at: number) => interpolate(f, [at, at + 4, at + 15], [0, 1, 0], { extrapolateLeft: "clamp", extrapolateRight: "clamp", easing: Easing.out(Easing.cubic) });

// ---------------------------------------------------------------------
// One piece of your recording (video + your voice), with a slow punch-in (or punch-out)
// and quick "zoom pops" on key words. `pops` are global frames.
// ---------------------------------------------------------------------
const SegmentView: React.FC<{ from: number; start: number; frames: number; index: number; pops: number[] }> = ({ from, start, frames, index, pops }) => {
  const frame = useCurrentFrame();
  const levels: [number, number][] = [
    [1.12, 1.2],
    [1.28, 1.36],
    [1.12, 1.19],
    [1.28, 1.35],
  ];
  const [z0, z1] = levels[index % levels.length];
  const base = interpolate(frame, [0, frames], [z0, z1], { easing: Easing.linear, extrapolateRight: "clamp" });
  const pop = pops.reduce((m, g) => Math.max(m, bump(frame, g - start)), 0);
  const scale = base + 0.1 * pop;
  const volume = (f: number) =>
    interpolate(f, [0, SEG_FADE, frames - SEG_FADE, frames], [0, 1, 1, 0], {
      extrapolateLeft: "clamp",
      extrapolateRight: "clamp",
    });
  return (
    <AbsoluteFill style={{ transformOrigin: "50% 36%", scale }}>
      <Video name="Speaker" src={videoSrc("Reels 44.mp4")} trimBefore={sec(from - OFFSET)} volume={volume} />
    </AbsoluteFill>
  );
};

// ---------------------------------------------------------------------
// You, in a round bubble, while a full-page graphic covers the screen.
// ---------------------------------------------------------------------
const SegBubble: React.FC<{ from: number; start: number; ranges: [number, number][]; face?: Face }> = ({ from, start, ranges, face }) => {
  const [FACE_X, FACE_Y, BUBBLE_SCALE] = face ?? DEFAULT_FACE;
  const local = useCurrentFrame();
  const frame = start + local;
  const merged: [number, number][] = [];
  [...ranges]
    .sort((a, b) => a[0] - b[0])
    .forEach((r) => {
      const last = merged[merged.length - 1];
      if (last && r[0] - last[1] < 30) last[1] = Math.max(last[1], r[1]);
      else merged.push([r[0], r[1]]);
    });
  const base = merged.reduce((m, [a, b]) => {
    const f = Math.max(1, Math.min(8, Math.floor((b - a) / 4)));
    return Math.max(
      m,
      interpolate(frame, [a, a + f, b - f, b], [0, 1, 1, 0], {
        extrapolateLeft: "clamp",
        extrapolateRight: "clamp",
      }),
    );
  }, 0);
  const opacity = base * Math.min(1, local / 8);
  if (opacity <= 0) return null;
  return (
    <div
      style={{
        position: "absolute",
        left: (1080 - BUBBLE) / 2,
        top: BUBBLE_TOP,
        width: BUBBLE,
        height: BUBBLE,
        borderRadius: "50%",
        overflow: "hidden",
        border: "6px solid #FFD43B",
        boxShadow: "0 12px 40px rgba(0,0,0,0.6)",
        opacity,
        scale: String(0.85 + 0.15 * opacity),
        backgroundColor: "#000",
      }}
    >
      <div
        style={{
          position: "absolute",
          left: 0,
          top: 0,
          width: 1080,
          height: 1920,
          transformOrigin: "0 0",
          translate: `${BUBBLE / 2 - FACE_X * BUBBLE_SCALE}px ${BUBBLE / 2 - FACE_Y * BUBBLE_SCALE}px`,
          scale: String(BUBBLE_SCALE),
        }}
      >
        <Video src={videoSrc("Reels 44.mp4")} trimBefore={sec(from - OFFSET)} muted style={{ width: 1080, height: 1920 }} />
      </div>
    </div>
  );
};

// ---------------------------------------------------------------------
// A full-page graphic with a slow push-in, plus quick snap-zooms on its big numbers.
// ---------------------------------------------------------------------
const Zoomy: React.FC<{ snaps?: number[]; children: React.ReactNode }> = ({ snaps = [], children }) => {
  const frame = useCurrentFrame();
  const slow = interpolate(frame, [0, 200], [1, 1.05], { extrapolateRight: "clamp", easing: Easing.linear });
  const snap = snaps.reduce((m, f) => Math.max(m, bump(frame, f)), 0);
  return <AbsoluteFill style={{ transformOrigin: "50% 42%", scale: slow + 0.05 * snap }}>{children}</AbsoluteFill>;
};

// ---------------------------------------------------------------------
// One short sound effect (made for this Reel), placed on the timeline at a global frame.
// ---------------------------------------------------------------------
const Sfx: React.FC<{ name: "whoosh" | "pop" | "click" | "tick" | "ding" | "rise"; at: number; vol?: number }> = ({ name, at, vol = 1 }) => (
  <Sequence name={`SFX ${name}`} from={Math.max(0, Math.round(at))} durationInFrames={70}>
    <Audio src={staticFile(`reels44/${name}.wav`)} volume={SFX_VOLUME * vol} />
  </Sequence>
);

export const Reels44: React.FC = () => {
  const raw = useCaptionFile("reels44-words.json");
  const words = useMemo(() => (raw ? mapWords(cleanTranscript(raw)).sort((a, b) => a.startMs - b.startMs) : null), [raw]);
  const cues = useMemo(() => detectCues(words), [words]);
  const T: Timeline = useMemo(() => buildTimeline(cues), [cues]);
  const dur = (r: [number, number]) => r[1] - r[0];
  const g = (id: PieceId, key: keyof Timeline["at"]) => T[id][0] + T.at[key];

  const volume = (f: number) => {
    // a little louder while you are silent (drawn card, question card, poster), soft start, fade out over the last 2.5 s
    const up = (w: [number, number]) =>
      interpolate(f, [w[0] - 6, w[0] + 6, w[1] - 6, w[1] + 6], [0, 1, 1, 0], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
    const lift = 1 + 0.5 * Math.max(up(T.poster), up(T.clip), up(T.tahan));
    const fade = interpolate(f, [0, 15, TOTAL_FRAMES - 75, TOTAL_FRAMES], [0, 1, 1, 0], {
      extrapolateLeft: "clamp",
      extrapolateRight: "clamp",
    });
    return MUSIC_VOLUME * lift * fade;
  };

  // the bubble is hidden while you look down ("Gimana menurut kalian", end of "parah"): it comes back with "solusi mengatasi masalah ini?"
  const tanya2 = PLACED.find((p) => p.item.kind === "seg" && p.item.id === "tanya" && p.item.from > 128)!;
  const bubbleRanges: [number, number][] = [T.judul, T.bangun, T.beban, T.tiga, [T.modern[0], T.modern[1] - 8], [tanya2.start, T.tahan[1]]];

  // quick zoom pops on key words (global frames)
  const ZOOM_POPS: number[] = [g("hook", "dataH"), g("hook", "listrikH"), g("hook", "tahunH"), g("cta", "solusiC"), g("cta", "dmC")];
  // snap-zooms inside the graphics (frames from the start of each graphic)
  const JUDUL_SNAPS = [T.at.bottleJ];
  const BANGUN_SNAPS = [T.at.bulanB + 52];
  const BEBAN_SNAPS = [T.at.lonjakanN + 20];
  const TIGA_SNAPS = [T.at.terhambatT + 16];
  const MODERN_SNAPS = [T.at.parahM];

  return (
    <AbsoluteFill style={{ backgroundColor: "black" }}>
      {/* ---------- You: the kept pieces of your recording, in order ---------- */}
      {PLACED.map((p) =>
        p.item.kind === "seg" ? (
          <Sequence key={p.index} name={`Cut ${p.index + 1}`} from={p.start} durationInFrames={p.frames}>
            <SegmentView from={p.item.from} start={p.start} frames={p.frames} index={p.index} pops={ZOOM_POPS} />
          </Sequence>
        ) : null,
      )}

      {/* ---------- Music (CC0) ---------- */}
      <Sequence name="Music" durationInFrames={TOTAL_FRAMES}>
        <Audio src={staticFile("reels44/music.mp3")} volume={volume} />
      </Sequence>

      {/* ---------- Hook: chip above your head + icons and the "4-10 tahun" stamp ---------- */}
      <Sequence name="Hook chip" from={T.hook[0] + sec(0.1)} durationInFrames={Math.max(1, dur(T.hook) - sec(0.1))}>
        <HookChip at={T.at} />
      </Sequence>
      <Sequence name="Hook ikon" from={T.hook[0]} durationInFrames={dur(T.hook)}>
        <HookIcons at={T.at} />
      </Sequence>

      {/* ---------- Silent drawn card (replaces the EBS clip), ILLUSTRATION ---------- */}
      <Sequence name="Kartu ilustrasi (EBS)" from={T.clip[0]} durationInFrames={dur(T.clip)}>
        <ClipCard />
      </Sequence>

      {/* ---------- One dark backdrop under all full-page graphics: between two graphics you never see the raw video (smooth hand-over) ---------- */}
      <Sequence name="Latar gelap" from={T.judul[0]} durationInFrames={T.tahan[1] - T.judul[0]}>
        <Backdrop />
      </Sequence>

      {/* ---------- Full-page graphics ---------- */}
      {/* "Inilah masalah tersembunyi yang jarang dibahas: krisis jaringan listrik atau power grid bottleneck!" */}
      <Sequence name="Power grid bottleneck" from={T.judul[0]} durationInFrames={dur(T.judul)}>
        <Zoomy snaps={JUDUL_SNAPS}>
          <JudulScene at={T.at} />
        </Zoomy>
      </Sequence>

      {/* "Membangun server AI memang bisa selesai dalam hitungan bulan, tapi gardu" */}
      <Sequence name="Bangun vs sambungan" from={T.bangun[0]} durationInFrames={dur(T.bangun)}>
        <Zoomy snaps={BANGUN_SNAPS}>
          <BangunScene at={T.at} />
        </Zoomy>
      </Sequence>

      {/* "dan jaringan transmisi listrik lama tidak sanggup menampung lonjakan beban daya yang tiba-tiba atau dadakan." */}
      <Sequence name="Beban melonjak" from={T.beban[0]} durationInFrames={dur(T.beban)}>
        <Zoomy snaps={BEBAN_SNAPS}>
          <BebanScene at={T.at} />
        </Zoomy>
      </Sequence>

      {/* "Tiga perempat data center baru terhambat ..." (the card shows the sourced 30-50%) */}
      <Sequence name="Data center terhambat" from={T.tiga[0]} durationInFrames={dur(T.tiga)}>
        <Zoomy snaps={TIGA_SNAPS}>
          <TigaScene at={T.at} />
        </Zoomy>
      </Sequence>

      {/* "Tanpa modernisasi jaringan transmisi daya, krisis energi AI bakal makin parah." (OPINI) */}
      <Sequence name="Modernisasi (OPINI)" from={T.modern[0]} durationInFrames={dur(T.modern)}>
        <Zoomy snaps={MODERN_SNAPS}>
          <ModernScene at={T.at} />
        </Zoomy>
      </Sequence>

      {/* ---------- Your closing question (spoken), then a short silent hold: OPINI ---------- */}
      <Sequence name="Pertanyaan penutup (OPINI)" from={T.tanya[0]} durationInFrames={T.tahan[1] - T.tanya[0]}>
        <AskCard at={T.at} />
      </Sequence>

      {/* ---------- Your own call to action: solusi data center ---------- */}
      <Sequence name="Solusi data center" from={T.cta[0]} durationInFrames={dur(T.cta)}>
        <CtaOverlay at={T.at} />
      </Sequence>

      {/* ---------- You in a bubble (follows the cuts) ---------- */}
      {PLACED.map((p) =>
        p.item.kind === "seg" ? (
          <Sequence key={`b${p.index}`} name={`Bubble ${p.index + 1}`} from={p.start} durationInFrames={p.frames}>
            <SegBubble from={p.item.from} start={p.start} ranges={bubbleRanges} face={p.item.face} />
          </Sequence>
        ) : null,
      )}

      {/* ---------- Class poster (StartHustler) with your handle: its own silent piece ---------- */}
      <Sequence name="Poster kelas" from={T.poster[0]} durationInFrames={dur(T.poster)}>
        <PosterCta />
      </Sequence>

      {/* ---------- Sound effects (quiet, under your voice) ---------- */}
      <Sfx name="whoosh" at={T.hook[0] + 3} vol={0.5} />
      <Sfx name="pop" at={g("hook", "dataH") - 2} vol={0.8} />
      <Sfx name="pop" at={g("hook", "listrikH") - 2} vol={0.8} />
      <Sfx name="rise" at={g("hook", "tahunH") - 16} vol={0.6} />
      <Sfx name="click" at={g("hook", "tahunH") - 4} vol={1} />
      <Sfx name="whoosh" at={T.clip[0] - 4} />
      <Sfx name="tick" at={T.clip[0] + 14} vol={0.6} />
      <Sfx name="tick" at={T.clip[0] + 34} vol={0.6} />
      <Sfx name="tick" at={T.clip[0] + 54} vol={0.6} />
      <Sfx name="ding" at={T.clip[0] + 68} vol={0.5} />
      <Sfx name="whoosh" at={T.judul[0] - 4} />
      <Sfx name="pop" at={g("judul", "masalahJ") - 2} vol={0.6} />
      <Sfx name="rise" at={g("judul", "krisisJ") - 8} vol={0.6} />
      <Sfx name="pop" at={g("judul", "powerJ") - 4} vol={0.8} />
      <Sfx name="click" at={g("judul", "bottleJ") - 2} vol={1} />
      <Sfx name="ding" at={g("judul", "bottleJ") + 14} vol={0.5} />
      <Sfx name="whoosh" at={T.bangun[0] - 4} />
      {Array.from({ length: 5 }).map((_, i) => (
        <Sfx key={`b1${i}`} name="tick" at={g("bangun", "bulanB") - 52 + i * 6} vol={0.35} />
      ))}
      <Sfx name="click" at={g("bangun", "bulanB") - 20} vol={0.8} />
      <Sfx name="rise" at={g("bangun", "bulanB") + 2} vol={0.6} />
      {Array.from({ length: 8 }).map((_, i) => (
        <Sfx key={`b2${i}`} name="tick" at={g("bangun", "bulanB") + 8 + i * 5} vol={0.35} />
      ))}
      <Sfx name="ding" at={g("bangun", "bulanB") + 52} vol={0.7} />
      <Sfx name="whoosh" at={T.beban[0] - 4} />
      <Sfx name="pop" at={g("beban", "jaringanN") - 2} vol={0.6} />
      <Sfx name="pop" at={g("beban", "lamaN") - 4} vol={0.7} />
      <Sfx name="rise" at={g("beban", "lonjakanN") - 10} vol={0.6} />
      <Sfx name="click" at={g("beban", "lonjakanN") + 20} vol={1} />
      <Sfx name="pop" at={g("beban", "tibaN") - 4} vol={0.9} />
      <Sfx name="ding" at={g("beban", "bebanN") + 40} vol={0.6} />
      <Sfx name="whoosh" at={T.tiga[0] - 4} />
      <Sfx name="pop" at={g("tiga", "baruT") - 8} vol={0.6} />
      {Array.from({ length: 5 }).map((_, i) => (
        <Sfx key={`lk${i}`} name="click" at={g("tiga", "terhambatT") + i * 4 + 6} vol={0.6} />
      ))}
      <Sfx name="ding" at={g("tiga", "terhambatT") + 16} vol={0.8} />
      <Sfx name="pop" at={g("tiga", "menungguT") - 4} vol={0.7} />
      <Sfx name="pop" at={g("tiga", "pemerintahT") - 8} vol={0.7} />
      <Sfx name="whoosh" at={T.modern[0] - 4} />
      <Sfx name="pop" at={g("modern", "tanpaM")} vol={0.6} />
      <Sfx name="pop" at={g("modern", "modernM") - 4} vol={0.8} />
      <Sfx name="rise" at={g("modern", "krisisM") - 8} vol={0.6} />
      <Sfx name="pop" at={g("modern", "parahM") - 2} vol={0.9} />
      <Sfx name="rise" at={T.tanya[0] - 2} vol={0.7} />
      <Sfx name="pop" at={g("tanya", "gimanaQ") + 2} vol={0.8} />
      <Sfx name="pop" at={g("tanya", "solusiQ") - 10} vol={0.7} />
      <Sfx name="pop" at={g("tanya", "solusiQ") + 6} vol={0.7} />
      <Sfx name="pop" at={g("tanya", "masalahQ") - 6} vol={0.7} />
      <Sfx name="ding" at={g("tanya", "masalahQ") + 14} vol={0.6} />
      <Sfx name="pop" at={g("cta", "solusiC") - 4} vol={0.8} />
      {Array.from({ length: 6 }).map((_, i) => (
        <Sfx key={`dt${i}`} name="tick" at={g("cta", "dmC") + i * 3} vol={0.35} />
      ))}
      <Sfx name="ding" at={g("cta", "ya") + 2} vol={0.8} />
      <Sfx name="rise" at={T.poster[0] - 12} vol={0.6} />
      <Sfx name="whoosh" at={T.poster[0] - 2} vol={0.9} />

      {/* ---------- Subtitles (always on top) ---------- */}
      {/* three groups, so a subtitle does not linger over the silent drawn card or the silent hold on the question */}
      {words ? <CaptionsView captions={words.filter((w) => w.startMs < (T.clip[0] / FPS) * 1000)} safeWords={SAFE_WORDS} dangerWords={DANGER_WORDS} top={1455} fontSize={68} /> : null}
      {words ? (
        <CaptionsView
          captions={words.filter((w) => w.startMs >= (T.clip[1] / FPS) * 1000 && w.startMs < (T.tahan[0] / FPS) * 1000)}
          safeWords={SAFE_WORDS}
          dangerWords={DANGER_WORDS}
          top={1455}
          fontSize={68}
        />
      ) : null}
      {words ? <CaptionsView captions={words.filter((w) => w.startMs >= (T.tahan[1] / FPS) * 1000)} safeWords={SAFE_WORDS} dangerWords={DANGER_WORDS} top={1455} fontSize={68} /> : null}
    </AbsoluteFill>
  );
};

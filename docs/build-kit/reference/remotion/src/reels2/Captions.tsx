import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  AbsoluteFill,
  Easing,
  Sequence,
  interpolate,
  staticFile,
  useCurrentFrame,
  useDelayRender,
  useVideoConfig,
} from "remotion";
import { createTikTokStyleCaptions } from "@remotion/captions";
import type { Caption, TikTokPage } from "@remotion/captions";
import { C, FONT } from "./theme";

// How long one subtitle "page" may stay (ms). Lower = fewer words on screen.
const SWITCH_CAPTIONS_EVERY_MS = 900;

// Words that get a permanent colour (lower-case, without punctuation).
// (punctuation is ignored, so "Jev," and "kilat." also match)
export const DEFAULT_SAFE_WORDS = ["jev", "satpam", "aman", "instan", "kilat", "menjaga"];
export const DEFAULT_DANGER_WORDS = ["jahat", "nge-hack", "toksik", "ngaco", "dikerjain", "menghadangnya"];

const wordColor = (text: string, safe: string[], danger: string[]): string | null => {
  const w = text.trim().toLowerCase().replace(/[^a-z0-9\-]/g, "");
  if (safe.includes(w)) return C.safe;
  if (danger.includes(w)) return C.danger;
  return null;
};

// =====================================================================
// Loading + cleaning the transcript
// =====================================================================

/** Reads a transcript JSON from public/. Holds the render until it is loaded. */
export const useCaptionFile = (file: string): Caption[] | null => {
  const [captions, setCaptions] = useState<Caption[] | null>(null);
  const { delayRender, continueRender, cancelRender } = useDelayRender();
  const [handle] = useState(() => delayRender(`Loading ${file}`));

  const load = useCallback(async () => {
    try {
      const res = await fetch(staticFile(file));
      if (!res.ok) {
        throw new Error(
          `public/${file} not found. Create it first (see the transcribe script), then refresh Studio.`,
        );
      }
      setCaptions(await res.json());
      continueRender(handle);
    } catch (e) {
      cancelRender(e);
    }
  }, [file, continueRender, cancelRender, handle]);

  useEffect(() => {
    load();
  }, [load]);

  return captions;
};

/** [pattern, replacement] — fixes words Whisper often mishears. Matched on the bare word. */
export type WordFix = [RegExp, string];

const isPunctuation = (t: string) => /^[\s.,!?;:…"'()-]+$/.test(t);

/**
 * Whisper returns word FRAGMENTS (" mend", "apat", "kan"). This glues the
 * fragments back into whole words, applies word fixes, and puts a page break
 * after every sentence end.  Safe to run on an already-clean transcript.
 */
export const prepareCaptions = (raw: Caption[], fixes: WordFix[] = []): Caption[] => {
  const words: Caption[] = [];

  for (const c of raw) {
    const text = c.text;
    if (!text || !text.trim()) continue;
    if (/^\s*\[_.*_\]\s*$/.test(text)) continue; // whisper special tokens

    const startsNewWord = words.length === 0 || /^\s/.test(text);
    if (startsNewWord) {
      words.push({
        ...c,
        text: (words.length === 0 ? "" : " ") + text.trim(),
        pageBreakAfter: undefined,
      } as Caption);
    } else {
      const last = words[words.length - 1];
      last.text += text.trim();
      if (!isPunctuation(text)) {
        last.endMs = Math.max(last.endMs, c.endMs);
        last.timestampMs = Math.round((last.startMs + last.endMs) / 2);
      }
    }
  }

  return words.map((w) => {
    const lead = w.text.match(/^\s*/)?.[0] ?? "";
    let body = w.text.trim();
    const trail = body.match(/[.,!?;:…]+$/)?.[0] ?? "";
    let bare = trail ? body.slice(0, -trail.length) : body;
    for (const [re, replacement] of fixes) {
      if (re.test(bare)) {
        bare = replacement;
        break;
      }
    }
    body = bare + trail;
    const endsSentence = /[.!?]$/.test(body);
    return {
      ...w,
      text: lead + body,
      ...(endsSentence ? { pageBreakAfter: true } : {}),
    } as Caption;
  });
};

// =====================================================================
// Rendering
// =====================================================================

const CaptionPage: React.FC<{
  page: TikTokPage;
  safe: string[];
  danger: string[];
  top: number;
  fontSize: number;
}> = ({ page, safe, danger, top, fontSize }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const absoluteTimeMs = page.startMs + (frame / fps) * 1000;

  return (
    <AbsoluteFill
      style={{
        justifyContent: "flex-start",
        alignItems: "center",
        top,
        paddingLeft: 90,
        paddingRight: 90,
      }}
    >
      <div
        style={{
          fontFamily: FONT,
          fontWeight: 800,
          fontSize,
          lineHeight: 1.18,
          textAlign: "center",
          whiteSpace: "pre-wrap",
          wordSpacing: "0.14em",
          color: C.white,
          textShadow:
            "0 0 6px rgba(0,0,0,0.9), 0 4px 0 rgba(0,0,0,0.85), 0 8px 24px rgba(0,0,0,0.6)",
          scale: interpolate(frame, [0, 5], [0.85, 1], {
            extrapolateLeft: "clamp",
            extrapolateRight: "clamp",
            easing: Easing.bezier(0.16, 1, 0.3, 1),
          }),
        }}
      >
        {page.tokens.map((token, i) => {
          const active = token.fromMs <= absoluteTimeMs && token.toMs > absoluteTimeMs;
          const special = wordColor(token.text, safe, danger);
          const lead = token.text.match(/^\s*/)?.[0] ?? "";
          return (
            <React.Fragment key={`${token.fromMs}-${i}`}>
              {lead}
              <span
                style={{
                  color: active ? C.accent : special ?? C.white,
                  display: "inline-block",
                  scale: active ? "1.05" : "1",
                }}
              >
                {token.text.trim()}
              </span>
            </React.Fragment>
          );
        })}
      </div>
    </AbsoluteFill>
  );
};

/** Draws already-loaded captions (use this when you load the file yourself). */
export const CaptionsView: React.FC<{
  captions: Caption[];
  safeWords?: string[];
  dangerWords?: string[];
  /** distance from the top of the frame (default 1215, used by Reels 2) */
  top?: number;
  /** subtitle size in px (default 76, used by Reels 2) */
  fontSize?: number;
}> = ({
  captions,
  safeWords = DEFAULT_SAFE_WORDS,
  dangerWords = DEFAULT_DANGER_WORDS,
  top = 1215,
  fontSize = 76,
}) => {
  const { fps } = useVideoConfig();

  const pages = useMemo(
    () =>
      createTikTokStyleCaptions({
        captions,
        combineTokensWithinMilliseconds: SWITCH_CAPTIONS_EVERY_MS,
      }).pages,
    [captions],
  );

  return (
    <AbsoluteFill>
      {pages.map((page, index) => {
        const next = pages[index + 1] ?? null;
        const startFrame = Math.round((page.startMs / 1000) * fps);
        const endFrame = Math.round(
          Math.min(
            next ? (next.startMs / 1000) * fps : Infinity,
            ((page.startMs + page.durationMs) / 1000) * fps + 6,
          ),
        );
        const durationInFrames = endFrame - startFrame;
        if (durationInFrames <= 0) return null;
        return (
          <Sequence
            key={index}
            name="Subtitle"
            from={startFrame}
            durationInFrames={durationInFrames}
            layout="none"
          >
            <CaptionPage page={page} safe={safeWords} danger={dangerWords} top={top} fontSize={fontSize} />
          </Sequence>
        );
      })}
    </AbsoluteFill>
  );
};

/** Reels-2 style: load a clean transcript file and draw it. */
export const Captions: React.FC<{ file: string }> = ({ file }) => {
  const captions = useCaptionFile(file);
  if (!captions) return null;
  return <CaptionsView captions={captions} />;
};

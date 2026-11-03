import React from "react";
import { interpolate, spring, useCurrentFrame, useVideoConfig } from "remotion";
import { C, FONT } from "../reels2/theme";
import { clamp, usePop } from "../reels2/graphics";

// Shared pieces for the Reels-4 graphics.
// Every graphic is now FULL PAGE (1080 x 1920), so it never covers your face by accident:
// you stay visible in a small face bubble (see FaceBubble in Reels4.tsx) and the subtitles
// are drawn on top at y1455.
//   Layout:  title 110  -  content 300-1230  -  source tag 1285  -  subtitles 1455+  -  face bubble 1640+

export const PANEL_H = 1920; // full page
export const TAG_TOP = 1285;

/** Full-page graphic: slides in from the top, slides back up at the end. */
export const Panel: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const frame = useCurrentFrame();
  const { fps, durationInFrames } = useVideoConfig();
  const inn = spring({ frame, fps, config: { damping: 18, stiffness: 170 } });
  const out = interpolate(frame, [durationInFrames - 8, durationInFrames], [0, 1], clamp);
  const y = -(1 - inn) * 260 - out * 260;
  return (
    <div
      style={{
        position: "absolute",
        top: 0,
        left: 0,
        width: 1080,
        height: PANEL_H,
        overflow: "hidden",
        translate: `0px ${y}px`,
        opacity: Math.min(1, inn * 1.6) * (1 - out),
      }}
    >
      {children}
    </div>
  );
};

/** Small outlined label, e.g. "ilustrasi". */
export const Pill: React.FC<{ children: React.ReactNode; top: number; color?: string }> = ({
  children,
  top,
  color = C.muted,
}) => {
  const p = usePop(6);
  return (
    <div
      style={{
        position: "absolute",
        top,
        left: 0,
        right: 0,
        display: "flex",
        justifyContent: "center",
        opacity: p.opacity,
      }}
    >
      <div
        style={{
          fontFamily: FONT,
          fontWeight: 600,
          fontSize: 28,
          color,
          border: `2px solid ${color}`,
          borderRadius: 999,
          padding: "6px 24px",
        }}
      >
        {children}
      </div>
    </div>
  );
};

export const Bolt: React.FC<{ size: number; color?: string; glow?: number }> = ({
  size,
  color = C.accent,
  glow = 0.6,
}) => (
  <svg width={size} height={size} viewBox="0 0 100 100" style={{ overflow: "visible" }}>
    <path
      d="M58 4 L18 58 H46 L40 96 L82 40 H54 Z"
      fill={color}
      style={{ filter: `drop-shadow(0 0 ${18 * glow}px ${color})` }}
    />
  </svg>
);

/** spring that starts at `delay` frames after the graphic starts (0 before that). */
export const useSpring = (delay: number, damping = 14) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  return spring({ frame: frame - delay, fps, config: { damping } });
};

/** Card background used everywhere. */
export const CARD = "#141B33";

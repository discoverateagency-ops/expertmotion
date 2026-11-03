import React from "react";
import { AbsoluteFill, Easing, Img, interpolate, staticFile, useCurrentFrame, useVideoConfig } from "remotion";
import { C, FONT } from "../reels2/theme";
import { Backdrop, SourceTag, clamp } from "../reels2/graphics";
import { Panel, TAG_TOP, useSpring } from "../reels4/ui";
import type { Key } from "./cues";

// Reels-44 graphics: "Krisis jaringan listrik (power grid bottleneck)".
// Full page (1080 x 1920) except the hook, the closing call to action and the poster, which sit on your video.
// Subtitles are drawn on top at y1455 and your face bubble at y1640 (both in Reels44.tsx): keep content between y110 and y1250.
//
// Facts on screen (checked 31 Oct 2026, see the PRD):
//  - Wait to connect to the grid: utilities quote 4-10 years for Google's facilities (Google's head of sustainability and climate policy,
//    reported by Network World, 15 Jan 2026). About 4 years in the US and about 7 in Northern Virginia for 100 MW (JLL 2026 outlook,
//    via Electrical Contractor, 17 Aug 2026).
//  - Building the data center shell: 18-24 months in most US markets (Electrical Contractor, 17 Aug 2026; an estimate).
//  - Large power transformers: 2-4 years to get (iMasons 2026 report, via Electrical Contractor, 17 Aug 2026).
//  - 30-50% of large data centers due online in 2026 are expected to be delayed; causes named: power constraints, equipment shortages,
//    local opposition (Sightline Climate, via Latitude Media, 24 Feb 2026). The spoken "tiga perempat" is NOT supported by a source.
//  - The EBS clip (08:25-08:33) could not be checked: a silent drawn card is used. "Modernisasi jaringan" and the closing question are opinion (OPINI).
// Every drawn icon / chart is an ILLUSTRATION. No data about Indonesia is used.

const HANDLE = "@septianusanggaw";
const BAD = C.danger;
const GOOD = C.safe;
const FAST = "#3DD6FF";
const VIOLET = "#B58CFF";
const MINT = "#5EEAD4";
const PINK = "#FF8FB1";
const ORANGE = "#FFB066";
const DARK = "#0B1020";
const SKY = "#8FD3FF";
const STEEL = "#7F8AAE";
const YELLOW = "#FFD43B";

type At = Record<Key, number>;

// ---------------------------------------------------------------------
// small helpers
// ---------------------------------------------------------------------

const PhaseTitle: React.FC<{ top?: number; size?: number; children: React.ReactNode }> = ({ top = 110, size = 64, children }) => {
  const p = useSpring(0, 14);
  return (
    <div
      style={{
        position: "absolute",
        top,
        left: 70,
        right: 70,
        textAlign: "center",
        fontFamily: FONT,
        fontWeight: 800,
        fontSize: size,
        lineHeight: 1.15,
        color: C.white,
        opacity: Math.min(1, p * 1.4),
        scale: String(0.7 + 0.3 * p),
        textShadow: "0 6px 24px rgba(0,0,0,0.5)",
        whiteSpace: "pre-line",
      }}
    >
      {children}
    </div>
  );
};

/** a pill that springs in at frame `at` */
const Pill: React.FC<{ at: number; top: number; bg: string; color?: string; size?: number; children: React.ReactNode; rot?: number }> = ({ at, top, bg, color = DARK, size = 56, children, rot = 0 }) => {
  const frame = useCurrentFrame();
  const p = useSpring(at, 11);
  return (
    <div style={{ position: "absolute", top, left: 0, right: 0, display: "flex", justifyContent: "center", opacity: frame >= at ? p : 0, scale: String(0.7 + 0.3 * p), rotate: `${rot}deg` }}>
      <div style={{ fontFamily: FONT, fontWeight: 900, fontSize: size, lineHeight: 1.1, textAlign: "center", color, background: bg, border: `5px solid ${DARK}`, borderRadius: 44, padding: "6px 40px", whiteSpace: "pre-line" }}>{children}</div>
    </div>
  );
};

const BrowserWin: React.FC<{ w: number; h: number; url: string; accent?: string; children?: React.ReactNode }> = ({ w, h, url, accent = SKY, children }) => (
  <div style={{ width: w, height: h, borderRadius: 26, background: "#101938", border: `5px solid ${accent}`, overflow: "hidden", position: "relative", fontFamily: FONT }}>
    <div style={{ height: 54, background: "#1B2547", display: "flex", alignItems: "center", gap: 10, padding: "0 18px", borderBottom: `3px solid ${accent}` }}>
      {["#FF5F57", "#FEBC2E", "#28C840"].map((c) => (
        <div key={c} style={{ width: 16, height: 16, borderRadius: 8, background: c }} />
      ))}
      <div style={{ marginLeft: 14, flex: 1, height: 32, borderRadius: 16, background: "#0B1020", color: C.muted, fontWeight: 700, fontSize: 22, display: "flex", alignItems: "center", padding: "0 16px", whiteSpace: "nowrap", overflow: "hidden" }}>{url}</div>
    </div>
    <div style={{ position: "absolute", left: 0, right: 0, top: 54, bottom: 0 }}>{children}</div>
  </div>
);

const fadeOut = (frame: number, total: number, n = 6) => interpolate(frame, [total - n, total], [1, 0], clamp);

const NOTE = { fontFamily: FONT, fontWeight: 700, fontSize: 24, color: C.muted, border: `2px solid ${C.line}`, borderRadius: 999, padding: "2px 22px", background: "rgba(0,0,0,0.35)" } as const;

const CHIP_AMBER = { fontFamily: FONT, fontWeight: 900, lineHeight: 1.2, textAlign: "center", color: DARK, background: ORANGE, border: `4px solid ${DARK}`, borderRadius: 32, padding: "8px 28px", whiteSpace: "pre-line" } as const;

const Chip: React.FC<{ at: number; top: number; size?: number; children: React.ReactNode }> = ({ at, top, size = 32, children }) => {
  const frame = useCurrentFrame();
  const p = useSpring(at, 12);
  return (
    <div style={{ position: "absolute", top, left: 0, right: 0, display: "flex", justifyContent: "center", opacity: frame >= at ? p : 0, scale: String(0.88 + 0.12 * p) }}>
      <div style={{ ...CHIP_AMBER, fontSize: size }}>{children}</div>
    </div>
  );
};

const DataCenterIcon: React.FC<{ size: number; color?: string; lit?: number }> = ({ size, color = SKY, lit = 1 }) => (
  <svg width={size} height={size} viewBox="0 0 100 100" style={{ overflow: "visible" }}>
    <rect x="8" y="22" width="84" height="68" rx="6" fill="#1B2547" stroke={color} strokeWidth={4} />
    <rect x="8" y="22" width="84" height="12" rx="6" fill={color} opacity={0.9} />
    {[0, 1, 2].map((r) =>
      [0, 1, 2, 3].map((c) => {
        const on = (r * 4 + c) / 12 < lit;
        return <rect key={`${r}${c}`} x={16 + c * 19} y={42 + r * 15} width={14} height={9} rx={2} fill={on ? "#FFD43B" : "#2B3566"} />;
      }),
    )}
    <rect x="42" y="74" width="16" height="16" fill="#0E1530" stroke={color} strokeWidth={3} />
  </svg>
);

const RackIcon: React.FC<{ size: number; color?: string }> = ({ size, color = SKY }) => (
  <svg width={size} height={size} viewBox="0 0 100 100" style={{ overflow: "visible" }}>
    <rect x="22" y="8" width="56" height="84" rx="6" fill="#1B2547" stroke={color} strokeWidth={4} />
    {[16, 38, 60].map((y) => (
      <g key={y}>
        <rect x="29" y={y} width="42" height="16" rx="3" fill="#0E1530" stroke={color} strokeWidth={2.5} />
        <circle cx="37" cy={y + 8} r="2.8" fill="#2EE89B" />
        <circle cx="46" cy={y + 8} r="2.8" fill="#FFD43B" />
        <path d={`M55 ${y + 8} H65`} stroke={color} strokeWidth={2.5} strokeLinecap="round" />
      </g>
    ))}
  </svg>
);

const BoltIcon: React.FC<{ size: number; color?: string }> = ({ size, color = "#FFD43B" }) => (
  <svg width={size} height={size} viewBox="0 0 100 100" style={{ overflow: "visible" }}>
    <path d="M58 6 L22 56 H46 L38 94 L80 40 H55 Z" fill={color} stroke={DARK} strokeWidth={5} strokeLinejoin="round" />
  </svg>
);

const SnowIcon: React.FC<{ size: number; color?: string }> = ({ size, color = FAST }) => (
  <svg width={size} height={size} viewBox="0 0 100 100" style={{ overflow: "visible" }}>
    <g stroke={color} strokeWidth={7} strokeLinecap="round" fill="none">
      {[0, 60, 120].map((a) => (
        <path key={a} d="M50 8 V92" transform={`rotate(${a} 50 50)`} />
      ))}
      {[0, 60, 120, 180, 240, 300].map((a) => (
        <path key={a} d="M50 22 L40 12 M50 22 L60 12" transform={`rotate(${a} 50 50)`} strokeWidth={5} />
      ))}
    </g>
  </svg>
);

const ChipIcon: React.FC<{ size: number; color?: string }> = ({ size, color = MINT }) => (
  <svg width={size} height={size} viewBox="0 0 100 100" style={{ overflow: "visible" }}>
    {[24, 40, 56, 72].map((p) => (
      <g key={p} stroke={color} strokeWidth={5} strokeLinecap="round">
        <path d={`M${p} 10 V24 M${p} 76 V90`} />
        <path d={`M10 ${p} H24 M76 ${p} H90`} />
      </g>
    ))}
    <rect x="22" y="22" width="56" height="56" rx="8" fill={color} stroke={DARK} strokeWidth={5} />
    <text x="50" y="62" textAnchor="middle" fontFamily={FONT} fontWeight={900} fontSize="30" fill={DARK}>
      AI
    </text>
  </svg>
);

const typed = (text: string, frame: number, at: number, speed = 1.4) => text.slice(0, Math.max(0, Math.min(text.length, Math.floor((frame - at) * speed))));

// =====================================================================
// more drawn pieces: bank, cloud, padlock, shield, card, document
// =====================================================================

const BankIcon: React.FC<{ size: number; color?: string }> = ({ size, color = SKY }) => (
  <svg width={size} height={size} viewBox="0 0 100 100" style={{ overflow: "visible" }}>
    <path d="M50 8 L94 32 H6 Z" fill={color} stroke={DARK} strokeWidth={5} strokeLinejoin="round" />
    {[18, 37, 56, 75].map((x) => (
      <rect key={x} x={x} y={40} width={9} height={36} rx={2} fill="#E8EEFF" stroke={DARK} strokeWidth={3} />
    ))}
    <rect x="8" y="80" width="84" height="12" rx="3" fill={color} stroke={DARK} strokeWidth={5} />
    <circle cx="50" cy="22" r="5" fill={DARK} />
  </svg>
);

const CloudIcon: React.FC<{ size: number; color?: string }> = ({ size, color = SKY }) => (
  <svg width={size} height={size} viewBox="0 0 100 100" style={{ overflow: "visible" }}>
    <path d="M26 78 H72 C88 78 96 64 88 52 C82 42 70 40 63 45 C58 28 36 26 30 44 C14 42 6 60 14 70 C17 76 21 78 26 78 Z" fill={color} stroke={DARK} strokeWidth={5} strokeLinejoin="round" />
  </svg>
);

const LockIcon: React.FC<{ size: number; color?: string }> = ({ size, color = YELLOW }) => (
  <svg width={size} height={size} viewBox="0 0 100 100" style={{ overflow: "visible" }}>
    <path d="M30 46 V30 C30 10 70 10 70 30 V46" fill="none" stroke={color} strokeWidth={9} strokeLinecap="round" />
    <rect x="18" y="44" width="64" height="48" rx="9" fill={color} stroke={DARK} strokeWidth={5} />
    <circle cx="50" cy="62" r="7" fill={DARK} />
    <rect x="47" y="64" width="6" height="14" rx="3" fill={DARK} />
  </svg>
);

const ShieldIcon: React.FC<{ size: number; color?: string; check?: boolean }> = ({ size, color = MINT, check = false }) => (
  <svg width={size} height={size} viewBox="0 0 100 100" style={{ overflow: "visible" }}>
    <path d="M50 6 L88 20 V50 C88 74 70 88 50 96 C30 88 12 74 12 50 V20 Z" fill={color} stroke={DARK} strokeWidth={5} strokeLinejoin="round" />
    {check ? <path d="M32 52 L45 66 L70 36" stroke={DARK} strokeWidth={9} fill="none" strokeLinecap="round" strokeLinejoin="round" /> : null}
  </svg>
);

const CardIcon: React.FC<{ size: number; color?: string }> = ({ size, color = SKY }) => (
  <svg width={size} height={size} viewBox="0 0 100 100" style={{ overflow: "visible" }}>
    <rect x="6" y="22" width="88" height="58" rx="10" fill={color} stroke={DARK} strokeWidth={5} />
    <rect x="6" y="36" width="88" height="14" fill={DARK} />
    <rect x="16" y="60" width="26" height="8" rx="4" fill={DARK} opacity={0.7} />
  </svg>
);

const DocIcon: React.FC<{ size: number; color?: string }> = ({ size, color = "#E8EEFF" }) => (
  <svg width={size} height={size} viewBox="0 0 100 100" style={{ overflow: "visible" }}>
    <path d="M22 6 H62 L82 26 V94 H22 Z" fill={color} stroke={DARK} strokeWidth={5} strokeLinejoin="round" />
    <path d="M62 6 V26 H82" fill="none" stroke={DARK} strokeWidth={5} strokeLinejoin="round" />
    {[44, 58, 72].map((y) => (
      <path key={y} d={`M32 ${y} H70`} stroke={DARK} strokeWidth={5} strokeLinecap="round" opacity={0.55} />
    ))}
  </svg>
);

/** a small rounded card with an icon on top and a label below */
const InfoCard: React.FC<{ left: number; top: number; w: number; h: number; at: number; color?: string; label: string; children: React.ReactNode }> = ({ left, top, w, h, at, color = SKY, label, children }) => {
  const frame = useCurrentFrame();
  const p = useSpring(at, 12);
  return (
    <div style={{ position: "absolute", left, top, width: w, height: h, borderRadius: 28, background: "#1B2547", border: `6px solid ${color}`, opacity: frame >= at ? Math.min(1, p * 1.5) : 0, scale: String(0.7 + 0.3 * p), fontFamily: FONT, textAlign: "center", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: 6 }}>
      {children}
      <div style={{ fontWeight: 900, fontSize: 38, lineHeight: 1.1, color: C.white, whiteSpace: "pre-line" }}>{label}</div>
    </div>
  );
};

const DashedBox: React.FC<{ left: number; top: number; w: number; h: number; color?: string }> = ({ left, top, w, h, color = STEEL }) => (
  <div style={{ position: "absolute", left, top, width: w, height: h, borderRadius: 34, border: `4px dashed ${color}`, background: "rgba(27,37,71,0.55)" }} />
);


// =====================================================================
// new drawn pieces: small reactor, atom, sun, moon, wire, playing card
// =====================================================================

const ReactorIcon: React.FC<{ size: number; color?: string; glow?: number }> = ({ size, color = MINT, glow = 1 }) => (
  <svg width={size} height={size} viewBox="0 0 100 100" style={{ overflow: "visible" }}>
    <rect x="12" y="84" width="76" height="9" rx="3" fill="#1B2547" stroke={color} strokeWidth={4} />
    <path d="M26 84 V44 C26 10 74 10 74 44 V84 Z" fill="#1B2547" stroke={color} strokeWidth={5} strokeLinejoin="round" />
    <rect x="44" y="12" width="12" height="18" rx="3" fill={color} opacity={0.85} />
    <circle cx="50" cy="56" r="17" fill="#FFD43B" opacity={0.25 + 0.75 * glow} stroke={DARK} strokeWidth={4} />
    <circle cx="50" cy="56" r="7" fill="#FFF3B0" />
    {[44, 56].map((x) => (
      <path key={x} d={`M${x - 6} 76 V84`} stroke={color} strokeWidth={4} strokeLinecap="round" />
    ))}
  </svg>
);

const AtomIcon: React.FC<{ size: number; color?: string }> = ({ size, color = MINT }) => (
  <svg width={size} height={size} viewBox="0 0 100 100" style={{ overflow: "visible" }}>
    <g fill="none" stroke={color} strokeWidth={5}>
      {[0, 60, 120].map((a) => (
        <ellipse key={a} cx="50" cy="50" rx="42" ry="16" transform={`rotate(${a} 50 50)`} />
      ))}
    </g>
    <circle cx="50" cy="50" r="10" fill="#FFD43B" stroke={DARK} strokeWidth={4} />
  </svg>
);

const SunIcon: React.FC<{ size: number; color?: string }> = ({ size, color = "#FFD43B" }) => (
  <svg width={size} height={size} viewBox="0 0 100 100" style={{ overflow: "visible" }}>
    {Array.from({ length: 8 }).map((_, i) => (
      <path key={i} d="M50 6 V20" stroke={color} strokeWidth={7} strokeLinecap="round" transform={`rotate(${i * 45} 50 50)`} />
    ))}
    <circle cx="50" cy="50" r="22" fill={color} stroke={DARK} strokeWidth={5} />
  </svg>
);

const MoonIcon: React.FC<{ size: number; color?: string }> = ({ size, color = "#C9D2EE" }) => (
  <svg width={size} height={size} viewBox="0 0 100 100" style={{ overflow: "visible" }}>
    <path d="M62 10 C36 14 22 38 28 62 C34 86 62 94 84 80 C58 80 44 58 52 34 C55 24 58 16 62 10 Z" fill={color} stroke={DARK} strokeWidth={5} strokeLinejoin="round" />
  </svg>
);

const PlayingCard: React.FC<{ w: number; h: number; children?: React.ReactNode }> = ({ w, h, children }) => (
  <div style={{ width: w, height: h, borderRadius: 24, background: "#F6F8FF", border: `6px solid ${DARK}`, position: "relative", fontFamily: FONT, display: "flex", alignItems: "center", justifyContent: "center", boxShadow: "0 12px 30px rgba(0,0,0,0.45)" }}>
    <div style={{ position: "absolute", left: 14, top: 6, fontWeight: 900, fontSize: 52, lineHeight: 1, color: BAD }}>A</div>
    <div style={{ position: "absolute", right: 14, bottom: 6, fontWeight: 900, fontSize: 52, lineHeight: 1, color: BAD, rotate: "180deg" }}>A</div>
    {children}
  </div>
);

// =====================================================================
// new drawn pieces: power pylon, transformer, calendar, polar helper, gauge
// =====================================================================

const PylonIcon: React.FC<{ size: number; color?: string; glow?: number }> = ({ size, color = SKY, glow = 0 }) => (
  <svg width={size} height={size} viewBox="0 0 100 100" style={{ overflow: "visible" }}>
    <path d="M50 6 L36 94 M50 6 L64 94" stroke={color} strokeWidth={5} strokeLinecap="round" fill="none" />
    <path d="M43 44 H57 M40 70 H60 M36 94 H64" stroke={color} strokeWidth={4} strokeLinecap="round" fill="none" />
    <path d="M43 44 L60 70 M57 44 L40 70" stroke={color} strokeWidth={3} strokeLinecap="round" fill="none" opacity={0.8} />
    <path d="M14 24 H86 M24 42 H76" stroke={color} strokeWidth={6} strokeLinecap="round" fill="none" />
    {[14, 86, 24, 76].map((x, i) => (
      <circle key={x} cx={x} cy={i < 2 ? 31 : 49} r={4.5} fill={glow > 0 ? "#FFD43B" : color} stroke={DARK} strokeWidth={2} />
    ))}
  </svg>
);

const TransformerIcon: React.FC<{ size: number; color?: string; hot?: number }> = ({ size, color = SKY, hot = 0 }) => (
  <svg width={size} height={size} viewBox="0 0 100 100" style={{ overflow: "visible" }}>
    <rect x="12" y="38" width="76" height="50" rx="6" fill="#1B2547" stroke={hot > 0.4 ? BAD : color} strokeWidth={5} />
    {[34, 50, 66].map((x) => (
      <g key={x}>
        <rect x={x - 4} y="14" width="8" height="24" rx="3" fill={color} stroke={DARK} strokeWidth={2.5} />
        <circle cx={x} cy="12" r="5" fill="#FFD43B" stroke={DARK} strokeWidth={2.5} />
      </g>
    ))}
    {[26, 42, 58, 74].map((x) => (
      <path key={x} d={`M${x} 48 V80`} stroke={hot > 0.4 ? BAD : color} strokeWidth={4} strokeLinecap="round" opacity={0.85} />
    ))}
    <rect x="42" y="88" width="16" height="6" fill={color} />
  </svg>
);

const CalendarIcon: React.FC<{ size: number; color?: string; label?: string }> = ({ size, color = BAD, label = "5" }) => (
  <svg width={size} height={size} viewBox="0 0 100 100" style={{ overflow: "visible" }}>
    <rect x="8" y="16" width="84" height="76" rx="10" fill="#F6F8FF" stroke={DARK} strokeWidth={5} />
    <rect x="8" y="16" width="84" height="24" rx="10" fill={color} stroke={DARK} strokeWidth={5} />
    <rect x="26" y="6" width="9" height="20" rx="4" fill={DARK} />
    <rect x="65" y="6" width="9" height="20" rx="4" fill={DARK} />
    <text x="50" y="82" textAnchor="middle" fontFamily={FONT} fontWeight={900} fontSize="44" fill={DARK}>
      {label}
    </text>
  </svg>
);

const polar = (cx: number, cy: number, r: number, deg: number) => [cx + r * Math.cos((deg * Math.PI) / 180), cy - r * Math.sin((deg * Math.PI) / 180)] as const;
const arcPath = (cx: number, cy: number, r: number, a0: number, a1: number) => {
  const [x0, y0] = polar(cx, cy, r, a0);
  const [x1, y1] = polar(cx, cy, r, a1);
  return `M ${x0.toFixed(1)} ${y0.toFixed(1)} A ${r} ${r} 0 0 1 ${x1.toFixed(1)} ${y1.toFixed(1)}`;
};

// =====================================================================
// 0. Hook (on your video): chip above your head + icons and a "4-10 tahun" stamp
// =====================================================================

export const HookChip: React.FC<{ at: At }> = () => {
  const frame = useCurrentFrame();
  const { durationInFrames } = useVideoConfig();
  const p = useSpring(2, 14);
  const out = fadeOut(frame, durationInFrames, 8);
  return (
    <div style={{ position: "absolute", top: 120, left: 0, right: 0, display: "flex", justifyContent: "center", opacity: out }}>
      <div
        style={{
          opacity: p,
          translate: `0px ${(1 - p) * -40}px`,
          fontFamily: FONT,
          fontWeight: 800,
          fontSize: 60,
          lineHeight: 1.15,
          whiteSpace: "pre-line",
          textAlign: "center",
          color: C.white,
          background: "rgba(11,16,32,0.84)",
          border: `4px solid ${C.accent}`,
          borderRadius: 48,
          padding: "14px 46px",
        }}
      >
        Data center AI cepat jadi,{"\n"}
        <span style={{ color: C.accent }}>nyambung listrik lama?</span>
      </div>
    </div>
  );
};

export const HookIcons: React.FC<{ at: At }> = ({ at }) => {
  const frame = useCurrentFrame();
  const { durationInFrames } = useVideoConfig();
  const out = fadeOut(frame, durationInFrames, 8);
  const a = useSpring(at.dataH - 2, 11);
  const b = useSpring(at.listrikH - 2, 11);
  const c = useSpring(at.tahunH - 4, 10);
  const label = (t: string, color: string) => (
    <div style={{ marginTop: -2, fontWeight: 900, fontSize: 32, color, background: "rgba(11,16,32,0.8)", borderRadius: 20, padding: "2px 16px", display: "inline-block" }}>{t}</div>
  );
  return (
    <div style={{ position: "absolute", inset: 0, opacity: out }}>
      <div style={{ position: "absolute", left: 90, top: 930, width: 270, textAlign: "center", fontFamily: FONT, opacity: frame >= at.dataH - 2 ? a : 0, scale: String(0.4 + 0.6 * a), rotate: "-5deg" }}>
        <DataCenterIcon size={230} lit={Math.min(1, a)} />
        {label("data center AI", C.white)}
      </div>
      <div style={{ position: "absolute", left: 405, top: 930, width: 270, textAlign: "center", fontFamily: FONT, opacity: frame >= at.listrikH - 2 ? b : 0, scale: String(0.4 + 0.6 * b) }}>
        <PylonIcon size={230} color={YELLOW} glow={1} />
        {label("jaringan listrik", YELLOW)}
      </div>
      <div style={{ position: "absolute", left: 720, top: 940, width: 290, textAlign: "center", fontFamily: FONT, opacity: frame >= at.tahunH - 4 ? c : 0, scale: String(0.3 + 0.7 * c), rotate: "4deg" }}>
        <CalendarIcon size={190} label="4–10" />
        {label("tahun antre", BAD)}
      </div>
      <div style={{ position: "absolute", top: 1215, left: 0, right: 0, display: "flex", justifyContent: "center", opacity: frame >= at.tahunH + 6 ? 1 : 0 }}>
        <div style={{ ...NOTE, fontSize: 24 }}>kisaran antre sambungan: Google, via Network World, 15 Jan 2026</div>
      </div>
    </div>
  );
};

// =====================================================================
// 1. Silent drawn card (replaces the EBS clip): ILLUSTRATION
// =====================================================================

export const ClipCard: React.FC = () => {
  const frame = useCurrentFrame();
  const ic = useSpring(6, 11);
  const bar = interpolate(frame, [8, 76], [0, 1], clamp);
  const wire = interpolate(frame, [14, 40], [0, 1], clamp);
  const cells = Array.from({ length: 40 }).map((_, i) => {
    const hot = [3, 4, 12, 13, 14, 21, 22, 30, 31].includes(i);
    const warm = [2, 5, 11, 15, 20, 23, 29, 32].includes(i);
    return { hot, warm };
  });
  const pulse = 0.6 + 0.4 * Math.sin(frame / 4);
  return (
    <Panel>
      <Backdrop />
      <PhaseTitle size={58}>
        Video{"\n"}
        <span style={{ color: C.accent }}>EBS</span>
      </PhaseTitle>
      <div style={{ position: "absolute", left: 90, top: 320 }}>
        <BrowserWin w={900} h={640} url="youtube.com · EBS">
          <div style={{ position: "absolute", left: 0, right: 0, top: 0, bottom: 90, background: "radial-gradient(90% 90% at 50% 40%, #223070 0%, #0E1530 100%)" }}>
            <div style={{ position: "absolute", left: 40, top: 90, opacity: ic, scale: String(0.6 + 0.4 * ic) }}>
              <PylonIcon size={250} color={SKY} glow={1} />
            </div>
            <svg width={120} height={60} viewBox="0 0 120 60" style={{ position: "absolute", left: 290, top: 215 }}>
              {wire > 0.03 ? <path d={`M6 30 H${6 + 108 * wire}`} stroke="#FFD43B" strokeWidth={8} strokeLinecap="round" strokeDasharray="14 10" /> : null}
            </svg>
            <div style={{ position: "absolute", left: 430, top: 70, width: 430, height: 340, display: "grid", gridTemplateColumns: "repeat(8, 1fr)", gap: 6, opacity: ic }}>
              {cells.map((c, i) => (
                <div key={i} style={{ borderRadius: 6, background: c.hot ? BAD : c.warm ? ORANGE : "#2B3566", opacity: c.hot ? pulse : 1, border: `2px solid ${DARK}` }} />
              ))}
            </div>
            <div style={{ position: "absolute", left: 28, bottom: 18, fontFamily: FONT, fontWeight: 800, fontSize: 30, color: C.white, background: "rgba(0,0,0,0.55)", borderRadius: 14, padding: "4px 16px" }}>menara listrik + beban kota yang macet</div>
          </div>
          <div style={{ position: "absolute", left: 0, right: 0, bottom: 0, height: 90, background: "#0B1020", borderTop: "3px solid #2B3566", display: "flex", alignItems: "center", gap: 18, padding: "0 28px", fontFamily: FONT, fontWeight: 800, fontSize: 28, color: C.white }}>
            <span>08:25</span>
            <div style={{ flex: 1, height: 12, borderRadius: 6, background: "#2B3566", position: "relative" }}>
              <div style={{ position: "absolute", left: 0, top: 0, bottom: 0, width: `${bar * 100}%`, borderRadius: 6, background: BAD }} />
            </div>
            <span>08:33</span>
          </div>
        </BrowserWin>
      </div>
      <div style={{ position: "absolute", top: 1000, left: 0, right: 0, display: "flex", justifyContent: "center", opacity: frame >= 14 ? 1 : 0 }}>
        <div style={{ ...CHIP_AMBER, fontSize: 36 }}>
          ilustrasi · bukan cuplikan asli{"\n"}
          topik video: menara listrik & jaringan yang macet
        </div>
      </div>
      <SourceTag top={TAG_TOP}>EBS (YouTube) · cuplikan 08:25–08:33 belum diverifikasi · ilustrasi · dicek 31 Okt 2026</SourceTag>
    </Panel>
  );
};

// =====================================================================
// 2. "Krisis jaringan listrik / power grid bottleneck": power squeezed through a narrow neck (ILLUSTRATION)
// =====================================================================

export const JudulScene: React.FC<{ at: At }> = ({ at }) => {
  const frame = useCurrentFrame();
  const t1 = useSpring(0, 12);
  const wires = interpolate(frame, [at.krisisJ - 4, at.krisisJ + 26], [0, 1], { ...clamp, easing: Easing.out(Easing.cubic) });
  const gate = useSpring(Math.max(0, at.powerJ - 4), 12);
  const word = useSpring(Math.max(0, at.bottleJ - 4), 10);
  const dash = -frame * 3;
  const slow = -frame * 0.9;
  const pulse = 0.55 + 0.45 * Math.sin(frame / 3.5);
  return (
    <Panel>
      <Backdrop />
      <PhaseTitle size={62}>
        <span style={{ opacity: t1 }}>Masalah tersembunyi</span>
      </PhaseTitle>
      <div style={{ position: "absolute", left: 40, top: 430, width: 1000, height: 560, opacity: frame >= at.krisisJ - 4 ? 1 : 0 }}>
        <svg width={1000} height={560} viewBox="0 0 1000 560" style={{ overflow: "visible" }}>
          {/* three wide lines in, one thin neck, three out */}
          {[120, 280, 440].map((y, i) => (
            <path key={y} d={`M 150 ${y} C 330 ${y}, 360 280, 470 280`} stroke="#FFD43B" strokeWidth={22} strokeLinecap="round" fill="none" strokeDasharray="34 22" strokeDashoffset={dash + i * 10} opacity={wires} />
          ))}
          <path d="M 470 280 H 540" stroke={BAD} strokeWidth={10} strokeLinecap="round" fill="none" strokeDasharray="12 18" strokeDashoffset={slow} opacity={wires} />
          {[120, 280, 440].map((y, i) => (
            <path key={`o${y}`} d={`M 540 280 C 650 280, 680 ${y}, 850 ${y}`} stroke="#FFD43B" strokeWidth={22} strokeLinecap="round" fill="none" strokeDasharray="8 44" strokeDashoffset={slow + i * 6} opacity={wires * 0.55} />
          ))}
          {/* the gate */}
          <g opacity={gate} style={{ transformOrigin: "505px 280px", scale: String(0.6 + 0.4 * gate) }}>
            <rect x="488" y="40" width="34" height="190" rx="12" fill="#1B2547" stroke={BAD} strokeWidth={5} />
            <rect x="488" y="330" width="34" height="190" rx="12" fill="#1B2547" stroke={BAD} strokeWidth={5} />
            <circle cx="505" cy="280" r={52} fill={BAD} opacity={0.18 + 0.2 * pulse} />
          </g>
        </svg>
        <div style={{ position: "absolute", left: 0, top: 60, opacity: wires }}>
          <PylonIcon size={150} color={SKY} glow={1} />
        </div>
        <div style={{ position: "absolute", right: 0, top: 150, opacity: wires }}>
          <DataCenterIcon size={150} lit={0.35} />
        </div>
      </div>
      <Pill at={Math.max(0, at.powerJ - 4)} top={310} bg={C.accent} size={44}>
        jaringan listrik macet
      </Pill>
      <Pill at={Math.max(0, at.bottleJ - 4)} top={1040} bg={BAD} color={C.white} size={52} rot={-2}>
        POWER GRID BOTTLENECK
      </Pill>
      <div style={{ position: "absolute", top: 1150, left: 0, right: 0, display: "flex", justifyContent: "center", opacity: frame >= at.bottleJ ? word : 0 }}>
        <div style={NOTE}>ilustrasi · bottleneck = leher botol</div>
      </div>
      <SourceTag top={TAG_TOP}>ilustrasi istilah (bukan data) · dicek 31 Okt 2026</SourceTag>
    </Panel>
  );
};

// =====================================================================
// 3. "Membangun server AI selesai dalam hitungan bulan, tapi...": build time vs waiting for the connection
// =====================================================================

const AX = 300;
const AW = 700; // 10 years
const yr = (y: number) => (AW * y) / 10;

export const BangunScene: React.FC<{ at: At }> = ({ at }) => {
  const frame = useCurrentFrame();
  const axis = useSpring(Math.max(0, at.bangunB + 4), 12);
  const b1 = interpolate(frame, [at.bulanB - 56, at.bulanB - 20], [0, 1], { ...clamp, easing: Easing.out(Easing.cubic) });
  const b2 = interpolate(frame, [at.bulanB + 4, at.bulanB + 52], [0, 1], { ...clamp, easing: Easing.out(Easing.cubic) });
  const lab1 = useSpring(Math.max(0, at.bulanB - 24), 12);
  const lab2 = useSpring(Math.max(0, at.bulanB + 30), 12);
  const ticks = [0, 2, 4, 6, 8, 10];
  return (
    <Panel>
      <Backdrop />
      <PhaseTitle size={60}>
        Server AI vs{"\n"}
        <span style={{ color: C.accent }}>sambungan listrik</span>
      </PhaseTitle>
      <div style={{ position: "absolute", left: 0, top: 480, width: 1080, opacity: axis }}>
        {ticks.map((y) => (
          <div key={y} style={{ position: "absolute", left: AX + yr(y) - 40, width: 80, textAlign: "center", fontFamily: FONT, fontWeight: 800, fontSize: 28, color: C.muted }}>
            {y}
            <div style={{ position: "absolute", left: 39, top: 40, width: 2, height: 400, background: "rgba(127,138,174,0.35)" }} />
          </div>
        ))}
        <div style={{ position: "absolute", left: AX, top: -44, width: AW, textAlign: "center", fontFamily: FONT, fontWeight: 900, fontSize: 30, color: C.white }}>tahun</div>
      </div>
      {/* row 1: build the data center */}
      <div style={{ position: "absolute", left: 40, top: 560, width: 250, textAlign: "center", fontFamily: FONT, opacity: b1 > 0.02 ? 1 : 0 }}>
        <DataCenterIcon size={92} />
        <div style={{ fontWeight: 900, fontSize: 28, color: MINT, lineHeight: 1.05, whiteSpace: "pre-line" }}>{"bangun\ndata center"}</div>
      </div>
      <div style={{ position: "absolute", left: AX, top: 575, width: yr(2) * b1, height: 96, borderRadius: 20, background: MINT, border: `5px solid ${DARK}` }} />
      <div style={{ position: "absolute", left: AX + yr(2) + 16, top: 590, opacity: frame >= at.bulanB - 24 ? lab1 : 0, scale: String(0.7 + 0.3 * lab1), transformOrigin: "0 50%" }}>
        <div style={{ fontFamily: FONT, fontWeight: 900, fontSize: 40, color: DARK, background: MINT, border: `4px solid ${DARK}`, borderRadius: 28, padding: "2px 22px", whiteSpace: "nowrap" }}>±18–24 bulan</div>
      </div>
      {/* row 2: wait for the grid connection */}
      <div style={{ position: "absolute", left: 40, top: 760, width: 250, textAlign: "center", fontFamily: FONT, opacity: b2 > 0.02 ? 1 : 0 }}>
        <PylonIcon size={92} color={YELLOW} glow={1} />
        <div style={{ fontWeight: 900, fontSize: 28, color: YELLOW, lineHeight: 1.05, whiteSpace: "pre-line" }}>{"tunggu\nsambungan"}</div>
      </div>
      <div style={{ position: "absolute", left: AX, top: 775, width: yr(4) * Math.min(1, b2 * 2.5), height: 96, borderRadius: "20px 0 0 20px", background: BAD, border: `5px solid ${DARK}`, borderRight: "none" }} />
      <div style={{ position: "absolute", left: AX + yr(4), top: 775, width: yr(6) * Math.max(0, b2 * 1.667 - 0.667), height: 96, borderRadius: "0 20px 20px 0", background: "repeating-linear-gradient(135deg, #FF4D5E 0 16px, #7a1f2b 16px 32px)", border: `5px solid ${DARK}`, borderLeft: "none", opacity: 0.9 }} />
      <div style={{ position: "absolute", left: 0, right: 0, top: 890, display: "flex", justifyContent: "center", opacity: frame >= at.bulanB + 30 ? lab2 : 0, scale: String(0.7 + 0.3 * lab2) }}>
        <div style={{ fontFamily: FONT, fontWeight: 900, fontSize: 56, color: C.white, background: BAD, border: `5px solid ${DARK}`, borderRadius: 36, padding: "4px 36px" }}>4–10 tahun</div>
      </div>
      <div style={{ position: "absolute", left: 0, right: 0, top: 1030, display: "flex", justifyContent: "center", gap: 14, opacity: frame >= at.bulanB + 40 ? 1 : 0 }}>
        <div style={NOTE}>bangun: estimasi</div>
        <div style={NOTE}>antre: kisaran dari utilitas</div>
      </div>
      <SourceTag top={TAG_TOP}>
        Bangun: Electrical Contractor, 17 Agu 2026 (estimasi) · Antre: Google via Network World, 15 Jan 2026 · dicek 31 Okt 2026
      </SourceTag>
    </Panel>
  );
};

// =====================================================================
// 4. "Gardu dan jaringan lama tidak sanggup menampung lonjakan beban": a load gauge past its limit (ILLUSTRATION)
// =====================================================================

export const BebanScene: React.FC<{ at: At }> = ({ at }) => {
  const frame = useCurrentFrame();
  const t1 = useSpring(0, 12);
  const old = useSpring(Math.max(0, at.jaringanN), 12);
  const lamaP = useSpring(Math.max(0, at.lamaN - 4), 12);
  const gauge = useSpring(Math.max(0, at.sanggupN - 20), 12);
  const jump = interpolate(frame, [at.lonjakanN - 4, at.lonjakanN + 26], [0, 1], { ...clamp, easing: Easing.out(Easing.back(1.4)) });
  const tiba = useSpring(Math.max(0, at.tibaN - 4), 9);
  const fact = useSpring(Math.max(0, at.bebanN + 40), 12);
  const val = 0.42 + 0.7 * jump; // 0.42 -> 1.12 of the limit
  const shake = jump > 0.98 ? Math.sin(frame * 1.7) * 1.6 : 0;
  const ang = 180 - (val / 1.2) * 180 + shake;
  const [nx, ny] = polar(300, 300, 215, ang);
  const over = val > 1;
  const cx = 300;
  const cy = 300;
  return (
    <Panel>
      <Backdrop />
      <PhaseTitle size={60}>
        <span style={{ opacity: t1 }}>
          Jaringan lama,{"\n"}
          <span style={{ color: C.accent }}>beban baru</span>
        </span>
      </PhaseTitle>
      {/* old grid: pylon + transformer */}
      <div style={{ position: "absolute", left: 0, right: 0, top: 330, display: "flex", justifyContent: "center", gap: 70, alignItems: "flex-end", opacity: frame >= at.jaringanN ? old : 0, scale: String(0.7 + 0.3 * old) }}>
        <PylonIcon size={150} color={STEEL} />
        <TransformerIcon size={150} color={STEEL} hot={over ? 1 : 0} />
        <PylonIcon size={150} color={STEEL} />
      </div>
      <Pill at={Math.max(0, at.lamaN - 4)} top={510} bg={STEEL} color={DARK} size={40}>
        gardu & transmisi lama
      </Pill>
      {/* gauge */}
      <div style={{ position: "absolute", left: 240, top: 640, width: 600, height: 340, opacity: frame >= at.sanggupN - 20 ? Math.min(1, gauge * 1.5) : 0, scale: String(0.8 + 0.2 * gauge) }}>
        <svg width={600} height={340} viewBox="0 0 600 340" style={{ overflow: "visible" }}>
          <path d={arcPath(cx, cy, 235, 180, 40)} stroke={GOOD} strokeWidth={34} fill="none" strokeLinecap="butt" />
          <path d={arcPath(cx, cy, 235, 40, 30)} stroke={YELLOW} strokeWidth={34} fill="none" strokeLinecap="butt" />
          <path d={arcPath(cx, cy, 235, 30, 0)} stroke={BAD} strokeWidth={34} fill="none" strokeLinecap="butt" />
          {/* limit tick at 100% (30 degrees) */}
          {(() => {
            const [x0, y0] = polar(cx, cy, 205, 30);
            const [x1, y1] = polar(cx, cy, 270, 30);
            return <path d={`M ${x0} ${y0} L ${x1} ${y1}`} stroke={C.white} strokeWidth={6} strokeLinecap="round" />;
          })()}
          <path d={`M ${cx} ${cy} L ${nx.toFixed(1)} ${ny.toFixed(1)}`} stroke={over ? BAD : C.white} strokeWidth={12} strokeLinecap="round" />
          <circle cx={cx} cy={cy} r={20} fill={C.white} stroke={DARK} strokeWidth={5} />
        </svg>
        <div style={{ position: "absolute", left: 392, top: 96, fontFamily: FONT, fontWeight: 900, fontSize: 28, color: C.white, background: "rgba(0,0,0,0.5)", borderRadius: 14, padding: "0 12px" }}>kapasitas</div>
        <div style={{ position: "absolute", left: 0, right: 0, top: 310, textAlign: "center", fontFamily: FONT, fontWeight: 900, fontSize: 34, color: C.muted }}>beban daya</div>
      </div>
      <Pill at={Math.max(0, at.sanggupN)} top={1020} bg={BAD} color={C.white} size={46}>
        tidak sanggup menampung
      </Pill>
      <div style={{ position: "absolute", top: 690, left: 40, display: "flex", justifyContent: "center", opacity: frame >= at.tibaN - 4 ? tiba : 0, scale: String(0.6 + 0.4 * tiba), rotate: "-8deg" }}>
        <div style={{ fontFamily: FONT, fontWeight: 900, fontSize: 40, color: DARK, background: C.accent, border: `4px solid ${DARK}`, borderRadius: 28, padding: "0 26px", display: frame >= at.tibaN - 4 ? "block" : "none" }}>tiba-tiba!</div>
      </div>
      <div style={{ position: "absolute", top: 1120, left: 0, right: 0, display: "flex", justifyContent: "center", opacity: frame >= at.bebanN + 40 ? fact : 0, scale: String(0.88 + 0.12 * fact) }}>
        <div style={{ ...CHIP_AMBER, fontSize: 32 }}>{"trafo besar: 2–4 tahun baru dapat"}</div>
      </div>
      <div style={{ position: "absolute", top: 1205, left: 0, right: 0, display: "flex", justifyContent: "center", opacity: frame >= at.bebanN + 10 ? 1 : 0 }}>
        <div style={NOTE}>gauge = ilustrasi</div>
      </div>
      <SourceTag top={TAG_TOP}>Trafo: iMasons 2026, via Electrical Contractor, 17 Agu 2026 · gauge = ilustrasi · dicek 31 Okt 2026</SourceTag>
    </Panel>
  );
};

// =====================================================================
// 5. "Tiga perempat data center baru terhambat": 10 data centers, 3-5 of them locked (30-50%, Sightline Climate)
// =====================================================================

export const TigaScene: React.FC<{ at: At }> = ({ at }) => {
  const frame = useCurrentFrame();
  const t1 = useSpring(0, 12);
  const grid = useSpring(Math.max(0, at.baruT - 8), 12);
  const lock = (i: number) => interpolate(frame, [at.terhambatT + i * 4, at.terhambatT + i * 4 + 12], [0, 1], clamp);
  const big = useSpring(Math.max(0, at.terhambatT + 16), 10);
  const why = useSpring(Math.max(0, at.menungguT - 4), 12);
  const who = useSpring(Math.max(0, at.pemerintahT - 8), 12);
  const lit = [1, 1, 1, 1, 1, 1, 1, 1, 1, 1];
  return (
    <Panel>
      <Backdrop />
      <PhaseTitle size={60}>
        <span style={{ opacity: t1 }}>
          Data center baru{"\n"}
          <span style={{ color: C.accent }}>terhambat</span>
        </span>
      </PhaseTitle>
      <div style={{ position: "absolute", left: 70, top: 360, width: 940, display: "grid", gridTemplateColumns: "repeat(5, 1fr)", gap: 14, opacity: frame >= at.baruT - 8 ? Math.min(1, grid * 1.5) : 0, scale: String(0.8 + 0.2 * grid) }}>
        {lit.map((_, i) => {
          const locked = i < 5;
          const lp = locked ? lock(i) : 0;
          const sure = i < 3;
          return (
            <div key={i} style={{ position: "relative", height: 170, borderRadius: 22, background: "#1B2547", border: `5px solid ${locked && lp > 0.5 ? (sure ? BAD : ORANGE) : SKY}`, display: "flex", alignItems: "center", justifyContent: "center" }}>
              <DataCenterIcon size={112} color={locked && lp > 0.5 ? (sure ? BAD : ORANGE) : SKY} lit={locked && lp > 0.5 ? 0.1 : 1} />
              {locked ? (
                <div style={{ position: "absolute", right: -12, top: -18, scale: String(lp), opacity: lp }}>
                  <LockIcon size={64} color={sure ? BAD : ORANGE} />
                </div>
              ) : null}
            </div>
          );
        })}
      </div>
      <div style={{ position: "absolute", top: 760, left: 0, right: 0, display: "flex", justifyContent: "center", opacity: frame >= at.terhambatT + 16 ? Math.min(1, big * 1.5) : 0, scale: String(0.6 + 0.4 * big) }}>
        <div style={{ fontFamily: FONT, fontWeight: 900, fontSize: 150, lineHeight: 1, color: C.white, textShadow: "0 8px 30px rgba(0,0,0,0.55)" }}>
          <span style={{ color: BAD }}>30–50</span>%
        </div>
      </div>
      <div style={{ position: "absolute", top: 940, left: 70, right: 70, textAlign: "center", fontFamily: FONT, fontWeight: 800, fontSize: 34, lineHeight: 1.25, color: C.white, opacity: frame >= at.terhambatT + 26 ? 1 : 0, whiteSpace: "pre-line" }}>
        {"data center besar yang ditargetkan online 2026\ndiperkirakan terlambat (angka riset)"}
      </div>
      <div style={{ position: "absolute", top: 1050, left: 0, right: 0, display: "flex", justifyContent: "center", opacity: frame >= at.menungguT - 4 ? Math.min(1, why * 1.5) : 0, scale: String(0.88 + 0.12 * why) }}>
        <div style={{ ...CHIP_AMBER, fontSize: 30 }}>{"penyebab: listrik · peralatan · penolakan warga"}</div>
      </div>
      <div style={{ position: "absolute", top: 1130, left: 0, right: 0, display: "flex", justifyContent: "center", opacity: frame >= at.pemerintahT - 8 ? Math.min(1, who * 1.5) : 0, scale: String(0.88 + 0.12 * who) }}>
        <div style={{ ...CHIP_AMBER, background: MINT, fontSize: 30 }}>{"antrean utamanya di perusahaan listrik"}</div>
      </div>
      <SourceTag top={TAG_TOP}>Sightline Climate, via Latitude Media, 24 Feb 2026 · ikon = ilustrasi · dicek 31 Okt 2026</SourceTag>
    </Panel>
  );
};

// =====================================================================
// 6. "Tanpa modernisasi jaringan transmisi daya, krisis energi AI makin parah": old vs modern network (OPINI)
// =====================================================================

const NODES: [number, number][] = [
  [0, 0],
  [1, 0],
  [2, 0],
  [0, 1],
  [1, 1],
  [2, 1],
  [0, 2],
  [1, 2],
  [2, 2],
];
const LINKS: [number, number][] = [[0, 1], [1, 2], [3, 4], [4, 5], [6, 7], [7, 8], [0, 3], [3, 6], [1, 4], [4, 7], [2, 5], [5, 8], [0, 4], [4, 8], [2, 4], [4, 6]];

const NetMini: React.FC<{ x: number; y: number; modern: number; broken?: boolean; label: string; color: string }> = ({ x, y, modern, broken, label, color }) => {
  const frame = useCurrentFrame();
  const px = (n: number) => 40 + n * 170;
  const py = (n: number) => 36 + n * 100;
  return (
    <div style={{ position: "absolute", left: x, top: y, width: 420, textAlign: "center", fontFamily: FONT, transformOrigin: "0 0", scale: "1.18" }}>
      <svg width={420} height={300} viewBox="0 0 420 300" style={{ overflow: "visible" }}>
        {LINKS.map(([a, b], i) => {
          const keep = i < 6 || modern > 0.5 || (i % 3 === 0 && modern > 0.2);
          if (!keep) return null;
          const [ax, ay] = NODES[a];
          const [bx, by] = NODES[b];
          const cut = broken && (i === 1 || i === 4);
          return (
            <path key={i} d={`M ${px(ax)} ${py(ay)} L ${px(bx)} ${py(by)}`} stroke={cut ? BAD : color} strokeWidth={modern > 0.5 ? 7 : 4} strokeDasharray={cut ? "8 12" : modern > 0.5 ? `18 10` : undefined} strokeDashoffset={modern > 0.5 ? -frame * 2 : 0} opacity={cut ? 0.9 : 0.9} />
          );
        })}
        {NODES.map(([nx, ny], i) => (
          <circle key={i} cx={px(nx)} cy={py(ny)} r={modern > 0.5 ? 15 : 12} fill={modern > 0.5 ? "#FFD43B" : "#2B3566"} stroke={DARK} strokeWidth={4} />
        ))}
        {broken ? (
          <g stroke={BAD} strokeWidth={9} strokeLinecap="round">
            <path d={`M ${px(0.5) - 12} ${py(0) - 18} l 24 36 M ${px(0.5) + 12} ${py(0) - 18} l -24 36`} />
          </g>
        ) : null}
      </svg>
      <div style={{ fontWeight: 900, fontSize: 36, color: C.white, marginTop: -6 }}>{label}</div>
    </div>
  );
};

export const ModernScene: React.FC<{ at: At }> = ({ at }) => {
  const frame = useCurrentFrame();
  const t1 = useSpring(0, 12);
  const left = useSpring(Math.max(0, at.tanpaM), 12);
  const right = useSpring(Math.max(0, at.modernM - 4), 12);
  const meter = interpolate(frame, [at.krisisM, at.parahM + 6], [0.25, 1], { ...clamp, easing: Easing.out(Easing.cubic) });
  const meterP = useSpring(Math.max(0, at.krisisM - 4), 12);
  const parah = useSpring(Math.max(0, at.parahM - 2), 9);
  const pulse = frame >= at.parahM ? 0.75 + 0.25 * Math.sin(frame / 3) : 1;
  return (
    <Panel>
      <Backdrop />
      <PhaseTitle size={58}>
        <span style={{ opacity: t1 }}>
          Modernisasi{"\n"}
          <span style={{ color: C.accent }}>jaringan transmisi</span>
        </span>
      </PhaseTitle>
      <div style={{ opacity: frame >= at.tanpaM ? left : 0, scale: String(0.8 + 0.2 * left) }}>
        <NetMini x={20} y={320} modern={0} broken label="tanpa modernisasi" color={STEEL} />
      </div>
      <div style={{ opacity: frame >= at.modernM - 4 ? right : 0, scale: String(0.8 + 0.2 * right) }}>
        <NetMini x={570} y={320} modern={1} label="dimodernisasi" color={C.accent} />
      </div>
      <div style={{ position: "absolute", left: 0, right: 0, top: 830, display: "flex", justifyContent: "center", opacity: frame >= at.krisisM - 4 ? Math.min(1, meterP * 1.5) : 0, scale: String(0.8 + 0.2 * meterP) }}>
        <div style={{ width: 860, fontFamily: FONT, textAlign: "center" }}>
          <div style={{ fontWeight: 900, fontSize: 40, color: C.white, marginBottom: 12 }}>krisis energi AI</div>
          <div style={{ height: 62, borderRadius: 31, background: "#1B2547", border: `5px solid ${DARK}`, overflow: "hidden" }}>
            <div style={{ width: `${meter * 100}%`, height: "100%", background: `linear-gradient(90deg, ${YELLOW}, ${BAD})`, opacity: pulse }} />
          </div>
        </div>
      </div>
      <Pill at={Math.max(0, at.parahM - 2)} top={1040} bg={BAD} color={C.white} size={56} rot={-2}>
        makin parah
      </Pill>
      <div style={{ position: "absolute", top: 1150, left: 0, right: 0, display: "flex", justifyContent: "center", opacity: frame >= at.parahM + 6 ? Math.min(1, parah * 1.5) : 0, scale: String(0.6 + 0.4 * parah) }}>
        <div style={{ fontFamily: FONT, fontWeight: 900, fontSize: 40, color: DARK, background: MINT, borderRadius: 30, padding: "0 30px" }}>OPINI</div>
      </div>
      <div style={{ position: "absolute", top: 1215, left: 0, right: 0, display: "flex", justifyContent: "center", opacity: frame >= at.parahM + 10 ? 1 : 0 }}>
        <div style={NOTE}>pendapat, bukan data · jaringan = ilustrasi</div>
      </div>
      <SourceTag top={TAG_TOP}>ilustrasi · kesimpulan ini opini (OPINI) · dicek 31 Okt 2026</SourceTag>
    </Panel>
  );
};

// =====================================================================
// 7. Your closing question (on a card, with your voice): OPINI
// =====================================================================

export const AskCard: React.FC<{ at: At }> = ({ at }) => {
  const frame = useCurrentFrame();
  const p = useSpring(2, 12);
  const q = useSpring(Math.max(6, at.gimanaQ), 12);
  const op = useSpring(Math.max(20, at.masalahQ), 10);
  const g1 = useSpring(Math.max(24, at.solusiQ - 10), 11);
  const g2 = useSpring(Math.max(34, at.solusiQ + 6), 11);
  const g3 = useSpring(Math.max(44, at.masalahQ - 6), 11);
  const idea = (sp: number, at_: number, label: string, color: string, top: number) => (
    <div style={{ position: "absolute", top, left: 60, right: 60, display: "flex", justifyContent: "center", opacity: frame >= at_ ? Math.min(1, sp * 1.5) : 0, scale: String(0.85 + 0.15 * sp) }}>
      <div style={{ fontFamily: FONT, fontWeight: 900, fontSize: 34, lineHeight: 1.2, textAlign: "center", color: DARK, background: color, border: `4px solid ${DARK}`, borderRadius: 30, padding: "8px 30px" }}>{label}</div>
    </div>
  );
  return (
    <Panel>
      <Backdrop />
      <div style={{ position: "absolute", top: 230, left: 0, right: 0, display: "flex", justifyContent: "center", alignItems: "center", gap: 40, opacity: p, scale: String(0.8 + 0.2 * p), fontFamily: FONT }}>
        <div style={{ textAlign: "center" }}>
          <DataCenterIcon size={190} lit={1} />
          <div style={{ fontWeight: 900, fontSize: 34, color: C.white }}>data center AI</div>
        </div>
        <div style={{ fontWeight: 900, fontSize: 60, color: C.muted }}>+</div>
        <div style={{ textAlign: "center" }}>
          <PylonIcon size={190} color={YELLOW} glow={1} />
          <div style={{ fontWeight: 900, fontSize: 34, color: YELLOW }}>jaringan listrik</div>
        </div>
      </div>
      <div style={{ position: "absolute", top: 570, left: 50, right: 50, display: "flex", justifyContent: "center", opacity: frame >= Math.max(6, at.gimanaQ) ? Math.min(1, q * 1.5) : 0, scale: String(0.7 + 0.3 * q) }}>
        <div style={{ fontFamily: FONT, fontWeight: 900, fontSize: 74, lineHeight: 1.14, textAlign: "center", color: DARK, background: C.accent, border: `5px solid ${DARK}`, borderRadius: 48, padding: "14px 40px", whiteSpace: "pre-line" }}>{"Gimana solusi\nmasalah ini?"}</div>
      </div>
      <div style={{ position: "absolute", top: 900, left: 0, right: 0, display: "flex", justifyContent: "center", opacity: frame >= Math.max(20, at.masalahQ) ? op : 0 }}>
        <div style={{ fontFamily: FONT, fontWeight: 900, fontSize: 40, color: DARK, background: MINT, borderRadius: 30, padding: "0 30px", scale: String(0.6 + 0.4 * op) }}>OPINI</div>
      </div>
      {idea(g1, Math.max(24, at.solusiQ - 10), "jaringan baru & lebih kuat?", MINT, 985)}
      {idea(g2, Math.max(34, at.solusiQ + 6), "pembangkit sendiri di lokasi?", ORANGE, 1075)}
      {idea(g3, Math.max(44, at.masalahQ - 6), "AI yang lebih hemat listrik?", SKY, 1165)}
    </Panel>
  );
};

// =====================================================================
// 8. Your own call to action: contact you about data center solutions (on your video)
// =====================================================================

export const CtaOverlay: React.FC<{ at: At }> = ({ at }) => {
  const frame = useCurrentFrame();
  const { durationInFrames } = useVideoConfig();
  const out = fadeOut(frame, durationInFrames, 8);
  const p1 = useSpring(Math.max(0, at.solusiC - 4), 13);
  const box = useSpring(Math.max(0, at.dmC - 10), 13);
  const send = useSpring(at.ya, 9);
  const txt = typed("solusi data center", frame, at.dmC - 2, 0.9);
  return (
    <div style={{ position: "absolute", inset: 0, opacity: out, fontFamily: FONT }}>
      <div style={{ position: "absolute", top: 110, left: 0, right: 0, display: "flex", justifyContent: "center", opacity: frame >= at.solusiC - 4 ? p1 : 0, translate: `0px ${(1 - p1) * -40}px` }}>
        <div style={{ fontWeight: 900, fontSize: 62, lineHeight: 1.15, textAlign: "center", color: C.white, background: "rgba(11,16,32,0.86)", border: `4px solid ${C.accent}`, borderRadius: 48, padding: "12px 46px", whiteSpace: "pre-line" }}>
          Butuh{"\n"}
          <span style={{ color: MINT }}>solusi data center?</span>
        </div>
      </div>
      <div style={{ position: "absolute", top: 1010, left: 70, right: 70, height: 118, borderRadius: 59, background: C.white, border: `5px solid ${DARK}`, display: "flex", alignItems: "center", gap: 18, padding: "0 20px", opacity: frame >= at.dmC - 10 ? box : 0, scale: String(0.8 + 0.2 * box) }}>
        <div style={{ width: 78, height: 78, borderRadius: 39, background: PINK, border: `4px solid ${DARK}`, display: "flex", alignItems: "center", justifyContent: "center", fontWeight: 900, fontSize: 34, color: DARK }}>DM</div>
        <div style={{ flex: 1, fontWeight: 800, fontSize: 38, color: txt ? DARK : "#6B748C", whiteSpace: "nowrap", overflow: "hidden" }}>{txt || "Kirim pesan..."}</div>
        <div style={{ width: 96, height: 78, borderRadius: 39, background: frame >= at.ya ? MINT : "#C9D2EE", border: `4px solid ${DARK}`, display: "flex", alignItems: "center", justifyContent: "center", fontWeight: 900, fontSize: 40, color: DARK, scale: String(frame >= at.ya ? 1 + 0.12 * Math.max(0, 1 - send) : 1) }}>➤</div>
      </div>
      <div style={{ position: "absolute", top: 1160, left: 0, right: 0, display: "flex", justifyContent: "center", opacity: frame >= at.ya ? 1 : 0 }}>
        <div style={NOTE}>ilustrasi</div>
      </div>
    </div>
  );
};

// =====================================================================
// 9. Class poster (StartHustler) + your handle. Shown unchanged (QR and link stay scannable).
// =====================================================================

export const PosterCta: React.FC = () => {
  const frame = useCurrentFrame();
  const p = useSpring(6, 15);
  const h = useSpring(20, 13);
  const SCALE = 0.78;
  const fade = interpolate(frame, [0, 8], [0, 1], clamp);
  return (
    <AbsoluteFill style={{ opacity: fade, backgroundColor: "#002F6C" }}>
      <div
        style={{
          position: "absolute",
          left: (1080 - 1080 * SCALE) / 2,
          top: 0,
          width: 1080,
          height: 1920,
          transformOrigin: "0 0",
          scale: String(SCALE * (0.94 + 0.06 * p)),
          opacity: Math.min(1, p * 1.5),
          maskImage: "linear-gradient(to bottom, black 0, black 1632px, transparent 1735px)",
          WebkitMaskImage: "linear-gradient(to bottom, black 0, black 1632px, transparent 1735px)",
        }}
      >
        <Img src={staticFile("reels44/cta-class.png")} style={{ width: 1080, height: 1920 }} />
      </div>
      <div style={{ position: "absolute", top: 1300, left: 0, right: 0, display: "flex", justifyContent: "center", opacity: frame >= 20 ? h : 0, scale: String(0.8 + 0.2 * h) }}>
        <div style={{ fontFamily: FONT, fontWeight: 900, fontSize: 56, color: C.white, textShadow: "0 6px 20px rgba(0,0,0,0.5)" }}>{HANDLE}</div>
      </div>
      <div style={{ position: "absolute", top: 1380, left: 0, right: 0, display: "flex", justifyContent: "center", opacity: frame >= 26 ? h : 0 }}>
        <div style={NOTE}>poster kelas dari penyelenggara (StartHustler)</div>
      </div>
    </AbsoluteFill>
  );
};

// keep a couple of colours / icons referenced for easy restyling
export const PALETTE = { FAST, VIOLET, GOOD, BAD, STEEL, PINK, ORANGE, RackIcon, BoltIcon, ChipIcon, SnowIcon, LockIcon, BankIcon, CardIcon, DocIcon, InfoCard, ReactorIcon, AtomIcon, SunIcon, MoonIcon, CloudIcon, ShieldIcon, DashedBox, PlayingCard };

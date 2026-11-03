import React from "react";
import { AbsoluteFill, Img, staticFile } from "remotion";
import { C, FONT } from "../reels2/theme";

// Covers / thumbnails for Reels 1-12 (1080 x 1920), same style as the Reels 13 cover.
// Everything important sits inside the middle 1080 x 1350 (y 285-1635): the part Instagram
// shows in the profile grid. Photos: a real frame of each final video (public/thumbs/faceN.jpg).
// Every number on a cover is the same sourced/tagged number that is in that video.

type Icon = "check" | "cross" | "shield" | "bolt" | "gear" | "chat" | "ant" | "person" | "scoop" | "chip" | "flag" | "mask" | "pc" | "face" | "dial" | "robot" | "hand" | "gift" | "coin" | "wallet" | "moon" | "phone" | "cloud" | "doc" | "brush" | "arena" | "atom" | "pylon";

export type ThumbProps = {
  file: string;
  /** nose position and face width (cheek to cheek) in the 1080 x 1920 frame */
  face: [number, number, number];
  top: string;
  big: string;
  bigSize?: number;
  bigColor?: string;
  pills?: { text: string; color: string; dark?: boolean }[];
  arrow?: boolean;
  icons?: { icon: Icon; color: string; size?: number; extra?: string }[];
  tag?: string;
  title: string;
  /** hide everything below this y of the frame (burned-in subtitles or chips) */
  clipY?: number;
  /** hide everything above this y of the frame (a chip at the top) */
  clipTopY?: number;
  /** optional red label above the headline, and a second (white) big line under it */
  kicker?: string;
  big2?: string;
  big2Size?: number;
  /** where the nose lands and how wide the face is on the cover (default 1040 / 400) */
  noseY?: number;
  faceSize?: number;
};

const IconSvg: React.FC<{ icon: Icon; color: string; size: number; extra?: string }> = ({ icon, color, size, extra }) => {
  const s = size;
  switch (icon) {
    case "check":
      return (
        <svg width={s} height={s} viewBox="0 0 100 100">
          <circle cx="50" cy="50" r="46" fill={color} />
          <path d="M28 52 L44 67 L73 35" stroke="#0B1020" strokeWidth={11} fill="none" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      );
    case "cross":
      return (
        <svg width={s} height={s} viewBox="0 0 100 100">
          <circle cx="50" cy="50" r="46" fill={color} />
          <path d="M32 32 L68 68 M68 32 L32 68" stroke="#0B1020" strokeWidth={11} strokeLinecap="round" />
        </svg>
      );
    case "shield":
      return (
        <svg width={s} height={s} viewBox="0 0 100 100">
          <path d="M50 6 L88 20 V48 C88 72 70 88 50 95 C30 88 12 72 12 48 V20 Z" fill={color} />
          <path d="M32 50 L45 63 L69 37" stroke="#0B1020" strokeWidth={9} fill="none" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      );
    case "atom":
      return (
        <svg width={s} height={s} viewBox="0 0 100 100">
          <g fill="none" stroke={color} strokeWidth={6}>
            {[0, 60, 120].map((a) => (
              <ellipse key={a} cx="50" cy="50" rx="44" ry="17" transform={`rotate(${a} 50 50)`} />
            ))}
          </g>
          <circle cx="50" cy="50" r="11" fill="#FFD43B" stroke="#0B1020" strokeWidth={4} />
        </svg>
      );
    case "pylon":
      return (
        <svg width={s} height={s} viewBox="0 0 100 100">
          <g fill="none" stroke={color} strokeWidth={6} strokeLinecap="round" strokeLinejoin="round">
            <path d="M50 6 L50 14 M30 22 H70 M22 40 H78 M50 14 L34 96 M50 14 L66 96 M36 70 H64 M30 22 L40 58 L60 40 L70 22 M70 22 L60 58 L40 40 L30 22" />
          </g>
        </svg>
      );
    case "bolt":
      return (
        <svg width={s} height={s} viewBox="0 0 100 100">
          <path d="M58 4 L18 58 H46 L40 96 L82 40 H54 Z" fill={color} />
        </svg>
      );
    case "gear":
      return (
        <svg width={s} height={s} viewBox="0 0 100 100">
          {Array.from({ length: 8 }, (_, i) => (
            <rect key={i} x="44" y="4" width="12" height="20" rx="3" fill={color} transform={`rotate(${i * 45} 50 50)`} />
          ))}
          <circle cx="50" cy="50" r="30" fill={color} />
          <circle cx="50" cy="50" r="12" fill="#0B1020" />
        </svg>
      );
    case "chat":
      return (
        <svg width={s} height={s} viewBox="0 0 100 100">
          <path d="M10 18 Q10 10 18 10 H82 Q90 10 90 18 V62 Q90 70 82 70 H40 L22 88 V70 H18 Q10 70 10 62 Z" fill={color} />
          <rect x="24" y="28" width="52" height="7" rx="3.5" fill="#0B1020" opacity={0.6} />
          <rect x="24" y="44" width="36" height="7" rx="3.5" fill="#0B1020" opacity={0.6} />
        </svg>
      );
    case "ant":
      return (
        <svg width={s} height={s} viewBox="0 0 100 100">
          <ellipse cx="22" cy="55" rx="14" ry="12" fill={color} />
          <ellipse cx="46" cy="55" rx="10" ry="9" fill={color} />
          <ellipse cx="74" cy="55" rx="18" ry="14" fill={color} />
          {[30, 46, 62].map((x, i) => (
            <path key={i} d={`M${x} 60 L${x - 10} 84 M${x} 60 L${x + 8} 84`} stroke={color} strokeWidth={4} strokeLinecap="round" />
          ))}
          <path d="M14 45 L4 28 M20 44 L16 24" stroke={color} strokeWidth={4} strokeLinecap="round" />
        </svg>
      );
    case "person":
      return (
        <svg width={s} height={s} viewBox="0 0 100 100">
          <circle cx="50" cy="22" r="15" fill={color} />
          <path d="M22 96 V62 Q22 42 50 42 Q78 42 78 62 V96 Z" fill={color} />
        </svg>
      );
    case "scoop":
      return (
        <svg width={s} height={s * 1.25} viewBox="0 0 100 125">
          <polygon points="22,58 78,58 50,122" fill="#E3B26B" stroke="#B98A45" strokeWidth={3} />
          <circle cx="50" cy="42" r="36" fill={color} stroke="rgba(0,0,0,0.3)" strokeWidth={3} />
          <ellipse cx="38" cy="28" rx="8" ry="5" fill="#fff" opacity={0.4} />
          {extra ? [[34, 44], [56, 32], [66, 50], [46, 56], [52, 42]].map(([x, y], i) => <circle key={i} cx={x} cy={y} r={3.2} fill={extra} />) : null}
        </svg>
      );
    case "chip":
      return (
        <svg width={s} height={s} viewBox="0 0 100 100">
          {[24, 40, 56, 72].map((p) => (
            <g key={p}>
              <rect x={p - 3} y="4" width="6" height="14" fill={color} />
              <rect x={p - 3} y="82" width="6" height="14" fill={color} />
              <rect x="4" y={p - 3} width="14" height="6" fill={color} />
              <rect x="82" y={p - 3} width="14" height="6" fill={color} />
            </g>
          ))}
          <rect x="16" y="16" width="68" height="68" rx="10" fill={color} />
          <text x="50" y="61" textAnchor="middle" fontFamily={FONT} fontWeight={900} fontSize="30" fill="#0B1020">
            {extra ?? "AI"}
          </text>
        </svg>
      );
    case "flag":
      return (
        <svg width={s} height={s} viewBox="0 0 100 100">
          <path d="M22 96 V8" stroke={color} strokeWidth={8} strokeLinecap="round" />
          <path d="M26 10 L84 24 L26 40 Z" fill={color} />
        </svg>
      );
    case "mask":
      return (
        <svg width={s} height={s} viewBox="0 0 100 100">
          <path d="M8 30 Q50 10 92 30 Q92 78 50 92 Q8 78 8 30 Z" fill={color} />
          <ellipse cx="32" cy="44" rx="10" ry="6" fill="#0B1020" />
          <ellipse cx="68" cy="44" rx="10" ry="6" fill="#0B1020" />
          <path d="M30 64 Q50 80 70 64" stroke="#0B1020" strokeWidth={6} fill="none" strokeLinecap="round" />
        </svg>
      );
    case "dial": {
      // the Reels-15 "courage dial": three coloured settings, pointer on the last one (Wildcard)
      const pol = (r: number, d: number) => [50 + r * Math.sin((d * Math.PI) / 180), 50 - r * Math.cos((d * Math.PI) / 180)];
      const arc = (d: number, c: string) => {
        const [x1, y1] = pol(44, d - 20);
        const [x2, y2] = pol(44, d + 20);
        return <path d={`M ${x1} ${y1} A 44 44 0 0 1 ${x2} ${y2}`} stroke={c} strokeWidth={7} fill="none" strokeLinecap="round" />;
      };
      const [px, py] = pol(26, 55);
      return (
        <svg width={s} height={s} viewBox="0 0 100 100">
          {arc(-55, "#2EE89B")}
          {arc(0, "#FFD43B")}
          {arc(55, "#FF6FD8")}
          <circle cx="50" cy="50" r="35" fill="#1C2442" stroke={color} strokeWidth={4} />
          <line x1="50" y1="50" x2={px} y2={py} stroke="#fff" strokeWidth={8} strokeLinecap="round" />
          <circle cx="50" cy="50" r="6" fill="#fff" />
        </svg>
      );
    }
    case "face":
      // a simple face; extra = "?" puts a question mark next to it
      return (
        <svg width={s} height={s} viewBox="0 0 100 100">
          <circle cx="50" cy="52" r="40" fill={color} stroke="#0B1020" strokeWidth={3} />
          <path d="M24 36 Q50 22 76 36" stroke="#0B1020" strokeWidth={7} fill="none" strokeLinecap="round" />
          <circle cx="37" cy="50" r="5" fill="#0B1020" />
          <circle cx="63" cy="50" r="5" fill="#0B1020" />
          <path d={extra ? "M36 66 Q50 78 64 66" : "M38 68 L62 68"} stroke="#0B1020" strokeWidth={5} fill="none" strokeLinecap="round" />
          {extra ? (
            <text x="88" y="24" textAnchor="middle" fontFamily={FONT} fontWeight={900} fontSize="32" fill={C.accent} stroke="#0B1020" strokeWidth={3} paintOrder="stroke">
              {extra}
            </text>
          ) : null}
        </svg>
      );
    case "robot":
      return (
        <svg width={s} height={s * 1.1} viewBox="0 0 200 220">
          <line x1="100" y1="22" x2="100" y2="48" stroke="#0B1020" strokeWidth={6} />
          <circle cx="100" cy="16" r="9" fill={C.accent} stroke="#0B1020" strokeWidth={4} />
          <rect x="28" y="46" width="144" height="112" rx="32" fill={color} stroke="#0B1020" strokeWidth={6} />
          <rect x="44" y="62" width="112" height="78" rx="22" fill="#0B1020" />
          <circle cx="78" cy="90" r="16" fill="#fff" />
          <circle cx="122" cy="90" r="16" fill="#fff" />
          <circle cx="76" cy="92" r="6" fill="#0B1020" />
          <circle cx="120" cy="92" r="6" fill="#0B1020" />
          <path d="M78 120 Q89 110 100 120 Q111 130 122 120" stroke="#2EE89B" strokeWidth={6} fill="none" strokeLinecap="round" />
          <rect x="56" y="164" width="88" height="48" rx="18" fill="#5A66C8" stroke="#0B1020" strokeWidth={6} />
        </svg>
      );
    case "hand":
      return (
        <svg width={s} height={s} viewBox="0 0 100 100">
          {[0, 1, 2, 3].map((i) => (
            <rect key={i} x={22 + i * 14} y={14 + (i === 0 || i === 3 ? 8 : 0) - (i === 1 || i === 2 ? 2 : 0)} width={11} height={44} rx={5.5} fill={color} stroke="#0B1020" strokeWidth={3} />
          ))}
          <rect x={20} y={46} width={50} height={40} rx={16} fill={color} stroke="#0B1020" strokeWidth={3} />
          <path d="M22 60 Q6 56 8 46 Q10 40 24 52" fill={color} stroke="#0B1020" strokeWidth={3} strokeLinejoin="round" />
        </svg>
      );
    case "gift":
      return (
        <svg width={s} height={s} viewBox="0 0 200 200">
          <rect x="30" y="96" width="140" height="92" rx="12" fill={color} stroke="#0B1020" strokeWidth={6} />
          <rect x="90" y="96" width="20" height="92" fill={C.accent} stroke="#0B1020" strokeWidth={4} />
          <rect x="22" y="68" width="156" height="34" rx="10" fill="#FF9BE6" stroke="#0B1020" strokeWidth={6} />
          <rect x="90" y="68" width="20" height="34" fill={C.accent} stroke="#0B1020" strokeWidth={4} />
          <path d="M100 68 Q70 24 54 46 Q50 66 100 68 Z" fill={C.accent} stroke="#0B1020" strokeWidth={4} />
          <path d="M100 68 Q130 24 146 46 Q150 66 100 68 Z" fill={C.accent} stroke="#0B1020" strokeWidth={4} />
        </svg>
      );
    case "coin":
      return (
        <svg width={s} height={s} viewBox="0 0 200 200">
          {[0, 1, 2, 3].map((i) => (
            <g key={i}>
              <rect x="44" y={132 - i * 26} width="112" height="34" rx="17" fill="#C99A1E" stroke="#0B1020" strokeWidth={6} />
              <ellipse cx="100" cy={140 - i * 26} rx="56" ry="17" fill={color} stroke="#0B1020" strokeWidth={6} />
            </g>
          ))}
        </svg>
      );
    case "wallet":
      return (
        <svg width={s} height={s} viewBox="0 0 200 200">
          <rect x="22" y="56" width="156" height="110" rx="18" fill={color} stroke="#0B1020" strokeWidth={6} />
          <path d="M34 56 L136 30 Q146 28 148 38 L150 56" fill="none" stroke="#0B1020" strokeWidth={6} strokeLinejoin="round" />
          <rect x="116" y="92" width="72" height="42" rx="16" fill="#FFD43B" stroke="#0B1020" strokeWidth={6} />
          <circle cx="140" cy="113" r="7" fill="#0B1020" />
        </svg>
      );
    case "moon":
      return (
        <svg width={s} height={s} viewBox="0 0 100 100">
          <path d="M62 8 C36 12 18 34 22 60 C26 86 52 100 78 92 C54 86 42 62 48 38 C51 26 56 16 62 8 Z" fill={color} stroke="#0B1020" strokeWidth={5} strokeLinejoin="round" />
          <path d="M84 20 l3 8 l8 3 l-8 3 l-3 8 l-3 -8 l-8 -3 l8 -3 Z" fill="#FFFFFF" />
        </svg>
      );
    case "phone":
      return (
        <svg width={s * 0.6} height={s} viewBox="0 0 120 200">
          <rect x="6" y="4" width="108" height="192" rx="22" fill="#12182F" stroke={color} strokeWidth={9} />
          <rect x="16" y="22" width="88" height="156" rx="10" fill="#04060E" />
          <g stroke={color} strokeWidth={8} strokeLinecap="round" fill="none">
            <path d="M44 84 A24 24 0 1 0 76 84" />
            <line x1="60" y1="68" x2="60" y2="96" />
          </g>
        </svg>
      );
    case "cloud":
      return (
        <svg width={s} height={s * 0.72} viewBox="0 0 300 216">
          <path d="M68 190 Q14 190 14 140 Q14 96 60 92 Q64 40 122 38 Q168 38 184 74 Q214 58 246 76 Q288 94 284 142 Q282 190 232 190 Z" fill={color} stroke="#0B1020" strokeWidth={6} strokeLinejoin="round" />
          <rect x="102" y="88" width="96" height="62" rx="9" fill="#0F1630" stroke="#3DD6FF" strokeWidth={6} />
          <rect x="114" y="102" width="50" height="8" rx="4" fill="#FFD43B" />
          <rect x="114" y="118" width="68" height="8" rx="4" fill="#B58CFF" />
        </svg>
      );
    case "doc":
      return (
        <svg width={s} height={s} viewBox="0 0 100 100">
          <rect x="16" y="6" width="68" height="88" rx="10" fill={color} stroke="#0B1020" strokeWidth={5} />
          <rect x="28" y="22" width="30" height="8" rx="4" fill="#0B1020" />
          <rect x="28" y="40" width="44" height="7" rx="3.5" fill="#0B1020" opacity={0.55} />
          <rect x="28" y="55" width="36" height="7" rx="3.5" fill="#0B1020" opacity={0.55} />
          <rect x="28" y="70" width="40" height="7" rx="3.5" fill="#0B1020" opacity={0.55} />
        </svg>
      );
    case "brush":
      return (
        <svg width={s} height={s} viewBox="0 0 100 100">
          <path d="M76 6 L94 24 L46 72 L28 54 Z" fill={color} stroke="#0B1020" strokeWidth={5} strokeLinejoin="round" />
          <path d="M28 54 L46 72 C40 86 22 94 6 94 C10 78 14 62 28 54 Z" fill="#FF6B6B" stroke="#0B1020" strokeWidth={5} strokeLinejoin="round" />
        </svg>
      );
    case "arena":
      return (
        <svg width={s} height={s * 0.6} viewBox="0 0 200 120">
          <path d="M6 112 L6 30 L110 20 L150 18 L162 28 L176 24 L194 44 L194 112 Z" fill={color} stroke="#0B1020" strokeWidth={5} strokeLinejoin="round" />
          {[0, 1, 2, 3, 4, 5].map((i) => (
            <path key={"a" + i} d={`M${18 + i * 28} 108 V84 A9 9 0 0 1 ${36 + i * 28} 84 V108 Z`} fill="#7A4E22" />
          ))}
          {[0, 1, 2, 3, 4, 5].map((i) => (
            <path key={"b" + i} d={`M${18 + i * 28} 74 V56 A8 8 0 0 1 ${34 + i * 28} 56 V74 Z`} fill="#7A4E22" />
          ))}
        </svg>
      );
    case "pc":
      return (
        <svg width={s} height={s} viewBox="0 0 100 100">
          <rect x="8" y="12" width="84" height="56" rx="6" fill={color} />
          <rect x="15" y="19" width="70" height="42" rx="3" fill="#0B1020" />
          <path d="M40 68 L36 86 H64 L60 68 Z" fill={color} />
          <rect x="26" y="84" width="48" height="8" rx="4" fill={color} />
        </svg>
      );
  }
};

export const ReelThumb: React.FC<ThumbProps> = ({ file, face, top, big, bigSize, bigColor = C.accent, pills = [], arrow, icons = [], tag, title, clipY, clipTopY, kicker, big2, big2Size = 80, noseY = 1040, faceSize = 400 }) => {
  const [fx, fy, fw] = face;
  const s = faceSize / fw; // every face ends up the same size
  const left = 540 - fx * s;
  const topPx = noseY - fy * s;
  const longest = Math.max(...big.split("\n").map((l) => l.length));
  const autoSize = bigSize ?? Math.min(150, Math.round(1000 / (0.7 * longest)));
  // soft edges on every side (so a scaled-down photo melts into the blurred copy), and an optional
  // cut-off line to hide burned-in subtitles or chips
  const H = 1920 * s;
  const bottom = (clipY ?? 1430) * s; // subtitles of the final videos start at about y1455
  const feather = s < 1 ? 90 : 0;
  const topCut = clipTopY === undefined ? 0 : clipTopY * s;
  const vMask = `linear-gradient(180deg, transparent ${topCut}px, #000 ${topCut + Math.max(feather, clipTopY === undefined ? 0 : 120)}px, #000 ${bottom - 90}px, transparent ${bottom}px)`;
  const hMask = `linear-gradient(90deg, transparent 0px, #000 ${feather}px, #000 ${1080 * s - feather}px, transparent ${1080 * s}px)`;
  const mask = `${vMask}, ${hMask}`;
  return (
    <AbsoluteFill style={{ backgroundColor: C.ink, fontFamily: FONT }}>
      {/* a soft, blurred copy fills the edges when the face is scaled down */}
      {s < 1 ? (
        <Img src={staticFile(`thumbs/${file}`)} style={{ position: "absolute", inset: -60, width: 1200, height: 2040, objectFit: "cover", filter: "blur(36px) brightness(0.6)" }} />
      ) : null}
      <Img src={staticFile(`thumbs/${file}`)} style={{ position: "absolute", left, top: topPx, width: 1080 * s, height: 1920 * s, maskImage: mask, WebkitMaskImage: mask, maskComposite: "intersect", WebkitMaskComposite: "source-in" }} />
      <AbsoluteFill
        style={{
          background:
            "linear-gradient(180deg, rgba(11,16,32,1) 0%, rgba(11,16,32,0.96) 15%, rgba(11,16,32,0.55) 28%, rgba(11,16,32,0) 34%, rgba(11,16,32,0) 61%, rgba(11,16,32,0.85) 69%, rgba(11,16,32,0.98) 77%)",
        }}
      />

      {/* headline */}
      <div style={{ position: "absolute", top: 300, left: 40, right: 40, textAlign: "center", lineHeight: 1.0, textShadow: "0 8px 30px rgba(0,0,0,0.7)" }}>
        {kicker ? (
          <div style={{ display: "inline-block", fontWeight: 900, fontSize: 52, color: C.white, background: C.danger, borderRadius: 18, padding: "2px 26px", marginBottom: 14, letterSpacing: 2 }}>{kicker}</div>
        ) : null}
        <div style={{ fontWeight: 800, fontSize: 64, color: C.white, marginBottom: 10 }}>{top}</div>
        <div style={{ fontWeight: 900, fontSize: autoSize, color: bigColor, letterSpacing: -2, whiteSpace: "pre-line" }}>{big}</div>
        {big2 ? <div style={{ fontWeight: 900, fontSize: big2Size, color: C.white, letterSpacing: -1, marginTop: 6 }}>{big2}</div> : null}
      </div>

      {/* pills */}
      {pills.length ? (
        <div style={{ position: "absolute", top: 1318, left: 0, right: 0, display: "flex", justifyContent: "center", alignItems: "center", gap: 20 }}>
          {pills.map((p, i) => (
            <React.Fragment key={i}>
              {arrow && i > 0 ? (
                <svg width={80} height={50} viewBox="0 0 90 50">
                  <path d="M5 25 L75 25 M55 8 L80 25 L55 42" stroke={C.accent} strokeWidth={9} fill="none" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
              ) : null}
              <div
                style={{
                  fontWeight: 900,
                  fontSize: 46,
                  color: p.dark ? C.white : C.ink,
                  background: p.dark ? "rgba(11,16,32,0.9)" : p.color,
                  border: p.dark ? `3px solid ${p.color}` : undefined,
                  borderRadius: 26,
                  padding: "6px 24px",
                  whiteSpace: "nowrap",
                }}
              >
                {p.text}
              </div>
            </React.Fragment>
          ))}
        </div>
      ) : null}

      {/* icons */}
      {icons.length ? (
        <div style={{ position: "absolute", top: 1400, left: 0, right: 0, height: 150, display: "flex", justifyContent: "center", alignItems: "flex-end", gap: 26 }}>
          {icons.map((ic, i) => (
            <IconSvg key={i} icon={ic.icon} color={ic.color} size={Math.min(ic.size ?? 120, 140)} extra={ic.extra} />
          ))}
        </div>
      ) : null}

      {tag ? (
        <div style={{ position: "absolute", top: 1566, left: 0, right: 0, display: "flex", justifyContent: "center" }}>
          <div style={{ fontWeight: 700, fontSize: 26, color: C.muted, border: `2px solid ${C.line}`, borderRadius: 999, padding: "4px 20px", background: "rgba(11,16,32,0.8)" }}>{tag}</div>
        </div>
      ) : null}
      <div style={{ position: "absolute", top: 1622, left: 40, right: 40, textAlign: "center", fontWeight: 800, fontSize: 38, color: "#F1E6CF" }}>{title}</div>
      <div style={{ position: "absolute", top: 1708, left: 0, right: 0, textAlign: "center", fontWeight: 700, fontSize: 34, color: C.muted }}>@septianusanggaw</div>
    </AbsoluteFill>
  );
};

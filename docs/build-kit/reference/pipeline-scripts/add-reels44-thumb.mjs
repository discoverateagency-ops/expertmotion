// Adds the Reels 44 cover (THUMBS[44]) to src/thumbs/data.ts and a "pylon" icon to ReelThumb.tsx. Safe to run twice.
import fs from "node:fs";
{
  const f = "src/thumbs/ReelThumb.tsx";
  let r = fs.readFileSync(f, "utf8");
  if (!r.includes('case "pylon"')) {
    r = r.replace(/\| "arena"( \| "atom")?;/, (m, a) => `| "arena"${a || ""} | "pylon";`);
    const pylon = `    case "pylon":
      return (
        <svg width={s} height={s} viewBox="0 0 100 100">
          <g fill="none" stroke={color} strokeWidth={6} strokeLinecap="round" strokeLinejoin="round">
            <path d="M50 6 L50 14 M30 22 H70 M22 40 H78 M50 14 L34 96 M50 14 L66 96 M36 70 H64 M30 22 L40 58 L60 40 L70 22 M70 22 L60 58 L40 40 L30 22" />
          </g>
        </svg>
      );
    case "bolt":`;
    r = r.replace('    case "bolt":', pylon);
    fs.writeFileSync(f, r);
    console.log("ReelThumb.tsx: pylon icon added");
  }
}
const file = "src/thumbs/data.ts";
let s = fs.readFileSync(file, "utf8");
if (/^\s{2}44: \{/m.test(s)) { console.log("data.ts already has THUMBS[44] - nothing to do"); process.exit(0); }
const entry = `  44: {
    file: "face44.jpg", face: [548, 635, 290], noseY: 1085, faceSize: 400,
    kicker: "POWER GRID BOTTLENECK",
    top: "Data center jadi cepat, tapi...", big: "NGERI!", bigSize: 230,
    big2: "ANTRE LISTRIK 4\\u201310 TAHUN", big2Size: 70,
    pills: [
      { text: "bangun \\u00b118\\u201324 bln", color: "#2EE89B", dark: true },
      { text: "listrik 4\\u201310 thn", color: "#FF4D5E", dark: false },
    ],
    arrow: false,
    icons: [
      { icon: "pylon", color: "#8FD3FF", size: 150 },
      { icon: "chip", color: "#FFD43B", size: 140 },
      { icon: "bolt", color: "#FFB066", size: 130 },
    ],
    tag: "Network World 15 Jan 2026 \\u00b7 dicek 31 Okt 2026",
    title: "Data center AI antre listrik bertahun",
  },
`;
const start = s.indexOf("export const THUMBS");
const lines = s.split("\n");
let offset = 0, endLine = -1;
for (let i = 0; i < lines.length; i++) {
  if (offset > start && lines[i] === "};") { endLine = i; break; }
  offset += lines[i].length + 1;
}
if (start < 0 || endLine < 0) { console.log("Could not find THUMBS"); process.exit(1); }
lines.splice(endLine, 0, entry.replace(/\n$/, ""));
fs.writeFileSync(file, lines.join("\n"));
console.log("data.ts: THUMBS[44] added");

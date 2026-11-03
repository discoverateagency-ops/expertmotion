// Adds Reels-44 to src/Root.tsx without overwriting anything else. Safe to run twice.
import fs from "node:fs";
const file = "src/Root.tsx";
let s = fs.readFileSync(file, "utf8");
if (s.includes('id="Reels-44"')) { console.log("Root.tsx already has Reels-44 - nothing to do"); process.exit(0); }
const lines = s.split("\n");
const lastIndex = (re) => { let k = -1; lines.forEach((l, i) => { if (re.test(l)) k = i; }); return k; };
const iComp = lastIndex(/<Composition\s+id="Reels-\d+"/);
const iImp = lastIndex(/^import \{ Reels\d+ \} from "\.\/Reels\d+";/);
const iFr = lastIndex(/^import \{ TOTAL_FRAMES as REELS\d+_FRAMES \} from/);
lines.splice(iComp + 1, 0, '    <Composition id="Reels-44" component={Reels44} durationInFrames={REELS44_FRAMES} fps={30} width={1080} height={1920} />');
lines.splice(iFr + 1, 0, 'import { TOTAL_FRAMES as REELS44_FRAMES } from "./reels44/edit";');
lines.splice(iImp + 1, 0, 'import { Reels44 } from "./Reels44";');
fs.writeFileSync(file, lines.join("\n"));
console.log("Root.tsx: Reels-44 added");

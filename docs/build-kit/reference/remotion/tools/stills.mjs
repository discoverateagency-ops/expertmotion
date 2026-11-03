import { bundle } from "@remotion/bundler";
import { renderStill, selectComposition, openBrowser } from "@remotion/renderer";
import path from "path";
const frames = process.argv[2].split(",").map(Number);
const id = process.argv[3] ?? "Reels-6";
const outDir = process.argv[4] ?? "out/r6";
const serveUrl = await bundle({ entryPoint: path.resolve("src/index.ts"), publicDir: path.resolve("public") });
const browser = await openBrowser("chrome", { browserExecutable: "/opt/pw-browsers/chromium_headless_shell-1194/chrome-linux/headless_shell", chromiumOptions: { gl: "swangle" } });
const comp = await selectComposition({ serveUrl, id, puppeteerInstance: browser });
console.log("duration", comp.durationInFrames);
for (const f of frames) {
  await renderStill({ composition: comp, serveUrl, frame: f, output: `${outDir}/f${String(f).padStart(4, "0")}.png`, puppeteerInstance: browser, scale: Number(process.env.SCALE ?? 0.5), timeoutInMS: 120000 });
  console.log("frame", f);
}
await browser.close({ silent: true });

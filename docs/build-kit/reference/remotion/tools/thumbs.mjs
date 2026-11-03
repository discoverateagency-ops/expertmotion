import { bundle } from "@remotion/bundler";
import { renderStill, selectComposition, openBrowser } from "@remotion/renderer";
import path from "path";
const ids = process.argv[2].split(",");
const serveUrl = await bundle({ entryPoint: path.resolve("src/index.ts"), publicDir: path.resolve("public") });
const browser = await openBrowser("chrome", { browserExecutable: "/opt/pw-browsers/chromium_headless_shell-1194/chrome-linux/headless_shell", chromiumOptions: { gl: "swangle" } });
for (const n of ids) {
  const id = `Reels-${n}-Thumbnail`;
  const comp = await selectComposition({ serveUrl, id, puppeteerInstance: browser });
  await renderStill({ composition: comp, serveUrl, frame: 0, output: `out/thumbs/Reels-${n}-thumbnail.png`, puppeteerInstance: browser, timeoutInMS: 120000 });
  console.log("done", id);
}
await browser.close({ silent: true });

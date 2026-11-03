// Listens ONCE to a joined audio file (all your phrases one after another, 1 s apart).
// One model load = much faster than listening to each phrase separately.
// Usage (from ~/septianus-angga):
//   node scripts/transcribe-joined.mjs <joined.wav> <out.json>
// Optional: WHISPER_PROMPT="word list" WHISPER_MODEL=medium
import path from "path";
import os from "os";
import fs from "fs";
import { downloadWhisperModel, installWhisperCpp, transcribe, toCaptions } from "@remotion/install-whisper-cpp";

const [inFile, outFile] = process.argv.slice(2);
const MODEL = process.env.WHISPER_MODEL ?? "medium";
const VERSION = "1.5.5";
const whisperDir = path.join(os.homedir(), "whisper.cpp");
const threads = String(Math.max(1, os.cpus().length));
const PROMPT = process.env.WHISPER_PROMPT ?? "";

await installWhisperCpp({ to: whisperDir, version: VERSION });
await downloadWhisperModel({ model: MODEL, folder: whisperDir });

const args = [["-t", threads], ["-mc", "0"]];
if (PROMPT) args.push(["--prompt", PROMPT]);
const t0 = Date.now();
const out = await transcribe({
  model: MODEL, whisperPath: whisperDir, whisperCppVersion: VERSION, inputPath: inFile,
  tokenLevelTimestamps: true, language: "id", printOutput: false, additionalArgs: args,
});
const { captions } = toCaptions({ whisperCppOutput: out });
fs.writeFileSync(outFile, JSON.stringify({ captions, text: captions.map((c) => c.text).join("") }, null, 1));
console.log(captions.map((c) => c.text).join("").trim());
console.log(`✅ Done in ${Math.round((Date.now() - t0) / 1000)} s, saved ${captions.length} words to ${outFile}`);

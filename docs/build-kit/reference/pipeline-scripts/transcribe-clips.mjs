// Listens to each spoken phrase separately (short clips = accurate word times).
// Usage (from ~/septianus-angga):
//   node scripts/transcribe-clips.mjs <clips-in.json> <audio-or-video file> <out.json>
// Optional: WHISPER_PROMPT="names, words" WHISPER_MODEL=medium
import path from "path";
import os from "os";
import fs from "fs";
import { execSync } from "child_process";
import { downloadWhisperModel, installWhisperCpp, transcribe, toCaptions } from "@remotion/install-whisper-cpp";

const [inFile, media, outFile] = process.argv.slice(2);
const clips = JSON.parse(fs.readFileSync(inFile, "utf8"));
const MODEL = process.env.WHISPER_MODEL ?? "medium";
const VERSION = "1.5.5";
const whisperDir = path.join(os.homedir(), "whisper.cpp");
const threads = String(Math.max(1, os.cpus().length));
const PROMPT = process.env.WHISPER_PROMPT ?? "";

await installWhisperCpp({ to: whisperDir, version: VERSION });
await downloadWhisperModel({ model: MODEL, folder: whisperDir });

const tmp = path.join(os.tmpdir(), "clips-" + path.basename(outFile, ".json"));
fs.mkdirSync(tmp, { recursive: true });
const full = path.join(tmp, "full16k.wav");
execSync(`ffmpeg -y -loglevel error -i "${media}" -vn -ar 16000 -ac 1 "${full}"`);
const result = [];
for (let i = 0; i < clips.length; i++) {
  const [a, b] = clips[i];
  const wav = path.join(tmp, `c${i}.wav`);
  execSync(`ffmpeg -y -loglevel error -ss ${a} -t ${(b - a).toFixed(2)} -i "${full}" "${wav}"`);
  const args = [["-t", threads]];
  if (PROMPT) args.push(["--prompt", PROMPT]);
  const out = await transcribe({
    model: MODEL, whisperPath: whisperDir, whisperCppVersion: VERSION, inputPath: wav,
    tokenLevelTimestamps: true, language: "id", printOutput: false, additionalArgs: args,
  });
  const { captions } = toCaptions({ whisperCppOutput: out });
  const words = captions.map((c) => ({ ...c, startMs: c.startMs + a * 1000, endMs: c.endMs + a * 1000, timestampMs: c.timestampMs === null ? null : c.timestampMs + a * 1000 }));
  const text = captions.map((c) => c.text).join("").trim();
  result.push({ i, start: a, end: b, text, words });
  console.log(`[${i + 1}/${clips.length}] ${a}-${b}: ${text}`);
  fs.writeFileSync(outFile, JSON.stringify(result, null, 1));
}
console.log(`✅ Saved ${result.length} clips to ${outFile}`);

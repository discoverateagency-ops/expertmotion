# Expertmotion build spec: Reels at "Claude quality"

Version 1.0, 3 Nov 2026. Written by Claude from the pipeline that produced Reels 22 to 46 for Septianus Angga ("Experthinker").
Audience: the coding agent (Claude Opus) that builds Expertmotion, and the people who review its work.

Companion documents:
- **QA PRD** "PRD - Expertmotion QA with Fable: rebuild Reels 42" (https://claude.ai/artifact/5MGxGAQKME2NDAToVDAJpa): how the finished app is scored (capabilities C1-C20, checks A1-A24, rubric). This spec is the **build side** of that PRD: it says exactly how each capability must work.
- `reference/` in this kit: the real code that made the approved Reels 44, plus `emkit.py`, a clean Python port of every measuring step. `tests/` holds golden numbers measured on the real recordings; `emkit.py` passes them today.
- `prompts/`: system prompts for the two in-app agents, the channel profile, and the prompt to give Opus.

---

## 0. What "the same quality" means

The finished Reel must make the same **decisions** a careful human editor makes, every time:

1. The **last clean take** of every line, cut in silence, in script order; no false starts, no line said twice.
2. **Subtitles** that show what was actually said, landing on the voice (median start error 0.10 s or less).
3. A **scene for every line**, each graphic moving on a word the speaker says.
4. **Evidence**: every number on screen has a source and a date; opinions are tagged OPINI, drawings "ilustrasi"; nothing invented, never about Indonesia without a source.
5. **Clean craft**: no overlapping or cut-off text, no raw camera flashing between graphics, no sleepy or looking-down face on screen, music under the voice, effects on their words.
6. **Process**: PRD first, the user approves, one command or button per stage, fixes by timestamp.

Drawing style may differ from Claude's. Timing, words, structure and evidence may not.

### Why Expertmotion's output is below this today

The quality gap is not the drawing. It is **perception and checking**:
- Claude **measured** everything (sync, phrases, retakes, levels, syllable timing) with code, and never trusted its own guess or Whisper's timestamps.
- Claude **looked** at its own output: contact sheets of still frames after every change, zoomed face crops for the cover, frames around every scene change.
- Claude **re-checked** after every fix and kept a list of things it could not verify, which it told the user.

An LLM that writes Remotion code without these three loops produces exactly the problems listed in section 9. The build order in section 11 closes them one by one.

---

## 1. The one rule: the LLM decides, tools measure

| The LLM agent does | Deterministic tools do (never the LLM) |
| --- | --- |
| Read the brief, split the script into lines | Probe files, rotation, fps, duration |
| Decide which take is the last clean one, from transcripts + measured spans | Sync offset (cross-correlation) |
| Write the PRD, the fact-check, the scene plan | Speech spans, retake similarity |
| Write Remotion scene code | Transcription (Whisper), mapped back to recorder time |
| Look at contact sheets and judge them | Word timing (syllable alignment inside voiced ranges) |
| Choose the cover frame from face crops | Cut-silence check, speech-rate check, loudness |
| Talk to the user | Rendering, hashing, file delivery |

Hard rules for every agent prompt:
- **Never type a time you did not get from a tool.** Every cut time, word time, offset and duration comes from a tool result.
- **Never use raw Whisper timestamps** for cuts or subtitles. Whisper gives the words; `emkit.align` gives the times.
- **Never say "done" before looking.** After any change to scenes, render stills and look at them (S16).
- **Never invent a fact, a number, a quote or footage.** If it cannot be checked, it is labelled or left out, and the user is told.
- **Ask only when a wrong guess is expensive.** Otherwise take the documented default and list it under "Decisions" in the PRD.

---

## 2. Architecture

```
Expertmotion (Windows app)
 |- UI: Assets panel, chat with the agents, checkpoint buttons, preview player
 |- Project folder (one per Reel)              <- section 3
 |- Agents (LLM with tool use + image input)
 |    |- Discussion agent: analysis, takes, fact-check, PRD, cover choice
 |    |- Editor agent: Remotion code, stills review, renders, fixes
 |- Tool layer the agents call                 <- section 4
 |    |- emkit (Python: numpy, scipy, librosa, Pillow)   reference/emkit/emkit.py
 |    |- ffmpeg / ffprobe (bundled)
 |    |- whisper.cpp 1.5.5 + models medium and small (via @remotion/install-whisper-cpp or bundled)
 |    |- Node + Remotion 4.0.535+: @remotion/cli, renderer, bundler, media, captions, fonts
 |    |- Web search + page fetch
 |- Channel profile (JSON, always loaded)      <- prompts/channel-profile.json
```

Requirements on the LLM: tool use, image input (contact sheets, face crops), at least 200k context. Use the strongest model for the Discussion agent's take picking, fact-check and every review step; a cheaper model may write boilerplate.

### Stage gates

```
S0 intake -> S1-S4 analyse + master -> S5-S9 takes + checks -> S10 PRD
   => CHECKPOINT 1: user approves the PRD (or answers its open decisions)
S11-S15 build (subtitles, scenes, audio, end card, cover) -> S16 stills self-review (loop until clean)
   => CHECKPOINT 2: preview render, user watches and reports timestamps
S17 fix loop (re-run S9 and S16 after every fix) -> CHECKPOINT 3: final render, verified delivery
```
A stage may not start until the previous gate passed. Gate results are written to `report/gates.json` so a reviewer (or Fable) can see them.

---

## 3. Project folder layout

```
<Project>/
  input/        raw audio (.m4a), raw video (.MP4), poster.png, optional source clip, brief.md
  work/         rec16k.wav, cam16k.wav, sync.json, spans_coarse.json, spans_fine.json, retakes.json,
                joined.wav + joined-map.json, listen-medium.json, listen-small.json, pieces.json,
                takes.json, words.json, align-report.json, cutcheck.json, ratecheck.json
  media/        master.mp4 (1080x1920, 30 fps, clean voice), proxy/master.mp4 (720p)
  remotion/     src/ReelNN.tsx, src/reelNN/{edit.ts,cues.ts,graphics.tsx}, public/ (master, proxy, words.json, music, sfx, poster, fonts)
  review/       stills/*.png, sheets/*.png, faces/*.png, review.json
  out/          preview.mp4, final.mp4, thumbnail.jpg, CREDITS.txt
  report/       PRD.md, gates.json, decisions.json, by-ear.md
```
File names with spaces exist in real inputs ("Reels 46 .m4a" has a space before the dot). Always quote paths; never rename the user's originals.

---

## 4. Tools the app must expose to the agents

Each is one function call that returns JSON (or an image). Names are suggestions; behaviour is not.

| Tool | Does | Reference |
| --- | --- | --- |
| `probe(file)` | duration, size, fps, rotation flag, audio format | `emkit.probe` |
| `extract_audio(file)` | 16 kHz mono wav, run in the foreground | `emkit.extract` |
| `sync(rec, cam)` | offset + 6 checks + drift + ok flag | `emkit.sync` |
| `phrases(rec, mode)` | speech spans, coarse or fine | `emkit.phrases` |
| `retakes(rec, spans)` | groups of phrases that open the same way | `emkit.retakes` |
| `build_listening_file(rec, spans)` | joined wav + map | `emkit.join_for_listening` |
| `transcribe(wav, model, wordlist)` | Whisper words (text only is trusted) | `pipeline-scripts/transcribe-joined.mjs` |
| `transcribe_pieces(rec, pieces, model)` | each piece alone with a 0.5 s lead-in | `pipeline-scripts/transcribe-clips.mjs` (add the lead-in) |
| `align(rec, pieces)` | words.json + per-piece report | `emkit.align` |
| `cutcheck(rec, cuts)` | edge levels graded ok / breath / speech | `emkit.cutcheck` |
| `ratecheck(report)` | pieces whose speech rate is off | `emkit.ratecheck` |
| `level_curve(rec, t0, t1)` | dB every 10-20 ms, for looking at a join | `emkit.energy_db` |
| `make_master(...)` | ffmpeg trim + rotate + 30 fps + clean voice + proxy | S4 |
| `frames(video, times, crop?, scale?)` | images, optionally a face crop | ffmpeg |
| `render_stills(comp, frames, scale)` | Remotion stills -> contact sheet image | `reference/remotion/tools/stills.mjs` |
| `render_cover(comp)` | cover still | `reference/remotion/tools/thumbs.mjs` |
| `typecheck()` | `tsc --noEmit` on the Remotion project | |
| `render(comp, scale)` | preview (0.5) or final (1.0) | `pipeline-scripts/render.sh` |
| `web_search(q)`, `web_fetch(url)` | evidence | |
| `deliver(file, dest)` | copy + hash check | S17 |

Every tool runs in the foreground and returns only when its output file is complete. (On Claude's laptop bridge, a background ffmpeg was killed when the call ended and left a 48-byte MP4.)

---

## 5. Channel profile (always loaded)

`prompts/channel-profile.json` holds the standing rules. Both agents read it before every brief; the brief only adds to it. Key values:

| Setting | Value |
| --- | --- |
| Format | 9:16, 1080 x 1920, 30 fps, H.264 + AAC, **under 60.0 s** |
| Language on screen | Bahasa Indonesia, short lines |
| Structure | hook with a tension or contradiction -> explanation -> reflective question (no preachy verdict) -> silent poster |
| Evidence | source + date on every fact scene; tags OPINI, ilustrasi, klaim, perkiraan; no invented data, nothing about Indonesia without a source |
| Takes | the last clean take of every line, cut in silence |
| Layout | graphics y 110-1250, source tag y 1285, subtitles top y 1455 (68 px), face bubble top y 1640 (260 px circle, 6 px ring #FFD43B) |
| Audio | voice -16 LUFS, music 0.3 (x1.5 over silent cards), SFX 0.55 |
| End | poster unchanged, silent 3-3.5 s, handle under it |
| Handle | **open question**: Reels use @septianusanggaw, the project notes say @septianusangga.id. The profile must hold one value, set by the user |
| Cover | hook word (Gila, Gokil, Awas, Horor, Keren, Wajib Tahu, Penting!, Serem, Ngeri), eyes open, key content inside y 285-1635 |

---

## 6. Pipeline stages

Each stage lists: **Do** (exact method and numbers), **Output**, **Gate** (pass criteria), **Traps** (what went wrong in real Reels).

### S0. Intake

**Do.** Parse the brief into: script lines (in order, with their role: hook / explanation / question / CTA), the source-clip request (URL + time range), and the numbered requirements. Map each requirement to the stage that satisfies it and write that table into the PRD. Requirements that name Claude's memory ("bubble like Reels 4 and 5", "workflow-fast-take-picking.md") are satisfied by the channel profile and this spec, never by guessing.

**Gate.** Every script line and requirement has an owner stage.

### S1. Probe and orient

**Do.** `probe` both files. The camera stores the Reel sideways (1920 x 1080, 50 fps, no rotation flag). For a 9:16 brief with a landscape camera file, extract one frame, rotate it both ways (`transpose=1` = 90 deg clockwise, `transpose=2` = counter-clockwise), and let the vision model say which is upright. Claude's Reels have always needed `transpose=1`; do not assume it for a new camera.

**Gate.** Orientation decided from a looked-at frame; project set to 1080 x 1920, 30 fps (the app's default 16:9 draft is wrong for Reels).

### S2. Extract

**Do.** `extract_audio` on the recorder file and the camera file: 16 kHz mono PCM. About 5 s each.

**Traps.** Run in the foreground. Probe large files one call at a time (a combined probe of a 600 MB file over a network mount timed out at 120 s).

### S3. Sync

**Do.** `emkit.sync`:
1. Coarse: cross-correlate the z-normalised loudness curves (10 ms steps, 25 ms windows) of the whole files. Peak correlation is about 0.96 on real Reels.
2. Refine: band-pass both waveforms 250-3000 Hz; at 6 evenly spaced 6 s windows of the recorder, search the camera +-0.3 s around the coarse offset. Keep windows with normalised peak 0.2 or more. Offset = median of kept windows.

**Output.** `sync.json`: offset (s the camera started before the recorder), the checks, spread, drift.

**Gate.** At least 4 good windows, spread 5 ms or less, coarse peak 0.5 or more. Real results: Reels 42 3.536 s, Reels 44 3.936-3.938 s, Reels 46 8.476 s (two weak windows ignored). If the gate fails, stop and tell the user (wrong file pair, or the camera mic was off).

**Traps.** The camera sound is for syncing only; the final uses the recorder voice. Mixing both makes an echo.

### S4. Master and proxy

**Do.** One ffmpeg pass (exact chain used for Reels 13-46):
```
ffmpeg -y -ss <OFFSET> -i <camera> -i <recorder> -map 0:v:0 -map 1:a:0 \
  -vf "transpose=1,fps=30,format=yuv420p" -c:v libx264 -preset veryfast -crf 20 \
  -af "highpass=f=90,equalizer=f=280:width_type=o:width=1.2:g=-3,afftdn=nr=12:nf=-50:tn=1,agate=threshold=0.02:ratio=3:range=0.25:attack=5:release=90:knee=4,loudnorm=I=-16:TP=-1.5:LRA=11" \
  -ar 48000 -c:a aac -b:a 202k -shortest -movflags +faststart master.mp4    # 202k as in the real scripts; 192k is equally fine
ffmpeg -y -i master.mp4 -vf "scale=720:-2" -c:v libx264 -preset veryfast -crf 26 -c:a aac -b:a 128k proxy/master.mp4
```
After this, **master time = recorder time**. Every later time is in recorder seconds.

**Gate.** Size 1080 x 1920, 30 fps; integrated loudness -16 +-1 LUFS; a lip-sync spot check (frames at 3 plosives against the level curve) within 1 frame.

**Traps.** Studio previews use the proxy; the final render must use `master.mp4` (`videoSrc()` in `reference/remotion/src/videoSrc.ts` switches on `getRemotionEnvironment().isRendering`).

### S5. Phrases

**Do.** `emkit.phrases(rec, mode)` on the 10 ms energy curve, threshold = p10 + frac x (p97 - p10):

| Mode | frac | merge gap | min length | Use |
| --- | --- | --- | --- | --- |
| coarse | 0.15 | 0.45 s | 0.4 s | whole sentences, for the listening file |
| fine | 0.20 | 0.22 s | 0.3 s | sub-phrases split at pauses, for cuts and subtitle pieces |
| strict | 0.35 | 0.35 s | 0.3 s | Reels 42/44 first pass; misses quiet sentence starts |

**Traps.** Do not skip the first seconds of the file (a hard-coded "start at 4 s" filter cut off the Reels 46 hook). Use coarse for listening: strict mode missed the soft start of the Reels 46 hook.

### S6. Retake grouping

**Do.** `emkit.retakes`: first 0.7 s of every phrase of 0.6 s or more, 20 MFCC without c0, normalised per phrase, banded DTW (radius 0.25), cost divided by path length, hub-corrected `S = C - (row_i + row_j)/2`. S below -0.6 means "opens the same way" = attempts at one line. Groups are hints for the listening step, not decisions.

**Traps.** It misses a fix that re-says only the end of a sentence, and it is not reliable enough to catch a repeated opening inside the final edit (the two "Tanpa modernisasi" tries in Reels 44 scored only -0.43). The speech-rate check in S9 is the gate for that.

### S7. Listening (transcription)

**Do.**
1. `build_listening_file` from the coarse spans: each piece with a 0.5 s lead-in and 0.35 s tail (never crossing into the next piece), 0.8 s silence between pieces, 0.8 s at the start. One file = the model loads once.
2. Whisper.cpp 1.5.5, model **medium**, language `id`, `-mc 0` (stops repetition loops), token-level timestamps, and a **word-list hint only** (names, acronyms, product words: "chatbot, ChatGPT, AI Agent, tangan virtual"). **Never pass the script** as the prompt: with the script, Whisper repeats it instead of listening.
3. Map captions back to pieces with the join map (`emkit.map_back`). Keep the text; treat the times as approximate (+-0.5 s).
4. If a candidate piece is unclear, run a second pass on only the candidate pieces with **two models (medium and small)**, same lead-in, tail and gaps (Reels 42 used 3 s gaps, Reels 44 0.8 s; both worked). Where the models disagree on a word, put it on the by-ear list (S9).

**Traps.**
- Whisper drops or mangles the **first word after silence** ("Bikin" became "Bung"; "Tanpa" disappeared). The 0.5 s lead-in fixes most of it.
- In joined runs, words bleed between pieces ("seperti halnya Y | aitu").
- Whisper's word times lag 0.3-0.5 s. Never use them for timing.

### S8. Take picking (Discussion agent)

**Input to the LLM.** A table of pieces: id, recorder from-to, duration, retake group, medium text, small text; the script lines.

**Rules.**
1. For each script line, choose the **last complete attempt**. A complete attempt says the whole line (ad-libs allowed) without stopping or restarting.
2. If the last attempt is complete only when joined with an earlier half ("...tapi gardu" + "dan jaringan..."), the join is allowed when both halves are clean and the join point is a natural pause. Check it by ear (S9 list).
3. Drop false starts, practice runs, off-script asides and the user's own outro ("Tulis pendapat di kolom komentar", "Link aku ada di bio") when they push the Reel past 60 s. Ad-libs that fit stay, and the subtitles show them.
4. Shorten long pauses between kept pieces of the same line to about 0.3 s (a cut between two pieces); never speed the voice up.
5. Cut edges: 0.12 s before the first voiced frame, 0.15 s after the last (from the **fine** spans), always inside silence.
6. **Length budget.** total = sum(piece lengths) + silent cards (source-clip card 2.8-3.5 s, question hold 0.6-1.2 s, poster 3.0-3.5 s). Must be under 60.0 s, target 52-58 s. If over, drop in this order: outro asks, ad-lib asides, then shorten the hold and the poster to their minimums.

**Output.** `takes.json`: one entry per kept piece `{id, line, from, to, text}` in output order, plus the gaps; and the same list written as `ITEMS` in `edit.ts` (see S12).

### S9. Edit verification (deterministic gates, run after every change to the cut list)

1. **Cut silence.** `emkit.cutcheck`: the loudest 10 ms in the 0.1 s outside each edge, against the recording's noise floor (10th percentile): ok if floor + 6 dB or less, breath if floor + 15 dB or less, speech above that. **Gate:** no "speech" edge, except where the PRD says a following phrase is dropped on purpose; those edges get a 2-frame fade and go on the by-ear list. (A fixed -43 dB limit fails good cuts in a noisier room: Reels 44's floor is -47.6 dB and its approved cuts sit at -40 to -45 dB.)
2. **Align and rate.** Split every kept take at its pauses into sub-phrase pieces (fine spans), give each piece its exact spoken text, run `emkit.align`, then `emkit.ratecheck`. **Gate:** no piece whose seconds-per-syllable is above 1.4x or below 0.7x the speaker's median. A slow piece holds words the text does not know about.
   - This check exists because of a real bug: Reels 44's first preview said "tanpa" twice. The kept piece 118.81-125.04 really began "Tanpa modernisasi..." again after an earlier "Tanpa modernisasi" piece had been kept, and its text was assumed to start at "jaringan". The stitched-voice Whisper check did **not** catch it; the rate check shows that piece at **1.91x** the median rate (`tests/golden.json`).
3. **Per-piece re-listen.** `transcribe_pieces` on each kept piece **alone**, cut from the recorder with a 0.5 s lead-in, medium model. Compare with the intended text (word error rate per piece). **Gate:** every difference is either explained (Whisper mishearing a name) or fixed. Do not judge this on a stitched file: in a stitched file Whisper merges a repeated word into one.
4. **By-ear list.** Write `report/by-ear.md`: every join inside a line, every "breath" or planned "speech" edge, every word the models disagreed on, with output timestamps. The user checks these in the preview.

### S10. Fact-check and PRD (Discussion agent), then CHECKPOINT 1

**Do.**
1. List every factual claim in the script and every number planned for the screen.
2. Search, then **open the page** (a search snippet is not a source). Record title, publisher, URL, publication date, and the date you checked. Prefer primary sources (the company, the research group, the regulator).
3. Give each claim a verdict and an on-screen treatment:

| Verdict | On screen |
| --- | --- |
| Supported | number + short source tag "Publisher, d Mmm yyyy · dicek d Mmm yyyy" |
| Supported only by a secondary source | same, plus "perkiraan" or "via <secondary>" |
| Simplification or overstatement | voice stays; a "Cek fakta:" chip with the sourced version |
| Not supported | voice stays only if the user agrees; the card shows the sourced figure (Reels 44: voice "tiga perempat", card "30-50% (angka riset)") and the PRD offers a re-record |
| Opinion, prediction, framing | OPINI pill |
| Drawing that stands in for something | "ilustrasi" |

4. **Source clips from YouTube** cannot be downloaded or verified from the app's sandbox. Unless the user uploads the clip, the slot becomes a silent drawn card (2.8-3.5 s) labelled "ilustrasi", with no logos and no fake screenshot. Never claim what is at a timestamp you could not see.
5. Never add data about Indonesia that the script does not ask for, and never without a source.
6. Write the PRD (template in `prompts/discussion-agent.md`): brief, sources and inputs, sync, take table (provisional until S9 passes), fact-check table, scenes and audio, CTA and cover, decisions with defaults, open questions. Then **stop and tell the user the PRD is ready.**

### S11. Subtitles

**Do.** `words.json` comes only from `emkit.align` (recorder milliseconds, `@remotion/captions` Caption format). In the composition:
- `mapWords` (in `edit.ts`) moves each word onto the output timeline using the piece it starts in; words outside every kept piece are dropped.
- Display with `createTikTokStyleCaptions`, pages of up to 900 ms, top 1455 px, 68 px Poppins 800-900, white with a yellow active word; a few green "safe" words and red "danger" words set per Reel.
- No subtitles over silent cards (source-clip card, hold, poster).
- Text = what was said, including ad-libs, not the script.

**Syllable rules (Bahasa Indonesia).** One syllable per vowel group; overrides for acronyms, numbers and loan words: AI 2, DM 2, SMR 3, "5" 2 ("lima"), "24" 6 ("dua puluh empat"), ChatGPT 4, yaitu 3, reaktor 3, cuaca 3, realistis 4, operasionalnya 7, kalian 3, ya 1, yang 1. Add per-Reel overrides for every number and acronym said aloud.

**Gate.** `emkit.align` reproduces the approved Reels 44 file exactly (0 ms error, `tests/test_emkit.py`); the median start error against a hand-checked file is 0.10 s or less.

### S12. Scene build (Editor agent)

Copy the structure of `reference/remotion/src/` (it is the approved Reels 44, not a template to paste text into):

| File | Holds |
| --- | --- |
| `reelNN/edit.ts` | `ITEMS` (the cut list = `takes.json`, recorder seconds, with notes), `PLACED` (output frames), `TOTAL_FRAMES`, `windowOf(id)`, `mapWords`, and an optional per-piece face position |
| `reelNN/cues.ts` | `ANCHORS`: for each graphic beat, the word that triggers it (regex on the normalised word), the piece it is searched in, and a fallback time in seconds from the piece start. `detectCues` searches the mapped words **only inside that piece's window**; `buildTimeline` turns cues into frames from the piece start (minimum 6) |
| `reelNN/graphics.tsx` | one exported component per scene, each taking `at` (frames to its cue words) |
| `ReelNN.tsx` | layers, audio, SFX list, captions, bubble |

**Layer order (bottom to top).**
1. Speaker segments (`<Video>` per kept piece, `trimBefore` = piece start, 2-frame audio fades), slow punch-in zoom, the pieces cycling through 1.12-1.20, 1.28-1.36, 1.12-1.19, 1.28-1.35, +0.10 pops on key words.
2. **One continuous dark backdrop** from the first full-page graphic to the end of the question card. Without it, the raw camera shows for about 0.3-0.5 s between two graphics (each Panel slides out over 8 frames and the next springs in), and in Reels 44 that showed the speaker touching his glasses and looking down.
3. Full-page graphics in `Panel` (spring in, 8-frame slide out), each wrapped in a slow push-in 1.00 to 1.05 with +0.05 snaps on its key number.
4. Silent cards (source-clip card, poster).
5. Subtitles.
6. Face bubble (260 px circle, 6 px yellow ring, top 1640, face at (520, 610) x 0.62 by default; per-piece face position when the speaker moved).

**Layout grid (1080 x 1920).** Title y 40-200, graphics y 110-1250, source tag y 1285, subtitles 1455-1600, bubble 1640-1900. Inside a scene, give every element its own vertical slot and leave 24 px or more between text boxes. Two elements may never share a `top` unless one is hidden first (Reels 44: the "OPINI" badge was placed at the same top as the "makin parah" pill).

**Bubble rules.** Show it during explanation scenes only. **Hide it over any stretch where the speaker looks down or away** (S16 checks gaze); fade 8 frames. Reels 44 hid it for "Gimana menurut kalian" because the only take was spoken looking down.

**Cue rules.** Search the trigger word only inside its own piece; always give a fallback; never trigger on a word in a silent card. Graphics start within 0.3 s of their word.

**Gate.** `tsc --noEmit` clean; S16 passes.

### S13. Audio mix

| Track | Level | Rules |
| --- | --- | --- |
| Voice | -16 LUFS (master) | 2-frame fade in/out at every cut |
| Music | 0.3 | CC0 only, licence in CREDITS; x1.5 over silent cards (6-frame ramps); 0.5 s fade-in, 2.5 s fade-out; voice 12 dB or more above music during speech |
| SFX | 0.55 (per-effect 0.5-1.0) | whoosh at each scene start (-4 frames), pop on key words (-2), click on locks/stamps, tick on bars/counters, rise into reveals and the poster (-8 to -16), ding on results; never louder than the voice; 30 or more per Reel (Reels 44 has 51) |

Real track: "Kuia" by cinameng, OpenGameArt, CC0. Real SFX: synthesised tones and filtered noise (no copyright).

### S14. End card

Poster image unchanged (no crop or recolour), the QR must still decode to the same link, silent 3.0-3.5 s, handle under it, music lifted and fading out.

### S15. Cover (thumbnail)

**Do.**
1. Sample candidate frames at 3 per second across the hook and early explanation (master time).
2. For each, crop the face region (600 x 600 around the face, scaled to 400) and put them on a sheet. **Judge from the crops, not from full frames**: at full-frame thumbnail size, closed eyes and glare on glasses are invisible.
3. Reject: eyes closed or half-closed, eyes hidden by glare, looking down or away, mouth mid-blink or mid-yawn. Prefer: both eyes open, looking at the camera.
4. Fill the cover data (see `reference/remotion/src/thumbs/data.ts` for Reels 44): kicker, top line, hook word big (from the list), second big line, two pills, three icons, source tag, title. Any number on the cover must be a sourced number from the video.
5. Render it and look at it full size. **Gate:** nothing overflows the frame, no pill or tag wraps over another line, key content inside y 285-1635.

**Traps.** Reels 44's first cover had both pills running off the frame and the source tag wrapping into the title; shortening the text fixed it. Measure text, do not trust it to fit.

### S16. Stills self-review (Editor agent, after every scene change)

**Frames to render** (scale 0.4, `render_stills`):
- every scene: start + 12, middle, end - 4;
- **every boundary** between two pieces: -6, -2, +2, +6 frames (catches the camera flash and half-faded overlaps);
- every cue: +6 frames after the cue;
- the bubble in each piece where it is shown, at 3 points (gaze check);
- the poster, the cover.

Put 6-8 frames per row on contact sheets labelled with the frame number, look at each sheet, and write `review/review.json` with one row per problem: frame, element, problem, fix.

**Checklist for every sheet.**
- Overlapping text, text cut off at a frame edge, text wrapping where it should not.
- A stray mark (an empty dashed line drew a dot in Reels 42).
- Raw camera visible where a graphic should be.
- Face in bubble or full frame: eyes open, not looking down, not mid-gesture.
- Subtitle words match the voice at that time (compare with `words.json`).
- Every fact scene has its source tag; OPINI and ilustrasi tags present where the PRD says.
- Nothing inside the subtitle band (1455-1600) or the bubble area except subtitles and bubble.

Fix, re-render only the affected frames, look again. **Gate:** zero open problems. Claude's real loop found and fixed: a label over a note, a stamp over a pill, a meter label over two captions, a badge over a pill, a too-small diagram, and the camera flash at two boundaries.

### S17. Preview, fixes, final, delivery

1. **Preview**: `remotion render <Comp> out/preview.mp4 --scale=0.5 --concurrency=2`; save it with a time stamp in the name (players cache old files with the same name).
2. The user reports problems by timestamp. Map the output time to the piece and scene (`PLACED`), find the cause (look at the frames and the level curve there), fix, then re-run **S9 and S16** before the next preview. Reels 44 example: "tanpa twice at 39 s" was traced to the cut list (S9 rate check now catches it); "crop when I look down at 46 s" was the camera flash between graphics plus a looking-down take in the bubble.
3. **Final**: full scale from `master.mp4`, only after the user approves the preview.
4. **Delivery check**: after copying any file to the user's folder, compare hashes (md5) of source and copy, wait 2-3 s and compare again. On Claude's bridge the first copy once delivered the **previous** file version because the new one had not finished syncing.
5. Write `CREDITS.txt`: music + licence, SFX origin, poster owner, every source with its date, every OPINI / ilustrasi decision, and anything that could not be verified.

---

## 7. Data contracts

```jsonc
// work/sync.json
{"offset": 8.476, "coarse": 8.48, "coarse_peak": 0.965, "good_points": 4, "spread_s": 0.0035,
 "drift_s_per_min": 0.002, "checks": [{"t": 34.36, "offset": 8.4747, "peak": 0.289}], "ok": true}

// work/spans_coarse.json   (recorder seconds)
[[1.04, 1.82], [2.29, 5.30], ...]

// work/joined-map.json
[{"i": 0, "rec_start": 0.54, "rec_end": 2.17, "speech_start": 1.04, "speech_end": 1.82, "j_start": 0.8, "j_end": 2.43}]

// work/takes.json   (output order; gaps are silent cards)
[{"kind": "seg", "id": "hook", "line": 1, "from": 15.35, "to": 23.39, "text": "gedung data center AI itu sangat cepat, ..."},
 {"kind": "gap", "id": "clip", "seconds": 2.8, "note": "drawn card (replaces the source clip)"}]

// work/pieces.json   (input to align: sub-phrases between pauses, exact spoken text)
[{"text": "Tanpa modernisasi jaringan transmisi daya,", "from": 118.81, "to": 122.05}]

// remotion/public/words.json   (output of align; @remotion/captions Caption[])
[{"text": " Tanpa", "startMs": 118930, "endMs": 119320, "timestampMs": null, "confidence": null}]

// report/gates.json
{"S3": {"ok": true, "offset": 8.476}, "S9": {"cutcheck": "ok", "ratecheck_flags": 0, "relisten_wer": 0.03}, "S16": {"open_problems": 0}}
```

---

## 8. Agent prompts

See `prompts/discussion-agent.md`, `prompts/editor-agent.md` and `prompts/channel-profile.json`. They encode sections 1, 5, 6 and 9 as rules the agents must follow, with the PRD template and the review checklist.

---

## 9. Failure catalogue (real problems, how to catch them, how to fix them)

| # | Symptom the user saw (or would see) | Root cause | Caught by | Fix |
| --- | --- | --- | --- | --- |
| F1 | A word said twice ("tanpa ... tanpa", Reels 44, 39 s) | A false-start piece and the full retake both kept; the retake's text assumed to start later | S9 rate check (1.91x median) | Drop the false start; re-align |
| F2 | Raw camera flashes between two graphics (Reels 44, 39 s and 47 s) | Each Panel fades out before the next fades in; the video layer shows through | S16 boundary frames | One continuous backdrop under all graphics |
| F3 | Speaker looks down in the bubble (Reels 44, "Gimana menurut kalian") | The only take was spoken looking down | S16 gaze frames | Hide the bubble for that piece; or another take; or ask for a re-record |
| F4 | Text on top of text ("OPINI" over "makin parah"; label over note; stamp over pill; meter label over captions) | Two elements given the same or close `top` | S16 sheets | Slot plan per scene, 24 px gaps |
| F5 | Stray dot in a graphic (Reels 42) | Empty dashed SVG line | S16 sheets | Skip empty paths |
| F6 | A number wraps to two lines ("hingga 1.200 MW") | Text width not checked | S16 sheets | Shorter text or smaller size, `white-space: nowrap` where needed |
| F7 | Cover pills run off the frame; tag wraps into title (Reels 44 cover) | Long text | S15 full-size look | Shorter text |
| F8 | Subtitles late by 0.3-0.5 s | Whisper word times used directly | S11 gate | `emkit.align` times only |
| F9 | First word missing or wrong ("Bung" for "Bikin") | Whisper first-word drop after silence | S7 lead-in, two models | 0.5 s lead-in; by-ear list |
| F10 | Words from the next piece in a piece's text | Joined-run bleed | S7 two-pass | Re-listen the piece alone (S9.3) |
| F11 | Whisper writes the script, not the speech | Script given as the prompt | Prompt rule | Word list only |
| F12 | Echo or roomy voice | Camera sound mixed with recorder | S4 | `-map 1:a:0` only |
| F13 | Video sideways or stuttering | No rotation or fps conversion | S1, S4 | `transpose`, `fps=30` |
| F14 | Blurry final | Proxy used at render | S4 trap | `videoSrc()` switch |
| F15 | 16:9 project for a Reel | App default | S1 gate | Set 1080 x 1920 from the brief |
| F16 | Truncated or 48-byte files | Background process killed | Tool rule | Foreground only; verify size and duration |
| F17 | User got an old version of a file | Copy raced the file sync | S17.4 | Hash check, wait, re-check |
| F18 | Hook missing from the listening run (Reels 46) | Span filter skipped the first 4 s / strict threshold | S5 traps | Coarse mode, no start filter |
| F19 | Unverifiable claim on screen ("tiga perempat ... dari pemerintah") | Script line ran ahead of the evidence | S10 | Card shows the sourced figure; PRD offers a re-record |
| F20 | Fake "screenshot" of a YouTube video | Clip not downloadable | S10.4 | Drawn card labelled ilustrasi |
| F21 | A secondary source shown as primary (METR figures read via Wikipedia, Reels 46) | Did not open the primary page or it lacked the numbers | S10.2 | Label "perkiraan" / "via"; say so in the PRD |
| F22 | Good cuts flagged as noisy | Fixed -43 dB threshold in a noisier room | S9.1 | Floor-relative grading |
| F23 | Sleepy or looking-down cover face | Picked from small full frames | S15 | Judge from face crops |
| F24 | Handle differs between Reels | Two handles in the user's notes | Profile | One value in the profile, set by the user |
| F25 | Over 60 s | Outro asks and pauses kept | S8 budget | Drop order in S8.6 |

---

## 10. Acceptance

A build is done when:
1. `python tests/test_emkit.py <emkit dir>` prints ALL PASS on the Reels 44 and 46 test audio (or the app's port reproduces the same numbers: sync 3.938 +-0.01 s and 8.476 +-0.01 s; aligner 102 words at 0 ms error; rate check flags the 118.81 s piece at about 1.9x and stays quiet on the fixed cut; 24 coarse phrases for Reels 46; cut check passes the approved cuts and catches a cut inside speech).
2. A blind Reels 42 rebuild scores 90 or more in the QA PRD with no blocker failed, and a second Reel (Reels 40 or 44) scores 80 or more without further tuning.
3. These extra checks pass on both runs (add them to the QA PRD as A25-A28):

| ID | Check | Pass |
| --- | --- | --- |
| A25 | No hidden repeats | S9 rate check: no piece above 1.4x or below 0.7x the median; no word said twice in the output (per-piece re-listen) |
| A26 | No camera flash | No raw camera visible at any graphic-to-graphic boundary (frames -6 to +6) |
| A27 | Gaze | No looking-down or closed-eye face in the bubble or full frame for more than 0.3 s |
| A28 | Layout | Zero overlapping or cut-off text in the S16 frame set and on the cover |

---

## 11. Build order for Opus

Build in this order; each milestone ends with its test passing. Do not hard-code any Reel's answers.

| # | Milestone | Done when |
| --- | --- | --- |
| M1 | Bundle the toolkit: Python + emkit, ffmpeg, whisper.cpp + medium/small models, Node + Remotion; one `doctor` command that checks them | `doctor` green on a clean Windows 11 machine |
| M2 | Project folder + channel profile + stage gates (`report/gates.json`) | A new project from a Reels brief opens 9:16 30 fps and shows the stage list |
| M3 | S1-S4: probe, orient (vision), extract, sync, master + proxy | Reels 44 kit: offset 3.938 +-0.01, master 1080x1920 30 fps, -16 +-1 LUFS |
| M4 | S5-S7: phrases, retakes, listening file, Whisper runs, map back | Reels 46: 24 coarse phrases; transcripts for all of them |
| M5 | S8-S9: take-picking prompt + all four gates | Reels 44: the approved cut list (11 pieces, `golden.json`), rate check catches the buggy list |
| M6 | S10: evidence engine + PRD template + Checkpoint 1 | The Reels 44 PRD table has every number with a dated, opened source |
| M7 | S11-S14: words, Remotion project generation from `reference/remotion`, audio, end card | Reels 44 renders; subtitles match `reels44-words.json`; 30+ SFX on their words |
| M8 | S16 stills review loop with vision | Re-introduce F2, F4, F5, F6: each is found and fixed without help |
| M9 | S15 cover with face crops | Rejects a closed-eye frame; cover passes A28 |
| M10 | S17 preview, timestamp feedback, final, verified delivery, CREDITS | Reels 42 blind rebuild through the QA PRD: 90+ |

---

## 12. Things that are still open (decide before selling)

1. **Handle** for the channel profile (@septianusanggaw or @septianusangga.id).
2. **Licensing**: ship only CC0 music and self-made SFX; the poster and any source clip belong to the user.
3. **Whisper on CPU-only laptops**: medium on a 2-minute file took 3-6 minutes on the test laptop; offer "small" as a fast mode but keep the two-model rule for unclear pieces.
4. **Face tracking in the bubble**: Claude used one fixed face position per Reel (the speaker sat still). A speaker who moves needs per-piece positions (the `face` field already exists in `edit.ts`) or automatic face detection.
5. **Gaze detection**: Claude judged gaze by looking. An automatic detector (face landmarks) would make A27 cheaper, but must be checked against the vision judgement on real Reels before it replaces it.

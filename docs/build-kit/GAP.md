# GAP.md: Expertmotion vs the build kit (SPEC v1.0, 3 Nov 2026)

| Status | Owner | Last updated | Depends on | Used by | ID range |
| --- | --- | --- | --- | --- | --- |
| Draft for the Operator | Claude (Opus 5.5) | 2026-11-03 | `docs/build-kit/SPEC.md`, ADR-001/002/039/041, process.md Entry 38 | the build of M1–M10 | — |

Measured on this Windows PC on 2026-11-03 with the kit's own data (`tests/data`):

| Check (golden) | Reference `emkit.py` | Expertmotion today (`packages/models/src/analysis`) |
| --- | --- | --- |
| Sync Reels 44 (3.938 ±0.010 s) | 3.936 s, PASS | 3.929 s (9 ms off: inside tolerance by 1 ms; different refine method) |
| Sync Reels 46 (8.476 ±0.010 s) | 8.476 s, PASS | 8.474 s |
| Coarse phrases Reels 46 (24 ±2) | 24, PASS | 22 (only the "strict" threshold 0.35 exists → F18: quiet sentence starts missed) |
| Aligner vs approved `reels44-words.json` (≤ 15 ms) | 102 words, 0 ms, PASS | not comparable: a different syllable-nuclei method; Entry 38 measured max 937 ms on Reels 42 |
| Rate check catches the double "tanpa" (≈1.9×) | 1.91×, PASS | **missing** (F1 cannot be caught) |
| Cut check, floor-relative | PASS (floor −47.6 dB) | fixed −43 dB (`takes.ts` `quietDb`) → F22 |

`python test_emkit.py` printed ALL PASS here (Python 3.12 venv with numpy, scipy, librosa; 7 s).

## 1. One architectural difference that changes the plan

The kit's Editor agent **writes Remotion code per Reel** (`reelNN/edit.ts`, `cues.ts`, `graphics.tsx`). Expertmotion deliberately does not do that (**ADR-001**: no runtime code generation; validation would be impossible, and Remotion's licence does not allow end users to bring their own Remotion code into a sold product). The Editor agent instead writes a **VideoSpec** that the deterministic composer (`packages/agents/src/auto-motion-reels.ts`, ADR-039 / ADR-041) turns into Composition Model operations, rendered by the bundled `ExpertmotionTimeline`.

So the kit's S12 rules are built **into the composer and the presets**, not into generated code: the cut list, cue anchoring, layer order, continuous backdrop, layout slots, bubble rules, zoom cycles and SFX rules become composer behaviour that every Reel gets. The kit itself says the drawing may differ; timing, words, structure and evidence may not. **Decision needed (Q2).**

## 2. Stages S0–S17

| Stage | Expertmotion now (file, function) | Missing vs SPEC | Milestone |
| --- | --- | --- | --- |
| S0 intake | `splitScriptLines` (`analysis/takes.ts`); PRD-first flow in prompt set 1.9.x (P-1); channel profile setting (`channelProfile`) | requirement → stage table in the PRD; roles per line | M2, M6 |
| S1 probe + orient | `probe.ts`; `suggestRotation` heuristic + 4-thumbnail confirmation (R-148, `footage-prep.ts`) | the vision model judges the two rotations (heuristic stays as a hint); a 9:16 project is forced from the brief (F15) | M3 |
| S2 extract | ffmpeg 16 kHz in `footage-prep.ts` | — (foreground, verified) | — |
| S3 sync | `syncOffset` (`analysis/sync.ts`): z-scored dB envelopes, 5 refine points on 1 ms envelopes | emkit method: band-pass 250–3000 Hz waveform refine at 6 windows, peak ≥ 0.2, spread ≤ 5 ms, drift, `ok` gate + stop | M3 |
| S4 master + proxy | one ffmpeg pass in `footage-prep.ts` (`voiceCleanFilter`, two-pass loudnorm −16 LUFS) | exact kit chain (eq width 1.2 oct, `afftdn=nr=12:nf=-50:tn=1`, agate knee 4); **720p proxy** + preview-uses-proxy / render-uses-master; lip-sync spot check | M3 |
| S5 phrases | `findPhrases` strict only (0.35 / 250 ms / 500 ms) | coarse (0.15 / 0.45 s / 0.4 s, smooth 5) and fine (0.20 / 0.22 s / 0.3 s, smooth 3) modes | M4 |
| S6 retakes | `groupTakes` by script word matching (`takes.ts`) | MFCC-DTW opening similarity (20 MFCC, band 0.25, hub-corrected, S < −0.6) as a hint | M4 |
| S7 listening | `joinPlan` / `mapJoinedWords` (2 s gaps, NAMES-ONLY prompt) with whisper small (`whisper-small-q5`, medium pinned) | kit spans (0.5 s lead-in, 0.35 s tail, 0.8 s gaps, 0.8 s lead); medium by default; second pass medium + small on unclear pieces; disagreement → by-ear list; `-mc 0` | M4 |
| S8 take picking | deterministic `pickTakes` (last clean take, budget rule, edges ±200 ms to the quietest window) | the **LLM** picks from a measured table (kit rule), tools verify; length budget incl. cards; edges from fine spans 0.12 / 0.15 s | M5 |
| S9 edit gates | partial: quiet-edge check at −43 dB | floor-relative `cutcheck`, `align` + `ratecheck` (F1), per-piece re-listen (WER), `by-ear.md`; re-run after every cut change | M5 |
| S10 fact-check + PRD | `web_search` / `web_fetch` with citations (FR-216…218), source tags, OPINI / ilustrasi tones, PRD approval card | verdict table with publisher / publication date / checked date per number; YouTube clip → drawn "ilustrasi" card rule; checkpoint gate in `gates.json` | M6 |
| S11 subtitles | `timeWordsBySyllables` (nuclei + guide), karaoke pages ≤ 3 words | **emkit `align`** (syllable-proportional inside voiced ranges, overrides table) as the only source of word times; pages ≤ 900 ms, 68 px Poppins at y 1455, safe / danger colours | M7 |
| S12 scenes | `composeReels`: muted clips + one voice layer per scene, bubble 260 u ring #FFD43B at 1640, zoom A/B + pops, `findSaidIndex` cues, quality gate (safe area, overlaps) | continuous backdrop under consecutive graphics (F2); cue search only inside its own piece + fallback + ≤ 0.3 s; 4-level zoom cycle; graphic push-in 1.00→1.05 + 0.05 snaps; slot plan with 24 u gaps (F4); bubble hide on gaze (F3); no text in 1455–1900 except subtitles / bubble | M7, M8 |
| S13 audio | music 0.3 ×1.5 over silent scenes, fades 500 / 2500; SFX 6 kinds synthesised, ≤ 4 frames before their word, 51 on Reels 42 | voice ≥ 12 dB above music check; per-kind leads (whoosh −4, pop −2, rise −8…−16); ≥ 30 effects gate | M7 |
| S14 end card | poster unchanged (grey-correlation check), handle under it, 3.5 s | QR decode check; 3.0–3.5 s | M7 |
| S15 cover | `composeCover`, cover frame = middle of the hook's last word, `cover.render` | face-crop sheet at 3 fps over the hook; vision judgement (eyes open, no glare, not looking down); overflow check y 285–1635 | M9 |
| S16 stills review | `composition.frames` tool (agents see 4–6 frames), `R-149` contact sheet | the kit frame set (scene start+12 / middle / end−4, boundaries −6/−2/+2/+6, cue+6, bubble ×3, poster, cover) as labelled sheets; `review.json` loop until zero open rows | M8 |
| S17 preview / final / delivery | Siapkan / Pratinjau / Final buttons; CREDITS.txt; typed timestamps → playhead | timestamp → piece / scene mapping for the fix loop; re-run S9 + S16 after every fix; hash-verified delivery (md5 twice); time-stamped preview names | M10 |

## 3. Tools in SPEC §4

Have (as agent tools / service routes): probe, extract, sync, phrases (strict), listening file, transcribe, frames (`media.frames`, `composition.frames`), render (preview / final), cover render, web_search / web_fetch, CREDITS. **Add**: `retakes`, `transcribe_pieces` (0.5 s lead-in), `align` (emkit), `cutcheck` (floor-relative), `ratecheck`, `level_curve`, `render_stills` (kit frame set → sheet), `deliver` (hash check), `gates` (`report/gates.json`). `typecheck` is not needed (no generated code, see §1).

## 4. Build plan (in the kit's order, each milestone ends with its test output)

| # | Expertmotion work | Done when |
| --- | --- | --- |
| M1 | emkit in the app (see Q1) + `doctor` check (ffmpeg, whisper, models, Chrome) | `doctor` green on this PC; golden tests green in `npm test` |
| M2 | **done**: 9:16 / 30 fps Reels projects and the channel profile (ADR-039); the kit's JSON profile imports (.json); the gates + by-ear list are stored with the analysis and written as `<video>-QA.json` beside every render of a project with an analysis (the kit's `report/gates.json`) | `footage-prep.test.ts` (gate + QA report assertions) |
| M3 | sync (emkit), master chain, 720p proxy, vision orientation | Reels 44 kit: 3.938 ±0.010, master 1080×1920 30 fps, −16 ±1 LUFS |
| M4 | **done**: coarse / fine phrases (edges from fine spans), 0.5 s lead-in listening pieces, retakes tool, **second listening pass** (unclear cuts heard alone by another installed whisper size; disagreements on the by-ear list) | emkit tests; Reels 46 24 coarse phrases; `footage-prep.test.ts` second-pass test |
| M5 | LLM take picking on the measured table + cutcheck / align / ratecheck / re-listen gates | Reels 44 approved cut list reproduced; rate check flags the buggy list |
| M6 | **done**: prompt rules (opened and dated sources, verdict table, ilustrasi card, Indonesia rule) + a deterministic composer gate: a number on screen without a source block, `scene.source` or an OPINI / ilustrasi tag is a `number-without-source` warn risk | `reels-composer.test.ts` |
| M7 | **done**: four-level zoom cycle, bubble `hide` / `hideMs` (F3), **`Clip.graphicsZoom`** push-in 1.00 → 1.05 with +0.05 snaps on key numbers for every graphic of an explain scene (video overlays excluded; ADR-042); already there: one voice layer per cut with 2-frame fades, cue words inside their own cut with fallback, solid backdrop under explain graphics (F2 cannot happen), safe area 110–1250, music 0.3 ×1.5, SFX on words | `reels-composer.test.ts`, `graphics-zoom.test.ts` (model + engine), engine render test, real render smoke |
| M8 | **done** (tooling + rules): `composition.frames {review: scenes | boundaries}` computes the kit frame set (paged); the Editor's look-and-fix loop uses it (prompt 1.10.0); the "F2/F4/F5/F6 found without help" check needs a live vision model (provider key) | `preview-frames.test.ts` |
| M9 | **done** (tooling + rules): `media.frames {face: true}` = 400 px face crops at 3 / s over the hook; the eyes-open judgement is the vision model's (prompt), proven live once a provider key is set | `footage-prep.test.ts` |
| M10 | **done**: preview / final buttons, CREDITS.txt, timestamp → playhead, the Editor's timestamp fix loop (prompt), **verified delivery**: a finished file moved across drives is a copy trusted only when its SHA-256 equals the source's, checked twice (EM-3204 otherwise) | `move-file.test.ts` |

The real Reels 42 / 44 / 46 camera + recorder files are needed for M3, M5, M7–M10 end to end (the kit only holds 16 kHz audio). The QA PRD artifact link in the kit could not be opened from this account (not shared); Entry 38's `poc/e2e/reels42.mjs` already scores A1–A24.

## 5. Questions for the Operator

- **Q1 emkit: bundle Python or port to TypeScript?** The kit prefers bundling `emkit.py`. Recommendation: **port to TypeScript** inside `packages/models/src/analysis` and prove it against the same golden numbers plus parity fixtures produced by the reference `emkit.py` (sync, phrases, align word by word, cutcheck, ratecheck). Reason: no Python + numpy / scipy / librosa runtime (≈ 300 MB, a second interpreter to sign and patch) in the Windows installer; the Service is TypeScript and already runs every other measurement.
- **Q2 composer instead of generated Remotion code** (see §1). Recommendation: yes (ADR-001 and the Remotion licence).
- **Q3 handle** in the channel profile: `@septianusanggaw` or `@septianusangga.id`.
- **Q4 real Reels files**: where are the Reels 42 / 44 / 46 camera + recorder files for the end-to-end milestones?

## 6. Decisions and status (2026-11-03 / 04)

Operator answers: **Q1** port to TypeScript (done, exact parity); **Q2** composer, not generated code; **Q3** the handle is a per-Creator channel-profile value (Expertmotion is sold to many creators); the Experthinker sample profile uses `@septianusanggaw` (the posters of Reels 18–46); **Q4** the raw Reels files will be placed in `Feature\reels-raw`.

| # | Status | Evidence |
| --- | --- | --- |
| M1 | **done** (toolkit): `packages/models/src/analysis/emkit.ts` + `emkit-retakes.ts`; ffmpeg / whisper / Chrome are already bundled and checked by the Service | `emkit-golden.test.ts` 13/13: test_emkit.py's checks + exact parity with `tests/parity.json` / `parity-retakes.json` (every sync window, every phrase of 3 modes, 102 words, every cut edge, the listening map, MFCC / DTW groups) |
| M2 | **done**: 9:16 / 30 fps Reels projects and the channel profile (ADR-039); the kit's JSON profile imports (.json); the gates + by-ear list are stored with the analysis and written as `<video>-QA.json` beside every render of a project with an analysis (the kit's `report/gates.json`) | `footage-prep.test.ts` (gate + QA report assertions) |
| M3 | **done** in the prep: emkit sync + gate (EM-1500), the kit's voice chain, audio from the ORIGINAL file (the playable AAC copy shifted times by ~25 ms) | `footage-prep.test.ts`, `measure-tools.test.ts`; Reels 44 offset from the real file pending (Q4) |
| M4 | **done**: coarse / fine phrases (edges from fine spans), 0.5 s lead-in listening pieces, retakes tool, **second listening pass** (unclear cuts heard alone by another installed whisper size; disagreements on the by-ear list) | emkit tests; Reels 46 24 coarse phrases; `footage-prep.test.ts` second-pass test |
| M5 | **done** for the gates: `media.align` (+ ratecheck), `media.cutcheck`, `media.levels`, `media.retakes` for both agents; the prep runs cutcheck + align + ratecheck on its own cuts; the LLM picks / fixes takes from the measured table (prompt 1.10.0) | `measure-tools.test.ts`: Reels 44 words ≤ 15 ms, the buggy list flagged at 1.91×, cut inside speech caught |
| M6 | **done**: prompt rules (opened and dated sources, verdict table, ilustrasi card, Indonesia rule) + a deterministic composer gate: a number on screen without a source block, `scene.source` or an OPINI / ilustrasi tag is a `number-without-source` warn risk | `reels-composer.test.ts` |
| M7 | **done**: four-level zoom cycle, bubble `hide` / `hideMs` (F3), **`Clip.graphicsZoom`** push-in 1.00 → 1.05 with +0.05 snaps on key numbers for every graphic of an explain scene (video overlays excluded; ADR-042); already there: one voice layer per cut with 2-frame fades, cue words inside their own cut with fallback, solid backdrop under explain graphics (F2 cannot happen), safe area 110–1250, music 0.3 ×1.5, SFX on words | `reels-composer.test.ts`, `graphics-zoom.test.ts` (model + engine), engine render test, real render smoke |
| M8 | **done** (tooling + rules): `composition.frames {review: scenes | boundaries}` computes the kit frame set (paged); the Editor's look-and-fix loop uses it (prompt 1.10.0); the "F2/F4/F5/F6 found without help" check needs a live vision model (provider key) | `preview-frames.test.ts` |
| M9 | **done** (tooling + rules): `media.frames {face: true}` = 400 px face crops at 3 / s over the hook; the eyes-open judgement is the vision model's (prompt), proven live once a provider key is set | `footage-prep.test.ts` |
| M10 | **done**: preview / final buttons, CREDITS.txt, timestamp → playhead, the Editor's timestamp fix loop (prompt), **verified delivery**: a finished file moved across drives is a copy trusted only when its SHA-256 equals the source's, checked twice (EM-3204 otherwise) | `move-file.test.ts` |

Verified on 2026-11-04: full suite 1547 passed / 23 skipped / 0 failed (media tests now run on Windows), UI 423, real render smoke 3/3 (including a push-in scene), installer `Installer\Expertmotion-Setup-2026-11-04-buildkit-win.exe` smoke-tested to "engine browser warm".

The only open item needs Operator input — before the blind Reels 42 rebuild (acceptance §10.2): the raw Reels 42 / 44 / 46 files (Q4), a provider key on this PC for a live agent run, and the QA PRD text (the artifact link is not shared with this account).

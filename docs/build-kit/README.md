# Expertmotion build kit

Everything Claude used to make Reels 22-46 at the quality you approved, written so that Claude Opus can build the same features into Expertmotion.

## What is inside

| Path | What it is | Who reads it |
| --- | --- | --- |
| `SPEC.md` | The full build spec: the pipeline stage by stage with exact numbers, the checks that must pass, 25 real mistakes and how to catch them, acceptance tests, build order (M1-M10) | Opus, you |
| `prompts/opus-build-prompt.md` | The prompt you paste to Opus | you |
| `prompts/discussion-agent.md` | System prompt for Expertmotion's Discussion agent (analysis, takes, fact-check, PRD) | the app |
| `prompts/editor-agent.md` | System prompt for Expertmotion's Editor agent (Remotion build, stills review, fixes) | the app |
| `prompts/channel-profile.json` | Your standing rules (format, layout, evidence, audio, cover). **Set the handle first** | the app |
| `reference/emkit/emkit.py` | Python toolkit: sync, phrases, retakes, listening file, subtitle alignment, cut and speech-rate checks | the app |
| `tests/test_emkit.py`, `tests/golden.json`, `tests/data/` | Golden tests on your real Reels 44 and 46 recordings | Opus |
| `reference/remotion/` | The approved Reels 44 composition and helpers (reference, not a project you can build on its own) | Opus |
| `reference/pipeline-scripts/` | The real Ubuntu scripts: master video, Whisper runs, install, preview, final | Opus |

## How to use it

1. Copy this folder into your Expertmotion code folder as `docs/build-kit/`.
2. Open `prompts/channel-profile.json` and set `"handle"` to the one you want (@septianusanggaw or @septianusangga.id).
3. Open Opus (Claude Code) in the Expertmotion folder and paste `prompts/opus-build-prompt.md`.
4. Opus first writes `GAP.md` (what Expertmotion has vs. what the spec needs). Read it, answer its questions.
5. Opus builds milestone by milestone and shows a test result after each one.
6. When M10 is done, run the QA PRD (Fable) for the blind Reels 42 rebuild.

## Run the golden tests yourself

In the Ubuntu window:
```
cd "<the kit folder>/tests/data" && python3 ../test_emkit.py ../../reference/emkit
```
Needs python3 with numpy, scipy and librosa. On 3 Nov 2026 every check printed PASS: sync, subtitle alignment (102 words, 0 ms difference), the speech-rate check that catches the Reels 44 "tanpa tanpa" bug, the Reels 46 phrase count, and the cut-silence check.

## What this kit cannot promise

- The drawings will not be identical to Claude's; the spec fixes timing, words, structure, evidence and the checks, not the art.
- The quality comes from the **look-and-check loops** (SPEC S9, S15, S16). If the app skips them to save time or money, the quality drops back to where it is today.
- Gaze and overlap checks are done by the model looking at images. Automatic detectors are listed as open items (SPEC section 12).

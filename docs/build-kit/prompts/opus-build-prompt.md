# Prompt to give Claude Opus (the builder)

Open the Expertmotion code folder in Claude Code (or your Opus session), copy the whole `expertmotion-build-kit` folder into it as `docs/build-kit/`, then paste the prompt below.

---

You are building features in Expertmotion, a Windows app that lets a non-programmer make Reels with Remotion and an LLM. The goal: Expertmotion's videos must match the quality of the Reels Claude made by hand for this creator (Reels 22-46). The kit in `docs/build-kit/` holds everything Claude used.

Read these in full before you write any code:
1. `docs/build-kit/SPEC.md`: the pipeline, exact numbers, gates, failure catalogue, acceptance and build order.
2. `docs/build-kit/reference/emkit/emkit.py` and `docs/build-kit/tests/`: the measuring toolkit and its golden tests on real recordings.
3. `docs/build-kit/reference/remotion/src/`: the approved Reels 44 composition (edit.ts, cues.ts, graphics.tsx, Reels44.tsx and helpers).
4. `docs/build-kit/prompts/`: the two agent system prompts and the channel profile.
5. The QA PRD (https://claude.ai/artifact/5MGxGAQKME2NDAToVDAJpa; ask the user for a copy if you cannot open it), for scoring.

Then work in this order:
1. **Map the codebase.** Write `docs/build-kit/GAP.md`: for every SPEC stage S0-S17 and every tool in SPEC section 4, say what Expertmotion has now (file, function), what is missing, and which milestone (M1-M10) adds it. Show it to the user before building.
2. **Build milestone by milestone** (SPEC section 11). For each milestone:
   - write the test first, from the "Done when" column and `tests/golden.json`;
   - implement; prefer bundling `emkit.py` as-is (Python embedded in the app) over rewriting it; if you port it, the port must pass `tests/test_emkit.py`'s numbers exactly;
   - run the test; show the output; commit with a message naming the milestone.
3. **Agents.** Install `prompts/discussion-agent.md` and `prompts/editor-agent.md` as the agents' system prompts and load `prompts/channel-profile.json` into both. Expose every tool in SPEC section 4 to them as function calls that return JSON or images. Give them image input.
4. **Never hard-code a Reel's answers** (offsets, cut times, words) in the app. Golden numbers live only in tests.
5. **Ask the user** before changing anything in the profile that SPEC section 12 lists as open (the handle first).

Rules for you:
- Do not mark a milestone done without its test output.
- Every time-related value in the app must come from a tool, never from an LLM response.
- Keep everything that runs ffmpeg, Whisper or rendering in the foreground of its worker, and verify output files (size, duration, hash) before reporting success.
- When something in the SPEC is unclear or conflicts with the codebase, write the question in GAP.md and ask; do not guess.

Report after each milestone: what changed (files), the test output, what is next.

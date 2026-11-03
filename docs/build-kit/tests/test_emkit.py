#!/usr/bin/env python3
"""Golden tests for emkit, built from the real Reels 44 and 46 recordings.

Run from a folder that holds a44.wav, v44.wav, reels44-words.json (the approved subtitle file)
and, optionally, a46.wav, v46.wav:
    python test_emkit.py /path/to/emkit_dir

Every Expertmotion port of emkit must pass the same numbers (see golden.json)."""
import json
import os
import sys

sys.path.insert(0, sys.argv[1] if len(sys.argv) > 1 else ".")
import emkit as em  # noqa: E402

G = json.load(open(os.path.join(os.path.dirname(os.path.abspath(__file__)), "golden.json")))
ok_all = True


def check(name, cond, detail=""):
    global ok_all
    ok_all &= bool(cond)
    print(("PASS " if cond else "FAIL ") + name + (" | " + str(detail) if detail else ""))


a44, v44 = em.load_wav("a44.wav"), em.load_wav("v44.wav")

# 1. sync
s = em.sync(a44, v44)
check("sync Reels 44", abs(s["offset"] - G["reels44"]["offset"]) <= 0.01 and s["ok"], s)

# 2. subtitle aligner reproduces the approved words file
pieces = G["reels44"]["align_pieces_final"]
words, rep = em.align(a44, pieces, overrides=G["reels44"]["syllable_overrides"])
ref = json.load(open("reels44-words.json"))
same_text = [w["text"].strip() for w in words] == [w["text"].strip() for w in ref]
max_err = max(abs(w["startMs"] - r["startMs"]) for w, r in zip(words, ref)) if same_text else None
check("align reproduces reels44-words.json", same_text and max_err <= 15, f"{len(words)} words, max start error {max_err} ms")

# 3. the rate check catches the double "tanpa" that reached the first Reels 44 preview
_, rep_old = em.align(a44, G["reels44"]["align_pieces_buggy"], overrides=G["reels44"]["syllable_overrides"])
flags = em.ratecheck(rep_old)
caught = any(abs(f["from"] - 118.81) < 0.01 for f in flags)
check("ratecheck flags the hidden repeat (118.81 piece)", caught, [(f["from"], f["text"], f["ratio_to_median"]) for f in flags])
check("ratecheck is quiet on the fixed cut", not any(abs(f["from"] - 118.81) < 0.01 for f in em.ratecheck(rep)),
      [(f["from"], f["ratio_to_median"]) for f in em.ratecheck(rep)])

# 4. phrase finder counts (coarse mode, the listening file of Reels 46 used 24)
if os.path.exists("a46.wav"):
    a46, v46 = em.load_wav("a46.wav"), em.load_wav("v46.wav")
    s46 = em.sync(a46, v46)
    check("sync Reels 46", abs(s46["offset"] - G["reels46"]["offset"]) <= 0.01, s46)
    n = len(em.phrases(a46, "coarse"))
    check("phrases Reels 46 coarse", abs(n - G["reels46"]["coarse_phrases"]) <= 2, n)

# 5. cut check on the approved Reels 44 cut list
cc = em.cutcheck(a44, G["reels44"]["cuts_final"])
allowed = G["reels44"]["cutcheck_speech_edges_allowed"]
bad = [c for c in cc if (c["start"] == "speech") or (c["end"] == "speech" and c["to"] not in allowed)]
check("cutcheck Reels 44 (no clipped syllables except the planned one)", not bad,
      [(c["from"], c["to"], c["before_db"], c["after_db"], c["start"], c["end"]) for c in cc])
# a cut placed inside a word must be caught
mid = em.cutcheck(a44, [{"id": "bad", "from": 16.0, "to": 17.0}])[0]
check("cutcheck catches a cut inside speech", mid["start"] == "speech" or mid["end"] == "speech", mid)

print("\nALL PASS" if ok_all else "\nSOME CHECKS FAILED")
sys.exit(0 if ok_all else 1)

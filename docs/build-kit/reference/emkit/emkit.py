#!/usr/bin/env python3
"""
emkit - the deterministic "ears and measuring tape" of the Expertmotion pipeline.

Every timing number the LLM agents use must come from this module (or an equivalent port),
never from the LLM's own guess and never from raw Whisper timestamps.

It is a clean, parameterised rewrite of the scripts that produced Reels 42, 44 and 46.
Tested against those Reels (see tests/golden.json and tests/test_emkit.py).

Needs: python 3.10+, numpy, scipy, librosa (retakes only), Pillow (contact sheets only),
ffmpeg + ffprobe on PATH.

CLI (all times in seconds of the RECORDER file unless stated):
  python emkit.py probe   <media>
  python emkit.py extract <media> <out16k.wav>
  python emkit.py sync    <rec16k.wav> <cam16k.wav>                       -> JSON offset report
  python emkit.py phrases <rec16k.wav> [--mode coarse|fine]               -> JSON spans
  python emkit.py retakes <rec16k.wav> <spans.json>                       -> JSON groups
  python emkit.py join    <rec16k.wav> <spans.json> <out.wav> <map.json>  -> listening file
  python emkit.py align   <rec16k.wav> <pieces.json> <words.json>         -> subtitle words
  python emkit.py cutcheck <rec16k.wav> <cuts.json>                       -> silence at every cut
  python emkit.py ratecheck <rec16k.wav> <pieces.json>                    -> syllable-rate outliers (catches hidden repeats)
"""
from __future__ import annotations

import json
import re
import subprocess
import sys
import wave
from dataclasses import dataclass

import numpy as np

SR = 16000
HOP = 0.01  # 10 ms analysis step everywhere


# ----------------------------------------------------------------------------- io
def run(cmd: list[str]) -> str:
    return subprocess.run(cmd, check=True, capture_output=True, text=True).stdout


def probe(media: str) -> dict:
    """Size, fps, duration, rotation of the first video stream + audio info.
    A camera file stored 1920x1080 for a 9:16 Reel must be turned upright (see SPEC S1)."""
    out = json.loads(run(["ffprobe", "-v", "error", "-print_format", "json", "-show_format", "-show_streams", media]))
    info: dict = {"duration": float(out["format"].get("duration", 0))}
    for s in out["streams"]:
        if s["codec_type"] == "video" and "video" not in info:
            num, den = (s.get("r_frame_rate", "0/1").split("/") + ["1"])[:2]
            rot = 0
            for sd in s.get("side_data_list", []) or []:
                if "rotation" in sd:
                    rot = int(sd["rotation"])
            rot = int(s.get("tags", {}).get("rotate", rot))
            info["video"] = {"codec": s.get("codec_name"), "width": s.get("width"), "height": s.get("height"),
                             "fps": float(num) / float(den or 1), "rotation": rot}
        if s["codec_type"] == "audio" and "audio" not in info:
            info["audio"] = {"codec": s.get("codec_name"), "sample_rate": int(s.get("sample_rate", 0)),
                             "channels": s.get("channels")}
    return info


def extract(media: str, out_wav: str) -> None:
    """16 kHz mono PCM copy. Run in the FOREGROUND: background ffmpeg jobs were killed on the
    laptop bridge and left truncated files (lesson from Reels 44)."""
    run(["ffmpeg", "-v", "error", "-y", "-i", media, "-vn", "-ac", "1", "-ar", str(SR), out_wav])


def load_wav(path: str) -> np.ndarray:
    w = wave.open(path)
    if w.getframerate() != SR:
        raise ValueError(f"{path}: expected {SR} Hz, got {w.getframerate()} (use extract first)")
    x = np.frombuffer(w.readframes(w.getnframes()), dtype=np.int16).astype(np.float32) / 32768
    if w.getnchannels() == 2:
        x = x.reshape(-1, 2).mean(1)
    return x


def save_wav(path: str, y: np.ndarray) -> None:
    w = wave.open(path, "wb")
    w.setnchannels(1)
    w.setsampwidth(2)
    w.setframerate(SR)
    w.writeframes((np.clip(y, -1, 1) * 32767).astype(np.int16).tobytes())
    w.close()


# ----------------------------------------------------------------------- loudness
def energy_db(x: np.ndarray, win: float = 0.025, smooth: int = 3) -> np.ndarray:
    """10 ms steps, 25 ms window, 10*log10(sum of squares). This exact curve (smooth=3) is what
    the subtitle aligner uses; the phrase finder uses smooth=5."""
    h, ww = int(SR * HOP), int(SR * win)
    n = (len(x) - ww) // h
    idx = np.arange(n)[:, None] * h + np.arange(ww)[None, :]
    e = 10 * np.log10(np.sum(x[idx] ** 2, axis=1) + 1e-9)
    if smooth > 1:
        e = np.convolve(e, np.ones(smooth) / smooth, mode="same")
    return e


def dbfs(x: np.ndarray, win: float = 0.02) -> np.ndarray:
    """RMS level in dBFS per 10 ms step. Used for the 'is this cut point silent?' test."""
    h, ww = int(SR * HOP), int(SR * win)
    n = (len(x) - ww) // h
    idx = np.arange(n)[:, None] * h + np.arange(ww)[None, :]
    return 10 * np.log10(np.sum(x[idx] ** 2, axis=1) / ww + 1e-12)


# --------------------------------------------------------------------------- sync
def _norm(e: np.ndarray) -> np.ndarray:
    return (e - e.mean()) / (e.std() + 1e-9)


def sync(rec: np.ndarray, cam: np.ndarray, points: int = 6, win: float = 6.0) -> dict:
    """Offset = how many seconds the CAMERA started before the RECORDER
    (master = camera trimmed by `offset`, then camera time - offset = recorder time).

    1. coarse: cross-correlate normalised loudness curves (10 ms) of the whole files.
    2. refine: band-pass 250-3000 Hz waveforms, 6 s windows at `points` places, +-0.3 s search.
       Keep windows whose normalised peak >= 0.2; offset = median; spread must be <= 5 ms.
    Real values: Reels 42 3.536 s, Reels 44 3.938 s, Reels 46 8.476 s (one weak window at 60 s, ignored)."""
    from scipy.signal import butter, fftconvolve, sosfiltfilt

    ea, ev = _norm(energy_db(rec, smooth=1)), _norm(energy_db(cam, smooth=1))
    c = fftconvolve(ev, ea[::-1], mode="full")
    coarse = (int(np.argmax(c)) - (len(ea) - 1)) * HOP
    coarse_peak = float(c.max() / len(ea))

    sos = butter(4, [250, 3000], btype="band", fs=SR, output="sos")
    a, v = sosfiltfilt(sos, rec), sosfiltfilt(sos, cam)
    dur = len(rec) / SR
    starts = np.linspace(min(15, dur * 0.1), dur - win - 3, points)
    checks = []
    for t0 in starts:
        seg = a[int(t0 * SR): int((t0 + win) * SR)]
        if np.std(seg) < 1e-4:
            continue
        seg = seg / np.std(seg)
        c0, c1 = int((t0 + coarse - 0.3) * SR), int((t0 + win + coarse + 0.3) * SR)
        if c0 < 0 or c1 > len(v):
            continue
        ref = v[c0:c1] / (np.std(v[c0:c1]) + 1e-9)
        cc = fftconvolve(ref, seg[::-1], mode="valid")
        k = int(np.argmax(cc))
        checks.append({"t": round(float(t0), 2), "offset": round((c0 + k) / SR - t0, 4), "peak": round(float(cc[k] / len(seg)), 3)})
    good = [p["offset"] for p in checks if p["peak"] >= 0.2 and abs(p["offset"] - coarse) < 0.1]
    offset = float(np.median(good)) if good else coarse
    spread = float(max(good) - min(good)) if len(good) > 1 else None
    drift = None
    if len(good) >= 3:
        ts = [p["t"] for p in checks if p["offset"] in good]
        drift = float(np.polyfit(ts, good, 1)[0] * 60)  # seconds per minute
    return {"offset": round(offset, 3), "coarse": round(coarse, 3), "coarse_peak": round(coarse_peak, 3),
            "checks": checks, "good_points": len(good), "spread_s": spread, "drift_s_per_min": drift,
            "ok": len(good) >= 4 and (spread is None or spread <= 0.005) and coarse_peak >= 0.5}


# ------------------------------------------------------------------------ phrases
def _runs(on: np.ndarray) -> list[list[float]]:
    out, i, n = [], 0, len(on)
    while i < n:
        if on[i]:
            j = i
            while j < n and on[j]:
                j += 1
            out.append([i * HOP, j * HOP])
            i = j
        else:
            i += 1
    return out


def _merge(sp: list[list[float]], gap: float, min_len: float) -> list[list[float]]:
    m: list[list[float]] = []
    for s in sp:
        if m and s[0] - m[-1][1] < gap:
            m[-1][1] = s[1]
        else:
            m.append(list(s))
    return [[round(a, 2), round(b, 2)] for a, b in m if b - a >= min_len]


PHRASE_MODES = {
    # frac of (p97 - p10) above p10, merge gap (s), min length (s), smoothing
    "coarse": (0.15, 0.45, 0.4, 5),   # whole sentences, used to build the listening file
    "fine": (0.20, 0.22, 0.3, 3),     # sub-phrases split at short pauses, used for cuts and checks
    "strict": (0.35, 0.35, 0.3, 5),   # Reels 42/44 first pass; misses quiet sentence starts
}


def phrases(rec: np.ndarray, mode: str = "coarse") -> list[list[float]]:
    frac, gap, min_len, smooth = PHRASE_MODES[mode]
    e = energy_db(rec, smooth=smooth)
    p10, p97 = np.percentile(e, 10), np.percentile(e, 97)
    return _merge(_runs(e > p10 + frac * (p97 - p10)), gap, min_len)


# ----------------------------------------------------------------------- retakes
def retakes(rec: np.ndarray, spans: list[list[float]], head: float = 0.7, thr: float = -0.6) -> dict:
    """Phrases that OPEN the same way are attempts at the same line.
    20 MFCC (drop c0), per-phrase normalised, banded DTW (radius 0.25), cost / path length,
    hub correction S = C - (rowmean_i + rowmean_j)/2. S < thr => same opening."""
    import librosa

    keep = [i for i, (a, b) in enumerate(spans) if b - a >= 0.6]

    def feat(a: float) -> np.ndarray:
        x = rec[int((a + 0.03) * SR): int((a + 0.03 + head) * SR)]
        m = librosa.feature.mfcc(y=x, sr=SR, n_mfcc=20, hop_length=160, n_fft=400)[1:]
        return (m - m.mean(1, keepdims=True)) / (m.std(1, keepdims=True) + 1e-6)

    F = [feat(spans[i][0]) for i in keep]
    n = len(F)
    C = np.full((n, n), np.nan)
    for i in range(n):
        for j in range(n):
            if i != j:
                D, _ = librosa.sequence.dtw(X=F[i], Y=F[j], metric="euclidean", global_constraints=True, band_rad=0.25)
                C[i, j] = D[-1, -1] / (F[i].shape[1] + F[j].shape[1])
    r = np.nanmean(C, 1)
    S = C - (r[:, None] + r[None, :]) / 2
    pairs = [(keep[i], keep[j], round(float(S[i, j]), 2)) for i in range(n) for j in range(i + 1, n) if S[i, j] < thr]
    # union-find groups
    parent = {k: k for k in keep}

    def find(k: int) -> int:
        while parent[k] != k:
            k = parent[k]
        return k

    for i, j, _ in pairs:
        parent[find(j)] = find(i)
    groups: dict[int, list[int]] = {}
    for k in keep:
        groups.setdefault(find(k), []).append(k)
    return {"pairs": pairs, "groups": [g for g in groups.values() if len(g) > 1], "S": S.tolist(), "index": keep}


# ---------------------------------------------------------------------- listening
def join_for_listening(rec: np.ndarray, spans: list[list[float]], pre: float = 0.5, post: float = 0.35,
                       gap: float = 0.8, lead: float = 0.8) -> tuple[np.ndarray, list[dict]]:
    """All pieces in one file so Whisper loads once. The 0.5 s lead-in before each piece matters:
    Whisper drops or mis-times the FIRST word after silence (Reels 44: "Bikin" heard as "Bung",
    "Tanpa" dropped). Pads never cross into the neighbouring piece."""
    total = len(rec) / SR
    out = [np.zeros(int(SR * lead), dtype=np.float32)]
    t, mp = lead, []
    for i, (s, e) in enumerate(spans):
        lo = spans[i - 1][1] if i else 0.0
        hi = spans[i + 1][0] if i + 1 < len(spans) else total
        s2 = max(s - pre, (lo + s) / 2) if s - lo < pre else s - pre
        e2 = min(e + post, (e + hi) / 2) if hi - e < post else e + post
        seg = rec[int(s2 * SR): int(e2 * SR)]
        mp.append({"i": i, "rec_start": round(s2, 3), "rec_end": round(e2, 3), "speech_start": s, "speech_end": e,
                   "j_start": round(t, 3), "j_end": round(t + len(seg) / SR, 3)})
        out += [seg, np.zeros(int(SR * gap), dtype=np.float32)]
        t += len(seg) / SR + gap
    return np.concatenate(out), mp


def map_back(captions: list[dict], mp: list[dict]) -> list[dict]:
    """Whisper captions on the joined file -> text per piece, times in recorder seconds.
    Times are for READING only (+-0.5 s); never use them for cuts or subtitles."""
    res = []
    for p in mp:
        ws = [c for c in captions if p["j_start"] - 0.3 <= c["startMs"] / 1000 <= p["j_end"] + 0.1]
        res.append({"i": p["i"], "rec_start": p["rec_start"], "rec_end": p["rec_end"],
                    "text": "".join(c["text"] for c in ws).strip(),
                    "approx_word_times": [round(c["startMs"] / 1000 - p["j_start"] + p["rec_start"], 2) for c in ws]})
    return res


# ------------------------------------------------------------- syllables (Bahasa)
SYLLABLE_OVERRIDES = {
    # spoken form -> syllables. Add per Reel when a word is an acronym, number or loan word.
    "5": 2, "24": 6, "ai": 2, "dm": 2, "smr": 3, "yaitu": 3, "reaktor": 3, "cuaca": 3, "realistis": 4,
    "operasionalnya": 7, "kalian": 3, "bikin": 2, "ya": 1, "yang": 1, "chatgpt": 4,
}


def norm_word(w: str) -> str:
    return re.sub(r"[^a-z0-9]", "", w.lower())


def syllables(w: str, overrides: dict | None = None) -> int:
    o = {**SYLLABLE_OVERRIDES, **(overrides or {})}
    k = norm_word(w)
    if k in o:
        return o[k]
    return max(1, len(re.findall(r"[aeiou]+", k)))


# ---------------------------------------------------------------------- aligning
def voiced(db: np.ndarray, a: float, b: float, thr: float, gap: float = 0.18, min_frames: int = 8) -> list[list[float]]:
    i, j = int(round(a * 100)), int(round(b * 100))
    v = db[i:j] > thr
    out, s = [], None
    for k, x in enumerate(v):
        if x and s is None:
            s = k
        if not x and s is not None:
            out.append([s, k])
            s = None
    if s is not None:
        out.append([s, len(v)])
    m: list[list[int]] = []
    for s, e in out:
        if m and (s - m[-1][1]) / 100 < gap:
            m[-1][1] = e
        else:
            m.append([s, e])
    return [[a + s / 100, a + e / 100] for s, e in m if e - s >= min_frames]


def align(rec: np.ndarray, pieces: list[dict], overrides: dict | None = None, frac: float = 0.2) -> tuple[list[dict], list[dict]]:
    """Subtitle words timed from the VOICE (Reels 42/44/46 method).
    pieces: [{"text": "exact spoken words", "from": s, "to": e}, ...] in recorder seconds; each piece
    is one sub-phrase between pauses (split long takes at their pauses BEFORE calling).
    Each word starts at its syllable-proportional position inside the voiced ranges of its piece.
    Returns (words in @remotion/captions Caption format, recorder ms) and a per-piece report."""
    db = energy_db(rec, smooth=3)
    fl, pk = np.percentile(db, 10), np.percentile(db, 97)
    thr = fl + frac * (pk - fl)
    out, report = [], []
    for p in pieces:
        text, a, b = p["text"], p["from"], p["to"]
        R = [[max(a, s), min(b, e)] for s, e in voiced(db, a, b, thr)]
        if not R:
            R = [[a, b]]
        words = text.split()
        syl = [syllables(w, overrides) for w in words]
        tot = sum(syl)
        vt_total = sum(e - s for s, e in R)

        def vt(v: float) -> float:
            for s, e in R:
                if v <= e - s:
                    return s + v
                v -= e - s
            return R[-1][1]

        acc, st = 0, []
        for n in syl:
            st.append(vt(vt_total * acc / tot))
            acc += n
        for i in range(len(words)):
            t = st[i]
            for k, (s, e) in enumerate(R):
                if k + 1 < len(R) and e <= t < R[k + 1][0]:
                    t = R[k + 1][0]
            t = min(max(t, a), b - 0.08)
            if i and t < st[i - 1] + 0.08:
                t = st[i - 1] + 0.08
            st[i] = t
        for i, w in enumerate(words):
            e = st[i + 1] if i + 1 < len(words) else b
            for s_, e_ in R:
                if s_ <= st[i] < e_ and e > e_:
                    e = e_
            out.append({"text": (" " if out else "") + w, "startMs": round(st[i] * 1000), "endMs": round(e * 1000),
                        "timestampMs": None, "confidence": None})
        report.append({"from": a, "to": b, "text": text, "voiced": [[round(s, 2), round(e, 2)] for s, e in R],
                       "syllables": tot, "voiced_s": round(vt_total, 2),
                       "s_per_syllable": round(vt_total / tot, 3) if tot else None})
    return out, report


# ------------------------------------------------------------------------- checks
def cutcheck(rec: np.ndarray, cuts: list[dict], look: float = 0.1, breath_db: float = 6.0, speech_db: float = 15.0) -> list[dict]:
    """Every kept piece should start and end in silence. Measures the loudest 10 ms step in the
    0.1 s just OUTSIDE each edge, relative to the recording's noise floor (10th percentile, RMS dBFS):
      ok      <= floor + 6 dB   (room tone)
      breath  <= floor + 15 dB  (breath or a soft tail: fine, but listen once)
      speech  >  floor + 15 dB  (a syllable is being clipped, or speech continues right after the cut)
    A fixed -43 dB limit (used for Reels 42) is too strict for a noisier room: Reels 44's approved
    cuts sit at -40 to -42 dB over a -47.6 dB floor. 'speech' is only allowed where the PRD says a
    following ad-lib is dropped on purpose (Reels 44: "...DM aku ya. | Link aku ada di bio" at 139.58);
    those edges get the 2-frame fade and go on the by-ear list."""
    lv = dbfs(rec)
    floor = float(np.percentile(lv, 10))
    res = []

    def grade(v: float) -> str:
        return "ok" if v <= floor + breath_db else "breath" if v <= floor + speech_db else "speech"

    for c in cuts:
        a, b = c["from"], c["to"]
        before = lv[max(0, int((a - look) * 100)): int(a * 100)]
        after = lv[int(b * 100): int((b + look) * 100)]
        mb = float(before.max()) if len(before) else -99.0
        ma = float(after.max()) if len(after) else -99.0
        res.append({**c, "floor_db": round(floor, 1), "before_db": round(mb, 1), "after_db": round(ma, 1),
                    "start": grade(mb), "end": grade(ma)})
    return res


def ratecheck(report: list[dict], low: float = 0.7, high: float = 1.4) -> list[dict]:
    """Speech rate sanity after align(): a piece whose seconds-per-syllable is far from the
    speaker's median holds words the transcript does not know about (or lost words).
    Reels 44: the piece "jaringan transmisi daya" showed 0.36 s/syllable vs a 0.19 median
    because it really began "Tanpa modernisasi ..." again: a duplicated line that the
    stitched-voice Whisper check did NOT catch. This check catches it."""
    rates = [r["s_per_syllable"] for r in report if r["s_per_syllable"] and r["syllables"] >= 4]
    med = float(np.median(rates)) if rates else 0
    flags = []
    for r in report:
        if not r["s_per_syllable"] or r["syllables"] < 4:
            continue
        ratio = r["s_per_syllable"] / med
        if ratio > high or ratio < low:
            flags.append({**r, "ratio_to_median": round(ratio, 2),
                          "why": "too slow: hidden extra words (repeat/false start?)" if ratio > high
                          else "too fast: words in the text that are not in this audio"})
    return flags


# --------------------------------------------------------------------------- cli
def _dump(o) -> None:
    print(json.dumps(o, indent=1, ensure_ascii=False))


def main(argv: list[str]) -> None:
    cmd = argv[1] if len(argv) > 1 else "help"
    if cmd == "probe":
        _dump(probe(argv[2]))
    elif cmd == "extract":
        extract(argv[2], argv[3])
    elif cmd == "sync":
        _dump(sync(load_wav(argv[2]), load_wav(argv[3])))
    elif cmd == "phrases":
        mode = argv[argv.index("--mode") + 1] if "--mode" in argv else "coarse"
        _dump(phrases(load_wav(argv[2]), mode))
    elif cmd == "retakes":
        r = retakes(load_wav(argv[2]), json.load(open(argv[3])))
        r.pop("S")
        _dump(r)
    elif cmd == "join":
        y, mp = join_for_listening(load_wav(argv[2]), json.load(open(argv[3])))
        save_wav(argv[4], y)
        json.dump(mp, open(argv[5], "w"), indent=1)
        print(f"{len(y) / SR:.1f} s, {len(mp)} pieces")
    elif cmd == "align":
        words, rep = align(load_wav(argv[2]), json.load(open(argv[3])))
        json.dump(words, open(argv[4], "w"), ensure_ascii=False)
        _dump({"words": len(words), "pieces": rep, "rate_flags": ratecheck(rep)})
    elif cmd == "cutcheck":
        _dump(cutcheck(load_wav(argv[2]), json.load(open(argv[3]))))
    elif cmd == "ratecheck":
        _, rep = align(load_wav(argv[2]), json.load(open(argv[3])))
        _dump(ratecheck(rep))
    else:
        print(__doc__)


if __name__ == "__main__":
    main(sys.argv)

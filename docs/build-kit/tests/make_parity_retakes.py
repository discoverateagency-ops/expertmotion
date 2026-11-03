"""Reference retakes() outputs (librosa MFCC + banded DTW) on the kit audio, for the TypeScript port's parity test."""
import json, os, sys
import librosa, numpy as np
kit = sys.argv[1]; sys.path.insert(0, os.path.join(kit, "reference", "emkit"))
import emkit as em
d = os.path.join(kit, "tests", "data")
out = {"_about": "Reference emkit.retakes on tests/data coarse spans (make_parity_retakes.py)", "librosa": librosa.__version__, "numpy": np.__version__}
for name, f in (("reels44", "a44.wav"), ("reels46", "a46.wav")):
    a = em.load_wav(os.path.join(d, f)); spans = em.phrases(a, "coarse"); r = em.retakes(a, spans)
    out[name] = {"spans": spans, "index": r["index"], "pairs": r["pairs"], "groups": r["groups"], "S": [[None if (isinstance(v, float) and v != v) else round(v, 4) for v in row] for row in r["S"]]}
    x = a[int((spans[r["index"][0]][0] + 0.03) * em.SR): int((spans[r["index"][0]][0] + 0.03 + 0.7) * em.SR)]
    m = librosa.feature.mfcc(y=x, sr=em.SR, n_mfcc=20, hop_length=160, n_fft=400)
    out[name]["mfcc_first"] = [[round(float(v), 3) for v in row[:5]] for row in m]
json.dump(out, open(sys.argv[2], "w"), indent=1)
print("written")

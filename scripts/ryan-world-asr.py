"""Offline Whisper check of each Spin the World line: are the words Ryan says the words on screen?
Exact match after normalizing case, punctuation and accents, plus a similarity score for place names."""
import json, pathlib, re, unicodedata, difflib
from faster_whisper import WhisperModel
OUT = pathlib.Path("ryan-world-generated")
def norm(t):
    t = unicodedata.normalize("NFD", t.lower().replace("-", " ").replace("ø","o"))
    t = "".join(ch for ch in t if not unicodedata.combining(ch))
    return re.sub(r"[^a-z0-9 ]", "", t).split()
cues = {}
import os
for m in sorted(OUT.glob(os.environ.get("ONLY","manifest-*.json"))):
    for c in json.loads(m.read_text())["clips"]:
        cues[c["asset"]] = c["spoken_text"]
report = {}
for name in ("base.en", "small.en"):
    model = WhisperModel(name, device="cpu", compute_type="int8")
    for asset, cue in sorted(cues.items()):
        segs, _ = model.transcribe(str(OUT / asset), language="en", beam_size=5, vad_filter=False)
        heard = " ".join(s.text.strip() for s in segs).strip()
        r = report.setdefault(asset, {"cue": cue})
        r[name] = heard
        r[name + "_match"] = norm(heard) == norm(cue)
        r[name + "_ratio"] = round(difflib.SequenceMatcher(None, " ".join(norm(heard)), " ".join(norm(cue))).ratio(), 3)
        print(asset, "|", cue, "|", name, "|", heard, "|", r[name + "_ratio"], flush=True)
(OUT / "asr.json").write_text(json.dumps(report, indent=1, ensure_ascii=False) + "\n")

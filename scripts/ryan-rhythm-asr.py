"""Offline Whisper check of each rendered line: exact words after normalizing case and punctuation."""
import json, pathlib, re
from faster_whisper import WhisperModel
OUT = pathlib.Path("ryan-rhythm-generated")
norm = lambda t: re.sub(r"[^a-z0-9 ]", "", t.lower().replace("-", " ").replace("è", "e").replace("ü", "u")).split()
cues = {}
for m in sorted(OUT.glob("manifest-*.json")):
    for c in json.loads(m.read_text())["clips"]:
        cues[c["asset"]] = c["cue"]
report = {}
for name in ("base.en", "small.en"):
    model = WhisperModel(name, device="cpu", compute_type="int8")
    for asset, cue in sorted(cues.items()):
        segs, _ = model.transcribe(str(OUT / asset), language="en", beam_size=5, vad_filter=False)
        heard = " ".join(s.text.strip() for s in segs).strip()
        r = report.setdefault(asset, {"cue": cue})
        r[name] = heard
        r[name + "_match"] = norm(heard) == norm(cue)
        print(asset, "|", cue, "|", name, "|", heard, flush=True)
(OUT / "asr.json").write_text(json.dumps(report, indent=1, ensure_ascii=False) + "\n")
# Rerun after the English title takes.
# Rerun for the 13 new titles and two color tips.

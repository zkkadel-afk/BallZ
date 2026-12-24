import json,pathlib
from faster_whisper import WhisperModel
m=WhisperModel("small.en",device="cpu",compute_type="int8")
p=pathlib.Path("ryan-spin-generated/manifest.json");d=json.loads(p.read_text())
for c in d["clips"]:
    c["asr_check"]=" ".join(s.text.strip() for s in m.transcribe("ryan-spin-generated/"+c["asset"])[0]);print(c["cue"],"=>",c["asr_check"],flush=True)
p.write_text(json.dumps(d,indent=2)+"\n")

"""Render Spin the World lines with Qwen's stock Ryan speaker (pinned revision).
Adapted from the approved racing/math renderers: same model, revision, encoding and checks.
Lines come from scripts/ryan-world-lines.json (made by scripts/world-voice-lines.cjs on the review branch)."""
import hashlib, json, math, os, pathlib, subprocess, sys, time
import numpy as np
import soundfile as sf
import torch
from huggingface_hub import snapshot_download
from qwen_tts import Qwen3TTSModel

MODEL = "Qwen/Qwen3-TTS-12Hz-1.7B-CustomVoice"
REVISION = "0c0e3051f131929182e2c023b9537f8b1c68adfe"
COACH = "Natural grounded adult male live sports commentator. Friendly, clear, calm but energetic instructions for a child. Speak the complete sentence in one natural continuous phrase. Clearly pronounce every word at normal pace. Do not rush or clip the ending. Speak only the line."
FOUND = "Natural grounded adult male live sports commentator. Warm, excited, genuine wonder for a child who just spun a globe and discovered a real place on Earth. Say the place name clearly and correctly, in one natural continuous phrase at normal pace. Do not rush or clip the ending. Speak only the line."
DIRECTION = {"coach":COACH,"found":FOUND}
ALL = json.loads(pathlib.Path(os.environ.get("LINES_FILE","scripts/ryan-world-lines.json")).read_text(encoding="utf-8"))
TAG = os.environ.get("TAG","")
SHARD = int(os.environ.get("SHARD","0")); SHARDS = int(os.environ.get("SHARDS","1"))
MINE = [l for i,l in enumerate(ALL) if i % SHARDS == SHARD]
OUT = pathlib.Path("ryan-world-generated"); OUT.mkdir(exist_ok=True)

def levels(x):
    return (20*math.log10(max(1e-9,float(np.sqrt(np.mean(x*x))))), 20*math.log10(max(1e-9,float(np.max(np.abs(x))))))

def decode(dest):
    return np.frombuffer(subprocess.check_output(["ffmpeg","-v","error","-i",str(dest),"-f","f32le","-ac","1","-ar","24000","-"]),dtype="<f4")

def encode(line, wav, sr):
    index, text, kind, asset = line["n"], line["say"], line["kind"], line["asset"]
    wav = np.asarray(wav,dtype=np.float32).reshape(-1)
    active = np.flatnonzero(np.abs(wav) >= max(0.0007,float(np.max(np.abs(wav)))*0.004))
    if len(active)==0: raise ValueError(f"Silence: {text}")
    wav = wav[max(0,active[0]-int(sr*.09)):min(len(wav),active[-1]+int(sr*.24)+1)]
    mean,peak = levels(wav); gain = min(-21-mean,-4.8-peak); wav *= 10**(gain/20)
    fade = min(int(sr*.012),len(wav)//2); wav[:fade]*=np.linspace(0,1,fade); wav[-fade:]*=np.linspace(1,0,fade)
    short = len(text.split())<=2
    wav = np.pad(wav,(0,int(sr*(1.0 if short else .5))))
    tmp = OUT/f"_temp{index}.wav"; dest = OUT/asset
    sf.write(tmp,wav,sr)
    subprocess.run(["ffmpeg","-y","-v","error","-i",str(tmp),"-ac","1","-ar","24000","-b:a","80k",str(dest)],check=True)
    d = decode(dest); mean,peak = levels(d)
    if peak > -4.0:
        wav *= 10**((-4.8-peak)/20); gain += -4.8-peak; sf.write(tmp,wav,sr)
        subprocess.run(["ffmpeg","-y","-v","error","-i",str(tmp),"-ac","1","-ar","24000","-b:a","80k",str(dest)],check=True)
        d = decode(dest); mean,peak = levels(d)
    tmp.unlink()
    dur = len(d)/24000
    if not .9 < dur < 9 or dest.stat().st_size <= 2048 or peak > -3.8 or mean < -33:
        raise ValueError(f"Audio verification failed: {text}, {dur:.2f}s, mean {mean:.1f}, peak {peak:.1f}")
    return {"index":index,"cue":line["text"],"spoken_text":text,"asset":asset,"category":kind,"existing":False,"seconds":round(dur,3),"mean_dbfs":round(mean,1),"peak_dbfs":round(peak,1),"tempo":1.0,"gain_db":round(gain,1),"sha256":hashlib.sha256(dest.read_bytes()).hexdigest()}

torch.set_num_threads(4); torch.set_num_interop_threads(1)
model = Qwen3TTSModel.from_pretrained(snapshot_download(MODEL,revision=REVISION),device_map="cpu",dtype=torch.bfloat16,attn_implementation="sdpa")
assert "ryan" in [s.lower() for s in model.get_supported_speakers()]
print(f"Ryan model loaded, shard {SHARD}/{SHARDS}: {len(MINE)} lines",flush=True)
records=[]; failed=[]; todo=list(MINE)
for attempt in range(3):
    torch.manual_seed(20261224+SHARD*7919+attempt*104729)
    retry=[]
    B = int(os.environ.get("BATCH","4"))
    for start in range(0,len(todo),B):
        batch = todo[start:start+B]; t0=time.monotonic()
        with torch.inference_mode():
            wavs,sr = model.generate_custom_voice(text=[b["say"] for b in batch],language=["English"]*len(batch),speaker=["Ryan"]*len(batch),instruct=[DIRECTION[b["kind"]] for b in batch],max_new_tokens=256)
        for line,wav in zip(batch,wavs,strict=True):
            try: records.append(encode(line,wav,sr))
            except ValueError as e: print("Retake needed:",e,flush=True); retry.append(line)
        print(f"Rendered {len(records)}/{len(MINE)} (batch {time.monotonic()-t0:.1f}s)",flush=True)
        (OUT/f"manifest-{TAG}{SHARD}.json").write_text(json.dumps({"model":MODEL,"revision":REVISION,"speaker":"Ryan","direction":DIRECTION,"qa":"Decoded duration, mean/peak levels and SHA-256 checked; no subjective audition or ASR claimed.","clips":records,"failed":[l["text"] for l in retry]},indent=2,ensure_ascii=False)+"\n")
    todo=retry
    if not todo: break
failed=[l["text"] for l in todo]
(OUT/f"manifest-{TAG}{SHARD}.json").write_text(json.dumps({"model":MODEL,"revision":REVISION,"speaker":"Ryan","direction":DIRECTION,"qa":"Decoded duration, mean/peak levels and SHA-256 checked; no subjective audition or ASR claimed.","clips":records,"failed":failed},indent=2,ensure_ascii=False)+"\n")
print("Failed after retakes:",failed,flush=True)
assert records

"""Generate independent BallZ Ryan game audio using Qwen's stock speaker."""
import hashlib, json, math, pathlib, re, subprocess, time
import numpy as np
import soundfile as sf
import torch
from huggingface_hub import snapshot_download
from qwen_tts import Qwen3TTSModel

MODEL = "Qwen/Qwen3-TTS-12Hz-1.7B-CustomVoice"
REVISION = "0c0e3051f131929182e2c023b9537f8b1c68adfe"
HYPE = "Natural grounded adult male live sports commentator. Brief, genuine celebration of a good gameplay moment. Brisk and clear, warm, a burst of energy, never shouting. Speak only the line."
COACH = "Natural grounded adult male live sports commentator. Brief, encouraging, calm but energetic game guidance. Brisk and clear. Speak only the line."
CUES = [
    ("bowling", "Strike!"), ("bowling", "Spare!"), ("bowling", "Turkey! Three in a row!"), ("bowling", "Great roll!"),
    ("golf", "Hole in one!"), ("golf", "Birdie!"), ("golf", "Eagle!"), ("golf", "Great putt!"),
    ("basketball", "Three-pointer!"), ("basketball", "Blocked!"), ("basketball", "Steal!"), ("basketball", "Great pass!"), ("basketball", "Team basket!"), ("basketball", "On fire!"),
    ("racing", "Boost!"), ("racing", "Photo finish!"), ("trivia", "Correct!"), ("price", "Spot on!"), ("price", "Close guess!"), ("general", "Awesome!"), ("general", "Boom!"),
    ("basketball-coach", "Give and go!"), ("basketball-coach", "He's open!"), ("basketball-coach", "Fast break!"), ("basketball-coach", "Take the shot!"),
]
OUT = pathlib.Path("ryan-generated")
OUT.mkdir(exist_ok=True)

def levels(x):
    return (20 * math.log10(max(1e-9, float(np.sqrt(np.mean(x*x))))),
            20 * math.log10(max(1e-9, float(np.max(np.abs(x))))))

def encode(index, category, cue, wav, sr):
    wav = np.asarray(wav, dtype=np.float32).reshape(-1)
    active = np.flatnonzero(np.abs(wav) >= max(0.004, float(np.max(np.abs(wav)))*0.025))
    if len(active) == 0:
        raise ValueError(f"Silence: {cue}")
    wav = wav[max(0,active[0]-int(sr*.09)):min(len(wav),active[-1]+int(sr*.14)+1)]
    mean, peak = levels(wav)
    gain = min(-21-mean, -4.8-peak)
    wav *= 10 ** (gain/20)
    fade = min(int(sr*.012), len(wav)//2)
    wav[:fade] *= np.linspace(0,1,fade)
    wav[-fade:] *= np.linspace(1,0,fade)
    slug = re.sub(r"[^a-z0-9]+", "-", cue.lower()).strip("-")
    asset = f"ryan-{index:02d}-{slug}.mp3"
    tmp = OUT / "_temp.wav"
    sf.write(tmp, wav, sr)
    dest = OUT / asset
    subprocess.run(["ffmpeg","-y","-v","error","-i",str(tmp),"-ac","1","-ar","24000","-b:a","80k",str(dest)],check=True)
    raw = subprocess.check_output(["ffmpeg","-v","error","-i",str(dest),"-f","f32le","-ac","1","-ar","24000","-"])
    decoded = np.frombuffer(raw, dtype="<f4")
    mean, peak = levels(decoded)
    if peak > -4.0:
        wav *= 10 ** ((-4.8-peak)/20)
        gain += -4.8-peak
        sf.write(tmp,wav,sr)
        subprocess.run(["ffmpeg","-y","-v","error","-i",str(tmp),"-ac","1","-ar","24000","-b:a","80k",str(dest)],check=True)
        decoded = np.frombuffer(subprocess.check_output(["ffmpeg","-v","error","-i",str(dest),"-f","f32le","-ac","1","-ar","24000","-"]),dtype="<f4")
        mean, peak = levels(decoded)
    tmp.unlink()
    duration = len(decoded)/24000
    if not .25 < duration < 5 or dest.stat().st_size <= 2048 or peak > -3.8 or mean < -33:
        raise ValueError(f"Audio verification failed: {cue}, {duration:.2f}s, mean {mean:.1f}, peak {peak:.1f}")
    return {"index":index,"cue":cue,"spoken_text":cue,"asset":asset,"category":category,"existing":False,"seconds":round(duration,3),"mean_dbfs":round(mean,1),"peak_dbfs":round(peak,1),"tempo":1.0,"gain_db":round(gain,1),"sha256":hashlib.sha256(dest.read_bytes()).hexdigest()}

torch.set_num_threads(4)
torch.set_num_interop_threads(1)
torch.manual_seed(20261223)
model_path = snapshot_download(MODEL, revision=REVISION)
model = Qwen3TTSModel.from_pretrained(model_path, device_map="cpu", dtype=torch.bfloat16, attn_implementation="sdpa")
assert "ryan" in [s.lower() for s in model.get_supported_speakers()]
print("Ryan model loaded", flush=True)
records = []
for start in range(0,len(CUES),4):
    batch = CUES[start:start+4]
    texts = [cue for _,cue in batch]
    t0 = time.monotonic()
    with torch.inference_mode():
        wavs, sr = model.generate_custom_voice(text=texts, language=["English"]*len(batch), speaker=["Ryan"]*len(batch), instruct=[COACH if cat.endswith("-coach") else HYPE for cat,cue in batch], max_new_tokens=128)
    for j,((category,cue),wav) in enumerate(zip(batch,wavs,strict=True),start+90):
        records.append(encode(j,category,cue,wav,sr))
    print(f"Rendered {len(records)}/{len(CUES)} in batch time {time.monotonic()-t0:.1f}s",flush=True)
    (OUT/"manifest.json").write_text(json.dumps({"model":MODEL,"revision":REVISION,"speaker":"Ryan","direction":{"hype":HYPE,"coach":COACH},"qa":"Decoded audio duration, mean/peak levels and SHA-256 checked; no subjective audition or ASR claimed.","clips":records},indent=2)+"\n")
assert len(records)==len(CUES)

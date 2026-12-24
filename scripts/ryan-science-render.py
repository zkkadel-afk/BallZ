"""Generate independent BallZ Ryan Science Lab audio using Qwen's stock speaker."""
import hashlib, json, math, pathlib, re, subprocess, time
import numpy as np
import soundfile as sf
import torch
from huggingface_hub import snapshot_download
from qwen_tts import Qwen3TTSModel

MODEL = "Qwen/Qwen3-TTS-12Hz-1.7B-CustomVoice"
REVISION = "0c0e3051f131929182e2c023b9537f8b1c68adfe"
COACH = "Natural grounded adult male live sports commentator. Friendly, clear, calm but energetic instructions for a child. Speak the complete sentence in one natural continuous phrase. Clearly pronounce every word at normal pace. Do not rush or clip the ending. Speak only the line."
TOSS = "Natural grounded adult male live sports commentator. A concise, friendly single-word instruction. Say Toss clearly at normal speed, with a complete audible final s sound and natural finish. No other words."
CUES = [('science', 'Welcome to the Science Lab! Pick a mission.'),('science', 'Make a guess. Then test it!'),('science', 'Bullseye! What a guess!'),('science', 'So close! Great guess.'),('science', 'Nice try! Now you know.'),('science', 'New record!'),('science', 'You earned a star!'),('science', 'Hold the ball still over a pillow. Then let it go.'),('science', 'Hold the ball up high. Let it drop and bounce.'),('science', 'Toss the ball straight up, then catch it.'),('science', 'Spin the ball like a top on a table.'),('science', 'Put the ball in a sock and let it swing.'),('science', 'Shake the ball back and forth, super fast!'),('science', 'Toss it up and catch it softly, like an egg.'),('science', 'Set the ball on a table. Then tap and stomp!'),('science', 'Shh! Hold still while I measure the quiet.'),('science', 'Monster spotted!'),('science', 'Move the ball any way you like.'),('science', "Here's what your ball measured!"),('science', 'This is pretend data, just for practice.')]
ASSETS = ['ryan-110-science-welcome.mp3','ryan-111-science-guess-then-test.mp3','ryan-112-science-bullseye.mp3','ryan-113-science-so-close.mp3','ryan-114-science-nice-try.mp3','ryan-115-science-new-record.mp3','ryan-116-science-star.mp3','ryan-117-science-drop.mp3','ryan-118-science-bounce.mp3','ryan-119-science-toss.mp3','ryan-120-science-spin.mp3','ryan-121-science-swing.mp3','ryan-122-science-shake.mp3','ryan-123-science-soft-catch.mp3','ryan-124-science-quake.mp3','ryan-125-science-quiet.mp3','ryan-126-science-monster.mp3','ryan-127-science-explore.mp3','ryan-128-science-measured.mp3','ryan-129-science-pretend.mp3']
OUT = pathlib.Path("ryan-science-generated")
OUT.mkdir(exist_ok=True)

def levels(x):
    return (20 * math.log10(max(1e-9, float(np.sqrt(np.mean(x*x))))),
            20 * math.log10(max(1e-9, float(np.max(np.abs(x))))))

def encode(index, category, cue, wav, sr):
    wav = np.asarray(wav, dtype=np.float32).reshape(-1)
    active = np.flatnonzero(np.abs(wav) >= max(0.0007, float(np.max(np.abs(wav)))*0.004))
    if len(active) == 0:
        raise ValueError(f"Silence: {cue}")
    wav = wav[max(0,active[0]-int(sr*.09)):min(len(wav),active[-1]+int(sr*.24)+1)]
    mean, peak = levels(wav)
    gain = min(-21-mean, -4.8-peak)
    wav *= 10 ** (gain/20)
    fade = min(int(sr*.012), len(wav)//2)
    wav[:fade] *= np.linspace(0,1,fade)
    wav[-fade:] *= np.linspace(1,0,fade)
    asset = ASSETS[index-110]
    if True:
        wav = np.pad(wav, (0, int(sr*.5)))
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
    if not .25 < duration < 9 or dest.stat().st_size <= 2048 or peak > -3.8 or mean < -33:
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
        wavs, sr = model.generate_custom_voice(text=texts, language=["English"]*len(batch), speaker=["Ryan"]*len(batch), instruct=[TOSS if cue=="Toss." else COACH for cat,cue in batch], max_new_tokens=256)
    for j,((category,cue),wav) in enumerate(zip(batch,wavs,strict=True),start+110):
        records.append(encode(j,category,cue,wav,sr))
    print(f"Rendered {len(records)}/{len(CUES)} in batch time {time.monotonic()-t0:.1f}s",flush=True)
    (OUT/"manifest.json").write_text(json.dumps({"model":MODEL,"revision":REVISION,"speaker":"Ryan","direction":{"toss":TOSS,"coach":COACH},"qa":"Decoded audio duration, mean/peak levels and SHA-256 checked; no subjective audition or ASR claimed.","clips":records},indent=2)+"\n")
assert len(records)==len(CUES)
assert all(r['seconds']>0.8 for r in records)

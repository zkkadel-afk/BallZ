"""Generate independent BallZ Ryan game audio using Qwen's stock speaker."""
import hashlib, json, math, pathlib, re, subprocess, time
import numpy as np
import soundfile as sf
import torch
from huggingface_hub import snapshot_download
from qwen_tts import Qwen3TTSModel

MODEL = "Qwen/Qwen3-TTS-12Hz-1.7B-CustomVoice"
REVISION = "0c0e3051f131929182e2c023b9537f8b1c68adfe"
COACH = "Natural grounded adult male live sports commentator. Friendly, clear, calm but energetic instructions for a child. Speak the complete sentence in one natural continuous phrase. Clearly pronounce every word at normal pace. Do not rush or clip the ending. Speak only the line."
PANIC = "Natural grounded adult male live sports commentator, getting excited and nervous as a party game reaches its big moment. Urgent, playful and loud, like a fun countdown, but every word clear. Speak the complete line in one natural continuous phrase. Do not clip the ending. Speak only the line."
TOSS = "Natural grounded adult male live sports commentator. A concise, friendly single-word instruction. Say Toss clearly at normal speed, with a complete audible final s sound and natural finish. No other words."
CUES = [('instruction', 'Welcome to Hot Potato Bomb!'), ('instruction', "Toss the bomb to a friend. Don't get caught holding it!"), ('instruction', 'Tap green to light the fuse!'), ('panic', 'Hot potato! Pass it!'), ('panic', 'Keep it moving!'), ('panic', "It's getting hot!"), ('panic', 'Hurry! Throw it!'), ('panic', "Uh oh, it's gonna blow!"), ('panic', 'Throw it, throw it, throw it!'), ('panic', 'Boom!'), ('instruction', 'Who had the bomb?'), ('instruction', "You're out!"), ('instruction', 'Not yet! Tap the color first!'), ('instruction', 'We have a Bomb champion!')]
ASSETS = ['ryan-600-bomb-welcome.mp3', 'ryan-601-bomb-how-to.mp3', 'ryan-602-bomb-light-fuse.mp3', 'ryan-603-bomb-hot-potato.mp3', 'ryan-604-bomb-keep-moving.mp3', 'ryan-605-bomb-getting-hot.mp3', 'ryan-606-bomb-hurry.mp3', 'ryan-607-bomb-gonna-blow.mp3', 'ryan-608-bomb-throw-it.mp3', 'ryan-609-bomb-boom.mp3', 'ryan-610-bomb-who-had-it.mp3', 'ryan-611-bomb-youre-out.mp3', 'ryan-612-bomb-tap-color-first.mp3', 'ryan-613-bomb-champion.mp3']
OUT = pathlib.Path("ryan-bomb-generated")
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
    asset = ASSETS[index-600]
    if True:
        wav = np.pad(wav, (0, int(sr*(1.0 if len(cue.split())<=3 else .5))))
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
torch.manual_seed(20261224)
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
        wavs, sr = model.generate_custom_voice(text=texts, language=["English"]*len(batch), speaker=["Ryan"]*len(batch), instruct=[PANIC if cat=="panic" else COACH for cat,cue in batch], max_new_tokens=256)
    for j,((category,cue),wav) in enumerate(zip(batch,wavs,strict=True),start+600):
        records.append(encode(j,category,cue,wav,sr))
    print(f"Rendered {len(records)}/{len(CUES)} in batch time {time.monotonic()-t0:.1f}s",flush=True)
    (OUT/"manifest.json").write_text(json.dumps({"model":MODEL,"revision":REVISION,"speaker":"Ryan","direction":{"panic":PANIC,"coach":COACH},"qa":"Decoded audio duration, mean/peak levels and SHA-256 checked; no subjective audition or ASR claimed.","clips":records},indent=2)+"\n")
assert len(records)==len(CUES)
assert all(r['seconds']>0.6 for r in records)

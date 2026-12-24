"""Render BallZ Big Catch fishing lines with Qwen's stock Ryan speaker (pinned revision).
Adapted from the approved racing renderer: same model, revision, encoding and checks."""
import hashlib, json, math, os, pathlib, subprocess, sys, time
import numpy as np
import soundfile as sf
import torch
from huggingface_hub import snapshot_download
from qwen_tts import Qwen3TTSModel

MODEL = "Qwen/Qwen3-TTS-12Hz-1.7B-CustomVoice"
REVISION = "0c0e3051f131929182e2c023b9537f8b1c68adfe"
COACH = "Natural grounded adult male live sports commentator on a sunny fishing trip. Friendly, clear, calm but energetic instructions for a child. Speak the complete sentence in one natural continuous phrase. Clearly pronounce every word at normal pace. Do not rush or clip the ending. Speak only the line."
CHEER = "Natural grounded adult male live sports commentator. Warm, excited, genuine celebration for a child who just caught a fish in a family fishing game. Speak the complete line in one natural continuous phrase at normal pace. Do not rush or clip the ending. Speak only the line."
OOPS = "Natural grounded adult male live sports commentator. Playful, friendly, light-hearted and encouraging reaction when a fish swims away in a family fishing game, never mean. Speak the complete line in one natural continuous phrase at normal pace. Do not rush or clip the ending. Speak only the line."
TITLE = "Natural grounded adult male live sports commentator, warmly announcing the name of a fishing spot to a child, like a friendly tour guide. Say only the place name, clearly, at normal pace, with a complete natural finish."

LINES = [
 (500,"fish-welcome-to-big-catch","Welcome to Big Catch! Let's go fishing!","cheer"),
 (501,"fish-flick-the-ball-to-cast","Flick the ball to cast!","coach"),
 (502,"fish-a-bite-shake-to-hook-it","A bite! Shake to hook it!","coach"),
 (503,"fish-fish-on-spin-the-ball-to-reel-it-in","Fish on! Spin the ball to reel it in!","coach"),
 (504,"fish-spin-spin-spin","Spin, spin, spin!","cheer"),
 (505,"fish-what-a-catch","What a catch!","cheer"),
 (506,"fish-into-the-cooler","Into the cooler!","cheer"),
 (507,"fish-it-got-away-cast-again","It got away. Cast again!","oops"),
 (508,"fish-it-swam-off-wait-for-the-next-bite","It swam off. Wait for the next bite.","oops"),
 (509,"fish-big-fish-hold-on-tight","Big fish! Hold on tight!","cheer"),
 (510,"fish-the-legends-are-awake","The legends are awake!","cheer"),
 (511,"fish-super-rare-catch","Super rare catch!","cheer"),
 (512,"fish-new-fish","New fish!","cheer"),
 (513,"fish-sunny-lake","Sunny Lake","title"),
 (514,"fish-coral-reef","Coral Reef","title"),
 (515,"fish-moonlight-lagoon","Moonlight Lagoon","title"),
]

SHARD = int(os.environ.get("SHARD","0")); SHARDS = int(os.environ.get("SHARDS","1"))
MINE = [l for i,l in enumerate(LINES) if i % SHARDS == SHARD]
RETAKE = [(513,"fish-sunny-lake","Sunny Lake!","title")]
# Retakes: every shard renders the same few lines with its own seed, so each line gets several independent takes.
if RETAKE:
    MINE = [(i,s+"-take"+str(SHARD)+"b",t,k) for (i,s,t,k) in RETAKE]
DIRECTION = {"coach":COACH,"cheer":CHEER,"oops":OOPS,"title":TITLE}
OUT = pathlib.Path("ryan-fishing-generated"); OUT.mkdir(exist_ok=True)

def levels(x):
    return (20*math.log10(max(1e-9,float(np.sqrt(np.mean(x*x))))), 20*math.log10(max(1e-9,float(np.max(np.abs(x))))))

def decode(dest):
    return np.frombuffer(subprocess.check_output(["ffmpeg","-v","error","-i",str(dest),"-f","f32le","-ac","1","-ar","24000","-"]),dtype="<f4")

def encode(index, slug, text, kind, wav, sr):
    wav = np.asarray(wav,dtype=np.float32).reshape(-1)
    active = np.flatnonzero(np.abs(wav) >= max(0.0007,float(np.max(np.abs(wav)))*0.004))
    if len(active)==0: raise ValueError(f"Silence: {text}")
    wav = wav[max(0,active[0]-int(sr*.09)):min(len(wav),active[-1]+int(sr*.24)+1)]
    mean,peak = levels(wav); gain = min(-21-mean,-4.8-peak); wav *= 10**(gain/20)
    fade = min(int(sr*.012),len(wav)//2); wav[:fade]*=np.linspace(0,1,fade); wav[-fade:]*=np.linspace(1,0,fade)
    short = kind=="title" or len(text.split())<=2
    wav = np.pad(wav,(0,int(sr*(1.0 if short else .5))))
    asset = f"ryan-{index}-{slug}.mp3"; tmp = OUT/f"_temp{index}.wav"; dest = OUT/asset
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
    return {"index":index,"cue":text,"spoken_text":text,"asset":asset,"category":kind,"existing":False,"seconds":round(dur,3),"mean_dbfs":round(mean,1),"peak_dbfs":round(peak,1),"tempo":1.0,"gain_db":round(gain,1),"sha256":hashlib.sha256(dest.read_bytes()).hexdigest()}

torch.set_num_threads(4); torch.set_num_interop_threads(1); torch.manual_seed(20261225+SHARD*7919+(1 if RETAKE else 0))
model = Qwen3TTSModel.from_pretrained(snapshot_download(MODEL,revision=REVISION),device_map="cpu",dtype=torch.bfloat16,attn_implementation="sdpa")
assert "ryan" in [s.lower() for s in model.get_supported_speakers()]
print(f"Ryan model loaded, shard {SHARD}/{SHARDS}: {len(MINE)} lines",flush=True)
records=[]
for start in range(0,len(MINE),4):
    batch = MINE[start:start+4]; t0=time.monotonic()
    with torch.inference_mode():
        wavs,sr = model.generate_custom_voice(text=[b[2] for b in batch],language=["English"]*len(batch),speaker=["Ryan"]*len(batch),instruct=[DIRECTION[b[3]] for b in batch],max_new_tokens=256)
    for (index,slug,text,kind),wav in zip(batch,wavs,strict=True):
        try: records.append(encode(index,slug,text,kind,wav,sr))
        except ValueError as e:
            pass
            print("Skipped a take:",e,flush=True)
    print(f"Rendered {len(records)}/{len(MINE)} (batch {time.monotonic()-t0:.1f}s)",flush=True)
    (OUT/f"manifest-{'retake2-' if RETAKE else ''}{SHARD}.json").write_text(json.dumps({"model":MODEL,"revision":REVISION,"speaker":"Ryan","direction":DIRECTION,"qa":"Decoded duration, mean/peak levels and SHA-256 checked; no subjective audition or ASR claimed.","clips":records},indent=2)+"\n")
assert records

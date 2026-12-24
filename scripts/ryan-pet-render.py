"""Render BallZ Ball Pet lines with Qwen's stock Ryan speaker (pinned revision).
Adapted from the approved racing renderer: same model, revision, encoding and checks."""
import hashlib, json, math, os, pathlib, subprocess, sys, time
import numpy as np
import soundfile as sf
import torch
from huggingface_hub import snapshot_download
from qwen_tts import Qwen3TTSModel

MODEL = "Qwen/Qwen3-TTS-12Hz-1.7B-CustomVoice"
REVISION = "0c0e3051f131929182e2c023b9537f8b1c68adfe"
COACH = "Natural grounded adult male live sports commentator. Friendly, clear, calm but energetic instructions for a child. Speak the complete sentence in one natural continuous phrase. Clearly pronounce every word at normal pace. Do not rush or clip the ending. Speak only the line."
CHEER = "Natural grounded adult male live sports commentator. Warm, excited, genuine delight for a child playing with a cute pet. Speak the complete line in one natural continuous phrase at normal pace. Do not rush or clip the ending. Speak only the line."
NAME = "Natural grounded adult male live sports commentator announcing a cute pet's name to a child, bright and warm. Say only the name, clearly, at normal speed, with a complete natural finish."
WHISPER = "Natural grounded adult male live sports commentator speaking softly and gently, almost a whisper, so a sleeping pet is not woken. Warm and calm. Clearly pronounce every word at normal pace. Do not clip the ending. Speak only the line."

LINES = [
 (190,"welcome-to-ball-pet","Welcome to Ball Pet!","coach"),
 (191,"pick-your-pet","Pick your pet!","coach"),
 (192,"jelly-blob","Jelly Blob!","name"),
 (193,"baby-dragon","Baby Dragon!","name"),
 (194,"sleepy-hamster","Sleepy Hamster!","name"),
 (195,"little-robot","Little Robot!","name"),
 (196,"space-puppy","Space Puppy!","name"),
 (197,"your-pet-lives-inside-your-ball","Your pet lives inside your ball!","coach"),
 (198,"tilt-your-ball-to-roll-it-around","Tilt your ball to roll it around.","coach"),
 (199,"give-it-a-shake","Give it a shake!","coach"),
 (200,"toss-it-up","Toss it up!","coach"),
 (201,"rock-it-gently-like-a-baby","Rock it gently, like a baby.","coach"),
 (202,"hold-still-for-a-nap","Hold still for a nap.","coach"),
 (203,"uh-oh-somebody-s-dizzy","Uh oh! Somebody's dizzy!","cheer"),
 (204,"shh-it-s-sleeping","Shh. It's sleeping.","whisper"),
 (205,"you-found-every-move","You found every move!","cheer"),
 (206,"your-pet-loves-you","Your pet loves you!","cheer"),
 (207,"pick-a-new-pet","Pick a new pet!","coach"),
]

SHARD = int(os.environ.get("SHARD","0")); SHARDS = int(os.environ.get("SHARDS","1"))
MINE = [l for i,l in enumerate(LINES) if i % SHARDS == SHARD]
DIRECTION = {"coach":COACH,"cheer":CHEER,"name":NAME,"whisper":WHISPER}
OUT = pathlib.Path("ryan-pet-generated"); OUT.mkdir(exist_ok=True)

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
    short = kind=="name" or len(text.split())<=2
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

torch.set_num_threads(4); torch.set_num_interop_threads(1); torch.manual_seed(20261224)
model = Qwen3TTSModel.from_pretrained(snapshot_download(MODEL,revision=REVISION),device_map="cpu",dtype=torch.bfloat16,attn_implementation="sdpa")
assert "ryan" in [s.lower() for s in model.get_supported_speakers()]
print(f"Ryan model loaded, shard {SHARD}/{SHARDS}: {len(MINE)} lines",flush=True)
records=[]
for start in range(0,len(MINE),4):
    batch = MINE[start:start+4]; t0=time.monotonic()
    with torch.inference_mode():
        wavs,sr = model.generate_custom_voice(text=[b[2] for b in batch],language=["English"]*len(batch),speaker=["Ryan"]*len(batch),instruct=[DIRECTION[b[3]] for b in batch],max_new_tokens=256)
    for (index,slug,text,kind),wav in zip(batch,wavs,strict=True):
        records.append(encode(index,slug,text,kind,wav,sr))
    print(f"Rendered {len(records)}/{len(MINE)} (batch {time.monotonic()-t0:.1f}s)",flush=True)
    (OUT/f"manifest-{SHARD}.json").write_text(json.dumps({"model":MODEL,"revision":REVISION,"speaker":"Ryan","direction":DIRECTION,"qa":"Decoded duration, mean/peak levels and SHA-256 checked; no subjective audition or ASR claimed.","clips":records},indent=2)+"\n")
assert len(records)==len(MINE)

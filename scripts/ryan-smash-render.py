"""Render BallZ Smash Shop lines with Qwen's stock Ryan speaker (pinned revision).
Adapted from the approved racing renderer: same model, revision, encoding and checks."""
import hashlib, json, math, os, pathlib, subprocess, sys, time
import numpy as np
import soundfile as sf
import torch
from huggingface_hub import snapshot_download
from qwen_tts import Qwen3TTSModel

MODEL = "Qwen/Qwen3-TTS-12Hz-1.7B-CustomVoice"
REVISION = "0c0e3051f131929182e2c023b9537f8b1c68adfe"
COACH = "Natural grounded adult male live sports commentator running a fun workshop game show. Friendly, clear, energetic instructions for a family. Speak the complete sentence in one natural continuous phrase. Clearly pronounce every word at normal pace. Do not rush or clip the ending. Speak only the line."
CHEER = "Natural grounded adult male live sports commentator. Big, warm, genuinely excited reaction to a great hit in a family party game. Speak the complete line in one natural continuous phrase at normal pace. Do not rush or clip the ending. Speak only the line."
OOPS = "Natural grounded adult male live sports commentator. Playful, friendly, light-hearted reaction to a near miss in a family party game, never mean. Speak the complete line in one natural continuous phrase at normal pace. Do not rush or clip the ending. Speak only the line."

LINES = [
 (300,"smash-welcome","Welcome to the Smash Shop! Let's get to work.","coach"),
 (301,"smash-how-many-smashers","How many smashers?","coach"),
 (302,"smash-pick-a-job","Pick a job!","coach"),
 (303,"smash-smash-it","Smash it!","cheer"),
 (304,"smash-nail-intro","Smash when the hammer is right over the nail!","coach"),
 (305,"smash-wood-intro","Smash when the axe lines up with the log!","coach"),
 (306,"smash-moles-intro","Smash the moles. Don't hit the bunny!","coach"),
 (307,"smash-bell-intro","Smash as hard as you can and ring the bell!","coach"),
 (308,"smash-smith-intro","Smash the sword while it's glowing hot!","coach"),
 (309,"smash-coconut-intro","Smash when the crack is on top!","coach"),
 (310,"smash-plates-intro","Smash the plates right in the middle!","coach"),
 (311,"smash-bullseye","Bullseye!","cheer"),
 (312,"smash-great-hit","Great hit!","cheer"),
 (313,"smash-good-hit","Good hit!","cheer"),
 (314,"smash-missed-it","Missed it!","oops"),
 (315,"smash-monster-smash","Monster smash!","cheer"),
 (316,"smash-ding-ding-ding","Ding ding ding!","cheer"),
 (317,"smash-watch-the-thumb","Ouch! Watch the thumb!","oops"),
 (318,"smash-not-the-bunny","Hey, not the bunny!","oops"),
 (319,"smash-too-cold","Too cold! Wait for the glow.","oops"),
 (320,"smash-clean-split","Clean split!","cheer"),
 (321,"smash-stuck-swing-bigger","Stuck! Swing bigger!","oops"),
 (322,"smash-cracked-it-open","Cracked it open!","cheer"),
 (323,"smash-pass-the-ball","Pass the ball to the next smasher!","coach"),
 (324,"smash-next-job","Next job!","coach"),
 (325,"smash-last-job","Last job of the day!","coach"),
 (326,"smash-shift-over","Shift over! Here's the board.","coach"),
 (327,"smash-champion","Smash Shop champion!","cheer"),
 (328,"smash-bigger-smash","Bigger smash!","coach"),
 (329,"smash-almost-rang-the-bell","Almost rang the bell!","oops"),
]
SHARD = int(os.environ.get("SHARD","0")); SHARDS = int(os.environ.get("SHARDS","1"))
MINE = [l for i,l in enumerate(LINES) if i % SHARDS == SHARD]
# Retakes: every shard renders the same few lines with its own seed, so each line gets several independent takes.
RETAKE = [(300,"smash-welcome","Welcome to the Smash Shop!","coach"),(301,"smash-how-many-smashers","How many smashers?","coach"),(305,"smash-wood-intro","Smash when the axe lines up with the log!","coach"),(309,"smash-coconut-intro","Smash when the crack is on top!","coach"),(313,"smash-good-hit","Good hit!","cheer"),(317,"smash-watch-the-thumb","Ouch! Watch the thumb!","oops"),(319,"smash-too-cold","Too cold! Wait for the glow.","oops"),(321,"smash-stuck-swing-bigger","Stuck! Swing bigger!","oops"),(325,"smash-last-job","Last job of the day!","coach"),(329,"smash-almost-rang-the-bell","Almost rang the bell!","oops")]
if RETAKE:
    MINE = [(i,s+"-take"+str(SHARD)+"b",t,k) for (i,s,t,k) in RETAKE]
DIRECTION = {"coach":COACH,"cheer":CHEER,"oops":OOPS}
OUT = pathlib.Path("ryan-smash-generated"); OUT.mkdir(exist_ok=True)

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
    short = len(text.split())<=2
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

torch.set_num_threads(4); torch.set_num_interop_threads(1); torch.manual_seed(20261224+SHARD*7919+(17 if RETAKE else 0))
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
            if not RETAKE: raise
            print("Skipped a take:",e,flush=True)
    print(f"Rendered {len(records)}/{len(MINE)} (batch {time.monotonic()-t0:.1f}s)",flush=True)
    (OUT/f"manifest-{'retake2-' if RETAKE else ''}{SHARD}.json").write_text(json.dumps({"model":MODEL,"revision":REVISION,"speaker":"Ryan","direction":DIRECTION,"qa":"Decoded duration, mean/peak levels and SHA-256 checked; no subjective audition or ASR claimed.","clips":records},indent=2)+"\n")
assert len(records)==len(MINE) or (RETAKE and records)

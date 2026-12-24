"""Render BallZ Math Lab lines with Qwen's stock Ryan speaker (pinned revision).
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
CHEER = "Natural grounded adult male live sports commentator. Warm, excited, genuine celebration for a child who just finished a math round. Speak the complete line in one natural continuous phrase at normal pace. Do not rush or clip the ending. Speak only the line."
NUMBER = "Natural grounded adult male live sports commentator counting along with a child. Say the single number clearly and brightly at normal speed, with a complete natural finish. No other words."

LINES = [
 (104,"welcome-to-math-lab","Welcome to Math Lab!","coach"),
 (105,"how-old-are-you","How old are you?","coach"),
 (106,"pick-a-game","Pick a game!","coach"),
 (107,"watch-me-first","Watch me first.","coach"),
 (108,"shake-the-ball-and-count","Shake the ball and count!","coach"),
 (109,"now-shake-some-more","Now shake some more!","coach"),
 (110,"toss-and-catch-to-count","Toss and catch to count!","coach"),
 (111,"spin-the-ball-to-roll-the-dice","Spin the ball to roll the dice!","coach"),
 (112,"tap-red-to-hop-forward-tap-blue-to-hop-back","Tap red to hop forward. Tap blue to hop back.","coach"),
 (113,"tap-green-to-lock-it-in","Tap green to lock it in.","coach"),
 (114,"which-one-is-bigger","Which one is bigger?","coach"),
 (115,"which-one-is-smaller","Which one is smaller?","coach"),
 (116,"how-many","How many?","coach"),
 (117,"what-time-is-it","What time is it?","coach"),
 (118,"let-s-count-together","Let's count together!","coach"),
 (119,"correct","Correct!","cheer"),
 (120,"you-got-it","You got it!","cheer"),
 (121,"awesome","Awesome!","cheer"),
 (122,"great-counting","Great counting!","cheer"),
 (123,"super-streak","Super streak!","cheer"),
 (124,"so-close-try-again","So close! Try again.","coach"),
 (125,"good-try-here-s-the-answer","Good try! Here's the answer.","coach"),
 (126,"you-finished-great-job","You finished! Great job!","cheer"),
 (127,"nice-work-you-re-getting-stronger","Nice work! You're getting stronger!","cheer"),
 (128,"amazing-you-re-a-math-star","Amazing! You're a math star!","cheer"),
 (129,"perfect-score-you-re-a-math-superhero","Perfect score! You're a math superhero!","cheer"),
 (130,"round-done-nice-effort","Round done. Nice effort.","cheer"),
 (131,"wow-you-crushed-it-math-legend","Wow, you crushed it! Math legend!","cheer"),
 (132,"perfect-round-certified-math-genius","Perfect round! Certified math genius!","cheer"),
 (133,"let-s-play-another-round","Let's play another round!","coach"),
]
WORDS = ["Zero","One","Two","Three","Four","Five","Six","Seven","Eight","Nine","Ten","Eleven","Twelve","Thirteen","Fourteen","Fifteen","Sixteen","Seventeen","Eighteen","Nineteen","Twenty"]
for n,w in enumerate(WORDS):
    LINES.append((134+n,"num-"+str(n),w+".","number"))
for k,w in enumerate(["Thirty","Forty","Fifty","Sixty","Seventy","Eighty","Ninety","One hundred"]):
    LINES.append((155+k,"num-"+str(30+10*k),w+".","number"))

SHARD = int(os.environ.get("SHARD","0")); SHARDS = int(os.environ.get("SHARDS","1"))
MINE = [l for i,l in enumerate(LINES) if i % SHARDS == SHARD]
# Retakes: every shard renders the same few lines with its own seed, so each line gets several independent takes.
RETAKE = [(142,"num-8","Eight.","number"),(145,"num-11","Eleven!","number"),(145,"num-11b","Eleven.","number"),(150,"num-16","Sixteen.","number"),(161,"num-90","Ninety.","number")]
if RETAKE:
    MINE = [(i,s+"-take"+str(SHARD)+"b",t,k) for (i,s,t,k) in RETAKE]
DIRECTION = {"coach":COACH,"cheer":CHEER,"number":NUMBER}
OUT = pathlib.Path("ryan-math-generated"); OUT.mkdir(exist_ok=True)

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
    short = kind=="number" or len(text.split())<=2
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

torch.set_num_threads(4); torch.set_num_interop_threads(1); torch.manual_seed(20261224+SHARD*7919+(1 if RETAKE else 0))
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

"""Render BallZ Rhythm Rescue lines with Qwen's stock Ryan speaker (pinned revision).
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
CHEER = "Natural grounded adult male live sports commentator. Warm, excited, genuine celebration for a child who just finished a song in a music game. Speak the complete line in one natural continuous phrase at normal pace. Do not rush or clip the ending. Speak only the line."
TITLE = "Natural grounded adult male live sports commentator, warmly announcing the name of a song to a child, like a friendly radio host. Say only the song title, clearly, at normal pace, with a complete natural finish."
WORD = "Natural grounded adult male live sports commentator. Say the single word clearly and brightly at normal speed, with a complete natural finish. No other words."

LINES = [
 (400,"welcome-to-rhythm-rescue","Welcome to Rhythm Rescue!","cheer"),
 (401,"tip-the-ball-to-pick-a-song","Tip the ball to pick a song.","coach"),
 (402,"shake-to-choose","Shake to choose!","coach"),
 (403,"pick-easy-medium-or-hard","Pick easy, medium, or hard.","coach"),
 (404,"easy","Easy.","word"),
 (405,"medium","Medium.","word"),
 (406,"hard","Hard.","word"),
 (407,"hit-the-ball-when-a-note-reaches-the-line","Hit the ball when a note reaches the line!","coach"),
 (408,"shake-the-gold-notes-for-bonus-stars","Shake the gold notes for bonus stars!","coach"),
 (409,"song-rescued","Song rescued!","cheer"),
 (410,"amazing-rhythm","Amazing rhythm!","cheer"),
 (411,"nice-rhythm","Nice rhythm!","cheer"),
 (412,"you-saved-the-song","You saved the song!","cheer"),
 (413,"shake-to-play-again","Shake to play again!","coach"),
 (414,"listen-for-the-beat","Listen for the beat.","coach"),
 (420,"twinkle-twinkle-little-star","Twinkle, Twinkle, Little Star","title"),
 (421,"mary-had-a-little-lamb","Mary Had a Little Lamb","title"),
 (422,"row-row-row-your-boat","Row, Row, Row Your Boat","title"),
 (423,"old-macdonald-had-a-farm","Old MacDonald Had a Farm","title"),
 (424,"london-bridge","London Bridge","title"),
 (425,"the-itsy-bitsy-spider","The Itsy Bitsy Spider","title"),
 (426,"frere-jacques","Frère Jacques","title"),
 (427,"jingle-bells","Jingle Bells","title"),
 (428,"we-wish-you-a-merry-christmas","We Wish You a Merry Christmas","title"),
 (429,"ode-to-joy","Ode to Joy","title"),
 (430,"fur-elise","Für Elise","title"),
 (431,"the-can-can","The Can-Can","title"),
 (432,"in-the-hall-of-the-mountain-king","In the Hall of the Mountain King","title"),
 (433,"when-the-saints-go-marching-in","When the Saints Go Marching In","title"),
 (434,"the-william-tell-overture","The William Tell Overture","title"),
 (435,"take-me-out-to-the-ball-game","Take Me Out to the Ball Game","title"),
 (436,"the-entertainer","The Entertainer","title"),
]

SHARD = int(os.environ.get("SHARD","0")); SHARDS = int(os.environ.get("SHARDS","1"))
MINE = [l for i,l in enumerate(LINES) if i % SHARDS == SHARD]
# Retakes: every shard renders the same few lines with its own seed, so each line gets several independent takes.
RETAKE = [(440,"yankee-doodle","Yankee Doodle","title"),(441,"deck-the-halls","Deck the Halls","title"),(442,"joy-to-the-world","Joy to the World","title"),(443,"silent-night","Silent Night","title"),(444,"auld-lang-syne","Auld Lang Syne","title"),(445,"brahms-lullaby","Brahms' Lullaby","title"),(446,"mozarts-little-night-music","Mozart's Little Night Music","title"),(447,"turkish-march","Turkish March","title"),(448,"minuet-in-g","Minuet in G","title"),(449,"pop-goes-the-weasel","Pop Goes the Weasel","title"),(450,"this-old-man","This Old Man","title"),(451,"greensleeves","Greensleeves","title"),(452,"here-comes-the-bride","Here Comes the Bride","title")]
if RETAKE:
    MINE = [(i,s+"-take"+str(SHARD)+"b",t,k) for (i,s,t,k) in RETAKE]
DIRECTION = {"coach":COACH,"cheer":CHEER,"title":TITLE,"word":WORD}
OUT = pathlib.Path("ryan-rhythm-generated"); OUT.mkdir(exist_ok=True)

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
    short = kind=="word" or len(text.split())<=2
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
            if not RETAKE: raise
            print("Skipped a take:",e,flush=True)
    print(f"Rendered {len(records)}/{len(MINE)} (batch {time.monotonic()-t0:.1f}s)",flush=True)
    (OUT/f"manifest-{'retake4-' if RETAKE else ''}{SHARD}.json").write_text(json.dumps({"model":MODEL,"revision":REVISION,"speaker":"Ryan","direction":DIRECTION,"qa":"Decoded duration, mean/peak levels and SHA-256 checked; no subjective audition or ASR claimed.","clips":records},indent=2)+"\n")
assert len(records)==len(MINE) or (RETAKE and records)

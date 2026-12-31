"""Generate independent BallZ Ryan game audio using Qwen's stock speaker."""
import hashlib, json, math, pathlib, re, subprocess, time
import numpy as np
import soundfile as sf
import torch
from huggingface_hub import snapshot_download
from qwen_tts import Qwen3TTSModel

MODEL = "Qwen/Qwen3-TTS-12Hz-1.7B-CustomVoice"
REVISION = "0c0e3051f131929182e2c023b9537f8b1c68adfe"
COACH = "Natural grounded adult male live sports commentator hosting a game show for adults. Friendly, clear, playful and energetic. Speak the complete sentence in one natural continuous phrase. Clearly pronounce every word at normal pace. Do not rush or clip the ending. Speak only the line."
LETTER = "Natural grounded adult male live sports commentator announcing a player. Say only the name of this single letter of the alphabet, clearly and energetically, at normal speed, with a natural finish. No other words."
CUES = [('line', 'Welcome to Spin or Bust!'), ('line', 'Spin the ball to spin the wheel. Then bank it, or spin again!'), ('line', 'Round one. Warm up!'), ('line', 'Round two. The stakes go up!'), ('line', 'Round three. High rollers!'), ('line', "Final spin! Who's going all in?"), ('line', 'Spin it!'), ('line', 'Give it a big spin!'), ('line', 'Nice!'), ('line', 'Big money!'), ('line', 'Bank it, or spin again?'), ('line', 'Banked!'), ('line', 'Double! Your turn just doubled!'), ('line', "Whammy! It's all gone!"), ('line', 'Ouch. Whammy!'), ('line', 'Steal! Pick who to rob.'), ('line', 'Showdown! Highest toss keeps the points!'), ('line', 'Toss it high!'), ('line', 'Swap! Trade scores with anyone.'), ('line', 'Room vote! On three, everybody point!'), ('line', 'Mystery box! Keep it, or give it away.'), ('line', 'Jackpot!'), ('line', "Oh no. It's a Whammy!"), ('line', "You're on a hot streak. Somebody stop them!"), ('line', "You're in the lead!"), ('line', "You're up!"), ('line', 'Lost it all!'), ('line', 'All in! Here we go!'), ('line', 'Playing it safe.'), ('line', 'Drink up! Two sips.'), ('line', 'Give out your sips!'), ('line', 'Wins Spin or Bust!'), ('line', "That's the game!"), ('letter', 'A.'), ('letter', 'B.'), ('letter', 'C.'), ('letter', 'D.'), ('letter', 'E.'), ('letter', 'F.'), ('letter', 'G.'), ('letter', 'H.'), ('letter', 'I.'), ('letter', 'J.'), ('letter', 'K.'), ('letter', 'L.'), ('letter', 'M.'), ('letter', 'N.'), ('letter', 'O.'), ('letter', 'P.'), ('letter', 'Q.'), ('letter', 'R.'), ('letter', 'S.'), ('letter', 'T.'), ('letter', 'U.'), ('letter', 'V.'), ('letter', 'W.'), ('letter', 'X.'), ('letter', 'Y.'), ('letter', 'Z.')]
ASSETS = ['ryan-700-spin-welcome.mp3', 'ryan-701-spin-rules.mp3', 'ryan-702-spin-round-1.mp3', 'ryan-703-spin-round-2.mp3', 'ryan-704-spin-round-3.mp3', 'ryan-705-spin-final.mp3', 'ryan-706-spin-spin-it.mp3', 'ryan-707-spin-big-spin.mp3', 'ryan-708-spin-nice.mp3', 'ryan-709-spin-big-money.mp3', 'ryan-710-spin-bank-or-spin.mp3', 'ryan-711-spin-banked.mp3', 'ryan-712-spin-double.mp3', 'ryan-713-spin-whammy.mp3', 'ryan-714-spin-ouch-whammy.mp3', 'ryan-715-spin-steal.mp3', 'ryan-716-spin-showdown.mp3', 'ryan-717-spin-toss-high.mp3', 'ryan-718-spin-swap.mp3', 'ryan-719-spin-vote.mp3', 'ryan-720-spin-mystery.mp3', 'ryan-721-spin-jackpot.mp3', 'ryan-722-spin-mystery-whammy.mp3', 'ryan-723-spin-hot-streak.mp3', 'ryan-724-spin-leader.mp3', 'ryan-725-spin-your-turn.mp3', 'ryan-726-spin-lost-it-all.mp3', 'ryan-727-spin-all-in.mp3', 'ryan-728-spin-play-safe.mp3', 'ryan-729-spin-drink.mp3', 'ryan-730-spin-give-sips.mp3', 'ryan-731-spin-wins.mp3', 'ryan-732-spin-game-over.mp3', 'ryan-733-spin-letter-a.mp3', 'ryan-734-spin-letter-b.mp3', 'ryan-735-spin-letter-c.mp3', 'ryan-736-spin-letter-d.mp3', 'ryan-737-spin-letter-e.mp3', 'ryan-738-spin-letter-f.mp3', 'ryan-739-spin-letter-g.mp3', 'ryan-740-spin-letter-h.mp3', 'ryan-741-spin-letter-i.mp3', 'ryan-742-spin-letter-j.mp3', 'ryan-743-spin-letter-k.mp3', 'ryan-744-spin-letter-l.mp3', 'ryan-745-spin-letter-m.mp3', 'ryan-746-spin-letter-n.mp3', 'ryan-747-spin-letter-o.mp3', 'ryan-748-spin-letter-p.mp3', 'ryan-749-spin-letter-q.mp3', 'ryan-750-spin-letter-r.mp3', 'ryan-751-spin-letter-s.mp3', 'ryan-752-spin-letter-t.mp3', 'ryan-753-spin-letter-u.mp3', 'ryan-754-spin-letter-v.mp3', 'ryan-755-spin-letter-w.mp3', 'ryan-756-spin-letter-x.mp3', 'ryan-757-spin-letter-y.mp3', 'ryan-758-spin-letter-z.mp3']
OUT = pathlib.Path("ryan-spin-generated")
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
    asset = ASSETS[index-700]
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
        wavs, sr = model.generate_custom_voice(text=texts, language=["English"]*len(batch), speaker=["Ryan"]*len(batch), instruct=[LETTER if cat=="letter" else COACH for cat,cue in batch], max_new_tokens=256)
    for j,((category,cue),wav) in enumerate(zip(batch,wavs,strict=True),start+700):
        records.append(encode(j,category,cue,wav,sr))
    print(f"Rendered {len(records)}/{len(CUES)} in batch time {time.monotonic()-t0:.1f}s",flush=True)
    (OUT/"manifest.json").write_text(json.dumps({"model":MODEL,"revision":REVISION,"speaker":"Ryan","direction":{"letter":LETTER,"coach":COACH},"qa":"Decoded audio duration, mean/peak levels and SHA-256 checked; no subjective audition or ASR claimed.","clips":records},indent=2)+"\n")
assert len(records)==len(CUES)
assert all(r['seconds']>0.5 for r in records)

"""Render the 8 Ballz answer voice with Kokoro-82M (Apache-2.0), on a CI runner.
Temporary render-branch script: not for main."""
import json, os, subprocess, hashlib
import numpy as np, soundfile as sf
from kokoro import KPipeline

VOICE = os.environ.get('EB_VOICE', 'af_heart')
lines = json.load(open('scripts/eight-ballz-voice-lines.json'))
out = 'eight-ballz-voice'
os.makedirs(out, exist_ok=True)
pipe = KPipeline(lang_code='a')
NORMAL = "highpass=f=70,aecho=0.85:0.55:70|140:0.22|0.12,loudnorm=I=-19:TP=-2:LRA=7,apad=pad_dur=0.6"
SPOOKY = "highpass=f=70,aecho=0.85:0.7:110|230|380:0.32|0.22|0.14,lowpass=f=7000,loudnorm=I=-19:TP=-2:LRA=7,apad=pad_dur=0.8"
report = []
for ln in lines:
    speed = 0.86 if ln['spooky'] else 0.94
    chunks = [a for _, _, a in pipe(ln['text'], voice=VOICE, speed=speed)]
    audio = np.concatenate([np.asarray(c) for c in chunks]) if chunks else np.zeros(1)
    raw = f'/tmp/{ln["id"]}.wav'
    sf.write(raw, audio, 24000)
    mp3 = f'{out}/{ln["id"]}.mp3'
    subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-i', raw, '-af', SPOOKY if ln['spooky'] else NORMAL,
                    '-ac', '1', '-ar', '24000', '-b:a', '64k', mp3], check=True)
    dur = float(subprocess.run(['ffprobe', '-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', mp3],
                               capture_output=True, text=True).stdout.strip())
    report.append({'id': ln['id'], 'text': ln['text'], 'seconds': round(dur, 2),
                   'sha256': hashlib.sha256(open(mp3, 'rb').read()).hexdigest()})
    print(ln['id'], round(dur, 2), ln['text'], flush=True)
json.dump({'voice': VOICE, 'model': 'hexgrad/Kokoro-82M', 'license': 'Apache-2.0', 'clips': report},
          open(f'{out}/manifest.json', 'w'), indent=1)

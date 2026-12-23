"""Update BallZ official phrase bank from measured render manifest; no fake assets."""
from pathlib import Path
import json, hashlib, re, sys
repo=Path.cwd()
render=Path(sys.argv[1]) if len(sys.argv)>1 else Path('ryan-generated/manifest.json')
new=json.loads(render.read_text())
assert new['speaker'].lower()=='ryan' and new['revision']=='0c0e3051f131929182e2c023b9537f8b1c68adfe'
clips=new['clips']; assert len(clips)==25 and [c['index'] for c in clips]==list(range(90,115))
for c in clips:
    path=repo/'dist/console-shell/voice'/c['asset']
    assert path.is_file() and hashlib.sha256(path.read_bytes()).hexdigest()==c['sha256'], c
    assert 0<c['seconds']<5 and c['peak_dbfs']<=-3.8
p=repo/'dist/console-shell/voice-pack.js'
s=p.read_text()
assert 'ryan-90-' not in s
lines=[]
for c in clips:
    key=re.sub(r'[.!?]+$','',c['cue'].strip()).lower()
    lines.append(f' {json.dumps(key)}: {json.dumps("console-shell/voice/"+c["asset"])}')
p.write_text(s.rstrip().removesuffix('});').rstrip()+',\n'+',\n'.join(lines)+'\n});\n')
p=repo/'docs/BALLZ-VOICE-PACK.md';s=p.read_text()
addition='## Hype and sports reaction bank (25 additional cues)\n\n'+'\n'.join('- '+c['cue'] for c in clips)+'\n\nThe new calls use confirmed game outcomes: bowling strike/spare/turkey and a nine-pin first roll; genuine golf hole-in-one, birdie, eagle or a special par putt; limited full-court scoring and defensive plays; one confirmed racing boost and measured photo-finishes; accepted trivia and excellent or exact Price This! results. Basketball coach cues, general exclamations and pass praise are available for future reliable triggers rather than adding constant narration. The original master mute, page/round validity and non-overlap rules remain in effect.\n\n'
s=s.replace('## Reuse a recording in a new feature',addition+'## Reuse a recording in a new feature')
s=s.replace('Model and clip provenance, measured levels, duration, checksum and automated speech recognition results are in BALLZ-VOICE-RECORDINGS.json.','The additional 25 game reactions are independently generated from the same pinned Ryan model revision on the free CPU runner. Measured levels, duration and checksums are in BALLZ-VOICE-RECORDINGS.json; automated speech recognition results there apply to the original 89 recordings only. The new recordings have not yet been subjectively auditioned on a TV and Ball2 setup.')
s=s.replace('The list above describes the original archived 89-clip recording session, not the current playback allowlist.','The original 89-clip sections above describe the archived recording session, not the current playback allowlist. The new 25-clip hype bank is active.')
p.write_text(s)
p=repo/'docs/BALLZ-VOICE-LICENSE.md';s=p.read_text().replace('The 89 local audio cues','The 89 original voice cues and 25 additional hype recordings');p.write_text(s)
p=repo/'docs/BALLZ-VOICE-RECORDINGS.json'; data=json.loads(p.read_text())
assert len(data['clips'])==89
data['hype_phrase_count']=25
data['hype_render']={k:v for k,v in new.items() if k!='clips'}
data['clips']+=clips
p.write_text(json.dumps(data,indent=2,ensure_ascii=False)+'\n')
p=repo/'tests/ballz-voice.cjs';s=p.read_text()
s=s.replace('89-RETIRED.length','114-RETIRED.length').replace('report.clips.length,89','report.clips.length,114').replace('!c.existing).length,50','!c.existing).length,75').replace('docCues.length,89','docCues.length,114')
s=s.replace("assert.equal(docCues.length,114);","assert.equal(docCues.length,114);\nassert.equal(report.hype_phrase_count,25);assert.equal(report.hype_render.speaker,'Ryan');assert.equal(report.hype_render.revision,report.model_revision);")
p.write_text(s)

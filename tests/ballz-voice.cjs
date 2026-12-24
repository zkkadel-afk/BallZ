const assert=require('node:assert/strict'),fs=require('node:fs');
const {create,chooseVoice,normalize,familyCue,RETIRED}=require('../dist/console-shell/ballz-voice.js');
const voices=[
 {name:'Microsoft David Desktop',voiceURI:'David',lang:'en-US',localService:true},
 {name:'Google US English',voiceURI:'Google US English',lang:'en-US'},
 {name:'Microsoft Jenny Online (Natural)',voiceURI:'Jenny',lang:'en-US'},
 {name:'Ava (Premium)',voiceURI:'Ava premium',lang:'en-US',localService:true},
 {name:'French Neural',voiceURI:'French',lang:'fr-FR'}
];
assert.equal(chooseVoice(voices).name,'Ava (Premium)');
assert.equal(chooseVoice(voices.slice(0,2)).name,'Google US English');
assert.equal(chooseVoice([voices[0]]),null);
assert.equal(normalize(' Tap green.  '),'tap green');
let time=0,muted=false,hidden=false,spoken=[],cancelled=0,current,available=voices;
class Utterance{constructor(text){this.text=text}}
const synth={getVoices:()=>available,get speaking(){return !!current},get pending(){return false},speak(u){current=u;spoken.push(u)},cancel(){current=null;cancelled++}};
const finish=()=>{const u=current;current=null;u?.onend?.()};
const api=create({synthesis:synth,Utterance,muted:()=>muted,hidden:()=>hidden,now:()=>time});
assert(api.speak('Tap green to choose.',{channel:'lobby',priority:0,volume:.50}));assert.equal(current.voice.name,'Ava (Premium)');assert.equal(current.pitch,1);assert.equal(current.rate,.98);assert.equal(current.volume,.5);
assert(!api.speak('Another reminder',{channel:'lobby',priority:0}));
assert(api.speak('Tap red.',{channel:'practice',priority:3}));assert.equal(cancelled,0);assert.equal(current.text,'Tap green to choose.');finish();assert.equal(current.text,'Tap red.');assert(!api.stop('lobby'));assert(api.stop('practice'));
time=2000;assert(api.speak('Tap blue.'));finish();assert(!api.speaking);assert(!api.speak('Tap blue!'),'duplicate cue suppressed');
time=4000;muted=true;assert(!api.speak('Tap red'));muted=false;hidden=true;assert(!api.speak('Tap red'));hidden=false;
available=[voices[0]];assert(!api.speak('Tap red'),'no robotic fallback');
available=voices;assert(api.speak('Tap red'));finish();
let audio,clips={'swish':'console-shell/voice/swish.mp3'};
const player=create({clips:()=>clips,synthesis:synth,Utterance,makeAudio:src=>(audio={src,volume:1,play(){return Promise.resolve()},pause(){this.paused=true}}),now:()=>time});
assert(player.speak('Swish!',{channel:'basketball'}));assert.equal(audio.src,clips.swish);assert.equal(audio.volume,.64);assert.equal(current,null);assert(player.stop('basketball'));assert(audio.paused);
time+=3000;assert(player.speak('Swish!'));audio.onerror();assert.equal(current.text,'Swish!');finish();
for(const f of ['index.html','putt-club.html']){
 const html=fs.readFileSync('dist/'+f,'utf8');
 for(const caller of ['racing/game.js','basketball/game.js','menu-controls.js','quick-key.js'])assert(html.indexOf('ballz-voice.js')<html.indexOf(caller));
 assert(html.indexOf('master-sound.js')<html.indexOf('ballz-voice.js'));
}
for(const f of ['dist/racing/game.js','dist/basketball/game.js','dist/console-controls/menu-controls.js','dist/console-controls/quick-key.js'])assert(!/speechSynthesis|SpeechSynthesisUtterance/.test(fs.readFileSync(f,'utf8')),f);
console.log('BallZ host: natural-voice selection, no robotic default, shared priority, deduplication, volume, mute/visibility, recorded clip preference and all live callers passed.');
// The official recording pack is complete, independently synthesized,
// and plays only the authored voice, not a different native speaker.
const vm=require('node:vm'),path=require('node:path'),crypto=require('node:crypto');
const ctx={window:{}};vm.runInNewContext(fs.readFileSync('dist/console-shell/voice-pack.js','utf8'),ctx);
const manifest=ctx.window.BallZVoicePack;
const report=JSON.parse(fs.readFileSync('docs/BALLZ-VOICE-RECORDINGS.json','utf8'));
assert.equal(Object.keys(manifest).length,159-RETIRED.length);assert.equal(report.clips.length,159);
assert.equal(report.clips.filter(c=>c.existing).length,41);assert.equal(report.clips.filter(c=>!c.existing).length,118);
const docCues=fs.readFileSync('docs/BALLZ-VOICE-PACK.md','utf8').split('\n').filter(x=>x.startsWith('- ')).map(x=>x.slice(2));
assert.equal(docCues.length,159);
for(const cue of docCues){
 const src=manifest[normalize(cue)];
 if(RETIRED.includes(normalize(cue))){assert.equal(src,undefined,cue);continue;}
 assert(src&&src.startsWith('console-shell/voice/')&&src.endsWith('.mp3'),cue);
 const asset=fs.readFileSync(path.join('dist',src));assert(asset.length>2048,cue);
 const measured=report.clips.find(c=>c.cue===cue);
 assert(measured&&measured.seconds>0&&measured.seconds<(measured.index>=93?9:5)&&measured.peak_dbfs<=-3.8,cue);
 assert.equal(crypto.createHash('sha256').update(asset).digest('hex'),measured.sha256,cue);
}
for (const f of ['index.html','putt-club.html']){
 const html=fs.readFileSync('dist/'+f,'utf8');
 assert(html.indexOf('voice-pack.js')>0&&html.indexOf('voice-pack.js')<html.indexOf('ballz-voice.js'));
}
const official=create({clips:()=>manifest,synthesis:synth,Utterance,allowNative:()=>false,makeAudio:src=>(audio={src,volume:1,play(){return Promise.resolve()},pause(){this.paused=true}}),now:()=>time});
assert.equal(official.speak('Unknown cue'),false);
time+=3000;assert(official.speak('Bonus round!',{channel:'future',priority:1}));
assert.equal(audio.src,manifest[normalize('Bonus round!')]);assert.equal(official.activeCue,'bonus round');assert(official.stop('future'));
time+=3000;
assert.equal(current,null);
assert(official.speak('Welcome to BallZ! Ready for an adventure?',{priority:0,volume:.5}));
assert.equal(audio.src,manifest[normalize('Welcome to BallZ! Ready for an adventure?')]);assert.equal(audio.volume,.5);
audio.onerror();assert.equal(current,null);assert.equal(official.speaking,false);
for(const cue of RETIRED)assert(!Object.hasOwn(manifest,cue),cue);
for(const cue of ['Keep going','You’re almost there!','Almost finished!','Don’t stop','Just like that','Keep it up','So close!','A little more power','Go harder']){
 assert.equal(familyCue(cue),'',cue);assert.equal(official.speak(cue),false,cue);
}
assert.equal(familyCue('Great job!'),'Well played.');
assert.equal(familyCue('Hold steady'),'Keep Ball2 steady in your hands.');
time+=3000;assert(official.speak('Great job!'));assert.equal(audio.src,manifest['well played']);official.stop();
time+=3000;assert(official.speak('Hold steady'));assert.equal(audio.src,manifest['keep ball2 steady in your hands']);official.stop();
assert(report.clips.find(c=>c.cue==='Toss.').seconds>=1.4,'the full toss recording includes its one-second tail');
for(const cue of ['Tap blue for left.','Tap red for right.','Toss.']){
 const clip=report.clips.find(c=>c.cue===cue);
 assert.equal(clip.synthesis.speaker,'Ryan');assert.equal(clip.synthesis.model_revision,report.model_revision);
 assert.equal(clip.synthesis.complete_utterance,true);assert.equal(clip.tempo,1);
 assert.equal(clip.synthesis.silent_tail_seconds,cue==='Toss.'?1:0);
}
for(const cue of ['Tap blue for left.','Tap red for right.'])assert(manifest[normalize(cue)],'new directions use the approved recorded voice');
console.log('Active family voice allowlist, retired/blocked phrases, approved replacements, recorded asset integrity, levels and no alternate voice verified.');

// Rapid physical play: never interrupt a sentence (including when the next
// cue has no authored audio), and never dump old basket calls back-to-back.
{
 let clock=0,quiet=false,visible=true,currentAudio=null,starts=[],interruptions=0;
 const pack={'ready':'ready.mp3','swish':'swish.mp3','nice basket':'basket.mp3','well played':'played.mp3',"time's up":'time.mp3'};
 const host=create({clips:()=>pack,allowNative:()=>false,now:()=>clock,muted:()=>quiet,hidden:()=>!visible,
  makeAudio:src=>({src,play(){assert.equal(currentAudio,null,'announcements must never overlap');currentAudio=this;starts.push(src);return Promise.resolve()},pause(){interruptions++;if(currentAudio===this)currentAudio=null;}})});
 const finishClip=()=>{const a=currentAudio;currentAudio=null;a?.onended?.()};
 const say=(words,extra={})=>host.speak(words,{channel:'court-games',priority:2,replace:true,...extra});
 const advance=ms=>clock+=ms;
 assert(say('Ready'));assert(say('Swish'));assert(say('Nice basket'));assert.equal(currentAudio.src,'ready.mp3');assert.equal(interruptions,0);
 assert.equal(say('Shoot again!'),false,'unknown cue neither stops active audio nor leaves a stale basket waiting');
 assert.equal(currentAudio.src,'ready.mp3');assert.equal(interruptions,0);finishClip();assert.equal(currentAudio,null);
 advance(2000);assert(say('Swish'));assert(say('Nice basket'));assert(say('Well played'));
 assert.equal(currentAudio.src,'swish.mp3');advance(400);finishClip();assert.equal(currentAudio.src,'played.mp3','only newest waiting phrase starts');finishClip();assert.equal(currentAudio,null);
 advance(2000);assert(say('Ready'));assert(say('Nice basket'));advance(1500);finishClip();assert.equal(currentAudio,null,'outdated waiting cue expires');
 advance(2000);assert(say('Ready'));assert(say("Time's up",{priority:3}));assert.equal(say('Nice basket'),false,'ordinary chatter cannot displace an important waiting result');
 advance(2000);finishClip();assert.equal(currentAudio.src,'time.mp3');finishClip();
 advance(2000);assert(say('Ready'));let relevant=true;assert(say('Nice basket',{valid:()=>relevant}));relevant=false;finishClip();assert.equal(currentAudio,null,'changed context cannot start waiting cue');
 advance(2000);assert(say('Ready'));assert(say('Swish'));assert(host.discard('court-games'));assert.equal(currentAudio.src,'ready.mp3');finishClip();assert.equal(currentAudio,null);
 advance(2000);assert(say('Ready'));assert(say('Swish'));assert(host.stop('court-games'));assert.equal(interruptions,1,'explicit pause may interrupt');assert.equal(currentAudio,null);assert(!host.speaking);
 advance(2000);assert(say('Ready'));assert(say('Swish'));quiet=true;finishClip();assert.equal(currentAudio,null,'mute prevents deferred speech');quiet=false;
 advance(2000);assert(say('Ready'));assert(say('Swish'));visible=false;finishClip();assert.equal(currentAudio,null,'hidden page prevents deferred speech');visible=true;
 assert.deepEqual(starts.slice(0,4),['ready.mp3','swish.mp3','played.mp3','ready.mp3']);
 console.log('Rapid basket events: complete sentences, missing-clip protection, latest cue only, expiration, priority, context, mute, and explicit pause passed.');
}

// The existing Ryan recordings provide selective, accurate court narration.
// Quick reactions remain visual/sonic; the music mixer observes speech state.
{
 let clock=0,audio=null,states=[],starts=[];
 const host=create({clips:()=>manifest,allowNative:()=>false,now:()=>clock,
  makeAudio:src=>({src,play(){starts.push(src);audio=this;return Promise.resolve()},pause(){audio=null;}})});
 const end=()=>{const old=audio;audio=null;old?.onended?.()};
 const unsub=host.subscribe(state=>states.push(state));
 const round={};const cue=(title,opts={})=>host.courtCue('arcade',title,{round,...opts});
 for(const title of ['Ready? Shoot!','Get ready','Catch gently','Hold steady','Shoot again!','Dribble!','Short!','Long!','SWISH!','Basket!'])assert(!cue(title),title);
 assert(cue('PERFECT!'));assert.equal(audio.src,manifest['nice basket']);
 assert(!cue('PERFECT!'),'ordinary repeat feedback cannot interrupt the current praise');
 assert(cue('Time!'));assert.equal(audio.src,manifest['nice basket']);const count=states.length;
 clock+=400;end();assert.equal(audio.src,manifest["time's up"]);assert.equal(states.length,count,'ducking holds continuously between queued recordings');
 end();assert.equal(states.at(-1),false);assert(!cue('Time!'),'one time-up cue per round');
 clock+=40000;assert(!cue('PERFECT!',{perfectStreak:9}),'one praise per arcade round');
 assert(cue('New high score'));end();
 const full={};const fullCue=(title,opts={})=>host.courtCue('full',title,{round:full,...opts});clock+=2000;
 for(const title of ['Toss + spin!','Tap blue in green!','Steal!','Blocked!','Great stop!','SWISH!','Switch sides!'])assert(!fullCue(title),title);
 assert(fullCue('Hold still'));assert.equal(audio.src,manifest['keep ball2 steady in your hands']);end();
 clock+=1000;assert(!fullCue('Perfect!'),'allow quiet play after the first instruction');
 clock+=13000;assert(!fullCue('Hold still'),'first grip cue only');assert(fullCue('Perfect!'));end();clock+=13000;
 assert(!fullCue('Perfect!',{perfectStreak:4}),'praise requires adequate spacing');clock+=20000;
 assert(!fullCue('Perfect!'),'routine repeated perfect shot is not an exceptional streak');
 assert(fullCue('Perfect!',{perfectStreak:3}));end();clock+=40000;
 assert(!fullCue('Perfect!',{perfectStreak:5}),'at most two praise cues in a full match');
 assert(fullCue('You win!'));assert.equal(audio.src,manifest['you win']);host.stop();
 const another={};clock+=2000;
 assert(!host.courtCue('full','Hold still',{round:another}),'no repetitive grip lesson on replay');
 assert(host.courtCue('full','Perfect!',{round:another}));end();
 unsub();assert(states.includes(true)&&states.includes(false));
 console.log('Selective court host: quiet ordinary play, perfect-only praise, exceptional streak, single clock cue, records, win and smooth mixer verified.');
}

for(const cue of ["Hold Ball2 like a steering wheel, red facing you. Toss to skip.","Tilt the ball forward, away from you, to speed up.","Tilt the ball backward, toward you, to slow down.","Hold your ball still. During the race, tap blue twice to pause."]){
 const clip=report.clips.find(c=>c.cue===cue);assert(clip&&manifest[normalize(cue)]);assert.equal(clip.synthesis.speaker,'Ryan');assert.equal(clip.synthesis.model_revision,report.model_revision);assert.equal(clip.synthesis.complete_utterance,true);assert.equal(clip.synthesis.silent_tail_seconds,.5);assert.equal(clip.tempo,1);
}

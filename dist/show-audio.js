/* BallZ ShowAudio — original browser-synthesized lounge groove and quiet game cues.
   No music files, external streams, subscriptions or copyrighted melodies.
   Audio is unlocked by a player gesture, scoped to the active game, and
   independently mixed at low levels with host speech ducking. */
(function(global){
 const cap=(n,lo,hi)=>Math.max(lo,Math.min(hi,n));
 const hz=n=>440*Math.pow(2,(n-69)/12);
 // An original eight-bar harmonic pattern with gentle syncopation.
 const bars=[
  {bass:48,notes:[60,64,67,74]},{bass:45,notes:[57,60,64,67]},
  {bass:41,notes:[60,65,69,72]},{bass:43,notes:[59,62,67,69]},
  {bass:48,notes:[60,64,69,74]},{bass:40,notes:[59,64,67,71]},
  {bass:41,notes:[57,60,65,69]},{bass:43,notes:[59,62,69,74]}
 ];
 // Verdict takes: [midi, offset, seconds, level, wave]. Wins climb, misses
 // fall softly, and a shuffled order keeps any one from wearing out.
 const TR='triangle',TAKES={
  success:[[[72,0,.17,.085,TR],[76,.085,.19,.08,TR],[79,.17,.27,.075,TR]],[[74,0,.16,.085,TR],[78,.08,.18,.08,TR],[81,.16,.28,.075,TR]],[[76,0,.11,.08,TR],[83,.1,.3,.078,TR],[88,.1,.2,.03]],[[69,0,.14,.08],[73,.07,.14,.08],[76,.14,.14,.078],[81,.21,.28,.07]],[[72,0,.1,.08,TR],[79,.09,.12,.08,TR],[84,.18,.28,.066,TR]]],
  miss:[[[65,0,.16,.073,TR],[60,.095,.25,.065,TR]],[[67,0,.14,.07,TR],[63,.1,.26,.064,TR]],[[62,0,.12,.07,TR],[62,.12,.1,.055,TR],[57,.22,.26,.064,TR]],[[66,0,.15,.068],[61,.1,.28,.066]]],
  neutral:[[[67,0,.16,.07,TR],[72,.11,.22,.065,TR]],[[69,0,.15,.07,TR],[71,.1,.22,.064,TR]],[[65,0,.14,.068],[70,.1,.24,.066]]],
  perfect:[[[72,0,.13,.08,TR],[76,.08,.17,.08,TR],[79,.16,.18,.075,TR],[84,.25,.28,.06]],[[74,0,.1,.08,TR],[78,.07,.12,.08,TR],[81,.14,.14,.075,TR],[86,.21,.34,.06],[90,.21,.26,.024]],[[79,0,.09,.076,TR],[79,.09,.08,.066,TR],[84,.18,.14,.075,TR],[91,.29,.34,.05]],[[67,0,.1,.08,TR],[72,.07,.1,.08,TR],[76,.14,.1,.078,TR],[79,.21,.12,.075,TR],[88,.3,.32,.052]]],
  lock:[[[69,0,.09,.075],[76,.065,.16,.07]],[[71,0,.08,.075],[78,.06,.16,.068]],[[67,0,.08,.075],[74,.06,.08,.07],[79,.12,.14,.06]]]
 };
 class ShowAudio{
  constructor({volume=.42,muted=false,music=true,contextFactory=null,clock=()=>Date.now(),setTimer=(fn,ms)=>global.setInterval(fn,ms),clearTimer=id=>global.clearInterval(id)}={}){
   this.volume=cap(Number.isFinite(volume)?volume:.42,0,1);this.muted=!!muted;this.musicEnabled=!!music;this.externalMusic=false;this.contextFactory=contextFactory;
   this.clock=clock;this.setTimer=setTimer;this.clearTimer=clearTimer;this.ctx=null;this.scene='off';this.ducked=false;this.voiceDucked=false;this.timer=null;this.step=0;this.nextBeat=0;this.lastTick=-Infinity;this.musicVoices=new Set();this.fxVoices=new Set();
   global.BallZMasterSound?.subscribe(()=>{this.mix();this.syncMusic();});
   global.BallZVoice?.subscribe?.(busy=>{this.voiceDucked=!!busy;this.mix();});
  }
  get silent(){return this.muted||!!global.BallZMasterSound?.muted;}
  unlock(){
   try{
    if(!this.ctx){const Type=global.AudioContext||global.webkitAudioContext;if(!this.contextFactory&&!Type)return false;this.ctx=this.contextFactory?this.contextFactory():new Type();
     if(!this.ctx)return false;this.master=this.ctx.createGain();this.musicBus=this.ctx.createGain();this.fxBus=this.ctx.createGain();
     this.master.gain.value=0;this.musicBus.gain.value=0;this.fxBus.gain.value=.85;
     // gentle safety compression and a hard ceiling from the mixer.
     const limiter=this.ctx.createDynamicsCompressor?.();if(limiter){limiter.threshold.value=-17;limiter.knee.value=14;limiter.ratio.value=5;limiter.attack.value=.005;limiter.release.value=.16;this.master.connect(limiter);limiter.connect(this.ctx.destination);}else this.master.connect(this.ctx.destination);
     this.musicBus.connect(this.master);this.fxBus.connect(this.master);
    }
    const resumed=this.ctx.resume?.();resumed?.catch?.(()=>{});this.mix();this.syncMusic();return true;
   }catch{return false;}
  }
  gain(node,value,seconds=.035){if(!node||!this.ctx)return;try{node.gain.cancelScheduledValues(this.ctx.currentTime);node.gain.setTargetAtTime(value,this.ctx.currentTime,seconds)}catch{}}
  mix(){
   this.gain(this.master,this.scene==='off'||this.silent?0:this.volume*.9);
   const ducked=this.ducked||this.voiceDucked;
   this.gain(this.musicBus,this.scene==='play'&&this.musicEnabled&&!this.externalMusic&&!this.silent?(ducked ? .18 : .52):0,ducked?.075:.18);
   this.gain(this.fxBus,ducked ? .56 : .85,ducked?.075:.18);
  }
  configure({volume=this.volume,muted=this.muted,music=this.musicEnabled}={}){
   this.volume=cap(Number.isFinite(volume)?volume:this.volume,0,1);this.muted=!!muted;this.musicEnabled=!!music;
   this.mix();this.syncMusic();
  }
  setExternalMusic(value){const next=!!value;if(this.externalMusic===next)return;this.externalMusic=next;this.mix();this.syncMusic();}
  duck(active){this.ducked=!!active;this.mix();}
  setScene(scene){if(!['off','play','reveal','finish'].includes(scene))return;this.scene=scene;if(scene==='off'){this.ducked=false;this.cancelVoices(this.fxVoices);}this.mix();this.syncMusic();}
  cancelVoices(voices){for(const voice of voices){try{voice.stop(this.ctx.currentTime+.04)}catch{}}voices.clear();}
  syncMusic(){
   const active=this.ctx&&this.scene==='play'&&this.musicEnabled&&!this.externalMusic&&!this.silent&&this.volume>0;
   if(!active){if(this.timer!==null){this.clearTimer(this.timer);this.timer=null;}if(this.ctx)this.cancelVoices(this.musicVoices);return;}
   if(this.timer!==null)return;
   this.nextBeat=this.ctx.currentTime+.1;this.schedule();this.timer=this.setTimer(()=>this.schedule(),90);
  }
  tone({at=null,midi=60,freq=null,duration=.12,amp=.04,type='sine',endFreq=null,attack=.007,bus='fx'}={}){
   if(!this.ctx||!this.master||this.scene==='off'||this.silent||this.volume===0)return;
   try{
    const ctx=this.ctx,t=Math.max(ctx.currentTime+.005,at??ctx.currentTime+.01),dest=bus==='music'?this.musicBus:this.fxBus,voices=bus==='music'?this.musicVoices:this.fxVoices;
    const osc=ctx.createOscillator(),env=ctx.createGain(),f=freq??hz(midi);
    osc.type=type;osc.frequency.setValueAtTime(f,t);if(endFreq)osc.frequency.exponentialRampToValueAtTime(endFreq,t+duration*.8);
    env.gain.setValueAtTime(.0001,t);env.gain.linearRampToValueAtTime(amp,t+attack);env.gain.exponentialRampToValueAtTime(.0001,t+Math.max(attack+.015,duration));
    osc.connect(env);env.connect(dest);voices.add(osc);osc.onended=()=>{voices.delete(osc);try{osc.disconnect();env.disconnect()}catch{}};
    osc.start(t);osc.stop(t+duration+.025);
   }catch{/* Audio failure must never interrupt play. */}
  }
  schedule(){
   if(!this.ctx||this.ctx.state==='suspended'||this.scene!=='play'||this.silent||!this.musicEnabled||this.externalMusic)return;
   const now=this.ctx.currentTime,halfBeat=60/104/2;if(this.nextBeat<now-.25)this.nextBeat=now+.05;
   // Eight steps per bar, no more than two pending beats per callback.
   for(let n=0;n<2&&this.nextBeat<now+.18;n++){
    const t=this.nextBeat,k=this.step%8,bar=bars[Math.floor(this.step/8)%bars.length];
    if(k===0||k===4){this.tone({at:t,freq:88,endFreq:44,duration:.16,amp:k===0?.077:.055,bus:'music',attack:.006});this.tone({at:t,midi:bar.bass+(k===4?12:0),duration:.36,amp:.055,type:'triangle',bus:'music',attack:.022});}
    if(k===1||k===5){for(const midi of bar.notes)this.tone({at:t,midi,duration:.53,amp:.018,type:'triangle',bus:'music',attack:.027});}
    if(k===3||k===7){this.tone({at:t,midi:bar.notes[k===3?2:3]+12,duration:.14,amp:.022,type:'sine',bus:'music'});}
    if(k===2||k===6)this.tone({at:t,freq:186,endFreq:96,duration:.045,amp:.021,bus:'music',attack:.004});
    this.step=(this.step+1)%(8*bars.length);this.nextBeat+=halfBeat;
   }
  }
  tick(before,after,fine=false){
   // Match the sensation of a physical dial, not the raw 800 Hz data.
   const bucket=fine?1:25;if(Math.floor(before/bucket)===Math.floor(after/bucket)||before===after)return false;
   const now=this.clock(),min=fine?145:105;if(now-this.lastTick<min)return false;this.lastTick=now;
   this.tone({freq:after>before?740:570,endFreq:after>before?550:425,amp:.043,duration:.045,attack:.003});return true;
  }
  cue(kind){
   if(!this.ctx||this.scene==='off'||this.silent||this.volume===0)return;
   const t=this.ctx.currentTime+.015;
   const note=(midi,offset,duration=.15,amp=.09,type='sine')=>this.tone({at:t+offset,midi,duration,amp,type,attack:.009});
   // Original short UI motifs. Incorrect is a gentle descent, not an alarm.
   const takes=TAKES[kind];
   if(takes){const orders=this.takeOrder||={},o=orders[kind]||={left:[],last:-1};
    if(!o.left.length){o.left=takes.map((_,i)=>i).sort(()=>Math.random()-.5);if(o.left.at(-1)===o.last)o.left.unshift(o.left.pop());}
    for(const n of takes[o.last=o.left.pop()])note(...n);return;}
   switch(kind){
    case 'start': note(67,0,.14,.06,'triangle');note(74,.095,.22,.055,'triangle');break;
    case 'fine': note(76,0,.09,.05);break;
    case 'finish': note(60,0,.15,.07,'triangle');note(64,.11,.15,.07,'triangle');note(67,.22,.15,.07,'triangle');note(72,.33,.38,.065,'triangle');break;
    case 'next': note(67,0,.08,.05);break;
   }
  }
 }
 const api={ShowAudio,TAKES};global.BallZAudio=api;if(typeof module!=='undefined')module.exports=api;
})(typeof globalThis!=='undefined'?globalThis:this);

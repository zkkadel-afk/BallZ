/* Rhythm Rescue rules: note charts per difficulty, timing judge, score and
   stars, the shake meter and the steering tilt used by the jukebox, and the
   Ball2 hit reader. No DOM and no audio, so Node tests can run it. */
(function(root,factory){
 const api=factory(root);if(typeof module==='object'&&module.exports)module.exports=api;else root.BallZRhythmCore=api;
})(typeof globalThis!=='undefined'?globalThis:this,function(root){
 'use strict';
 const clamp=(v,a,b)=>Math.min(b,Math.max(a,v));
 // Hard means the notes come faster and there are many more of them.
 const LEVELS=Object.freeze({
  easy:{id:'easy',name:'Easy',tempo:.85,travel:2.9,minGap:.85,grid:1,windows:{perfect:.10,great:.17,good:.26}},
  medium:{id:'medium',name:'Medium',tempo:1,travel:2.2,minGap:.4,grid:1,windows:{perfect:.085,great:.145,good:.22}},
  hard:{id:'hard',name:'Hard',tempo:1.1,travel:1.6,minGap:.215,grid:0,windows:{perfect:.07,great:.12,good:.18}}
 });
 const LEVEL_ORDER=['easy','medium','hard'];
 const POINTS={perfect:100,great:80,good:50};

 // The notes a player hits for one song at one difficulty. Easy keeps the
 // notes on the beat, Medium adds the half beats, Hard plays every note
 // a hand can reach. Long notes become gold shake notes on Medium and Hard.
 function buildChart(Songs,song,level){
  const L=typeof level==='string'?LEVELS[level]:level,map=Songs.timeMap(song,L.tempo),arr=map.arrangement;
  const onGrid=n=>{if(!L.grid)return true;const x=(n.beat-arr.lead)/L.grid;return Math.abs(x-Math.round(x))<1e-6;};
  const notes=[];let last=-Infinity;
  const all=arr.notes.map(n=>({...n,t:map.at(n.beat),dur:map.at(n.beat+n.beats)-map.at(n.beat)}));
  for(const n of all){
   // Easy also takes a held note that starts off the beat (a long syncopation).
   const fits=onGrid(n)||L.id==='easy'&&n.dur>=map.secondsPerBeat(n.beat)*1.5&&n.t-last>=L.minGap*1.4;
   if(!fits||n.t-last<L.minGap-1e-6)continue;
   notes.push({t:n.t,dur:n.dur,midi:n.midi,beat:n.beat,gold:false,id:notes.length});last=n.t;
  }
  // Gold shake notes: the song's final note always, plus long held notes.
  const longEnough=n=>n.dur>=Math.max(1.0,map.secondsPerBeat(n.beat)*1.9);
  if(L.id!=='easy'){let lastGold=-Infinity;for(const n of notes)if(longEnough(n)&&n.t-lastGold>4){n.gold=true;lastGold=n.t;}}
  if(notes.length){const end=notes[notes.length-1];end.gold=true;end.dur=Math.max(end.dur,1.2);}
  colorNotes(notes,L.id);
  return {song:song.id,level:L.id,notes,length:map.total,map,windows:L.windows,travel:L.travel,tempo:L.tempo};
 }

 // Every note asks for one move on Ball2, the same three taps as every
 // BallZ menu: blue side (left lane), green stripe (middle lane) and red
 // side (right lane). Low notes go left and high notes go right, like a
 // piano. Easy uses only blue and red, and its notes are at least a beat
 // apart, so there is always time to switch.
 const COLORS=Object.freeze(['blue','green','red']);
 function colorNotes(notes,level){
  if(!notes.length)return notes;
  const u=[...new Set(notes.map(n=>n.midi))].sort((a,b)=>a-b),N=notes.length;
  // Pitch cuts that share the notes out as evenly as the tune allows.
  const below=c=>notes.filter(n=>n.midi<c).length;
  if(level==='easy'){
   let cut=Infinity,bestErr=Infinity;
   for(let i=1;i<u.length;i++){const e=Math.abs(below(u[i])-N/2);if(e<bestErr){bestErr=e;cut=u[i];}}
   // Easy notes are at least a beat apart, so a switch always has time.
   for(const n of notes)n.color=n.midi>=cut?'red':'blue';
  }else{
   let lo=Infinity,hi=Infinity,bestErr=Infinity;
   for(let i=1;i<u.length;i++)for(let j=i+1;j<u.length;j++){
    const x=below(u[i]),y=below(u[j]),e=Math.abs(x-N/3)+Math.abs(y-x-N/3)+Math.abs(N-y-N/3);
    if(e<bestErr){bestErr=e;lo=u[i];hi=u[j];}
   }
   if(u.length===2){lo=u[1];hi=Infinity;}
   for(const n of notes)n.color=u.length<2?'green':n.midi<lo?'blue':n.midi>=hi?'red':'green';
  }
  return notes;
 }

 // Timing judge. Only the right move at the right time is scored: a hit
 // that matches no note costs nothing, so accidents never hurt.
 class Judge{
  constructor(chart){this.chart=chart;this.reset();}
  reset(){
   this.results=new Map();this.score=0;this.combo=0;this.bestCombo=0;this.counts={perfect:0,great:0,good:0,miss:0};this.bonus=0;this.cursor=0;this.extra=0;this.wrong=0;
  }
  multiplier(){return this.combo>=30?4:this.combo>=20?3:this.combo>=10?2:1;}
  grade(delta){const w=this.chart.windows,d=Math.abs(delta);return d<=w.perfect?'perfect':d<=w.great?'great':d<=w.good?'good':null;}
  // t is song time in seconds, already corrected for input lag. color is
  // the move: 'red', 'blue' or 'green'. Only the note's own color scores;
  // any other move is simply ignored, so it costs nothing and the note can
  // still be played with the right color.
  hit(t,color){
   const notes=this.chart.notes,w=this.chart.windows.good;let best=null,near=null;
   for(let i=this.cursor;i<notes.length;i++){
    const n=notes[i];if(n.t-w>t)break;if(this.results.has(n.id))continue;
    const d=t-n.t;if(Math.abs(d)>w)continue;
    if(!near||Math.abs(d)<Math.abs(near.delta))near={note:n,delta:d};
    if(color!=null&&n.color&&n.color!==color)continue;
    if(!best||Math.abs(d)<Math.abs(best.delta))best={note:n,delta:d};
   }
   if(!best){
    if(near){this.wrong++;return {wrong:true,note:near.note,want:near.note.color,color};}
    this.extra++;return null;
   }
   const grade=this.grade(best.delta);
   this.combo++;this.bestCombo=Math.max(this.bestCombo,this.combo);this.counts[grade]++;
   const points=POINTS[grade]*this.multiplier();this.score+=points;
   const result={note:best.note,grade,delta:best.delta,points,combo:this.combo};this.results.set(best.note.id,result);
   this.advance();return result;
  }
  // Notes whose window has fully passed are misses. A miss only resets the
  // combo; there is no health bar and the song always plays to the end.
  update(t){
   const notes=this.chart.notes,w=this.chart.windows.good,missed=[];
   for(let i=this.cursor;i<notes.length;i++){
    const n=notes[i];if(n.t+w>=t)break;
    if(!this.results.has(n.id)){this.results.set(n.id,{note:n,grade:'miss'});this.counts.miss++;this.combo=0;missed.push(n);}
   }
   this.advance();return missed;
  }
  advance(){const notes=this.chart.notes;while(this.cursor<notes.length&&this.results.has(notes[this.cursor].id))this.cursor++;}
  // Shaking during a gold note's tail adds bonus sparkles, never takes away.
  shakeBonus(t,level,dt){
   if(!(level>.25))return 0;
   for(const n of this.chart.notes){
    if(!n.gold)continue;if(t<n.t-.05||t>n.t+n.dur)continue;
    const add=Math.round(level*dt*240);this.bonus+=add;this.score+=add;return add;
   }
   return 0;
  }
  accuracy(){
   const total=this.chart.notes.length;if(!total)return 0;
   let sum=0;for(const r of this.results.values())if(r.grade!=='miss')sum+=POINTS[r.grade]/100;
   return sum/total;
  }
  // Finishing a song always rescues it: at least one star.
  stars(){const a=this.accuracy();return a>=.88?3:a>=.68?2:1;}
  done(t){return t>this.chart.length+.4&&this.cursor>=this.chart.notes.length;}
 }

 // Learns each input's delay from good hits, so Bluetooth lag does not
 // make a well-timed slap read as late. Bounded so it cannot run away.
 class LagTracker{
  constructor(start={ball:.045,key:0,pointer:.012}){this.start={...start};this.offsets={...start};}
  get(source){return this.offsets[source]??0;}
  learn(source,delta){
   if(!Number.isFinite(delta)||Math.abs(delta)>.2)return;
   const base=this.start[source]??0,next=(this.offsets[source]??0)+delta*.12;
   this.offsets[source]=clamp(next,base-.08,base+.09);
  }
 }

 // Shake meter from raw acceleration (m/s^2). Level is how hard you shake
 // right now (0 to 1); charge fills while you keep shaking. One slap is a
 // single spike, so it never fills the charge by itself.
 class ShakeMeter{
  constructor({need=.55}={}){this.need=need;this.reset();}
  reset(){this.base=null;this.sum=0;this.count=0;this.time=0;this.rms=0;this.level=0;this.charge=0;this.fired=false;}
  push(a,dt){
   if(!Array.isArray(a)||!a.every(Number.isFinite))return false;
   if(!this.base)this.base=[...a];
   const k=1-Math.exp(-dt/.12);let e=0;
   for(let i=0;i<3;i++){const d=a[i]-this.base[i];this.base[i]+=d*k;e+=(d/9.81)**2;}
   this.sum+=e;this.count++;this.time+=dt;
   if(this.time>=.05){this.rms=Math.sqrt(this.sum/this.count);this.sum=0;this.count=0;this.step(this.time);this.time=0;}
   return this.check();
  }
  // Pointer or keyboard shaking feeds a 0..1 level directly.
  feed(level,dt){this.rms=level*2.2;this.step(dt);return this.check();}
  step(dt){
   const target=clamp((this.rms-.55)/1.4,0,1);this.level+=(target-this.level)*Math.min(1,dt*10);
   if(this.rms>1.05)this.charge=Math.min(this.need,this.charge+dt);else this.charge=Math.max(0,this.charge-dt*1.6);
   if(this.charge<=this.need*.2)this.fired=false;
  }
  check(){if(!this.fired&&this.charge>=this.need){this.fired=true;return true;}return false;}
  progress(){return clamp(this.charge/this.need,0,1);}
 }

 // Steering tilt for the jukebox: hold Ball2 like a steering wheel, red on
 // the left and blue on the right. Tip red down to go left, blue down to
 // go right. Holding a pole straight up is not a steering grip, so it does
 // nothing until the ball comes back toward level.
 class SteerTilt{
  constructor(){this.reset();}
  reset(){this.lean=null;this.rate=0;this.armed=true;this.hold=0;this.repeat=0;this.upright=0;this.wrongGrip=false;}
  push(a,dt){
   const m=Math.hypot(...a);if(!(m>0))return 0;
   const g=m/9.81;
   if(g>.7&&g<1.35){
    const raw=-a[1]/m,k=1-Math.exp(-dt/.09),prev=this.lean??raw;this.lean=this.lean==null?raw:this.lean+(raw-this.lean)*k;
    this.rate+=((this.lean-prev)/dt-this.rate)*(1-Math.exp(-dt/.05));
   }
   if(this.lean==null)return 0;
   const lean=this.lean,size=Math.abs(lean);
   this.upright=size>.9?this.upright+dt:0;
   if(this.upright>.8)this.wrongGrip=true;
   if(this.wrongGrip){if(size<.6)this.wrongGrip=false;else return 0;}
   if(size<.2){this.armed=true;this.hold=0;this.repeat=0;return 0;}
   if(size<.34||size>.9)return 0;
   const dir=lean>0?-1:1;
   // Step once the tip settles, so swinging past on the way to a pole-up
   // grip does not count as a tip.
   if(this.armed){if(Math.abs(this.rate)>1.6)return 0;this.armed=false;this.hold=0;this.repeat=.5;return dir;}
   this.hold+=dt;if(this.hold>=this.repeat){this.hold=0;this.repeat=size>.6?.18:.32;return dir;}
   return 0;
  }
 }

 // Ball2 hits for the song: the side that was hit, any strength. Uses the shared
 // ImpactDetector so a big slap counts once, exactly as in every game.
 class BallHits{
  constructor(Impact){this.Impact=Impact;this.reset();}
  reset(){this.detector=this.Impact?new this.Impact('sensitive'):null;this.n=0;}
  // Returns the hit's age in seconds (how long ago it started), or null.
  push(a,g){
   if(!this.detector)return null;this.n++;
   const hit=this.detector.push(a,g);if(!hit)return null;
   return {age:Math.max(0,(this.n-hit.sample)/800),color:hit.color==='groove'?'green':hit.color,force:hit.force};
  }
 }

 // Saved best stars per song and difficulty.
 function validSave(v){
  if(!v||typeof v!=='object'||typeof v.best!=='object'||!v.best)return false;
  return Object.values(v.best).every(x=>Number.isInteger(x)&&x>=0&&x<=3);
 }
 function bestKey(song,level){return song+':'+level;}
 return {LEVELS,LEVEL_ORDER,POINTS,COLORS,colorNotes,buildChart,Judge,LagTracker,ShakeMeter,SteerTilt,BallHits,validSave,bestKey,clamp};
});

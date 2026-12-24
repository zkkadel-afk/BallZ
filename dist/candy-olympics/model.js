/* Candy Cane Olympics: rules, turns, medals and the five motion readers.
   Pure logic with no DOM, so node tests cover it. Input is the same
   calibrated body-frame acceleration (m/s²), gyro (rad/s) and pose
   quaternion [w,x,y,z] every other BallZ game receives. */
(function(root,factory){
 const api=factory();
 if(typeof module==='object'&&module.exports)module.exports=api;
 else root.BallZCandyModel=api;
})(typeof globalThis!=='undefined'?globalThis:this,function(){
 'use strict';
 const G=9.81,FEET=3.28084,TAU=Math.PI*2,DEG=Math.PI/180;
 const clamp=(x,l,h)=>Math.min(h,Math.max(l,x));
 const valid=(v,n)=>Array.isArray(v)&&v.length===n&&v.every(Number.isFinite);

 const TEAMS=Object.freeze([
  Object.freeze({id:'peppermint',name:'Team Peppermint',short:'Peppermint'}),
  Object.freeze({id:'gingerbread',name:'Team Gingerbread',short:'Gingerbread'})
 ]);
 const EVENTS=Object.freeze([
  Object.freeze({id:'jingle',number:1,name:'Jingle Shake',seconds:10,unit:'jingles',better:'higher',
   how:'Shake the ball as fast as you can to ring the sleigh bells.',cue:'Shake, shake, shake!'}),
  Object.freeze({id:'sleigh',number:2,name:'Sleigh Steer',seconds:20,unit:'presents',better:'higher',
   how:'Hold the ball like a steering wheel, red facing you. Tilt left and right to catch presents.',cue:'Tilt to catch the presents!'}),
  Object.freeze({id:'snowball',number:3,name:'Snowball Shot Put',tosses:3,unit:'feet',better:'higher',
   how:'Toss the ball straight up and catch it. Three tosses, and every foot counts.',cue:'Toss it straight up!'}),
  Object.freeze({id:'elf',number:4,name:'Elf Says',unit:'in a row',better:'higher',start:3,max:12,
   how:'Watch the elf light up red and blue ornaments, then tap the same colors in order.',cue:'Copy the elf!'}),
  Object.freeze({id:'unwrap',number:5,name:'Present Unwrap',seconds:12,target:8,unit:'seconds',better:'lower',
   how:'Twist the ball as fast as you can. Eight spins pops the present open.',cue:'Twist, twist, twist!'})
 ]);
 const PLAYER_COUNTS=Object.freeze([2,4,6,8,10]);

 function makePlayers(count=10){
  const n=PLAYER_COUNTS.includes(count)?count:10,half=n/2,players=[];
  // Turns alternate teams so the ball crosses the room every time.
  for(let i=0;i<half;i++)for(const team of TEAMS)players.push({id:team.id+'-'+(i+1),team:team.id,number:i+1,name:team.short+' '+(i+1)});
  return players;
 }
 const round1=x=>Math.round(x*10)/10;
 function formatScore(event,value){
  if(!Number.isFinite(value))return '—';
  if(event.id==='snowball')return round1(value).toFixed(1)+' ft';
  if(event.id==='unwrap')return round1(value).toFixed(1)+' s';
  return String(Math.round(value));
 }

 class Olympics{
  constructor({players=10,events=EVENTS}={}){
   this.players=makePlayers(players);this.events=events;
   this.eventIndex=0;this.turnIndex=0;this.scores={};this.finished=false;
   for(const e of events)this.scores[e.id]={};
  }
  get event(){return this.events[this.eventIndex]||null}
  get player(){return this.finished?null:this.players[this.turnIndex]||null}
  get nextPlayer(){return this.finished?null:this.players[this.turnIndex+1]||null}
  team(id){return TEAMS.find(t=>t.id===id)||null}
  recordScore(value){
   if(this.finished||!this.event||!this.player)return null;
   const e=this.event,v=Number.isFinite(value)?Math.max(0,value):(e.better==='lower'?e.seconds:0);
   this.scores[e.id][this.player.id]=e.better==='lower'?Math.min(v,e.seconds):v;
   this.turnIndex++;
   const eventDone=this.turnIndex>=this.players.length;
   return {event:e,value:this.scores[e.id][this.players[this.turnIndex-1].id],eventDone};
  }
  get eventDone(){return this.turnIndex>=this.players.length}
  nextEvent(){
   if(!this.eventDone)return false;
   this.eventIndex++;this.turnIndex=0;
   if(this.eventIndex>=this.events.length){this.finished=true;this.eventIndex=this.events.length-1;this.turnIndex=this.players.length;}
   return !this.finished;
  }
  teamTotal(eventId,teamId){
   const s=this.scores[eventId]||{};let sum=0;
   for(const p of this.players)if(p.team===teamId&&Number.isFinite(s[p.id]))sum+=s[p.id];
   return sum;
  }
  complete(eventId){const s=this.scores[eventId]||{};return this.players.every(p=>Number.isFinite(s[p.id]))}
  winner(eventId){
   if(!this.complete(eventId))return null;
   const e=this.events.find(x=>x.id===eventId),a=round1(this.teamTotal(eventId,TEAMS[0].id)),b=round1(this.teamTotal(eventId,TEAMS[1].id));
   if(a===b)return 'tie';
   return (e.better==='lower'?a<b:a>b)?TEAMS[0].id:TEAMS[1].id;
  }
  // A tie gives both teams the gold, so nobody's work is wasted.
  golds(teamId){let n=0;for(const e of this.events){const w=this.winner(e.id);if(w===teamId||w==='tie')n++;}return n}
  best(eventId){
   const e=this.events.find(x=>x.id===eventId),s=this.scores[eventId]||{};let top=null;
   for(const p of this.players){const v=s[p.id];if(!Number.isFinite(v))continue;if(!top||(e.better==='lower'?v<top.value:v>top.value))top={player:p,value:v};}
   return top;
  }
  champion(){
   if(!this.finished)return null;
   const a=this.golds(TEAMS[0].id),b=this.golds(TEAMS[1].id);
   return a===b?'tie':a>b?TEAMS[0].id:TEAMS[1].id;
  }
  toJSON(){return {v:1,players:this.players.length,eventIndex:this.eventIndex,turnIndex:this.turnIndex,scores:this.scores,finished:this.finished}}
  static fromJSON(data){
   if(!data||data.v!==1||!PLAYER_COUNTS.includes(data.players))return null;
   const o=new Olympics({players:data.players});
   if(!Number.isInteger(data.eventIndex)||data.eventIndex<0||data.eventIndex>=EVENTS.length)return null;
   if(!Number.isInteger(data.turnIndex)||data.turnIndex<0||data.turnIndex>o.players.length)return null;
   o.eventIndex=data.eventIndex;o.turnIndex=data.turnIndex;o.finished=!!data.finished;
   for(const e of EVENTS){const src=data.scores?.[e.id]||{};for(const p of o.players)if(Number.isFinite(src[p.id])&&src[p.id]>=0)o.scores[e.id][p.id]=src[p.id];}
   return o;
  }
 }

 /* Jingle Shake: counts each hard change of direction. A low-pass filter
    follows gravity; every swing past 1.15 g of motion rings once and must
    settle below 0.45 g before the next ring, so one shake back and forth
    rings twice and a held ball never rings. */
 class JingleCounter{
  constructor({ring=1.15,rearm=.45,minGap=.055,tau=.22}={}){this.cfg={ring,rearm,minGap,tau};this.reset()}
  reset(){this.base=null;this.count=0;this.armed=true;this.since=1;this.level=0}
  push(a,dt){
   if(!valid(a,3)||!(dt>0&&dt<=.05)){return 0}
   if(!this.base)this.base=[...a];
   const k=1-Math.exp(-dt/this.cfg.tau);
   for(let i=0;i<3;i++)this.base[i]+=k*(a[i]-this.base[i]);
   const m=Math.hypot(a[0]-this.base[0],a[1]-this.base[1],a[2]-this.base[2])/G;
   this.level=m;this.since+=dt;
   if(!this.armed&&m<this.cfg.rearm)this.armed=true;
   if(this.armed&&m>this.cfg.ring&&this.since>=this.cfg.minGap){this.armed=false;this.since=0;this.count++;return 1}
   return 0;
  }
 }

 /* Snowball Shot Put: a toss is a stretch of free fall (<0.35 g) of at
    least 0.10 s, the same rule as BallZ FlightMetrics. The ball must be
    held steadily for 0.35 s before each toss, so a bounce off the floor
    right after a drop never counts as another toss. Height uses the
    equal-height ballistic estimate g·t²/8: how high, not how far. */
 const feetFor=airtime=>G*airtime*airtime/8*FEET;
 class TossTracker{
  constructor({holdSeconds=.35,minAir=.10,maxAir=2.4}={}){this.cfg={holdSeconds,minAir,maxAir};this.reset()}
  reset(){this.low=0;this.hold=0;this.armed=false;this.inAir=false;this.tosses=[]}
  push(a,dt){
   if(!valid(a,3)||!(dt>0&&dt<=.05)){this.low=0;this.hold=0;this.inAir=false;return null}
   const gs=Math.hypot(...a)/G;
   if(gs<.35){
    this.low+=dt;this.hold=0;
    if(this.armed&&!this.inAir&&this.low>=this.cfg.minAir){this.inAir=true;return {type:'launch'}}
    return null;
   }
   const air=this.low;this.low=0;
   if(this.inAir){
    this.inAir=false;this.armed=false;
    if(air<=this.cfg.maxAir){const toss={airtime:air,feet:feetFor(air)};this.tosses.push(toss);return {type:'toss',...toss}}
    return {type:'invalid'};
   }
   if(gs>.7&&gs<1.4)this.hold+=dt;else this.hold=0;
   if(!this.armed&&this.hold>=this.cfg.holdSeconds){this.armed=true;return {type:'armed'}}
   return null;
  }
  get totalFeet(){return this.tosses.reduce((s,t)=>s+t.feet,0)}
 }

 /* Present Unwrap: spins, measured like Spin Vault: any fast turn above
    1.5 rad/s adds its angle. */
 class TwistCounter{
  constructor({minRate=1.5}={}){this.minRate=minRate;this.reset()}
  reset(){this.turns=0;this.rate=0}
  push(g,dt){
   if(!valid(g,3)||!(dt>0&&dt<=.05))return 0;
   const sp=Math.hypot(...g);this.rate=sp;
   if(sp<=this.minRate)return 0;
   const add=sp*dt/TAU;this.turns+=add;return add;
  }
 }

 /* Sleigh Steer: the same pose maths as Racing (ball held like a wheel,
    red facing the player). Neutral is captured while the ball is held
    level and still; then roll from neutral steers, 22° is full lock. */
 function bodyUp(q){const [w,x,y,z]=q;return [2*(x*y+w*z),1-2*(x*x+z*z),2*(y*z-w*x)]}
 function rollAngle(up,ref){if(!ref)return 0;return -Math.atan2(up[0]*ref[2]-up[2]*ref[0],up[0]*ref[0]+up[2]*ref[2])}
 function steeringFor(angle,{deadZone=2.5*DEG,fullTurn=22*DEG}={}){
  if(!Number.isFinite(angle))return 0;
  const mag=Math.max(0,Math.abs(angle)-deadZone),unit=clamp(mag/(fullTurn-deadZone),0,1);
  return Math.sign(angle)*(.88*unit+.12*unit*unit);
 }
 class TiltSteer{
  constructor({settle=.25}={}){this.settle=settle;this.reset()}
  reset(){this.neutral=null;this.quiet=0;this.sum=[0,0];this.steer=0}
  get ready(){return !!this.neutral}
  push(a,g,q,dt){
   if(!valid(q,4)||!valid(a,3)||!valid(g,3)||!(dt>0&&dt<=.05))return this.steer;
   const n=Math.hypot(...q);if(Math.abs(n-1)>.06)return this.steer;
   const up=bodyUp(q.map(v=>v/n)),ratio=Math.hypot(...a)/G,speed=Math.hypot(...g);
   if(!this.neutral){
    const quiet=ratio>.84&&ratio<1.16&&speed<.8,flat=Math.hypot(up[0],up[2])>.5;
    if(quiet&&flat){this.quiet+=dt;this.sum[0]+=up[0]*dt;this.sum[1]+=up[2]*dt}else{this.quiet=0;this.sum=[0,0]}
    if(this.quiet>=this.settle){const l=Math.hypot(...this.sum)||1;this.neutral=[this.sum[0]/l,0,this.sum[1]/l]}
    return 0;
   }
   const safe=ratio>.7&&(ratio<1.33||speed>3);
   const desired=safe?steeringFor(rollAngle(up,this.neutral)):0;
   this.steer+=(desired-this.steer)*(1-Math.exp(-dt/.065));
   return this.steer;
  }
 }

 /* Elf Says: a seeded pattern that grows by one ornament each round. */
 function rng(seed){let s=(seed>>>0)||1;return()=>{s^=s<<13;s>>>=0;s^=s>>>17;s^=s<<5;s>>>=0;return s/4294967296}}
 class ElfPattern{
  constructor({seed=1,start=3,max=12}={}){this.start=start;this.max=max;this.random=rng(seed);this.sequence=[];this.input=0;this.best=0;this.over=false;
   for(let i=0;i<start;i++)this.add();}
  add(){
   // Never three of a color in a row: long runs are hard to count aloud.
   const n=this.sequence.length;let c=this.random()<.5?'red':'blue';
   if(n>=2&&this.sequence[n-1]===c&&this.sequence[n-2]===c)c=c==='red'?'blue':'red';
   this.sequence.push(c);
  }
  get length(){return this.sequence.length}
  get expected(){return this.sequence[this.input]||null}
  tap(color){
   if(this.over||(color!=='red'&&color!=='blue'))return {result:'ignored'};
   if(color!==this.expected){this.over=true;return {result:'wrong',best:this.best,expected:this.expected}}
   this.input++;
   if(this.input<this.sequence.length)return {result:'right',index:this.input-1};
   this.best=this.sequence.length;this.input=0;
   if(this.sequence.length>=this.max){this.over=true;return {result:'perfect',best:this.best}}
   this.add();return {result:'round',best:this.best};
  }
 }

 /* Sleigh Steer presents: deterministic lanes so a seeded turn is fair. */
 function presentSchedule(seed,seconds=20){
  const r=rng(seed*7919+17),out=[];let t=.9;
  while(t<seconds-1.2){
   const pace=1-Math.min(.45,t/seconds*.5);
   out.push({t,x:Math.round((r()*2-1)*100)/100,kind:Math.floor(r()*4)});
   t+=.95*pace+r()*.35;
  }
  return out;
 }

 return {TEAMS,EVENTS,PLAYER_COUNTS,makePlayers,formatScore,Olympics,JingleCounter,TossTracker,TwistCounter,TiltSteer,ElfPattern,
  presentSchedule,feetFor,bodyUp,rollAngle,steeringFor,clamp};
});

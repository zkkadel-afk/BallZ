/* Smash Shop core: the hit reader, scoring, turns and the seven station
   simulations. No drawing, sound or DOM here, so every rule can be tested.
   Positions are 0..1 across the station; time is in seconds.
   Every station is timing plus power: when you smash decides the grade,
   how hard you smash decides how big the result is. A wrong target scores
   nothing but never takes points away. */
(function(root,factory){
 const api=factory();
 if(typeof module==='object'&&module.exports)module.exports=api;else root.BallZSmashShopCore=api;
})(typeof globalThis!=='undefined'?globalThis:this,function(){
 'use strict';
 const clamp=(v,a=0,b=1)=>Math.max(a,Math.min(b,v));
 const TAU=Math.PI*2;

 // ---------- the hit ----------
 // Force (g above rest) to power 0..1. A gentle tap still counts; a full,
 // excited slap reaches the top. Big hits always count.
 const FORCE={tap:1.2,full:12};
 function powerOf(force){
  if(!Number.isFinite(force)||force<=0)return 0;
  return clamp(Math.pow(clamp((force-FORCE.tap)/(FORCE.full-FORCE.tap)),.8)*.92+.08);
 }
 function tierOf(power){return power>=.9?'monster':power>=.62?'big':power>=.32?'solid':'tap';}
 // Mouse and keyboard: hold to wind up, let go to smash. A full wind-up takes 0.7 s.
 const WINDUP=.7;
 function windupPower(seconds){return clamp(.15+.85*Math.pow(clamp(seconds/WINDUP),.9));}

 /* Reads smashes from Ball2 samples (m/s², rad/s, 800 Hz). Slaps come from
    the shared BallZ impact detector, so a swing-and-slap counts like it does
    everywhere else. A bounce on the floor or table comes after a moment of
    free fall, which the shared detector treats as a catch, so this reads
    that case itself: free fall, then a sharp landing. */
 class SmashReader{
  constructor(Impact){this.Impact=Impact||null;this.reset();}
  reset(){this.impact=this.Impact?new this.Impact('sensitive'):null;this.n=0;this.lowG=0;this.last=-1e9;this.window=null;}
  push(a,g){
   if(!Array.isArray(a)||a.length!==3||!a.every(Number.isFinite))return null;
   const gyro=Array.isArray(g)&&g.length===3&&g.every(Number.isFinite)?g:[0,0,0];
   const i=++this.n,gs=Math.hypot(a[0],a[1],a[2])/9.81;
   let hit=null;
   const e=this.impact?this.impact.push(a,gyro):null;
   if(e)hit={force:e.force,source:'slap',sample:i};
   if(this.window){
    this.window.peak=Math.max(this.window.peak,gs);
    if(i-this.window.start>=16){if(!hit)hit={force:this.window.peak-1,source:'bounce',sample:this.window.start};this.window=null;}
   }
   if(gs<.45)this.lowG++;
   else{if(this.lowG>=30&&gs>2.2&&!this.window)this.window={start:i,peak:gs};this.lowG=0;}
   if(!hit)return null;
   // One smash, one result: ignore ringing and rebounds for 0.25 s.
   if(i-this.last<200)return null;
   this.last=i;
   const power=powerOf(hit.force);
   return {...hit,power,tier:tierOf(power)};
  }
 }

 // ---------- grading ----------
 const GRADES=['perfect','great','good','miss'];
 const GRADE_POINTS={perfect:100,great:70,good:40,miss:0};
 // err is the distance from the sweet spot divided by the target's half-width.
 function gradeOf(err){
  const e=Math.abs(err);
  if(!Number.isFinite(e))return 'miss';
  return e<=.25?'perfect':e<=.6?'great':e<=1?'good':'miss';
 }
 function points(grade,power){
  const base=GRADE_POINTS[grade]||0;if(!base)return 0;
  return Math.round(base*(.6+.4*clamp(power))+(tierOf(power)==='monster'?25:0));
 }
 // Ping-pong motion that eases at both ends, like a swinging hammer.
 const swing=(phase,lo=.08,hi=.92)=>lo+(hi-lo)*(.5-.5*Math.cos(TAU*phase));

 // ---------- random ----------
 function rng(seed=Date.now()){let s=(Math.floor(seed)%2147483646+2147483646)%2147483646+1;return ()=>(s=s*16807%2147483647)/2147483647;}

 // ---------- the stations ----------
 // Each station: create(random) -> state; step(state, dt); smash(state, power) -> result.
 // A result: {grade, points, event, power}. state.done ends the turn.
 const ev=(s,type,extra={})=>{const e={type,t:s.t,...extra};s.events.push(e);return e;};
 function base(id,random){return {id,t:0,score:0,done:false,events:[],swings:0,best:0,random:random||Math.random,log:[]};}
 function finishSmash(s,result){
  s.swings++;s.score+=result.points;s.best=Math.max(s.best,result.points);
  s.log.push({grade:result.grade,points:result.points,event:result.event||''});
  ev(s,'smash',result);return result;
 }

 // 1. Nail It: the hammer slides back and forth over the board. Smash when it
 // is over the nail. A big perfect smash drives it flush in one; a tap only
 // taps it in a bit. From the third nail a thumb sometimes holds the nail.
 const Nail={
  NAILS:5,SWINGS:12,CAP:40,
  create(random){const s=base('nail',random);s.phase=random?random()*.3:0;s.nail=0;s.depth=0;s.hits=0;s.flush=0;this.place(s);return s;},
  place(s){
   const r=s.random;s.nx=.22+r()*.56;s.w=Math.max(.045,.085-s.nail*.009);s.depth=0;s.hits=0;
   s.thumb=s.nail>=2&&r()<.55?{x:clamp(s.nx+(r()<.5?-1:1)*s.w*1.9,.1,.9),w:.05}:null;
  },
  speed:s=>.42+s.nail*.09,
  hammer:s=>swing(s.phase),
  step(s,dt){if(s.done)return;s.t+=dt;s.phase+=dt*this.speed(s);if(s.t>=this.CAP)s.done=true;},
  smash(s,power){
   if(s.done)return null;
   const hx=this.hammer(s),err=(hx-s.nx)/s.w;
   if(s.thumb&&Math.abs(hx-s.thumb.x)<s.thumb.w&&Math.abs(hx-s.thumb.x)<Math.abs(hx-s.nx)){
    const r=finishSmash(s,{grade:'miss',points:0,event:'thumb',power,x:hx});this.after(s);return r;
   }
   const grade=gradeOf(err);
   if(grade==='miss'){const r=finishSmash(s,{grade,points:0,event:'wood',power,x:hx});this.after(s);return r;}
   const drive={perfect:.7,great:.5,good:.32}[grade]*(.35+.65*power)+(grade==='perfect'&&power>=.62?1:0);
   s.depth=clamp(s.depth+drive);s.hits++;
   let pts=points(grade,power),event='nail';
   if(s.depth>=1){event=s.hits===1?'flush-one':'flush';pts+=s.hits===1?100:s.hits===2?50:25;s.flush++;}
   const r=finishSmash(s,{grade,points:pts,event,power,x:hx,depth:s.depth});
   if(s.depth>=1){s.nail++;if(s.nail>=this.NAILS){s.done=true;const left=this.SWINGS-s.swings;if(left>0){s.score+=left*40;ev(s,'bonus',{points:left*40,left});}}else this.place(s);}
   this.after(s);return r;
  },
  after(s){if(s.swings>=this.SWINGS)s.done=true;}
 };

 // 2. Log Chop: logs ride a conveyor under the axe. Smash when the chalk line
 // lines up with the axe. Hard enough splits it clean; too soft and the axe
 // gets stuck. Knotty logs need a bigger smash. (s.log is the list of swings,
 // so the log number lives in s.logNo.)
 const Wood={
  LOGS:6,AXE:.5,
  create(random){const s=base('wood',random);s.logNo=0;s.split=0;this.spawn(s);return s;},
  spawn(s){const r=s.random;s.lx=1.18;s.w=.075;s.knot=s.logNo>=2&&r()<.4;s.speed=.24+s.logNo*.035;s.resolved=false;s.wait=0;},
  step(s,dt){
   if(s.done)return;s.t+=dt;
   if(s.resolved){s.wait-=dt;if(s.wait<=0){s.logNo++;if(s.logNo>=this.LOGS)s.done=true;else this.spawn(s);}return;}
   s.lx-=s.speed*dt;
   if(s.lx<this.AXE-.24){s.resolved=true;s.wait=.45;s.swings++;s.log.push({grade:'miss',points:0,event:'gone'});ev(s,'smash',{grade:'miss',points:0,event:'gone',power:0});}
  },
  smash(s,power){
   if(s.done||s.resolved)return null;
   const grade=gradeOf((s.lx-this.AXE)/s.w);
   // Too early or late: the axe bites the belt and the log keeps riding.
   if(grade==='miss'){const r={grade,points:0,event:'belt',power};s.log.push({grade,points:0,event:'belt'});ev(s,'smash',r);return r;}
   const need=s.knot?.6:.3,clean=power>=need;
   let pts=points(grade,power);if(!clean)pts=Math.round(pts*.5);else{if(grade==='perfect')pts+=20;if(s.knot)pts+=30;}
   const r=finishSmash(s,{grade,points:pts,event:clean?'split':'stuck',power,knot:s.knot});
   if(clean)s.split++;
   s.resolved=true;s.wait=clean?.8:1.1;return r;
  }
 };

 // 3. Mole Mayhem: the hammer swings across three holes. Smash when it is
 // over a mole. Golden moles score double. The bunny is a friend: hitting it
 // scores nothing (and takes nothing away).
 const Moles={
  TIME:20,HOLES:[.2,.5,.8],REACH:.095,
  create(random){const s=base('moles',random);s.phase=0;s.holes=this.HOLES.map(x=>({x,who:null,up:0,until:0,bonk:0}));s.next=.6;s.whacked=0;s.combo=0;return s;},
  hammer(s){return .5+.4*Math.sin(TAU*s.phase);},
  step(s,dt){
   if(s.done)return;s.t+=dt;
   const pace=1+s.t/this.TIME*.8;s.phase+=dt*.38*pace;
   for(const h of s.holes){
    h.up=clamp(h.up+(h.who&&s.t<h.until&&!h.bonk?dt*7:-dt*7));
    if(h.bonk)h.bonk=Math.max(0,h.bonk-dt);
    if(h.who&&s.t>=h.until&&h.up<=0){h.who=null;h.bonk=0;}
   }
   s.next-=dt;
   if(s.next<=0&&s.t<this.TIME-.6){
    const free=s.holes.filter(h=>!h.who);
    if(free.length){const r=s.random,h=free[Math.floor(r()*free.length)];const roll=r();
     h.who=roll<.18?'bunny':roll<.28?'gold':'mole';h.until=s.t+(1.7-.6*Math.min(1,s.t/this.TIME))+r()*.4;h.bonk=0;}
    s.next=(.55+s.random()*.5)/pace;
   }
   if(s.t>=this.TIME)s.done=true;
  },
  smash(s,power){
   if(s.done)return null;
   const hx=this.hammer(s);let near=null,d=1;
   for(const h of s.holes){const k=Math.abs(h.x-hx);if(k<d){d=k;near=h;}}
   const err=d/this.REACH,up=near&&near.who&&!near.bonk&&near.up>.45;
   if(!up||gradeOf(err)==='miss'){s.combo=0;return finishSmash(s,{grade:'miss',points:0,event:'dirt',power,x:hx});}
   if(near.who==='bunny'){near.bonk=.5;near.until=s.t;s.combo=0;return finishSmash(s,{grade:'miss',points:0,event:'bunny',power,x:near.x});}
   const grade=gradeOf(err);s.combo++;s.whacked++;
   let pts=points(grade,power)*(near.who==='gold'?2:1)+Math.min(5,s.combo-1)*10;
   const gold=near.who==='gold';near.bonk=.4;near.until=s.t;
   return finishSmash(s,{grade,points:pts,event:gold?'gold':'mole',power,x:near.x,combo:s.combo});
  }
 };

 // 4. Strongman Bell: three swings, all about power. A ring pulses on the
 // striker; smashing on the pulse adds a timing boost.
 const Bell={
  SWINGS:3,RING:.85,PULSE:1.3,CAP:30,
  create(random){const s=base('bell',random);s.puck=0;s.peak=0;s.flight=0;s.rung=0;s.wait=0;s.heights=[];return s;},
  pulse(s){const p=(s.t%this.PULSE)/this.PULSE;return Math.abs(p-.5)*2;}, // 0 at the sweet moment
  step(s,dt){
   if(s.done)return;s.t+=dt;
   if(s.flight>0){s.flight=Math.max(0,s.flight-dt);const k=1-s.flight/1.6;s.puck=s.peak*Math.sin(Math.PI*Math.min(1,k));}
   else s.puck=0;
   if(s.wait>0){s.wait-=dt;if(s.wait<=0&&s.swings>=this.SWINGS)s.done=true;}
   if(s.t>=this.CAP&&s.flight<=0)s.done=true;
  },
  ready(s){return !s.done&&s.flight<=0&&s.wait<=0;},
  smash(s,power){
   if(!this.ready(s))return null;
   const timing=gradeOf(this.pulse(s)/.35);
   const boost={perfect:1.22,great:1.12,good:1.05,miss:1}[timing];
   const h=clamp(Math.pow(clamp(power),.6)*boost);
   const rung=h>=this.RING;if(rung)s.rung++;
   s.peak=h;s.flight=1.6;s.wait=1.75;s.heights.push(h);
   const pts=Math.round(h*100)+(rung?100:0)+(timing==='perfect'?15:0);
   const event=rung?'ding':h>=.7?'almost':'puck';
   return finishSmash(s,{grade:rung?'perfect':h>=.6?'great':h>=.35?'good':'miss',timing,points:pts,event,power,height:h});
  }
 };

 // 5. Blacksmith: the sword comes out of the forge white hot and cools.
 // Smash while it glows orange. Too cold and it will not bend.
 const Smith={
  HEATS:6,COOL:2.6,SWEET:.6,
  create(random){const s=base('smith',random);s.heat=0;s.heatNo=0;s.shape=0;s.struck=false;s.gap=.8;s.hot=false;return s;},
  step(s,dt){
   if(s.done)return;s.t+=dt;
   if(!s.hot){s.gap-=dt;if(s.gap<=0){if(s.heatNo>=this.HEATS){s.done=true;return;}s.hot=true;s.heat=1;s.struck=false;s.heatNo++;ev(s,'heat');}return;}
   s.heat=Math.max(0,s.heat-dt/this.COOL*(1+s.heatNo*.06));
   if(s.heat<=0){s.hot=false;s.gap=.9;if(!s.struck){s.swings++;s.log.push({grade:'miss',points:0,event:'cooled'});ev(s,'smash',{grade:'miss',points:0,event:'cooled',power:0});}}
  },
  zone(heat){return heat>.82?'white':heat>=.38?'orange':heat>0?'cold':'off';},
  smash(s,power){
   if(s.done||!s.hot||s.struck)return null;
   const z=this.zone(s.heat);
   if(z==='cold'){s.struck=true;return finishSmash(s,{grade:'miss',points:5,event:'cold',power,heat:s.heat});}
   const grade=z==='white'?'good':gradeOf((s.heat-this.SWEET)/.22);
   s.shape=clamp(s.shape+({perfect:.2,great:.15,good:.09,miss:.04}[grade])*(.5+.5*power));
   s.struck=true;s.heat=Math.min(s.heat,.3);
   return finishSmash(s,{grade,points:points(grade,power),event:'clang',power,heat:s.heat,shape:s.shape});
  },
  rank(shape){return shape>=.95?'Legendary':shape>=.75?'Gold':shape>=.5?'Silver':'Bronze';}
 };

 // 6. Coconut Crack: the coconut rolls on the rock. Smash when the crack is
 // on top. Crack it open, then the next one rolls in, a little faster.
 const Coconut={
  TIME:20,
  create(random){const s=base('coconut',random);s.angle=random?random()*TAU:0;s.crack=0;s.opened=0;s.spin=1.7;s.wait=0;s.dir=1;return s;},
  // 0 when the crack points straight up
  offset(s){let a=((s.angle%TAU)+TAU)%TAU;if(a>Math.PI)a-=TAU;return a;},
  step(s,dt){
   if(s.done)return;s.t+=dt;
   if(s.wait>0){s.wait-=dt;if(s.wait<=0){s.crack=0;s.angle=s.random()*TAU;s.spin=Math.min(4.2,s.spin+.35);s.dir=s.random()<.5?-1:1;ev(s,'new-coconut');}}
   else s.angle+=s.spin*s.dir*dt;
   if(s.t>=this.TIME)s.done=true;
  },
  smash(s,power){
   if(s.done||s.wait>0)return null;
   const grade=gradeOf(this.offset(s)/.42);
   if(grade==='miss')return finishSmash(s,{grade,points:0,event:'bonk',power});
   s.crack=clamp(s.crack+({perfect:.6,great:.42,good:.28}[grade])*(.35+.65*power)+(grade==='perfect'&&power>=.9?1:0));
   let pts=points(grade,power),event='crack';
   if(s.crack>=1){event='open';pts+=50;s.opened++;s.wait=.9;}
   return finishSmash(s,{grade,points:pts,event,power,crack:s.crack});
  }
 };

 // 7. Plate Party: plates fly across the room. Smash when one is in the
 // middle of the ring. Golden plates score double; streaks add up.
 const Plates={
  TIME:20,RING:.5,REACH:.085,
  create(random){const s=base('plates',random);s.plates=[];s.next=.4;s.broken=0;s.combo=0;s.seq=0;return s;},
  step(s,dt){
   if(s.done)return;s.t+=dt;
   const pace=1+s.t/this.TIME*.7;
   for(const p of s.plates){if(!p.broken)p.x+=p.v*dt*pace;else p.life-=dt;}
   s.plates=s.plates.filter(p=>p.broken?p.life>0:p.x>-.15&&p.x<1.15);
   s.next-=dt;
   if(s.next<=0&&s.t<this.TIME-.5){
    const r=s.random,fromLeft=r()<.5;
    s.plates.push({id:++s.seq,x:fromLeft?-.1:1.1,v:(fromLeft?1:-1)*(.62+r()*.18),arc:.22+r()*.12,gold:r()<.12,spin:r()*TAU,broken:false,life:0});
    s.next=(.75+r()*.45)/pace;
   }
   if(s.t>=this.TIME)s.done=true;
  },
  height(p){return Math.sin(Math.PI*clamp((p.x+.1)/1.2))*p.arc;},
  smash(s,power){
   if(s.done)return null;
   let best=null,d=9;
   for(const p of s.plates){if(p.broken)continue;const k=Math.abs(p.x-this.RING);if(k<d){d=k;best=p;}}
   const grade=best?gradeOf(d/this.REACH):'miss';
   if(grade==='miss'){s.combo=0;return finishSmash(s,{grade,points:0,event:'air',power});}
   best.broken=true;best.life=1.1;s.broken++;s.combo++;
   const pts=points(grade,power)*(best.gold?2:1)+Math.min(6,s.combo-1)*10;
   return finishSmash(s,{grade,points:pts,event:best.gold?'gold':'plate',power,plate:best.id,combo:s.combo});
  }
 };

 const SIMS={nail:Nail,wood:Wood,moles:Moles,bell:Bell,smith:Smith,coconut:Coconut,plates:Plates};

 const STATIONS=[
  {id:'nail',name:'Nail It',tag:'Hammer the nail flush',line:'Smash when the hammer is over the nail.',voice:'Smash when the hammer is right over the nail!',color:'#ffb43c',icon:'hammer'},
  {id:'wood',name:'Log Chop',tag:'Split every log',line:'Smash when the axe lines up with the log.',voice:'Smash when the axe lines up with the log!',color:'#8fd16a',icon:'axe'},
  {id:'moles',name:'Mole Mayhem',tag:'Bop moles, save the bunny',line:'Smash the moles. Not the bunny!',voice:"Smash the moles. Don't hit the bunny!",color:'#c98bff',icon:'mole'},
  {id:'bell',name:'Strongman Bell',tag:'Ring the bell',line:'Smash as hard as you can.',voice:'Smash as hard as you can and ring the bell!',color:'#ff5a6e',icon:'bell'},
  {id:'smith',name:'The Forge',tag:'Shape a sword',line:'Smash while the sword glows.',voice:"Smash the sword while it's glowing hot!",color:'#ff7a2e',icon:'sword'},
  {id:'coconut',name:'Coconut Crack',tag:'Crack them open',line:'Smash when the crack is on top.',voice:'Smash when the crack is on top!',color:'#5fd6c8',icon:'coconut'},
  {id:'plates',name:'Plate Party',tag:'Smash flying plates',line:'Smash plates in the middle of the ring.',voice:'Smash the plates right in the middle!',color:'#6fb6ff',icon:'plate'}
 ];
 const STATION_IDS=STATIONS.map(s=>s.id);
 const station=id=>STATIONS.find(s=>s.id===id)||null;
 function create(id,random){const sim=SIMS[id];if(!sim)throw new Error('Unknown station '+id);return sim.create(random||Math.random);}
 function step(s,dt){if(!s||!Number.isFinite(dt)||dt<=0)return;SIMS[s.id].step(s,Math.min(dt,.1));}
 // The hammer has to come back up before the next smash, so smashing over
 // and over is not a strategy; you have to wait for the moment.
 const RECOVER={nail:.45,wood:.45,moles:.32,bell:0,smith:.3,coconut:.4,plates:.3};
 function smash(s,power){
  if(!s||s.done)return null;
  if(s.t<(s.ready||0))return null;
  const r=SIMS[s.id].smash(s,clamp(Number(power)||0));
  if(r)s.ready=s.t+(RECOVER[s.id]||0)+(r.grade==='miss'&&s.id!=='bell'?.3:0);
  return r;
 }
 function drain(s){const out=s.events;s.events=[];return out;}

 // ---------- the shift: players take turns ----------
 const PLAYER_COLORS=['#ffb43c','#5fd6c8','#ff5a8a','#8fd16a','#c98bff','#6fb6ff'];
 const MAX_PLAYERS=6;
 function makePlayers(n){n=clamp(Math.round(Number(n)||1),1,MAX_PLAYERS);return Array.from({length:n},(_,i)=>({id:i,name:'Player '+(i+1),color:PLAYER_COLORS[i]}));}
 function shiftOrder(stations,players){
  const out=[];for(const st of stations)for(const p of players)out.push({station:st,player:p.id});return out;
 }
 function pickShift(kind,random=Math.random){
  if(kind==='full')return [...STATION_IDS];
  if(STATION_IDS.includes(kind))return [kind];
  const pool=[...STATION_IDS];const out=[];while(out.length<3&&pool.length)out.push(pool.splice(Math.floor(random()*pool.length),1)[0]);return out;
 }
 // results: [{station, player, score}] -> standings sorted by total, with
 // station wins (most points at a station; ties share the win).
 function standings(players,results){
  const rows=players.map(p=>({id:p.id,name:p.name,color:p.color,total:0,wins:0,scores:{}}));
  for(const r of results){const row=rows[r.player];if(!row)continue;row.total+=r.score;row.scores[r.station]=(row.scores[r.station]||0)+r.score;}
  const stationsPlayed=[...new Set(results.map(r=>r.station))];
  if(players.length>1)for(const st of stationsPlayed){const top=Math.max(...rows.map(r=>r.scores[st]||0));if(top>0)for(const r of rows)if((r.scores[st]||0)===top)r.wins++;}
  const sorted=[...rows].sort((a,b)=>b.total-a.total||b.wins-a.wins||a.id-b.id);
  let place=0,prev=null;sorted.forEach((r,i)=>{if(!prev||r.total!==prev.total)place=i+1;r.place=place;prev=r;});
  return sorted;
 }
 // Stars for one turn, relative to what a great turn scores at that station.
 const GREAT_TURN={nail:1100,wood:750,moles:2600,bell:560,smith:560,coconut:900,plates:3000};
 function stars(id,score){const g=GREAT_TURN[id]||800;return score>=g?3:score>=g*.55?2:score>0?1:0;}
 function titleFor(id,s){
  if(id==='nail')return s.flush>=Nail.NAILS?'Master carpenter':s.flush>=3?'Handy hammer':'Apprentice';
  if(id==='wood')return s.split>=Wood.LOGS?'Lumberjack legend':s.split>=4?'Timber pro':'Wood whacker';
  if(id==='moles')return s.whacked>=18?'Mole master':s.whacked>=10?'Mole patrol':'Mole spotter';
  if(id==='bell')return s.rung>=3?'Strongest in the shop':s.rung?'Bell ringer':'Getting stronger';
  if(id==='smith')return Smith.rank(s.shape)+' sword';
  if(id==='coconut')return s.opened>=6?'Coconut king':s.opened>=3?'Shell cracker':'Coconut knocker';
  if(id==='plates')return s.broken>=20?'Plate legend':s.broken>=10?'Party starter':'Plate popper';
  return '';
 }
 function statLine(id,s){
  if(id==='nail')return s.flush+' of '+Nail.NAILS+' nails flush';
  if(id==='wood')return s.split+' of '+Wood.LOGS+' logs split';
  if(id==='moles')return s.whacked+' moles bopped';
  if(id==='bell')return s.rung+' of '+Bell.SWINGS+' bells rung';
  if(id==='smith')return Math.round(s.shape*100)+'% sword shaped';
  if(id==='coconut')return s.opened+' coconuts cracked';
  if(id==='plates')return s.broken+' plates smashed';
  return '';
 }

 // ---------- saved shop records ----------
 function validSave(v){
  if(!v||typeof v!=='object'||Array.isArray(v))return false;
  if(v.records!==undefined){
   if(!v.records||typeof v.records!=='object'||Array.isArray(v.records))return false;
   for(const [k,r] of Object.entries(v.records)){if(!STATION_IDS.includes(k)&&k!=='shift')return false;if(!Number.isFinite(r)||r<0||r>1e6)return false;}
  }
  if(v.players!==undefined&&!(Number.isInteger(v.players)&&v.players>=1&&v.players<=MAX_PLAYERS))return false;
  return true;
 }
 function cleanSave(v){return validSave(v)?{records:{...(v.records||{})},players:v.players||1}:{records:{},players:1};}

 return {clamp,TAU,FORCE,powerOf,tierOf,WINDUP,windupPower,SmashReader,GRADES,GRADE_POINTS,gradeOf,points,swing,rng,
  SIMS,RECOVER,STATIONS,STATION_IDS,station,create,step,smash,drain,PLAYER_COLORS,MAX_PLAYERS,makePlayers,shiftOrder,pickShift,standings,stars,GREAT_TURN,titleFor,statLine,validSave,cleanSave};
});

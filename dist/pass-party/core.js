/* Pass Party: rules and ball readers, no DOM. Quick ball challenges back to
   back; a miss costs a heart and the ball goes to the next player. Bomb
   rounds pass one ticking ball around the room. Every number shown comes
   straight from the ball's sensors (turns, airtime, peak g, shake count). */
(function(root,factory){
 const api=factory();
 if(typeof module==='object'&&module.exports)module.exports=api;else root.BallZPassPartyCore=api;
})(typeof globalThis!=='undefined'?globalThis:this,function(){
 'use strict';
 const G=9.81,TAU=Math.PI*2;
 const clamp=(v,a=0,b=1)=>Math.min(b,Math.max(a,v));
 const HEARTS=3;
 const COLORS=['#ffcf3a','#5fd6c8','#ff5a8a','#8fd16a','#c98bff','#6fb6ff','#ff9f43','#f5f5f5'];
 // Each challenge: one big word, a move-card gesture, and what the ball must do.
 const GAMES=[
  {id:'spin',word:'Spin it!',gesture:'twist',line:'One full spin',voice:'Spin it!',keys:'S'},
  {id:'toss',word:'Toss it!',gesture:'toss-plain',line:'Up and catch',voice:'Toss it!',keys:'Space'},
  {id:'shake',word:'Shake it!',gesture:'shake',line:'Shake shake shake',voice:'Shake it!',keys:'K'},
  {id:'slap',word:'Slap it!',gesture:'smash',line:'One big slap',voice:'Slap it!',keys:'Enter'},
  {id:'freeze',word:'Freeze!',gesture:'hold',line:'Hold it still',voice:"Freeze! Don't move!",keys:'wait'},
  {id:'soft',word:'Catch it soft!',gesture:'toss-plain',line:'Gentle catch',voice:'Catch it nice and soft!',keys:'Space'},
  {id:'blue',word:'Tap blue!',gesture:'',line:'',voice:'Tap blue',color:'blue',keys:'←'},
  {id:'red',word:'Tap red!',gesture:'',line:'',voice:'Tap red',color:'red',keys:'→'},
  {id:'green',word:'Tap green!',gesture:'',line:'',voice:'Tap green',color:'green',keys:'↓'}
 ];
 const game=id=>GAMES.find(g=>g.id===id)||GAMES[0];
 // Time to do the move: generous at first, quicker with every win in a turn.
 function timeFor(id,streak){
  const base=id==='toss'||id==='soft'?4.2:id==='freeze'?3:id==='shake'?3.6:3.4;
  const min=id==='toss'||id==='soft'?2.4:id==='freeze'?3:1.8;
  return Math.max(min,base-.22*streak);
 }
 // Never the same challenge twice in a row; colours do not stack up.
 function pick(prev,rand=Math.random){
  for(let i=0;i<20;i++){const g=GAMES[Math.floor(rand()*GAMES.length)];if(g.id===prev)continue;if(game(prev).color&&g.color&&rand()<.6)continue;return g.id;}
  return GAMES.find(g=>g.id!==prev).id;
 }
 const SHAKES=7,SPIN_TURNS=1,SOFT_G=3.2,SLAP_G=3.0,MIN_AIR=.12;

 // ---------- the ball reader for one challenge ----------
 // Fed raw samples: a in m/s^2, g in rad/s, dt in seconds.
 function reader(id){
  return {id,rot:[0,0,0],t:0,done:false,ok:false,turns:0,peakRPM:0,air:0,peakG:0,shakes:0,low:0,lastPeak:-9,above:false,recentLow:-9,landing:null,moved:0,reason:''};
 }
 function push(r,a,g,dt){
  if(r.done||!Array.isArray(a)||!Array.isArray(g))return r;
  r.t+=dt;
  const mag=Math.hypot(...a)/G,spd=Math.hypot(...g);
  if(!Number.isFinite(mag)||!Number.isFinite(spd))return r;
  const rpm=spd*60/TAU;
  // free fall: the ball has left the hands
  if(mag<.35){r.low+=dt;r.recentLow=r.t;}
  if(mag>=.35&&r.low>0){
   const air=r.low;r.low=0;
   if(air>=MIN_AIR&&!r.landing){r.air=air;r.landing={at:r.t,peak:mag};}
  }
  if(r.landing){r.landing.peak=Math.max(r.landing.peak,mag);}
  switch(r.id){
   case 'spin':
    // signed: a wave back and forth cancels out; only a real spin adds up
    for(let k=0;k<3;k++)r.rot[k]+=g[k]*dt;
    r.turns=Math.hypot(...r.rot)/TAU;if(spd>2.5)r.peakRPM=Math.max(r.peakRPM,rpm);
    if(r.turns>=SPIN_TURNS)win(r);
    break;
   case 'toss':
    if(r.landing&&r.t-r.landing.at>.05)win(r);
    break;
   case 'soft':
    if(r.landing&&r.t-r.landing.at>=.15){r.peakG=r.landing.peak;if(r.peakG<=SOFT_G)win(r);else lose(r,'hard');}
    break;
   case 'shake':
    if(mag>2.0&&!r.above&&r.t-r.lastPeak>.07&&r.t-r.recentLow>.2){r.above=true;r.lastPeak=r.t;r.shakes++;}
    if(mag<1.6)r.above=false;
    if(r.shakes>=SHAKES)win(r);
    break;
   case 'slap':
    r.peakG=Math.max(r.peakG,mag);
    if(mag>=SLAP_G&&r.t-r.recentLow>.3)win(r);
    break;
   case 'freeze':
    // a short grace to settle, then any real move ends it
    if(r.t>.8&&(spd>1.3||Math.abs(mag-1)>.3)){r.moved++;if(r.moved>=40)lose(r,'moved');}else if(r.t>.8)r.moved=Math.max(0,r.moved-1);
    break;
  }
  return r;
 }
 function win(r){if(!r.done){r.done=true;r.ok=true;}}
 function lose(r,reason){if(!r.done){r.done=true;r.ok=false;r.reason=reason||'';}}
 // A colour tap from the shared tap reader (left=blue, right=red, select=green).
 const TAP={left:'blue',right:'red',select:'green'};
 function tap(r,action){const want=game(r.id).color;if(r.done||!want)return false;if(TAP[action]===want){win(r);return true;}return false;}
 // Time ran out: Freeze wins by lasting; everything else missed.
 function timeout(r){if(r.done)return r;if(r.id==='freeze')win(r);else lose(r,'time');return r;}
 // The exact number to show after a win, straight from the sensors.
 function statOf(r){
  if(!r.ok)return '';
  if(r.id==='spin'&&r.peakRPM>0)return Math.round(r.peakRPM)+' RPM';
  if((r.id==='toss'||r.id==='soft')&&r.air>0)return (r.air).toFixed(2)+' s in the air';
  if(r.id==='soft'&&r.peakG>0)return r.peakG.toFixed(1)+' g catch';
  if(r.id==='slap'&&r.peakG>0)return r.peakG.toFixed(1)+' g';
  if(r.id==='shake')return r.shakes+' shakes';
  return '';
 }

 // ---------- players ----------
 function makePlayer(name,i){return {id:i,name:String(name||'').trim().slice(0,18)||'Player '+(i+1),color:COLORS[i%COLORS.length],hearts:HEARTS,points:0,bestStreak:0,bestAir:0,bestRPM:0,out:false};}
 function makePlayers(names){return (names.length?names:['Player 1']).map(makePlayer);}
 const alive=ps=>ps.filter(p=>!p.out);
 function nextIndex(ps,i){if(!ps.length)return -1;for(let k=1;k<=ps.length;k++){const j=(i+k)%ps.length;if(!ps[j].out)return j;}return -1;}
 function hurt(p){p.hearts=Math.max(0,p.hearts-1);if(p.hearts===0)p.out=true;return p.out;}
 function record(p,r){if(!r.ok)return;p.points++;if(r.air)p.bestAir=Math.max(p.bestAir,r.air);if(r.peakRPM)p.bestRPM=Math.max(p.bestRPM,r.peakRPM);}
 // Game over: one left with friends, none left solo.
 function over(ps){return ps.length>1?alive(ps).length<=1:alive(ps).length===0;}
 function standings(ps){return [...ps].sort((a,b)=>(a.out-b.out)||(b.hearts-a.hearts)||(b.points-a.points)||(a.id-b.id));}
 // A bomb round comes every few turns once there are two or more players left.
 const BOMB_EVERY=3;
 const bombDue=(ps,turns)=>alive(ps).length>=2&&turns>0&&turns%BOMB_EVERY===0;

 // ---------- the bomb ----------
 // A hidden fuse; the tick speeds up as it burns down.
 function bomb(rand=Math.random){return {fuse:12+rand()*14,t:0,lit:false,lock:null,inAir:false,passes:0,low:0,blown:false,landPeak:0};}
 function tickGap(b){const left=Math.max(0,b.fuse-b.t);return clamp(left/14,.0,1)*.75+.1;}
 function heat(b){return clamp(b.t/b.fuse);}
 // Feed the bomb the ball's motion. Returns 'release', 'catch', 'blocked' or null.
 function bombPush(b,a,dt,rand=Math.random){
  if(!b.lit||b.blown)return null;
  const mag=Math.hypot(...a)/G;let ev=null;
  if(!Number.isFinite(mag))return null;
  if(mag<.35){b.low+=dt;if(!b.inAir&&b.low>=MIN_AIR){b.inAir=true;ev=b.lock?'blocked':'release';}}
  else{
   if(b.inAir&&mag>.7){b.inAir=false;if(b.blockedFlight)ev='land';else{b.passes++;ev='catch';if(!b.lock&&rand()<.4)b.lock=['blue','red','green'][Math.floor(rand()*3)];}b.blockedFlight=false;}
   b.low=0;
  }
  if(ev==='blocked')b.blockedFlight=true;
  return ev;
 }
 function bombTap(b,action){if(!b.lock)return false;if(TAP[action]===b.lock){b.lock=null;return true;}return false;}
 function bombStep(b,dt){if(!b.lit||b.blown)return false;b.t+=dt;if(b.t>=b.fuse){b.blown=true;return true;}return false;}
 // Keyboard and mouse pass: no sensor, just move it on.
 function bombPass(b,rand=Math.random){if(!b.lit||b.blown)return 'none';if(b.lock)return 'blocked';b.passes++;if(rand()<.4)b.lock=['blue','red','green'][Math.floor(rand()*3)];return 'catch';}

 // ---------- names kept on this device ----------
 function cleanNames(v){return Array.isArray(v)?v.filter(s=>typeof s==='string').map(s=>s.trim().slice(0,18)).filter(Boolean).slice(0,40):[];}

 return {G,HEARTS,COLORS,GAMES,game,timeFor,pick,reader,push,tap,timeout,statOf,TAP,SHAKES,SOFT_G,SLAP_G,MIN_AIR,
  makePlayer,makePlayers,alive,nextIndex,hurt,record,over,standings,BOMB_EVERY,bombDue,
  bomb,tickGap,heat,bombPush,bombTap,bombStep,bombPass,cleanNames,clamp};
});

/* Pass Party: rules and ball readers, no DOM. Quick ball challenges back to
   back for one player at a time; a miss costs a heart, three misses end the
   run, and the score goes on the high score board for the next player to
   beat. Every number shown comes straight from the ball's sensors (turns,
   airtime, peak g, shake count). */
(function(root,factory){
 const api=factory();
 if(typeof module==='object'&&module.exports)module.exports=api;else root.BallZPassPartyCore=api;
})(typeof globalThis!=='undefined'?globalThis:this,function(){
 'use strict';
 const G=9.81,TAU=Math.PI*2;
 const clamp=(v,a=0,b=1)=>Math.min(b,Math.max(a,v));
 const HEARTS=3;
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

 // ---------- one player, three hearts ----------
 function makePlayer(initials){return {initials:cleanInitials(initials)||'??',hearts:HEARTS,score:0,bestStreak:0,bestAir:0,bestRPM:0,out:false};}
 function hurt(p){p.hearts=Math.max(0,p.hearts-1);if(p.hearts===0)p.out=true;return p.out;}
 function record(p,r){if(!r.ok)return;p.score++;if(r.air)p.bestAir=Math.max(p.bestAir,r.air);if(r.peakRPM)p.bestRPM=Math.max(p.bestRPM,r.peakRPM);}

 // ---------- the high score board ----------
 const LETTERS='ABCDEFGHIJKLMNOPQRSTUVWXYZ';
 const BOARD_SIZE=10;
 const INITIALS=2;
 function cleanInitials(v){return String(v||'').toUpperCase().replace(/[^A-Z]/g,'').slice(0,INITIALS);}
 function cleanBoard(v){return Array.isArray(v)?v.filter(e=>e&&typeof e==='object'&&Number.isInteger(e.score)&&e.score>=0&&e.score<10000).map(e=>({initials:cleanInitials(e.initials)||'??',score:e.score,at:Number.isFinite(e.at)?e.at:0})).sort(rank).slice(0,BOARD_SIZE):[];}
 const rank=(a,b)=>b.score-a.score||a.at-b.at;
 // Returns the place (1 = top), or 0 when the score did not make the board.
 function addScore(board,initials,score,at=Date.now()){
  const e={initials:cleanInitials(initials)||'??',score:Math.max(0,Math.floor(score)||0),at};
  board.push(e);board.sort(rank);const place=board.indexOf(e)+1;board.length=Math.min(board.length,BOARD_SIZE);
  return place<=BOARD_SIZE?place:0;
 }
 const top=board=>board.length?board[0].score:0;
 function stepLetter(ch,dir){const i=LETTERS.indexOf(ch);return LETTERS[((i<0?0:i)+dir+26)%26];}

 return {G,HEARTS,GAMES,game,timeFor,pick,reader,push,tap,timeout,statOf,TAP,SHAKES,SOFT_G,SLAP_G,MIN_AIR,
  makePlayer,hurt,record,LETTERS,BOARD_SIZE,INITIALS,cleanInitials,cleanBoard,addScore,top,stepLetter,clamp};
});

/* Grown-ups: the rules behind the locked section and its first game, Prove It.
   Pure functions and small state machines, so Node can test them. Nothing here
   touches Bluetooth, the DOM or storage.

   The lock: a 4-tap colour pattern (b = blue, r = red, g = green) that a grown-up
   sets on this device the first time. Only a hash of it is kept, never the
   pattern itself, and nothing about it lives in the site's code.

   Prove It: a challenge goes up, players take turns raising a bid on what they
   can do with the ball, and anyone can call "Prove it!". The last bidder then
   has to back it up. Ball challenges are measured exactly from the 800 Hz
   samples (accel in m/s², gyro in rad/s): full turns from the gyro, hangtime
   from the free-fall stretch, taps from the shared impact detector, still time
   from the gyro. The weird ones are settled by a room vote. */
(function(root,factory){
 const api=factory();
 if(typeof module==='object'&&module.exports)module.exports=api;
 else root.BallZGrownUpsCore=api;
})(typeof globalThis!=='undefined'?globalThis:this,function(){
 'use strict';
 const G=9.81,TAU=Math.PI*2,FREE_FALL_G=.35;
 const clamp=(x,a=0,b=1)=>Math.min(b,Math.max(a,x));
 const mag=v=>Math.hypot(v[0],v[1],v[2]);
 const finite=v=>Array.isArray(v)&&v.length===3&&v.every(Number.isFinite);

 // ---------- the lock ----------
 const COLORS=['b','r','g'],PATTERN_LENGTH=4;
 const ACTION_COLOR={left:'b',right:'r',select:'g'};
 const validPattern=p=>typeof p==='string'&&p.length===PATTERN_LENGTH&&[...p].every(c=>COLORS.includes(c));
 // FNV-1a over a salted pattern: enough that the saved value is not the pattern itself.
 function hashPattern(p){
  let h=0x811c9dc5;const s='ballz-grown-ups:'+p;
  for(let i=0;i<s.length;i++){h^=s.charCodeAt(i);h=Math.imul(h,0x01000193)>>>0;}
  return 'p1-'+h.toString(36);
 }
 const matches=(p,hash)=>validPattern(p)&&typeof hash==='string'&&hashPattern(p)===hash;

 // A quick grown-up check before anyone can set the pattern: one sum, three cards.
 function grownUpCheck(rand=Math.random){
  const a=23+Math.floor(rand()*57),b=18+Math.floor(rand()*61),answer=a+b;
  const wrong=new Set();
  while(wrong.size<2){const d=[-11,-10,-9,-2,-1,1,2,9,10,11][Math.floor(rand()*10)];if(answer+d>0)wrong.add(answer+d);}
  const choices=[answer,...wrong];
  for(let i=choices.length-1;i>0;i--){const j=Math.floor(rand()*(i+1));[choices[i],choices[j]]=[choices[j],choices[i]];}
  return {question:a+' + '+b,answer,choices};
 }

 // ---------- challenges ----------
 // measure: which ball measurement settles it; vote: the room decides.
 // dp: decimals shown and used for the hit check; step: smallest raise.
 const CHALLENGES=[
  {id:'spin',title:'Top spin',line:'Spin the ball like a top on the table. Count the full turns before it stops.',unit:'turns',one:'turn',measure:'spin',open:3,step:1,max:300,dp:1},
  {id:'hang',title:'Hang time',line:'Toss it straight up and catch it. Seconds in the air.',unit:'seconds',one:'second',measure:'hang',open:.8,step:.1,max:5,dp:2},
  {id:'taps',title:'Fast hands',line:'Tap the ball as many times as you can in 5 seconds.',unit:'taps',one:'tap',measure:'taps',open:15,step:1,max:120,dp:0,seconds:5},
  {id:'tosses',title:'Juggler',line:'Toss and catch, over and over. Catches in 10 seconds.',unit:'catches',one:'catch',measure:'tosses',open:6,step:1,max:60,dp:0,seconds:10},
  {id:'still',title:'Steady hand',line:'Stand on one foot, ball flat on your palm, arm out. Seconds before it wobbles.',unit:'seconds',one:'second',measure:'still',open:10,step:1,max:60,dp:1},
  {id:'clap',title:'Clap trap',line:'Toss it up and clap before you catch it. Claps in one toss.',unit:'claps',one:'clap',vote:true,open:2,step:1,max:20,dp:0},
  {id:'behind',title:'Behind the back',line:'Catch it behind your back. Catches in a row.',unit:'catches',one:'catch',vote:true,open:1,step:1,max:20,dp:0},
  {id:'twirl',title:'Twirl',line:'Toss it, spin around once, catch it. Catches in a row.',unit:'catches',one:'catch',vote:true,open:1,step:1,max:20,dp:0},
  {id:'head',title:'Hat trick',line:'Balance the ball on your head, hands off. Seconds.',unit:'seconds',one:'second',vote:true,open:3,step:1,max:60,dp:0},
  {id:'weak',title:'Wrong hand',line:'Toss and catch with your weaker hand only. Catches in a row.',unit:'catches',one:'catch',vote:true,open:3,step:1,max:40,dp:0},
  {id:'floor',title:'Touch the floor',line:'Toss it, touch the floor, catch it. Catches in a row.',unit:'catches',one:'catch',vote:true,open:1,step:1,max:20,dp:0},
  {id:'countries',title:'Around the world',line:'Name a country with every toss and catch. No pauses, no repeats.',unit:'countries',one:'country',vote:true,open:5,step:1,max:60,dp:0},
  {id:'walk',title:'Waiter',line:'Ball on the back of your hand. Walk without dropping it. Steps.',unit:'steps',one:'step',vote:true,open:5,step:1,max:60,dp:0}
 ];
 const MEASURED=CHALLENGES.filter(c=>c.measure).map(c=>c.id);
 const byId=id=>CHALLENGES.find(c=>c.id===id)||null;
 const roundTo=(x,dp)=>Math.round(x*10**dp)/10**dp;
 const fmtValue=(c,v)=>Number(v).toFixed(c.step<1?1:0);
 const fmtMeasured=(c,v)=>Number(v).toFixed(c.dp);
 const unitFor=(c,v)=>Math.abs(v-1)<1e-9?c.one:c.unit;
 const hit=(c,measured,bid)=>roundTo(measured,c.dp)+1e-9>=bid;

 // A shuffled deck: no challenge repeats until every one has had a turn.
 function makeDeck(rand=Math.random){
  const ids=CHALLENGES.map(c=>c.id);
  for(let i=ids.length-1;i>0;i--){const j=Math.floor(rand()*(i+1));[ids[i],ids[j]]=[ids[j],ids[i]];}
  return ids;
 }

 // ---------- Prove It game ----------
 const POT_START=100,POT_PER_RAISE=50,MAX_PLAYERS=12;
 function createGame(names,{rand=Math.random}={}){
  const players=names.slice(0,MAX_PLAYERS).map((n,i)=>({name:String(n||'').trim().slice(0,16)||'Player '+(i+1),score:0}));
  if(!players.length)players.push({name:'Player 1',score:0});
  const g={players,round:0,deck:[],challenge:null,bids:[],turn:0,pot:0,phase:'idle',bidder:null,last:null};
  return g;
 }
 function nextRound(g,{rand=Math.random,ballReady=true}={}){
  if(!g.deck.length)g.deck=makeDeck(rand);
  const id=g.deck.shift();
  // Without a ball, ball challenges still work: the room votes instead.
  g.challenge={...byId(id)};
  if(!ballReady&&g.challenge.measure){g.challenge.vote=true;g.challenge.noBall=true;}
  g.round++;g.bids=[];g.pot=POT_START;g.bidder=null;g.last=null;
  g.turn=(g.round-1)%g.players.length;g.phase='bid';
  return g.challenge;
 }
 const high=g=>g.bids.length?g.bids[g.bids.length-1]:null;
 function minBid(g){const c=g.challenge,h=high(g);return h?roundTo(h.value+c.step,2):c.step<1?c.step:1;}
 const canCall=g=>g.phase==='bid'&&!!high(g)&&g.players.length>1;
 function bid(g,value){
  if(g.phase!=='bid')return false;
  const c=g.challenge,v=roundTo(value,2);
  if(!(v>=minBid(g)-1e-9)||v>c.max+1e-9)return false;
  if(g.bids.length)g.pot+=POT_PER_RAISE;
  g.bids.push({p:g.turn,value:v});
  if(g.players.length===1){g.bidder=0;g.phase='prove';return true;}
  g.turn=(g.turn+1)%g.players.length;
  return true;
 }
 function call(g){
  if(!canCall(g))return false;
  g.bidder=high(g).p;g.caller=g.turn;g.phase='prove';return true;
 }
 // Hit: the bidder takes the pot. Miss: everyone else splits it.
 function settle(g,made,measured=null){
  if(g.phase!=='prove')return null;
  const h=high(g),n=g.players.length,awards=new Array(n).fill(0);
  if(made)awards[g.bidder]=g.pot;
  else if(n>1){const share=Math.floor(g.pot/(n-1));for(let i=0;i<n;i++)if(i!==g.bidder)awards[i]=share;}
  awards.forEach((a,i)=>{g.players[i].score+=a;});
  g.last={made:!!made,measured,bid:h.value,bidder:g.bidder,pot:g.pot,awards};
  g.phase='result';
  return g.last;
 }
 const standings=g=>g.players.map((p,i)=>({...p,i})).sort((a,b)=>b.score-a.score||a.i-b.i);

 // ---------- ball measurements ----------
 // Each starts at "Go" and reports {value, done, live}. Times run on the sample clock.
 function createMeasure(kind,{Impact=null,seconds=5}={}){
  let clock=0,done=false,value=0;
  const m={kind,get value(){return value;},get done(){return done;},get clock(){return clock;},started:false,push:null};
  if(kind==='spin'){
   // Full turns from the gyro: starts once the ball turns faster than ~30 RPM,
   // ends after 0.7 s under ~5 RPM. A 20 s wait without a spin ends at 0.
   let quiet=0;
   m.push=(a,w,dt)=>{
    if(done||!finite(w))return;clock+=dt;const omega=mag(w);
    if(!m.started){if(omega>3.2){m.started=true;value+=omega*dt/TAU;}else if(clock>20)done=true;return;}
    if(omega>.5){value+=omega*dt/TAU;quiet=0;}else{quiet+=dt;if(quiet>=.7)done=true;}
    if(clock>40)done=true;
   };
  }else if(kind==='hang'||kind==='tosses'){
   // Free fall: the ball reads under 0.35 g. A flight of at least 0.12 s that
   // ends in a catch counts as one toss; hang time is that flight's length.
   let low=0,flights=0;
   m.push=(a,w,dt)=>{
    if(done||!finite(a))return;clock+=dt;const gs=mag(a)/G;
    if(gs<FREE_FALL_G){low+=dt;if(kind==='hang')m.started=low>=.12;}
    else{
     if(low>=.12){flights++;if(kind==='hang'){value=low;done=true;}else value=flights;}
     low=0;
    }
    if(kind==='hang'&&!done&&clock>20&&low===0)done=true;
    if(kind==='tosses'&&clock>=seconds&&low===0)done=true;
   };
   if(kind==='tosses')m.live=()=>value;
  }else if(kind==='taps'){
   // The shared impact detector in its sensitive mode, the same one Smash Shop uses.
   const impact=Impact?new Impact('sensitive'):null;
   m.push=(a,w,dt)=>{
    if(done||!finite(a))return;clock+=dt;
    if(impact&&impact.push(a,finite(w)?w:[0,0,0]))value++;
    if(clock>=seconds)done=true;
   };
  }else if(kind==='still'){
   // Seconds until the gyro passes ~30°/s for 0.1 s, or 60 s.
   let wobble=0;
   m.push=(a,w,dt)=>{
    if(done||!finite(w))return;clock+=dt;
    if(mag(w)>.55){wobble+=dt;if(wobble>=.1){value=Math.max(0,clock-wobble);done=true;}}else wobble=0;
    if(!done)value=clock;
    if(clock>=60){value=60;done=true;}
   };
  }else throw new Error('Unknown measure '+kind);
  return m;
 }

 return {COLORS,PATTERN_LENGTH,ACTION_COLOR,validPattern,hashPattern,matches,grownUpCheck,
  CHALLENGES,MEASURED,byId,roundTo,fmtValue,fmtMeasured,unitFor,hit,makeDeck,
  POT_START,POT_PER_RAISE,MAX_PLAYERS,createGame,nextRound,high,minBid,canCall,bid,call,settle,standings,
  createMeasure,clamp,FREE_FALL_G};
});

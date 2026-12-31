/* Grown-ups: the rules behind the locked section and its first game, Spin or Bust.
   Pure functions and small state machines, so Node can test them. Nothing here
   touches Bluetooth, the DOM or storage.

   The lock: a 4-tap colour pattern (b = blue, r = red, g = green) that a grown-up
   sets on this device the first time. Only a hash of it is kept, never the
   pattern itself, and nothing about it lives in the site's code.

   Spin or Bust: a push-your-luck wheel game show for up to 7 players and one
   ball. Spin the ball to spin the wheel, then bank or spin again. Whammies,
   steals, swaps, room votes and mystery boxes; three rounds and a final
   all-in spin. Optional drinking version. Showdown toss-offs use exact hang
   time from the 800 Hz samples (accel in m/s², gyro in rad/s). */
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

 // ---------- Spin or Bust ----------
 // One ball, passed around. Spin it to spin the wheel; where it stops is luck.
 // Slices: points, DOUBLE, WHAMMY, STEAL, SWAP, VOTE (room vote), MYSTERY box.
 const MAX_PLAYERS=7,LETTERS='ABCDEFGHIJKLMNOPQRSTUVWXYZ';
 const P=(v)=>({kind:'points',value:v,label:String(v)});
 const K=(kind,value=0)=>({kind,value,label:{double:'DOUBLE',whammy:'WHAMMY',steal:'STEAL',swap:'SWAP',vote:'VOTE',mystery:'?'}[kind]});
 const ROUNDS=[
  {id:1,name:'Warm-up',line:'Bank early or push your luck.',tags:['100 to 500','1 Whammy','Steal 300'],
   wheel:[P(100),K('double'),P(300),K('whammy'),P(200),K('steal',300),P(500),K('swap'),P(250),K('vote',400),P(400),K('mystery')]},
  {id:2,name:'Heating up',line:'Bigger slices. Two Whammies now.',tags:['200 to 1,000','2 Whammies','Steal 600'],
   wheel:[P(200),K('double'),P(600),K('whammy'),P(400),K('steal',600),P(1000),K('swap'),P(500),K('vote',800),K('whammy'),K('mystery')]},
  {id:3,name:'High rollers',line:'Huge points. Last place spins first.',tags:['500 to 2,000','2 Whammies','Steal 1,000'],
   wheel:[P(500),K('double'),P(1500),K('whammy'),P(1000),K('steal',1000),P(2000),K('swap'),P(750),K('vote',1200),K('whammy'),K('mystery')]}
 ];
 const FINAL={id:4,name:'Final spin',line:'All in doubles your score on a Double, and loses it all on a Whammy.',tags:['2 Doubles','3 Whammies','Up to 3,000'],
  wheel:[P(1000),K('double'),P(2000),K('whammy'),P(500),K('whammy'),P(3000),K('double'),P(1500),K('whammy'),P(2500),P(750)]};
 const SIPS={whammy:2,steal:2,vote:2,bigBank:1,bigBankAt:1000,finalWhammy:2};
 const validInitials=s=>typeof s==='string'&&/^[A-Z]{2}$/.test(s);
 const turnsPerRound=n=>n<=3?2:1;

 function createShow(initials,{drinking=false}={}){
  const players=initials.slice(0,MAX_PLAYERS).map(ini=>({ini:validInitials(ini)?ini:'??',score:0,sips:0,allIn:false}));
  return {players,drinking:!!drinking,round:0,turnIndex:0,order:[],cur:0,pot:0,spins:0,phase:'round',last:null,finalDone:0,log:[]};
 }
 const wheelFor=g=>g.round>ROUNDS.length?FINAL:ROUNDS[g.round-1];
 // Turn order: round 1 in seat order; rounds 3 and the final spin go from last place up.
 function startRound(g){
  g.round++;
  const n=g.players.length,seats=[...Array(n).keys()];
  const byScore=seats.slice().sort((a,b)=>g.players[a].score-g.players[b].score||a-b);
  const base=g.round>=3?byScore:seats.map(i=>(i+g.round-1)%n);
  g.order=g.round>ROUNDS.length?base:[].concat(...Array(turnsPerRound(n)).fill(base));
  g.turnIndex=0;g.phase='round';
  return wheelFor(g);
 }
 function startTurn(g){g.cur=g.order[g.turnIndex];g.pot=0;g.spins=0;g.phase=g.round>ROUNDS.length?'allin':'spin';g.last=null;return g.cur;}
 const isFinal=g=>g.round>ROUNDS.length;
 // Apply a landed slice. Returns what the screen should show next.
 function land(g,index){
  const w=wheelFor(g).wheel,s=w[((index%w.length)+w.length)%w.length],p=g.players[g.cur];
  g.spins++;const r={slice:s,index,before:g.pot,sips:0,give:0};
  if(isFinal(g)){
   if(s.kind==='points')p.score+=s.value;
   else if(s.kind==='double'){if(p.allIn)p.score*=2;else p.score+=1000;}
   else if(s.kind==='whammy'){if(p.allIn){r.lost=p.score;p.score=0;if(g.drinking)r.sips=SIPS.finalWhammy;}}
   r.next='final-result';
  }else if(s.kind==='points'){g.pot+=s.value;r.next='choice';}
  else if(s.kind==='double'){g.pot=g.pot>0?g.pot*2:200*g.round;r.next='choice';}
  else if(s.kind==='whammy'){r.lost=g.pot;g.pot=0;if(g.drinking)r.sips=SIPS.whammy;r.next='whammy';}
  else r.next=s.kind; // steal, swap, vote, mystery pick a player first
  if(r.sips)p.sips+=r.sips;
  g.last=r;g.phase=r.next;
  return r;
 }
 function bank(g){
  const p=g.players[g.cur],amount=g.pot;p.score+=amount;g.pot=0;
  const give=g.drinking&&amount>=SIPS.bigBankAt?SIPS.bigBank:0;
  g.phase='banked';return {amount,give};
 }
 const others=g=>g.players.map((p,i)=>i).filter(i=>i!==g.cur);
 function steal(g,victim){
  const v=g.players[victim],amount=Math.min(g.last.slice.value,v.score);
  v.score-=amount;g.players[g.cur].score+=amount;
  g.lastSteal={thief:g.cur,victim,amount};g.phase='steal-done';
  return {amount,give:g.drinking?SIPS.steal:0};
 }
 // Showdown: the robbed player tosses against the thief. Higher hang time keeps the points.
 function showdown(g,thiefHang,victimHang){
  const s=g.lastSteal;if(!s)return null;
  const victimWins=victimHang>thiefHang;
  if(victimWins){g.players[s.thief].score-=s.amount;g.players[s.victim].score+=s.amount;}
  g.lastSteal=null;return {victimWins,amount:s.amount};
 }
 function swap(g,other){
  const a=g.players[g.cur],b=g.players[other];[a.score,b.score]=[b.score,a.score];g.phase='swap-done';return {with:other};
 }
 function vote(g,winner){g.players[winner].score+=g.last.slice.value;g.phase='vote-done';return {winner,amount:g.last.slice.value,give:g.drinking?SIPS.vote:0};}
 // Mystery box: the holder keeps it or hands it to anyone, then it opens.
 function mystery(g,to,rand=Math.random){
  const r=rand(),mult=Math.max(1,g.round),p=g.players[to];
  let out;
  if(r<.4)out={kind:'jackpot',amount:1000*mult};
  else if(r<.65)out={kind:'points',amount:300*mult};
  else out={kind:'whammy',amount:-Math.min(p.score,500*mult)};
  p.score+=out.amount;out.to=to;
  if(out.kind==='whammy'&&g.drinking){out.sips=SIPS.whammy;p.sips+=out.sips;}
  g.phase='mystery-done';return out;
 }
 // After a special slice the turn goes on: bank what you have or spin again.
 const afterSpecial=g=>{g.phase=g.pot>0?'choice':'spin';return g.phase;};
 function endTurn(g){
  g.turnIndex++;
  if(g.turnIndex<g.order.length){startTurn(g);return 'turn';}
  if(isFinal(g)){g.phase='winner';return 'winner';}
  return 'round-over';
 }
 function setAllIn(g,on){g.players[g.cur].allIn=!!on;g.phase='spin';}
 const standings=g=>g.players.map((p,i)=>({...p,i})).sort((a,b)=>b.score-a.score||a.i-b.i);
 const leader=g=>{const s=standings(g);return s[0]&&s[0].score>0&&(!s[1]||s[1].score<s[0].score)?s[0].i:-1;};
 // Wheel landing: pure luck. Spin power only changes how long the wheel runs.
 function pickSlice(g,rand=Math.random){return Math.floor(rand()*wheelFor(g).wheel.length);}
 function spinPlan(power){const p=clamp(power,0,1);return {turns:3+Math.round(p*5),ms:Math.round(3200+p*3800)};}
 // Ball spin read from the gyro: starts above ~60 RPM, power from the peak in the next 0.4 s.
 function createSpinTrigger(){
  let high=0,peak=0,armed=true,fired=null;
  return {push(w,dt){
   if(!finite(w))return null;const om=mag(w);
   if(armed&&om>6.3){high+=dt;peak=Math.max(peak,om);if(high>=.4){armed=false;fired={peak,power:clamp((peak-6.3)/(40-6.3))};high=0;return fired;}}
   else if(armed&&high>0&&om<4){if(high>=.15){armed=false;fired={peak,power:clamp((peak-6.3)/(40-6.3))};high=0;return fired;}high=0;peak=0;}
   return null;
  },reset(){high=0;peak=0;armed=true;fired=null;}};
 }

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
     if(low>=.12){flights++;if(kind==='hang'){value=Math.round(low*800)/800;done=true;}else value=flights;}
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
  MAX_PLAYERS,LETTERS,ROUNDS,FINAL,SIPS,validInitials,turnsPerRound,createShow,wheelFor,startRound,startTurn,isFinal,land,bank,others,
  steal,showdown,swap,vote,mystery,afterSpecial,endTurn,setAllIn,standings,leader,pickSlice,spinPlan,createSpinTrigger,
  createMeasure,clamp,FREE_FALL_G};
});

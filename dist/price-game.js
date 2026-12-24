/* Price This! uses actual dated prices. Independent round generation, freshness
   and scoring logic keep the game fair across a larger catalogue. */
(function(global){
 const I=global.BallZInternet||(typeof require==='function'?require('./internet-engine.js'):null);
 const modes=['quick','standard','long'];
 function roundCount(players,length='quick'){const mode=Math.max(0,modes.indexOf(length));return players===1?[5,10,15][mode]:players===4?[8,12,16][mode]:[6,12,18][mode];}
 function requiredItems(players,length='quick'){return players===1?roundCount(players,length)/5*8:roundCount(players,length)}
 // A seeded mix that avoids adjacent duplicates of the same category when it
 // can, while always prioritizing unseen products over any previously seen.
 function interleave(items,seed){
  const ordered=I.shuffled(items,seed),out=[];let last='';
  while(ordered.length){let ix=ordered.findIndex(p=>p.category!==last);if(ix<0)ix=0;const p=ordered.splice(ix,1)[0];out.push(p);last=p.category;}
  return out;
 }
 function freshOrder(items,seed,seen=[]){
  const ids=new Set(seen),unique=[...new Map(items.map(p=>[p.id,p])).values()];
  let unseen=unique.filter(p=>!ids.has(p.id)),old=unique.filter(p=>ids.has(p.id));
  if(!unseen.length){unseen=unique;old=[];}
  return [...interleave(unseen,seed+':fresh'),...interleave(old,seed+':recycle')];
 }
 function markSeen(items,seen,shown){
  const all=new Set(items.map(p=>p.id));let next=new Set((Array.isArray(seen)?seen:[]).filter(id=>all.has(id)));
  for(const id of shown){if(!all.has(id))continue;if(next.size>=all.size)next.clear();next.add(id);}
  return [...next];
 }
 // All comparisons must have a meaningful dollar gap: $3 at everyday
 // prices, $5 when either product is $50 or more. Never relax this floor.
 const EXPENSIVE_CENTS=5000,MIN_DUEL_GAP=300,MIN_EXPENSIVE_GAP=500;
 function minimumDuelGap(a,b){return Math.max(a,b)>=EXPENSIVE_CENTS?MIN_EXPENSIVE_GAP:MIN_DUEL_GAP;}
 function validDuelPair(a,b){return Number.isFinite(a?.cents)&&Number.isFinite(b?.cents)&&Math.abs(a.cents-b.cents)>=minimumDuelGap(a.cents,b.cents);}
 function rounds(items,seed,{length='quick',seen=[]}={}){
  const pool=freshOrder(items,seed,seen),out=[],count=roundCount(1,length);if(pool.length<requiredItems(1,length))throw Error('Not enough distinct products for that game length; select a shorter game.');
  const types=['dial','duel','dial','duel','basket'];
  for(let i=0;i<count;i++){
   let type=types[i%types.length];
   if(type==='duel'){
    // Among eligible pairs, pick the earliest pair in the freshness order.
    let pair=null;for(let b=1;b<pool.length&&!pair;b++)for(let a=0;a<b;a++)if(validDuelPair(pool[a],pool[b])){pair=[a,b];break;}
    if(pair){const [a,b]=pair,chosen=[pool[a],pool[b]];pool.splice(b,1);pool.splice(a,1);out.push({type,items:chosen});continue;}
    // A pathological/small catalogue can still offer two products without
    // an unfair comparison. Keep the requested length and distinct products.
    type='basket';
   }
   out.push({type,items:pool.splice(0,type==='dial'?1:2)});
  }return out;
 }
 // The price dial walks a ladder of round prices, so every product in the
 // catalogue ($0.99 to a few hundred dollars) is a few clicks from the start.
 const LADDER=[1,1.25,1.5,1.75,2,2.5,3,3.5,4,4.5,5,6,7,8,9,10,12,14,16,18,20,25,30,35,40,45,50,60,70,80,90,100,120,140,160,180,200,225,250,275,300,350,400,450,500].map(d=>Math.round(d*100));
 const LADDER_START=2000,DIAL_STEP_TURNS=1/16,GUESS_MIN=25,GUESS_MAX=100000;
 function ladderIndex(cents){let best=0,gap=Infinity;for(let i=0;i<LADDER.length;i++){const g=Math.abs(Math.log(Math.max(1,cents))-Math.log(LADDER[i]));if(g<gap){gap=g;best=i;}}return best;}
 function ladderStep(cents,steps){
  if(!Number.isFinite(cents))cents=LADDER_START;steps=Math.trunc(steps)||0;if(!steps)return cents;
  // From an off-ladder value the first click lands on the next rung in that direction.
  let i;if(steps>0){i=LADDER.findIndex(v=>v>cents);if(i<0)return LADDER.at(-1);i+=steps-1;}else{i=LADDER.findLastIndex(v=>v<cents);if(i<0)return LADDER[0];i+=steps+1;}
  return LADDER[Math.max(0,Math.min(LADDER.length-1,i))];
 }
 function fineStep(cents,steps){steps=Math.trunc(steps)||0;let v=Number.isFinite(cents)?cents:LADDER_START;for(let k=0;k<Math.abs(steps);k++){const up=steps>0,size=(up?v<500:v<=500)?25:100;v=up?v+size:v-size;}return Math.max(GUESS_MIN,Math.min(GUESS_MAX,v));}
 // Named result tiers by how many times off the guess was (guess/actual or actual/guess).
 const TIERS=[{id:'bullseye',label:'Bullseye!',ratio:1.05,points:1000},{id:'close',label:'So close!',ratio:1.15,points:750},{id:'great',label:'Great guess!',ratio:1.35,points:500},{id:'good',label:'Good guess',ratio:1.75,points:300},{id:'warm',label:'Warm',ratio:2.5,points:150},{id:'try',label:'Nice try',ratio:Infinity,points:50}];
 const PREDICTION_POINTS=300,SCORING_VERSION=2;
 function guessTier(guess,actual){if(!Number.isFinite(guess)||!Number.isFinite(actual)||actual<=0)return TIERS.at(-1);const ratio=guess>0?Math.max(guess/actual,actual/guess):Infinity;return TIERS.find(t=>ratio<=t.ratio+1e-9);}
 function scoreGuess(guess,actual){return guessTier(guess,actual).points;}
 function evaluate(r,answer){
  if(r.type==='duel'){if(answer!==0&&answer!==1)return null;const a=r.items[0].cents,b=r.items[1].cents;return {points:a===b||answer===(a>b?0:1)?1000:0,correct:a===b?'tie':a>b?0:1};}
  const actual=r.items.reduce((sum,p)=>sum+p.cents,0);if(!Number.isFinite(answer)||answer<0||answer>100000)return null;const tier=guessTier(answer,actual);return {points:tier.points,tier:tier.id,actual,difference:answer-actual}
 }
 function partyRounds(items,seed,count,{length='quick',seen=[]}={}){const n=roundCount(count,length),pool=freshOrder(items,seed,seen);if(pool.length<n)throw Error('Not enough distinct products for that game length; select a shorter game.');return pool.slice(0,n).map(item=>({type:'prediction',items:[item]}));}
 // A bonus uses five distinct, near-priced pairs with no revealed prices. First
 // try the unseen part of the actual catalogue, then carefully relax freshness
 // and closeness only if necessary. The dollar floor always applies.
 const BONUS_PAIRS=5,BONUS_MS=15000;
 function bonusRounds(items,seed,excluded=[]){
  const ignored=new Set(Array.from(excluded||[],p=>typeof p==='object'&&p!==null?p.id:p));
  const all=[...new Map((Array.isArray(items)?items:[]).filter(p=>p&&p.speedEligible!==false&&p.id!=null&&Number.isSafeInteger(p.cents)&&p.cents>0).map(p=>[p.id,p])).values()];
  if(all.length<BONUS_PAIRS*2)return [];
  const glanceCatalogue=all.some(p=>p.speedEligible===true);
  const fresh=all.filter(p=>!ignored.has(p.id)),relativeGap=(a,b)=>Math.abs(a.cents-b.cents)/Math.max(a.cents,b.cents);
  function match(pool,maxGap){
   if(pool.length<BONUS_PAIRS*2)return null;
   const sorted=I.shuffled(pool,seed+':bonus-products').sort((a,b)=>a.cents-b.cents),candidates=[];
   for(let a=0;a<sorted.length-1;a++)for(let b=a+1;b<sorted.length;b++){
    const gap=relativeGap(sorted[a],sorted[b]);if(gap>maxGap)break;if(!validDuelPair(sorted[a],sorted[b]))continue;
    // Two visually distinct categories are easier to identify at speed.
    if(sorted[a].speedEligible===true&&sorted[b].speedEligible===true&&sorted[a].category===sorted[b].category)continue;
    candidates.push({a,b,gap,repeats:Number(ignored.has(sorted[a].id))+Number(ignored.has(sorted[b].id))});
   }
   // Seeded variation among similarly close questions. Prefer fresh products;
   // a small shuffle/jitter means the same ultra-close pairs need not always recur.
   const ranked=I.shuffled(candidates,seed+':bonus-pairs').map((p,i)=>({...p,quality:p.repeats+(p.gap*(glanceCatalogue?.25:1)+(i/Math.max(1,candidates.length))*(glanceCatalogue?.20:.045))})).sort((a,b)=>a.quality-b.quality);
   const used=new Set(),greedy=[];
   for(const {a,b} of ranked){if(used.has(a)||used.has(b))continue;used.add(a);used.add(b);greedy.push([a,b]);if(greedy.length===BONUS_PAIRS)return greedy.map(([a,b])=>[sorted[a],sorted[b]]);}
   if(greedy.length*2<BONUS_PAIRS)return null; // maximal matching cannot be more than doubled
   // A minimum absolute gap invalidates the old non-crossing interval
   // shortcut. Find augmenting paths in the actual eligible-pair graph.
   // Only the fewer than five existing matched edges can be traversed, so
   // the exact fallback is bounded even for a large catalogue.
   const adjacency=Array.from({length:sorted.length},()=>[]);
   for(const {a,b} of ranked){adjacency[a].push(b);adjacency[b].push(a);}
   const mate=Array(sorted.length).fill(-1);
   for(const [a,b] of greedy){mate[a]=b;mate[b]=a;}
   function findPath(v,visited){
    for(const w of adjacency[v]){
     if(visited.has(w)||mate[v]===w)continue;
     if(mate[w]===-1)return [v,w];
     const x=mate[w];if(visited.has(x))continue;
     visited.add(w);visited.add(x);const tail=findPath(x,visited);
     if(tail)return [v,w,...tail];visited.delete(w);visited.delete(x);
    }
    return null;
   }
   let size=greedy.length;
   while(size<BONUS_PAIRS){
    let path=null;
    for(let v=0;v<mate.length&&!path;v++)if(mate[v]===-1)path=findPath(v,new Set([v]));
    if(!path)return null;
    for(let k=0;k<path.length;k+=2){const a=path[k],b=path[k+1];mate[a]=b;mate[b]=a;}
    size++;
   }
   return mate.flatMap((b,a)=>b>a?[[sorted[Math.min(a,b)],sorted[Math.max(a,b)]]]:[]);
  }
  let pairs=null;
  for(const maxGap of glanceCatalogue?[.20]:[.10,.15,.20]){pairs=match(fresh,maxGap)||(fresh.length===all.length?null:match(all,maxGap));if(pairs)break;}
  if(!pairs)return [];
  // Two or three correct reds, and two or three correct blues, in seeded order.
  const extras=I.shuffled([0,1],seed+':bonus-side-count')[0];
  const sides=I.shuffled([0,0,1,1,extras],seed+':bonus-sides');
  return I.shuffled(pairs,seed+':bonus-order').map((pair,i)=>({type:'duel',items:sides[i]===0?[pair[1],pair[0]]:pair.slice()}));
 }
 // Bonus scores are deliberately independent of the normal game's standings.
 class BonusSession{
  constructor(rounds){
   if(!Array.isArray(rounds)||rounds.length!==BONUS_PAIRS||rounds.some(r=>r?.type!=='duel'||r.items?.length!==2||r.items.some(p=>p?.id==null||!Number.isSafeInteger(p.cents)||p.cents<=0)||!validDuelPair(r.items[0],r.items[1]))||new Set(rounds.flatMap(r=>r.items.map(p=>p.id))).size!==BONUS_PAIRS*2)throw Error('Invalid bonus round');
   this.rounds=rounds.slice();this.index=0;this.answers=[];this.correct=0;this.state='ready';
  }
  get current(){return this.rounds[this.index]}
  start(){if(this.state!=='ready')return false;this.state='playing';return true;}
  record(choice){if(this.state!=='playing'||choice!==null&&choice!==0&&choice!==1)return null;const round=this.current,correctIndex=round.items[0].cents>round.items[1].cents?0:1,correct=choice===correctIndex;
   const entry={round,choice,correctIndex,correct,timeout:choice===null};this.answers.push(entry);if(correct)this.correct++;this.index++;if(this.index===this.rounds.length)this.state='finished';return entry;}
  choose(i){if(this.state!=='playing'||i!==0&&i!==1)return null;return this.record(i);}
  expire(){if(this.state!=='playing')return false;while(this.state==='playing')this.record(null);return true;}
 }
 // A per-turn, monotonic clock. Paused/waiting time never consumes the budget.
 const DIAL_MS=10000,PREDICT_MS=6000,DUEL_MS=3000;
 function turnDuration(state,type,pace='standard'){const family=pace==='family';return state==='predict'?(family?8000:PREDICT_MS):state==='answer'&&type==='duel'?(family?6000:DUEL_MS):state==='estimate'||state==='answer'?(family?15000:DIAL_MS):0;}
 // The same dollar-floor and visual eligibility rules apply to emergency replacements.
 function replacementRound(type,pool,bonus=false){
  if(type==='dial'||type==='prediction')return pool.length?{type,items:[pool[0]]}:null;
  if(type==='basket')return pool.length>=2?{type,items:pool.slice(0,2)}:null;
  for(let i=0;i<pool.length;i++)for(let j=i+1;j<pool.length;j++){const a=pool[i],b=pool[j];if(!validDuelPair(a,b))continue;if(bonus&&(a.speedEligible===false||b.speedEligible===false||a.category===b.category||Math.abs(a.cents-b.cents)/Math.max(a.cents,b.cents)>.20))continue;return {type:'duel',items:[a,b]};}return null;
 }
 class TurnClock{
  constructor(){this.reset()}
  reset(key='',duration=0){this.key=key;this.duration=duration;this.remaining=duration;this.last=null;this.fired=false;}
  configure(key,duration){if(this.key!==key||this.duration!==duration)this.reset(key,duration);}
  pause(now){if(this.last!==null){this.remaining=Math.max(0,this.remaining-Math.max(0,now-this.last));this.last=null;}return this.remaining;}
  step(now){if(this.fired||!this.duration)return false;if(this.last!==null){now=Math.max(this.last,now);this.remaining=Math.max(0,this.remaining-(now-this.last));}this.last=now;if(this.remaining>0)return false;this.fired=true;this.last=null;return true;}
 }
 function missedDuel(r){if(r.type!=='duel')return null;const a=r.items[0].cents,b=r.items[1].cents;return {points:0,correct:a===b?'tie':a>b?0:1,timeout:true};}
 const dollars=v=>new Intl.NumberFormat('en-US',{style:'currency',currency:'USD'}).format(v/100);
 global.PriceGame={LADDER,LADDER_START,DIAL_STEP_TURNS,ladderIndex,ladderStep,fineStep,TIERS,guessTier,scoreGuess,PREDICTION_POINTS,SCORING_VERSION,rounds,partyRounds,evaluate,dollars,freshOrder,markSeen,roundCount,requiredItems,TurnClock,turnDuration,missedDuel,bonusRounds,BonusSession,BONUS_MS,minimumDuelGap,validDuelPair,replacementRound};if(typeof module!=='undefined')module.exports=global.PriceGame;
})(typeof globalThis!=='undefined'?globalThis:this);

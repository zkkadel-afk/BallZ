// Offline, deterministic timer regression: real pricing/scoring + production UI in a minimal DOM.
// Synthetic fixtures/taps isolate timing without requiring the physical controller or network.
const assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs');
const I=require('../dist/internet-engine.js'),P=require('../dist/price-game.js');
const {ImpactDetector,ShakeDetector}=require('../dist/motion-events.js');
global.BallZMenuMotion=require('../dist/console-controls/motion-menu-core.js');
const source=fs.readFileSync('dist/price-ui.js','utf8');
assert.equal(source,fs.readFileSync('dist/release/worldtour-1/price-ui.js','utf8'),'active release UI mirror');
assert.equal(fs.readFileSync('dist/price-game.js','utf8'),fs.readFileSync('dist/release/worldtour-1/price-game.js','utf8'),'active release game mirror');
assert.equal(fs.readFileSync('dist/internet-engine.js','utf8'),fs.readFileSync('dist/release/worldtour-1/internet-engine.js','utf8'),'active release engine mirror');

// State-specific durations, exact deadline, pause/resume, and idempotent expiry.
for(const type of ['dial','basket','prediction'])assert.equal(P.turnDuration('answer',type),10000);
assert.equal(P.turnDuration('estimate','prediction'),10000);
assert.equal(P.turnDuration('predict','prediction'),6000);
assert.equal(P.turnDuration('answer','duel'),3000);
assert.equal(P.turnDuration('answer','dial','family'),15000);assert.equal(P.turnDuration('answer','basket','family'),15000);assert.equal(P.turnDuration('predict','prediction','family'),8000);assert.equal(P.turnDuration('answer','duel','family'),6000);assert.equal(P.turnDuration('answer','duel','daily'),3000);
for(const state of ['pass','reveal','finished'])assert.equal(P.turnDuration(state,'duel'),0);
const c=new P.TurnClock();c.configure('dial-1',10000);
assert.equal(c.step(100),false);assert.equal(c.remaining,10000);
assert.equal(c.step(2100),false);assert.equal(c.pause(2600),7500);
assert.equal(c.step(100000),false,'paused time is not charged');assert.equal(c.remaining,7500);
c.configure('dial-1',10000);assert.equal(c.remaining,7500,'rerender must never replenish current turn');
assert.equal(c.step(107499),false);assert.equal(c.remaining,1);
assert.equal(c.step(107500),true);assert.equal(c.remaining,0);
assert.equal(c.step(107501),false,'one expiry per turn');
c.configure('predict-1',6000);assert.equal(c.remaining,6000);assert.equal(c.last,null);assert.equal(c.fired,false);
assert.equal(c.step(120000),false);assert.equal(c.step(125999),false);assert.equal(c.step(126000),true);

// Timeouts score zero, even on ties/exact guesses; ordinary ties unchanged.
const duel={type:'duel',items:[{cents:500},{cents:500}]};
assert.equal(P.evaluate(duel,0).points,1000);assert.equal(P.evaluate(duel,1).points,1000);
assert.deepEqual(P.missedDuel(duel),{points:0,correct:'tie',timeout:true});
const exact=new I.PredictionSession([{type:'prediction',items:[{cents:500}]}],['A','B','C'],{answerValue:r=>r.items[0].cents,scorePrediction:600});
assert(exact.submitEstimate(500));assert(exact.skipPrediction());assert(exact.predict('higher'));assert.equal(exact.state,'reveal');
assert.deepEqual(exact.players.map(p=>p.score),[1000,0,300]);assert.equal(exact.history[0].answers[1].direction,'timeout');assert(!exact.skipPrediction());

// Small DOM fixture, no images or remote products. Clock/frame time is entirely deterministic.
function harness(withImages=false,realMotion=false,visualGate=false,checkpoint=null){
 let now=10_000,layoutVisible=true,rafQueue=[],decodes=0;
 const dom={},documentEvents={},windowEvents={};
 function node(tag='div'){
  const el={tagName:tag.toUpperCase(),hidden:false,disabled:false,checked:false,value:'',textContent:'',className:'',children:[],dataset:{},style:{setProperty(k,v){this[k]=v;},removeProperty(k){delete this[k];}},
   append(...items){this.children.push(...items)},appendChild(item){this.append(item);return item},replaceChildren(...items){this.children=[...items]},
   setAttribute(k,v){this[k]=String(v)},getAttribute(k){return this[k]??null},removeAttribute(k){delete this[k]},
   click(){if(!this.disabled)this.onclick?.()},focus(){},addEventListener(){},removeEventListener(){},remove(){},
   querySelectorAll(selector){const found=[];const walk=n=>{for(const child of n.children){if(typeof child!=='object'||!child)continue;if(selector.startsWith('.')?child.classList?.contains(selector.slice(1)):child.tagName===selector.toUpperCase())found.push(child);if(child.children)walk(child)}};walk(this);return found},
   querySelector(selector){return this.querySelectorAll(selector)[0]||null},
  };
  const classes=()=>new Set(el.className.split(/\s+/).filter(Boolean));const assign=s=>{el.className=[...s].join(' ')};
  el.classList={contains:k=>classes().has(k),add(...names){const s=classes();names.forEach(k=>s.add(k));assign(s)},remove(...names){const s=classes();names.forEach(k=>s.delete(k));assign(s)},toggle(k,on){const s=classes();if(on??!s.has(k))s.add(k);else s.delete(k);assign(s);return s.has(k)}};
  return el;
 }
 const $=id=>dom[id]??=node();
 $('pricePeople').value='1';$('priceEdition').value='daily';$('priceLength').value='quick';$('priceLength').options=['quick','standard','long'].map(value=>({value}));
 const items=Array.from({length:30},(_,i)=>({id:'test-'+i,cents:2000+i*75,name:'Fixture '+i,detail:'Synthetic timing fixture',category:i%2?'A':'B',source:'fixture',kind:'fixture',sourceUrl:'#',observed:'test',imageUrl:'https://fixture.invalid/'+i+'.png',imageCredit:'Fixture',imageSourceUrl:'https://fixture.invalid/'}));
 const document={createElement:node,createTextNode:t=>t,hidden:false,body:node(),addEventListener:(k,v)=>documentEvents[k]=v};
 class Audio{constructor({volume,muted,music}){Object.assign(this,{volume,muted,musicEnabled:music});this.tones=[]}unlock(){}cue(){}setScene(s){this.scene=s}tone(t){this.tones.push(t)}tick(){}configure(){} }
 const ctx=vm.createContext({console,$,page:'price',performance:{now:()=>now},window:{addEventListener:(k,v)=>windowEvents[k]=v,scrollTo(){}},document,
   BallZPlatform:checkpoint?{createStore:(_id,{validate})=>({read:()=>checkpoint.value&&validate(checkpoint.value)?structuredClone(checkpoint.value):null,has:()=>!!checkpoint.value&&validate(checkpoint.value),write:v=>{if(validate(v)){checkpoint.value=structuredClone(v);return true}return false},clear:()=>delete checkpoint.value}),register(){},connect(){} }:undefined, BallZInternet:I,BallZMenuMotion:realMotion?global.BallZMenuMotion:undefined,PriceGame:P,PriceData:{seed:items,registry:{snapshot:()=>({provider:'retail',kind:'snapshot',items})}},BallZAudio:{ShowAudio:Audio},ImpactDetector:realMotion?ImpactDetector:null,ShakeDetector:realMotion?ShakeDetector:null});
 if(withImages){
  ctx.Image=class{constructor(){const img=node('img');img.naturalWidth=0;img.complete=false;img.decode=async()=>{decodes++};img.getBoundingClientRect=()=>({width:layoutVisible&&!img.blocked?400:0,height:layoutVisible&&!img.blocked?300:0,right:400,bottom:300,left:0,top:0});Object.defineProperty(img,'src',{set(v){this._src=v;queueMicrotask(()=>{this.complete=true;if(v.includes('/fail'))this.onerror?.();else{this.naturalWidth=640;this.onload?.();}})},get(){return this._src}});return img}};
  ctx.setTimeout=setTimeout;ctx.clearTimeout=clearTimeout;
 }
 if(visualGate)Object.assign(ctx.window,{innerWidth:1363,innerHeight:936,requestAnimationFrame:fn=>rafQueue.push(fn),getComputedStyle:()=>({visibility:'visible',display:'block',opacity:'1'})});
 const run=s=>vm.runInContext(s,ctx);run(source);
 function frame(dt=0,{fresh=true,tap}={}){now+=dt;const queued=rafQueue;rafQueue=[];for(const fn of queued)fn();if(fresh&&run('pricePhysical'))run('priceSample([0,9.81,0],[0,0,0],1/800)');if(tap)run('priceInput.events.push({type:"tap",color:'+JSON.stringify(tap)+'})');run('priceFrame(performance.now())');}
 const visibility=hidden=>{document.hidden=hidden;documentEvents.visibilitychange()};
 const key=key=>windowEvents.keydown({key,preventDefault(){}});
 const clock=()=>run('({remaining:priceClock.remaining,last:priceClock.last,fired:priceClock.fired,duration:priceClock.duration})');
 return {dom,$,run,frame,visibility,key,clock,setLayout:v=>layoutVisible=v,decodes:()=>decodes};
}
(async()=>{
 const quick=harness();quick.$('pricePeople').value='4';quick.$('priceEdition').value='daily';quick.$('priceLength').value='long';
 assert(quick.run('BallZQuickPriceDemo.available()'));assert(quick.run('BallZQuickPriceDemo.start()'));assert(quick.run('BallZQuickPriceDemo.pending'));assert(!quick.run('BallZQuickPriceDemo.start()'));
 await new Promise(setImmediate);
 assert.equal(quick.run('priceSession.players.length'),1);assert.equal(quick.run('priceSession.rounds.length'),5);
 assert.equal(quick.run('priceMode'),'party');assert.equal(quick.run('priceLength'),'quick');assert.equal(quick.$('priceLockLabel').textContent,'Lock guess · Enter');assert.equal(quick.$('pricePassGo').textContent,'Ready');assert.equal(quick.$('priceBonusStart').textContent,'Start');assert.match(quick.$('priceGrip').textContent,/arrow keys/);
 assert.deepEqual([quick.$('pricePeople').value,quick.$('priceEdition').value,quick.$('priceLength').value],['4','daily','long']);
 assert.equal(quick.run('BallZQuickPriceDemo.resumeLabel()'),'Continue game');assert(!quick.run('BallZQuickPriceDemo.available()'));
 await quick.run('priceReplayNew()');assert.equal(quick.run('priceSession.players.length'),1);assert.equal(quick.run('priceSession.rounds.length'),5);
 quick.run('priceReset()');assert.deepEqual([quick.$('pricePeople').value,quick.$('priceEdition').value,quick.$('priceLength').value],['4','daily','long']);
 await quick.run('priceStart(false)');assert.equal(quick.run('priceSession.players.length'),4);assert.equal(quick.run('priceLength'),'long');
 const blocked=harness();blocked.run('pricePhase("ready")');assert(!blocked.run('BallZQuickPriceDemo.start()'));
 const cancelled=harness();assert(cancelled.run('BallZQuickPriceDemo.start()'));cancelled.run('page="home";pricePage("price","home")');await new Promise(setImmediate);assert(!cancelled.run('priceSession'));assert(!cancelled.run('BallZQuickPriceDemo.pending'));
 console.log('Instant Price demo: five solo rounds, replay, normal setup preserved, ready-ball guard, cancellation.');
 const checkpoint={};const original=harness(false,false,false,checkpoint);
 await original.run('priceStart(false)');original.frame(100);original.run('priceSetGuess(9123)');original.frame(2500);original.run('priceCheckpoint()');
 assert(checkpoint.value,'a live round is checkpointed');
 const restored=harness(false,false,false,checkpoint);assert.equal(restored.run('priceResumeLabel()'),'Continue game');
 restored.run('pricePage("home","price")');assert(restored.run('pricePaused'));assert.equal(restored.run('priceGuess'),9123);
 assert.equal(restored.clock().remaining,7500);restored.frame(20000);assert.equal(restored.clock().remaining,7500);
 restored.$('priceResume').click();restored.frame(100);restored.$('priceLock').click();assert.equal(restored.run('priceSession.state'),'reveal');
 assert.equal(restored.run('priceSession.history[0].answers[0].answer'),9123);
 restored.run('priceReset()');assert(!checkpoint.value,'explicit new game clears checkpoint');
 console.log('Price durable checkpoint: exact guess and remaining time restore paused after refresh; no duplicate score.');
 const h=harness(),{$,run,frame,clock,key,visibility}=h;
 await run('priceStart(false)');assert.equal(run('priceSession.state'),'answer');
 assert.equal(clock().duration,10000);assert.equal(clock().last,null);assert($('priceLock').disabled);
 frame(99);assert.equal(clock().last,null);frame(1);assert.notEqual(clock().last,null);assert.equal(clock().remaining,10000);
 assert(!$('priceLock').disabled);assert.equal($('priceTimerSeconds').textContent,'10');
 const firstObject=$('priceProducts').querySelector('.price-object');
 frame(1000);run('priceSetGuess(777)');assert.equal($('priceGuess').textContent,'$7.77');key('Enter');
 assert.equal(run('priceSession.state'),'reveal');assert.equal(run('priceSession.history[0].answers[0].answer'),777);assert.equal($('priceProducts').querySelector('.price-object'),firstObject,'same media node on reveal');assert($('priceTimer').hidden);
 frame(10000);assert.equal(run('priceSession.history.length'),1,'early lock never produces a duplicate expiry');
 assert.equal(run('priceEvents.filter(e=>e.action==="time-expired").length'),0);
 key('Enter');assert.equal(run('priceSession.current.type'),'duel');assert.equal(clock().duration,3000);assert.equal(clock().remaining,3000);
 frame(100);frame(2999);assert.equal(run('priceSession.state'),'answer');assert.equal(clock().remaining,1);assert.equal($('priceTimer').dataset.tone,'red');
 frame(1);assert.equal(run('priceSession.state'),'reveal');assert.equal(run('priceSession.history[1].answers[0].points'),0);assert(run('priceSession.history[1].answers[0].timeout'));
 frame(10000);assert.equal(run('priceEvents.filter(e=>e.action==="time-expired").length'),1);
 key('Enter');assert.equal(run('priceSession.current.type'),'dial');frame(100);assert.equal(clock().remaining,10000);
 // Both pause paths preserve the actual remaining budget, including time between frames.
 frame(2000);run('priceOpenMenu()');assert.equal(clock().last,null);assert.equal(clock().remaining,8000);assert.equal($('priceTimerLabel').textContent,'Paused');
 frame(20000);assert.equal(clock().remaining,8000);run('priceCloseMenu()');frame(1);assert.equal(clock().remaining,8000);
 frame(500);visibility(true);assert.equal(clock().remaining,7500);assert.equal($('priceTimerLabel').textContent,'Paused');
 frame(30000);assert.equal(clock().remaining,7500);visibility(false);frame(1);assert.equal(clock().remaining,7500);assert(run('pricePaused'));$('priceResume').click();frame(1);
 run('priceSetGuess(923)');assert.equal($('priceGuess').textContent,'$9.23');frame(7499);assert.equal(run('priceSession.state'),'answer');frame(1);
 assert.equal(run('priceSession.state'),'reveal');assert.equal(run('priceSession.history[2].answers[0].answer'),923);assert.match($('priceTurnNotice').textContent,/auto.locked/i);
 frame(10000);assert.equal(run('priceEvents.filter(e=>e.action==="time-expired").length'),2);assert.equal(run('priceSession.history.length'),3);
 console.log('Normal solo UI: start guard, 10s early lock, 3s missed duel, clean turn reset, menu+visibility pause, exact displayed guess auto-lock, no duplicate expiry.');

 // A failed photo is excluded during planning, not shown as an emoji.
 const media=harness(true);media.run('for(const item of PriceData.seed.slice(0,5))item.imageUrl="https://fixture.invalid/fail.png"');await media.run('priceStart(false)');
 assert(media.run('priceSession.rounds.concat(priceBonusRounds).flatMap(r=>r.items).every(p=>!p.imageUrl.includes("/fail"))'));
 assert(media.$('priceProducts').querySelector('img').naturalWidth>0);media.frame(100);assert.equal(media.clock().remaining,10000);assert(!media.$('priceLock').disabled);
 media.frame(1000);media.run('page="home";pricePage("price","home")');assert.equal(media.clock().remaining,9000);assert.equal(media.clock().last,null);
 media.frame(50000);assert.equal(media.clock().remaining,9000);media.run('page="price";pricePage("home","price")');media.frame(1);assert.equal(media.clock().remaining,9000);assert(media.run('pricePaused'));media.$('priceResume').click();
 console.log('Photo readiness: failed photo skipped, loaded photo required, route navigation freezes countdown.');
 // Browser-style readiness: both decoded images must be on-screen, then
 // survive two animation frames. Runtime failures replace the round.
 const painted=harness(true,false,true);painted.$('priceEdition').value='family';await painted.run('priceStart(false)');
 assert(painted.decodes()>0,'preloads await decode');painted.setLayout(false);painted.frame(4000);assert.equal(painted.clock().remaining,15000);assert.equal(painted.clock().last,null);
 painted.setLayout(true);painted.frame(100);painted.frame(16);assert.equal(painted.clock().last,null);painted.frame(16);assert.equal(painted.clock().remaining,15000);assert.notEqual(painted.clock().last,null);
 assert.equal(painted.run('priceGuess'),2000,'the dial starts at $20');painted.$('pricePlus').onclick({shiftKey:true});assert.equal(painted.run('priceGuess'),2400,'shift jumps 20%');
 painted.$('priceFine').click();assert(!painted.run('priceFine'),'fine mode is retired');painted.$('pricePlus').click();assert.equal(painted.run('priceGuess'),2496,'a press moves 4%');
 const oldItem=painted.run('priceSession.current.items[0].id');painted.frame(1200);painted.run('priceMediaGate.images[0].naturalWidth=0');painted.frame(300);
 await new Promise(setImmediate);assert.notEqual(painted.run('priceSession.current.items[0].id'),oldItem);assert.equal(painted.run('priceSession.history.length'),0);assert.equal(painted.clock().remaining,15000);
 painted.frame(100);painted.frame(16);painted.frame(16);painted.$('priceFine').click();painted.$('priceLock').click();assert.equal(painted.run('priceSession.state'),'reveal');assert(!painted.$('priceMotionState').textContent.includes('Fine dial'));
 painted.run('priceNextRound()');assert.equal(painted.clock().duration,6000);painted.run('priceMediaGate.images[1].blocked=true');painted.frame(1000);painted.frame(1000);assert.equal(painted.clock().last,null);assert.equal(painted.clock().remaining,6000);
 painted.run('priceMediaGate.images[1].blocked=false');painted.frame(100);painted.frame(16);painted.frame(16);assert.equal(painted.clock().remaining,6000);assert.notEqual(painted.clock().last,null);
 console.log('Visible image gate: decoded media, paint barrier, runtime replacement, full Family timings, fine hint reset, and both duel images required.');
 // A request that never completes must also be replaced, rather than trap
 // a physical player on "Loading photos…" indefinitely.
 const stalled=harness(true,false,true);stalled.run('pricePhase("ready")');await stalled.run('priceStart(true)');
 stalled.frame(650);stalled.frame(16);stalled.frame(16);
 const stalledId=stalled.run('priceSession.current.items[0].id');
 stalled.frame(500);assert.equal(stalled.clock().remaining,9500);
 stalled.run('priceMediaGate.images[0].complete=false;priceMediaGate.images[0].naturalWidth=0');
 stalled.frame(16);assert.equal(stalled.clock().remaining,9500);assert.equal(stalled.clock().last,null);
 stalled.frame(3499);assert.equal(stalled.run('priceSession.current.items[0].id'),stalledId);
 stalled.frame(1);await new Promise(setImmediate);
 assert.notEqual(stalled.run('priceSession.current.items[0].id'),stalledId);
 assert.equal(stalled.clock().remaining,10000);assert.equal(stalled.run('priceSession.history.length'),0);
 console.log('Stalled photo: bounded recovery with fresh turn and no lost points.');



 const party=harness();party.$('pricePeople').value='3';party.run('pricePhase("ready")');await party.run('priceStart(true)');
 assert.equal(party.$('priceLockLabel').textContent,'Tap green to lock');assert.equal(party.$('pricePassGo').textContent,'Tap green when ready');assert.equal(party.$('pricePredictRedHint').textContent,'Tap red');assert.equal(party.$('pricePredictBlueHint').textContent,'Tap blue');assert.equal(party.$('priceBonusStart').textContent,'Tap green to start');assert.equal(party.$('priceBonusBack').textContent,'Tap red to go back');assert.equal(party.clock().duration,10000);party.frame(649);assert.equal(party.clock().last,null);party.frame(1);assert.equal(party.clock().remaining,10000);
 party.run('priceSetGuess(priceSession.current.items[0].cents)');party.frame(100,{tap:'blue'});assert.equal(party.run('priceSession.state'),'predict');assert(party.run('priceAwaitingPass'));
 assert(!party.$('pricePass').hidden);assert(party.$('priceTimer').hidden);assert.equal(party.clock().remaining,6000);assert.match(party.$('pricePassHint').textContent,/6-second timer/);
 // Pass time and accidental inputs must never start/consume/submit the next player's turn.
 party.frame(5000,{tap:'blue'});assert(party.run('priceAwaitingPass'));assert.equal(party.clock().remaining,6000);assert.equal(party.clock().last,null);
 party.$('pricePredictHigher').click();assert.equal(party.run('priceSession.answers.length'),0);
 party.frame(1,{tap:'blue'});assert(party.run('priceAwaitingPass'),'blue tap cannot accidentally confirm a pass');party.frame(1,{tap:'groove'});assert(!party.run('priceAwaitingPass'));assert(party.$('pricePass').hidden);assert.equal(party.clock().remaining,6000);
 party.frame(649);assert.equal(party.clock().last,null);party.frame(1);assert.equal(party.clock().remaining,6000);
 party.frame(5999);assert.equal(party.run('priceSession.answers.length'),0);party.frame(1);
 assert.equal(party.run('priceSession.answers[0].direction'),'timeout');assert.equal(party.run('priceSession.turn'),2);assert(party.run('priceAwaitingPass'));assert.equal(party.clock().remaining,6000);
 party.frame(5000);assert.equal(party.clock().remaining,6000);party.frame(1,{tap:'groove'});party.frame(650);party.frame(1,{tap:'blue'});
 assert.equal(party.run('priceSession.state'),'reveal');assert.equal(party.run('priceSession.players[0].score'),1000);assert.equal(party.run('priceSession.players[1].score'),0,'timeout does not earn exact-guess half credit');assert.equal(party.run('priceSession.players[2].score'),P.PREDICTION_POINTS/2);
 party.frame(10000);assert.equal(party.run('priceEvents.filter(e=>e.action==="time-expired").length'),1);assert.equal(party.run('priceSession.history.length'),1);
 // Loss of fresh sensor samples freezes a new turn until the explicit resume path.
 party.frame(1000,{tap:'blue'});assert(party.run('priceAwaitingPass'));party.frame(900,{tap:'groove'});party.frame(650);
 assert.equal(party.clock().remaining,10000);party.frame(500);party.frame(1300,{fresh:false});assert(party.run('pricePaused'));assert.equal(party.clock().last,null);
 const remaining=party.clock().remaining;party.frame(20000,{fresh:false});assert.equal(party.clock().remaining,remaining);party.$('priceResume').click();party.frame(650);assert.equal(party.clock().remaining,remaining);
 console.log('Physical party UI: action-only countdowns, handoff green gate, independent fresh budgets, exact-estimate timeout scoring, stale signal pause/resume.');

 // Sustained rapid axial turns can produce rotating lateral acceleration
 // without being a tap or a shake. Test the actual Price dial path.
 const spin=harness(false,true);spin.run('pricePhase("ready")');await spin.run('priceStart(true)');
 spin.frame(650);spin.run('for(let i=0;i<400;i++)priceSample([0,9.81,0],[0,0,0],1/800)');
 let prior=spin.run('priceGuess');
 for(let block=0;block<10;block++){
  const amplitude=block<5?7:12;
  spin.run('for(let i=0;i<400;i++){const t=('+block+'*400+i)/800;const r='+amplitude+';priceSample([r*Math.sin(t*16),9.81,r*Math.cos(t*16)],[0,-16,0],1/800)}');
  spin.frame(500,{fresh:false});
  assert.equal(spin.run('priceSession.state'),'answer','fast rotary motion must not lock the guess');
  assert(!spin.run('pricePaused||priceMenuMode'),'fast rotary motion is not a menu gesture');
  const guess=spin.run('priceGuess');assert(guess>prior||guess===P.GUESS_MAX,'dial must keep climbing until its top, block '+block+' '+guess+' vs '+prior);prior=guess;
 }
 // Reverse immediately, without requiring a stationary wait to clear a
 // candidate. The regular dial scale is unchanged.
 spin.run('for(let i=0;i<400;i++)priceSample([0,9.81,0],[0,4,0],1/800)');spin.frame(500,{fresh:false});
 assert(spin.run('priceGuess')<prior-300,'reverse twist must respond immediately');
 console.log('Actual Price dial: sustained fast turns, elevated acceleration, immediate reversal; no false selection or pause.');
 // Clicks follow real rotation; the step grows with twist speed (1% slow, 12% fast).
 assert.equal(P.dialPercent(0),P.STEP_SLOW);assert.equal(P.dialPercent(5),P.STEP_FAST);assert(P.dialPercent(1)>P.dialPercent(.5));
 assert.equal(spin.run('priceDialTurns({rawTwist:.25,twist:4.5})'),.25);
 assert.equal(spin.run('priceDialTurns({rawTwist:-.0625,twist:.04})'),-.0625);
 assert.equal(spin.run('priceDialTurns({})'),0);
 const expensive=harness(false,true);expensive.run('pricePhase("ready")');await expensive.run('priceStart(true)');expensive.frame(650);
 for(let i=0;i<14;i++){
  expensive.run('for(let j=0;j<400;j++)priceSample([0,9.81,0],[0,-6,0],1/800)');
  expensive.frame(500,{fresh:false});
 }
 assert(expensive.run('priceGuess')>=32900,'even the catalogue’s most expensive single item is reachable within seven simulated seconds');
 assert.equal(expensive.run('priceSession.state'),'answer');assert(!expensive.run('pricePaused||priceMenuMode'));
 const beforeRed=expensive.run('priceGuess');expensive.frame(1,{tap:'red'});assert(!expensive.run('priceFine'),'red no longer toggles a fine mode');assert.equal(expensive.run('priceGuess'),beforeRed);assert.equal(expensive.run('priceSession.state'),'answer');
 assert.match(expensive.$('priceGrip').textContent,/slowly for cents/);
 console.log('Price dial: speed-scaled percentage clicks, the catalogue top reachable in simulated motion, red does nothing mid-guess.');


 // Exercise the actual MotionInput flight shutdown, not a fabricated
 // event. Price must retain its guess and timer and rearm after resume.
 const flight=harness();flight.run('pricePhase("ready")');await flight.run('priceStart(true)');
 flight.frame(650);flight.run('priceSetGuess(832)');flight.frame(300);
 flight.run('for(let i=0;i<128;i++)priceSample([0,0,0],[0,0,0],1/800)');
 flight.frame(160,{fresh:false});
 assert(flight.run('pricePaused'));assert(!flight.run('priceInput.enabled'));assert.equal(flight.run('priceGuess'),832);
 assert.equal(flight.run('priceSession.state'),'answer');assert.equal(flight.run('priceSession.history.length'),0);
 const flightRemaining=flight.clock().remaining;flight.frame(8000,{fresh:false});assert.equal(flight.clock().remaining,flightRemaining);
 flight.$('priceResume').click();flight.frame(650);assert(flight.run('priceInput.enabled'));assert.equal(flight.clock().remaining,flightRemaining);
 flight.frame(10,{tap:'groove'});assert.equal(flight.run('priceSession.history[0].answers[0].answer'),832);
 console.log('Actual Price motion interruption re-arms without losing the guess, timer or round.');


 // Undo both a timeout-locked estimate and an accidental prediction before reveal.
 const retry=harness();retry.$('pricePeople').value='3';retry.run('pricePhase("ready")');await retry.run('priceStart(true)');
 const retryRound=retry.run('priceSession.current.items[0].id');
 retry.frame(650);retry.run('priceSetGuess(925)');retry.frame(10000);
 assert.equal(retry.run('priceSession.state'),'predict');assert.equal(retry.run('priceSession.estimate'),925);assert(!retry.$('priceRetryPass').hidden);
 assert.match(retry.$('pricePassNotice').textContent,/auto.locked/i);
 retry.$('priceRetryPass').click();assert.equal(retry.run('priceSession.state'),'estimate');assert.equal(retry.run('priceSession.turn'),0);assert.equal(retry.run('priceSession.current.items[0].id'),retryRound);
 assert(retry.run('priceAwaitingPass'));assert.equal(retry.clock().remaining,10000);assert(retry.$('priceRetryPass').hidden);assert.equal(retry.$('pricePassTitle').textContent,'Pass to Player 1');assert(retry.$('pricePassNotice').hidden);
 retry.frame(2000);assert.equal(retry.clock().last,null);retry.frame(1,{tap:'groove'});retry.frame(650);retry.run('priceSetGuess(priceSession.current.items[0].cents)');retry.frame(1,{tap:'blue'});
 retry.frame(1000,{tap:'groove'});retry.frame(650);retry.frame(1,{tap:'red'});assert.equal(retry.run('priceSession.turn'),2);
 assert.equal(retry.$('priceRetryPass').textContent,'Tap red · Retry previous prediction');retry.$('priceRetryPass').click();
 assert.equal(retry.run('priceSession.turn'),1);assert.equal(retry.run('priceSession.answers.length'),0);assert.equal(retry.clock().remaining,6000);
 retry.frame(1000,{tap:'groove'});retry.frame(650);retry.frame(1,{tap:'blue'});retry.frame(1000,{tap:'groove'});retry.frame(650);retry.frame(1,{tap:'blue'});
 assert.equal(retry.run('priceSession.state'),'reveal');assert.equal(retry.run('priceSession.history.length'),1);assert.equal(retry.run('priceSession.players[0].score'),1000);assert(retry.$('priceRetryPass').hidden);assert(retry.$('priceRetryPrediction').hidden);
 assert(!retry.$('priceResultScores').children[0].children[0].textContent.includes('Auto-locked'));
 retry.run('priceRetryPrevious()');assert.equal(retry.run('priceSession.state'),'reveal','revealed price cannot be retried');
 const demoRetry=harness();demoRetry.$('pricePeople').value='2';await demoRetry.run('priceStart(false)');demoRetry.frame(100);demoRetry.key('Enter');assert(!demoRetry.$('priceRetryPrediction').hidden);demoRetry.$('priceRetryPrediction').click();assert.equal(demoRetry.run('priceSession.state'),'estimate');assert.equal(demoRetry.clock().remaining,10000);assert(demoRetry.run('priceAwaitingPass'),'demo party play shows the pass curtain too');demoRetry.key('Enter');assert(!demoRetry.run('priceAwaitingPass'),'Enter on the curtain starts the turn');
 console.log('Retry: timeouts and accidental submissions can be undone before reveal; same product, original player, fresh gated timer, unchanged scores, demo parity.');

 // Complete actual normal sessions to unlock the bonus; stand-alone clock stays
 // continuous across five comparisons and never changes the regular score.
 async function finishNormal(physical,visual=false){
  const h=harness(visual,false,visual);if(physical)h.run('pricePhase("ready")');await h.run('priceStart('+physical+')');
  for(let i=0;i<5;i++){h.frame(900);if(visual){h.frame(16);h.frame(16);}h.run('if(priceSession.current.type==="duel"){priceChoose(priceSession.current.items[0].cents>=priceSession.current.items[1].cents?0:1,"test")}else{priceSetGuess(priceSession.current.items.reduce((s,p)=>s+p.cents,0));priceGuessAction("test")}');assert.equal(h.run('priceSession.state'),'reveal');h.run('priceNextRound()');}
  assert.equal(h.run('priceSession.state'),'finished');assert.equal(h.run('priceSession.players[0].score'),5000);assert(h.run('priceCanBonus()'));assert(!h.$('priceBonusOffer').hidden);return h;
 }
 const bonus=await finishNormal(false);bonus.$('priceBonusEnter').click();assert.equal(bonus.run('priceBonusScreen'),'ready');assert.equal(bonus.run('priceBonus.state'),'ready');
 bonus.frame(30000);assert.equal(bonus.run('priceBonusClock.remaining'),15000);assert(bonus.$('priceBonusRed').disabled);
 bonus.$('priceBonusStart').click();bonus.frame(149);assert.equal(bonus.run('priceBonusClock.last'),null);bonus.frame(1);assert.equal(bonus.run('priceBonusClock.remaining'),15000);
 bonus.frame(2000);bonus.run('priceBonusChoose(priceBonus.current.items[0].cents>priceBonus.current.items[1].cents?0:1,"test")');assert.equal(bonus.run('priceBonus.index'),1);assert.equal(bonus.run('priceBonusClock.remaining'),13000);
 bonus.frame(1000);bonus.run('priceBonusChoose(priceBonus.current.items[0].cents>priceBonus.current.items[1].cents?1:0,"test")');assert.equal(bonus.run('priceBonus.index'),2);assert.equal(bonus.run('priceBonusClock.remaining'),12000);
 bonus.key('Escape');assert.equal(bonus.$('priceBonusTimerLabel').textContent,'Paused');bonus.frame(10000);assert.equal(bonus.run('priceBonusClock.remaining'),12000);
 bonus.key('Escape');bonus.frame(150);bonus.frame(1000);bonus.visibility(true);assert.equal(bonus.run('priceBonusClock.remaining'),11000);bonus.frame(10000);bonus.visibility(false);bonus.$('priceBonusResume').click();bonus.frame(150);assert.equal(bonus.run('priceBonusClock.remaining'),11000);
 bonus.frame(10999);assert.equal(bonus.run('priceBonus.state'),'playing');bonus.frame(1);assert.equal(bonus.run('priceBonusScreen'),'result');assert.equal(bonus.run('priceBonus.correct'),1);assert.equal(bonus.run('priceBonus.answers.length'),5);assert.equal(bonus.run('priceBonus.answers.filter(a=>a.timeout).length'),3);
 assert.equal(bonus.$('priceBonusReview').children.length,5);assert.equal(bonus.run('priceSession.players[0].score'),5000);bonus.frame(10000);assert.equal(bonus.run('priceEvents.filter(e=>e.action==="bonus-finished").length'),1);bonus.$('priceBonusDone').click();assert(bonus.$('priceBonusOffer').hidden);assert(!bonus.$('priceBonusComplete').hidden);assert(!bonus.run('priceCanBonus()'));
 console.log('Bonus UI: winner offer, intentional start, shared uninterrupted 15s budget, menu/tab pause, timeout remainder, reviewed answers, score isolation and single attempt.');
 const gatedBonus=await finishNormal(false,true);gatedBonus.$('priceBonusEnter').click();gatedBonus.$('priceBonusStart').click();gatedBonus.run('priceBonusMediaGate.images[1].blocked=true');gatedBonus.frame(4000);assert.equal(gatedBonus.run('priceBonusClock.remaining'),15000);assert.equal(gatedBonus.run('priceBonusClock.last'),null);
 gatedBonus.run('priceBonusMediaGate.images[1].blocked=false');gatedBonus.frame(150);gatedBonus.frame(0);gatedBonus.frame(0);gatedBonus.frame(2000);gatedBonus.run('priceBonusChoose(0,"test")');assert.equal(gatedBonus.run('priceBonus.index'),1);assert.equal(gatedBonus.run('priceBonusClock.remaining'),13000);
 gatedBonus.run('priceBonusMediaGate.images[1].blocked=true');gatedBonus.frame(4000);assert.equal(gatedBonus.run('priceBonusClock.remaining'),13000);assert.equal(gatedBonus.run('priceBonusClock.last'),null);
 gatedBonus.run('priceBonusMediaGate.images[1].blocked=false;priceBonusMediaGate.images[1].naturalWidth=0');const oldPair=gatedBonus.run('priceBonus.current.items.map(p=>p.id).join(",")');gatedBonus.frame(16);await new Promise(setImmediate);
 assert.notEqual(gatedBonus.run('priceBonus.current.items.map(p=>p.id).join(",")'),oldPair);assert.equal(gatedBonus.run('priceBonus.index'),1);assert.equal(gatedBonus.run('priceBonus.answers.length'),1);assert.equal(gatedBonus.run('priceBonusClock.remaining'),13000);
 gatedBonus.frame(150);gatedBonus.frame(0);gatedBonus.frame(0);gatedBonus.frame(1000);assert.equal(gatedBonus.run('priceBonusClock.remaining'),12000);
 console.log('Speed round media gate: both images visibly painted at each pair; failed pair replaced without charging time or losing completed answers.');


 const physicalBonus=await finishNormal(true);physicalBonus.frame(1100,{tap:'groove'});assert.equal(physicalBonus.run('priceBonusScreen'),'ready');physicalBonus.frame(650,{tap:'blue'});assert.equal(physicalBonus.run('priceBonusScreen'),'playing');physicalBonus.frame(150);
 // Recovery uses the existing native connection action and keeps the bonus state.
 physicalBonus.run('globalThis.navigator={bluetooth:{}};globalThis.BallZPlatform={bindRecovery(button){button.disabled=false;button.textContent=pricePhaseValue==="connecting"?"Cancel connection":"Connect ball";button.onclick=()=>$("connect").click()}}');
 physicalBonus.run('globalThis.connectionClicks=0;$("connect").onclick=()=>connectionClicks++');
 physicalBonus.run('pricePhase("disconnected")');assert.equal(physicalBonus.$('priceBonusReconnect').hidden,false);assert.equal(physicalBonus.$('priceBonusResume').disabled,true);assert.equal(physicalBonus.$('priceBonusResume').hidden,true);
 const beforeReconnect=physicalBonus.run('priceBonusClock.remaining');physicalBonus.$('priceBonusReconnect').click();assert.equal(physicalBonus.run('connectionClicks'),1);
 physicalBonus.run('pricePhase("connecting")');assert.equal(physicalBonus.$('priceBonusReconnect').textContent,'Cancel connection');
 physicalBonus.run('pricePhase("ready")');assert.equal(physicalBonus.$('priceBonusReconnect').hidden,true);assert.equal(physicalBonus.$('priceBonusResume').disabled,false);assert.equal(physicalBonus.$('priceBonusResume').hidden,false);assert.equal(physicalBonus.run('priceBonusClock.remaining'),beforeReconnect);
 physicalBonus.$('priceBonusResume').click();physicalBonus.frame(650);
 physicalBonus.frame(300);physicalBonus.frame(1300,{fresh:false});assert.equal(physicalBonus.run('priceBonusPauseMode'),'signal');const remainingBonus=physicalBonus.run('priceBonusClock.remaining');physicalBonus.frame(10000,{fresh:false});assert.equal(physicalBonus.run('priceBonusClock.remaining'),remainingBonus);physicalBonus.$('priceBonusResume').click();physicalBonus.frame(650);assert.equal(physicalBonus.run('priceBonusClock.remaining'),remainingBonus);
 for(let i=0;i<5;i++){const tap=physicalBonus.run('priceBonus.current.items[0].cents>priceBonus.current.items[1].cents?"red":"blue"');physicalBonus.frame(250,{tap});}
 assert.equal(physicalBonus.run('priceBonus.correct'),5);assert.equal(physicalBonus.run('priceBonusScreen'),'result');assert.equal(physicalBonus.run('priceSession.players[0].score'),5000);assert.match(physicalBonus.$('priceBonusSummary').textContent,/perfect/i);
 console.log('Physical bonus: green offer, blue start, reconnect/signal recovery and five rapid color taps complete a perfect bonus.');

 // Actual native pause overlay: long, spinning toss-and-catch resumes
 // the same round without treating the flight as a signal failure.
 const menuToss=harness(false,true);menuToss.run('pricePhase("ready")');await menuToss.run('priceStart(true)');menuToss.frame(650);
 menuToss.run('priceSetGuess(718);priceOpenMenu()');menuToss.frame(800);
 menuToss.run('for(let i=0;i<320;i++)priceSample([0,9.81,0],[0,0,0],1/800);for(let i=0;i<40;i++)priceSample([0,30,0],[0,0,0],1/800);for(let i=0;i<960;i++)priceSample([0,0,0],[0,12,0],1/800)');
 menuToss.frame(1,{fresh:false});assert.equal(menuToss.run('priceMenuMode'),'','released toss resumes before catch');
 menuToss.run('for(let i=0;i<16;i++)priceSample([0,30,0],[0,0,0],1/800);for(let i=0;i<240;i++)priceSample([0,9.81,0],[0,0,0],1/800)');
 menuToss.frame(1,{fresh:false});assert.equal(menuToss.run('priceMenuMode'),'');assert(!menuToss.run('pricePaused'));assert.equal(menuToss.run('priceGuess'),718);
 console.log('Native Price menu accepts long toss at release, keeps current guess.');
 // Both game types use the same bundled products. Daily replay stays on the
 // seeded challenge; even obsolete stored online selections start Normal Game.
 const daily=harness();await daily.run('priceStart(false)');const dayItems=daily.run('JSON.stringify(priceSession.rounds)');assert.equal(daily.$('priceEditionStatus').textContent,'Daily');await daily.run('priceReplayNew()');assert.equal(daily.run('JSON.stringify(priceSession.rounds)'),dayItems);assert.equal(daily.$('priceEdition').value,'daily');
 const normal=harness();assert.equal(normal.run('priceModeLabel("family")'),'Family');assert.deepEqual(JSON.parse(normal.run('JSON.stringify(priceDisplayTitle("Cozypal Interactive IQ Level 2 Slow Feeding Dog Puzzle Toy"))')),['Cozypal dog puzzle feeder','Interactive IQ · Level 2 · Slow feeding']);normal.$('priceEdition').value='party';await normal.run('priceStart(false)');assert.equal(normal.$('priceEditionStatus').textContent,'Quick');assert.equal(normal.run('priceMode'),'party');
 const obsolete=harness();obsolete.$('priceEdition').value='online';await obsolete.run('priceStart(false)');assert.equal(obsolete.$('priceEditionStatus').textContent,'Quick');assert.equal(obsolete.run('priceMode'),'party');
 console.log('Only Normal and Daily modes: bundled data, daily replay, and obsolete selection fallback passed.');
 const early=harness();await early.run('priceStart(false)');early.run('priceOpenMenu();priceAskMenu("end");priceConfirmMenu()');assert.equal(early.run('priceSession.state'),'finished');assert(!early.run('priceCanBonus()'));assert(early.$('priceBonusOffer').hidden,'no bonus for an early end');
})().catch(err=>{console.error(err);process.exitCode=1});

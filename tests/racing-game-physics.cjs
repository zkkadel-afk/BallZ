const assert=require('node:assert/strict');
const {Race,TRACKS,MODES,bumpSpeedStatus,formatTime,medal,validTrace,ghostAt}=require('../dist/racing/physics.js');
function run(course,mode,pilot=(r)=>0){
 const r=new Race({course,mode});let events=[];
 while(!r.done&&r.time<110){r.step(1/60,pilot(r));events.push(...r.drain());}
 return {r,events};
}
function skill(r){
 if(r.flagship){const g=r.nextMarker,curve=r.track.curve(r.progress+24),target=g&&g.distance-r.progress<100?g.lane:curve*.5;return Math.max(-1,Math.min(1,(target-r.lane)*1.8+curve*.17-r.lateral*.40));}
 const marker=[...r.track.gates,...r.track.pads].sort((a,b)=>a.distance-b.distance).find(g=>g.distance>=r.progress);
 const lane=marker&&marker.distance-r.progress<75?marker.lane:0;
 return Math.max(-1,Math.min(1,(lane-r.lane)*1.4+r.track.curve(r.progress+24)*.4));
}
assert.equal(Object.keys(TRACKS).length,3);assert.equal(TRACKS.coast.length,1470);assert.equal(TRACKS.coast.sections.length,8);
assert.equal(Object.keys(MODES).length,2);
for(const course of Object.keys(TRACKS)){
 const {r,events}=run(course,'easy');
 assert(r.done);assert(r.time>25&&r.time<50);assert(r.position>1,'neutral input should not win Joyride');
 const clean=run(course,'easy',skill).r;assert.equal(clean.position,1);assert.equal(clean.stars,clean.track.gates.length);assert(clean.time<r.time);assert.equal(medal(clean.result(),clean.track.gates.length),'gold');
 assert(validTrace(clean.trace,clean.track.length,true));assert.equal(ghostAt(clean.trace,0).progress,0);assert(ghostAt(clean.trace,clean.time-.1).progress>clean.track.length-10);assert.equal(ghostAt(clean.trace,clean.time+1),null);
 assert.equal(events.filter(e=>e.type==='finish').length,1);
 assert.equal(events.filter(e=>e.type==='star').length,r.stars);assert.equal(events.filter(e=>e.type==='boost').length,r.padHits);
 const champion=run(course,'turbo',skill).r;
 const edge=run(course,'turbo',()=>1).r;
 assert(champion.time<edge.time-10);assert.equal(champion.position,1);assert.equal(champion.stars,champion.track.gates.length);assert.equal(edge.position,4);
 const uncontrolled=run(course,'turbo').r;
 if(champion.flagship){assert.equal(champion.cornerHits,6);assert.equal(champion.padHits,4);assert(champion.rivals.some(r=>Math.abs(r.lane)>0.1));}
 assert(champion.time<uncontrolled.time);assert(uncontrolled.position>1,'neutral input should not win Turbo');
 assert(champion.frame('race').opponents.every(r=>Number.isFinite(r.progress)&&Math.abs(r.lane)<=1));
 for(const bad of [NaN,-99,Infinity]){const t=r.time;r.step(bad,bad);assert.equal(r.time,t)}
 // Race state saved while in motion rounds trips deterministically.
 const a=new Race({course,mode:'turbo'});for(let i=0;i<600;i++)a.step(1/60,skill(a));a.drain();
 const b=new Race({course,mode:'turbo'},JSON.parse(JSON.stringify(a.save())));
 for(let i=0;i<800;i++){a.step(1/60,skill(a));b.step(1/60,skill(b));}
 assert.deepEqual(a.save(),b.save());assert.deepEqual(a.result(),b.result());
}
assert.equal(medal({position:4,stars:5},5),'bronze');assert.equal(medal({position:2,stars:3},5),'silver');assert(!validTrace([[0,0,0],[.1,Infinity,0]],1040));
assert.equal(formatTime(0),'0:00.00');assert.equal(formatTime(71.07),'1:11.07');
const legacy=new Race({course:'coast',mode:'easy',legacyCoast:true});for(let i=0;i<120;i++)legacy.step(1/60,0);const old=legacy.save();delete old.revision;const restored=new Race({course:'coast',mode:'easy'},old);assert.equal(restored.track.length,1040);assert.equal(restored.flagship,false);assert.equal(restored.progress,legacy.progress);
const corrupt=new Race({course:'unknown',mode:'bad'},{progress:NaN,time:-15});assert.equal(corrupt.progress,0);assert.equal(corrupt.track.id,'coast');
console.log('Racing physics: six deterministic sprint combinations, easy assists, turbo skill, edge recovery, marker events, finish, ranking/time, save round trips, defensive input passed.');

// Manual Ball2 throttle changes only the player's speed. Neutral preserves
// the established race balance and the existing demo remains unchanged.
{
 const cfg={course:'coast',mode:'easy'},neutral=new Race(cfg),fast=new Race(cfg),slow=new Race(cfg),demo=new Race(cfg);
 for(let i=0;i<120;i++){neutral.step(1/60,0,0);fast.step(1/60,0,1);slow.step(1/60,0,-1);demo.step(1/60,0)}
 assert(fast.speed>neutral.speed&&neutral.speed>slow.speed);
 assert(neutral.speed>0&&demo.speed>0);
}

{
 const {throttleFor}=require('../dist/racing/controls.js'),degree=Math.PI/180;
 for(const course of Object.keys(TRACKS))for(const mode of Object.keys(MODES)){
  const middle=new Race({course,mode}),rail=new Race({course,mode});
  rail.lane=.93;
  for(let i=0;i<120;i++){middle.step(1/60,0,1);rail.step(1/60,1,1);}
  assert(Math.abs(middle.speed-rail.speed)<1e-9,'rails do not reduce forward speed');
  assert.equal(rail.offroad,false);assert(rail.lane<=.93);
  for(let i=0;i<90;i++)middle.step(1/60,0,throttleFor(-10*degree,0));
  assert(middle.speed<0,'back 10° starts reverse');
  const turned=middle.progress;
  for(let i=0;i<60;i++)middle.step(1/60,0,throttleFor(-10*degree,0));
  assert(middle.progress<turned,'reverse changes longitudinal progress');
  assert(validTrace(middle.trace,middle.track.length),'reverse is a valid ghost trace');
  const restored=new Race({course,mode},middle.save());assert.equal(restored.speed,middle.speed);
  assert.equal(restored.progress,middle.progress);
  for(let i=0;i<1000;i++)middle.step(1/60,0,-1);
  assert.equal(middle.progress,0,'reverse stops safely at starting line');assert.equal(middle.speed,0);
 }
}
{
 const r=new Race({course:'coast',mode:'easy'});
 r.visited.add(r.track.gates[0].id);r.stars=1;r.finishedCorners.add(r.track.corners[0].at);r.cornerHits=1;
 r.progress=r.track.corners[0].exit+3;r.speed=-10;
 for(let i=0;i<360;i++)r.step(1/60,0,-1);
 for(let i=0;i<360;i++)r.step(1/60,0,1);
 assert.equal(r.drain().filter(e=>e.type==='star'&&e.id===r.track.gates[0].id).length,0);
 assert.equal(r.cornerHits,1);
}
console.log('Physical racing: rail speed parity, 10-degree reverse, reversible save/ghost and no repeated score passed.');

// New standard Ball2 races teach braking; saved races and special modes
// retain their existing physics. Every checkpoint pays out at most once.
for(const course of Object.keys(TRACKS)){
 const cfg={course,mode:'easy',players:1,physical:true,kart:true};
 const slow=new Race(cfg),fast=new Race(cfg),demo=new Race({...cfg,physical:false}),cup=new Race({...cfg,cup:0});
 assert.equal(slow.brakes.length,{coast:3,alpine:4,metro:5}[course]);assert(slow.brakes.every(b=>b.kind==='speed-bump'));assert.equal(demo.brakes.length,0);assert.equal(cup.brakes.length,slow.brakes.length,'cups have bumps too');assert.equal(new Race({...cfg,players:2}).brakes.length,slow.brakes.length,'multiplayer has bumps too');assert(slow.turns.length>=4&&cup.turns.length===slow.turns.length&&demo.turns.length===0);
 const old=fast.save();delete old.brakeChallenges;assert.equal(new Race(cfg,old).brakes.length,0);
 const b=slow.brakes[0];slow.progress=fast.progress=b.distance-1;slow.speed=b.limit-1;fast.speed=35;
 slow.step(.1,0,-.25);fast.step(.1,0,1);
 assert(slow.drain().some(e=>e.type==='brake-good'));assert(fast.drain().some(e=>e.type==='brake-hit'));
 assert(slow.boostTime>1);assert(fast.brakePenalty>1&&fast.brakePenalty<=1.2);assert(fast.speed<6);assert(fast.frame().hop>0);assert(fast.frame().brakes.some(v=>v.distance===b.distance));assert(fast.speed<slow.speed);fast.step(.12,0,1);assert(fast.speed<6);for(let i=0;i<12;i++)fast.step(.12,0,1);assert.equal(fast.brakePenalty,0);assert(fast.speed>6);
 const saved=new Race(cfg,slow.save());assert(saved.brakePassed.has(b.distance));
 saved.progress=b.distance-1;saved.step(.1,0,1);assert(!saved.drain().some(e=>e.type.startsWith('brake-')));
}
console.log('Racing driving challenges: authored speed limits, clean boost, forgiving slowdown, save/reverse guards, demo and Cup isolation.');
// Braking is not just cosmetic: a simple timed slow approach beats holding
// maximum throttle on every ordinary Joyride course.
for(const course of Object.keys(TRACKS)){
 const run=brake=>{const r=new Race({course,mode:'easy',players:1,physical:true,kart:true});let good=0;while(!r.done&&r.time<90){const b=r.nextBrake;r.step(1/60,0,brake&&b&&b.distance-r.progress<30?-.20:1);good+=r.drain().filter(e=>e.type==='brake-good').length}return {time:r.time,good};};
 const flat=run(false),smart=run(true);assert.equal(smart.good,{coast:3,alpine:4,metro:5}[course]);assert(smart.time<flat.time,course+' rewards actual braking over full throttle');
}

// Three forgiving speed bands; the HUD and crossing share the exact classifier.
for(const mode of Object.keys(MODES)){
 const b=new Race({course:'coast',mode,players:1,physical:true}).brakes[0];
 assert(b.limit<MODES[mode].target*.75&&b.crashLimit<MODES[mode].target,'bumps sit well below cruise in '+mode);
 assert.equal(bumpSpeedStatus(b.limit,b),'safe');assert.equal(bumpSpeedStatus(b.limit+.01,b),'caution');
 assert.equal(bumpSpeedStatus(b.crashLimit,b),'caution');assert.equal(bumpSpeedStatus(b.crashLimit+.01,b),'fast');
 assert.equal(bumpSpeedStatus(MODES[mode].target,b),'fast','cruising into a bump is too fast');
}
for(const course of Object.keys(TRACKS))for(const mode of Object.keys(MODES)){
 const cfg={course,mode,players:1,physical:true,kart:true};
 const medium=new Race(cfg),b=medium.brakes[0];
 medium.progress=b.distance-.02;medium.speed=(b.limit+b.crashLimit)/2;
 medium.step(1/120,0,0);
 assert(medium.drain().some(e=>e.type==='brake-soft'));
 assert.equal(medium.brakePenalty,0);assert(medium.frame().hop>0);
 assert(medium.speed>b.limit,'gentle bounce does not stall the car');
 const clean=new Race(cfg),boosted=new Race(cfg);
 clean.progress=boosted.progress=b.distance-30;
 clean.speed=boosted.speed=40;boosted.boostTime=2.15;boosted.burstTime=1.4;
 for(let i=0;i<24;i++){
  clean.step(1/60,0,-.20);boosted.step(1/60,0,-.20);
  assert.equal(boosted.speed,clean.speed,'braking for a bump takes priority over both boost types');
 }
 assert(boosted.boostTime>0,'braking does not erase earned boost');
 // Outside a warned approach, the existing boost behavior remains unchanged.
 const outside=new Race(cfg),plain=new Race(cfg);
 outside.boostTime=2.15;outside.step(.12,0,-.2);plain.step(.12,0,-.2);
 assert(outside.speed>plain.speed);
}
console.log('Forgiving speed bumps: exact green/amber/red boundaries, harmless bounce, and boost-independent braking in all courses and modes.');
// Steering-only Ball2 races: steady speed, no bumps or sharp-turn slides,
// leaning never brakes or reverses, and the flag survives a save.
{
 const P=require('../dist/racing/physics.js');
 for(const course of Object.keys(P.TRACKS))for(const mode of ['easy','turbo']){
  const r=new P.Race({course,mode,physical:true,kart:true,steerOnly:true});
  assert.equal(r.brakes.length,0);assert.equal(r.turns.length,0);assert.equal(r.brakeChallenges,false);
  for(let i=0;i<240;i++)r.step(1/60,0,-1);
  assert(r.speed>r.mode.target*.95&&!r.reverseIntent,'leaning back never slows a steering-only kart');
  const back=new P.Race({course,mode,physical:true,kart:true},r.save());assert.equal(back.steerOnly,true);assert.equal(back.brakes.length,0);
 }
 console.log('Steering-only races: no bumps or slides, steady speed whatever the lean, saved flag restored.');
}

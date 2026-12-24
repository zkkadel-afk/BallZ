/* Synthetic edge cases, not live hardware testing or advice to throw hard. */
const assert=require('node:assert/strict');
const C=require('../dist/court-games/model.js');
const Menu=require('../dist/console-controls/motion-menu-core.js');
const {ImpactDetector:Impact,ShakeDetector:Shake}=require('../dist/motion-events.js');
const {MotionInput}=require('../dist/internet-engine.js');
const {TossInput}=require('../dist/putt-motion.js');
const {RollLabInput}=require('../dist/roll-lab-core.js');
const Roll=require('../dist/golf-roll.js');
const G=9.81,TAU=2*Math.PI,dt=1/800,rest=[0,G,0],zero=[0,0,0],q=[1,0,0,0],up=[0,1,0];
function feed(f,sec,a=rest,g=zero){for(let i=0;i<Math.round(sec/dt);i++)f(a,g);}
function spinShot(airtime,turns,catchDelay=0){
 const shot=new C.SpinShot(),events=[],f=(a,g)=>{const e=shot.push(C.sample(a,g,dt,q));if(e)events.push(e)};
 feed(f,.2);feed(f,.045,[0,3*G,0]);feed(f,airtime,zero,[turns*TAU/airtime,0,0]);
 if(!events.includes('retry')){feed(f,.025,[0,12*G,0]);assert(events.includes(turns>=.12?'shot':'retry'),'flight exit resolves before any hold');if(catchDelay)feed(f,catchDelay,rest,[0,5,0]);feed(f,.15,rest,[0,1.8,0]);}
 return {shot,events};
}
for(const [airtime,turns,delay] of [[.075,1,0],[.42,3,1.9],[3.25,6,0]]){
 const r=spinShot(airtime,turns,delay);assert.deepEqual(r.events,['shot']);assert(Math.abs(r.shot.turns-turns)<.025);
}
assert(spinShot(.25,.11).events.includes('retry'),'less than .12 spins still rejected');
// An attempt released before the arcade buzzer resolves after it; a new
// release after time or a cancelled reservation cannot score.
const arcade=new C.ArcadeRound();arcade.shoot(1);arcade.tick(29.9);assert(arcade.beginRelease());arcade.tick(.2);assert(!arcade.accepting&&!arcade.done);
assert(arcade.shoot(1));arcade.tick(.6);assert.equal(arcade.score,2,'ball still in flight');arcade.tick(.1);assert.equal(arcade.score,6);arcade.tick(2.2);assert(arcade.done);assert(!arcade.beginRelease());assert(!arcade.shoot(1));
const cancelled=new C.ArcadeRound();cancelled.shoot(1);cancelled.tick(29.9);cancelled.beginRelease();cancelled.tick(.2);cancelled.cancelRelease();assert(cancelled.done);assert(!cancelled.shoot(1));
const r=[.00134,-.00435,.00449],gyro=[0,-70,0],dot=gyro.reduce((v,n,i)=>v+n*r[i],0),w2=gyro.reduce((v,n)=>v+n*n,0),centrifugal=gyro.map((n,i)=>n*dot-w2*r[i]);
assert(Math.hypot(...centrifugal)>G*.35);
const nav=new Menu.ButtonNavigation(new MotionInput({Impact,Shake}),Shake),seen=[];nav.start();
const sample=(a,g)=>{nav.push(a,g,dt,up);const e=nav.frame().action;if(e)seen.push(e)};
feed(sample,.4);feed(sample,.045,[0,2*G,0]);feed(sample,.65,centrifugal,gyro);assert.deepEqual(seen,['back']);feed(sample,.016,[0,7*G,0]);feed(sample,.4);assert.deepEqual(seen,['back']);
feed(sample,.5);
 // Smooth spin-up and spin-down in hand: gravity remains after correction.
 for(let i=0;i<800;i++){const scale=Math.min(1,i/200,(799-i)/200);sample(centrifugal.map((v,k)=>v*scale**2+rest[k]),gyro.map(v=>v*scale));}
 feed(sample,.5);assert.deepEqual(seen,['back'],'held rotation not menu toss');
for(let i=0;i<3200;i++)sample([4*G*Math.sin(i*dt*TAU*5),G,0],zero);
feed(sample,.65);assert.deepEqual(seen,['back','menu'],'long intentional shake counts once');
const legacy=new MotionInput({Impact,Shake});const bridge=new Menu.MenuChoiceBridge(legacy,MotionInput,Impact,Shake);const bridgeSample=(a,g)=>bridge.push('pause',a,g,dt,up);
feed(bridgeSample,.4);feed(bridgeSample,.04,[0,4*G,0]);feed(bridgeSample,.95,zero);assert.deepEqual(legacy.drain().events,[{type:'shake',gesture:'toss'}]);feed(bridgeSample,.016,[0,10*G,0]);feed(bridgeSample,.25);assert.deepEqual(legacy.drain().events,[],'no repeated toss at landing');
bridge.stop();
// Duration and strength no longer lose a confirmed roll/toss.
const toss=new TossInput(),tossSample=(a,g)=>toss.push(a,g,q,dt);
feed(tossSample,.3);feed(tossSample,.72,[0,45,0],[0,32,0]);feed(tossSample,.06,centrifugal,gyro);assert.equal(toss.state,'spent');assert.equal(toss.result.power,100);
const roll=new Roll(),rollSample=(a,g)=>roll.push(a,g,dt);
feed(rollSample,.5,[0,0,G]);feed(rollSample,9,[0,0,5*G],[0,55,0]);feed(rollSample,.4,[0,0,G]);assert.equal(roll.state,'done');assert(roll.result.turns>70);assert.equal(roll.result.power,100);
const lab=new RollLabInput(),floor=[Math.SQRT1_2,0,0,Math.SQRT1_2];lab.arm('screen',0);const labSample=(a,g)=>lab.push(a,g,floor,dt);
feed(labSample,.5,[G,0,0]);feed(labSample,.3,[5*G,0,0],[0,55,0]);assert.equal(lab.state,'spent');assert.equal(lab.result.power,100);
for(const axis of [0,1,2]){
 const m=new MotionInput({Impact,Shake,gameplayPause:true});m.start();const f=(a,g)=>m.push(a,g,dt,true);
 feed(f,.3);const v=[0,0,0];v[axis]=-30;feed(f,.25,[0,3*G,0],v);const first=m.drain();assert(first.rawTwist>.5,'fast signed twist axis '+axis);assert(!first.events.some(e=>e.type==='tap'));
 v[axis]=30;feed(f,.25,[0,3*G,0],v);assert(m.drain().rawTwist<-.5,'reverse direction');
}
console.log('Uncapped gestures: quick/long toss, .12 minimum, delayed catch, buzzer reservation/cancel, high-spin menus, menu bridge, strong/long rolls and any-axis price dial passed.');

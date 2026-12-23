/* Exercise the actual shell navigation + reading gate with calibrated
   synthetic samples, not a manually injected Back action. No hardware
   claim: these are deterministic, bounded samples and archived replays. */
const assert=require('node:assert/strict'),fs=require('node:fs');
const {ConsoleInput}=require('../dist/console-controls/motion-menu-core');
const {MotionInput}=require('../dist/release/worldtour-1/internet-engine');
const {ImpactDetector:Impact,ShakeDetector:Shake}=require('../dist/release/worldtour-1/motion-events');
const {create}=require('../dist/console-controls/instruction-gate');
const G=9.81,dt=1/800,zero=[0,0,0],env={home:true,ready:true,visible:true,remote:false};
function session({gravity=G,up=[0,1,0],readMs=2200,cadence=16,practice=null}={}){
 let now=0,n=0;const rest=up.map(x=>x*gravity),gate=create({now:()=>now,readMs}),s=new ConsoleInput(new MotionInput({Impact,Shake}),Shake,{buttons:true,autoActivate:true,retainOnStale:true}),actions=[];
 s.environment(env,now);if(practice){s.nav.setPracticeGesture(practice);s.resetPipeline(now);}
 const frame=()=>{const e=s.instructionFrame(now,gate.ready());if(e.action)actions.push(e.action);return e;};
 const sample=(a,g)=>{now+=1000*dt;s.push(a,g,dt,up,now);if(++n%cadence===0)frame()};
 const feed=(sec,a=rest,g=zero)=>{for(let i=0;i<Math.round(sec/dt);i++)sample(a,g);frame()};
 function toss({push=1.14,launch=.055,air=.10,free=zero,spin=zero,catchG=1.10}={}){
  feed(launch,up.map(x=>x*gravity*push));feed(air,free,spin);assert(actions.includes('back'),'skip on release, before catch');feed(.023,up.map(x=>x*gravity*catchG));feed(.35);
 }
 return {s,gate,actions,feed,toss,frame,time:()=>now,advance:ms=>{now+=ms;frame()},change:()=>s.environment({...env,home:false},now)};
}
// Every kind of valid menu toss should have the same single Back action.
// Reading is still locked on all these examples except the one crossing it.
for(const cadence of [1,16,87,400]){
 for(const [name,opts,gesture,start] of [
  ['gentle launch',{}, {push:1.13,air:.12,catchG:1.45},.25],
  ['tiny pop',{}, {push:1.30,air:.052,catchG:1.3},.25],
  ['zero impact return',{}, {push:1.30,air:.13,catchG:1},.25],
  ['soft catch',{}, {push:1.30,air:.13,catchG:1.10},.25],
  ['ordinary while reading',{}, {push:2.8,air:.27,catchG:5},.25],
  ['read gate opens mid-flight',{}, {push:2.8,air:.3,catchG:4},2.0],
  ['different grip',{up:[1,0,0],gravity:9.35}, {push:1.18,air:.11,catchG:1.14},.25],
  ['blue-down grip',{up:[0,-1,0],gravity:10.3}, {push:1.17,air:.10,catchG:1.09},.25],
  ['spinning toss',{}, {push:2.2,air:.3,spin:[12,-18,6],catchG:3},.25]
 ]){
  const t=session({...opts,cadence});t.feed(start);t.toss(gesture);assert.deepEqual(t.actions,['back'],name+' cadence '+cadence);t.feed(.65);assert.deepEqual(t.actions,['back'],'no duplicate after catch');
 }
}
// Brief supported pre-arm, then small release even before ordinary tap arming.
{const t=session();t.feed(.09);t.toss({push:1.25,air:.10,catchG:1.2});assert.deepEqual(t.actions,['back']);}
// Normal controls still wait through reading; no queued action crosses gate.
{const t=session();t.feed(.45);t.feed(.010,[0,4*G,G]);t.feed(.4);assert.deepEqual(t.actions,[]);t.feed(1.6);assert.deepEqual(t.actions,[]);t.feed(.010,[0,4*G,G]);t.feed(.65);assert.deepEqual(t.actions,['right']);}
for(const name of ['drop','held lift','unpowered brief low g','gap','route exit']){
 const t=session();t.feed(.4);
 if(name==='drop')t.feed(.20,zero);
 else if(name==='held lift')t.feed(.12,[0,1.4*G,0]);
 else if(name==='unpowered brief low g')t.feed(.045,zero);
 else {t.feed(.045,[0,1.7*G,0]);t.feed(.02,zero);
  if(name==='gap')t.advance(1000);
  if(name==='route exit')t.change();
 }
 if(name==='drop'||name==='gap'||name==='route exit')t.feed(.025,[0,3*G,0]);
 t.feed(1.3);assert.deepEqual(t.actions,[],name+' never skips');
}
// A valid toss takes precedence over stale browse taps in the same render.
{const t=session({cadence:400});t.feed(.3);t.s.pendingDirections.push('left','right');t.toss({push:2,catchG:3});assert.deepEqual(t.actions,['back']);}
const menu=fs.readFileSync('dist/console-controls/menu-controls.js','utf8');assert(menu.includes('session.instructionFrame(now(),gateReady!==false)'));
console.log('Toss to skip: early/read-through, gentle/short/soft/normal/spinning/any grip, multiple frame cadences, ordinary reading guard, drops, release-time action, stale/route safety, exactly-once command.');
{const t=session();t.feed(.25);t.feed(.055,[0,1.4*G,0]);t.feed(.09,zero);assert.deepEqual(t.actions,['back']);t.feed(.8,zero);assert.deepEqual(t.actions,['back']);t.feed(.02,[0,1.2*G,0]);t.feed(.25);assert.deepEqual(t.actions,['back']);assert.equal(t.s.tossFeedback(),'');}
{const t=session();t.feed(.25);t.feed(.055,[0,1.4*G,0]);t.feed(.030,zero);t.feed(.02);assert.equal(t.s.tossFeedback(),'Try tossing again');assert.deepEqual(t.actions,[]);}

// Intro uses its own forgiving contact thresholds and accepts the shake
// before the hand stops. All three gestures remain behind the reading gate.
for(const [action,sign] of [['left',-1],['right',1]]){
 const t=session({up:[0,0,1],readMs:1000,practice:action});
 t.feed(1.025);t.feed(.008,[0,sign*1.85*G,G]);t.feed(.18);assert.deepEqual(t.actions,[action],'gentle intro pole hit');
}
{const t=session({up:[0,0,1],readMs:1000,practice:'menu'});t.feed(1.025);
 for(let i=0;i<400;i++)t.feed(dt,[.75*G*Math.sin(i*dt*2*Math.PI*5),0,G]);
 assert(t.actions.includes('menu'),'light intro shake completes without quiet release');}
{const t=session();t.feed(.025,[0,G,0],[0,2,0]);t.feed(.055,[0,1.4*G,0],[0,2,0]);t.feed(.12,zero);assert.deepEqual(t.actions,['back'],'no quiet prehold or catch');t.s.resetPipeline(t.time());t.feed(.3,zero);t.feed(.02,[0,4*G,0]);t.feed(.18,[0,G,0],[0,4,0]);assert.deepEqual(t.actions,['back'],'new screen never sees catch as a second command');}

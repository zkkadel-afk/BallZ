/* Synthetic regression, not a recommendation to strike the hardware. */
const assert=require('node:assert/strict');
const {ImpactDetector:Impact,ShakeDetector:Shake}=require('../dist/motion-events.js');
const {MotionInput}=require('../dist/internet-engine.js');
const M=require('../dist/console-controls/motion-menu-core.js'),C=require('../dist/court-games/model.js');
const G=9.81,dt=1/800,rest=[0,0,G],zero=[0,0,0],up=[0,0,1],TAU=2*Math.PI;
const feed=(fn,sec,a=rest,g=zero)=>{for(let i=0;i<Math.round(sec/dt);i++)fn(a,g)};
for(const mode of ['standard','sensitive','buttons'])for(const [color,axis,sign] of [['blue',1,-1],['red',1,1],['groove',0,1]])for(const magnitude of [7,15,40,100]){
 const d=new Impact(mode),seen=[],push=(a,g)=>{const e=d.push(a,g);if(e)seen.push(e.color)};
 const a=[...rest];a[axis]+=sign*magnitude*G;
 feed(push,.25);feed(push,.008,a,[90,60,30]);feed(push,.008,rest,[90,60,30]);feed(push,.25);
 assert.deepEqual(seen,[color],mode+' '+color+' magnitude '+magnitude+' one action');
}
for(const magnitude of [3,15,40,100]){
 const input=new MotionInput({Impact,Shake}),nav=new M.ButtonNavigation(input,Shake),events=[];
 nav.start();const push=(a,g)=>{nav.push(a,g,dt,up);const e=nav.frame().action;if(e)events.push(e)};
 feed(push,.4);feed(push,.008,[0,-G*magnitude,G],[100,0,0]);feed(push,.5);
 assert.deepEqual(events,['left'],'one blue navigation step independent of force');
 const pause=new M.BluePauseGesture(Impact),actions=[],p=(a,g)=>{if(pause.push(a,g,dt)?.pause)actions.push('pause')};
 feed(p,.25);for(let i=0;i<2;i++){feed(p,.008,[0,-G*magnitude,G],[100,0,0]);feed(p,.14)}
 assert.deepEqual(actions,['pause'],'double-blue at any magnitude');
 const aim=new C.BlueAimTap(Impact),results=[],aimPush=(a,g)=>{const r=aim.push(a,g,dt,.5,true);if(r!==null)results.push(r)};
 feed(aimPush,.24);feed(aimPush,.008,[0,-G*magnitude,G],[100,0,0]);feed(aimPush,.15);
 assert.deepEqual(results,[.5],'aim locks once with high gyro recoil');
}
for(const mode of ['standard','sensitive','buttons']){
 const d=new Impact(mode),hits=[],p=(a,g)=>{const r=d.push(a,g);if(r)hits.push(r.color)};
 feed(p,.2);feed(p,.1,rest,[0,120,0]);feed(p,.2);assert.deepEqual(hits,[],'rotation alone is not a tap');
 feed(p,.15,[0,0,0]);feed(p,.008,[0,-100*G,G],[100,0,0]);feed(p,.3);
 assert.deepEqual(hits,[],'airborne catch is not a tap even with large impulse');
}
const shot=new C.SpinShot(),sample=(mag,vertical,spd)=>shot.push({mag,vertical,spd,dt:.01});
for(let i=0;i<23;i++)sample(1,1,0);for(let i=0;i<4;i++)sample(1.55,1.55,0);
for(let i=0;i<30;i++)sample(.1,.1,200);
assert(Math.abs(shot.turns-60/TAU)<1e-8,'rotation above former cap and above three turns is fully counted');
let event;for(let i=0;i<4;i++)event=sample(1.55,1.55,0)||event;for(let i=0;i<20;i++)event=sample(1,1,0)||event;assert.equal(event,'shot');
console.log('Force-independent color tap, navigation, pause and aim; no spin-only/catch taps; uncapped qualified airborne travel.');
const Roll=require('../dist/golf-roll.js'),roll=new Roll();
const rollSample=(a,g)=>roll.push(a,g,dt);
feed(rollSample,.5);feed(rollSample,1.2,rest,[0,50,0]);feed(rollSample,.4);
assert.equal(roll.state,'done');assert(roll.result.turns>6,'long coherent roll measured, not rejected by turn count');
assert.equal(roll.result.power,100,'virtual power remains bounded by game rules');

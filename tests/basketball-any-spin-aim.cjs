const assert=require('node:assert/strict'),M=require('../dist/court-games/model.js'),{ImpactDetector}=require('../dist/motion-events.js');
const q=[1,0,0,0],G=9.81,TAU=Math.PI*2,zeros=[0,0,0];
for(const dt of [.00125,.01,.02]){
 for(const goal of [1,3]){
  for(const axis of [[1,0,0],[-1,0,0],[0,1,0],[0,-1,0],[0,0,1],[0,0,-1],[1/Math.sqrt(3),1/Math.sqrt(3),-1/Math.sqrt(3)]]){
   const shot=new M.SpinShot({minTurns:goal===1?.12:.5}),speed=goal*TAU/.30;
   const send=(a,g,sec)=>{let out=null;for(let j=0;j<Math.round(sec/dt);j++)out=shot.push(M.sample(a,g,dt,q))||out;return out};
   send([0,G,0],zeros,.24);send([0,G*1.55,0],zeros,.04);
   send([0,G*.12,0],axis.map(v=>v*speed),.30);
   assert(Math.abs(shot.turns-goal)<1e-7,'equal angular travel around '+axis);
   assert.equal(shot.phase,'flight');assert.equal(send([0,G*1.55,0],zeros,.04),'shot');assert.equal(send([0,G,0],zeros,.18),null,'one shot per flight');
  }
  const shot=new M.SpinShot({minTurns:goal===1?.12:.5}),speed=goal*TAU/.30;
  const send=(a,g,sec)=>{let out=null;for(let j=0;j<Math.round(sec/dt);j++)out=shot.push(M.sample(a,g,dt,q))||out;return out};
  send([0,G,0],zeros,.22);send([0,G*1.55,0],zeros,.04);
  send([0,G*.12,0],[speed,0,0],.06);let n=shot.turns;
  for(const axis of [[-1,0,0],[0,1,0],[0,0,-1],[1/Math.sqrt(2),-1/Math.sqrt(2),0]]){
   send([0,G*.12,0],axis.map(v=>v*speed),.06);assert(shot.turns>n,'any axis, reversal or oblique spin adds travel');n=shot.turns
  }
  assert(Math.abs(shot.turns-goal)<1e-7);assert.equal(send([0,G*1.55,0],zeros,.04),'shot');assert.equal(send([0,G,0],zeros,.18),null,'one shot per flight');
 }
}
// Classifier uses the impact onset frame, not the later confirmation. The
// production impact thresholds are independent of the shared global input.
for(const dt of [.00125,.01,.02]){
 const make=()=>new M.BlueAimTap(ImpactDetector);
 const tap=(d,axis,ready=true)=>{let seen=null;const feed=(a,p,n)=>{for(let i=0;i<n;i++){const r=d.push(a,zeros,dt,p,ready);if(r!==null)seen=r}};
  feed([G,0,0],.30,Math.ceil(.25/dt));feed([G,axis*2.4*G,0],.50,1);feed([G,0,0],.82,30);return seen};
 assert.equal(tap(make(),-1),.50,'blue timing sampled at onset');
 assert.equal(tap(make(),1),null,'red cannot lock aim');
 assert.equal(tap(make(),-1,false),null,'read-in period cannot lock aim');
}
function armed(){
 const a=new M.AimMeter({band:.15});assert(!a.lock(.5),'cannot lock before read/quiet lead-in');
 for(let i=0;i<60;i++)a.tick(.01,true);assert(a.ready);return a
}
for(const [position,result] of [[.5,'basket'],[.04,'miss'],[.96,'miss']]){
 const m=new M.Match({junior:true,motionPlay:true,liveCourt:true,teamPlay:true,skillShots:true,timedAim:true});m.dribble();
 assert(!m.shoot(3),'rotation cannot shoot before aim is locked');
 const a=armed();assert(a.lock(position));assert(m.lockTiming(a));assert(!m.lockTiming(a));assert(!a.lock(.5));assert.equal(m.score,0,'tap cannot score');
 const locked=m.shotOffset;for(let i=0;i<50;i++)a.tick(.02,true);assert.equal(a.position,position,'meter stops at tap');
 m.aimShot(-1);assert.equal(m.shotOffset,locked,'changing grip cannot invalidate the timing lock');
 assert(m.shoot(3));assert.equal(m.phase,result);assert.equal(m.shotResult.turns,3);
}
console.log('All-axis absolute gyro integration: 1/3 turns, every axis/sign, oblique and changing-axis spin at 50/100/800Hz; real blue classifier locks the onset position; aim alone cannot score and grip changes do not change accuracy.');

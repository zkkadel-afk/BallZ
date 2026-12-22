/* Isolated V3 tests: real classifier dependencies, synthetic streams, and
   archived physical prototype waveforms. No browser or hardware connection. */
const assert=require('node:assert/strict'),fs=require('node:fs'),zlib=require('node:zlib'),path=require('node:path');
const {WakeGesture,ConsoleInput,projectYaw}=require('../dist/console-controls/motion-menu-core.js');
const {MotionInput}=require('../dist/internet-engine.js');
const {ImpactDetector,ShakeDetector}=require('../dist/motion-events.js');
const Cal=require('../dist/calibration-profile.js'),{records}=require('./fixtures/prototype-foundation.json');
const dt=1/800,up=[0,0,1],base=[0,0,9.81],zero=[0,0,0];
const ready={home:true,ready:true,visible:true,remote:false};
const input=()=>new MotionInput({Impact:ImpactDetector,Shake:ShakeDetector});
const make=()=>new ConsoleInput(input(),ShakeDetector);
const wave=(t,k=4)=>[k*9.81*Math.sin(t*2*Math.PI*5),0,9.81];
function scenario(env=ready){
 const s=make(),actions=[];let time=0,count=0; s.environment(env,time);
 function frame(){const r=s.frame(time);if(r.action)actions.push(r.action);return r;}
 function feed(sec,a=base,g=zero,u=up,cadence=16){
  for(let i=0;i<Math.round(sec/dt);i++){time+=dt*1000;s.push(typeof a==='function'?a(i*dt):a,typeof g==='function'?g(i*dt):g,dt,u,time);if(++count%cadence===0)frame();}
  frame();
 }
 function wake(){feed(.30);feed(.85,wave);feed(.55);}
 function tap(color){const a=[...base];a[1]+=(color==='red'?1:-1)*4*9.81;feed(.008,a);feed(.70);}
 return {s,feed,wake,tap,actions,frame,env(e){s.environment(e,time);},activate(){return s.activate(time);},mouse(reason='mouse'){s.mouse(time,reason);},jump(ms){time+=ms;return frame();}};
}
// Positive activation at different frame cadences, followed by independent navigation.
for(const cadence of [1,16,37,87,500]){
 const x=scenario();x.feed(.33,base,zero,up,cadence);x.feed(.88,wave,zero,up,cadence);
 assert.equal(x.s.mode,'mouse','shake alone cannot activate before settling');
 x.feed(.6,base,zero,up,cadence);assert.equal(x.s.mode,'ball');assert.equal(x.s.revision,1);assert.deepEqual(x.actions,[]);
 x.feed(.7,base,[0,0,-2]);assert.deepEqual(x.actions,['right']);x.feed(1.2,base,[0,0,-2]);assert.deepEqual(x.actions,['right'],'long twist moves one tile');
 x.feed(.6);x.feed(.7,base,[0,0,2]);assert.deepEqual(x.actions,['right','left']);
 x.feed(.6);x.feed(.7,base,[0,0,2],up,cadence);assert.deepEqual(x.actions,['right','left','left'],'repeat same-direction twist after settle');x.feed(.6);x.tap('blue');x.feed(.6);x.tap('red');assert.deepEqual(x.actions,['right','left','left','select','back']);
}
// Rapid impacts can trip the existing shake detector: reject that pattern in the launcher.
{
 const x=scenario(),shared=new ShakeDetector();x.feed(.3);for(let i=0;i<240;i++)shared.push(base);
 const pulses=t=>{const i=Math.floor(t/.055);return [0,t-i*.055<.006?(i%2?1:-1)*18*9.81:0,9.81];};
 x.feed(.95,pulses);for(let i=0;i<760;i++)shared.push(pulses(i*dt));x.feed(.7);
 assert(shared.episodes.length>0,'negative control really trips shared shake detector');assert.equal(x.s.mode,'mouse');assert.deepEqual(x.actions,[]);
}
// Other non-wake activity; intentional movement should not cross state/route boundaries.
for(const [label,stimulus] of [
 ['ordinary handling',x=>x.feed(1.5,t=>[Math.sin(t*3)*8,0,Math.cos(t*3)*9.81],[.3,.6,.3])],
 ['twist',x=>x.feed(1.2,base,[0,0,3])],
 ['fast spin',x=>x.feed(.8,base,[0,0,12])],
 ['one-direction push',x=>x.feed(.6,[30,0,9.81])],
 ['flight and catch',x=>{x.feed(.18,[0,0,0]);x.feed(.012,[0,80,9.81]);}],
 ['noise',x=>x.feed(2,t=>[Math.sin(t*197)*2,Math.cos(t*317)*2,9.81+Math.sin(t*511)*2])],
 ['invalid stream',x=>{x.feed(.35,wave);x.feed(.01,[NaN,0,9.81]);x.feed(.3,wave);}],
 ['invalid orientation',x=>{x.feed(.4,wave);x.feed(.01,base,zero,[NaN,0,1]);}],
 ['stale candidate',x=>{x.feed(.7,wave);x.jump(1000);}],
 ['short repeated taps',x=>{x.tap('blue');x.tap('red');}],
]){
 const x=scenario();x.feed(.3);stimulus(x);x.feed(.7);assert.equal(x.s.mode,'mouse',label);assert.deepEqual(x.actions,[],label);
}
for(const [label,env] of [['disconnected',{...ready,ready:false}],['game',{...ready,home:false}],['hidden',{...ready,visible:false}],['existing remote',{...ready,remote:true}]]){
 const x=scenario(env);x.wake();assert.equal(x.s.mode,'mouse',label);assert.equal(x.activate(),false,label);assert.deepEqual(x.actions,[]);
}
// Manual fallback, state reset, ownership, and no delayed tap from pre-arm.
{
 const x=scenario();assert(x.activate());assert.equal(x.s.mode,'ball');x.feed(.012);x.tap('blue');assert.deepEqual(x.actions,[],'pre-arm tap must be discarded even if classifier emits it after ready');
 x.feed(.5);x.tap('blue');assert.deepEqual(x.actions,['select']);x.mouse('keyboard');assert.equal(x.s.mode,'mouse');x.feed(.7,base,[0,0,-2]);assert.deepEqual(x.actions,['select']);x.wake();assert.equal(x.s.mode,'ball');
 x.feed(.6);x.env({...ready,home:false});assert.equal(x.s.mode,'ball','normal game route suspends session');x.tap('red');x.feed(.7,base,[0,0,-2]);x.wake();assert.deepEqual(x.actions,['select']);
 x.env(ready);x.feed(.6);assert.deepEqual(x.actions,['select']);x.tap('red');assert.deepEqual(x.actions,['select','back'],'return rearmed with clean queue');
 x.env({...ready,ready:false});assert.equal(x.s.mode,'mouse');x.env(ready);x.feed(.8);assert.equal(x.s.mode,'mouse','reconnect must opt in again');
}
for(const [reason,stop] of [
 ['hidden',x=>x.env({...ready,visible:false})],['remote',x=>x.env({...ready,remote:true})],
 ['stale',x=>x.jump(851)],['signalLost',x=>x.feed(.01,[NaN,0,9.81])],
 ['signalLost',x=>x.feed(.01,base,zero,[0,0,0])],['flight',x=>x.feed(.15,[0,0,0])],
]){
 const x=scenario();x.activate();x.feed(.5);stop(x);assert.equal(x.s.mode,'mouse',reason);assert.equal(x.s.reason,reason);assert.deepEqual(x.actions,[]);
}
// Delayed select is discarded on takeover immediately before it would emit.
{
 const x=scenario();x.activate();x.feed(.5);x.feed(.008,[0,-40,9.81]);x.feed(.12);x.mouse('mouse');x.feed(.5);assert.deepEqual(x.actions,[]);
 x.activate();x.feed(.5);assert.deepEqual(x.actions,[]);x.tap('blue');assert.deepEqual(x.actions,['select']);
}
// Replayed physical prototype traces. Each recorded shake segment has its
// actual preceding/trailing quiet period, no synthetic padding.
const fixtures=filename=>JSON.parse(zlib.gunzipSync(fs.readFileSync(path.join(__dirname,'fixtures',filename)))).captures;
const rows=fixtures('prototype-round3-replay.json.gz'),repeat=fixtures('prototype-sensitive-validation.json.gz'),movement=fixtures('prototype-flight-movement.json.gz');
let positive=0,negative=0,sampleCount=0;
for(const profile of [null,Cal.fit(records)]){
 function replay(data,accelStart=0){
  const w=new WakeGesture(ShakeDetector);let hits=0;
  for(const r of data){const a=Cal.correct(r.slice(accelStart,accelStart+3),profile);if(w.push(a,r.slice(3,6),dt,up)?.wake)hits++;sampleCount++;}return hits;
 }
 const shake=rows.find(c=>c.id==='shake').rows;
 for(const [start,end] of [[0,2.855],[2.62,4.618],[4.439,7.366]]){assert.equal(replay(shake.slice(Math.ceil(start*800),Math.floor(end*800))),1,'physical shake segment '+start);positive++;}
 for(const c of [...rows.filter(c=>c.id!=='shake'),...repeat]){assert.equal(replay(c.rows),0,'false wake: '+c.id);negative++;}
 // Extended fixture first 3 columns are uncorrected acceleration, and the
 // next 3 are gyro; verify movement/flight recordings separately.
 for(const c of movement){assert.equal(replay(c.rows),0,'false wake movement: '+c.id);negative++;}
}
console.log('V3 synthetic: wake+settle, frame cadence, rapid impacts, ordinary handling, twist, noise, flight, stale, invalid data, disconnected/game/hidden/remote gates, mode takeover, delayed-tap clearing, return rearm, both taps/directions passed.');
console.log('V3 physical-recording replay: '+positive+'/'+positive+' shake segments recognized (3 captures × 2 calibration settings), 0 false wakes across '+negative+' negative replay cases; '+sampleCount+' samples replayed. No live hardware.');

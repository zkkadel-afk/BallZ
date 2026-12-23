/* Button navigation uses actual shared detectors, never game/connection changes. */
const assert=require('node:assert/strict'),fs=require('node:fs'),z=require('node:zlib'),path=require('node:path');
const {ConsoleInput,attachRemoteButtons}=require('../dist/console-controls/motion-menu-core.js');
const {MotionInput}=require('../dist/release/worldtour-1/internet-engine.js');
const {ImpactDetector,ShakeDetector}=require('../dist/release/worldtour-1/motion-events.js');
const {RemoteMotion}=require('../dist/release/worldtour-1/remote-motion.js');
const input=()=>new MotionInput({Impact:ImpactDetector,Shake:ShakeDetector});
const dt=1/800,G=9.81,base=[0,0,G],zero=[0,0,0],up=[0,0,1],env={home:true,ready:true,visible:true,remote:false};
const shake=t=>[4*G*Math.sin(t*2*Math.PI*5),0,G];
const unit=a=>a.map(v=>v/Math.hypot(...a));
function setup(a=base,activation=true,u=unit(a)){
 let now=0,n=0;const s=new ConsoleInput(input(),ShakeDetector,{buttons:true}),actions=[];
 s.environment(env,now);if(activation)s.activate(now);
 const frame=()=>{const r=s.frame(now);if(r.action)actions.push(r.action);return r};
 function feed(sec,av=a,gv=zero,uv=u,cadence=19){for(let k=0;k<Math.round(sec/dt);k++){now+=dt*1000;s.push(typeof av==='function'?av(k*dt):av,typeof gv==='function'?gv(k*dt):gv,dt,uv,now);if(++n%cadence===0)frame();}frame();}
 function tap(color){const a1=[...a];a1[1]+=(color==='red'?1:-1)*4*G;feed(.008,a1);feed(.62);}
 function toss(){feed(.07,u.map(x=>2.8*G*x));feed(.27,zero);assert(!actions.includes('back'),'never navigate midair');feed(.014,u.map(x=>5*G*x));feed(.55);}
 function doShake(){feed(.85,shake);feed(.65);}
 feed(.45);
 return {s,actions,feed,tap,toss,doShake,frame,env:e=>s.environment(e,now),jump:ms=>{now+=ms;return frame()}};
}
for(const cadence of [1,16,87,500]){
 const t=setup(base,false);
 t.feed(.85,shake,zero,up,cadence);t.feed(.60,base,zero,up,cadence);
 assert.equal(t.s.mode,'ball');assert.deepEqual(t.actions,[],'first shake activates without selecting');
 t.tap('blue');t.tap('red');t.tap('blue');assert.deepEqual(t.actions,['left','right','left']);
 t.doShake();assert.deepEqual(t.actions,['left','right','left','menu']);
 t.toss();assert.deepEqual(t.actions,['left','right','left','menu','back']);assert.equal(t.s.mode,'ball');
 t.tap('red');assert.equal(t.actions.at(-1),'right','rearmed after catch');
}
for(const [label,replay] of [
 ['rotation',t=>t.feed(1.2,base,[0,0,3])],
 ['side tilt',t=>t.feed(1.3,[-G*.5,0,G*.866],[0,0,0])],
 ['brief low g',t=>t.feed(.045,zero)],
 ['handling',t=>t.feed(1,t=>[Math.sin(t*3)*6,0,G],[.2,.2,.2])],
 ['fast impact train',t=>t.feed(.95,t=>{const i=Math.floor(t/.055);return [0,t-i*.055<.006?(i%2?1:-1)*18*G:0,G]})],
]){const t=setup();replay(t);t.feed(.9);assert(!t.actions.includes('menu')&&!t.actions.includes('back'),label+' false select/back '+t.actions);if(label!=='fast impact train')assert.deepEqual(t.actions,[],label);}
for(const [name,stimulus] of [['drop',t=>t.feed(.3,zero)],['invalid',t=>t.feed(.02,[NaN,0,0])],['no catch',t=>{t.feed(.07,[0,0,2.8*G]);t.feed(.25,zero);t.feed(2.2)}]]){const t=setup();stimulus(t);assert.equal(t.s.mode,'mouse',name);assert.deepEqual(t.actions,[],name);}
{
 const t=setup();t.feed(.07,[0,0,2.8*G]);t.feed(.17,zero);t.env({...env,home:false});t.feed(.014,[0,0,5*G]);t.feed(.6);t.env(env);t.feed(.6);assert.deepEqual(t.actions,[],'route cancels flight command');
}
// All detectable intentional menu tosses have identical effect. Vary
// launch force, flight duration, spin axis and catch force without a cap.
for(const [label,launch,air,gyro,catchG] of [
 ['gentle',[0,0,1.22*G],.075,[0,0,0],1.24],
 ['ordinary',[0,0,2.8*G],.27,[4,8,2],5],
 ['long',[0,0,3*G],.9,[7,0,-12],4],
 ['strong',[0,12*G,3*G],2.25,[0,18,9],22],
 ['sideways',[2*G,0,G],.30,[-6,8,-14],3]
]){
 const t=setup();t.feed(.045,launch);t.feed(air,zero,gyro);
 assert.deepEqual(t.actions,[],label+' must not navigate in the air');
 assert.equal(t.s.mode,'ball',label+' must retain the menu session');
 t.feed(.018,[0,0,catchG*G]);t.feed(.65);
 assert.deepEqual(t.actions,['back'],label+' must count exactly once');
 t.feed(.65);assert.deepEqual(t.actions,['back'],label+' must not repeat on hold');
 t.tap('blue');assert.deepEqual(t.actions,['back','left'],label+' must rearm after catch');
}
// Physical recordings: capture-specific quiet gravity gives an independent grip.
const captures=name=>JSON.parse(z.gunzipSync(fs.readFileSync(path.join(__dirname,'fixtures',name+'.json.gz')))).captures;
for(const c of captures('prototype-round3-replay').filter(c=>['lightBlue','lightRed','blue','red','shake','quiet','double','groove','lightGroove'].includes(c.id))){
 const a=c.rows.slice(0,200).reduce((v,r)=>v.map((s,k)=>s+r[k]/200),[0,0,0]),t=setup(a);
 for(const row of c.rows)t.feed(dt,row.slice(0,3),row.slice(3,6),unit(a));t.feed(.85,a);
 console.log(c.id,t.actions);
 if(c.id==='lightBlue')assert(t.actions.includes('left'));
 if(c.id==='lightRed')assert(t.actions.includes('right'));
 if(c.id==='shake')assert(t.actions.includes('menu'));
 if(c.id!=='shake')assert(!t.actions.includes('menu')&&!t.actions.includes('back'),c.id);
 if(['groove','lightGroove'].includes(c.id))assert(t.actions.includes('select'),'green groove selects: '+c.id);
 if(c.id==='shake')assert(t.actions.every(x=>x==='menu'),'shake must not browse');
}
const physicalShake=captures('prototype-round3-replay').find(c=>c.id==='shake').rows;
for(const [start,end] of [[0,2.855],[2.62,4.618],[4.439,7.366]]){
 const rows=physicalShake.slice(Math.ceil(start*800),Math.floor(end*800)),a=rows.slice(0,64).reduce((v,r)=>v.map((q,k)=>q+r[k]/64),[0,0,0]),t=setup(a);
 for(const row of rows)t.feed(dt,row.slice(0,3),row.slice(3,6),unit(a));t.feed(.55,a);
 assert.deepEqual(t.actions,['menu'],'individual recorded shake at '+start);
}
for(const c of captures('prototype-flight-movement').filter(c=>['flight','airtime','catch','roll','lift','slide','discovery'].includes(c.id))){
 const a=c.rows.slice(0,50).reduce((v,r)=>v.map((s,k)=>s+r[k]/50),[0,0,0]),t=setup(a);
 for(const row of c.rows)t.feed(dt,row.slice(0,3),row.slice(3,6),unit(a));t.feed(.9,a);
 console.log(c.id,t.actions,t.s.mode,t.s.reason);
 if(['flight','airtime','catch'].includes(c.id)){assert.deepEqual(t.actions,['back','back','back']);assert.equal(t.s.mode,'ball');}else assert(!t.actions.includes('back')&&!t.actions.includes('menu'),c.id);
}
{
 const m=new RemoteMotion(),events=[];attachRemoteButtons(m,input(),ShakeDetector);m.arm();
 function feed(sec,a=base,g=zero){for(let i=0;i<Math.round(sec/dt);i++){m.push(typeof a==='function'?a(i*dt):a,g);events.push(...m.drain().events);}}
 feed(1.2);assert(events.includes('aligned'));events.length=0;feed(.008,[0,-4*G,G]);feed(.65);feed(.008,[0,4*G,G]);feed(.65);feed(.85,shake);feed(.65);feed(.07,[0,0,2.8*G]);feed(.25,zero);assert(!events.includes('back'));feed(.02,[0,0,5*G]);feed(.5);assert.deepEqual(events,['left','right','menu','back']);
 m.setMode('mouse');feed(1.3);events.length=0;feed(.008,[0,-4*G,G]);feed(.85);assert(events.includes('select'),'air mouse retains original blue select');
}
console.log('Button-style navigation passed: wake, left/right taps, shake menu, catch-to-back, shutdown, route isolation and Air Mouse regression.');

for(const cadence of [1,16,87,500]){
 const t=setup();t.feed(.7,x=>[1.2*G*Math.sin(x*2*Math.PI*5),0,G],zero,up,cadence);t.feed(.65,base,zero,up,cadence);
 assert.deepEqual(t.actions,['menu'],'gentle wrist shake at each frame cadence');
}
{
 const t=setup();t.feed(.8,x=>[.55*G*Math.sin(x*2*Math.PI*5),0,G]);t.feed(.65);
 assert.deepEqual(t.actions,[],'ordinary minor movements not selections');
 t.feed(.5);t.feed(.70,x=>[1.2*G*Math.sin(x*2*Math.PI*5),0,G]);t.feed(.65);
 assert.deepEqual(t.actions,['menu'],'sub-shared-threshold controlled shake');
 t.tap('blue');t.tap('red');assert.deepEqual(t.actions,['menu','left','right']);
}
console.log('Gentler 1.2g menu shake accepted; minor movement, color taps and one menu action per gesture preserved.');

// More sensitive select: 0.8g alternating acceleration, less than a second.
for(const cadence of [1,16,87,500]){
 const t=setup();t.feed(.55,x=>[.8*G*Math.sin(x*2*Math.PI*5),0,G],zero,up,cadence);t.feed(.45,base,zero,up,cadence);
 assert.deepEqual(t.actions,['menu'],'light, short shake at each frame cadence');
 t.feed(.65);assert.deepEqual(t.actions,['menu'],'no repeated confirmation from the release tail');
}
console.log('0.8g short wrist shake accepted without increasing false selections.');

// Distinct taps should not need a second of silence. Navigation remains
// responsive even when multiple packets arrive before a browser frame.
for(const cadence of [1,16,87,500]){
 const t=setup();
 const pulses=[{at:0,color:1,force:3.5},{at:.13,color:1,force:14},{at:.26,color:1,force:22},{at:.39,color:-1,force:5}];
 t.feed(.55,i=>{const p=pulses.find(p=>i>=p.at&&i<p.at+.008);return [0,p?p.color*p.force*G:0,G]},zero,up,cadence);
 t.feed(.2,base,zero,up,cadence);
 for(let i=0;i<6;i++)t.frame();
 assert.deepEqual(t.actions,['right','right','right','left'],'rapid mixed-strength navigation cadence '+cadence);
}
{
 const t=setup();
 t.feed(.22,i=>[0,i<.008?18*G:i<.025?-5*G:i<.04?3*G:0,G],zero);
 t.feed(.3);
 assert.deepEqual(t.actions,['right'],'hard tap and ringing count only once');
}
console.log('Rapid 130ms taps, firm/soft taps, single-hit rebound and slow-frame FIFO passed.');

// A real tap can briefly ring below .35g just as the impact classifier
// finishes its 18-sample confirmation. That is not a toss; longer low-g
// evidence must still veto the same queued tap.
for(const cadence of [1,16,87,500]){
 const tap=[0,4*G,G],short=setup(),long=setup();
 for(const [t,low] of [[short,.010],[long,.055]]){
  t.feed(.008,tap,zero,up,cadence);
  t.feed(.012,base,zero,up,cadence);
  t.feed(low,zero,zero,up,cadence);
  t.feed(.45,base,zero,up,cadence);
  for(let i=0;i<6;i++)t.frame();
 }
 assert.deepEqual(short.actions,['right'],'brief low-g rebound still delivers red tap '+cadence);
 assert.deepEqual(long.actions,[],'sustained low-g still discards pending tap '+cadence);
}
console.log('Red tap survives brief low-g rebound; sustained low-g still vetoes navigation.');

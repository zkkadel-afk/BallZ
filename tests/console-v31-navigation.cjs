/* Console-only natural navigation and physical-recording negative controls.
   These are synthetic orientation/gyro tests, not live Ball2 acceptance. */
const assert=require('node:assert/strict'),fs=require('node:fs'),zlib=require('node:zlib'),path=require('node:path');
const {ConsoleInput}=require('../dist/console-controls/motion-menu-core.js');
const {MotionInput}=require('../dist/internet-engine.js');
const {ImpactDetector,ShakeDetector}=require('../dist/motion-events.js');
const Cal=require('../dist/calibration-profile.js');
const dt=1/800,G=9.81,zero=[0,0,0],up=[0,0,1],base=[0,0,G],env={home:true,ready:true,visible:true,remote:false};
const unit=a=>a.map(x=>x/Math.hypot(...a));
function setup(grip=base){
 const s=new ConsoleInput(new MotionInput({Impact:ImpactDetector,Shake:ShakeDetector}),ShakeDetector),actions=[];let now=0,n=0;
 s.environment(env,now);assert(s.activate(now));
 function drain(){const r=s.frame(now);if(r.action)actions.push(r.action);return r;}
 function feed(sec,a=grip,g=zero,u=unit(grip),cadence=16){
  for(let i=0;i<Math.round(sec/dt);i++){now+=dt*1000;s.push(typeof a==='function'?a(i*dt):a,typeof g==='function'?g(i*dt):g,dt,typeof u==='function'?u(i*dt):u,now);if(++n%cadence===0)drain();}
  drain();
 }
 function tap(color){const a=[...grip];a[1]+=(color==='red'?1:-1)*4*G;feed(.008,a);feed(.9);}
 feed(.45);return {s,feed,actions,tap,drain};
}
const angle=degrees=>degrees*Math.PI/180;
const tilt=th=>[-Math.sin(th)*G,0,Math.cos(th)*G];
const pitch=th=>[0,Math.sin(th)*G,Math.cos(th)*G];
for(const cadence of [1,16,87,500]){
 const t=setup(),{feed,actions}=t;
 // A natural 38 degree, slower dial turn (far less than V3's old 60°).
 feed(1.3,base,[0,0,-.52],up,cadence);assert.deepEqual(actions,['right']);
 feed(.75);feed(.8,base,[0,0,.85],up,cadence);assert.deepEqual(actions,['right','left']);feed(.75);
 // Deliberate tilt and return to center. A held tilt cannot auto-repeat.
 const target=angle(24),dur=.35;
 feed(dur,t=>tilt(target*t/dur),[0,target/dur,0],t=>unit(tilt(target*t/dur)),cadence);
 feed(2,tilt(target),zero,unit(tilt(target)),cadence);assert.deepEqual(actions,['right','left','right']);
 feed(dur,t=>tilt(target*(1-t/dur)),[0,-target/dur,0],t=>unit(tilt(target*(1-t/dur))),cadence);
 feed(.6);assert.deepEqual(actions,['right','left','right'],'centering does not trigger left');
 feed(dur,t=>tilt(-target*t/dur),[0,-target/dur,0],t=>unit(tilt(-target*t/dur)),cadence);
 feed(.5,tilt(-target),zero,unit(tilt(-target)),cadence);assert.deepEqual(actions,['right','left','right','left']);
 feed(dur,t=>tilt(-target*(1-t/dur)),[0,target/dur,0],t=>unit(tilt(-target*(1-t/dur))),cadence);feed(.65);
 t.tap('blue');feed(.6);t.tap('red');assert.deepEqual(actions,['right','left','right','left','select','back']);
}
for(const u of [[0,0,1],[0,0,-1],[1,0,0],[0,1,0],[.6,0,.8]]){
 const a=u.map(v=>v*G),t=setup(a);t.feed(.65,a,u.map(v=>-1.1*v),u);assert.deepEqual(t.actions,['right'],'direction for grip '+u);t.feed(.8);t.feed(.65,a,u.map(v=>1.1*v),u);assert.deepEqual(t.actions,['right','left']);
}
{
 const t=setup(); // Intentional yaw still works even when aligned quaternion is imperfect.
 t.feed(.8,base,[0,0,-1],[.95,0,.312]);assert.deepEqual(t.actions,['right']);
 t.feed(.8);t.feed(.8,base,[1,.5,1],up);assert.deepEqual(t.actions,['right','left'],'mixed-axis twist');
}
for(const [label,run] of [
 ['small handling jitter',t=>t.feed(3,i=>tilt(angle(7)*Math.sin(i*8)),i=>[0,.2*Math.cos(i*8),.12])],
 ['forward/back tipping',t=>{t.feed(.5,i=>pitch(angle(30)*i/.5),[-1,0,0]);t.feed(1,pitch(angle(30)),zero);t.feed(.5,i=>pitch(angle(30)*(1-i/.5)),[1,0,0]);}],
 ['tiny dial turn',t=>{t.feed(.25,base,[0,0,-.5]);t.feed(.65);}],
 ['fast spin',t=>t.feed(.5,base,[0,0,17])],
 ['active shake',t=>{t.feed(.85,i=>[4*G*Math.sin(2*Math.PI*5*i),0,G],i=>[0,0,Math.sin(i*31)]);t.feed(.65);}],
 ['translation impact',t=>{t.feed(.008,[20*G,0,G],[0,0,3]);t.feed(.65);}],
 ['off-axis pitch rotation',t=>t.feed(.95,base,[2,0,0])],
]){
 const t=setup();run(t);t.feed(.5);assert.deepEqual(t.actions,[],label);
}
const records=JSON.parse(zlib.gunzipSync(fs.readFileSync(path.join(__dirname,'fixtures','prototype-round3-replay.json.gz')))).captures;
for(const c of records.filter(r=>['lightBlue','lightRed','red','blue','groove','lightGroove','shake','double','quiet'].includes(r.id))){
 const a=c.rows.slice(0,200).reduce((v,r)=>v.map((s,k)=>s+r[k]/200),[0,0,0]);const t=setup(a);
 for(const row of c.rows)t.feed(dt,row.slice(0,3),row.slice(3,6),unit(a),16);
 t.feed(.75,a);assert(!t.actions.some(x=>x==='left'||x==='right'),c.id+' accidental browse: '+t.actions);
 if(c.id==='lightBlue')assert(t.actions.includes('select'),c.id+' did not confirm');
 if(c.id==='lightRed')assert(t.actions.includes('back'),c.id+' did not go back');
}
console.log('V3.1 natural navigation: gentler slow/mixed-axis twist, five grips, imperfect calibrated axis, held side tilt with neutral rearm, no pitch/jitter/fast-spin or impact browse, real archived tap/shake negative controls passed.');
// Real runtime RemoteMotion instance, not a stub; assist does not change
// its air mouse, tap routing, or forward/back scroll behavior.
{
 const {RemoteMotion}=require('../dist/remote-motion.js'),{attachRemoteSteering}=require('../dist/console-controls/motion-menu-core.js');
 const m=new RemoteMotion(),events=[];let scroll=0;
 assert(attachRemoteSteering(m));assert.equal(attachRemoteSteering(m),false);
 m.arm();
 function feed(sec,a=base,g=zero){for(let i=0;i<Math.round(sec/dt);i++){m.push(typeof a==='function'?a(i*dt):a,typeof g==='function'?g(i*dt):g);const r=m.drain();events.push(...r.events);scroll+=r.scroll;}}
 feed(1.3);assert(events.includes('aligned'));events.length=0;
 const target=angle(24),dur=.25;
 // Quick steering and immediately centering, not an artificially held pose.
 feed(dur,t=>tilt(target*t/dur),[0,target/dur,0]);
 feed(dur,t=>tilt(target*(1-t/dur)),[0,-target/dur,0]);feed(.75);
 assert.deepEqual(events,['right'],'standalone quick right steering');
 feed(dur,t=>tilt(-target*t/dur),[0,-target/dur,0]);
 feed(dur,t=>tilt(-target*(1-t/dur)),[0,target/dur,0]);feed(.8);
 assert.deepEqual(events,['right','left'],'standalone quick left steering');
 scroll=0;feed(.5,base,[-2,0,0]);assert(scroll>100,'original forward scroll preserved');assert.deepEqual(events,['right','left']);
 feed(.9);feed(.008,[0,-4*G,G]);feed(.95);assert.deepEqual(events,['right','left','select'],'original blue tap preserved');
 m.reverseX=true;feed(.8);feed(dur,t=>tilt(target*t/dur),[0,target/dur,0]);feed(dur,t=>tilt(target*(1-t/dur)),[0,-target/dur,0]);feed(.8);assert.equal(events.at(-1),'left','reverse steering setting honored');
 m.setMode('mouse');feed(1.3);events.length=0;feed(.45,tilt(target));assert(!events.includes('right')&&!events.includes('left'),'air mouse unaffected');
}
console.log('Standalone Remote assist: quick steering both directions, center rearm, no extra commands, original forward scroll, blue tap, reverse setting, and air mouse isolation passed.');

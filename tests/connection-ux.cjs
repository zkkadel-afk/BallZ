const assert = require('node:assert/strict');
const ux = require('../dist/console-controls/connection-ux.js');
const { describe } = ux;
assert.equal(ux.failureMoment({}),null);
for(const stage of ['bluetooth','setup','stream','header','samples']){
 const retry=ux.failureMoment({lastFailure:{stage}});
 assert.equal(retry.kind,'retry');assert.equal(retry.action,'Try again');assert(!/wake|asleep/i.test(retry.detail));
 if(stage==='header'){assert.match(retry.detail,/motion startup/);assert(!/format|unsupported|incompatible/i.test(retry.detail));}
 if(stage==='stream')assert.match(retry.detail,/no motion/);
}

const state = overrides => describe({
  supported: true,
  phase: 'disconnected',
  remembered: false,
  nativeDetail: '',
  nativeAction: 'Connect ball',
  owner: 'mouse',
  ...overrides,
});

// Connection labels must follow the authoritative phase, not text from a
// previous render, permission availability, or whether a ball is remembered.
for (const phase of ['disconnected', 'error']) {
  for (const remembered of [false, true]) {
    const current = state({ phase, remembered, nativeDetail: 'Ball connected' });
    assert.equal(current.phase, phase);
    assert.equal(current.supported, true);
    assert.equal(current.remembered, remembered);
    assert.equal(current.ready, false);
    assert.equal(current.action, 'Connect ball');

    // Even if a stale native button is exposed, unsupported browsers browse
    // the arcade rather than advertising a Bluetooth action they cannot take.
    const unsupported = state({ supported: false, phase, remembered });
    assert.equal(unsupported.supported, false);
    assert.equal(unsupported.ready, false);
    assert.equal(unsupported.action, null);
  }
}

for (const phase of ['connecting', 'reconnecting']) {
  for (const remembered of [false, true]) {
    const current = state({ phase, remembered, nativeAction: 'Cancel' });
    assert.equal(current.phase, phase);
    assert.equal(current.ready, false);
    assert.equal(current.action, 'Cancel');
    assert.equal(typeof current.title, 'string');
    assert(current.title.trim().length > 0);
  }
}

// Timed-out native operations must surface a real recovery action.
const timedOut=state({remembered:true,nativeDetail:'Connection timed out · wake your ball and select it again in Bluetooth'});
assert.equal(timedOut.title,'Ball not found');
assert.equal(timedOut.action,'Connect ball');
assert.match(timedOut.detail,/select your ball again/i);
const listening=state({remembered:true,nativeDetail:'Listening for your saved ball to wake · reconnect anytime'});
assert.equal(listening.title,'Looking nearby');
assert.equal(listening.action,'Connect ball');
assert.match(listening.detail,/connect when it’s detected/i);
const choose=state({remembered:true,nativeDetail:'Multiple Ball2s available · choose which ball to connect'});
assert.equal(choose.title,'Choose your ball');
assert.equal(choose.action,'Choose ball');
// Calibration is a real phase; even an authorized or remembered device is
// not ready before the native engine says so. Never turn alignment into a
// second Connect action or falsely announce that it has finished.
const aligning = state({
  phase: 'calibrating', remembered: true, nativeAction: 'Disconnect',
  nativeDetail: 'Blue side up!',
});
assert.equal(aligning.phase, 'calibrating');
assert.equal(aligning.ready, false);
assert.equal(aligning.action, null);

const connectedMouse = state({ phase: 'ready', remembered: true, nativeAction: 'Disconnect', owner: 'mouse' });
const connectedBall = state({ phase: 'ready', remembered: true, nativeAction: 'Disconnect', owner: 'ball' });
for (const current of [connectedMouse, connectedBall]) {
  assert.equal(current.ready, true);
  assert.equal(current.phase, 'ready');
  assert.equal(current.action, 'Disconnect');
  assert.equal(current.remembered, true);
  assert.equal(typeof current.title, 'string');
  assert(current.title.trim().length > 0);
}
assert.equal(connectedMouse.owner, 'mouse', 'Bluetooth connection does not itself activate ball navigation');
assert.equal(connectedBall.owner, 'ball', 'Ball control ownership remains distinct from readiness');

// Losing the stream must clear readiness even if the last known menu owner
// was the ball. UI code may not confuse remembered ownership with fresh input.
const interrupted = state({ phase: 'reconnecting', remembered: true, owner: 'ball', nativeAction: 'Cancel' });
assert.equal(interrupted.ready, false);
assert.equal(interrupted.action, 'Cancel');
assert.equal(interrupted.owner, 'mouse');

// On refresh, the native engine can still be asynchronously checking saved
// permissions while its actual phase is disconnected. Show that search without
// claiming the ball is ready, then let the real phase take precedence.
const rememberedIdle = state({ remembered: true });
const browserLimited=state({remembered:true,nativeDetail:'Ball remembered · browser cannot restore Bluetooth permission after refresh'});
assert(browserLimited.detail.includes('browser requires Bluetooth selection again after refresh'));
const restoring = state({ remembered: true, restoring: true });
assert.equal(restoring.restoring, true);
assert.equal(restoring.ready, false);
assert.equal(restoring.action, 'Connect ball');
assert.notEqual(restoring.title, rememberedIdle.title);
assert.equal(state({ phase: 'ready', remembered: true, restoring: true }).restoring, false);

// A visible connection sequence tracks actual native phases, not fake time.
// Remembered startup stays on the same screen through passive polling and
// permission recovery, and the recovery hint appears at five seconds.
const starting=state({remembered:true,restoring:true});
assert.equal(ux.startupMoment(starting,'',4999).detail,'Keep your ball close.');
assert.match(ux.startupMoment(starting,'',5000).detail,/wake it up/);
assert.equal(ux.startupMoment(listening,'Listening for your saved ball nearby',12000).kind,'search');
assert.equal(ux.startupMoment(browserLimited,'browser cannot restore Bluetooth permission after refresh',5000).action,'Connect ball');
assert.equal(ux.startupMoment(aligning,'',5000),null);
assert.equal(ux.startupMoment(connectedBall,'',5000),null);
assert.equal(ux.momentFor(state({remembered:true,restoring:true})).title,'Finding your Ball2');
assert.equal(ux.momentFor(state({phase:'reconnecting',remembered:true})).title,'Connecting your ball');
assert.equal(ux.momentFor(state({phase:'connecting'}),'Waiting for precision stream…').title,'Ball found');
assert.equal(ux.momentFor(state({phase:'calibrating'})).kind,'align');
assert.equal(ux.momentFor(state({phase:'ready',owner:'ball'})).kind,'success');
assert.equal(ux.momentFor(state({supported:false})),null);
// Presentation follows the actual quiet-window pose gate, not merely the
// sample count. No fake 99% bar while the blue side is not up.
{
 const base={sampleCount:500,lastSampleAt:1000,now:1100,targetSamples:400};
 const wrong=ux.alignmentCoachView({...base,acceleration:[0,0,9.81],stationary:{n:399,a:[0,0,399*9.81]}});
 assert.equal(wrong.state,'pose');assert.equal(wrong.progress,null);assert.equal(wrong.message,'','headline is the only pose instruction');assert.equal(wrong.accepted,false);
 const right=ux.alignmentCoachView({...base,acceleration:[0,9.81,0],stationary:{n:300,a:[0,300*9.81,0]}});
 assert.equal(right.state,'holding');assert.equal(right.progress,75);assert.match(right.title,/blue side up/i);
 // A 27° tilt used to be rejected. Show green immediately, without inventing progress.
 const relaxed=[0,9.81*Math.sqrt(1-.45**2),9.81*.45];
 const early=ux.alignmentCoachView({...base,acceleration:relaxed,reading:true});
 assert.equal(early.accepted,true);assert.equal(early.progress,null);assert.equal(early.seconds,null);
 assert.equal(ux.alignmentCoachView({...base,acceleration:[0,9.81*.8,9.81*.6]}).accepted,false);
 assert.equal(ux.alignmentCoachView({...base,acceleration:[0,-9.81,0]}).accepted,false,'red up is not blue up');
 const startup={...base,targetSamples:2800,acceleration:[0,9.81,0]};
 const atTwo=ux.alignmentCoachView({...startup,stationary:{n:1600,a:[0,1600*9.81,0]}});
 assert.equal(atTwo.state,'holding');assert.equal(atTwo.progress,57);assert.equal(atTwo.seconds,2);
 const nearly=ux.alignmentCoachView({...startup,stationary:{n:2400,a:[0,2400*9.81,0]}});
 assert.equal(nearly.state,'confirming');assert.equal(nearly.progress,85);assert.equal(nearly.message,'Perfect!');
 assert.equal(ux.alignmentCoachView({...startup,stationary:null}).progress,null,'motion resets the visual ring');
 const tilt=ux.alignmentCoachView({...base,tiltOnly:true,stationary:{n:300,a:[0,300*9.81,0]}});
 assert.equal(tilt.mode,'tilt');assert.equal(tilt.progress,75);
 assert.equal(ux.alignmentCoachView({...base,acceleration:[0,9.81,0]}).state,'moving');
 assert.equal(ux.alignmentCoachView({...base,now:2500}).state,'waiting');
 // DOM renderer hides progress on the wrong pose rather than leaving a
 // full-looking bar; it reveals the same bar when fresh samples qualify.
 const nodes=Object.fromEntries(['calibration','bzAlignmentTitle','bzAlignmentInstruction','calProgress','bzAlignmentProgress','tiltOnly'].map(id=>[id,{dataset:{},textContent:'',hidden:false,value:0}]));
 const doc={getElementById:id=>nodes[id]};
 ux.renderAlignmentCoach(doc,wrong);assert(nodes.bzAlignmentProgress.hidden);assert.equal(nodes.calProgress.textContent,'');assert.equal(nodes.calibration.dataset.alignmentAccepted,'false');
 ux.renderAlignmentCoach(doc,early);assert(nodes.bzAlignmentProgress.hidden);assert.equal(nodes.calibration.dataset.alignmentAccepted,'true');
 ux.renderAlignmentCoach(doc,right);assert(nodes.tiltOnly.hidden);assert(!nodes.bzAlignmentProgress.hidden);assert.equal(nodes.bzAlignmentProgress.value,75);
 ux.renderAlignmentCoach(doc,tilt);assert(nodes.tiltOnly.hidden);assert.equal(nodes.bzAlignmentTitle.textContent,'Hold still');
}
// Before native calibration, use measured gravity and real relative turns,
// not the uncalibrated gyro drift accumulated in the native quaternion.
{
 const model=require('../dist/console-controls/living-ball.js');
 for(const size of [72,224]){
  const points=model.sphere(size),surface=model.previewSurface(size);
  const old=new Uint8ClampedArray(size*size*4),next=new Uint8ClampedArray(size*size*4);
  for(const axis of [[0,1,0],[.8,.6,0],[0,.6,.8]]){
   model.paint(old,points,axis);surface.draw(next,axis);
   for(let i=0;i<old.length;i++)assert(Math.abs(old[i]-next[i])<=1,'same crisp sphere colors and shading');
  }
 }
 const viewer=ux.createAlignmentPreview(model),near=(a,b,tol=.006)=>Math.abs(a-b)<tol;
 const base={quaternion:[1,0,0,0],acceleration:[0,9.81,0],sampleCount:50,lastSampleAt:1000,now:1000};
 assert.equal(viewer.sample({...base,sampleCount:0}),null);
 assert.equal(viewer.sample({...base,acceleration:[0,3,0]}),null,'wait for plausible initial gravity');
 const a=viewer.sample(base);assert(near(a[1],1));assert(near(Math.hypot(...a),1));
 // Simulate an entire physical revolution, including the formerly mirrored
 // second half. Use native wxyz and sign changes like the actual stream.
 const rad=d=>d*Math.PI/180, rz=d=>[Math.cos(rad(d)/2),0,0,Math.sin(rad(d)/2)];
 let last=a,travel=0,t=1000;
 for(let d=6;d<=360;d+=6){
  t+=17;let q=rz(d);if(d>180)q=q.map(v=>-v);
  const now=viewer.sample({...base,quaternion:q,acceleration:[0,0,30],now:t,lastSampleAt:t,sampleCount:50+d});
  const turn=Math.atan2(last[0]*now[1]-last[1]*now[0],last[0]*now[0]+last[1]*now[1]);
  assert(turn>0,'full turn must never reverse at 180°');travel+=turn;last=now;
 }
 assert(travel>6.1&&travel<6.3,'one full unmirrored spin');
 for(let j=0;j<20;j++){t+=17;last=viewer.sample({...base,quaternion:[-1,0,0,0],now:t,lastSampleAt:t,sampleCount:411+j});}
 assert(near(last[1],1),'settles back to original pose');
 // Accelerometer jitter after seed is no longer painted, and tiny native
 // quaternion noise cannot shake a stationary sphere.
 const still=last;
 for(let j=0;j<60;j++){t+=17;const k=j%2?1:-1;last=viewer.sample({...base,quaternion:rz(.03*k),acceleration:[.35*k,9.81,-.3*k],now:t,lastSampleAt:t,sampleCount:440+j});}
 assert.deepEqual(last,still);
 assert.equal(viewer.sample({...base,now:t+2000,lastSampleAt:t}),null,'stale motion is never advertised');
 viewer.reset();
 const side=viewer.sample({...base,acceleration:[0,0,9.81]});assert(near(side[1],0)&&side[0]>.99,'side-on initial camera');
 viewer.reset();assert(near(viewer.sample({...base,acceleration:[0,-9.81,0]})[1],-1),'upside-down initial pose');
 // A valid nonidentity native pose is correctly seeded from gravity.
 viewer.reset();assert(near(viewer.sample({...base,quaternion:rz(110)})[1],1));
 // Physical ball held side-on for 60 seconds, raw gyro steadily integrating
 // pre-calibration bias. The measured gravity never moves. Exercise each axis.
 const rotation=(angle,axis)=>[Math.cos(angle/2),...axis.map(v=>v*Math.sin(angle/2))];
 const held=[0,0,9.81],sideBase={...base,acceleration:held};
 for(const direction of [[1,0,0],[0,1,0],[0,0,1]]){
  const preview=ux.createAlignmentPreview(model);
  const start=preview.sample({...sideBase,gyro:[0,0,0]});
  for(let i=1;i<=3600;i++){
   const now=1000+i*1000/60,gyro=direction.map(v=>v*.12);
   const actual=preview.sample({...sideBase,quaternion:rotation(i*.12/60,direction),gyro,now,lastSampleAt:now,sampleCount:50+i*13});
   assert.deepEqual(actual,start,'a stationary ball must not accumulate startup gyro drift');
  }
 }
 // After 10 seconds of drift, a genuine 90-degree turn must be relative
 // to the held pose, never jump to the old drifting native heading.
 const preview=ux.createAlignmentPreview(model);
 preview.sample({...sideBase,gyro:[.12,0,0]});
 for(let i=1;i<=600;i++){
  const now=1000+i*1000/60;
  preview.sample({...sideBase,quaternion:rotation(i*.12/60,[1,0,0]),gyro:[.12,0,0],now,lastSampleAt:now,sampleCount:50+i*13});
 }
 let moved;
 for(let i=1;i<=60;i++){
  const angle=i*Math.PI/120,now=11000+i*1000/60;
  moved=preview.sample({...sideBase,quaternion:rotation(1.2+angle,[1,0,0]),acceleration:[0,9.81*Math.sin(angle),9.81*Math.cos(angle)],gyro:[Math.PI/2,0,0],now,lastSampleAt:now,sampleCount:8000+i*13});
 }
 assert(moved[1]>.99,'the real 90-degree turn shows blue up without inherited drift');
 // The actual calibration countdown averages gravity and learns gyro
 // bias. A held blue-up ball must remain exactly level, even with both
 // a fixed mounting offset and native gyro drift above the visual floor.
 const holding=ux.createAlignmentPreview(model),offset=rad(10);
 const measured=[9.81*Math.sin(offset),9.81*Math.cos(offset),0];
 for(let i=0;i<240;i++){
  const now=1000+i*1000/60,n=120+i*13;
  const actual=holding.sample({...base,quaternion:rotation(i*.4/60,[0,0,1]),gyro:[0,0,.4],
   acceleration:[measured[0]+(i%2?.04:-.04),measured[1],.03],stationary:{n,a:measured.map(v=>v*n)},
   now,lastSampleAt:now,sampleCount:50+i*13});
  assert.deepEqual(actual,[0,1,0],'accepted stationary blue-up reference never wobbles');
 }
 // A real turn releases the lock, including one slow enough to be below
 // the native stillness rate threshold but large enough to move gravity.
 // A held hand's turn lasts more than one frame; a lone spike does not.
 const turn=rad(9);let released;
 for(let i=1;i<=12;i++){
  const now=5000+i*1000/60,n=3400+i*13;
  released=holding.sample({...base,quaternion:rotation(239*.4/60+turn,[0,0,1]),gyro:[0,0,.4],
   acceleration:[9.81*Math.sin(offset+turn),9.81*Math.cos(offset+turn),0],stationary:{n,a:measured.map(v=>v*n)},
   now,lastSampleAt:now,sampleCount:3200+i*13});
 }
 assert(Math.hypot(released[0],released[2])>.1,'actual tilt releases the stable display');
 // The reported regression was red-side-up: calibration never accepts
 // it, and resets the native accumulator repeatedly. Other stationary
 // orientations and the initial reading window must freeze too.
 for(const g of [[.4,-9.8,.1],[0,0,9.81],[4,5,7.4]]){
  const stillPreview=ux.createAlignmentPreview(model),bias=[0,0,.4];
  const first=stillPreview.sample({...base,acceleration:g,gyro:bias});
  if(g[1]<-9)assert.deepEqual(first,[0,-1,0],'red-up seam is exactly horizontal');
  for(let i=1;i<=1800;i++){
   const now=1000+i*1000/60,n=i<150?0:(i*13)%2800;
   const actual=stillPreview.sample({...base,quaternion:rotation(i*.4/60,[0,0,1]),gyro:[.03*Math.sin(i),0,.4+.06*Math.cos(i)],
    acceleration:[g[0]+.18*Math.sin(i*.8),g[1]+.15*Math.cos(i),g[2]+.16*Math.sin(i)],
    stationary:n?{n,a:g.map(v=>v*n),sum:bias.map(v=>v*n)}:null,now,lastSampleAt:now,sampleCount:50+i*13});
   assert.deepEqual(actual,first,'every stationary orientation freezes across native resets and raw sensor jitter');
  }
 }
 // Slow physical tilt is still observed through gravity despite being below
 // the visual gyro noise floor.
 const slowly=ux.createAlignmentPreview(model);
 slowly.sample({...sideBase,gyro:[0,0,0]});
 let slow;
 for(let i=1;i<=660;i++){
  const angle=Math.min(1,i*.1/60),now=1000+i*1000/60;
  slow=slowly.sample({...sideBase,quaternion:rotation(angle,[1,0,0]),acceleration:[0,9.81*Math.sin(angle),9.81*Math.cos(angle)],gyro:[i<=600?.1:0,0,0],now,lastSampleAt:now,sampleCount:50+i*13});
 }
 assert(Math.abs(slow[1]-Math.sin(1))<.03,'slow actual tilt follows measured gravity');


 let painted=0,passed=[],sounds=0,sizes=[];
 const ctx={createImageData:()=>({data:new Uint8ClampedArray(16)}),putImageData:()=>painted++};
 const root={hidden:false,dataset:{alignmentState:'pose',alignmentMode:'match'}},canvas={hidden:true,width:224,height:224,parentElement:{clientWidth:400},getContext:()=>ctx},live={hidden:false,textContent:'Ball connected'},nodes={calibration:root,bzAlignmentBall:canvas,bzAlignmentLive:live};
 const doc={getElementById:id=>nodes[id],hidden:false,defaultView:{devicePixelRatio:2,BallZConsoleTone:kind=>{assert.equal(kind,'wake');sounds++;}}};
 const ball={...model,previewSurface:size=>{sizes.push(size);return {draw:(pixels,axis)=>passed.push(axis)};}};
 ux.renderAlignmentPreview(doc,{...base,sampleCount:0},ball);
 assert.equal(painted,1);assert(!canvas.hidden&&!live.hidden);assert.equal(sounds,0,'no fake reveal before fresh motion');
 assert.equal(canvas.width,800);assert.equal(canvas.height,800);assert.deepEqual(sizes,[800]);
 ux.renderAlignmentPreview(doc,base,ball);assert.equal(sounds,1);assert.equal(root.dataset.alignmentLive,'true');
 ux.renderAlignmentPreview(doc,{...base,now:1017,lastSampleAt:1017},ball);assert.equal(painted,1,'steady ball avoids repaints');assert.equal(sounds,1);
 ux.renderAlignmentPreview(doc,{...base,quaternion:rz(90),acceleration:[9.81,0,0],now:1034,lastSampleAt:1034},ball);assert.equal(painted,2);
 assert(passed[1][0]<-.1&&passed[1][0]>-.9,'a sudden change glides over a few frames, like the lobby ball');
 for(let f=1;f<=90;f++)ux.renderAlignmentPreview(doc,{...base,quaternion:rz(90),acceleration:[9.81,0,0],now:1034+f*17,lastSampleAt:1034+f*17},ball);
 assert(passed.at(-1)[0]<-.99,'orientation affects display');
 const settled=painted;
 ux.renderAlignmentPreview(doc,{...base,now:3000},ball);assert(!live.hidden);assert.equal(painted,settled,'stale stream holds last pose');
 canvas.parentElement.clientWidth=350;
 ux.renderAlignmentPreview(doc,{...base,now:3001},ball);assert.equal(canvas.width,700);assert.equal(painted,settled+1,'resize redraws frozen pose at native density');
 ux.resetAlignmentPreview(doc);assert(canvas.hidden&&!live.hidden);assert.equal(root.dataset.alignmentLive,undefined);
 ux.renderAlignmentPreview(doc,base,ball);assert.equal(sounds,2,'new visible alignment earns a fresh reveal');
}
assert.equal(ux.alignmentPercent('11% aligned'),11);
// The ring reaches the furthest corner on desktop and portrait screens.
for(const [w,h,x,y] of [[1920,1080,1710,52],[390,844,300,32],[3440,1440,3200,90]]){
 const g=ux.waveGeometry({left:x-10,top:y-10,width:20,height:20},w,h);
 assert.equal(g.x,x);assert.equal(g.y,y);
 assert(g.distance>Math.max(...[[0,0],[w,0],[0,h],[w,h]].map(([cx,cy])=>Math.hypot(cx-x,cy-y))));
}
assert.equal(ux.alignmentPercent('Waiting for a steady ball…'),null);
assert.equal(ux.alignmentPercent('150% aligned'),100);
// Exercise the mounted bridge against an intentionally tiny DOM fixture. The
// native connection elements remain the single source of truth, and no
// permission prompt/device search is initiated by rendering the bridge.
function el(textContent = '') {
  return {
    textContent, dataset: {}, children: [],
    classList: { add() {} },
    hidden: false, addEventListener(type,fn){this[type]=fn;},removeAttribute(attr){delete this[attr];},
    append(...children) { this.children.push(...children); },
  };
}
const bar = el();
bar.dataset.state = 'disconnected';
bar.querySelector=()=>({getBoundingClientRect:()=>({left:950,top:20,width:40,height:40})});
const copy = el();
const nativeStatus = el('Ball disconnected');
nativeStatus.parentElement = copy;
const nativeDetail = el('Ball remembered');
const connect = el('Connect ball');
connect.closest = () => bar;
const nodes = { connect, connectionStatus: nativeStatus, connectionDetail: nativeDetail,
 bzConnectionMoment:el(),bzMomentTitle:el(),bzMomentDetail:el(),bzMomentAction:el(),bzMomentOther:el(),changeBall:el(),calProgress:el('Waiting for motion data…'),bzAlignmentProgress:el(),disconnect:el() };
nodes.bzConnectionMoment.hidden=true;
const waveStyle=new Map();nodes.bzPowerWave={style:{setProperty:(k,v)=>waveStyle.set(k,v)}};
let cancelClicks=0,reconnectClicks=0;nodes.disconnect.click=()=>cancelClicks++;connect.click=()=>reconnectClicks++;
const timers=new Map();let timerId=0;
const events = [];
const observers = [];
const body = el();
body.dataset.bzMenuOwner = 'mouse';
body.classList.contains=name=>name==='bz-console-home';
let saved = 'test-ball';
const win = {
  document: {
    body, getElementById: id => nodes[id], createElement: () => el(),
    addEventListener() {}, dispatchEvent: e => events.push(e),
  },
  navigator: { bluetooth: {
    requestDevice() { assert.fail('Presentation must never start the Bluetooth chooser'); },
    getDevices() { assert.fail('Presentation must never search for saved Bluetooth devices'); },
  } },
  CSS:{registerProperty(){},supports:()=>true},innerWidth:1200,innerHeight:800,matchMedia:()=>({matches:false}),
  localStorage: { getItem: key => key === 'ballz-device' ? saved : null },
  BallZMyBall: { nickname: () => 'Lucky' },
  CustomEvent: class { constructor(type, { detail }) { this.type = type; this.detail = detail; } },
  MutationObserver: class { constructor(fn) { observers.push(fn); } observe() {} },
  addEventListener() {}, setTimeout(fn,ms) { timers.set(++timerId,{fn,ms});return timerId; },clearTimeout(id){timers.delete(id);},
};
ux.mount(win);
assert.equal(body.dataset.bzBallPower,'standby');
assert.equal(ux.snapshot().action, 'Connect ball');
assert.equal(ux.snapshot().ready, false);
assert.equal(nativeStatus.textContent, 'Ball disconnected');
assert.equal(nativeDetail.textContent, 'Ball remembered');
assert.equal(connect.textContent, 'Connect ball');
bar.dataset.state='reconnecting';nativeDetail.textContent='Reconnecting to your saved ball…';
observers.forEach(fn=>fn());
assert.equal(nodes.bzConnectionMoment.hidden,false);assert.equal(nodes.bzMomentTitle.textContent,'Connecting your ball');
assert.equal(body.dataset.bzBallPower,'connecting');
assert.equal(nodes.bzMomentOther.hidden,false,'a different ball is offered while searching');
nodes.bzMomentAction.click();assert.equal(cancelClicks,1);
bar.dataset.state='reconnecting';nativeDetail.textContent='Connecting to your saved ball…';observers.forEach(fn=>fn());
let switches=0;nodes.changeBall.addEventListener('click',()=>switches++);nodes.bzMomentOther.click();assert.equal(switches,1);assert.equal(nodes.bzConnectionMoment.hidden,true);
bar.dataset.state = 'calibrating';
observers.forEach(fn => fn());
assert.equal(ux.snapshot().action, null);
assert.equal(ux.snapshot().ready, false);
assert.equal(nodes.bzConnectionMoment.hidden,true);
assert.equal(body.dataset.bzBallPower,'aligning');
nodes.calProgress.textContent='80% aligned';observers.forEach(fn=>fn());assert.equal(nodes.bzAlignmentProgress.value,80);
bar.dataset.state = 'ready';
observers.forEach(fn => fn());
assert.equal(ux.snapshot().ready, true);
assert.equal(body.dataset.bzBallPower,'live');
assert.equal(body.dataset.bzPowerWave,'true');
assert.equal(waveStyle.get('--bz-wave-x'),'970px');
assert.equal(waveStyle.get('--bz-wave-y'),'40px');
assert.equal(nodes.bzConnectionMoment.hidden,true,'unlocked menu must be visible during the color reveal');
assert.equal(events.filter(e=>e.type==='ballz:arcade-unlocked').length,1);
assert.equal(ux.snapshot().owner, 'mouse');
assert(ux.snapshot().title.includes('Lucky'));
assert.equal(nodes.bzConnectionMoment.hidden,true);
assert.equal([...timers.values()].some(t=>t.ms===1500),false,'no success overlay over color wave');
body.dataset.bzMenuOwner = 'ball';
observers.forEach(fn => fn());
assert.equal(ux.snapshot().owner, 'ball');
assert.equal(events.filter(e=>e.type==='ballz:arcade-unlocked').length,1);
assert.equal(body.dataset.bzPowerWave,'true');
assert(ux.snapshot().detail.includes('Lucky'));
assert.equal(events.at(-1).type, 'ballz:connection-ui');
bar.dataset.state='reconnecting';observers.forEach(fn=>fn());
assert.equal(body.dataset.bzPowerWave,'false');
bar.dataset.state='disconnected';nativeDetail.textContent='Connection timed out · select your ball in Bluetooth if needed';observers.forEach(fn=>fn());
assert.equal(nodes.bzConnectionMoment.dataset.kind,'retry');assert.equal(nodes.bzMomentAction.textContent,'Connect ball');nodes.bzMomentAction.click();assert.equal(reconnectClicks,1);
bar.dataset.state = 'disconnected';
win.navigator.bluetooth = undefined;
saved = null;
observers.forEach(fn => fn());
assert.equal(ux.snapshot().supported, false);
assert.equal(body.dataset.bzBallPower,'standby');
assert.equal(ux.snapshot().remembered, false);
assert.equal(ux.snapshot().action, null);
assert.equal(ux.snapshot().ready, false);
assert.equal(ux.snapshot().owner, 'mouse');

// Reduced motion and active gameplay suppress the overlay, while native
// readiness still unlocks the arcade. The same session does not re-trigger.
win.navigator.bluetooth={requestDevice(){}};win.matchMedia=()=>({matches:true});
bar.dataset.state='ready';observers.forEach(fn=>fn());
assert.equal(body.dataset.bzBallPower,'live');assert.equal(body.dataset.bzPowerWave,'false');
bar.dataset.state='disconnected';observers.forEach(fn=>fn());
win.matchMedia=()=>({matches:false});body.classList.contains=()=>false;
bar.dataset.state='ready';observers.forEach(fn=>fn());
assert.equal(body.dataset.bzBallPower,'live');assert.equal(body.dataset.bzPowerWave,'false');
// UI choice dispatches an authorized ID directly; new ball is distinct.
let shown=null,picks=[],newCalls=0;
win.document.createElement=tag=>{
 const node=el();node.setAttribute=()=>{};node.addEventListener=(type,fn)=>{node[type]=fn};
 node.remove=()=>{if(shown===node)shown=null};
 if(tag==='dialog'){node.showModal=()=>{shown=node;node.open=true};node.close=()=>{node.open=false;node['closeEvent']?.()};}
 return node;
};
win.document.getElementById=id=>id==='bzKnownBallPicker'?shown:nodes[id];
assert.equal(ux.chooseKnown([{id:'one',name:'Ball2-ONE'},{id:'two',name:'Ball2-TWO'}],id=>picks.push(id),()=>newCalls++),true);
assert.equal(shown.children[0].textContent,'Choose your ball');
assert.equal(shown.children[2].children[1].textContent,'Ball2-TWO');shown.children[2].children[1].click();
assert.deepEqual(picks,['two']);assert.equal(newCalls,0);
assert.equal(ux.chooseKnown([{id:'one',name:'Ball2-ONE'},{id:'two',name:'Ball2-TWO'}],id=>picks.push(id),()=>newCalls++),true);
shown.children[3].children[1].click();assert.equal(newCalls,1);
console.log('Connection UX: supported/unsupported phases, remembered reconnect, restore-in-progress, pending cancel, alignment, native readiness, distinct menu ownership and read-only mounted bridge passed.');

// Offline input regression. DOM and tap events are simulated. Real motion integration and physics.
const assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs');
const Tour=require('../dist/golf-tour.js'),G=require('../dist/golf-game.js');
const code=fs.readFileSync('dist/golf-ui.js','utf8');
assert.equal(code,fs.readFileSync('dist/release/worldtour-1/golf-ui.js','utf8'));
let now=1000;
const dom={},keys={};
function node(){return {style:{},dataset:{},children:[],append(...items){this.children.push(...items)},
 replaceChildren(){this.children=[]},click(){this.onclick?.()},addEventListener(){},setAttribute(k,v){this[k]=v},removeAttribute(k){delete this[k]},
 classList:{toggle(){}}}}
const $=id=>dom[id]??=node();
let liveGesture=null;const BallZLiveCoach={show(el,gesture,opts){assert(opts.valid());liveGesture=gesture},hide(){liveGesture=null}};
const cardSteps=[];let cardCurrent=null;const BallZMoveCard={lesson:()=>({step(k,o){if(k){assert(o.verb&&o.gesture===k);cardSteps.push(k)}cardCurrent=k||null;return k?'big':'hidden'},hide(){cardCurrent=null},get current(){return cardCurrent}})};
const ctx=vm.createContext({BallZLiveCoach,BallZMoveCard,console,$,page:'golf',performance:{now:()=>now},navigator:{bluetooth:{}},
 window:{addEventListener:(k,v)=>keys[k]=v},document:{createElement:node,body:node(),addEventListener(){}},
 BallZTour:Tour,BallZGolf:G,BallZGolfRoll:require('../dist/golf-roll.js'),
 BallZInternet:require('../dist/internet-engine.js'),BallZMenuMotion:require('../dist/console-controls/motion-menu-core.js'),ImpactDetector:null,ShakeDetector:null,
 BallZGolfWorld:{World:class{draw(){return true}},mini(){}},
 BallZAudio:{ShowAudio:class{unlock(){}cue(){}setScene(){}}}});
const run=s=>vm.runInContext(s,ctx);
$('golfDifficulty').value='club';$('golfLength').value='9';
run(code);
run('golfPhase("ready");golfStart(true)');assert($('golfRed').hidden);
assert.match($('golfSetupIntro').textContent,/Ball2 ready/i);
assert.equal(run('golfPower'),55);
function place(distance){
 run('golfBall.x=golfCourse.cup.x-'+distance+';golfBall.y=golfCourse.cup.y;golfTarget();golfRender()');
}
place(20);
assert(run('golfAngleGain()<.25 && golfPowerGain()<.38'));
place(40);assert.equal(run('golfAngleGain()'),.25);
assert.equal($('golfAimVal').textContent,'At pin');
const step=(dt,action='')=>{now+=dt;run('golfLastSample=performance.now();'+action+';golfFrame(performance.now())')};
const blue='golfMotion.events.push({type:"tap",color:"blue"})';
step(800,blue);assert.equal(run('golfState'),'power');assert(!$('golfRed').hidden);
assert.match($('golfInstruction').textContent,/Aim locked/);
const initial=run('golfPower');
step(100,'golfMotion.rawTwist=.1');assert.equal(run('golfPower'),initial);
step(300,'for(let i=0;i<80;i++)golfSample([0,9.81,0],[0,-2,0],1/800)');
assert(Math.abs(run('golfPower')-initial-105*.38*.90*.2/(2*Math.PI))<1e-6);
assert.equal(run('golfAim'),0);
step(275,blue);assert.equal(run('golfShots'),0);
step(200,blue);assert.equal(run('golfShots'),1);
run('golfReset();golfStart(false)');place(40);
const right=()=>keys.keydown({key:'ArrowRight',preventDefault(){}});
right();assert.equal($('golfAimVal').textContent,'0.25° right');
run('golfBlueAction();golfPower=20');right();
assert.equal($('golfPowerVal').textContent,'20.5%');
assert.equal($('golfPower')['aria-valuetext'],'20.5%');
run('golfRedAction();golfDifficulty="relaxed"');assert($('golfRed').hidden);const aimBefore=run('golfAim');run('golfRedAction()');assert.equal(run('golfAim'),aimBefore);place(50);
assert.match($('golfPowerHint').textContent,/Matched/);
run('golfDifficulty="club"');
for(const d of [20,40,60,75,90,100]){
 place(d);
 const original=d<92?Math.round(G.limit(Math.round(G.suggestedPower(d))*(.36+.49*G.limit((d-18)/74,0,1)),6,30)):40;
 assert.equal(run('golfPower'),original);
 run('golfState="power"');
 const before=run('golfPower');
 right();
 assert.equal(run('golfPower'),before+(d<92?.5:2));
 keys.keydown({key:'ArrowLeft',preventDefault(){}});
 assert.equal(run('golfPower'),before);
}
assert.match($('golfPowerHint').textContent,/Cup pace/);assert.equal($('golfPowerControls').dataset.tips,'true');
run('golfDifficulty="expert";golfRender()');assert.equal($('golfPowerControls').dataset.tips,'false');
console.log('Intentional Club short-putt starting power, reversible steps, physical twist gain, tap guard, first-time cues, fine aim and half-step power passed.');

// Pause recovery and inspection consume controller events without altering the shot.
// Reuse the production MotionInput (synthetic tap events stand in for actual Ball2).
run('golfReset();golfPhase("ready");golfStart(true);golfIntroAt=0;golfWorldFailed=false;golfAim=.7;golfPower=32;golfState="power";golfRender();golfSuspend("Signal paused.")');
const stable=()=>run('golfSample([0,9.81,0],[0,0,0],1/800)');
const event=(color)=>run('golfMotion.events.push({type:"tap",color:'+JSON.stringify(color)+'})');
const pauseTick=(dt,color)=>{now+=dt;stable();if(color)event(color);run('golfFrame(performance.now())')};
pauseTick(10,'groove');assert(run('golfPause'),'settling period ignores early tap');
for(let i=0;i<8;i++)pauseTick(100);
pauseTick(10,'blue');assert(run('golfPause'),'blue cannot fire a resumed shot');
pauseTick(10,'red');assert(run('golfPause'));
pauseTick(10,'groove');assert(!run('golfPause'));assert.equal(run('golfShots'),0);assert.equal(run('golfAim'),.7);assert.equal(run('golfPower'),32);assert.equal(run('golfState'),'power');
step(100,blue);assert.equal(run('golfShots'),0,'post-resume tap guard');
step(800,'golfMotion.events.push({type:"shake"})');assert.equal(run('golfMenuMode'),'');
step(800,'golfMotion.events.push({type:"pause"})');assert.equal(run('golfMenuMode'),'menu');assert(!$('golfInspect').hidden);
step(800,'golfMotion.events.push({type:"tap",color:"red"})');step(800,'golfMotion.events.push({type:"tap",color:"groove"})');assert.equal(run('golfMenuMode'),'overview');assert.equal(run('golfCameraMode'),'overview');assert.equal($('golfPlay').dataset.inspect,'true');
step(800,'golfMotion.rawTwist=.2;'+blue);assert.equal(run('golfAim'),.7);assert.equal(run('golfPower'),32);assert.equal(run('golfShots'),0);
step(800,'golfMotion.events.push({type:"tap",color:"groove"})');assert.equal(run('golfMenuMode'),'');assert.equal(run('golfCameraMode'),'pov');assert.equal(run('golfState'),'power');
step(100,blue);assert.equal(run('golfShots'),0,'inspection exit guard');
run('golfPhase("disconnected")');assert(run('golfPause'));pauseTick(100,'groove');assert(run('golfPause'),'disconnected resume blocked');
run('golfPhase("ready")');pauseTick(10);for(let i=0;i<8;i++)pauseTick(100);pauseTick(10,'groove');assert(!run('golfPause'));assert.equal(run('golfShots'),0);
console.log('Fresh-sample groove resume, disconnect gate, frozen course inspection and shot debounce passed.');
run('golfState="finished";golfMotion.stop();golfLastSample=0;globalThis.PuttExperience={continueRound(){globalThis.continued=(globalThis.continued||0)+1}}');
now+=300;stable();event('groove');run('golfFrame(performance.now())');assert.equal(run('globalThis.continued||0'),0);
for(let i=0;i<12;i++){now+=100;stable();run('golfFrame(performance.now())');}
event('groove');run('golfFrame(performance.now())');assert.equal(run('globalThis.continued'),1);
console.log('Finished controller re-arms from a fresh signal; green groove dispatches the existing continuation.');

// V80: only an explicit physical Practice roll test uses the space-based speed detector.
ctx.BallZPlaySpace=require('../dist/console-controls/play-space.js').create();
ctx.BallZRollLab=require('../dist/roll-lab-core.js');ctx.q=[Math.SQRT1_2,0,0,Math.SQRT1_2];
run("globalThis.PuttExperience=undefined");
run('golfReset();golfPhase("ready");golfStart(true)');assert.equal(run('golfFloorOpt'),false);
$('golfLength').value='1';$('golfRollOpt').checked=false;run('golfReset();golfStart(true)');assert.equal(run('golfFloorOpt'),false,'default practice still records and uses handheld');
$('golfRollOpt').checked=true;ctx.BallZPlaySpace.set('seated');run('golfReset();golfStart(true)');assert.equal(run('golfFloorOpt'),false);
ctx.BallZPlaySpace.set('compact');run('golfReset();golfStart(true);golfIntroAt=0;golfBlueAction()');
assert.equal(run('golfState'),'floor');assert.equal(run('golfSpaceMode'),'compact');assert.equal(run('golfSpaceRoll.fullScale'),12.5);assert.equal(run('golfPracticeAssisted'),true);
const left=run('golfAim');const feed=(seconds,vel)=>{for(let i=0;i<Math.ceil(seconds*800);i++){now+=1.25;run('golfSample([9.81,0,0],[0,'+vel+',0],1/800)')}};
feed(.42,0);run('golfFrame(performance.now())');assert.equal(run('golfSpaceRoll.state'),'ready');
feed(.27,6);run('golfFrame(performance.now())');assert.equal(run('golfState'),'rolling');assert.equal(run('golfShots'),1);assert.equal(run('golfAim'),left);assert.equal(run('golfPower'),ctx.BallZRollLab.powerFor(6,12.5));
assert.equal(run('golfMotion.enabled'),false);assert.equal(run('golfSpaceRetrieve'),true);
// Simulate physical impact against soft stop and subsequent pickup, independent of virtual shot.
now+=10;run('golfSample([0,0,0],[14,22,4],1/800);golfFrame(performance.now())');assert.equal(run('golfShots'),1);assert.equal(run('golfPause'),false);
run('golfState="aim";golfRender()');feed(.3,0);assert.equal(run('golfSpaceRetrieve'),true);feed(.32,0);assert.equal(run('golfSpaceRetrieve'),false);assert.equal(run('golfMotion.enabled'),true);
ctx.BallZPlaySpace.set('open');run('golfReset();golfStart(true);golfBlueAction()');assert.equal(run('golfSpaceRoll.fullScale'),21);assert.equal(run('golfState'),'floor');
run('golfCancelFloor()');assert.equal(run('golfState'),'power');assert.equal(run('golfMotion.enabled'),true);
$('golfLength').value='9';run('golfReset();golfStart(true)');assert.equal(run('golfFloorOpt'),false,'normal rounds unaffected even if test checkbox set');
console.log('Integrated Putt Play Space: opt-in Practice, seated/no-roll, speed-based fixed aim, soft-stop isolation, quiet rearm, handheld escape and regular round isolation passed.');

/* Actual golf UI integration, not just the detector: no manual lock, one
   stroke, relative aim, and a collection gate between shots on a full round. */
function mul([a,b,c,d],[w,x,y,z]){return[a*w-b*x-c*y-d*z,a*x+b*w+c*z-d*y,a*y-b*z+c*w+d*x,a*z+b*y-c*x+d*w]}
function rot(axis,angle){const r=[Math.cos(angle/2),0,0,0];r[axis+1]=Math.sin(angle/2);return r;}
const neutral=rot(2,Math.PI/2),lean=deg=>mul(rot(2,deg*Math.PI/180),neutral);
function gravity(q){return mul(mul([q[0],-q[1],-q[2],-q[3]],[0,0,9.81,0]),q).slice(1)}
function tiltFeed(sec,gyro=[0,0,0],orientation=neutral,acc=null){
 for(let i=0;i<Math.ceil(sec*800);i++){
  ctx.q=typeof orientation==='function'?orientation(i/800):orientation;now+=1.25;
  ctx.testA=acc||gravity(ctx.q);ctx.testG=gyro;run('golfSample(testA,testG,1/800)');
 }
}
for(const space of ['compact','open']){
 $('golfLength').value='9';run('golfReset();golfStart(true,null,{space:'+JSON.stringify(space)+',style:"tilt"});golfIntroAt=0');
 assert.equal(run('golfState'),'floor');assert.equal(run('golfPracticeAssisted'),true);
 tiltFeed(.42);run('golfFrame(performance.now())');assert.equal(run('golfSpaceRoll.state'),'ready');
 const init=run('golfAim');tiltFeed(.35,[0,0,0],lean(-10));run('golfFrame(performance.now())');
 const aimed=run('golfAim');assert(Math.abs(aimed-init)>.2);assert.equal(run('golfShots'),0);
 tiltFeed(.26,[0,6,0],t=>mul(lean(-10),rot(1,t*6)));run('golfFrame(performance.now())');
 assert.equal(run('golfState'),'rolling');assert.equal(run('golfShots'),1);
 assert(Math.abs(run('golfAim')-aimed)<.002);
 assert.equal(run('golfPower'),ctx.BallZRollLab.powerFor(6,space==='compact'?12.5:21));
 // Park or roll the ball backwards: never trigger the next shot.
 run('golfState="aim";golfRender()');tiltFeed(.6);tiltFeed(.35,[0,-5,0]);tiltFeed(.6);
 assert.equal(run('golfSpaceRetrieve'),true);assert.equal(run('golfShots'),1);
 // Pick up off the groove then deliberately set down.
 tiltFeed(.30,[0,0,1],lean(55));tiltFeed(.53);
 assert.equal(run('golfSpaceRetrieve'),false);assert.equal(run('golfState'),'floor');
 tiltFeed(.42);run('golfFrame(performance.now())');assert.equal(run('golfSpaceRoll.state'),'ready');assert.equal(run('golfShots'),1);
 run('golfCancelFloor()');assert.equal(run('golfState'),'aim');assert.equal(run('golfRollStyle'),'twist');assert.equal(run('golfPracticeAssisted'),true);
}
run('golfReset();golfStart(true,null,{space:"seated",style:"twist"})');assert.equal(run('golfState'),'aim');assert.equal(run('golfPracticeAssisted'),false);
run('golfReset();golfStart(true,null,{space:"compact",style:"locked"})');assert.equal(run('golfState'),'aim');run('golfBlueAction()');assert.equal(run('golfState'),'floor');
console.log('New full-round explicit choices, live tilt, frozen aim, actual launch, parked ball/backward roll, deliberate pickup, rearm and twist fallback passed.');
ctx.BallZPuttMotion=require('../dist/putt-motion.js');
run('golfReset();golfStart(true,null,{style:"roll"});golfIntroAt=0');
assert.equal(run('golfState'),'floor');assert.equal(run('golfPracticeAssisted'),false);
place(150);run('golfInputReady();golfRender()');assert.equal($('golfStep').textContent,'MEDIUM SHOT');
tiltFeed(.42);run('golfFrame(performance.now())');
const base=run('golfAim');tiltFeed(.14,[0,0,0],lean(-20));run('golfFrame(performance.now())');
const aimed=run('golfAim');assert(Math.abs(aimed-base)>.02&&Math.abs(aimed-base)<=.95*.142+1e-8);
tiltFeed(.26,[0,6,0],t=>mul(lean(-20),rot(1,t*6)));run('golfFrame(performance.now())');
assert.equal(run('golfState'),'rolling');assert.equal(run('golfShots'),1);assert(Math.abs(run('golfAim')-aimed)<.002);
assert.equal(run('golfPower'),ctx.BallZPuttMotion.motionPower(ctx.BallZRollLab.powerFor(6,12.5),'approach'));
run('golfState="aim"');place(40);tiltFeed(.25);tiltFeed(.3,[0,0,1],lean(55));tiltFeed(.4,[0,0,0],[1,0,0,0]);
assert(!run('golfSpaceRetrieve'));assert.equal(run('golfState'),'aim');assert.equal($('golfStep').textContent,'PRECISION PUTT');
run('golfBlueAction()');assert.equal(run('golfState'),'power');assert($('golfRollArm').hidden);run('golfBlueAction()');assert.equal(run('golfShots'),2);

run('golfReset();golfStart(true,null,{style:"toss"});golfIntroAt=0');
place(350);run('golfInputReady();golfRender()');assert.equal(run('golfState'),'aim');
const oldAim=run('golfAim');step(800,'golfMotion.rawTwist=.3');assert(Math.abs(run('golfAim')-oldAim)<=.95*.09+1e-8);
step(16,'golfMotion.rawTwist=0');const locked=run('golfAim');run('golfBlueAction()');assert.equal(run('golfState'),'toss');
const upright=[1,0,0,0];tiltFeed(.19,[0,0,0],upright);run('golfFrame(performance.now())');
assert.equal($('golfCoachTitle').textContent,'Toss gently');assert.equal(liveGesture,'toss-plain');
// A miss returns to ready without unlocking aim or counting a stroke.
tiltFeed(.08,[0,0,0],upright,[0,11.81,0]);tiltFeed(.05,[0,0,0],upright,[0,0,0]);
run('golfFrame(performance.now())');assert.equal(run('golfShots'),0);assert.equal(run('golfState'),'toss');
assert.equal($('golfCoachDetail').textContent,'Toss not counted');assert.equal(run('golfAim'),locked);
tiltFeed(.19,[0,0,0],upright);run('golfFrame(performance.now())');assert.equal($('golfCoachTitle').textContent,'Toss again');
// A gentle, slightly noisy release now counts even on a long shot.
tiltFeed(.11,[0,0,0],upright,[0,13.81,0]);tiltFeed(.022,[0,0,0],upright,[0,4.05,0]);
tiltFeed(.009,[0,0,0],upright,[0,5.25,0]);tiltFeed(.022,[0,0,0],upright,[0,3.8,0]);
run('golfFrame(performance.now())');assert.equal(run('golfState'),'rolling');assert.equal(run('golfShots'),1);assert.equal(run('golfAim'),locked);assert(!run('golfPause'));assert(run('golfSpaceRetrieve'));
run('golfState="aim"');place(40);tiltFeed(.1,[0,0,0],upright,[0,0,0]);assert(run('golfSpaceRetrieve'));
tiltFeed(.015,[0,0,0],upright,[0,28,0]);tiltFeed(.35,[0,0,0],upright);assert(!run('golfSpaceRetrieve'));
assert.equal(run('golfState'),'aim');assert.equal($('golfStep').textContent,'PRECISION PUTT');run('golfBlueAction()');assert.equal(run('golfState'),'power');run('golfBlueAction()');assert.equal(run('golfShots'),2);
console.log('ROLL: medium scaling, smooth aim lock, collection into precision; TOSS: fast settle, retry with aim locked, gentle noisy release, catch gate, shared precision dial.');

// Reproduce a physical roll followed by pickup and a second handling burst.
// The precision detector must not treat either as connection loss or a shot.
run('golfReset();golfStart(true,null,{style:"roll"});golfIntroAt=0');
place(150);run('golfInputReady();golfRender()');
tiltFeed(.42);run('golfFrame(performance.now())');
tiltFeed(.26,[0,6,0],t=>mul(neutral,rot(1,t*6)));run('golfFrame(performance.now())');
assert.equal(run('golfState'),'rolling');assert.equal(run('golfShots'),1);
run('golfState="aim"');place(35);
tiltFeed(.3);tiltFeed(.18,[0,0,1],lean(55));tiltFeed(.5,[0,0,0],lean(55));
assert(run('golfSpaceRetrieve'),'stillness in the wrong pose must not enable a dial');
assert(!run('golfPause'));
tiltFeed(.36,[0,0,0],upright);
assert(!run('golfSpaceRetrieve'));assert(run('golfMotion.enabled'));assert.equal(run('golfState'),'aim');
const heldAim=run('golfAim'),heldPower=run('golfPower');
tiltFeed(.16,[0,0,0],upright,[0,0,0]);run('golfFrame(performance.now())');
assert.equal(run('golfDialSettling'),true,'automatic handoff recovery');assert(!run('golfPause'));assert.equal(run('golfShots'),1);
assert.equal($('golfPrompt').textContent,'Hold Ball2 still');assert($('golfBlue').disabled);
run('golfBlueAction()');assert.equal(run('golfState'),'aim');
tiltFeed(.2,[0,0,0],upright);assert(run('golfDialSettling'));
tiltFeed(.13,[0,0,0],upright);assert(!run('golfDialSettling'));assert(run('golfMotion.enabled'));assert(!run('golfPause'));
assert.equal(run('golfAim'),heldAim);assert.equal(run('golfPower'),heldPower);assert.equal(run('golfShots'),1);
step(400,'golfMotion.events.push({type:"tap",color:"groove"})');assert.equal(run('golfState'),'power');
// The same fix applies while setting power without accidentally firing.
tiltFeed(.15,[0,0,0],upright,[0,0,0]);run('golfFrame(performance.now())');assert(run('golfDialSettling'));assert(!run('golfPause'));
tiltFeed(.33,[0,0,0],upright);assert(!run('golfDialSettling'));assert.equal(run('golfState'),'power');assert.equal(run('golfShots'),1);
step(400,'golfMotion.events.push({type:"tap",color:"groove"})');assert.equal(run('golfShots'),2);assert.equal(run('golfState'),'rolling');assert(!run('golfMotion.enabled'));
// Real disconnect is still a genuine pause; a shot must never be replayed.
run('golfPhase("disconnected")');assert(!run('golfPause'));assert.equal(run('golfState'),'rolling');assert(!run('golfConnected'));assert.equal(run('golfShots'),2);
console.log('V110 roll-to-precision: blue-up pickup gate, automatic recovery from freefall/handling, same aim and power, no extra stroke, genuine BLE loss still pauses.');

// The red-right pose is a one-time setup, not a continuous steering limit.
// Large lean, red-left heading and rotating near a vertical axis must not
// disarm, pause or register a stroke before a genuine forward roll.
run('golfReset();golfPhase("ready");golfStart(true,null,{style:"roll"});golfIntroAt=0');place(350);run('golfInputReady();golfRender()');
assert.equal($('golfCoachTitle').textContent,'Set Ball2 down');assert.equal(liveGesture,'floor');assert.equal($('golfCoachDetail').textContent,'Green down · Red right');
tiltFeed(.42);run('golfFrame(performance.now())');
assert.equal($('golfCoachTitle').textContent,'Tilt to aim');assert.equal(liveGesture,'steer');assert.equal($('golfCoachTop').dataset.move,'steer');
for(const deg of [45,60,85,95,120,89,45,0]){
 tiltFeed(.30,[0,0,0],lean(deg));run('golfFrame(performance.now())');assert.equal(run('golfSpaceRoll.state'),'ready','steering '+deg+' degrees');assert.equal(run('golfShots'),0);assert(!run('golfPause'));
}
// Vertical axis twist is an aiming movement, not a floor roll.
tiltFeed(.30,[0,4,0],lean(90));run('golfFrame(performance.now())');assert.equal(run('golfSpaceRoll.state'),'ready');assert.equal(run('golfShots'),0);
const redLeft=mul(rot(1,Math.PI),neutral);tiltFeed(.3,[0,0,0],redLeft);run('golfFrame(performance.now())');assert.equal(run('golfSpaceRoll.state'),'ready');
const readyAim=run('golfAim');
tiltFeed(.26,[0,6,0],t=>mul(redLeft,rot(1,t*6)));run('golfFrame(performance.now())');
assert.equal(run('golfState'),'rolling');assert.equal(run('golfShots'),1);assert(Math.abs(ctx.BallZRollLab.wrap(run('golfAim')-readyAim))<.002);
assert.equal($('golfCoachTitle').textContent,'Watch your shot');assert.equal(liveGesture,null);
run('golfState="aim"');place(35);tiltFeed(.4,[0,0,0],upright);
assert.equal($('golfCoachTitle').textContent,'Twist to aim');assert.equal(liveGesture,'twist');assert.equal($('golfCoachAction').textContent,'Tap green to lock');assert.equal($('golfCoachTop').dataset.move,'twist');
step(800,'golfMotion.events.push({type:"tap",color:"groove"})');assert.equal($('golfCoachTitle').textContent,'Twist for power');assert.equal(liveGesture,'power');assert.equal($('golfCoachAction').textContent,'Tap green to putt');
run('golfOpenMenu()');assert.equal($('golfRestart').textContent,'Restart');assert.equal($('golfConfirm').textContent,'Confirm');assert($('golfCoachTop').hidden);
console.log('V113 persistent aim through 120deg steering, vertical twist rejection, red-left roll, top coach, green confirmation labels passed.');

// A free-flight interruption in legacy handheld mode must not silently
// disable the controller forever. Keep the current aim and power intact.
run('golfReset();golfPhase("ready");golfStart(true,null,{style:"twist",space:"seated"});golfIntroAt=0;golfAim=.64;golfPower=37;golfState="power";golfRender()');
tiltFeed(.16,[0,0,0],upright,[0,0,0]);run('golfFrame(performance.now())');
assert(run('golfPause'),'handheld input disabled by free flight must offer recovery');
assert.equal(run('golfShots'),0);assert.equal(run('golfAim'),.64);assert.equal(run('golfPower'),37);
for(let i=0;i<9;i++)pauseTick(100);
pauseTick(10,'groove');assert(!run('golfPause'));assert(run('golfMotion.enabled'));
assert.equal(run('golfState'),'power');assert.equal(run('golfShots'),0);assert.equal(run('golfAim'),.64);assert.equal(run('golfPower'),37);
console.log('Handheld free-flight interruption recovers without a lost shot or changed settings.');

// The seated selection uses the deliberate green tap, not a blue impact.
assert.equal(run('golfSeated'),true);assert.equal($('golfPlay').dataset.controlMode,'seated');
step(900,'golfMotion.events.push({type:"tap",color:"blue"})');assert.equal(run('golfState'),'power');assert.equal(run('golfShots'),0);
step(900,'golfMotion.events.push({type:"tap",color:"groove"})');assert.equal(run('golfState'),'rolling');assert.equal(run('golfShots'),1);assert($('golfCoachTop').hidden);
console.log('Seated blue impact cannot fire; deliberate green fires one stroke and clears the animated coaching card.');

// A real wall-time gap must not cancel the selected aim/power or generate a stroke.
run('golfReset();golfPhase("ready");golfStart(true,null,{style:"twist",space:"seated"});golfIntroAt=0;golfAim=.25;golfPower=37;golfState="power";golfRender()');
tiltFeed(.35,[0,0,0],upright);
now+=400;run('golfFrame(performance.now())');assert(run('golfHold&&!golfPause'));assert.equal(run('golfShots'),0);
for(let i=0;i<320;i++)stable();assert(run('golfHold'),'queued batch lacks fresh wall time');
tiltFeed(.24,[0,0,0],upright);assert(!run('golfHold||golfPause'));assert.equal(run('golfAim'),.25);assert.equal(run('golfPower'),37);
run('golfSample([NaN,0,0],[0,0,0],1/800)');assert(run('golfHold&&!golfPause'));tiltFeed(.22,[0,0,0],upright);assert(!run('golfHold||golfPause'));assert.equal(run('golfShots'),0);
now+=2300;run('golfFrame(performance.now())');assert(run('golfPause'));assert.equal(run('BallZGolfMotionDiagnostics().events.at(-1).cause'),'stale');
// A released virtual shot completes before a disconnect pause is requested.
run('golfReset();golfPhase("ready");golfStart(true,null,{style:"twist",space:"seated"});golfIntroAt=0;golfState="power";golfLaunch();golfPhase("disconnected")');assert(run('golfState==="rolling"&&!golfPause'));
for(let i=0;i<1000&&run('golfState==="rolling"');i++){now+=30;run('golfFrame(performance.now())')}
assert(!run('golfState==="rolling"'));assert(run('golfPause||golfState==="finished"'));assert(run('golfShots>=1'));
console.log('Putt Club: transient gap/invalid hold, fresh packet recovery, unchanged aim and power, sustained loss and completed shot on disconnect.');

// Real motion in the legacy/native Putt pause menu shares the released-toss
// recognizer (rather than treating free flight as a signal fault).
const detectors=require('../dist/motion-events.js');ctx.ImpactDetector=detectors.ImpactDetector;ctx.ShakeDetector=detectors.ShakeDetector;
run('golfReset();golfPhase("ready");golfStart(true,null,{style:"twist",space:"seated"});golfIntroAt=0;golfAim=.27;golfPower=31;golfState="power";golfOpenMenu()');
tiltFeed(.4);tiltFeed(.05,[0,0,0],upright,[0,30,0]);tiltFeed(1.05,[0,13,0],upright,[0,0,0]);
run('golfFrame(performance.now())');assert.equal(run('golfMenuMode'),'','toss resumes before catch');
tiltFeed(.018,[0,0,0],upright,[0,50,0]);tiltFeed(.25,[0,0,0],upright);
run('golfFrame(performance.now())');assert.equal(run('golfMenuMode'),'');assert(!run('golfPause'));assert.equal(run('golfShots'),0);assert.equal(run('golfAim'),.27);assert.equal(run('golfPower'),31);
console.log('Native Putt menu: long toss resumes same hole without an extra stroke.');
assert(cardSteps.includes('twist')&&cardSteps.includes('power'),'Putt Club teaches twist and power on the move card');

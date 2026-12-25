/* Synthetic calibrated Ball2 streams into the exact existing menu
 * detectors. These verify wheel mapping, guards, route exclusivity, local
 * neutral and command gating; they do not replace a physical controller test.
 */
const assert=require('node:assert/strict');
const {create,bodyUp,wheelAngle,rollAngle,steeringFor,throttleFor,TUNING,RECOVERY}=require('../dist/racing/controls.js');
const G=9.81,dt=1/800,zero=[0,0,0],deg=Math.PI/180;
// Wheel hold: blue in the left hand, red in the right, green seam up toward
// the player. theta = turn (right +) or [turn, lean forward +]. Builds the
// pose whose up direction in Ball2's frame tips the blue axis by the turn.
const wheel=(theta)=>{const [turn,lean]=Array.isArray(theta)?theta:[theta,0];
 const u=[Math.cos(turn)*Math.cos(lean),Math.sin(turn),Math.cos(turn)*Math.sin(lean)];
 let k=[u[2],0,-u[0]];const kn=Math.hypot(...k),ang=Math.acos(Math.max(-1,Math.min(1,u[1])));k=kn<1e-9?[1,0,0]:k.map(v=>v/kn);
 const s=Math.sin(ang/2);return [Math.cos(ang/2),-k[0]*s,-k[1]*s,-k[2]*s]};
const grav=q=>bodyUp(q).map(v=>v*G);
const near=(a,b,e=1e-6)=>Math.abs(a-b)<=e;
assert(near(wheelAngle(wheel(0)),0));
assert(near(wheelAngle(wheel(20*deg)),20*deg),'turning right (blue side up) is positive');
assert(near(wheelAngle(wheel(-20*deg)),-20*deg),'turning left (red side up) is negative');
assert(near(wheelAngle(wheel([0,30*deg])),0),'leaning does not steer');
assert(near(rollAngle(bodyUp(wheel([0,20*deg])),bodyUp(wheel(0))),20*deg),'leaning forward is positive');
assert(near(rollAngle(bodyUp(wheel([0,-20*deg])),bodyUp(wheel(0))),-20*deg),'leaning back is negative');
{const flat=wheelAngle([.5,.5,.5,.5]);assert(Number.isFinite(flat));}
assert.equal(steeringFor(1.5*deg,0),0);
assert(steeringFor(16*deg,0)>0&&steeringFor(16*deg,0)<1);
assert.equal(steeringFor(89*deg,0),1);assert.equal(steeringFor(-89*deg,0),-1);
assert.equal(wheelAngle([NaN,0,0,0]),null);
assert.equal(wheelAngle([4,0,0,0]),null);
function setup(mode='steer',initial=0){
 let clock=0;
 const actions=[],steers=[],faults=[],states=[],armed=[],hints=[],recoveries=[],diagnostics=[];
 const c=create({onAction:x=>actions.push(x),onSteer:x=>steers.push(x),onFault:x=>faults.push(x),
  onStatus:x=>states.push(x),onReady:x=>armed.push(x),onPauseHint:x=>hints.push(x),onRecovery:x=>recoveries.push(x),onDiagnostic:x=>diagnostics.push(x)},{now:()=>clock});
 c.setReady(true).activate(mode);
 function feed(sec,theta=initial,accel=null,gyro=zero){
  for(let i=0;i<Math.round(sec/dt);i++){
   const t=i*dt,angle=typeof theta==='function'?theta(t):theta,q=wheel(angle);
   const a=typeof accel==='function'?accel(t,q):accel||grav(q),g=typeof gyro==='function'?gyro(t):gyro;
   clock+=dt*1000;c.sample(a,g,dt,q);
  }
 }
 function tap(color){
  const q=wheel(initial),a=grav(q);
  if(color==='red')a[1]+=4*G;
  else if(color==='blue')a[1]-=4*G;
  else a[2]+=4*G;
  feed(.008,initial,a);feed(.65);
 }
 function doubleBlue(theta=initial){const a=grav(wheel(theta));a[1]-=4*G;feed(.008,theta,a);feed(.13,theta);feed(.008,theta,a);feed(.55,theta);}
 function shake(theta=initial){
  feed(.55,theta,(t,q)=>{const a=grav(q);a[2]+=.8*G*Math.sin(t*2*Math.PI*5);return a;});
  feed(.55,theta);
 }
 return {c,actions,steers,faults,states,armed,hints,recoveries,diagnostics,feed,tap,shake,doubleBlue,burst:(n,theta=initial)=>{const q=wheel(theta);for(let i=0;i<n;i++)c.sample(grav(q),zero,dt,q);},jump:ms=>{clock+=ms;return c.tick();},
  invalid:()=>{clock+=dt*1000;c.sample([NaN,0,0],zero,dt,wheel(initial));}};
}
{
 const t=setup();
 t.feed(.10);assert.equal(t.c.state,'settling');assert.equal(t.armed.length,0);
 t.feed(.14);assert.equal(t.c.state,'ready');assert.equal(t.armed.length,1);
 t.feed(.35,41*deg);assert(t.c.steer>.30&&t.c.steer<.50,'a medium right turn gives medium steering');
 t.feed(.35,-41*deg);assert(t.c.steer<-.30&&t.c.steer>-.50,'a medium left turn gives medium steering');
 t.feed(.8,85*deg);assert(t.c.steer>.97,'full steering remains bounded');
 t.feed(.8);assert(Math.abs(t.c.steer)<.01);
 assert(t.steers.every(v=>Number.isFinite(v)&&Math.abs(v)<=1));
 assert.deepEqual(t.actions,[],'steering is not menu navigation');assert.equal(t.armed.length,1);
 const count=t.steers.length;t.feed(1);
 assert.equal(t.steers.length,count,'stationary wheel does not spam UI callbacks');
}
{
 // Neutral is forgiving within 20° on initial quiet grip. It stays fixed
 // through ordinary turns, repeated mode calls, and a paused menu.
 const t=setup('steer',[12*deg,0]);
 t.feed(.26);const neutral=t.c.neutral;assert(near(neutral,12*deg));
 t.feed(.5,[45*deg,0]);assert(t.c.steer>.25);
 t.c.activate('steer');assert(near(t.c.neutral,neutral));
 t.c.activate('nav');t.feed(.25,40*deg);assert(near(t.c.neutral,neutral));
 t.c.activate('steer');t.feed(.3,40*deg);assert.equal(t.c.state,'settling');
 t.feed(.17,[12*deg,0]);assert.equal(t.c.state,'ready');
 assert(near(t.c.neutral,neutral));assert.equal(t.armed.length,2);
 t.c.recenter();t.feed(.25,[6*deg,0]);assert(near(t.c.neutral,6*deg));
 t.c.activate('off');assert.equal(t.c.neutral,null);t.feed(.5,30*deg);
 assert.equal(t.c.steer,0);assert.equal(t.c.state,'off');
}
{
 const t=setup();
 t.feed(.6,[70*deg,0]);assert.equal(t.c.state,'settling','pole-up does not acquire');
 t.feed(.4,0,null,[0,0,1.5]);assert.equal(t.c.state,'settling','moving grip does not acquire');
 t.feed(.25);assert.equal(t.c.state,'ready');assert.equal(t.armed.length,1);
 t.feed(1,x=>.38*Math.sin(x*6));assert.deepEqual(t.actions,[],'normal steering does not pause');assert.deepEqual(t.faults,[]);
 t.tap('red');t.tap('blue');t.tap('green');assert.deepEqual(t.actions,[],'no steering tap can start/choose another game');
 t.shake();assert.deepEqual(t.actions,[],'shaking cannot pause driving');t.doubleBlue();assert.deepEqual(t.actions,['menu'],'two distinct blue taps pause while steering');
 t.feed(.5);assert.deepEqual(t.actions,['menu'],'shake release cannot double-trigger');
}
{
 const t=setup('steer',[70*deg,0]);t.feed(.3);
 assert.equal(t.c.state,'settling');t.doubleBlue([70*deg,0]);
 assert.deepEqual(t.actions,['menu'],'player can pause even during initial grip acquisition');
}
{
 const t=setup('nav');t.feed(.45);assert.equal(t.c.state,'ready');
 t.tap('red');t.tap('blue');t.tap('green');
 assert.deepEqual(t.actions,['right','left','select'],'menu uses shared color actions');
 assert(t.steers.every(v=>v===0),'menu never sends steering');
 t.shake();assert.deepEqual(t.actions,['right','left','select','menu']);
 t.feed(.5);t.feed(.27,0,[0,0,0]);t.feed(.30);assert(!t.actions.includes('back'),'drop cannot back');
 t.c.activate('off');t.tap('green');
 assert(!t.actions.slice(4).length,'leaving racing stops the input route');
}
{
 const t=setup();t.feed(.25);t.feed(.45,70*deg);assert(t.c.steer>.8);
 assert.equal(t.jump(TUNING.staleMs+1).state,'waiting');
 assert.equal(t.c.steer,0);assert.deepEqual(t.faults,['stale']);
 t.jump(5000);assert.deepEqual(t.faults,['stale'],'stale frames notify once');
 // Held off center after gap never steers until returned to center.
 t.feed(.4,30*deg);assert.equal(t.c.state,'settling');assert.equal(t.c.steer,0);
 t.feed(.2);assert.equal(t.c.state,'ready');assert.equal(t.armed.length,2);
 t.c.setReady(false);assert.equal(t.c.state,'waiting');assert.equal(t.c.neutral,null);
 t.feed(.5,25*deg);assert.equal(t.c.steer,0);assert.deepEqual(t.faults,['stale','connection']);
 t.c.setReady(false);assert.equal(t.faults.length,2);
 t.c.setReady(true);t.feed(.24);assert.equal(t.c.state,'ready');
}
{
 for(const [reason,stimulus] of [
  ['invalid',t=>t.invalid()],['flight',t=>t.feed(.16,0,[0,0,0])]
 ]){
  const t=setup();t.feed(.25);t.feed(.35,48*deg);assert(t.c.steer>.4);
  stimulus(t);assert.equal(t.c.steer,0,reason+' clears steering');assert.deepEqual(t.faults,[reason],reason);
  assert.deepEqual(t.actions,[],reason+' cannot choose a menu item');
 }
 // Strong, intentional supported steering is not a fault at any speed.
 const quick=setup();quick.feed(.25);quick.feed(.35,80*deg,null,[0,0,35]);
 assert(quick.c.steer>.9);assert.deepEqual(quick.faults,[]);assert.deepEqual(quick.actions,[]);
 // A brief unreliable sample decays steering without declaring disconnect.
 const t=setup();t.feed(.25);t.feed(.45,25*deg);const before=t.c.steer;
 t.feed(.035,65*deg,[55,0,0]);assert(t.c.steer<before);assert.deepEqual(t.faults,[]);
}
{
 // Reentrant app transition on stale: the same packet must not be used
 // by the new menu stream, even after onFault immediately pauses the game.
 let clock=0,actions=[],c;
 c=create({onFault:()=>c.activate('nav'),onAction:a=>actions.push(a)},{now:()=>clock});
 c.setReady(true).activate('steer');for(let i=0;i<220;i++){clock+=dt*1000;const q=wheel(0);c.sample(grav(q),zero,dt,q);}
 clock+=800;const q=wheel(40*deg);c.sample(grav(q),zero,dt,q);
 assert.equal(c.mode,'nav');assert.deepEqual(actions,[]);
}
{
 // A player may reposition the ball substantially while navigating pause.
 // The original 13-degree gate could never resume from this steady grip.
 // Racing explicitly recenters on Continue; the new grip is safe and neutral,
 // with the ordinary motion/angle checks still enforced.
 const t=setup();t.feed(.3);assert.equal(t.c.state,'ready');
 t.c.activate('nav');t.feed(.5,[18*deg,42*deg]);
 t.c.activate('steer');t.feed(1,[18*deg,42*deg]);assert.equal(t.c.state,'settling');
 t.c.recenter();
 t.feed(.6,[70*deg,42*deg]);assert.equal(t.c.state,'settling','pole-up still blocked');
 t.feed(.6,[18*deg,42*deg],null,[0,0,1.5]);assert.equal(t.c.state,'settling','moving grip still blocked');
 t.feed(.3,[18*deg,42*deg]);assert.equal(t.c.state,'ready','steady repositioned grip can resume');
 assert(near(t.c.neutral,18*deg));
 t.feed(.5,[18*deg,42*deg]);assert(Math.abs(t.c.steer)<.01&&Math.abs(t.c.throttle)<.01,'new grip does not generate unintended steering or throttle');
 t.feed(.5,[59*deg,42*deg]);assert(t.c.steer>.3,'steering works from the new grip');
 assert.equal(t.armed.length,2,'one fresh ready event after explicit resume');
}
console.log('Racing controls: calibrated left/right wheel polarity, gentle neutral and bounded response, pause/resume without recenter, no input overlap, color menu taps, double-blue pause during play and shake in setup, stale/invalid/drop safeguards and route teardown passed (synthetic).');

{
 const t=setup();t.feed(.4);
 t.feed(.72,x=>.25*Math.sin(x*2*Math.PI*5),(x,q)=>{const a=grav(q);a[2]+=.8*G*Math.sin(x*2*Math.PI*5);return a},x=>[0,0,7.85*Math.cos(x*2*Math.PI*5)]);
 t.feed(.5);assert.deepEqual(t.actions,[],'vigorous steering with shake-like acceleration never pauses');assert.deepEqual(t.faults,[]);
 t.shake();assert.deepEqual(t.actions,[],'shake does not pause');t.doubleBlue();assert.deepEqual(t.actions,['menu'],'double-blue still pauses');
}

{
 const t=setup();t.feed(.3);
 t.feed(.8,[0,45*deg]);assert(t.c.throttle>.99);assert(Math.abs(t.c.steer)<.01);
 t.feed(.8,[0,-10*deg]);assert(t.c.throttle<-.53&&t.c.throttle>-.60);assert(Math.abs(t.c.steer)<.01);
 t.feed(.8,[75*deg,45*deg]);assert(t.c.steer>.99);assert(Math.abs(t.c.roll-75*deg)<2*deg,'on-screen wheel follows the real ball angle');assert(t.c.throttle>.99);
 t.feed(2,[40*deg,45*deg]);assert(t.c.steer>.3&&t.c.steer<.5);assert(t.c.throttle>.99,'hold the same tilt, no rotating');
 t.feed(.8);assert(Math.abs(t.c.steer)<.01&&Math.abs(t.c.throttle)<.01);
}
assert.equal(throttleFor(45*deg,0),1);
assert.equal(throttleFor(90*deg,0),1);
assert(throttleFor(-10*deg,0)<-.5,'back ten degrees commands actual reverse');
assert(throttleFor(-5*deg,0)>-.5,'small backward tilt brakes');
assert.equal(throttleFor(-24*deg,0),-1);
assert.equal(steeringFor(75*deg,0),1);assert(steeringFor(8*deg,0)<.06,'small wrist turns are gentle');assert(steeringFor(22*deg,0)<.25,'22 degrees is no longer full lock');assert(steeringFor(60*deg,0)>.6,'big turns are sharp');
console.log('Wheel-hold steering (blue left, red right), 45-degree lean and 10-degree reverse thresholds passed.');

{
 const t=setup();t.feed(.3);const a=grav(wheel(0));a[1]-=1.9*G;
 t.feed(.008,0,a,[0,3.5,0]);t.feed(.58);
 assert.deepEqual(t.hints,[true],'first soft blue tap immediately asks for another');
 t.feed(.008,0,a);t.feed(.32);
 assert.deepEqual(t.actions,['menu'],'a slower held-grip double tap pauses');
 assert.deepEqual(t.hints,[true,false],'second tap clears prompt');
}

// Race-only transport forgiveness: the existing tests above still verify
// unchanged steering, pause gesture, practice, align and disconnect behavior.
{
 const t=setup();t.feed(.3);t.c.setDriving(true);
 t.feed(.4,70*deg);const neutral=t.c.neutral,before=t.c.steer;
 t.invalid();assert.equal(t.c.state,'ready');assert.equal(t.c.steer,before);assert.equal(t.c.snapshot().health.rejectedSamples,1);
 t.feed(.15,25*deg);assert.deepEqual(t.recoveries,[]);assert.deepEqual(t.faults,[]);
 t.jump(RECOVERY.holdMs+20);assert(t.c.snapshot().health.recovering);assert.equal(t.c.steer,0);assert.equal(t.recoveries[0].cause,'stale');
 t.burst(160,25*deg);assert(t.c.snapshot().health.recovering,'queued packets in one callback cannot end hold');
 t.feed(.20,70*deg);assert(!t.c.snapshot().health.recovering);assert(t.c.steer>.7,'off-center steering auto-recovers');
 assert.equal(t.c.neutral,neutral);assert.equal(t.armed.length,1,'no manual or new neutral acquisition');
 assert.deepEqual(t.recoveries.map(x=>x.active),[true,false]);assert.deepEqual(t.faults,[]);
 t.doubleBlue(25*deg);assert.deepEqual(t.actions,['menu'],'real double-blue unchanged after recovery');
 assert(t.diagnostics.some(x=>x.event==='double-blue'&&x.pairGapMs>0));
}
{
 const t=setup();t.feed(.3);t.c.setDriving(true);for(let i=0;i<300;i++)t.invalid();
 assert(t.c.snapshot().health.recovering);assert.equal(t.recoveries[0].cause,'invalid');assert.deepEqual(t.faults,[]);
 t.feed(.2,12*deg);assert(!t.c.snapshot().health.recovering);assert.deepEqual(t.faults,[]);
 t.jump(RECOVERY.holdMs+1);t.jump(RECOVERY.hardMs);assert.deepEqual(t.faults,['stale']);
 assert(t.diagnostics.some(e=>e.event==='fault'&&e.cause==='stale'&&e.validGapMs>=RECOVERY.hardMs));
}
for(const [cause,stimulus] of [
 ['connection',t=>t.c.setReady(false)],['flight',t=>t.feed(.16,0,[0,0,0])]
]){
 const t=setup();t.feed(.3);t.c.setDriving(true);t.jump(RECOVERY.holdMs+1);stimulus(t);
 assert.deepEqual(t.faults,[cause],cause+' must hard-pause even during recovery');
 assert.equal(t.c.steer,0);
}
{
 const t=setup();t.feed(.3);t.c.setDriving(true);t.jump(RECOVERY.holdMs+20);
 t.feed(.04,20*deg);t.invalid();t.feed(.04,20*deg);assert(t.c.snapshot().health.recovering,'bad packet restarts fresh window');
 t.feed(.10,20*deg);assert(!t.c.snapshot().health.recovering);
}
console.log('Race motion recovery: isolated malformed samples ignored, sub-timeout hold and automatic tilted resume, batched data rejected until fresh, sustained loss and all safety faults still hard-pause, normal double-blue logged.');

{
 const t=setup();t.feed(.4);t.tap('green');t.tap('red');assert.deepEqual(t.actions,[],'green and red taps do nothing while racing');
 t.c.setHoldTaps(true);t.feed(.3);t.doubleBlue();assert.deepEqual(t.actions,['menu'],'double blue still goes back');
 t.feed(.3);t.tap('green');assert.deepEqual(t.actions,['menu','start'],'one green tap starts from the hold screen');
 t.tap('red');assert.deepEqual(t.actions,['menu','start','lesson-skip'],'one red tap skips the lesson');
 t.feed(1.2,x=>.7*Math.sin(x*5));t.feed(.6,x=>-.9*Math.sin(x*7));t.feed(.4);assert.deepEqual(t.actions,['menu','start','lesson-skip'],'turning the wheel is not a tap');
 const a=grav(wheel(0)).map(v=>v*1.5);t.feed(.05,0,a);t.feed(.05,0,[0,0,0]);t.feed(.5);assert.deepEqual(t.actions,['menu','start','lesson-skip'],'a toss no longer skips');
 t.c.setHoldTaps(false);t.feed(.4);t.tap('green');t.tap('red');assert.deepEqual(t.actions,['menu','start','lesson-skip']);
 console.log('Hold screen taps: green starts, red skips, only when opted in; steering and tosses never tap; blue double tap intact.');
}

{
 // The old red-facing grip (blue/red axis pointing at the player, turned
 // about that axis) keeps the axis flat, so it no longer steers.
 const old=(roll)=>{const a=-Math.PI/2,w=Math.cos(a/2),z=Math.sin(a/2),c=Math.cos(roll/2),s=Math.sin(roll/2);return [w*c,-z*s,w*s,z*c]};
 for(const r of [-60,-30,30,60])assert(Math.abs(wheelAngle(old(r*deg)))<1e-6,'red-facing turn is not the wheel');
 let clock=0;const c=create({},{now:()=>clock});c.setReady(true).activate('steer');
 const feed=(sec,q)=>{for(let i=0;i<Math.round(sec/dt);i++){clock+=dt*1000;c.sample(grav(q),zero,dt,q);}};
 feed(.3,old(0));assert.equal(c.state,'ready');feed(.6,old(50*deg));assert(Math.abs(c.steer)<.01,'turning the old way does nothing');
 feed(.6,[...wheel(50*deg)]);assert(c.steer>.5,'the wheel hold steers');
 console.log('Only the wheel hold steers; the old red-facing turn does not.');
}

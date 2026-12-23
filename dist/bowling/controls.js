/* BallZ Bowling input adapter: exclusively consumes the existing calibrated
 * BLE stream when Bowling owns the route. This does not edit the detector,
 * BLE engine, preferences, Putt Club, or any shared menu navigator.
 * Body +Y is blue, world +Y is up. Floor roll power is angular speed (not
 * travel distance), and aim is relative tilt/heading, not compass heading.
 */
(function(root){
'use strict';
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
// At the real 18.29 m deck the ±.040 rad limit still reaches a gutter.
// Tiny adjustments are useful on a 1.07 m lane; larger wrist turns no
// longer instantly aim several metres to the side.
const MAX_AIM=.040;
const rad=v=>clamp(Number.isFinite(v)?v:0,-MAX_AIM,MAX_AIM);
const pct=v=>clamp(Number.isFinite(v)?v:60,0,100);
const valid=(v,n)=>Array.isArray(v)&&v.length===n&&v.every(Number.isFinite);
const now=()=>typeof root.performance?.now==='function'?root.performance.now():Date.now();
const RECOVERY=Object.freeze({holdMs:180,hardMs:2200,freshMs:80,freshSeconds:.08});
const TAU=2*Math.PI, AIM_SCALE=.040, DIAL_SCALE=.035;
// Inverse-rotate world up to controller coordinates; the exact same
// convention is used by BallZPuttMotion.upward and the existing navigator.
function bodyUp(q){const [w,x,y,z]=q;return [2*(x*y+w*z),1-2*(x*x+z*z),2*(y*z-w*x)];}
function quiet(a,g){const m=Math.hypot(...a);return m>8.3&&m<11.4&&Math.hypot(...g)<.70;}
function upright(a,g){return quiet(a,g)&&a[1]/Math.hypot(...a)>.82;}
function engines(){
 let Impact=typeof ImpactDetector==='function'?ImpactDetector:root.ImpactDetector,Shake=typeof ShakeDetector==='function'?ShakeDetector:root.ShakeDetector;
 if(typeof module!=='undefined'&&typeof require==='function'){
  const events=require('../motion-events.js');Impact=Impact||events.ImpactDetector;Shake=Shake||events.ShakeDetector;
 }
 const Internet=root.BallZInternet||(typeof require==='function'?require('../internet-engine.js'):null);
 const Roll=root.BallZRollLab||(typeof require==='function'?require('../roll-lab-core.js'):null);
 const Putt=root.BallZPuttMotion||(typeof require==='function'?require('../putt-motion.js'):null);
 const Menu=root.BallZMenuMotion||(typeof require==='function'?require('../console-controls/motion-menu-core.js'):null);
 if(Menu&&!root.BallZMenuMotion&&typeof module!=='undefined')root.BallZMenuMotion=Menu;
 return {Impact,Shake,Internet,Roll,Putt,Menu};
}
class BowlingControls{
 constructor(callbacks={},options={}){
  this.clock=options.now||now;this.callbacks=callbacks;this.e=engines();this.lastSample=null;
  this.configure('twist');
 }
 emit(name,value){const cb=this.callbacks[name];if(typeof cb==='function')cb(value);}
 pauseHint(waiting){if(waiting!==this.pauseWaiting){this.pauseWaiting=waiting;this.emit('onPauseHint',waiting);}}
 status(message){if(message!==this.message){this.message=message;this.emit('onStatus',message);}}
 publishAim(v,force=false){this.aim=rad(v);if(force||!Number.isFinite(this.sentAim)||Math.abs(this.aim-this.sentAim)>=.0002){this.sentAim=this.aim;this.emit('onAim',this.aim);}return this.aim;}
 publishPower(v,force=false){this.power=pct(v);if(force||!Number.isFinite(this.sentPower)||Math.abs(this.power-this.sentPower)>=1){this.sentPower=this.power;this.emit('onPower',this.power);}return this.power;}
 configure(mode='twist',options={}){
  this.stop();this.mode=['roll','toss','twist'].includes(mode)?mode:'twist';this.space=options.space==='open'?'open':'compact';
  const {Internet,Impact,Shake,Roll,Putt,Menu}=this.e=engines();
  this.available=!!(Internet&&Impact&&Shake&&Roll&&Putt&&Menu);
  // Read existing compact/open full-scale calibration, but never write a
  // shared play-space preference from Bowling.
  const scale=root.BallZPlaySpace?.profile(this.space)?.fullScale||(this.space==='open'?21:12.5);
  this.roll=Roll?new Roll.RollLabInput(scale).setAimTuning({leanGain:.98,headingGain:.38,timeConstant:.115,maxRate:1.25,sticky:true}):null;
  this.retrieve=Roll?new Roll.RetrieveGate():null;
  this.toss=Putt?new Putt.TossInput():null;
  this.pauseGesture=Menu?.BluePauseGesture&&Impact?new Menu.BluePauseGesture(Impact):null;
  this.motion=Internet&&Impact&&Shake?new Internet.MotionInput({Impact,Shake,gameplayPause:true}):null;
  this.nav=Menu?.ButtonNavigation&&this.motion?new Menu.ButtonNavigation(new Internet.MotionInput({Impact,Shake}),Shake):null;
  this.aim=0;this.sentAim=NaN;this.power=60;this.sentPower=NaN;this.message='';this.state='off';this.pending=false;this.recovery=null;this.lastSample=null;
  this.settle=0;this.pauseWaiting=false;this.standalonePause=false;this.recoveryQuiet=0;this.navStarted=false;this.rollRetry=false;this.resetPinch();
  return this;
 }
 stop(){this.pauseGesture?.reset();this.pauseHint(false);if(this.motion?.enabled)this.motion.stop();this.nav?.stop();this.navStarted=false;this.pending=false;this.breakRecoveryContinuity();this.state='off';this.lastSample=null;this.hold=null;this.rejected=0;this.settle=0;return this;}
 // Navigation owns only setup/pause/handoff/finish screens; it never shares
 // a packet with the gameplay dial or the virtual launch path.
 navigation(){this.pauseGesture?.reset();this.pauseHint(false);if(this.motion?.enabled)this.motion.stop();this.nav?.stop();this.navStarted=false;this.pending=false;this.hold=null;this.state='navigation';this.message='';return this;}
 // A real connection interruption clears gesture/collection continuity but
 // does not discard a released shot. No new launch is armed here.
 connectionInterrupted(){this.pauseGesture?.reset();this.pauseHint(false);this.motion?.stop();this.nav?.stop();this.breakRecoveryContinuity();this.lastSample=null;this.hold=null;}
 // Resume a suspended virtual ball animation without enabling a new shot.
 observeRecovery(){if(this.motion?.enabled)this.motion.stop();this.nav?.stop();this.navStarted=false;this.pending=false;this.hold=null;this.state='spent';return this;}
 startShot(initialAim=0){
  this.lastSample=this.clock();this.hold=null;this.rejected=0;
  this.pauseGesture?.reset();this.pauseHint(false);  this.nav?.stop();this.navStarted=false;if(this.motion?.enabled)this.motion.stop();this.message='';this.pending=true;
  this.publishAim(initialAim,true);this.publishPower(this.mode==='twist'?60:0,true);
  if(!this.available){this.pending=false;this.state='off';this.status('Motion input unavailable · use on-screen controls');return this;}
  if(this.recovery){this.state='retrieving';this.recoveryStatus();return this;}
  this.arm();return this;
 }
 setAim(angle){
  if(this.state==='spent'||this.state==='retrieving'||this.roll?.state==='motion'&&this.mode==='roll')return this.aim;
  this.publishAim(angle,true);
  if(this.mode==='roll'&&['place','ready'].includes(this.roll?.state)){
   const target=this.aim/AIM_SCALE,change=target-this.rollAimRaw;
   this.roll.angle=this.e.Roll.wrap(this.roll.angle+change);this.roll.baseAngle=this.e.Roll.wrap(this.roll.baseAngle+change);
   this.rollAnglePrevious=this.roll.angle;this.rollAimRaw=target;
  }
  return this.aim;
 }
 setPower(power){if(this.state==='spent'||this.state==='retrieving')return this.power;return this.publishPower(power,true);}
 armRoll(){this.roll.arm('tilt',this.aim/AIM_SCALE);this.rollAimRaw=this.aim/AIM_SCALE;this.rollAnglePrevious=this.roll.angle;}
 readRollAim(){
  // RollLab's raw relative angle is circular; this lane angle is not.
  // Unwrap motion, then clamp only the displayed value. Never shift the
  // physical neutral when a player reaches an intentional gutter aim.
  const raw=this.roll.angle;this.rollAimRaw+=this.e.Roll.wrap(raw-this.rollAnglePrevious);this.rollAnglePrevious=raw;
  return rad(this.rollAimRaw*AIM_SCALE);
 }
 arm(){
  this.pending=false;if(this.motion?.enabled)this.motion.stop();this.settle=0;this.stage='aim';
  if(this.mode==='roll'){
   this.armRoll();this.rollRetry=false;this.state='roll';this.status('Green down. Red right. Hold still.');
  }else{this.state='dial';this.status('Blue side up. Hold still.');}
 }
 resetPinch(baseline=null){this.pinch={baseline,state:'wait',age:0,lift:0,impulse:0,brake:0,quiet:0,gap:0,brakeAge:0};}
 breakRecoveryContinuity(){
  if(this.recovery==='roll'){this.retrieve?.reset();this.resetPinch();}
  else if(this.recovery==='toss')this.toss?.recoverFromGap();
  else if(this.recovery)this.recoveryQuiet=0;
 }
 observePinch(a,g,q,dt){
  // A pole-pinch pickup can lift the ball without visibly tilting its
  // groove. Accept only a sustained, low-spin upward push followed by
  // braking and a quiet hold, AFTER a settled stop. A short impact, floor
  // rocking, roll-back, or arbitrary stillness is not pickup evidence.
  // Like the shared detector, an IMU cannot prove actual floor contact.
  if(this.retrieve.state!=='collect'){if(this.pinch.baseline!==null||this.pinch.state!=='wait')this.resetPinch();return false;}
  const mag=Math.hypot(...a),sp=Math.hypot(...g),up=this.e.Putt.upward(a,q),lat=Math.sqrt(Math.max(0,mag*mag-up*up));
  const tilt=this.e.Roll.pose(q)?.tilt??Math.PI/2;
  let p=this.pinch;
  if(p.baseline===null)p.baseline=clamp(up,8.8,10.8);
  const base=p.baseline,excess=up-base;
  if(mag<6.5||mag>17||lat>2.8||sp>1.25||Math.abs(g[1])>.75||tilt>.55){this.resetPinch(base);return false;}
  if(p.state==='wait'){
   if(Math.abs(excess)<.45&&sp<.55)p.baseline=clamp(base+(up-base)*Math.min(1,dt*3),8.8,10.8);
   if(excess>=1.05&&sp<.9){p.state='lift';p.lift=dt;p.impulse=excess*dt;}
   return false;
  }
  p.age+=dt;
  if(p.age>.80){this.resetPinch(base);return false;}
  if(p.state==='lift'){
   if(excess>=.75){p.lift+=dt;p.impulse+=excess*dt;p.gap=0;}
   else if(excess<=-.55||Math.abs(excess)<.4){
    if(p.lift<.075||p.impulse<.085){this.resetPinch(base);return false;}
    p.state='brake';p.brake=excess<=-.55?dt:0;
   }else if((p.gap+=dt)>.015){this.resetPinch(base);return false;}
   if(p.lift>.32){this.resetPinch(base);return false;}
  }else if(p.state==='brake'){
   p.brakeAge+=dt;if(p.brakeAge>.25&&p.brake<.035){this.resetPinch(base);return false;}
   if(excess<=-.55)p.brake+=dt;
   else if(Math.abs(excess)<.50){if(p.brake>=.035)p.state='hold';}
   else if(excess>.75){this.resetPinch(base);return false;}
  }else if(p.state==='hold'){
   if(Math.abs(excess)<.50&&sp<.55)p.quiet+=dt;else{this.resetPinch(base);return false;}
   if(p.quiet>=.24)return true;
  }
  return false;
 }
 recover(a,g,q,dt){
  if(!this.recovery)return true;
  if(this.recovery==='roll'){
   this.retrieve.push(a,g,q,dt);
   // The shared gate recognizes deliberate off-groove handling/hold or a
   // blue-up quiet grip. Bowling can also accept a careful pole-pinch lift.
   // The next shot still needs a fresh, deliberate groove placement.
   const pinched=this.observePinch(a,g,q,dt);
   if(this.retrieve.state!=='ready'&&!this.retrieve.canContinueDial&&!this.retrieve.canContinueHole&&!pinched)return false;
  }else if(this.recovery==='toss'){
   this.toss.push(a,g,q,dt);if(!this.toss.recovered)return false;
  }else{
   this.recoveryQuiet=quiet(a,g)?this.recoveryQuiet+dt:0;if(this.recoveryQuiet<.40)return false;
  }
  this.recovery=null;this.recoveryQuiet=0;this.resetPinch();return true;
 }
 recoveryStatus(){
  if(this.recovery==='roll'){
   this.status(this.retrieve.state==='stop'?'Let Ball2 come to rest.':this.retrieve.state==='collect'?'Pick up Ball2 · blue side up if needed.':this.state==='navigation'?'Hold Ball2 still.':'Place Ball2 on the green groove.');
  }else this.status(this.recovery==='toss'?'Toss registered.':'Hold Ball2 still.');
 }
 launch(angle,power){
  if(!['roll','dial','toss'].includes(this.state)||this.recovery)return;
  this.publishAim(angle,true);this.publishPower(power,true);this.recovery=this.mode;
  if(this.mode==='roll'){this.retrieve.reset();this.resetPinch();}
  this.recoveryQuiet=0;if(this.motion?.enabled)this.motion.stop();this.pending=false;this.state='spent';
  this.status(this.mode==='roll'?'Let Ball2 come to rest.':this.mode==='toss'?'Toss registered.':'Nice roll! Hold still.');
  // Floor rotation about the green groove is forward roll, NOT measured
  // side spin. Do not fabricate a hook from the axial direction; the UI
  // may offer a separate deliberate hook option if desired.
  this.emit('onLaunch',{angle:this.aim,power:clamp(this.power,4,100),hook:0});
 }
 get awaitingShot(){return ['roll','dial','toss','retrieving'].includes(this.state)}
 health(time=this.clock()){
  if(!this.awaitingShot||this.lastSample===null)return null;
  const age=time-this.lastSample;
  if(age>=RECOVERY.hardMs)return this.hold?.cause||'stale';
  if(age>=RECOVERY.holdMs)this.startHold(time,'stale');
  return null;
 }
 startHold(time,cause){
  if(this.hold)return;
  this.hold={cause,since:this.lastSample??time,goodAt:null,seconds:0};
  this.gap();
  this.emit('onDiagnostic',{event:'hold',cause,gapMs:Math.round(time-this.hold.since)});
 }
 snapshot(){return {state:this.state,recovering:!!this.hold,rejected:this.rejected||0,lastValidAgeMs:this.lastSample===null?null:Math.round(this.clock()-this.lastSample)}}
 gap(){
  // Throw away an incomplete classifier window; never extrapolate missing
  // sensor packets into a launch. A previous completed shot stays spent.
  this.breakRecoveryContinuity();this.pauseGesture?.reset();this.pauseHint(false);
  if(this.state==='roll'){this.armRoll();this.rollRetry=true;}
  if(this.state==='toss')this.toss.arm();
  if(this.state==='dial'){if(this.motion?.enabled)this.motion.stop();this.settle=0;}
  if(this.state==='navigation'){this.nav?.stop();this.navStarted=false;}
  this.status('Signal paused · hold Ball2 still');
 }
 sample(a,g,q,dt){
  if(this.state==='off'||!this.available)return;
  const time=this.clock(),lost=this.lastSample!==null&&time-this.lastSample>900;
  const good=valid(a,3)&&valid(g,3)&&valid(q,4)&&Math.abs(Math.hypot(...q)-1)<=.04&&Number.isFinite(dt)&&dt>0&&dt<=.025;
  if(this.awaitingShot){
   if(!good){this.rejected++;this.startHold(time,'invalid');this.hold.goodAt=null;this.hold.seconds=0;return;}
   if(this.health(time))return;
   this.lastSample=time;
   if(this.hold){
    // Never finish an interrupted physical roll/toss. Its existing classifier
    // was rearmed by gap(); require fresh, quiet packets before forwarding.
    const h=this.hold;
    if(!quiet(a,g)){h.goodAt=null;h.seconds=0;return;}
    if(h.goodAt===null)h.goodAt=time;h.seconds+=dt;
    if(time-h.goodAt<RECOVERY.freshMs||h.seconds<RECOVERY.freshSeconds)return;
    this.hold=null;this.emit('onDiagnostic',{event:'recovered',cause:h.cause,rejected:this.rejected,gapMs:Math.round(time-h.since)});return;
   }
  }else{
   if(!good||lost){this.gap();if(good)this.lastSample=time;return;}
   this.lastSample=time;
  }
  // One owner per sample: the active handheld MotionInput handles its own
  // pause pair. A stationary pre-roll ball can be sideways (green groove
  // down), so don't require a pole-up hold for its deliberate blue taps.
  // Reject hard floor impacts and axial roll onset before the detector can
  // pair them; actual rolling, flight and unconfirmed retrieval stay blocked.
  const held=this.e.Roll.pose(q)?.tilt>1.27;
  const preRoll=this.state==='roll'&&['place','ready'].includes(this.roll?.state);
  const floorMotion=preRoll&&!held&&(Math.hypot(...a)>3.7*9.81||
   Math.abs(g[1])>.48&&Math.abs(g[1])/Math.max(.001,Math.hypot(...g))>=.55);
  const standalone=!this.motion?.enabled&&!this.recovery&&!floorMotion&&
   (preRoll||held&&(this.state==='dial'||this.state==='spent'));
  if(standalone!==this.standalonePause){this.pauseGesture?.reset();this.standalonePause=standalone;}
  if(standalone){if(this.pauseGesture?.push(a,g,dt)?.pause){this.pauseHint(false);this.emit('onMenu');return;}this.pauseHint(!!this.pauseGesture?.waiting);}
  else {if(this.pauseGesture?.waiting)this.pauseGesture.reset();if(!this.motion?.enabled)this.pauseHint(false);}

  if(this.recovery){
   if(!this.recover(a,g,q,dt)){if(this.state==='retrieving'||this.state==='navigation'||this.state==='spent')this.recoveryStatus();return;}
   if(this.state==='retrieving'&&this.pending){this.arm();return;}
   if(this.state==='spent')this.status('Watch your shot');
  }
  if(this.state==='spent'||this.state==='retrieving')return;
  if(this.state==='navigation'){
   if(!this.navStarted){this.nav.start();this.navStarted=true;}
   this.nav.push(a,g,dt,bodyUp(q));const ev=this.nav.frame();
   if(ev.action==='fault'){this.navStarted=false;this.status('Hold Ball2 still');return;}
   this.status(ev.state==='ready'?'Ball2 ready · tap green to choose':'Hold Ball2 still');
   if(ev.action==='menu')this.emit('onMenu');else if(ev.action)this.emit('onAction',ev.action);
   return;
  }
  if(this.state==='roll'){
   this.roll.push(a,g,q,dt);
   if(this.roll.state==='spent'&&this.roll.result){this.launch(this.aim,this.roll.result.power);return;}
   if(this.roll.state==='rejected'){
    this.armRoll();this.rollRetry=true;if(this.motion?.enabled)this.motion.stop();this.status('Set Ball2 down · try a gentle roll.');return;
   }
   if(this.roll.state==='place'){this.publishPower(0);this.status(this.rollRetry?'Set Ball2 down · try a gentle roll.':'Green down. Red right. Hold still.');}
   if(this.roll.state==='ready'){
    const angle=this.readRollAim();
    this.rollRetry=false;this.publishAim(angle);this.publishPower(0);this.status(this.roll.reason==='Roll too small to measure'?'Try a slightly longer gentle roll':'Tilt to aim · roll forward gently');
   }
   if(this.roll.state==='motion'){
    if(this.motion?.enabled)this.motion.stop();this.status('Roll detected!');
    if(this.roll.candidate)this.publishPower(this.e.Roll.powerFor(this.roll.candidate.peak,this.roll.fullScale));
   }else if(this.motion?.enabled)this.motion.stop();
   return;
  }
  if(this.state==='toss'){
   this.toss.push(a,g,q,dt);
   if(this.toss.state==='spent'&&this.toss.result){this.launch(this.aim,this.toss.result.power);return;}
   if(this.toss.state==='motion'){
    if(this.motion?.enabled)this.motion.stop();this.status('Gentle upward toss');this.publishPower(clamp(100*Math.pow(Math.max(0,this.toss.impulse)/1.9,.9),0,100));
   }else if(this.toss.state==='ready'){
    this.status('Toss upward gently');
    if(!this.motion.enabled)this.motion.start();this.motion.push(a,g,dt);const signal=this.motion.drain();
    this.pauseHint(!!this.motion.bluePause?.waiting);if(signal.events.some(e=>e.type==='pause')){this.pauseHint(false);this.emit('onMenu');return;}
    if(signal.events.some(e=>e.type==='tap'&&e.color==='red')){this.state='dial';this.stage='aim';this.motion.stop();this.settle=0;this.status('Blue side up. Hold still.');}
   }else {if(this.motion?.enabled)this.motion.stop();this.publishPower(0);this.status(this.toss.retry?'Toss upward gently':'Toss upward gently');}
   return;
  }
  if(this.state==='dial'){
   if(!this.motion.enabled){
    this.settle=upright(a,g)?this.settle+dt:0;
    if(this.settle>=.30){this.motion.start();this.settle=0;this.status(this.stage==='aim'?'Twist to aim · tap green to lock':'Twist for power · tap green to roll');}
    else this.status('Blue side up. Hold still.');
    return;
   }
   this.motion.push(a,g,dt,'pole');const signal=this.motion.drain();
   if(signal.events.some(e=>e.type==='flight'||e.type==='signalLost')){this.motion.stop();this.settle=0;this.status('Blue side up. Hold still.');return;}
   this.pauseHint(!!this.motion.bluePause?.waiting);if(signal.events.some(e=>e.type==='pause')){this.pauseHint(false);this.emit('onMenu');return;}
   const tap=signal.events.find(e=>e.type==='tap');
   if(tap?.color==='groove'){
    if(this.stage==='aim'){
     this.motion.stop();this.settle=0;
     if(this.mode==='toss'){this.toss.arm();this.state='toss';this.publishPower(0,true);this.status('Toss upward gently');}
     else {this.stage='power';this.status('Blue side up. Hold still.');}
    }else this.launch(this.aim,this.power);
    return;
   }
   const mag=Math.hypot(...a),pose=mag>7.0&&mag<13.5&&a[1]/mag>.72;
   if(!pose)return;
   const sign=this.e.Internet.safeGet('ballz-price-prefs-v1')?.reverse?-1:1;
   if(this.stage==='aim'){
    const step=tap?0:signal.rawTwist*TAU*DIAL_SCALE*sign;
    this.publishAim(this.aim+step);
   }else{
    const step=tap?0:signal.rawTwist*90*sign;
    this.publishPower(this.power+step);
   }
  }
 }
}
BowlingControls.MAX_AIM=MAX_AIM;BowlingControls.RECOVERY=RECOVERY;
root.BallZBowlingControls=BowlingControls;
if(typeof module!=='undefined')module.exports=BowlingControls;
})(typeof globalThis!=='undefined'?globalThis:this);

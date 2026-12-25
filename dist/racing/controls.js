/* BallZ Racing's exclusive, read-only motion adapter.
 * Ball2 is held like a small steering wheel: one hand on each side, blue in
 * the left hand, red in the right, the green seam running straight up the
 * middle toward the player. Turning it like a wheel tips the blue/red axis,
 * so steering is read from gravity alone (accelerometer-corrected pose, no
 * compass or heading). Leaning it forward/back is an optional speed input.
 * The calibrated quaternion is used as a gravity-relative wheel angle, not
 * as a second device calibration.
 *
 * No writes to the BLE engine, shared calibration, motion thresholds, global
 * menu owner or other games. Use this adapter only while Racing owns its
 * route. ButtonNavigation owns menus. BluePauseGesture owns pause during steering.
 */
(function(root,factory){
 'use strict';
 const api=factory(root);
 if(typeof module==='object'&&module.exports)module.exports=api;
 else root.BallZRacingControls=api;
})(typeof globalThis!=='undefined'?globalThis:this,function(root){
 'use strict';
 const DEG=Math.PI/180;
 const TUNING=Object.freeze({
  deadZone:2*DEG,fullTurn:75*DEG,maxNeutral:20*DEG,resumeNeutral:13*DEG,
  fullForward:45*DEG,reverseStart:10*DEG,fullReverse:24*DEG,
  acquireSeconds:.22,resumeSeconds:.16,staleMs:750,
  smoothSeconds:.065,maxRate:14,sendSeconds:1/45
 });
 // Playing-race transport tolerance only. Never alter wheel sensitivity,
 // native Bluetooth health, detector thresholds or alignment/practice timing.
 const RECOVERY=Object.freeze({holdMs:180,hardMs:2200,freshMs:80,freshSeconds:.08});
 const clamp=(x,l,h)=>Math.min(h,Math.max(l,x));
 const valid=(v,n)=>Array.isArray(v)&&v.length===n&&v.every(Number.isFinite);
 const seconds=(v)=>Number.isFinite(v)&&v>0&&v<=.05;
 const now=()=>typeof root.performance?.now==='function'?root.performance.now():Date.now();
 const MESSAGE={
  disconnected:'Connect Ball2 to drive.',
  waiting:'Ball2 signal paused. Hold it still.',
  grip:'Blue left, red right. Hold still.',
  center:'Hold it like a wheel. Hold still.',
  drive:'Ready!',
  nav:'Tap red / blue to browse. Green to choose.',
  settle:'Hold Ball2 still.',
  unsafe:'Keep Ball2 in your hands. Hold it still.'
 };
 // Same body/world axes as the home Living Ball and bowling's bodyUp.
 // +Y on Ball2 is blue; world +Y is up. q = [w,x,y,z], body → world.
 function bodyUp(q){
  const [w,x,y,z]=q;
  return [2*(x*y+w*z),1-2*(x*x+z*z),2*(y*z-w*x)];
 }
 // bodyUp is the world's up direction in Ball2's own frame. In the wheel
 // hold the blue/red axis lies flat, pointing to the player's left. Turning
 // the wheel right lifts the blue (left) side, so the up direction gains a
 // +Y share: the wheel angle is how far the blue/red axis is tipped, right
 // positive. No compass, yaw integration, or heading alignment required.
 // Using the already corrected pose keeps this read-only; accelerations
 // never become steering commands themselves.
 function wheelAngle(q){
  if(!valid(q,4))return null;
  const n=Math.hypot(...q);if(Math.abs(n-1)>.06)return null;
  const u=bodyUp(q.map(x=>x/n));
  return Math.asin(clamp(u[1],-1,1));
 }
 // Rotation about the blue/red axis itself, from the neutral grip: in the
 // wheel hold that is leaning the top of the ball away (+) or back (-).
 function rollAngle(up,ref){
  if(!ref)return 0;
  return -Math.atan2(up[0]*ref[2]-up[2]*ref[0],up[0]*ref[0]+up[2]*ref[2]);
 }
 function steeringFor(angle,neutral,tuning=TUNING){
  if(!Number.isFinite(angle)||!Number.isFinite(neutral))return 0;
  const relative=angle-neutral,mag=Math.max(0,Math.abs(relative)-tuning.deadZone);
  // Absolute roll, not accumulated rotations, used like a real wheel: about
  // a quarter turn each way reaches full lock. Small turns stay gentle for
  // fine lane changes; the response climbs quickly for big, sharp turns.
  const unit=clamp(mag/(tuning.fullTurn-tuning.deadZone),0,1);
  return Math.sign(relative)*(.35*unit+.65*unit*unit);
 }
 // Independent fore/aft easing. At level the car cruises; top away at
 // 45° is max forward. Backward tilt brakes, then commands actual reverse.
 function throttleFor(angle,neutral,tuning=TUNING){
  if(!Number.isFinite(angle)||!Number.isFinite(neutral))return 0;
  const pitch=angle-neutral,d=tuning.deadZone;
  if(pitch>=0)return clamp((pitch-d)/(tuning.fullForward-d),0,1);
  const back=-pitch;
  if(back<=tuning.reverseStart)return -.56*clamp((back-d)/(tuning.reverseStart-d),0,1);
  return -.56-.44*clamp((back-tuning.reverseStart)/(tuning.fullReverse-tuning.reverseStart),0,1);
 }
 function deps(){
  let Impact=typeof ImpactDetector==='function'?ImpactDetector:root.ImpactDetector,
      Shake=typeof ShakeDetector==='function'?ShakeDetector:root.ShakeDetector,
      Internet=root.BallZInternet,Menu=root.BallZMenuMotion;
  if(typeof module==='object'&&module.exports&&typeof require==='function'){
   const events=require('../motion-events.js');Impact=Impact||events.ImpactDetector;Shake=Shake||events.ShakeDetector;
   Internet=Internet||require('../internet-engine.js');
   Menu=Menu||require('../console-controls/motion-menu-core.js');
  }
  return {Impact,Shake,Internet,Menu};
 }
 class SteeringControls{
  constructor(callbacks={},options={}){
   this.callbacks=callbacks;
   this.clock=typeof options.now==='function'?options.now:now;
   this.tuning={...TUNING,...options.tuning};
   this.mode='off';this.ready=false;this.state='off';this.reason=null;
   this.message='';this.neutral=null;this.neutralUp=null;this.progress=0;this.steer=0;this.throttle=0;this.roll=0;
   this.lastSent=NaN;this.lastThrottle=NaN;this.sendAge=0;this.lastAt=null;this.faulted=false;
   this.driving=false;this.holdTaps=false;this.recovery=null;this.invalidStreak=0;this.rejectedSamples=0;
   this.quiet=0;this.neutralSum=0;this.upSum=[0,0];this.neutralTime=0;this.low=0;this.navAge=0;
   const {Impact,Shake,Internet,Menu}=deps();
   this.available=!!(Impact&&Shake&&Internet?.MotionInput&&Menu?.ButtonNavigation&&Menu?.BluePauseGesture);
   this.nav=this.available?new Menu.ButtonNavigation(new Internet.MotionInput({Impact,Shake}),Shake):null;
   this.pause=this.available?new Menu.BluePauseGesture(Impact,{maxGap:.68,quiet:.045,quietWindow:.35}):null;this.pauseWaiting=false;
  }
  emit(event,value){const fx=this.callbacks[event];if(typeof fx==='function')fx(value);}
  snapshot(){return {mode:this.mode,state:this.state,ready:this.ready,available:this.available,
   message:this.message,progress:this.progress,steer:this.steer,roll:this.roll,throttle:this.throttle,reason:this.reason,neutral:this.neutral,
   health:{driving:this.driving,recovering:!!this.recovery,rejectedSamples:this.rejectedSamples,lastValidAgeMs:this.lastAt===null?null:Math.max(0,Math.round(this.clock()-this.lastAt))}};}
  status(state,message,progress=0,reason=null){
   progress=clamp(progress,0,1);
   // Keep controller status updates out of the 800 Hz callback hot path.
   const changed=this.state!==state||this.message!==message||this.reason!==reason||
      Math.floor(progress*12)!==Math.floor(this.progress*12)||(progress===1&&this.progress!==1);
   this.state=state;this.message=message;this.progress=progress;this.reason=reason;
   if(changed)this.emit('onStatus',this.snapshot());
  }
  reportSteer(v,force=false,throttle=0){
   this.steer=clamp(Number.isFinite(v)?v:0,-1,1);
   this.throttle=clamp(Number.isFinite(throttle)?throttle:0,-1,1);
   if(force||this.sendAge>=this.tuning.sendSeconds&&
       (!Number.isFinite(this.lastSent)||Math.abs(this.steer-this.lastSent)>=.009||(!this.steer&&this.lastSent)||Math.abs(this.throttle-this.lastThrottle)>=.009||(!this.throttle&&this.lastThrottle))){
    this.sendAge=0;this.lastSent=this.steer;this.lastThrottle=this.throttle;this.emit('onSteer',this.steer);this.emit('onThrottle',this.throttle);
   }
  }
  pauseHint(waiting){waiting=!!waiting;if(waiting!==this.pauseWaiting){this.pauseWaiting=waiting;this.emit('onPauseHint',waiting);}}
  resetLocal(){
   this.nav?.stop();this.pause?.reset();this.pauseHint(false);
   this.quiet=0;this.neutralSum=0;this.upSum=[0,0];this.neutralTime=0;this.navAge=0;this.low=0;
   this.sendAge=0;
  }
  begin(){
   this.resetLocal();this.recovery=null;this.invalidStreak=0;this.lastAt=this.clock();this.faulted=false;
   this.reportSteer(0,true);
   if(this.mode==='off'){this.status('off','');return;}
   if(!this.ready||!this.available){
    this.status('waiting',this.available?MESSAGE.disconnected:'Motion unavailable. Use keyboard or mouse.',0,'connection');return;
   }
   if(this.mode==='nav'){
    this.nav.start();this.status('settling',MESSAGE.settle);return;
   }
   if(this.holdTaps)this.nav.start();
   this.status('settling',this.neutral===null?MESSAGE.grip:MESSAGE.center);
  }
  activate(mode){
   if(!['off','nav','steer'].includes(mode))return this;
   if(mode===this.mode)return this;
   this.mode=mode;
   if(mode==='off'){this.neutral=null;this.neutralUp=null;}
   this.begin();
   return this;
  }
  // Device readiness is input only.  Repeated phase notifications do not
  // re-arm local neutral, and a loss never requests reconnection itself.
  setReady(ready){
   ready=!!ready;
   if(ready===this.ready)return this;
   this.ready=ready;
   if(!ready){
    this.neutral=null;this.neutralUp=null;
    this.resetLocal();this.lastAt=null;this.reportSteer(0,true);
    if(this.mode!=='off')this.interrupt('connection',MESSAGE.disconnected);
   }else{
    this.begin();
   }
   return this;
  }
  recenter(){
   this.neutral=null;this.neutralUp=null;
   if(this.mode==='steer')this.begin();
   return this;
  }
  // Hold screen and lesson only: one green tap starts, one red tap skips the
  // lesson. Uses the shared menu tap detector beside steering; blue taps stay
  // with the double-blue pause. Never on during a race.
  setHoldTaps(enabled){
   enabled=!!enabled;if(enabled===this.holdTaps)return;this.holdTaps=enabled;
   if(this.mode==='steer'&&this.available&&this.ready){if(enabled)this.nav.start();else this.nav.stop();}
  }
  setLessonSkip(enabled){this.setHoldTaps(enabled);}
  setDriving(enabled){
   enabled=!!enabled;if(enabled===this.driving)return this;
   this.driving=enabled;this.recovery=null;this.invalidStreak=0;
   if(enabled)this.rejectedSamples=0;
   return this;
  }
  get tolerant(){return this.driving&&this.mode==='steer'&&this.state==='ready'&&this.ready;}
  holdMotion(time,cause){
   if(this.recovery)return;
   this.recovery={cause,since:this.lastAt??time,startedAt:time,goodAt:null,goodSeconds:0};
   // Discard all pending tap candidates across the transport gap. Preserve
   // the original physical neutral; never require a driver to straighten up.
   this.pause?.reset();this.pauseHint(false);this.low=0;
   this.reportSteer(0,true);
   this.emit('onRecovery',{active:true,cause,gapMs:Math.round(time-this.recovery.since),rejectedSamples:this.rejectedSamples});
  }
  checkDrivingHealth(time){
   if(!this.tolerant||this.lastAt===null)return true;
   const age=time-this.lastAt,cause=this.invalidStreak?'invalid':'stale';
   if(age>=RECOVERY.hardMs||this.recovery&&time-this.recovery.since>=RECOVERY.hardMs){
    this.interrupt(this.recovery?.cause||cause,MESSAGE.waiting);return false;
   }
   if(age>=RECOVERY.holdMs){
    this.holdMotion(time,cause);
    this.recovery.goodAt=null;this.recovery.goodSeconds=0;
   }
   return true;
  }
  freshMotion(time,dt,safe){
   const r=this.recovery;if(!r)return true;
   if(!safe){r.goodAt=null;r.goodSeconds=0;return false;}
   if(r.goodAt===null)r.goodAt=time;
   r.goodSeconds+=dt;
   // BLE notifications can contain batches: require both elapsed wall time
   // and valid sample time, not a burst of queued data in a single callback.
   if(time-r.goodAt<RECOVERY.freshMs||r.goodSeconds<RECOVERY.freshSeconds)return false;
   this.recovery=null;this.pause?.reset();this.pauseHint(false);
   this.emit('onRecovery',{active:false,cause:r.cause,gapMs:Math.round(time-r.since),heldMs:Math.round(time-r.startedAt),rejectedSamples:this.rejectedSamples});
   return true;
  }
  interrupt(reason,message=MESSAGE.waiting){
   if(this.mode==='off')return;
   const notify=this.mode==='steer'&&!this.faulted;
   const time=this.clock(),health={cause:reason,validGapMs:this.lastAt===null?null:Math.round(time-this.lastAt),
    heldMs:this.recovery?Math.round(time-this.recovery.startedAt):0,rejectedSamples:this.rejectedSamples};
   this.recovery=null;this.invalidStreak=0;
   this.faulted=true;this.resetLocal();this.lastAt=null;
   if(this.steer!==0||this.lastSent!==0||this.throttle!==0||this.lastThrottle!==0)this.reportSteer(0,true);
   this.status('waiting',message,0,reason);
   // A callback may synchronously transition to a paused navigation mode.
   // Do no more detector work on this packet after invoking it.
   if(notify&&this.mode==='steer'){this.emit('onDiagnostic',{event:'fault',...health});this.emit('onFault',reason);}
  }
  tick(time=this.clock()){
   if(this.tolerant){this.checkDrivingHealth(time);return this.snapshot();}
   if(this.mode!=='off'&&this.ready&&this.lastAt!==null&&time-this.lastAt>this.tuning.staleMs){
    this.interrupt('stale',MESSAGE.waiting);
   }
   return this.snapshot();
  }
  sample(a,g,dt,q){
   if(this.mode==='off'||!this.ready||!this.available)return;
   const time=this.clock();
   const angle=wheelAngle(q),validSample=valid(a,3)&&valid(g,3)&&seconds(dt)&&angle!==null;
   if(this.tolerant){
    if(!validSample){
     this.rejectedSamples++;this.invalidStreak++;
     this.pause?.reset();this.pauseHint(false);this.low=0;
     if(this.recovery){this.recovery.goodAt=null;this.recovery.goodSeconds=0;}
     this.checkDrivingHealth(time);return;
    }
    if(!this.checkDrivingHealth(time))return;
    this.invalidStreak=0;
   }else{
    // Alignment, practice and navigation retain their original guards.
    if(this.lastAt!==null&&time-this.lastAt>this.tuning.staleMs){this.interrupt('stale',MESSAGE.waiting);return;}
    if(!validSample){this.interrupt('invalid',MESSAGE.waiting);return;}
   }
   this.lastAt=time;
   if(this.state==='waiting'){
    this.resetLocal();
    if(this.mode==='nav'){
     this.nav.start();this.status('settling',MESSAGE.settle);
    }else{if(this.holdTaps)this.nav.start();this.status('settling',this.neutral===null?MESSAGE.grip:MESSAGE.center);}
   }
   const n=Math.hypot(...q),up=bodyUp(q.map(x=>x/n));
   if(this.mode==='nav'){this.navigationSample(a,g,dt,up);return;}
   // Only on the hold screen and lesson: green starts, red skips.
   if(this.holdTaps){
    this.nav.push(a,g,dt,up);const ev=this.nav.frame();
    if(ev.action==='select'){this.emit('onAction','start');return;}
    if(ev.action==='right'){this.emit('onAction','lesson-skip');return;}
    if(ev.action==='fault')this.nav.start();
   }
   this.steeringSample(a,g,dt,up,angle);
  }
  navigationSample(a,g,dt,up){
   this.nav.push(a,g,dt,up);
   this.navAge+=dt;
   if(this.navAge<.02&&!this.nav.fault)return;
   this.navAge=0;const ev=this.nav.frame();
   if(ev.action==='fault'){
    // A dropped ball is never a menu selection; re-settle locally without
    // kicking the player out of the menu or starting another detector.
    this.nav.start();this.status('settling',MESSAGE.settle,0,ev.reason);return;
   }
   if(ev.state==='ready')this.status('ready',MESSAGE.nav,1);
   else this.status('settling',MESSAGE.settle);
   if(ev.action)this.emit('onAction',ev.action);
  }
  steeringSample(a,g,dt,up,angle){
   const mag=Math.hypot(...a),speed=Math.hypot(...g),ratio=mag/9.81;
   this.sendAge+=dt;
   this.low=ratio<.35?this.low+dt:0;
   if(this.low>=.12){this.interrupt('flight',MESSAGE.unsafe);return;}
   // The calibrated quaternion is the sole angle source. An acceleration
   // without a turning grip decays steering; fast supported turns are valid.
   const quiet=ratio>.84&&ratio<1.16&&speed<.8;
   const safeToSteer=ratio>.70&&(ratio<1.33||speed>3);
   // Freeze the simulation during recovery; physical flight
   // safeguards above remain active. A fresh off-center held grip can resume.
   if(this.recovery&&!this.freshMotion(this.clock(),dt,safeToSteer))return;
   // Pause must also work before the first neutral has been acquired.
   // Only two deliberate blue taps are consumed by this detector.
   const firstBlue=this.pause.first,blueClock=this.pause.clock;
   const pause=this.pause.push(a,g,dt,up,false,false);
   this.pauseHint(this.pause.waiting);
   if(pause?.fault){this.interrupt(pause.fault==='flight'?'flight':'invalid',MESSAGE.unsafe);return;}
   if(pause?.pause){
    this.emit('onDiagnostic',{event:'double-blue',pairGapMs:firstBlue===null?null:Math.round((blueClock+dt-firstBlue)*1000),gyroRadPerSec:Number(speed.toFixed(2)),gravityG:Number(ratio.toFixed(2)),steer:Number(this.steer.toFixed(2)),throttle:Number(this.throttle.toFixed(2))});
    this.reportSteer(0,true);this.emit('onAction','menu');return;
   }
   // No absolute compass heading is needed. Blue left / red right is shown
   // by the hold screen; local neutral only demands a reasonably horizontal
   // color axis (green seam upright). One short grip cue per race or reset.
   if(this.state!=='ready'){
    const first=this.neutral===null;
    const allowed=first?Math.abs(angle)<=this.tuning.maxNeutral:
                       Math.abs(angle-this.neutral)<=this.tuning.resumeNeutral&&Math.abs(rollAngle(up,this.neutralUp))<=this.tuning.resumeNeutral;
    if(quiet&&allowed){
     this.quiet+=dt;this.neutralSum+=angle*dt;this.upSum[0]+=up[0]*dt;this.upSum[1]+=up[2]*dt;this.neutralTime+=dt;
    }else{
     this.quiet=0;this.neutralSum=0;this.upSum=[0,0];this.neutralTime=0;
    }
    const target=first?this.tuning.acquireSeconds:this.tuning.resumeSeconds;
    this.status('settling',first?MESSAGE.grip:MESSAGE.center,Math.min(1,this.quiet/target));
    if(this.quiet>=target){
     if(first){
      this.neutral=this.neutralSum/Math.max(this.neutralTime,dt);
      const length=Math.hypot(...this.upSum);
      this.neutralUp=[this.upSum[0]/length,0,this.upSum[1]/length];
     }
     this.pause.reset();this.pauseHint(false);this.faulted=false;
     this.status('ready',MESSAGE.drive,1);
     this.emit('onReady',this.snapshot());
    }
    return;
   }
   // The wheel angle from the neutral grip drives the on-screen wheel so it
   // turns exactly with Ball2. Leaning forward/back is the optional speed.
   const roll=angle-this.neutral;if(safeToSteer)this.roll=roll;
   const desired=safeToSteer?steeringFor(roll,0,this.tuning):0;
   const desiredThrottle=safeToSteer?throttleFor(rollAngle(up,this.neutralUp),0,this.tuning):0;
   // When motion is unreliable gently center the input, never freeze a hard
   // turn into a wall. Return smoothly through zero after releasing the turn.
   const d=(desired-this.steer)*(1-Math.exp(-dt/this.tuning.smoothSeconds));
   const step=clamp(d,-this.tuning.maxRate*dt,this.tuning.maxRate*dt);
   let v=this.steer+step;
   if(Math.abs(v)<.004&&desired===0)v=0;
   let throttle=this.throttle+clamp((desiredThrottle-this.throttle)*(1-Math.exp(-dt/this.tuning.smoothSeconds)),-this.tuning.maxRate*dt,this.tuning.maxRate*dt);
   if(Math.abs(throttle)<.004&&desiredThrottle===0)throttle=0;
   this.reportSteer(v,false,throttle);
  }
 }
 function create(callbacks,options){return new SteeringControls(callbacks,options);}
 return {create,SteeringControls,bodyUp,wheelAngle,rollAngle,steeringFor,throttleFor,TUNING,RECOVERY};
});

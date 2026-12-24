/* Isolated basketball motion experiments. IMU values are evidence, not
   absolute position or proof of a catch/floor contact. Never modify shared
   motion/rolling/connection thresholds. */
(function(root,factory){const x=factory();if(typeof module==='object'&&module.exports)module.exports=x;else root.BallZCourtModel=x})(globalThis,function(){
'use strict';
const TAU=2*Math.PI,G=9.81,clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const valid=(v,n)=>Array.isArray(v)&&v.length===n&&v.every(Number.isFinite);
const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
const up=q=>{const n=Math.hypot(...q),[w,x,y,z]=q.map(v=>v/n);return [2*(x*y+w*z),1-2*(x*x+z*z),2*(y*z-w*x)]};
function sample(a,g,dt,q){if(!valid(a,3)||!valid(g,3)||!valid(q,4)||Math.abs(Math.hypot(...q)-1)>.06||!Number.isFinite(dt)||dt<=0||dt>.05)return null;const u=up(q),n=Math.hypot(u[0],u[2]),forward=n>.45?(a[0]*-u[2]+a[2]*u[0])/(G*n):0;return {a,g,dt,forward,mag:Math.hypot(...a)/G,spd:Math.hypot(...g),vertical:dot(a,u)/G,side:(a[1]/G-dot(a,u)/G*u[1])/Math.max(.45,Math.sqrt(Math.max(0,1-u[1]*u[1]))),tilt:-Math.asin(clamp(u[1],-1,1))}}
class Turns{
 constructor(air=false){this.air=air;this.reset()}
 reset(){this.phase='settle';this.quiet=0;this.radians=0;this.axis=null;this.clock=0;this.lift=0;this.liftAt=-Infinity;this.flightTime=0;this.landingTime=0;this.done=false;return this}
 get progress(){return clamp(this.radians/TAU,0,3)}
 spin(s){if(!Number.isFinite(s.spd)||s.spd<0)return;this.radians+=s.spd*s.dt}
 push(s){if(this.done||!s)return null;this.clock+=s.dt;const quiet=s.mag>.85&&s.mag<1.15&&s.spd<.85;
  if(this.phase==='settle'){this.quiet=quiet?this.quiet+s.dt:0;if(this.quiet>=.2){this.phase='ready';this.quiet=0}return null}
  if(!this.air){
   if(s.mag<.35||s.mag>3.5){this.quiet+=s.dt;if(this.quiet>.08){this.phase='settle';this.quiet=0}return null}
   this.quiet=0;
   if(s.mag>.55&&s.mag<1.8)this.spin(s);
   if(this.progress>=3-1e-7){this.done=true;return 'make'}return null
  }
  if(this.phase==='ready'){
   if(s.mag>1.38&&s.mag<4&&s.vertical>1.25){this.lift+=s.dt;if(this.lift>=.022)this.liftAt=this.clock}else this.lift=0;
   if(s.mag<.35){if(this.clock-this.liftAt>.28){this.reset();return 'retry'}this.phase='flight';this.flightTime=0;this.radians=0;this.axis=null}else return null;
  }
  if(this.phase==='flight'){
   if(s.mag<.35){this.flightTime+=s.dt;if(this.flightTime>.65){this.reset();return 'retry'}this.spin(s);return null}
   if(this.flightTime<.10){this.reset();return 'retry'}this.phase='catch';this.landingTime=0;this.quiet=0;
  }
  if(this.phase==='catch'){
   this.landingTime+=s.dt;
   // Any second flight or very sharp landing is too ambiguous to score.
   if(s.mag<.35||s.mag>5||this.landingTime>1.4){this.reset();return 'retry'}
   this.quiet=quiet?this.quiet+s.dt:0;
   if(this.quiet>=.24){const make=this.progress>=3-1e-7;if(make){this.done=true;return 'make'}this.reset();return 'retry'}
  }
  return null
 }
}
// Controlled down/up hand-dribble OR a conservative bounce candidate.
// Never infer the ball is on the floor, and never count a raw impact.
class Dribble{
 constructor({rhythm=false,directional=false}={}){this.rhythm=!!rhythm;this.directional=!!directional;this.reset()}
 // Visual-only phases: the hand sends the virtual ball toward the floor,
 // then the confirmed reversal brings it back. No inferred floor contact.
 get bounce(){if(!this.rhythm)return 0;return this.phase==='return'?clamp(1-this.age/.20,0,1):this.phase==='down'?clamp(.34+this.age/.18,0,1):this.phase==='ready'?clamp(this.drive/.055,0,1)*.34:0}
 get preview(){return this.phase==='down'?clamp(.20+this.age/.23,0,.85):this.phase==='ready'?clamp(this.drive/.055,0,1)*.20:0}
 reset(){this.phase=this.directional?'ready':'settle';this.quiet=0;this.age=0;this.drive=0;this.rebound=0;this.low=0;this.cool=0;this.peak=0;this.downImpulse=0;this.downSide=0;this.upImpulse=0;this.upSide=0;this.gap=0;this.spinTime=0}
 // The game already requires a stable starting grip. Measure the two
 // lobes of the actual stroke rather than demanding consecutive perfect
 // samples or a second still period after every missed/crossed stroke.
 pushDirected(s){
  const dt=s.dt,v=s.vertical-1,h=Math.max(0,Math.sqrt(Math.max(0,s.mag*s.mag-s.vertical*s.vertical))-.05);
  this.age+=dt;
  if(this.phase==='return'){
   if(this.age<.045)return false;
   if(v<-.09||this.age>=.20)this.reset();else return false;
  }
  if(this.phase==='ready'){
   if(v<-.09&&s.mag<1.35){
    this.drive+=dt;this.downImpulse+=-v*dt;this.downSide+=h*dt;this.low+=s.mag<.40?dt:0;this.gap=0;
    this.spinTime+=s.spd>9?dt:0;
    if(this.spinTime>.045){this.reset();return false}
    if(this.drive>=.045-1e-9&&this.downImpulse>=.008&&this.downImpulse>=this.downSide*1.04){
     this.phase='down';this.age=0;this.gap=0;
    }else if(this.drive>.45)this.reset();
   }else if(this.drive){
    this.gap+=dt;this.downSide+=h*dt;
    if(this.gap>.045||v>.09)this.reset();
   }
   return false;
  }
  if(this.age>.75){this.reset();return false}
  this.spinTime=Math.max(0,this.spinTime+(s.spd>9?dt:-dt));
  if(this.spinTime>.045){this.reset();return false}
  if(v<-.09){this.downImpulse+=-v*dt;this.downSide+=h*dt;this.low+=s.mag<.40?dt:0}
  else if(v>.09){
   this.rebound+=dt;this.upImpulse+=v*dt;this.upSide+=h*dt;
   // Some supported downward/upward motions are soft, whereas a real
   // bounce can return a very brief impact after a qualified unload.
   // Neither a standalone impact nor a lateral shake can award travel.
   const reversal=this.rebound>=.018-1e-9&&this.upImpulse>=.007;
   const quickBounce=this.low>=.035&&v>=.90&&v>=h*.95;
   if((reversal||quickBounce)&&this.downImpulse>=this.downSide*1.04&&this.upImpulse>=this.upSide*.95){
    this.phase='return';this.age=0;this.drive=0;this.quiet=0;return true;
   }
  }else this.downSide+=h*dt;
  return false;
 }
 push(s){
  if(this.directional)return this.pushDirected(s);
  const downTime=.055,reboundTime=.025;
  this.age+=s.dt;this.cool=Math.max(0,this.cool-s.dt);const quiet=s.mag>.84&&s.mag<1.16&&s.spd<1.3;
  if(this.phase==='settle'){this.quiet=quiet?this.quiet+s.dt:0;if(this.quiet>=.16&&!this.cool){this.phase='ready';this.age=0}return false}
  if(this.age>1.25&&this.phase!=='ready'){this.reset();return false}
  if(this.phase==='ready'){if(s.vertical<.80&&s.mag<1.25){this.drive+=s.dt;if(this.drive>=downTime){this.phase='down';this.age=0;this.rebound=0;this.low=0;this.peak=0}}else this.drive=0;return false}
  if(this.phase==='down'){
   if(s.mag<.35){this.low+=s.dt;if(this.low>.85){this.reset();return false}}
   else if(s.vertical>1.16||(this.low>=.025&&s.mag>1.45)){this.rebound+=s.dt;this.peak=Math.max(this.peak,s.mag);if(this.rebound>=reboundTime||this.peak>=2.1){this.phase='return';this.quiet=0;this.age=0;this.drive=0;if(this.rhythm)return true}}
   else if(this.age>.85){this.reset()}
   return false
  }
  if(this.phase==='return'){
   if(s.mag<.35){if(this.rhythm)return false;this.reset();return false}
   if(this.rhythm){
    // One count on the qualified reversal. Rearm on a new distinct down
    // stroke, not an artificial still/cooldown interval between bounces.
    if(this.age>=.06&&s.vertical<.80&&s.mag>.38&&s.mag<1.25){
     this.drive+=s.dt;
     if(this.drive>=downTime){this.phase='down';this.age=0;this.rebound=0;this.low=0;this.peak=0}
    }else this.drive=0;
    if(this.age>=.20&&this.phase==='return'&&!this.drive){this.phase='ready';this.age=0}
    return false
   }
   this.quiet=quiet?this.quiet+s.dt:0;if(this.quiet>=.085){this.reset();this.cool=.17;return true}
  }
  return false
 }
}
// Court-only toss detector. The archived prototype has a slightly off-center
// accelerometer: a spinning free ball can report centrifugal acceleration
// even while unsupported. Fit the offset from the stored physical free-flight
// samples (metres, body axes); use it only as additional release evidence.
// Keep raw low-g as a valid path and never infer unmeasured angular travel.
const SHOT_TURNS=3,SPIN_SENSOR_OFFSET=[.00134,-.00435,.00449];
function airborneMagnitude(s){
 if(s.mag<.30||!valid(s.a,3)||!valid(s.g,3))return s.mag;
 const projection=dot(s.g,SPIN_SENSOR_OFFSET),w2=dot(s.g,s.g);
 const residual=s.a.map((v,i)=>v-(s.g[i]*projection-w2*SPIN_SENSOR_OFFSET[i]));
 return Math.min(s.mag,Math.hypot(...residual)/G)
}
class SpinShot{
 constructor({minTurns=.12}={}){this.minTurns=minTurns;this.reset()}
 reset(armed=false){this.phase=armed?'ready':'settle';this.clock=0;this.quiet=0;this.lastStill=armed?0:-Infinity;this.lift=0;this.impulse=0;this.liftAt=-Infinity;this.flight=0;this.spin=0;this.edgeTime=0;this.edgeSpin=0;this.lastAttempt=null;return this}
 get turns(){return Math.max(0,this.spin/TAU)}
 reject(reason){const attempt={turns:this.turns,reason};this.reset();this.lastAttempt=attempt;return 'retry'}
 push(s){
  if(!s||this.phase==='released')return null;
  if(!Number.isFinite(s.spd)||s.spd<0||!Number.isFinite(s.dt)||s.dt<=0||s.dt>.05)return this.reject('signal');
  this.clock+=s.dt;const still=s.mag>.78&&s.mag<1.23;
  const air=airborneMagnitude(s);
  if(this.phase==='settle'){this.quiet=still?this.quiet+s.dt:0;if(this.quiet>=.015){this.phase='ready';this.lastStill=this.clock;this.quiet=0}return null}
  if(this.phase==='ready'){
   if(still)this.lastStill=this.clock;
   // The hand may wind up for a fraction of a second before releasing.
   // Neither the speed of the windup nor an unusually sharp lift is a limit.
   if(this.clock-this.lastStill<=.80&&s.mag>1.12&&s.vertical>1.08){
    this.lift+=s.dt;this.impulse+=Math.max(0,s.vertical-1)*s.dt;
    if(this.lift>=.014&&this.impulse>=.004)this.liftAt=this.clock
   }else{this.lift=0;this.impulse=0}
   if(air<.42){
    if(this.clock-this.liftAt>.30)return this.reject('launch');
    this.phase='flight';this.flight=0;this.spin=0;this.edgeTime=0;this.edgeSpin=0;this.lastAttempt=null
   }else return null;
  }
  if(this.phase==='flight'){
   if(air<.48){
    // Tolerate a brief sensor/axis discontinuity, then add its measured
    // rotation exactly once. Any axis or direction contributes equally.
    this.flight+=s.dt+this.edgeTime;this.spin+=s.spd*s.dt+this.edgeSpin;
    this.edgeTime=this.edgeSpin=0;
    return null
   }
   // Wait for a sustained exit rather than ending the count at one noisy
   // sample. Buffer but don't count the catch's angular impulse.
   this.edgeTime+=s.dt;this.edgeSpin+=s.spd*s.dt;
   if(this.edgeTime<.025)return null;
   if(this.flight<.070-1e-7||this.turns+1e-9<this.minTurns)return this.reject('short toss');
   // The measured airborne interval has ended: score once now. A catch,
   // another unload, or a stationary grip cannot veto those measured spins.
   this.phase='released';this.edgeTime=this.edgeSpin=0;return 'shot';
  }
  return null
 }
}
// Original accessible timing meter. A quiet, readable lead-in precedes
// the sweep. A green stop improves aim; the actual toss remains mandatory.
class AimMeter{
 constructor({band=.18,period=1.85}={}){this.band=clamp(band,.10,.20);this.period=period;this.reset()}
 reset(){this.elapsed=0;this.quiet=0;this.ready=false;this.age=0;this.position=0;this.locked=null}
 tick(dt,still){
  if(this.locked||!Number.isFinite(dt)||dt<=0)return;
  if(!this.ready){this.elapsed+=dt;this.quiet=still?this.quiet+dt:0;if(this.elapsed>=.55&&this.quiet>=.16){this.ready=true;this.age=0;this.position=0}return}
  this.age+=dt;this.position=(this.age%this.period)/this.period
 }
 lock(position=this.position){
  if(!this.ready||this.locked||!Number.isFinite(position)||position<0||position>1)return false;
  const delta=position-.5,error=Math.abs(delta),green=error<=this.band,offset=Math.sign(delta)*(green?.10*error/this.band:.12+.88*(error-this.band)/(.5-this.band));
  this.position=position;this.locked={position,green,offset,quality:green?'green':delta<0?'early':'late'};return true
 }
}
// Local single-blue classifier. Reuse the shipped impact detector with
// its held-ball thresholds, but capture the meter position on impact
// onset, not the classifier's delayed confirmation frame. A supported
// quiet grip must precede it; neither a blue tap nor a blue double fires.
class BlueAimTap{
 constructor(Impact){this.Impact=Impact;this.reset()}
 reset(){
  this.detector=this.Impact?new this.Impact('buttons'):null;
  if(this.detector?.thresholds)this.detector.thresholds={...this.detector.thresholds,onset:1.05,peak:1.65,edge:.65};
  this.clock=0;this.quiet=0;this.lastQuiet=-Infinity;this.turn=0;this.low=0;this.index=0;this.history=new Array(96);this.enabled=false
 }
 push(a,g,dt,position,enabled){
  if(!enabled){if(this.enabled)this.reset();return null}
  if(!this.detector?.push||!valid(a,3)||!valid(g,3)||!Number.isFinite(dt)||dt<=0||dt>.05||!Number.isFinite(position)){this.reset();return null}
  this.enabled=true;this.clock+=dt;const mag=Math.hypot(...a)/G,spd=Math.hypot(...g);
  this.low=mag<.35?this.low+dt:0;this.turn=spd>3.2?this.turn+dt:Math.max(0,this.turn-dt*2);
  if(this.low>=.035||this.turn>=.055){this.reset();return null}
  const still=mag>.74&&mag<1.27&&spd<1.55;this.quiet=still?this.quiet+dt:0;
  if(this.quiet>=.055)this.lastQuiet=this.clock;
  const n=++this.index;
  this.history[n%96]={n,position,held:this.clock-this.lastQuiet<.30&&mag>.35};
  const hit=this.detector.push(a,g);if(!hit||hit.color!=='blue'||hit.side>=-.32)return null;
  const onset=this.history[hit.sample%96];
  return onset?.n===hit.sample&&onset.held?onset.position:null
 }
}
// Short, bounded vertical gesture estimate used ONLY for immediate animation.
// A six-axis IMU is not a position tracker. Recenter on quiet, never integrate
// absolute room coordinates, and do not use this estimate to award points.
class LiveLift{
 constructor(){this.reset()}
 reset(){this.v=0;this.y=0;this.quiet=0;this.age=0;this.offset=0}
 push(s){
  const still=s.mag>.88&&s.mag<1.12&&s.spd<1;this.quiet=still?this.quiet+s.dt:0;
  if(this.quiet>.09||this.age>.60){this.v=0;this.y*=Math.exp(-s.dt/.07);this.age=0}
  else{this.age+=s.dt;this.v=clamp((this.v+(clamp(s.vertical-1,-1.8,1.8)*G)*s.dt)*Math.exp(-s.dt*2.1),-1.7,1.7);this.y=clamp(this.y+this.v*s.dt,-.22,.22)}
  this.offset=clamp(this.y/.17,-1,1);return this.offset
 }
}
// Conservative held sweep: accelerate sideways, then brake in the
// opposite direction. Rotation alone, shakes, dribbles, and low-g do not
// qualify. No position estimate and no claim of recognizing a hand/step.
class SideSweep{
 constructor(){this.reset()}
 reset(){this.phase='settle';this.quiet=0;this.dir=0;this.pushTime=0;this.brake=0;this.age=0;this.cool=0}
 push(s){
  this.cool=Math.max(0,this.cool-s.dt);
  if(!Number.isFinite(s.side)||s.mag<.65||s.mag>1.65||s.spd>4.5||Math.abs(s.vertical-1)>.30){this.reset();return 0}
  const still=Math.abs(s.side)<.075&&s.spd<1.3;
  if(this.phase==='settle'){this.quiet=still?this.quiet+s.dt:0;if(this.quiet>=.11&&!this.cool)this.phase='ready';return 0}
  if(this.phase==='ready'){
   if(Math.abs(s.side)>.17){const d=Math.sign(s.side);if(d!==this.dir){this.dir=d;this.pushTime=0}this.pushTime+=s.dt;if(this.pushTime>=.045){this.phase='brake';this.age=0;this.brake=0}}
   else this.pushTime=0;return 0
  }
  this.age+=s.dt;if(this.age>.40){this.reset();return 0}
  this.brake=s.side*this.dir<-.12?this.brake+s.dt:0;
  if(this.brake>=.035){const d=this.dir;this.reset();this.cool=.30;return d}
  return 0
 }
}
// Supported raise and gentle stop; no launch, spin, hard impact or jump
// required. Score only if the match is asking for a defensive contest.
class GuardRaise{
 constructor(){this.reset()}
 reset(){this.phase='settle';this.quiet=0;this.age=0;this.rise=0;this.brake=0;this.cool=0}
 push(s){
  this.cool=Math.max(0,this.cool-s.dt);
  if(s.mag<.65||s.mag>1.8||s.spd>4.5||Math.abs(s.side||0)>.35){this.reset();return false}
  const still=s.mag>.86&&s.mag<1.14&&s.spd<1.3;
  if(this.phase==='settle'){this.quiet=still?this.quiet+s.dt:0;if(this.quiet>=.10&&!this.cool)this.phase='ready';return false}
  if(this.phase==='ready'){this.rise=s.vertical>1.17?this.rise+s.dt:0;if(this.rise>=.055){this.phase='brake';this.brake=0;this.age=0}return false}
  this.age+=s.dt;if(this.age>.45){this.reset();return false}
  this.brake=s.vertical<.90?this.brake+s.dt:0;
  if(this.brake>=.04){this.reset();this.cool=.40;return true}
  return false
 }
}
// A supported chest-pass motion: short horizontal push and controlled brake.
// Its axis is relative to the ball's red/blue axis, NOT room heading. Keep
// the ball in your hands. The same evidence cannot count as a side sweep,
// dribble, airborne shot, or raise.
class PassPush{
 constructor(){this.reset()}
 reset(){this.phase='settle';this.quiet=0;this.dir=0;this.pushTime=0;this.brake=0;this.age=0;this.cool=0}
 push(s){
  this.cool=Math.max(0,this.cool-s.dt);
  if(!Number.isFinite(s.forward)||s.mag<.8||s.mag>1.65||s.spd>3.2||Math.abs(s.side||0)>.12||Math.abs(s.vertical-1)>.18){const cool=this.cool;this.reset();this.cool=cool;return false}
  const quiet=Math.abs(s.forward)<.07&&s.spd<1;
  if(this.phase==='settle'){this.quiet=quiet?this.quiet+s.dt:0;if(this.quiet>=.18&&!this.cool)this.phase='ready';return false}
  if(this.phase==='ready'){
   if(Math.abs(s.forward)>.22){const dir=Math.sign(s.forward);if(dir!==this.dir){this.dir=dir;this.pushTime=0}this.pushTime+=s.dt;if(this.pushTime>=.065){this.phase='brake';this.age=0}}
   else this.pushTime=0;return false
  }
  this.age+=s.dt;if(this.age>.36){this.reset();return false}
  this.brake=s.forward*this.dir<-.17?this.brake+s.dt:0;
  if(this.brake>=.045){this.reset();this.cool=.90;return true}return false
 }
}
// Thirty seconds of actual active time. The first qualified shot starts
// the clock; accepted shots resolve even if the buzzer sounds mid-flight.
// Each confirmed release is one attempt, and only a made rim arrival scores.
// Scoring uses measured turns after the independent detector confirms a toss.
const SPIN_WINDOWS=Object.freeze({arcade:Object.freeze({min:.58,max:1.48,perfectMin:.92,perfectMax:1.08,target:1}),full:Object.freeze({min:2.5,max:3.5,perfectMin:2.9,perfectMax:3.1,target:3})});
const inWindow=(n,min,max)=>n>=min-1e-9&&n<=max+1e-9;
const spinGrade=(turns,window)=>inWindow(turns,window.perfectMin,window.perfectMax)?'perfect':inWindow(turns,window.min,window.max)?'make':turns<window.min?'short':'long';
// Arcade-only scoring: forgiving classic window, tighter optional moving target.
// Points: basket 1, perfect 2; doubled on fire and doubled again for a shot
// released in the final ten seconds.
const ARCADE_FLIGHT=.68,ARCADE_FIRE=5,ARCADE_SHOW=10;
// Spin decides the result; arcade-physics turns it into a real collision path.
const ArcadePhysics=typeof module==='object'&&module.exports?require('./arcade-physics.js'):globalThis.BallZArcadePhysics;
class ArcadeRound{
 constructor({challenge='classic',theme=0}={}){this.challenge=challenge;this.theme=theme;this.perfectStreak=0;this.streak=0;this.bestStreak=0;this.misses=0;this.remaining=30;this.started=false;this.pendingRelease=false;this.score=0;this.attempts=0;this.shots=[];this.last=null;this.resultAge=0;this.elapsed=0;this.makes=0;this.perfects=0;this.fireAt=ARCADE_FIRE;this.showAt=ARCADE_SHOW;this.ignitedAt=0;this.endedAt=null;this.contacts=[];this.moment=null}
 get onFire(){return this.streak>=ARCADE_FIRE}
 get accepting(){return this.remaining>0}
 get done(){return !this.accepting&&!this.pendingRelease&&!this.shots.length}
 hoopAt(time=this.elapsed){return this.challenge==='moving'?Math.sin(time*1.65)*88:0}
 beginRelease(){if(!this.accepting||this.pendingRelease)return false;this.pendingRelease=true;return true}
 cancelRelease(){this.pendingRelease=false}
 shoot(turns,aim=0){
  const allowed=this.accepting||this.pendingRelease;this.cancelRelease();
  if(!allowed||!Number.isFinite(turns)||turns<.12||!Number.isFinite(aim))return false;
  this.started=true;this.attempts++;
  const moving=this.challenge==='moving',shift=moving?this.hoopAt(this.elapsed+ARCADE_FLIGHT)/88*.24:0,window=moving?{min:.83+shift,max:1.17+shift,perfectMin:.95+shift,perfectMax:1.05+shift}:SPIN_WINDOWS.arcade;
  const grade=spinGrade(turns,window),make=grade==='perfect'||grade==='make',perfect=grade==='perfect';
  const kind=make?(perfect||Math.abs(turns-1)<.22?'swish':'bank'):Math.abs(turns-1)<.67?'rim-out':grade;
  const side=this.attempts%2?1:-1,hoop=this.hoopAt(this.elapsed+ARCADE_FLIGHT);
  const contact=kind==='bank'?'board':kind==='long'?'board':kind==='short'?'floor':kind==='rim-out'?'rim':'net';
  const flight=ArcadePhysics.plan({kind,perfect,turns,side,id:this.attempts});
  this.shots.push({id:this.attempts,flight,born:this.elapsed,turns,side,hoop,make,perfect,kind,contact,age:0,resolved:false,perfectStreak:0,streak:0,show:this.remaining<=ARCADE_SHOW,hot:false,points:0,lost:0,buzzer:false});return true
 }
 tick(dt){
  if(!Number.isFinite(dt)||dt<=0)return [];
  if(this.started){const before=this.remaining;this.remaining=Math.max(0,this.remaining-dt);this.elapsed+=dt;if(before>0&&this.remaining===0)this.endedAt=this.elapsed;if(before>ARCADE_SHOW&&this.remaining<=ARCADE_SHOW)this.moment={kind:'show',at:this.elapsed}}
  this.resultAge+=dt;this.contacts=[];const events=[];
  for(const shot of this.shots){
   const before=shot.age;shot.age+=dt;for(const hit of shot.flight.hits)if(hit.t>before&&hit.t<=shot.age)this.contacts.push(hit);
   // A shaken-in basket counts when it drops, not when it first arrives.
   if(!shot.resolved&&shot.age>=shot.flight.score-1e-9){
   shot.resolved=true;
   if(shot.make){
    shot.hot=this.onFire;shot.points=(shot.perfect?2:1)*(shot.hot?2:1)*(shot.show?2:1);shot.buzzer=this.remaining===0;
    this.score+=shot.points;this.makes++;if(shot.perfect)this.perfects++;this.streak++;this.misses=0;
    if(this.streak===ARCADE_FIRE){this.ignitedAt=this.elapsed;this.moment={kind:'fire',at:this.elapsed}}
    else if(this.streak%10===0)this.moment={kind:'streak',at:this.elapsed};
    if(shot.buzzer)this.moment={kind:'buzzer',at:this.elapsed};
   }else{shot.lost=this.streak;this.streak=0;this.misses++}
   this.bestStreak=Math.max(this.bestStreak,this.streak);this.perfectStreak=shot.perfect?this.perfectStreak+1:0;
   shot.streak=this.streak;shot.perfectStreak=this.perfectStreak;this.last=shot;this.resultAge=Math.max(0,shot.age-shot.flight.score);events.push(shot)
  }}
  this.shots=this.shots.filter(s=>s.age<s.flight.end);return events
 }
}
// Geometry matches the arcade-size 3-point arc in the courtside renderer.
const COURT=Object.freeze({length:17.4,laneScale:4.05,rimInset:1.02,arc:4.48});
function shotValue(lane,depth){return Math.hypot(lane*COURT.laneScale,depth*COURT.length-COURT.rimInset)>=COURT.arc?3:2}
const LANES=[-.68,.64,0],OPP=[.67,-.68,.35];
// First game is a playable tutorial, not an extra menu or a separate test.
// Keep legacy defaults for regression fixtures and leave the detectors alone.
const JUNIOR_LANES=[0,.62,-.62],JUNIOR_OPP=[-.66,0,.66],JUNIOR_DRIBBLES=[1,2,3],JUNIOR_LIMIT=[Infinity,14,12];
class Match{
 constructor({junior=false,motionPlay=false,skillShots=false,liveCourt=false,teamPlay=false,dynamicTeam=false,timedAim=false,dribblesPerDrive=null}={}){this.dribblesPerDrive=Number.isInteger(dribblesPerDrive)&&dribblesPerDrive>0?dribblesPerDrive:null;this.timedAim=!!timedAim;this.teamPlay=!!teamPlay;this.dynamicTeam=!!dynamicTeam&&this.teamPlay;this.liveCourt=!!liveCourt;this.junior=!!junior;this.motionPlay=!!motionPlay;this.skillShots=!!skillShots;this.reset()}
 get totalRounds(){return this.teamPlay?6:3}
 get driveGoal(){return this.dribblesPerDrive??(this.junior?JUNIOR_DRIBBLES[Math.min(2,this.possession)]:3)}
 get shootTolerance(){return this.junior?(this.possession===0?.69:.48):.43}
 get defenseTolerance(){return this.liveCourt&&this.possession>0?.37:this.junior?.43:.36}
 get defenseHold(){return this.liveCourt&&this.possession>0?.72:this.junior?.38:.55}
 get defenseLimit(){return this.junior?JUNIOR_LIMIT[Math.min(2,this.possession)]:9}
 get retreating(){return this.motionPlay&&this.phase==='defend'&&this.elapsed<.95}
 get attackEnd(){return this.motionPlay&&this.possession>=(this.teamPlay?3:1)?1:0}
 get driveStart(){return this.motionPlay&&this.possession>0?.73:.82}
 get driveEnd(){return this.liveCourt?(this.teamPlay?[.25,.26,.38,.25,.30,.38][Math.min(5,this.possession)]:[.25,.26,.38][Math.min(2,this.possession)]):this.motionPlay?.25:.30}
 get driveFraction(){const earned=clamp(this.dribbles/this.driveGoal,0,1);return this.roomActive?Math.min(this.roomForward,earned):earned}
 get shotPoints(){return this.liveCourt?shotValue(this.lane,this.dynamicTeam?this.playerDepth:this.driveEnd):2}
 get makeTolerance(){return this.liveCourt?.20-this.shotPressure*.025:.20}
 get guardWindow(){return this.phase==='defend'&&!this.rivalPass&&this.rivalStage==='shoot'&&!this.retreating}
 get defensiveRaise(){return this.contestTimer>0}
 get crowded(){return this.liveCourt&&this.possession>0&&Math.abs(this.defenderLane-this.lane)<.35&&this.crossTime<=0}
 get rivalDriveProgress(){return this.liveCourt?clamp(this.attackClock/this.attackDuration,0,1):clamp(this.elapsed/4.4,0,1)}
 get attackDuration(){return this.possession===0?3.5:this.possession===1?3.7:3.15}
 get rivalLane(){return this.liveCourt?(['defend','stop','opponent'].includes(this.phase)?this.attackLane:this.defenderLane):(['defend','stop','opponent'].includes(this.phase)?this.target:Math.abs(this.target)>.20?-this.target:.66)}
 get rivalDepth(){return clamp(.17+.44*this.rivalDriveProgress+(this.dynamicTeam?this.rivalDepthOffset:0),.12,.87)}
 get canCross(){return this.liveCourt&&this.phase==='drive'&&this.crossTime<=0}
 get hasRoom(){return this.roomActive}
 // Tilt is a deliberate *aim* control, not a measured throw direction.
 // A forgiving first basket teaches the center; angled spots teach aiming.
 get aimTarget(){return this.skillShots?-(this.liveCourt?this.lane:this.target)*.48:0}
 get shotOffset(){if(this.timedAim)return this.aimLock?.offset??0;return this.skillShots?clamp((this.shotAim-this.aimTarget)*(this.possession===0?.48:.85),-1.1,1.1):0}
 get aimOnTarget(){return (!this.timedAim||!!this.aimLock)&&Math.abs(this.shotOffset)<=this.makeTolerance}
 aimShot(v){if(!this.timedAim&&this.phase==='shoot'&&Number.isFinite(v))this.shotAim=clamp(v,-1,1)}
 lockTiming(meter){if(!this.timedAim||this.phase!=='shoot'||this.aimLock||!meter?.locked||!Number.isFinite(meter.locked.offset))return false;this.aimLock={...meter.locked};return true}
 get defenseProgress(){return clamp(this.hold/this.defenseHold,0,1)}
 get inDefenseLane(){return Math.abs(this.target-this.lane)<=this.defenseTolerance}
 reset(){this.perfectStreak=0;this.possession=0;this.score=0;this.opponent=0;this.stops=0;this.dribbles=0;this.lane=0;this.hold=0;this.elapsed=0;this.phase='drive';this.result='';this.shotAim=0;this.aimLock=null;this.shotResult=null;this.target=(this.junior?JUNIOR_LANES:LANES)[0];this.crossovers=0;this.blocks=0;this.passes=0;this.steals=0;this.activePlayer=0;this.passFlight=null;this.passCooldown=0;this.teamLanes=[0,-.72,.72];this.teamClock=0;this.assists=0;this.giveAndGos=0;this.openLooks=0;this.fastBreak=false;this.initCourt()}
 initCourt(){this.hand=1;this.crossTime=0;this.defenderLane=this.possession===0?.66:this.target;this.shotPressure=0;this.attackLane=0;this.attackClock=0;this.attackGoal=0;this.attackSwitch=0;this.rivalCarrier=this.possession%3;this.rivalPass=null;this.rivalPassed=false;this.rivalStage='drive';this.contestTimer=0;this.roomActive=false;this.roomForward=0;this.roomLane=0;this.depthOffset=0;this.rivalDepthOffset=0;this.defenseWings=[0,1,2].filter(id=>id!==this.rivalCarrier);this.teamDepths=[this.driveStart,this.driveStart-.07,this.driveStart-.12];this.markLanes=[0,-.52,.52];this.markDepths=this.teamDepths.map(v=>v-.11);this.possessionPasses=0;this.lastPass=null;this.openCatch=false;this.giveAndGo=false;this.teamClock=0}
 steer(v){if(Number.isFinite(v)&&(this.motionPlay?['drive','defend']:['drive','shoot','defend']).includes(this.phase))this.lane=clamp(v,-1,1)}
 // Optional room provider can supply validated normalized positions. It
 // never scores or generates a dribble/shot. The caller owns calibration.
 // Three distinct players per side. The controlled player is the actual
 // ball carrier; AI teammates space to the two open lanes and their marks
 // shade them. In defense the rival ball carrier changes by possession.
 get rivalPlayer(){return this.dynamicTeam&&this.attacking?(this.activePlayer+this.possession)%3:this.rivalCarrier??this.possession%3}
 get rivalWingIds(){if(this.dynamicTeam)return this.attacking?this.teamWingIds.map(id=>(id+this.possession)%3):this.defenseWings;return [0,1,2].filter(id=>id!==this.rivalPlayer)}
 rivalWingLane(id){if(this.rivalPass?.to===id)return this.rivalPass.toLane;if(this.dynamicTeam)return this.markLanes[this.teamWingIds[this.rivalWingIds.indexOf(id)]];const i=this.rivalWingIds.indexOf(id),lane=this.teamLanes[this.teamWingIds[i]];return this.attacking?this.markLane(this.teamWingIds[i]):clamp(lane*.80+(i===0?-.06:.06),-.97,.97)}
 get attacking(){return ['drive','shoot','pass','basket','miss'].includes(this.phase)}
 get canPass(){return this.teamPlay&&this.attacking&&['drive','shoot'].includes(this.phase)&&this.passCooldown<=0}
 get teamWingIds(){return [0,1,2].filter(id=>id!==this.activePlayer)}
 wingLane(id){return this.teamLanes[id]}
 get baseDepth(){return this.driveStart+(this.driveEnd-this.driveStart)*this.driveFraction}
 get playerDepth(){return clamp(this.baseDepth+(this.roomActive?0:this.depthOffset),.17,.91)}
 wingDepth(id){return this.teamDepths[id]}
 markDepth(id){return this.markDepths[id]}
 // The colors belong to the two eligible receivers, never to their world
 // position. A crossing cut cannot silently swap the requested teammate.
 get passOptions(){return this.teamWingIds.map((id,i)=>{
  const lane=this.wingLane(id),depth=this.wingDepth(id),space=Math.hypot(lane-this.markLane(id),(depth-this.markDepth(id))*2.2),
   separation=Math.hypot(lane-this.lane,(depth-this.playerDepth)*2.2),
   ballSpace=Math.hypot(lane-this.defenderLane,(depth-this.playerDepth+.11)*2.2),
   quality=clamp(Math.min(space,ballSpace)*2.4,0,1);
  return {id,color:i===0?'red':'blue',lane,depth,open:quality>=.62,quality,available:separation>=.19}
 })}
 get openReceiver(){return this.dynamicTeam?this.passOptions.filter(p=>p.available&&p.open).sort((a,b)=>b.quality-a.quality)[0]??null:null}
 get screenHelp(){return this.dynamicTeam&&this.teamWingIds.some(id=>Math.abs(this.wingLane(id)-this.defenderLane)<.24&&Math.abs(this.wingDepth(id)-(this.playerDepth-.11))<.12&&Math.abs(this.wingLane(id)-this.lane)>=.18)}
 get shotPressureAtPlayer(){return this.openCatch?Math.min(.24,clamp(1-Math.abs(this.defenderLane-this.lane)/.42,0,1)):clamp(1-Math.abs(this.defenderLane-this.lane)/.42,0,1)}

 markLane(id){if(this.dynamicTeam)return this.markLanes[id];const i=this.teamWingIds.indexOf(id),lane=this.teamLanes[id],gap=.25+.18*Math.sin(this.teamClock*1.8+id*2.1),mark=clamp(lane+(i===0?gap:-gap),-.97,.97);if(Math.abs(mark-this.defenderLane)>=.26)return mark;const spots=[clamp(this.defenderLane-.32,-.97,.97),clamp(this.defenderLane+.32,-.97,.97)].filter(v=>Math.abs(v-this.defenderLane)>=.25);return spots.sort((a,b)=>Math.abs(a-lane)-Math.abs(b-lane))[0]??mark}
 get passTarget(){
  if(!this.teamPlay)return null;
  if(this.dynamicTeam)return this.passOptions.filter(p=>p.available).sort((a,b)=>b.quality-a.quality||a.id-b.id)[0]?.id??null;
  const wings=this.teamWingIds;
  // Pick the teammate farther from the ball defender, then alternate.
  return wings.sort((a,b)=>(Math.abs(this.teamLanes[b]-this.defenderLane)+Math.abs(this.teamLanes[b]-this.markLane(b)))-(Math.abs(this.teamLanes[a]-this.defenderLane)+Math.abs(this.teamLanes[a]-this.markLane(a)))||a-b)[0]
 }
 teamTick(dt){
  if(!this.teamPlay)return;
  this.passCooldown=Math.max(0,this.passCooldown-dt);
  if(this.phase==='pass'||this.dynamicTeam&&this.rivalPass)return;
  if(this.dynamicTeam){this.dynamicTeamTick(dt);return}
  if(this.phase==='shoot'&&this.timedAim&&!this.aimLock)return;
  this.teamClock+=dt;
  this.teamLanes[this.activePlayer]=this.lane;
  const wings=this.teamWingIds,spots=this.lane<-.30?[.08,.84]:this.lane>.30?[-.84,-.08]:[-.78,.78];
  for(let i=0;i<2;i++){const id=wings[i],goal=spots[i];this.teamLanes[id]+=clamp(goal-this.teamLanes[id],-dt*.70,dt*.70)}
 }
 dynamicTeamTick(dt){
  if(!['drive','shoot','defend'].includes(this.phase))return;
  this.teamClock+=dt;if(this.phase==='drive'&&this.openCatch&&Math.abs(this.defenderLane-this.lane)<.20&&this.crossTime<=0)this.openCatch=false;const defense=this.phase==='defend',wings=this.teamWingIds,depth=this.playerDepth;
  this.teamLanes[this.activePlayer]=this.lane;this.teamDepths[this.activePlayer]=depth;
  const approach=(a,b,speed)=>a+clamp(b-a,-speed*dt,speed*dt);
  for(let i=0;i<2;i++){
   const id=wings[i],side=i===0?-1:1,cycle=(this.teamClock+i*2.25)%5.4,
    cut=cycle<1.65,screen=cycle>=3.6&&cycle<4.55;
   // Alternate basket cuts, wide outlets and a short screen. Both players
   // run independent routes; marks chase their actual positions with lag.
   const laneGoal=defense?clamp(this.markLanes[id]+side*.05,-.88,.88):cut?side*.34:screen?clamp(this.lane+side*.30,-.85,.85):side*.82;
   const depthGoal=defense?clamp(this.markDepths[id]+.10,.20,.86):clamp(depth+(cut?-.23:screen?-.09:.055),.18,.90);
   if(defense){
    const attackLane=clamp(side*(.62+.23*Math.sin(this.teamClock*1.25+i))+(this.attackLane*.16),-.91,.91),
     attackDepth=clamp(this.rivalDepth+(cut?.19:-.075),.15,.87);
    this.markLanes[id]=approach(this.markLanes[id],attackLane,.64);this.markDepths[id]=approach(this.markDepths[id],attackDepth,.31);
   }
   this.teamLanes[id]=approach(this.teamLanes[id],laneGoal,defense?.62:.83);
   this.teamDepths[id]=approach(this.teamDepths[id],depthGoal,defense?.29:.43);
   if(!defense){
    const help=screen?this.lane*.20:0;
    this.markLanes[id]=approach(this.markLanes[id],clamp(this.teamLanes[id]*.83+help,-.94,.94),.46);
    this.markDepths[id]=approach(this.markDepths[id],clamp(this.teamDepths[id]-.075,.12,.86),.23);
   }
  }
 }
 pass(requested){
  if(!this.canPass)return false;
  const to=requested??this.passTarget,from=this.activePlayer,fromLane=this.lane,toLane=this.teamLanes[to];
  if(!this.teamWingIds.includes(to))return false;
  const option=this.dynamicTeam?this.passOptions.find(p=>p.id===to):null;
  if(option?!option.available:Math.abs(toLane-fromLane)<.16)return false;
  this.passFlight={from,to,fromLane,toLane,fromDepth:this.playerDepth,toDepth:option?.depth,open:!!option?.open,time:0,duration:.38,phase:this.phase};
  this.phase='pass';this.passCooldown=1.0;return true
 }
 completePass(){
  const p=this.passFlight;if(!p)return;
  this.activePlayer=p.to;this.lane=this.dynamicTeam&&this.roomActive?this.roomLane:p.toLane;
  if(this.dynamicTeam){
   this.teamDepths[p.from]=p.fromDepth;this.teamDepths[p.to]=p.toDepth;
   this.depthOffset=this.roomActive?0:p.toDepth-this.baseDepth;
   this.possessionPasses++;this.openCatch=p.open;
   // Switch the primary marker with the recipient's marker. Defensive
   // position follows the actual jersey rather than teleporting with control.
   const previousDefender=this.defenderLane;this.defenderLane=this.markLanes[p.to];this.markLanes[p.from]=previousDefender;
   this.markDepths[p.from]=clamp(p.fromDepth-.11,.12,.86);
   if(p.open)this.openLooks++;
   if(this.lastPass?.from===p.to&&this.lastPass.to===p.from)this.giveAndGo=true;
   this.lastPass=p;
  }this.teamLanes[p.from]=p.fromLane;this.teamLanes[p.to]=p.toLane;this.passes++;
  this.phase=p.phase;this.passFlight=null;this.hand=1;this.crossTime=.58;
  if(this.dynamicTeam&&this.phase==='drive'&&this.possession>0&&this.dribbles>0&&!this.roomActive&&p.open&&this.playerDepth<=.34)this.finishDrive();
  if(this.phase==='shoot'){this.aimLock=null;this.target=this.lane;this.shotPressure=this.dynamicTeam?this.shotPressureAtPlayer:clamp(1-Math.abs(this.defenderLane-this.lane)/.42,0,1);this.shotAim=this.aimTarget}
 }
 roomPose(lane,forward){
  if(!this.liveCourt||!['drive','defend'].includes(this.phase)||!Number.isFinite(lane)||!Number.isFinite(forward)||Math.abs(lane)>1||forward<0||forward>1)return false;
  this.roomActive=true;this.roomLane=lane;this.roomForward=forward;this.steer(lane);if(this.dynamicTeam)this.depthOffset=0;
  if(this.phase==='drive'&&this.dribbles>=this.driveGoal&&forward>=.9)this.finishDrive();
  return true
 }
 leaveRoom(){this.roomActive=false;this.roomForward=0;if(this.phase==='drive'&&this.dribbles>=this.driveGoal)this.finishDrive()}
 crossover(dir){
  if(!this.canCross||![-1,1].includes(dir)||this.hand===dir)return false;
  this.hand=dir;this.crossTime=.58;this.crossovers++;
  if(!this.roomActive)this.steer(this.lane+dir*.52);return true
 }
 shift(dir){if(!this.liveCourt||this.phase!=='defend'||this.retreating||![-1,1].includes(dir)||this.roomActive)return false;this.steer(this.lane+dir*.50);return true}
 contest(){
  if(!this.liveCourt||this.phase!=='defend'||this.retreating)return false;
  this.contestTimer=.56;
  if(this.guardWindow&&this.inDefenseLane){this.stop('block');return true}
  return true
 }
 trySteal(dir){
  if(!this.dynamicTeam||this.phase!=='defend'||this.retreating||this.rivalStage!=='drive'||this.rivalPass||![-1,1].includes(dir)||Math.abs(this.attackLane-this.lane)>.24)return false;
  if(Math.abs(this.attackLane-this.lane)>.04&&Math.sign(this.attackLane-this.lane)!==dir)return false;
  this.stop('steal');return true
 }
 stop(kind='stop'){if(this.teamPlay&&kind==='stop'&&this.rivalStage==='drive'){kind='steal'}if(kind==='steal')this.steals++;this.stops++;if(kind==='block')this.blocks++;this.result=kind;this.phase='stop'}
 finishDrive(){
  this.phase='shoot';this.hold=0;this.aimLock=null;
  if(this.liveCourt){this.shotPressure=this.possession===0?0:this.dynamicTeam?this.shotPressureAtPlayer:clamp(1-Math.abs(this.defenderLane-this.lane)/.42,0,1);this.target=this.lane}
  else if(this.motionPlay)this.lane=this.target;
 }
 dribble(){
  if(this.phase!=='drive'||this.dribbles>=this.driveGoal)return false;
  this.dribbles++;
  if(this.motionPlay&&!this.roomActive){
   if(!this.liveCourt)this.lane+=(this.target-this.lane)*(.45+.55/Math.max(1,this.driveGoal-this.dribbles+1));
   else if(this.possession===0)this.lane+=(this.target-this.lane)*.86;
   else if(this.crossTime<=0&&Math.abs(this.defenderLane-this.lane)<.20){
    // Modest open-lane assistance, rather than teleporting to a preset spot.
    const open=this.defenderLane>=0?-1:1;this.lane=clamp(this.lane+open*.15,-1,1)
   }
  }
  if(this.dribbles>=this.driveGoal&&(!this.roomActive||this.roomForward>=.9))this.finishDrive();return true
 }
 canShoot(){return this.phase==='shoot'&&(!this.timedAim||!!this.aimLock)&&(this.motionPlay||Math.abs(this.lane-this.target)<=this.shootTolerance)}
 shoot(rotations){
  if(!this.canShoot()||this.skillShots&&(!Number.isFinite(rotations)||rotations<.12))return false;
  // Spin is the arcade's virtual range input, not measured real throw
  // power. Three turns centers range; no bonus for extra speed or height.
  const aimOffset=this.shotOffset,turns=this.skillShots?rotations:SHOT_TURNS,
   grade=spinGrade(turns,SPIN_WINDOWS.full),spinOK=grade==='perfect'||grade==='make',
   make=spinOK&&Math.abs(aimOffset)<=this.makeTolerance,perfect=make&&grade==='perfect',
   offset=make?aimOffset*.55:aimOffset,
   depth=make?(turns-SHOT_TURNS)*.15:spinOK?0:Math.sign(turns-SHOT_TURNS)*clamp(.36+Math.abs(turns-SHOT_TURNS)*.35,.36,1.12),
   kind=make?'swish':!spinOK?grade:Math.abs(aimOffset)<=.54?'rim-out':'wide';
  this.perfectStreak=perfect?this.perfectStreak+1:0;
  this.shotResult={offset,aimOffset,depth,turns,make,perfect,perfectStreak:this.perfectStreak,kind,aimQuality:this.aimLock?.quality||null,points:this.shotPoints,contact:!make&&(kind==='rim-out'||kind==='long')};
  if(make){this.score+=this.shotResult.points;if(this.dynamicTeam&&this.possessionPasses){this.assists++;if(this.giveAndGo)this.giveAndGos++;this.shotResult.assisted=true;this.shotResult.giveAndGo=this.giveAndGo}}this.phase=make?'basket':'miss';return true
 }
 next(){
  if(this.phase==='basket'||this.phase==='miss'){
   this.phase='defend';this.target=(this.junior?JUNIOR_OPP:OPP)[this.possession%3];this.elapsed=0;this.hold=0;this.attackClock=0;this.attackLane=this.target;this.attackGoal=this.target;this.attackSwitch=0;this.rivalCarrier=this.possession%3;this.defenseWings=[0,1,2].filter(id=>id!==this.rivalCarrier);this.rivalDepthOffset=0;this.rivalPass=null;this.rivalPassed=false;this.rivalStage='drive';this.contestTimer=0;this.roomActive=false;return true
  }
  if(this.phase==='stop'||this.phase==='opponent'){
   this.possession++;if(this.possession>=this.totalRounds){this.phase='finish';return true}
   this.fastBreak=this.dynamicTeam&&this.result==='steal';this.dribbles=0;this.shotAim=0;this.shotResult=null;this.phase='drive';this.target=(this.junior?JUNIOR_LANES:LANES)[this.possession%3];this.hold=0;this.elapsed=0;this.initCourt();if(this.fastBreak)this.depthOffset=-.055;return true
  }
  return false
 }
 tick(dt){
  if(!Number.isFinite(dt)||dt<=0)return;
  this.teamTick(dt);if(this.phase==='pass'){this.passFlight.time+=dt;if(this.passFlight.time>=this.passFlight.duration)this.completePass();return}
  if(this.liveCourt){
   this.crossTime=Math.max(0,this.crossTime-dt);this.contestTimer=Math.max(0,this.contestTimer-dt);
   if(this.phase==='drive'){
    // Defender follows the ball with a reaction delay; a crossover freezes
    // their chase briefly. Later defenders close space more quickly.
    if(this.crossTime<=0){const pace=[.28,.70,.98][Math.min(2,this.possession)]*(this.screenHelp?.48:1),goal=clamp(this.lane+(this.possession===0?.64:0),-.94,.94);this.defenderLane+=clamp(goal-this.defenderLane,-pace*dt,pace*dt)}
    return
   }
  }
  if(this.phase!=='defend')return;
  const before=this.elapsed;this.elapsed+=dt;const activeDt=this.motionPlay?Math.max(0,this.elapsed-Math.max(.95,before)):dt;if(!activeDt)return;
  if(!this.liveCourt){this.hold=this.inDefenseLane?this.hold+activeDt:Math.max(0,this.hold-activeDt*2);if(this.hold>=this.defenseHold){this.stop()}else if(this.elapsed>=this.defenseLimit){this.opponent+=2;this.phase='opponent'}return}
  this.attackClock+=activeDt;if(this.dynamicTeam&&!this.rivalPass)this.rivalDepthOffset+=clamp(-this.rivalDepthOffset,-activeDt*.10,activeDt*.10);
  if(this.teamPlay&&this.rivalPass){
   this.rivalPass.time+=activeDt;this.hold=0;this.target=this.rivalPass.toLane;
   if(this.rivalPass.time>=this.rivalPass.duration){
    const p=this.rivalPass;if(this.dynamicTeam){
     const slot=this.defenseWings.indexOf(p.to),mark=this.teamWingIds[slot];
     this.defenseWings[slot]=p.from;this.markLanes[mark]=this.attackLane;this.markDepths[mark]=this.rivalDepth;
     this.rivalDepthOffset=p.toDepth-(.17+.44*this.rivalDriveProgress);
    }this.rivalCarrier=p.to;this.attackLane=p.toLane;this.attackGoal=p.toLane;this.attackSwitch=this.attackClock+.55;this.rivalPass=null
   }
   return
  }
  if(this.rivalStage==='drive'){
   if(this.teamPlay&&this.possession>0&&!this.rivalPassed&&this.attackClock>1.35&&this.attackClock<this.attackDuration-.65){
    this.rivalPassed=true;
    const id=this.rivalWingIds.filter(id=>Math.abs(this.rivalWingLane(id)-this.attackLane)>.25).sort((a,b)=>Math.abs(this.rivalWingLane(b)-this.lane)-Math.abs(this.rivalWingLane(a)-this.lane))[0],toLane=id===undefined?this.attackLane:this.rivalWingLane(id);
    if(id!==undefined){this.rivalPass={from:this.rivalPlayer,to:id,toLane,toDepth:this.dynamicTeam?this.markDepths[this.teamWingIds[this.rivalWingIds.indexOf(id)]]:undefined,time:0,duration:.32};this.target=toLane;this.hold=0;return}
   }
   // First possession teaches tracking without a deadline. Later the rival
   // feints away from a well-positioned player and takes a real visible shot.
   if(this.possession>0&&this.attackClock>=this.attackSwitch){
    this.attackSwitch=this.attackClock+(this.possession===1?1.25:.95);
    const away=this.lane>=this.attackLane?-1:1;
    this.attackGoal=clamp(this.attackLane+away*(this.possession===1?.68:.85),-.88,.88)
   }
   const pace=this.possession===0?.32:this.possession===1?.64:.86;
   this.attackLane+=clamp(this.attackGoal-this.attackLane,-pace*activeDt,pace*activeDt);this.target=this.attackLane;
   if(this.attackClock>=this.attackDuration){this.rivalStage='shoot';this.hold=Math.min(this.hold,this.defenseHold*.65)}
  }
  this.hold=this.inDefenseLane?this.hold+activeDt:Math.max(0,this.hold-activeDt*2);
  if(this.guardWindow&&this.inDefenseLane&&this.contestTimer>0){this.stop('block');return}
  if(this.hold>=this.defenseHold&&(this.rivalStage==='drive'||this.possession===0)){this.stop();return}
  if(this.rivalStage==='shoot'&&this.possession>0&&this.attackClock>=this.attackDuration+1.25){
   if(this.hold>=this.defenseHold*.85)this.stop('pressure');
   else{this.opponent+=2;this.phase='opponent'}
  }
 }

}
return {sample,Turns,Dribble,SpinShot,AimMeter,BlueAimTap,LiveLift,SideSweep,GuardRaise,PassPush,ArcadeRound,Match,COURT,shotValue,SHOT_TURNS,SPIN_WINDOWS,TAU,clamp};
});


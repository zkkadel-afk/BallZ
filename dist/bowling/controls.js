/* BallZ Bowling input adapter: exclusively consumes the existing calibrated
 * BLE stream when Bowling owns the route. This does not edit the detector,
 * BLE engine, preferences, Putt Club, or any shared menu navigator.
 * Body +Y is blue, world +Y is up. Floor roll power is angular speed (not
 * travel distance), and aim is relative tilt/heading, not compass heading.
 *
 * 'sport' is the mode Bowling Club plays: tap blue (left) or red (right) to
 * MOVE, tap green, tap blue or red to AIM, tap green, then ROLL. Only the straightness of the roll matters. The
 * older roll/toss/twist modes remain for the Mechanics Lab baselines.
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
// How far off the green line a roll may drift before it visibly curves.
// Tune here after floor tests: `easy` degrees count as straight, `full`
// degrees give the largest curve, `bend` softens the start of the ramp.
const LINE=Object.freeze({easy:5,full:36,easyHook:.04,bend:1.05,settle:.10,arc:.90,sideArc:2.6,peak:1.3,reverseArc:2.2,maxSeconds:1.3,looseArc:3.4,sureTurn:2*TAU,rest:.35});
// Ten blue/red taps cross from the far left to the far right (five from the middle).
const SHOT_POWER=72, MAX_MOVE=.40, SPORT_AIM=.028, MOVE_STEP=MAX_MOVE/5, AIM_STEP=SPORT_AIM/5;
function curveFor(degrees){
 const d=Math.abs(degrees),s=Math.sign(degrees);
 if(!(d>0))return 0;
 if(d<=LINE.easy)return s*LINE.easyHook*d/LINE.easy;
 return s*(LINE.easyHook+(1-LINE.easyHook)*Math.pow(clamp((d-LINE.easy)/(LINE.full-LINE.easy),0,1),LINE.bend));
}
const toWorld=([w,x,y,z],v)=>{
 const tx=2*(y*v[2]-z*v[1]),ty=2*(z*v[0]-x*v[2]),tz=2*(x*v[1]-y*v[0]);
 return [v[0]+w*tx+y*tz-z*ty,v[1]+w*ty+z*tx-x*tz,v[2]+w*tz+x*ty-y*tx];
};
/* Reconstructs the path of a rolling ball. A ball rolling without slipping
 * travels at (world spin × up), so integrating that direction gives its path
 * in ball radii. The red/blue pole at rest defines the green line: with red on
 * the right, forward is up × red. Drift from that line becomes the curve. A
 * crooked roll is therefore a result, never a rejected attempt.
 * An IMU cannot prove floor contact, so the same roll works in two hands.
 *
 * Nobody has to hold still. A calm placement only lets a short roll count
 * sooner; otherwise about half a turn of travel bowls, and two full spins of any
 * kind since the ball last rested ALWAYS bowl, whatever bumps came before. */
class StraightRoll{
 constructor(){this.place()}
 place(hint=''){this.state='place';this.hint=hint;this.still=0;this.red=null;this.low=0;this.lift=0;this.vy=0;this.rest=9.81;this.turn=0;this.quiet=0;this.clear();}
 // A bump or a lift drops the calm placement but keeps the spins so far.
 loosen(){this.state='place';this.still=0;this.red=null;this.lift=0;this.vy=0;this.clear();}
 clear(){this.f=0;this.r=0;this.peak=0;this.elapsed=0;this.slow=0;this.flip=1;this.best=0;this.path=[[0,0]];}
 get degrees(){return Math.atan2(this.r,Math.max(.001,this.f))*180/Math.PI}
 get straight(){return clamp(1-Math.max(0,Math.abs(this.degrees)-LINE.easy)/26,0,1)}
 get result(){return {degrees:this.degrees,hook:curveFor(this.degrees),straight:this.straight,path:this.path.slice()}}
 // Returns 'ready' | 'launch' | 'curve' | 'done' | 'short' | null.
 push(a,g,q,dt){
  const red=toWorld(q,[0,-1,0]),spin=toWorld(q,g),mag=Math.hypot(...a)/9.81,sp=Math.hypot(...g);
  const flat=Math.hypot(red[0],red[2]),tilt=Math.asin(clamp(Math.abs(red[1]),0,1));
  this.low=mag<.38?this.low+dt:0;
  const stable=tilt<.85&&sp<.55&&mag>.83&&mag<1.18;
  // Vertical speed since the last rest, against this ball's own resting pull,
  // tells lowering or lifting it by hand from rolling it along a surface.
  const pull=toWorld(q,a)[1];
  if(stable)this.rest+=(pull-this.rest)*(1-Math.exp(-dt/.05));
  this.vy=this.vy*Math.exp(-dt/.6)+(pull-this.rest)*dt;
  if(this.state!=='live'&&this.state!=='done'){
   this.quiet=sp<.55?this.quiet+dt:0;
   if(this.quiet>LINE.rest)this.turn=0;else this.turn+=sp*dt;
  }
  if(this.state==='place'){
   this.still=stable?this.still+dt:0;
   if(this.still<LINE.settle){
    if(this.quiet>LINE.rest){this.red=null;this.clear();return null;}
    // The green line is wherever it lay when the ball began rolling along it.
    if(!this.red&&sp>1&&tilt<.75&&Math.abs(g[1])>.7*sp){this.clear();this.red=[red[0]/flat,red[2]/flat];}
    if(this.red)this.travel(spin,dt);
    if(Math.hypot(this.f,this.r)>=LINE.looseArc||this.turn>=LINE.sureTurn)return this.release();
    return null;
   }
   this.red=[red[0]/flat,red[2]/flat];this.state='ready';this.still=0;this.vy=0;this.clear();return 'ready';
  }
  if(!['ready','live'].includes(this.state))return null;
  if(this.state==='ready'){
   // Carrying it away, a drop or a knock needs a fresh placement.
   this.lift=tilt>.95&&sp<1.2?this.lift+dt:0;
   const rolling=sp>3&&Math.abs(g[1])>.75*sp;
   if(this.low>.045||this.lift>.22||!rolling&&(Math.abs(this.vy)>.30||mag>3.7)){this.loosen();return null;}
   if(stable){
    this.still+=dt;
    if(this.still>.12){this.vy=0;const tried=this.f>.12;this.red=[red[0]/flat,red[2]/flat];this.clear();if(tried)return 'short';}
    return null;
   }
   this.still=0;this.travel(spin,dt);
   if(this.turn>=LINE.sureTurn)return this.release();
   // A small backswing cancels itself out. A long roll that way means the
   // ball was set down with blue on the right, so mirror the line.
   if(this.f<=-LINE.reverseArc){this.flip=-1;this.f=-this.f;this.r=-this.r;this.path=this.path.map(([x,y])=>[-x,-y]);}
   if(this.peak<LINE.peak)return null;
   if(this.sideways){if(this.f<-Math.abs(this.r)||Math.hypot(this.f,this.r)<LINE.sideArc)return null;}
   else if(this.f<LINE.arc)return null;
   return this.release();
  }
  this.elapsed+=dt;
  this.slow=sp<.8?this.slow+dt:0;
  if(this.elapsed>=LINE.maxSeconds||this.slow>=.08||this.low>.045||mag>3.2)return this.finish();
  // Rolling back again (a wall, or wrists returning) is not part of the shot.
  const step=this.along(spin);
  if(this.f+step[0]*dt<this.best-.12){
   if(this.flip<0){this.clear();this.state='live';return 'curve';}
   return this.finish();
  }
  this.f+=step[0]*dt;this.r+=step[1]*dt;this.best=Math.max(this.best,this.f);this.trace();
  return 'curve';
 }
 // Speed forward along, and right of, the green line, in ball radii.
 along(spin){const vx=-spin[2],vz=spin[0],[x,z]=this.red;return [(vx*z-vz*x)*this.flip,(vx*x+vz*z)*this.flip];}
 travel(spin,dt){
  const speed=Math.hypot(spin[0],spin[2]);if(speed<.30)return;
  const [f,r]=this.along(spin);
  this.f+=f*dt;this.r+=r*dt;this.peak=Math.max(this.peak,speed);this.trace();
 }
 get sideways(){return Math.abs(Math.atan2(this.r,this.f))>75*Math.PI/180}
 // Already rolling: take the line from the way it is going right now.
 start(q,g){
  const spin=toWorld(q,g),v=Math.hypot(spin[0],spin[2])||1;
  this.place();this.red=[-spin[0]/v,-spin[2]/v];this.release();
 }
 release(){
  if(!this.red)this.red=[1,0];
  if(this.f<0&&Math.abs(this.f)>Math.abs(this.r)){this.flip*=-1;this.f=-this.f;this.r=-this.r;this.path=this.path.map(([x,y])=>[-x,-y]);}
  const total=Math.hypot(this.f,this.r);
  // No usable direction (spun on the spot): bowl it straight.
  if(total<.5){this.clear();this.f=1;this.path=[[0,0],[0,1]];}
  else if(this.sideways){
   // Set down sideways: whichever way it really rolls becomes the line.
   const fx=this.f/total,rx=this.r/total,[x,z]=this.red;
   this.red=[x*fx-z*rx,z*fx+x*rx];this.f=total;this.r=0;this.path=[[0,0],[0,total]];
  }
  this.best=this.f;this.state='live';this.elapsed=0;this.slow=0;return 'launch';
 }
 trace(){const l=this.path[this.path.length-1];if(this.path.length<90&&Math.hypot(this.r-l[0],this.f-l[1])>.12)this.path.push([this.r,this.f]);}
 finish(){if(this.state!=='live')return null;this.state='done';return 'done';}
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
 publishPosition(v,force=false){this.position=clamp(Number.isFinite(v)?v:0,-MAX_MOVE,MAX_MOVE);if(force||!Number.isFinite(this.sentPosition)||Math.abs(this.position-this.sentPosition)>=.001){this.sentPosition=this.position;this.emit('onPosition',this.position);}return this.position;}
 setStage(stage){this.stage=stage;this.settle=0;this.heldGreen=false;if(this.motion?.enabled)this.motion.stop();this.shake?.reset();this.emit('onStage',stage);}
 publishPower(v,force=false){this.power=pct(v);if(force||!Number.isFinite(this.sentPower)||Math.abs(this.power-this.sentPower)>=1){this.sentPower=this.power;this.emit('onPower',this.power);}return this.power;}
 configure(mode='twist',options={}){
  this.stop();this.mode=['sport','roll','toss','twist'].includes(mode)?mode:'twist';this.space=options.space==='open'?'open':'compact';
  const {Internet,Impact,Shake,Roll,Putt,Menu}=this.e=engines();
  this.available=!!(Internet&&Impact&&Shake&&Roll&&Putt&&Menu);
  // Read existing compact/open full-scale calibration, but never write a
  // shared play-space preference from Bowling.
  const scale=root.BallZPlaySpace?.profile(this.space)?.fullScale||(this.space==='open'?21:12.5);
  this.roll=Roll?new Roll.RollLabInput(scale).setAimTuning({leanGain:.98,headingGain:.38,timeConstant:.115,maxRate:1.25,sticky:true}):null;
  this.retrieve=Roll?new Roll.RetrieveGate():null;
  this.toss=Putt?new Putt.TossInput():null;
  // Bowling Club pauses with two green taps, so blue and red can step the
  // aim with no wait. The older lab modes keep the usual two blue taps.
  const pauseColor=this.mode==='sport'?'groove':'blue';
  this.pauseGesture=Menu?.BluePauseGesture&&Impact?new Menu.BluePauseGesture(Impact,{color:pauseColor}):null;
  this.motion=Internet&&Impact&&Shake?new Internet.MotionInput({Impact,Shake,gameplayPause:true}):null;
  if(this.motion&&pauseColor==='groove'&&Menu?.BluePauseGesture){
   // Swap the shared pause pair for a green one; blue taps then pass at once.
   const motion=this.motion,reset=motion.reset.bind(motion);
   motion.reset=()=>{reset();if(motion.bluePause)motion.bluePause=new Menu.BluePauseGesture(Impact,{color:'groove'});};motion.reset();
  }
  this.line=new StraightRoll();
  this.shake=Menu?.WakeGesture&&Shake?new Menu.WakeGesture(Shake,Menu.MENU_SELECT):null;
  this.nav=Menu?.ButtonNavigation&&this.motion?new Menu.ButtonNavigation(new Internet.MotionInput({Impact,Shake}),Shake):null;
  this.aim=0;this.sentAim=NaN;this.position=0;this.sentPosition=NaN;this.power=60;this.sentPower=NaN;this.message='';this.state='off';this.pending=false;this.recovery=null;this.lastSample=null;
  this.settle=0;this.pauseWaiting=false;this.standalonePause=false;this.recoveryQuiet=0;this.navStarted=false;this.rollRetry=false;this.resetPinch();
  return this;
 }
 stop(){this.endLine();this.pauseGesture?.reset();this.pauseHint(false);if(this.motion?.enabled)this.motion.stop();this.nav?.stop();this.navStarted=false;this.pending=false;this.breakRecoveryContinuity();this.state='off';this.lastSample=null;this.hold=null;this.rejected=0;this.settle=0;return this;}
 // Navigation owns only setup/pause/handoff/finish screens; it never shares
 // a packet with the gameplay dial or the virtual launch path.
 navigation(){this.endLine();this.pauseGesture?.reset();this.pauseHint(false);if(this.motion?.enabled)this.motion.stop();this.nav?.stop();this.navStarted=false;this.pending=false;this.hold=null;this.state='navigation';this.message='';return this;}
 // A real connection interruption clears gesture/collection continuity but
 // does not discard a released shot. No new launch is armed here.
 connectionInterrupted(){this.endLine();this.pauseGesture?.reset();this.pauseHint(false);this.motion?.stop();this.nav?.stop();this.breakRecoveryContinuity();this.lastSample=null;this.hold=null;}
 // Resume a suspended virtual ball animation without enabling a new shot.
 observeRecovery(){if(this.motion?.enabled)this.motion.stop();this.nav?.stop();this.navStarted=false;this.pending=false;this.hold=null;this.message='';this.state='spent';return this;}
 startShot(initialAim=0){
  this.lastSample=this.clock();this.hold=null;this.rejected=0;
  this.pauseGesture?.reset();this.pauseHint(false);  this.nav?.stop();this.navStarted=false;if(this.motion?.enabled)this.motion.stop();this.message='';this.pending=true;
  this.publishAim(initialAim,true);this.publishPower(this.mode==='sport'?SHOT_POWER:this.mode==='twist'?60:0,true);
  if(this.mode==='sport'){
   this.publishPosition(0,true);
   // Holding blue up is itself proof of pickup, so a new turn never waits
   // on the retrieval gate that protects the menus.
   this.recovery=null;this.recoveryQuiet=0;this.retrieve?.reset();this.resetPinch();
  }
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
  if(this.mode==='sport'){this.line.place();this.early=0;this.state='dial';this.setStage('move');this.sportStatus();return;}
  if(this.mode==='roll'){
   this.armRoll();this.rollRetry=false;this.state='roll';this.status('Green down. Red right. Hold still.');
  }else{this.state='dial';this.status('Blue side up. Hold still.');}
 }
 sportStatus(){
  // Blue and red taps work in any grip, so Move and Aim never ask for blue on top.
  if(this.stage==='move')this.status('Slide left or right · tap green');
  else if(this.stage==='aim')this.status('Swing the arrow · tap green');
  else this.status(this.line.state==='ready'?(this.line.hint==='short'?'Roll a little farther':'Roll straight'):'Set the green line down · red on your right');
 }
 lockStage(){
  this.emit('onLock',this.stage);
  if(this.stage==='move'){this.setStage('aim');this.sportStatus();}
  else{this.line.place();this.early=0;this.state='roll';this.setStage('roll');this.sportStatus();}
 }
 // A turn's straightness is final once the real ball stops, is picked up or
 // the signal drops. The shot itself has already been released.
 endLine(){if(this.line?.finish())this.emit('onStraight',this.line.result);}
 // Any point before the roll: shake to raise or lower the bumpers.
 shaken(a,g,q,dt){
  if(this.mode!=='sport'||!this.shake||!(this.state==='dial'||this.state==='roll'&&this.line.state==='place'&&this.line.turn<3))return false;
  if(this.shake.push(a,g,dt,bodyUp(q))?.wake){
   this.motion?.stop();this.settle=0;this.pauseGesture?.reset();this.pauseHint(false);this.emit('onShake');return true;
  }
  return false;
 }
 get shaking(){const s=this.shake?.group;return !!s&&(s.qualified||s.count>=3);}
 bowl(){
  this.early=0;this.pauseHint(false);
  this.recovery='roll';this.retrieve.reset();this.resetPinch();this.recoveryQuiet=0;this.state='spent';
  this.status('Rolling');
  this.emit('onLaunch',{angle:this.aim,position:this.position,power:SHOT_POWER,...this.line.result});
 }
 sampleSport(a,g,q,dt){
  if(this.state==='roll'){
   const event=this.line.push(a,g,q,dt);
   if(event==='launch'){this.bowl();return;}
   if(event==='short')this.line.hint='short';
   this.sportStatus();return;
  }
  // Rolled before locking? Two full spins along the green line still bowl,
  // using the move and aim as they stand.
  const spin=Math.hypot(...g),along=Math.abs(g[1])>.6*spin&&this.e.Roll.pose(q)?.tilt<.75;
  this.idle=spin<.55?(this.idle||0)+dt:0;
  this.early=this.idle>LINE.rest?0:(this.early||0)+(along?spin*dt:0);
  if(this.early>=LINE.sureTurn){this.line.start(q,g);this.setStage('roll');this.bowl();return;}
  if(!this.motion.enabled){
   const m=Math.hypot(...a);
   this.settle=m>7.6&&m<12.2&&Math.hypot(...g)<1.8?this.settle+dt:0;
   if(this.settle>=.12){this.motion.start();this.settle=0;}
   this.sportStatus();return;
  }
  this.motion.push(a,g,dt,'pole');const signal=this.motion.drain();
  if(signal.events.some(e=>e.type==='flight'||e.type==='signalLost')){this.motion.stop();this.settle=0;this.heldGreen=false;this.sportStatus();return;}
  this.pauseHint(!!this.motion.bluePause?.waiting);
  if(signal.events.some(e=>e.type==='pause')){this.heldGreen=false;this.pauseHint(false);this.emit('onMenu');return;}
  const tap=signal.events.find(e=>e.type==='tap');
  // A big hit rattles like the start of a shake. The hit still counts.
  if(this.shake?.group?.qualified||this.shaking&&!tap)return;
  // A green tap locks once the two-green pause window has closed, and a
  // second quick green pauses instead, so one tap never does both.
  if(tap?.color==='groove'){this.heldGreen=true;}
  if(this.heldGreen&&!this.motion.bluePause?.waiting){this.heldGreen=false;this.lockStage();return;}
  // Blue steps left, red steps right. Taps past the edge just stay there.
  if(tap?.color==='blue'||tap?.color==='red')this.nudge(tap.color==='red'?1:-1);
 }
 nudge(dir){
  const snap=(v,step)=>Math.round(v/step)*step;
  if(this.stage==='move')this.publishPosition(snap(this.position+dir*MOVE_STEP,MOVE_STEP));
  else this.publishAim(clamp(snap(this.aim+dir*AIM_STEP,AIM_STEP),-SPORT_AIM,SPORT_AIM));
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
   // A menu (next bowler, pause) only needs the rolled ball to have come to
   // rest, so its impacts can't choose. Asking for a lift there left green-up
   // taps unanswered; the next shot still starts from a fresh placement.
   const settled=this.state==='navigation'&&this.retrieve.state!=='stop';
   if(this.retrieve.state!=='ready'&&!this.retrieve.canContinueDial&&!this.retrieve.canContinueHole&&!pinched&&!settled)return false;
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
  if(age>=RECOVERY.holdMs&&!this.rollingFree)this.startHold(time,'stale');
  return null;
 }
 // A short Bluetooth gap must not cost a player their roll: keep the spins
 // counted so far and carry on with the next good packet.
 get rollingFree(){return this.mode==='sport'&&(this.state==='roll'||this.state==='spent'&&this.line.state==='live')}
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
  this.endLine();this.shake?.reset();
  this.breakRecoveryContinuity();this.pauseGesture?.reset();this.pauseHint(false);
  if(this.mode==='sport')this.line.place();
  else if(this.state==='roll'){this.armRoll();this.rollRetry=true;}
  if(this.state==='toss')this.toss.arm();
  if(this.state==='dial'){if(this.motion?.enabled)this.motion.stop();this.settle=0;}
  if(this.state==='navigation'){this.nav?.stop();this.navStarted=false;}
  this.status('Signal paused · hold Ball2 still');
 }
 sample(a,g,q,dt){
  if(this.state==='off'||!this.available)return;
  const time=this.clock(),lost=this.lastSample!==null&&time-this.lastSample>900;
  const good=valid(a,3)&&valid(g,3)&&valid(q,4)&&Math.abs(Math.hypot(...q)-1)<=.04&&Number.isFinite(dt)&&dt>0&&dt<=.025;
  if(!good&&this.rollingFree&&!(lost&&this.state==='spent')){this.rejected++;return;}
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
  const sport=this.mode==='sport';
  const preRoll=this.state==='roll'&&['place','ready'].includes(sport?this.line.state:this.roll?.state);
  const floorMotion=preRoll&&!held&&(Math.hypot(...a)>3.7*9.81||
   Math.abs(g[1])>.48&&Math.abs(g[1])/Math.max(.001,Math.hypot(...g))>=.55);
  const standalone=!this.motion?.enabled&&!this.recovery&&!floorMotion&&
   (preRoll||held&&(this.state==='dial'||this.state==='spent'));
  if(standalone!==this.standalonePause){this.pauseGesture?.reset();this.standalonePause=standalone;}
  if(standalone){if(this.pauseGesture?.push(a,g,dt)?.pause){this.pauseHint(false);this.emit('onMenu');return;}this.pauseHint(!!this.pauseGesture?.waiting);}
  else {if(this.pauseGesture?.waiting)this.pauseGesture.reset();if(!this.motion?.enabled)this.pauseHint(false);}

  if(sport&&this.state==='spent'&&this.line.state==='live'){
   const event=this.line.push(a,g,q,dt);
   if(event==='curve')this.emit('onCurve',this.line);
   else if(event==='done')this.emit('onStraight',this.line.result);
   return;
  }
  if(this.shaken(a,g,q,dt))return;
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
  if(sport){this.sampleSport(a,g,q,dt);return;}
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
Object.assign(BowlingControls,{MAX_MOVE,SPORT_AIM,MOVE_STEP,AIM_STEP,SHOT_POWER,LINE,StraightRoll,curveFor});
BowlingControls.MAX_AIM=MAX_AIM;BowlingControls.RECOVERY=RECOVERY;
root.BallZBowlingControls=BowlingControls;
if(typeof module!=='undefined')module.exports=BowlingControls;
})(typeof globalThis!=='undefined'?globalThis:this);

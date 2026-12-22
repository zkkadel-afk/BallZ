/* Experimental, isolated putt input. No writes to the shared motion engine or game state.
   Body -Y is red; +Y is blue. World +Y is up. We infer relative groove heading,
   not absolute compass heading or physical contact. */
(function(root){
'use strict';
const TAU=2*Math.PI, clamp=(v,lo,hi)=>Math.min(hi,Math.max(lo,v));
const wrap=v=>Math.atan2(Math.sin(v),Math.cos(v));
const valid=(v,n)=>Array.isArray(v)&&v.length===n&&v.every(Number.isFinite);
function redAxis(q){
 const [w,x,y,z]=q;
 return [2*(w*z-x*y),2*(x*x+z*z)-1,-2*(y*z+w*x)];
}
function pose(q){
 if(!valid(q,4)||Math.abs(Math.hypot(...q)-1)>.04)return null;
 const red=redAxis(q),tilt=Math.asin(clamp(Math.abs(red[1]),0,1));
 return {heading:Math.atan2(red[2],red[0]),tilt,lean:-Math.asin(clamp(red[1],-1,1)),red};
}
function powerFor(speed,fullScale=21){return Math.round(clamp(100*Math.pow(Math.max(0,speed)/clamp(Number(fullScale)||21,6,30),.84),4,100)*10)/10;}
class RollLabInput{
 constructor(fullScale=21){this.setScale(fullScale);this.reset()}
 setScale(fullScale){this.fullScale=clamp(Number(fullScale)||21,6,30);return this.fullScale;}
 setAimTuning(tuning){this.aimTuning=tuning;return this;}
 reset(){this.reference=null;this.state='idle';this.mode='physical';this.angle=-Math.PI/2;this.tiltRef=null;this.baseAngle=this.angle;this.steady=0;this.low=0;this.candidate=null;this.result=null;this.reason='';this.latest=null;}
 startReference(){this.reference=null;this.state='reference';this.steady=0;this.candidate=null;this.result=null;this.reason='';this.low=0;}
 arm(mode='physical',angle=-Math.PI/2){
  this.mode=mode==='tilt'?'tilt':mode==='screen'?'screen':'physical';this.angle=wrap(angle);this.baseAngle=this.angle;this.tiltRef=null;this.yawTravel=0;this.lastAimHeading=null;this.headingLost=false;
  if(this.mode==='physical'&&this.reference===null){this.startReference();return;}
  this.state='place';this.steady=0;this.low=0;this.result=null;this.reason='';this.candidate=null;
 }
 pause(reason=''){this.state='idle';this.steady=0;this.candidate=null;this.result=null;this.reason=reason;this.low=0;}
 reject(reason){this.state='rejected';this.reason=reason;this.candidate=null;this.steady=0;this.result=null;}
 push(a,g,q,dt=1/800){
  if(!valid(a,3)||!valid(g,3)||!Number.isFinite(dt)||dt<=0||dt>.025||!pose(q)){
   if(['reference','place','ready','motion'].includes(this.state))this.reject('Invalid motion sample');return;
  }
  const p=pose(q),sp=Math.hypot(...g),gravity=Math.hypot(...a)/9.81,axis=g[1];
  // The tilt/locked modes don't know the direction of the real floor relative
  // to the TV; either sustained axial direction is intentional. Legacy
  // reference mode keeps its fixed forward convention. Capture the sign at onset.
  const forgiving=this.mode!=='physical',spinAxis=forgiving?Math.abs(axis):axis;
  const sticky=this.mode==='tilt'&&this.aimTuning?.sticky;
  const level=p.tilt<=(sticky?1.22:forgiving?.72:.55),axial=spinAxis>0&&spinAxis/Math.max(.001,sp)>=(forgiving?.55:.72);
  // Raw acceleration is used only for stationary checks and obvious impacts/flight.
  const stable=p.tilt<=.55&&sp<.55&&gravity>.83&&gravity<1.18&&Math.abs(a[1])/9.81<.57;
  this.latest={...p,stable,spin:sp,axis,gravity};
  if(!['reference','place','ready','motion'].includes(this.state))return;
  if(gravity<.38)this.low+=dt;else this.low=0;
  if(this.low>.045||(gravity>3.7&&!(level&&axial&&spinAxis>.48&&Math.abs(a[1])/Math.max(1,Math.hypot(...a))<.55))){this.reject('Lift or off-groove impact');return}
  if(this.state==='reference'){
   this.steady=stable?this.steady+dt:0;
   if(this.steady>=.65){this.reference=p.heading;this.angle=-Math.PI/2;this.state='ready';this.steady=0;}
   return;
  }
  if(this.state==='place'){
   this.steady=stable?this.steady+dt:0;
   if(stable&&this.mode==='physical')this.angle=wrap(-Math.PI/2+wrap(p.heading-this.reference));
   if(this.steady>=.36){if(this.mode==='tilt'&&!this.tiltRef)this.tiltRef={heading:p.heading,lean:p.lean};this.state='ready';this.steady=0;}
   return;
  }
  if(this.state==='ready'){
   // A tilt setup has its own neutral reference each shot. Relative heading
   // lets the player swivel further; leaning red-down steers right, blue-down
   // left. Both are relative to the virtual arrow, never compass direction.
   // Capture the last displayed aim BEFORE an axial roll, not from the spin.
   const [w,x,y,z]=q,worldSpinY=2*(x*y+w*z)*g[0]+(1-2*(x*x+z*z))*g[1]+2*(y*z-w*x)*g[2];
   const horizontal=!sticky||Math.abs(worldSpinY)/Math.max(.001,sp)<.72;
   const forward=level&&horizontal&&axial&&spinAxis>(forgiving?.48:.65)&&gravity>.5;
   if(this.mode==='tilt'&&!forward&&(sticky||level)&&gravity>.67&&gravity<1.45&&sp<(sticky?10:5)&&this.tiltRef){
    const lean=p.lean-this.tiltRef.lean,dead=.025;
    const t=this.aimTuning;
    const steer=Math.sign(lean)*Math.max(0,Math.abs(lean)-dead)*(t?.leanGain??2.2);
    if(t){
     // Heading becomes undefined when the red/blue axis points up. Freeze
     // there, then resume from the new heading (no 180-degree aim jump).
     if(sticky&&Math.abs(p.red[1])>.91){this.headingLost=true;}
     else{
      if(!this.headingLost)this.yawTravel+=wrap(p.heading-(this.lastAimHeading??this.tiltRef.heading));
      this.lastAimHeading=p.heading;this.headingLost=false;
     }
    }
    const target=wrap(this.baseAngle+(t?this.yawTravel*t.headingGain:wrap(p.heading-this.tiltRef.heading))+steer);
    const move=wrap(target-this.angle)*(1-Math.exp(-dt/(t?.timeConstant??.045)));
    this.angle=wrap(this.angle+(t?clamp(move,-t.maxRate*dt,t.maxRate*dt):move));
    // A smooth lateral lean or swivel is aim, not a launch. The forward
    // classifier and its existing sustained arc test still own power.
    if(stable||!forward)return;
   }
   if(stable){
    if(this.mode==='physical')this.angle=wrap(-Math.PI/2+wrap(p.heading-this.reference));
    return;
   }
   if(forward){
    const heading=this.mode==='physical'?wrap(-Math.PI/2+wrap(p.heading-this.reference)):this.angle;
    this.state='motion';this.candidate={angle:heading,tilt:p.tilt,heading:p.heading,sign:axis>=0?1:-1,elapsed:dt,good:dt,arc:spinAxis*dt,filtered:spinAxis,peak:spinAxis,bad:0,reverse:0,slow:0};
   }else if(!sticky&&(!level||sp>1.05||gravity<.67||gravity>1.45)){
    this.state='place';this.steady=0;
   }
   return;
  }
  const c=this.candidate;c.elapsed+=dt;
  const along=axis*c.sign;
  if(along<-.55)c.reverse+=dt;
  if(c.reverse>.025){if(sticky&&c.arc<.15){this.state='ready';this.candidate=null;}else this.reject('Roll forward');return}
  const rolling=level&&axial&&along>(forgiving?.36:.48)&&gravity>.45;
  if(rolling){
   c.good+=dt;c.arc+=along*dt;c.slow=0;
   c.filtered+=(along-c.filtered)*(1-Math.exp(-dt/.028));c.peak=Math.max(c.peak,c.filtered);
  }else if(sp<.8){c.slow+=dt;c.filtered*=Math.exp(-dt/.028)}
  else{c.bad+=dt;c.slow=0}
  // Reject abrupt off-axis changes rather than turn placement or handling into strokes.
  if(c.bad>(forgiving?.08:.05)){if(sticky&&c.arc<.20){this.state='ready';this.candidate=null;}else this.reject('Off-groove motion');return}
  const enough=c.good>=(forgiving?.052:.072)&&c.arc>=(forgiving?.060:.078)&&c.peak>=(forgiving?.56:.72);
  const finished=c.elapsed>=.24||c.slow>=.045||(c.elapsed>=.14&&c.filtered<c.peak*.76);
  if(!finished)return;
  if(!enough){this.state=sticky?'ready':'place';this.steady=0;this.candidate=null;this.reason='Roll too small to measure';return}
  const speed=c.peak;
  this.result={angle:c.angle,power:powerFor(speed,this.fullScale),fullScale:this.fullScale,angularSpeed:speed,spinDirection:c.sign,tiltDeg:c.tilt*180/Math.PI,windowMs:Math.round(c.elapsed*1000),axialSeconds:c.good,arcRadians:c.arc};
  this.state='spent';this.candidate=null;this.reason='';
 }
}
// A completed physical putt must be collected before another shot. The IMU
// cannot prove floor contact: require a settled stop, noticeable off-groove
// handling, and a deliberate steady groove placement (or still hold for Next).
class RetrieveGate{
 constructor(){this.reset();}
 reset(){this.state='stop';this.quiet=0;this.handled=false;this.off=0;this.heldQuiet=0;this.uprightQuiet=0;}
 push(a,g,q,dt){
  const p=pose(q);if(!p||!valid(a,3)||!valid(g,3)||!Number.isFinite(dt)||dt<=0||dt>.025)return;
  const grav=Math.hypot(...a)/9.81,sp=Math.hypot(...g),quiet=grav>.85&&grav<1.15&&sp<.55;
  // A settled blue-up hold is a stronger handoff signal than arbitrary
  // stillness. It also recovers a pickup missed between BLE packets: a
  // groove-forward floor roll cannot normally end with its axial blue up.
  this.uprightQuiet=quiet&&a[1]/Math.max(.001,grav*9.81)>.82?this.uprightQuiet+dt:0;
  if(this.state==='stop'){
   this.quiet=quiet?this.quiet+dt:0;
   if(this.quiet>=.17){this.state='collect';this.quiet=0;}
   return;
  }
  if(this.state==='collect'){
   // An axial bounce, a backward return, or a stationary ball is not pickup.
   if(Math.hypot(g[0],g[2])>.45&&p.tilt>.32)this.handled=true;
   this.off=this.handled&&p.tilt>.70&&grav>.70&&grav<1.40?this.off+dt:0;
   if(this.off>=.14){this.state='place';this.quiet=0;}
   return;
  }
  if(this.state==='place'||this.state==='ready'){
   this.heldQuiet=quiet?this.heldQuiet+dt:0;
   this.quiet=quiet&&p.tilt<.24?this.quiet+dt:0;
   // If a player moves again while the virtual putt is finishing, invalidate
   // readiness until the ball is placed steadily again.
   this.state=this.quiet>=.42?'ready':'place';
  }
 }
 get canContinueDial(){return this.uprightQuiet>=.35;}
 get canContinueHole(){return (this.state==='place'||this.state==='ready')&&this.heldQuiet>=.25;}
}
const api={RollLabInput,RetrieveGate,pose,powerFor,wrap,TAU};root.BallZRollLab=api;if(typeof module!=='undefined')module.exports=api;
})(typeof globalThis!=='undefined'?globalThis:this);

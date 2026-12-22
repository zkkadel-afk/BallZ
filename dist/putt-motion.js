/* Putt Club's motion-to-shot mapping. SI accelerometer and rad/s gyro;
   world +Y is up. Launch is inferred from a controlled upward impulse
   followed by release, not from travel distance or the landing impact. */
(function(root){
'use strict';
const C=(n,l,h)=>Math.max(l,Math.min(h,n)),wrap=n=>Math.atan2(Math.sin(n),Math.cos(n));
const band=d=>d<92?'precision':d<230?'approach':'drive';
const motionPower=(p,b)=>C(p*(b==='approach'?.65:b==='precision'?.40:1),4,100);
class AimFilter{
 constructor(angle=0){this.reset(angle)}
 reset(angle){this.angle=this.target=wrap(angle);return this.angle}
 advance(delta,dt,precision=false){
  if(Number.isFinite(delta))this.target=wrap(this.target+delta);
  dt=C(dt||0,0,.09);const rate=precision?.45:.95;
  this.angle=wrap(this.angle+C(wrap(this.target-this.angle)*(1-Math.exp(-dt/.15)),-rate*dt,rate*dt));
  return this.angle;
 }
}
const valid=(v,n)=>Array.isArray(v)&&v.length===n&&v.every(Number.isFinite);
function upward(a,q){const [w,x,y,z]=q;return 2*(x*y+w*z)*a[0]+(1-2*(x*x+z*z))*a[1]+2*(y*z-w*x)*a[2]}
// TOSS should feel like a small underhand pop, not a throw. Keep release
// confirmation separate from the push and never measure power from the catch.
const TOSS={settle:.18,upStart:.99,lowG:4.4,release:.04,releaseNoise:.014,
 minImpulse:.30,minPush:.030,fullScale:1.9};
class TossInput{
 constructor(){this.arm()}
 arm(){this.state='place';this.quiet=0;this.gravity=9.81;this.gravitySum=0;this.impulse=0;this.elapsed=0;this.release=0;this.releaseGap=0;this.pushTime=0;this.sideTime=0;this.motionQuiet=0;this.result=null;this.recovered=false;this.landed=false;this.flight=0;this.retry=false;}
 reject(){this.arm();this.retry=true}
 recoverFromGap(){if(this.state==='spent'){this.landed=true;this.quiet=0;this.recovered=false}else this.arm()}
 push(a,g,q,dt){
  if(!valid(a,3)||!valid(g,3)||!valid(q,4)||Math.abs(Math.hypot(...q)-1)>.08||!(dt>0&&dt<=.025)){
   if(this.state==='motion')this.reject();
   else if(this.state==='place'){this.quiet=0;this.gravitySum=0;}
   else if(this.state==='spent'){this.quiet=0;this.recovered=false;}
   return;
  }
  const mag=Math.hypot(...a),spin=Math.hypot(...g),up=upward(a,q),vertical=up/Math.max(.001,mag);
  const quiet=mag>7.9&&mag<11.8&&spin<1.35;
  if(this.state==='spent'){
   this.flight+=dt;if(mag>6.4&&this.flight>.035)this.landed=true;
   if(this.landed){
    // A small hand tremor shouldn't restart the entire catch timer, but
    // actual movement/free flight still requires a new stable hold.
    this.quiet=quiet?this.quiet+dt:mag>6.4&&mag<14&&spin<2?Math.max(0,this.quiet-2*dt):0;
    this.recovered=this.quiet>=.30;
   }
   return;
  }
  if(this.state==='place'){
   if(quiet){this.quiet+=dt;this.gravitySum+=up*dt;}
   else{this.quiet=0;this.gravitySum=0;}
   if(this.quiet>=TOSS.settle){
    // Use this particular ball's held readings, not a perfect 1g assumption.
    this.gravity=C(this.gravitySum/this.quiet,8.8,10.8);
    this.state='ready';this.quiet=0;
   }
   return;
  }
  const onset=this.gravity+TOSS.upStart;
  if(this.state==='ready'){
   // An unpowered drop cannot make its catch the start of a new shot.
   if(mag<TOSS.lowG){this.reject();return;}
   if(up>onset&&vertical>.68){
    this.state='motion';this.impulse=0;this.elapsed=0;this.release=0;this.releaseGap=0;this.pushTime=0;this.sideTime=0;this.motionQuiet=0;this.retry=false;
   }else return;
  }
  this.elapsed+=dt;
  const r=[.00134,-.00435,.00449],w2=g.reduce((v,n)=>v+n*n,0),d=g.reduce((v,n,k)=>v+n*r[k],0);
  const air=Math.min(mag,Math.hypot(...a.map((v,k)=>v-(g[k]*d-w2*r[k]))));
  if(air<TOSS.lowG){
   this.release+=dt;
   if(this.release>=TOSS.release){
    if(this.impulse>=TOSS.minImpulse&&this.pushTime>=TOSS.minPush){
     const speed=this.impulse;
     this.result={speed,power:C(100*Math.pow(speed/TOSS.fullScale,.9),4,100),releaseMs:Math.round(this.elapsed*1000)};
     this.state='spent';this.quiet=0;this.flight=0;
    }else this.reject();
   }
   return;
  }
  if(this.release>0){
   // Borderline readings just above low-g can briefly interrupt a gentle
   // release. Preserve the measured launch, never include the blip in power.
   if(air<6.4&&this.releaseGap+dt<=TOSS.releaseNoise){this.releaseGap+=dt;return;}
   if(this.release>=.010){this.reject();return;}
   this.release=0;this.releaseGap=0;
  }
  // A natural wrist angle can briefly swing off vertical. Reject sustained
  // lateral motion, not a single imperfect sample.
  this.motionQuiet=quiet&&up<=onset?this.motionQuiet+dt:0;
  if(this.motionQuiet>=.12){const gravity=this.gravity;this.reject();this.state='ready';this.gravity=gravity;return;}
  this.sideTime=mag>6.4&&vertical<.55?this.sideTime+dt:Math.max(0,this.sideTime-2*dt);
  if(this.sideTime>.045){this.reject();return;}
  this.impulse=Math.max(0,this.impulse+(up-this.gravity)*dt);
  if(up>onset&&vertical>.55)this.pushTime+=dt;
 }
}
const api={band,motionPower,AimFilter,TossInput,upward};root.BallZPuttMotion=api;if(typeof module!=='undefined')module.exports=api;
})(globalThis);

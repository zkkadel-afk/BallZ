/* Shell-only gesture quantizer. Reuses BallZInternet.MotionInput and its calibrated
   raw twist, impact and shake classifiers. No Bluetooth, calibration or game code. */
(function(root,factory){
 const api=factory(); if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.BallZMenuMotion=api;
})(typeof globalThis!=='undefined'?globalThis:this,function(){
 // Rotate the gyro coordinate frame for the existing dial classifier only.
 // Its tap classifier still receives unchanged body-frame acceleration, and
 // the gyro norm is preserved, so tap color and impact speed semantics stay intact.
 function projectYaw(g,up){
  if(!Array.isArray(g)||g.length!==3||!g.every(Number.isFinite)||!Array.isArray(up)||up.length!==3||!up.every(Number.isFinite))return null;
  const n=Math.hypot(...up);if(n<.5||n>1.5)return null;
  const yaw=g.reduce((sum,v,i)=>sum+v*up[i]/n,0),speed=Math.hypot(...g);
  return [Math.sqrt(Math.max(0,speed*speed-yaw*yaw)),yaw,0];
 }
 // Gesture interpretation is exclusive to the home launcher. The physical
 // impact/shake/flight input stays unchanged. A steady grip is a local
 // reference for side tilt, not a new device calibration.
 const dot=(a,b)=>a.reduce((v,n,k)=>v+n*b[k],0);
 const unit=a=>a.map(x=>x/(Math.hypot(...a)||1));
 const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
 class NaturalBrowse {
  constructor({twist=true}={}){this.twist=twist;this.reset();}
  reset(){this.basis=null;this.gravity=null;this.previous=null;this.tiltLocked=false;this.neutralTime=0;this.freeze=0;this.clear();}
  clear(){this.angle=0;this.travel=0;this.motionTime=0;this.gap=0;this.tiltTime=0;this.tiltDir=0;this.steerAngle=0;this.steerTravel=0;this.steerTime=0;this.steerGap=0;this.pending=null;}
  prime(){
   if(this.basis||!this.gravity)return;
   const up=unit(this.gravity),red=[0,-1,0],front=unit(red.map((v,k)=>v-dot(red,up)*up[k]));
   // If the user chose a pole-up grip, twist still works; a lateral tilt
   // has no unambiguous red-facing reference until a fresh grip.
   if(Math.abs(dot(red,up))<.85)this.basis={up,front,right:unit(cross(up,front))};
  }
  block(){this.clear();this.tiltLocked=true;this.neutralTime=0;}
  push(a,g,dt,up,armed){
   const gs=Math.hypot(...a)/9.81,sp=Math.hypot(...g);
   const edge=this.previous?Math.hypot(...a.map((v,k)=>v-this.previous[k]))/9.81:0;
   this.previous=[...a];this.freeze=Math.max(0,this.freeze-dt);
   // A tap's short impulse must never double as a browse. Keep the shared
   // tap path untouched while suppressing only our rotation candidates.
   if(edge>.75||gs<.65||gs>1.45||sp>12){this.freeze=.40;this.clear();return;}
   if(gs>.82&&gs<1.18&&sp<4){
    const u=unit(a),alpha=1-Math.exp(-dt/.065);
    this.gravity=this.gravity?unit(this.gravity.map((v,k)=>v+alpha*(u[k]-v))):u;
   }
   let side=0,pitch=0,upright=1;
   if(this.basis&&this.gravity){
    side=-dot(this.gravity,this.basis.right);pitch=-dot(this.gravity,this.basis.front);upright=dot(this.gravity,this.basis.up);
    if(Math.abs(side)<.12&&upright>.8&&Math.abs(pitch)<.45&&sp<.65){if((this.neutralTime+=dt)>=.12)this.tiltLocked=false;}else this.neutralTime=0;
   }
   if(!armed||this.freeze>0){this.clear();return;}
   if(this.pending)return;
   // Project the corrected gyro onto the actual upright direction. The
   // gravity observation handles a less-than-perfect connection alignment;
   // the quaternion remains available when the grip is moving quickly.
   const u=this.gravity&&gs>.84&&gs<1.16&&sp<4?this.gravity:unit(up);
   const yaw=dot(g,u),dominance=Math.abs(yaw)/Math.max(sp,.001);
   if(this.twist&&Math.abs(yaw)>=.16&&dominance>=.48&&gs>.80&&gs<1.20){
    this.angle+=yaw*dt;this.travel+=Math.abs(yaw)*dt;this.motionTime+=dt;this.gap=0;
    if(Math.abs(this.angle)>=Math.PI*32/180&&this.motionTime>=.10&&Math.abs(this.angle)/Math.max(this.travel,.001)>.70){this.pending=this.angle<0?'right':'left';return;}
   }else if((this.gap+=dt)>.16){this.angle=0;this.travel=0;this.motionTime=0;}
   // Steering-wheel gesture: rotate around the red-facing pole. Require
   // coherent wrist rotation AND the corresponding gravity tilt; stationary
   // drift from moving the grip during taps must not browse. A turn can
   // complete while the wrist is still moving, without holding a pose.
   if(!this.basis||this.tiltLocked||gs<.80||gs>1.20||upright<.58||Math.abs(pitch)>.52){this.steerAngle=this.steerTravel=this.steerTime=this.steerGap=0;return;}
   const steering=-dot(g,this.basis.front);
   if(Math.abs(steering)>=.16&&Math.abs(steering)/Math.max(sp,.001)>=.50){
    this.steerAngle+=steering*dt;this.steerTravel+=Math.abs(steering)*dt;this.steerTime+=dt;this.steerGap=0;
   }else this.steerGap+=dt;
   const direction=Math.sign(this.steerAngle),coherent=Math.abs(this.steerAngle)/Math.max(this.steerTravel,.001)>.72;
   if(Math.abs(this.steerAngle)>=Math.PI*18/180&&coherent&&this.steerTime>=.09&&side*direction>.15){
    this.pending=direction>0?'right':'left';this.tiltLocked=true;this.neutralTime=0;return;
   }
   // A slower turn can finish once the side tilt settles above 15 degrees.
   if(side*direction>.26&&sp<.8&&coherent&&Math.abs(this.steerAngle)>=Math.PI*13/180&&this.steerTime>=.10){
    if((this.tiltTime+=dt)>=.12){this.pending=direction>0?'right':'left';this.tiltLocked=true;this.neutralTime=0;return;}
   }else this.tiltTime=0;
   if(this.steerGap>.32){this.steerAngle=this.steerTravel=this.steerTime=this.steerGap=this.tiltTime=0;}
  }
  drain(){const action=this.pending;this.pending=null;return action;}
 }
 const DEFAULTS=Object.freeze({turnRevolutions:1/6,settleSeconds:.18,cooldownSeconds:.42,maxSpeed:6.5});
 class MenuMotion {
  constructor(input,options={}){
   if(!input||!['start','stop','push','drain'].every(k=>typeof input[k]==='function'))throw Error('Existing MotionInput required');
   this.input=input;this.config={...DEFAULTS,...options};this.rotation=options.natural?new NaturalBrowse():null;this.stop();
  }
  start(){this.input.start();this.rotation?.reset();this.active=true;this.clock=0;this.quiet=0;this.coolUntil=0;this.armed=false;this.angle=0;this.fault=null;this.fast=false;}
  stop(){this.input.stop();this.rotation?.reset();this.active=false;this.clock=0;this.quiet=0;this.coolUntil=0;this.armed=false;this.angle=0;this.fault=null;this.fast=false;}
  block(){this.rotation?.block();this.armed=false;this.angle=0;this.quiet=0;this.coolUntil=this.clock+this.config.cooldownSeconds;}
  push(a,g,dt,up){
   if(!this.active)return;
   if(!Array.isArray(a)||!Array.isArray(g)||a.length!==3||g.length!==3||!a.every(Number.isFinite)||!g.every(Number.isFinite)||!Number.isFinite(dt)||dt<=0||dt>.05){this.fault='signalLost';return;}
   if(this.fault)return;
   const projected=projectYaw(g,up);if(!projected){this.fault='signalLost';return;}
   this.clock+=dt;
   const speed=Math.hypot(...g),gravity=Math.hypot(...a)/9.81;
   this.quiet=speed<.45&&gravity>.85&&gravity<1.15?this.quiet+dt:0;
   if(speed>this.config.maxSpeed)this.fast=true;
   this.input.push(a,projected,dt);this.rotation?.push(a,g,dt,up,this.armed);
  }
  frame(){
   if(!this.active)return {state:'off',action:null};
   if(this.fault){const reason=this.fault;this.stop();return {state:'off',action:'fault',reason};}
   const signals=this.input.drain();
   if(!signals||!Array.isArray(signals.events)||!Number.isFinite(signals.rawTwist)){
    this.stop();return {state:'off',action:'fault',reason:'signalLost'};
   }
   const problem=signals.events.find(e=>e.type==='flight'||e.type==='signalLost');
   if(problem){this.stop();return {state:'off',action:'fault',reason:problem.type};}
   if(this.fast||signals.events.some(e=>e.type==='shake')){this.fast=false;this.block();return {state:'settling',action:null};}
   if(!this.armed){
    if(this.clock>=this.coolUntil&&this.quiet>=this.config.settleSeconds){
     // Discard classifier-internal delayed taps from the unarmed/settling period.
     // This resets only the independent launcher instance, not the shared engine.
     this.input.start();this.rotation?.prime();this.armed=true;this.angle=0;return {state:'ready',action:null};
    }
    return {state:'settling',action:null};
   }
   const tap=signals.events.find(e=>e.type==='tap');
   if(tap){
    this.block();return {state:'settling',action:tap.color==='blue'?'select':tap.color==='red'?'back':null};
   }
   if(this.rotation){
    const action=this.rotation.drain();if(action){this.block();return {state:'settling',action};}
    return {state:'ready',action:null};
   }
   if(this.quiet>=this.config.settleSeconds){this.angle=0;return {state:'ready',action:null};}
   this.angle+=signals.rawTwist;
   if(Math.abs(this.angle)>=this.config.turnRevolutions){
    const action=this.angle>0?'right':'left';this.block();return {state:'settling',action};
   }
   return {state:'ready',action:null};
  }
 }
 // Launcher-only wake qualification. The shared ShakeDetector remains the source
 // of the shake event; sustained direction windows reject short impact trains.
 // All timing here is sample time, independent of rendering/frame cadence.
 const WAKE_DEFAULTS=Object.freeze({window:.025,prearm:.15,settle:.16,minWindows:10,minSpan:.26,minReversals:3,activeFraction:.60,minMeanG:1.0,minDeltaG:1.2,maxGap:.17,maxDuration:3.0,settleTimeout:1.4,lowGSeconds:.12});
 // Menu Select needs a gentle wrist shake, not the stronger shared gameplay
 // episode. Sustained alternating direction plus quiet release remain mandatory.
 const MENU_SELECT=Object.freeze({minMeanG:.40,minDeltaG:.56,activeFraction:.56,minWindows:7,minSpan:.18,minReversals:3,settle:.12,menuSelect:true});
 const PRACTICE_SHAKE=Object.freeze({...MENU_SELECT,minMeanG:.30,minDeltaG:.44,minWindows:6,minSpan:.125,minReversals:2,prearm:.06,immediate:true});
 // A gameplay-only double-blue gesture. The regular tap classifier and menu
 // shake behavior remain untouched. Both pole taps must be separate impacts
 // during a steady grip; rotation, low-g, mixed colors and gaps cancel a pair.
 const BLUE_PAUSE=Object.freeze({minGap:.075,maxGap:.50,quiet:.055,quietWindow:.30,turnRate:3.2,turnSeconds:.055,lowSeconds:.035,betweenSeconds:.026,side:.32});
 class BluePauseGesture {
  constructor(Impact,options={}){this.Impact=Impact;this.config={...BLUE_PAUSE,...options};this.reset();}
  reset(){
   this.detector=this.Impact?new this.Impact('buttons'):null;
   // Held-ball finger taps can be dampened. Soften only this independent
   // two-tap detector, not the ordinary menu/game tap classifier.
   if(this.detector?.thresholds)this.detector.thresholds={...this.detector.thresholds,onset:1.05,peak:1.65,edge:.65};
   this.clock=0;this.quiet=0;this.lastQuiet=-Infinity;this.turn=0;this.low=0;this.between=0;this.first=null;this.waiting=false;this.firstPass=false;
  }
  push(a,g,dt,_up,allowPass=false,allowLessonSkip=false){
   if(!this.detector||!Array.isArray(a)||!Array.isArray(g)||a.length!==3||g.length!==3||!a.every(Number.isFinite)||!g.every(Number.isFinite)||!Number.isFinite(dt)||dt<=0||dt>.05){this.reset();return null;}
   this.clock+=dt;if(!allowPass)this.firstPass=false;const c=this.config,t=this.clock,mag=Math.hypot(...a)/9.81,spd=Math.hypot(...g);
   this.turn=spd>c.turnRate?this.turn+dt:Math.max(0,this.turn-2*dt);
   this.low=mag<.35?this.low+dt:0;
   // Ignore a brief recoil or gyro spike from a finger tap. Sustained
   // rotation, actual free flight and mixed-color impacts still cancel.
   if(this.low>=c.lowSeconds||this.turn>=c.turnSeconds){this.reset();return null;}
   const still=mag>.74&&mag<1.27&&spd<1.55;
   this.quiet=still?this.quiet+dt:0;if(this.quiet>=c.quiet)this.lastQuiet=t;
   if(this.first!==null&&still)this.between+=dt;
   // Opt-in team passing: single blue waits out the double-blue pause
   // window; motion or mixed impacts cancel the pending pass.
   let singleBlue=false;
   if(this.first!==null&&t-this.first>c.maxGap){singleBlue=this.firstPass&&allowPass&&still&&this.quiet>=c.quiet;this.first=null;this.between=0;this.firstPass=false;}
   const hit=this.detector.push(a,g);
   if(hit){
    // The pair is blue by default; a game may ask for a green (groove) pair.
    const pair=c.color==='groove'?'groove':'blue';
    if(hit.color!==pair){
     const green=pair==='blue'&&allowLessonSkip&&hit.color==='groove'&&t-this.lastQuiet<c.quietWindow;
     const red=pair==='blue'&&allowPass&&hit.color==='red'&&hit.side>c.side&&t-this.lastQuiet<c.quietWindow;
     this.first=null;this.between=0;this.firstPass=false;singleBlue=false;
     if(green){this.waiting=false;return {tap:'green'};}
     if(red){this.waiting=false;return {tap:'red'};}
    }
    else if((pair==='groove'||hit.side<-c.side)&&(t-this.lastQuiet<c.quietWindow||this.first!==null)){
     const gap=this.first===null?Infinity:t-this.first;
     if(gap>=c.minGap&&gap<=c.maxGap&&this.between>=c.betweenSeconds){this.reset();return {pause:true};}
     if(this.first===null){this.first=t;this.between=0;this.firstPass=allowPass;singleBlue=false;}
    }
   }
   this.waiting=this.first!==null;return singleBlue&&!hit?{tap:'blue'}:null;
  }
 }
 class WakeGesture {
  constructor(Shake,options={}){if(typeof Shake!=='function')throw Error('Existing ShakeDetector required');this.Shake=Shake;this.config={...WAKE_DEFAULTS,...options};this.reset();}
  reset(){this.detector=new this.Shake();this.base=null;this.clock=0;this.quiet=0;this.armed=false;this.low=0;this.lastEpisode=-Infinity;this.group=null;this.winTime=0;this.sum=[0,0,0];this.activeTime=0;this.previous=null;this.impactUntil=0;}
  push(a,g,dt,up){
   if(!Array.isArray(a)||a.length!==3||!a.every(Number.isFinite)||!Number.isFinite(dt)||dt<=0||dt>.05||!projectYaw(g,up)){this.reset();return {fault:'signalLost'};}
   const c=this.config;this.clock+=dt;const time=this.clock,gravity=Math.hypot(...a)/9.81,speed=Math.hypot(...g);
   const edge=this.previous?Math.hypot(...a.map((v,k)=>v-this.previous[k]))/9.81:0;this.previous=[...a];
   // A train of short sharp impacts can leave a drifting baseline; ignore
   // that tail rather than interpreting it as a gentle alternating shake.
   if(c.menuSelect&&edge>3.5&&!this.group?.qualified){this.group=null;this.impactUntil=time+.10;this.winTime=0;this.sum=[0,0,0];this.activeTime=0;}
   this.low=gravity<.35?this.low+dt:0;
   if(this.low>=c.lowGSeconds){this.reset();return {fault:'flight'};}
   if(!this.base)this.base=[...a];
   const delta=a.map((x,k)=>(x-this.base[k])/9.81),strength=Math.hypot(...delta);
   // Match the shared detector's short baseline time constant at 800 Hz.
   const alpha=1-Math.pow(.985,dt*800);this.base=this.base.map((x,k)=>x+alpha*(a[k]-x));
   this.quiet=gravity>.82&&gravity<1.18&&speed<(c.immediate?3:.85)&&strength<(c.immediate?.50:.35)?this.quiet+dt:0;
   this.detector.push(a);if(this.detector.episodes.length){this.detector.episodes.length=0;this.lastEpisode=time;}
   this.winTime+=dt;for(let k=0;k<3;k++)this.sum[k]+=delta[k]*dt;if(strength>=c.minDeltaG)this.activeTime+=dt;
   if(this.winTime+1e-9>=c.window){
    const mean=this.sum.map(v=>v/this.winTime),m=Math.hypot(...mean),strong=m>=c.minMeanG&&this.activeTime/this.winTime>=c.activeFraction;
    this.winTime=0;this.sum=[0,0,0];this.activeTime=0;
    if(strong&&this.armed&&time>=this.impactUntil){
     if(!this.group||(!this.group.qualified&&time-this.group.last>c.maxGap))this.group={start:time,last:time,count:0,reversals:0,dir:null,qualified:false};
     const group=this.group,dir=mean.map(v=>v/m);
     if(group.dir&&group.dir.reduce((s,x,k)=>s+x*dir[k],0)<-.25)group.reversals++;
     group.dir=dir;group.last=time;group.count++;
     if(group.count>=c.minWindows&&time-group.start>=c.minSpan&&group.reversals>=c.minReversals&&(this.lastEpisode>=group.start-.05||c.menuSelect&&group.count>=c.minWindows&&time-group.start>=c.minSpan))group.qualified=true;
    }
   }
   if(this.group){
    const group=this.group;
    if((!(c.menuSelect&&group.qualified)&&time-group.start>c.maxDuration)||time-group.last>c.settleTimeout){this.group=null;this.armed=false;this.lastEpisode=-Infinity;}
    else if(group.qualified&&(c.immediate||this.quiet>=c.settle&&time-group.last>=c.settle)){this.reset();return {wake:true};}
    else if(!group.qualified&&this.quiet>=c.prearm){this.group=null;this.lastEpisode=-Infinity;}
   }
   if(!this.group&&this.quiet>=c.prearm)this.armed=true;
   return null;
  }
 }
 // Rapid airborne rotation can add centrifugal acceleration to a sensor
 // away from the ball's center. Use the same measured prototype offset
 // as the court detector only for additional release evidence.
 function menuAirMagnitude(a,g,mag){
  if(mag<.35)return mag;
  const r=[.00134,-.00435,.00449],d=dot(g,r),w2=dot(g,g);
  const residual=a.map((v,i)=>v-(g[i]*d-w2*r[i]));
  return Math.min(mag,Math.hypot(...residual)/9.81);
 }
 // Button-style launcher navigation: one command per intentional gesture.
 // Reuse classified color taps and the qualified shake detector. Menu
 // tosses have no force/airtime ceiling: a launch plus actual free flight
 // emits Back immediately. The follow-through is suppressed across routes.
 // Gameplay pause input retains its original flight safeguards.
 class ButtonNavigation {
  constructor(input,Shake,{tossChoice=false}={}){this.input=input;this.input.buttonNavigation=true;this.Shake=Shake;this.shake=new WakeGesture(Shake,MENU_SELECT);this.tossChoice=tossChoice;this.tossTail=null;this.practiceExpected=null;this.stop();}
  setGameplayPause(enabled){this.gameplayPause=!!enabled;this.input.setGameplayPause?.(this.gameplayPause);this.shake.reset();}
  setPracticeGesture(action){if(this.practiceExpected===action)return;this.practiceExpected=action;this.shake=new WakeGesture(this.Shake,action==='menu'?PRACTICE_SHAKE:MENU_SELECT);}
  startInput(){this.input.start();if(this.practiceExpected&&this.input.tapDetector?.thresholds){this.input.tapDetector.thresholds={...this.input.tapDetector.thresholds,onset:1.05,peak:1.65,edge:.65};}}
  start(){this.active=true;this.startInput();this.shake.reset();this.clock=0;this.gravity=null;this.armed=false;this.tossArmed=false;this.tossQuiet=0;this.tossGravity=null;this.tossRetryUntil=0;this.quiet=0;this.calm=0;this.steady=false;this.joltAt=-Infinity;this.settled=0;this.loose=false;this.last=null;this.afterToss=false;this.selectRearm=false;this.coolUntil=0;this.lift=0;this.liftAt=-Infinity;this.low=0;this.launch=false;this.flight=null;this.pending=null;this.fault=null;this.tapQueue=[];}
  stop(){this.active=false;this.input.stop();this.shake.reset();this.fault=null;this.pending=null;this.flight=null;this.tapQueue=[];}
  block(action=null){this.pending=action;this.tapQueue=[];this.armed=false;this.tossArmed=action==='back'&&(!this.gameplayPause||this.tossChoice);this.tossQuiet=0;this.tossRetryUntil=0;this.quiet=0;this.calm=0;this.steady=false;this.selectRearm=action==='select';this.afterToss=action==='back';this.coolUntil=this.clock+.16;this.lift=0;this.liftAt=-Infinity;this.low=0;this.flight=null;this.startInput();this.shake.reset();}
  push(a,g,dt,up){
   if(!this.active||this.fault)return;
   if(!Array.isArray(a)||a.length!==3||!a.every(Number.isFinite)||!Number.isFinite(dt)||dt<=0||dt>.05||!projectYaw(g,up)){this.fault='signalLost';return;}
   this.clock+=dt;
   const mag=Math.hypot(...a)/9.81,spd=Math.hypot(...g),still=this.practiceExpected?mag>.72&&mag<1.35&&spd<3.5:this.selectRearm?mag>.77&&mag<1.23&&spd<2.7:mag>.82&&mag<1.18&&spd<.85;
   // The command already happened at release. Ignore the same toss's
   // flight and landing, even if its action reset the navigation pipeline.
   // Normal supported motion re-enables controls; no still hold required.
   if(this.tossTail){
    const air=menuAirMagnitude(a,g,mag);
    this.tossTail.support=air>.75&&mag<1.35&&spd<8?this.tossTail.support+dt:0;
    if(this.tossTail.support>=.16){this.tossTail=null;this.tossArmed=true;this.armed=false;this.quiet=0;this.calm=0;this.afterToss=true;this.tossGravity=mag>.8&&mag<1.2?mag:1;this.gravity=unit(a);this.startInput();this.shake.reset();}
    return;
   }
   this.quiet=still?this.quiet+dt:0;
   // Players move the ball while they wind up to hit it. Ordinary handling
   // arms taps too; only a sharp jolt, a throw or a hard shake does not.
   const edge=this.last?Math.hypot(...a.map((v,k)=>v-this.last[k]))/9.81:0;this.last=[...a];
   this.calm=edge<.45&&mag>.45&&mag<1.9&&spd<9?this.calm+dt:0;
   // Weightless right after a recognized smack is recoil, not a toss. A real
   // toss pushes the ball for longer than an impact can.
   if(this.lift>=.045)this.joltAt=-Infinity;
   const recoil=this.clock-this.joltAt<.40;
   this.settled=mag>.75&&mag<1.3&&spd<6?this.settled+dt:0;if(this.settled>=.035)this.loose=false;
   if(still){const u=unit(a),f=1-Math.exp(-dt/.075);this.gravity=this.gravity?unit(this.gravity.map((v,k)=>v+f*(u[k]-v))):u;}
   const menuToss=!this.gameplayPause||this.tossChoice;
   // A toss has its own brief supported-grip readiness, independent of
   // menu tap cooldowns. Measure a small lift/catch relative to this ball's
   // held acceleration, not a fixed factory gravity or a particular pose.
   if(menuToss&&!this.flight&&!this.low){
    if(mag>.80&&mag<1.20){
     if(this.tossGravity==null)this.tossGravity=mag;
     if(Math.abs(mag-this.tossGravity)<.055){
      this.tossGravity+=(mag-this.tossGravity)*(1-Math.exp(-dt/.35));
      this.tossQuiet+=dt;this.tossArmed=true;
     }else this.tossQuiet=0;
    }else this.tossQuiet=0;
   }
   const baseline=this.tossGravity??1,releaseEvidence=menuToss&&(this.flight||this.clock-this.liftAt<.10||this.low&&this.launch);
   const air=releaseEvidence?menuAirMagnitude(a,g,mag):mag;
   const releaseLimit=menuToss&&releaseEvidence?.42:.35;
   if(this.flight){
    if(air<releaseLimit){
     this.flight.low+=dt;this.flight.landed=false;this.flight.held=0;this.quiet=0;
     if(!menuToss&&this.flight.low>.65)this.fault='flight';
    }else{
     this.flight.landed=true;
    }
    // A qualified release followed by supported motion is one toss. No impact required.
    if(!menuToss&&this.clock-this.flight.start>2.0){this.fault='flight';return;}
    if(menuToss){
     const held=this.flight.landed&&mag>.75&&mag<1.25&&spd<2.5;
     this.flight.held=held?(this.flight.held||0)+dt:0;
    }
    if(this.flight.landed&&(menuToss?this.flight.held>=.16:this.quiet>=.20))this.block('back');
    return;
   }
   const tossReady=this.armed&&this.steady||menuToss&&this.tossArmed;
   if(air<releaseLimit){
    if(!this.low)this.launch=tossReady&&this.clock-this.liftAt<(menuToss?.10:.30);
    this.low+=dt;
    // 40 ms of genuine low-g is enough for a tiny pop, but an unpowered
    // low-g interval or tap rebound still requires the original fault gate.
    if(!(recoil&&this.low<.30)&&this.low>=(menuToss?(this.launch?.040:.060):.12)){
     if(!this.launch){this.fault='flight';return;}
     if(menuToss){this.block('back');this.tossTail={support:0};return;}
     this.flight={start:this.clock-this.low,low:this.low,landed:false,held:0};
     this.pending=null;this.tapQueue=[];this.input.stop();this.shake.reset();
     return;
    }
   }else{
    if(menuToss&&this.launch&&this.low>=.022)this.tossRetryUntil=this.clock+.9;
    this.low=0;
   }
   // A sustained lifting impulse is needed before flight; simply releasing
   // the ball or a low-g sensor glitch is not a navigation command.
   const launched=menuToss?mag>Math.max(1.06,baseline+.075):mag>1.45&&mag<8&&dot(a,this.gravity||unit(up))/9.81>1.28;
   if(tossReady&&launched){
    this.lift+=dt;if(this.lift>=(menuToss?.018:.022))this.liftAt=this.clock;
   }else this.lift=0;
   const shake=this.gameplayPause?null:this.shake.push(a,g,dt,up);
   if(this.quiet>=.16)this.steady=true;
   if(!this.armed&&this.clock>=this.coolUntil&&(this.quiet>=(this.practiceExpected?.045:this.selectRearm?.065:.16)||this.calm>=(this.afterToss?.45:this.selectRearm?.12:.08))){this.armed=true;this.afterToss=false;this.selectRearm=false;this.startInput();}
   if(!this.armed)return;
   if(shake?.wake){this.block('menu');return;}
   this.input.push(a,g,dt);
   const events=this.input.drain().events;
   // Catching a ball that jumped or spun loose is part of the same smack. A
   // second hit counts as soon as the ball has settled in the hand between.
   if(this.loose&&this.clock-this.joltAt<.35)for(let i=events.length-1;i>=0;i--)if(events[i].type==='tap')events.splice(i,1);
   if(events.some(e=>e.type==='tap'&&e.force>=6)){this.joltAt=this.clock;this.loose=true;this.settled=0;}
   if(this.gameplayPause&&events.some(e=>e.type==='pause')){this.block('menu');return;}
   if(events.some(e=>e.type==='signalLost')){this.fault='signalLost';return;}
   if(events.some(e=>e.type==='flight')&&!this.flight){if(!recoil){this.fault='flight';return;}this.startInput();}
   // Qualified shake/toss always outrank a navigation tap. Distinct pole
   // impacts stay armed and can repeat rapidly. A confirmation retains a
   // short release gate so the next screen isn't accidentally confirmed.
   // A tap can itself produce a few low-g samples or start an unqualified
   // shake window. Preserve the classified tap while those candidates resolve;
   // sustained low-g, qualified shakes and stale commands still discard it.
   if(this.low>=.04&&!recoil||this.shake.group?.qualified){this.tapQueue=[];return;}
   // Navigation: blue is previous, red is next. Gameplay consumers (trivia answers
   // and legacy basketball re-aim) deliberately retain their named pole actions.
   for(const tap of events.filter(e=>e.type==='tap'&&['blue','red','groove'].includes(e.color)))this.tapQueue.push({action:tap.color==='groove'?'select':tap.color===(this.gameplayPause?'blue':'red')?'right':'left',at:this.clock});
   while(this.tapQueue.length&&this.clock-this.tapQueue[0].at>.65)this.tapQueue.shift();
   // An unproven shake may delay a tap briefly but never swallow it.
   if(this.low||this.shake.group&&!(this.tapQueue.length&&this.clock-this.tapQueue[0].at>=.30)&&!(this.practiceExpected&&this.tapQueue[0]?.action===this.practiceExpected&&!this.shake.group.qualified))return;
   if(this.tapQueue.length&&this.clock-this.tapQueue[0].at>=.045){
    const {action}=this.tapQueue.shift();if(action==='select'){this.block(action);return;}if(!this.pending)this.pending=action;
   }
  }
  clearInstructionInput(){
   // Discard ordinary taps/shakes captured while reading. A toss in progress
   // and its pending Back command survive the gate opening.
   if(this.pending!=='back')this.pending=null;
   // Keep in-progress physical classifiers warm. Resetting them just as
   // the words become actionable swallowed the first deliberate gesture.
   this.tapQueue=[];
  }
  frame(){if(!this.active)return {state:'off',action:null};if(this.fault){const reason=this.fault;this.stop();return {state:'off',action:'fault',reason};}const action=this.pending;this.pending=null;return {state:this.armed&&!this.flight&&!this.tossTail?'ready':'settling',action};}
 }
 // Menu-only adapter for legacy native overlays. Preserve their existing
 // color mappings, confirmation, and actions while using exactly the
 // shared toss recognizer. Toss is a Back/close alias for shake.
 class MenuChoiceBridge {
  constructor(target,Input,Impact,Shake){this.target=target;this.nav=new ButtonNavigation(new Input({Impact,Shake}),Shake);this.key='';}
  stop(){if(this.key){this.nav.stop();this.key='';}}
  push(key,a,g,dt,up){
   if(!key){this.stop();return false;}
   if(this.key!==key||!this.target.enabled){this.key=key;this.target.start();this.nav.start();}
   else if(!this.nav.active)this.nav.start();
   this.nav.push(a,g,dt,up);
   const e=this.nav.frame();
   if(e.action==='fault')this.target.events.push({type:e.reason==='flight'?'flight':'signalLost'});
   else if(e.action==='menu'||e.action==='back')this.target.events.push({type:'shake',gesture:e.action==='back'?'toss':'shake'});
   else if(e.action)this.target.events.push({type:'tap',color:e.action==='left'?'blue':e.action==='right'?'red':'groove'});
   return true;
  }
 }
 // Exclusive, sample-gated shell input session. The game/Remote callbacks are
 // never consumed. Normal route exit suspends an active session; reconnect,
 // visibility loss, invalid/flight or a competing Remote ends it. By default stale also ends it; the console can opt to wait and settle again.
 class ConsoleInput {
  constructor(input,Shake,options={}){this.nav=options.buttons?new ButtonNavigation(input,Shake):new MenuMotion(input,{natural:true,maxSpeed:12,...options.navigation});this.wake=new WakeGesture(Shake,options.wake);this.staleMs=options.staleMs??850;this.retainOnStale=!!options.retainOnStale;this.autoActivate=!!options.autoActivate;this.autoHold='';this.recoverQuiet=0;this.waiting=false;this.mode='mouse';this.reason='default';this.revision=0;this.listening=false;this.lastSample=null;this.navElapsed=0;this.navState='off';this.pendingAction=null;this.pendingDirections=[];}
  resetPipeline(now){this.instructionReadable=false;this.nav.stop();this.wake.reset();this.recoverQuiet=0;this.waiting=false;this.lastSample=null;this.navElapsed=0;this.navState='off';this.pendingAction=null;this.pendingDirections=[];if(this.listening&&this.mode==='ball'){this.nav.start();this.navState='settling';this.lastSample=now;}}
  environment({home,ready,visible,remote},now){
   const critical=ready&&visible&&!remote,listen=!!(home&&critical);
   if(this.autoActivate&&!ready)this.autoHold='';
   if(!critical&&this.mode==='ball'){this.listening=listen;this.mouse(now,!ready?'connection':!visible?'hidden':'remote');return;}
   if(this.listening!==listen){this.listening=listen;this.resetPipeline(now);}
   // A calibrated connection grants menu ownership automatically. The
   // existing navigation classifier still waits for quiet, fresh samples.
   if(this.autoActivate&&listen&&this.mode==='mouse'&&!this.autoHold)this.activate(now,'auto');
  }
  activate(now,reason='manual'){if(!this.listening||this.mode==='ball')return false;this.autoHold='';this.mode='ball';this.reason=reason;this.revision++;this.resetPipeline(now);return true;}
  mouse(now,reason='manual'){
   if(this.autoActivate){
    if(reason==='manual')this.autoHold='pause';
    else if(['flight','signalLost','stale','error'].includes(reason))this.autoHold='recover';
    else if(reason==='connection')this.autoHold='';
   }
   if(this.mode!=='mouse'){this.mode='mouse';this.reason=reason;this.revision++;}this.resetPipeline(now);
  }
  stale(now){if(this.lastSample!==null&&now-this.lastSample>this.staleMs){
   // Menu ownership is independent of packet cadence. In opt-in consoles,
   // discard the entire candidate/flight/impact pipeline and wait for fresh,
   // settled samples; never execute a queued command after a stalled frame.
   if(this.retainOnStale&&this.mode==='ball'){this.resetPipeline(now);this.waiting=true;this.lastSample=null;return true;}
   this.mouse(now,'stale');return true;
  }return false;}
  push(a,g,dt,up,now){
   if(!this.listening)return;
   if(this.stale(now))return;
   this.waiting=false;this.lastSample=now;
   if(this.mode==='ball'){
    this.nav.push(a,g,dt,up);
    // Resolve menu commands on sample time, not the browser painting cadence.
    // Slow frames during art/3D rendering must not swallow a completed twist.
    // Carry at most one command into the next render; faults purge it.
    this.navElapsed+=Number.isFinite(dt)?dt:0;
    if(this.nav.fault||this.nav.pending==='back'||this.navElapsed+1e-9>=.02){
     this.navElapsed=0;const result=this.nav.frame();this.navState=result.state;
     if(result.action==='fault'){this.mouse(now,result.reason);return;}
     if(result.action==='left'||result.action==='right'){
      if(this.nav instanceof ButtonNavigation){if(!this.pendingAction&&this.pendingDirections.length<12)this.pendingDirections.push(result.action);}
      else if(!this.pendingAction)this.pendingAction=result.action;
     }else if(result.action==='back'){this.pendingDirections=[];this.pendingAction='back';}
     else if(result.action&&!this.pendingAction)this.pendingAction=result.action;
    }
    return;
   }
   if(this.autoActivate){
    // Manual Pause is explicit. Safety faults recover only after a new
    // continuous quiet interval; a catch, impact, or bad sample cannot select.
    if(this.autoHold==='recover'){
     const valid=Array.isArray(a)&&a.length===3&&a.every(Number.isFinite)&&Number.isFinite(dt)&&dt>0&&dt<=.05&&projectYaw(g,up);
     const gravity=valid?Math.hypot(...a)/9.81:0;
     const flightRecovery=this.reason==='flight'&&this.nav instanceof ButtonNavigation;
     this.recoverQuiet=valid&&(flightRecovery?gravity>.72&&gravity<1.4:gravity>.85&&gravity<1.15&&Math.hypot(...g)<.6)?this.recoverQuiet+dt:0;
     if(this.recoverQuiet>=(flightRecovery?.08:.45))this.activate(now,'recover');
    }
    return;
   }
   const result=this.wake.push(a,g,dt,up);if(result?.wake)this.activate(now,'shake');
   // A wake sample is never delivered to navigation, including its settled tail.
  }
  tossFeedback(){
   if(!this.listening)return '';
   if(this.mode==='mouse'&&this.autoHold==='recover'&&this.reason==='flight')return 'Try tossing again';
   if(this.mode!=='ball'||this.waiting)return '';
   if(this.nav.flight)return 'Toss detected';
   if(this.nav.tossRetryUntil>this.nav.clock)return 'Try tossing again';
   return '';
  }
  clearInstructionInput(){
   this.pendingDirections=[];if(this.pendingAction!=='back')this.pendingAction=null;
   this.nav.clearInstructionInput?.();
  }
  instructionFrame(now,readable){
   // The recognizer stays active for the entire visible instruction.
   // Opening the reading gate clears only ordinary navigation history.
   if(!readable){this.instructionReadable=false;return this.frame(now,true);}
   if(!this.instructionReadable){this.instructionReadable=true;this.clearInstructionInput();}
   return this.frame(now);
  }
  frame(now,backOnly=false){
   if(!this.listening)return {state:'suspended',action:null};
   this.stale(now);if(this.mode!=='ball')return {state:'mouse',action:null};
   if(this.waiting)return {state:'waiting',action:null};
   if(backOnly){const action=this.pendingAction==='back'?'back':null;this.pendingDirections=[];this.pendingAction=null;return {state:this.navState,action};}
   const action=this.pendingDirections.length?this.pendingDirections.shift():this.pendingAction;if(!this.pendingDirections.length&&action===this.pendingAction)this.pendingAction=null;return {state:this.navState,action};
  }
 }
 // Optional assist for the existing standalone Navigation Remote instance.
 // Its normal tap, shake, scroll, cursor, settings, route and connection code
 // remains authoritative. This only recognizes quicker steering-wheel turns;
 // an original command wins and prevents an additional assist command.
 function attachRemoteSteering(remote){
  if(!remote||typeof remote.push!=='function'||typeof remote.emit!=='function'||remote._bzSteering)return false;
  const push=remote.push,steer=new NaturalBrowse({twist:false});let basis=null;
  remote._bzSteering=true;
  remote.push=function(a,g){
   const previousCommand=this.lastCommand,result=push.apply(this,arguments);
   if(this.state!=='ready'||this.mode!=='nav'||!this.basis){basis=null;steer.reset();return result;}
   if(basis!==this.basis){basis=this.basis;steer.reset();steer.basis=basis;steer.gravity=this.gravity||basis.up;}
   if(this.lastCommand!==previousCommand){steer.block();return result;}
   const usable=this.n-this.lastCommand>.35*this.hz&&!this.pending;
   steer.push(a,g,1/this.hz,basis.up,usable);
   if(this.pending){steer.block();return result;}
   const action=steer.drain();
   if(action&&usable&&!this.tiltLocked&&this.n-this.scrollRecent>.28*this.hz){
    this.emit(this.reverseX?(action==='left'?'right':'left'):action);
    this.tiltLocked=true;this.tiltCount=0;this.scroll=0;steer.block();
   }
   return result;
  };
  return true;
 }
 // Only the separate Navigation mode is remapped; Air Mouse, its original
 // alignment, connection and shutdown mechanics remain authoritative.
 function attachRemoteButtons(remote,input,Shake){
  if(!remote||typeof remote.push!=='function'||remote._bzButtons)return false;
  const original=remote.push,nav=new ButtonNavigation(input,Shake);let basis=null;
  remote._bzButtons=true;
  remote.push=function(a,g){
   if(this.mode!=='nav'||this.state!=='ready'||!this.basis){if(basis){basis=null;nav.stop();}return original.apply(this,arguments);}
   if(basis!==this.basis){basis=this.basis;nav.start();}
   this.n++;this.scroll=this.vx=this.vy=0;
   nav.push(a,g,1/this.hz,basis.up);
   const result=nav.frame();if(result.action==='fault'){this.stop();this.events.push(result.reason==='flight'?'flight':'invalid');basis=null;return;}
   if(result.action)this.emit(result.action);
  };
  return true;
 }
 return {MenuMotion,DEFAULTS,projectYaw,NaturalBrowse,WakeGesture,WAKE_DEFAULTS,MENU_SELECT,BLUE_PAUSE,BluePauseGesture,ConsoleInput,ButtonNavigation,MenuChoiceBridge,attachRemoteSteering,attachRemoteButtons};
});

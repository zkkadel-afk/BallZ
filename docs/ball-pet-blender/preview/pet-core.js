/* Ball Pet core: the pure parts of the game, with no DOM, WebGL or Bluetooth.
   - Motion: turns Ball2 samples (accel m/s², gyro rad/s, both in the ball's
     frame, plus the engine's orientation) into what the pet feels and into
     the eight moves a child can discover: tilt, shake, toss, rock, hold
     still, flip (red side up), spin, and knock (a tap on the blue or red side,
     read by the game from the shared tap reader).
   - Room: the pet is a soft ball rolling inside the hollow Ball2. Gravity and
     the ball's own jolts push it around; the walls carry it when they turn.
   - Brain: one pet's mood, from what just happened to it.
   Nothing is saved: every visit starts fresh. */
(function(root,factory){
 const api=factory();
 if(typeof module==='object'&&module.exports)module.exports=api;
 else root.BallZPetCore=api;
})(typeof globalThis!=='undefined'?globalThis:this,function(){
 'use strict';
 const G=9.81,TAU=Math.PI*2;
 const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
 const finite3=v=>Array.isArray(v)&&v.length===3&&v.every(Number.isFinite);
 const dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
 const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
 const len=a=>Math.hypot(a[0],a[1],a[2]);
 const scale=(a,s)=>[a[0]*s,a[1]*s,a[2]*s];
 const add=(a,b)=>[a[0]+b[0],a[1]+b[1],a[2]+b[2]];
 const sub=(a,b)=>[a[0]-b[0],a[1]-b[1],a[2]-b[2]];
 const unit=a=>{const n=len(a);return n>1e-9?scale(a,1/n):[0,0,0];};

 // ---------- quaternions, [w,x,y,z], ball frame to world (like engine.js) ----------
 const qNorm=q=>{const n=Math.hypot(q[0],q[1],q[2],q[3])||1;return q.map(v=>v/n);};
 const qMul=(a,b)=>[a[0]*b[0]-a[1]*b[1]-a[2]*b[2]-a[3]*b[3],a[0]*b[1]+a[1]*b[0]+a[2]*b[3]-a[3]*b[2],a[0]*b[2]-a[1]*b[3]+a[2]*b[0]+a[3]*b[1],a[0]*b[3]+a[1]*b[2]-a[2]*b[1]+a[3]*b[0]];
 const qConj=q=>[q[0],-q[1],-q[2],-q[3]];
 function qRotate(q,v){const [w,x,y,z]=q,p=[x,y,z],t=scale(cross(p,v),2);return add(add(v,scale(t,w)),cross(p,t));}
 function qFromAxisAngle(axis,angle){const u=unit(axis),s=Math.sin(angle/2);return [Math.cos(angle/2),u[0]*s,u[1]*s,u[2]*s];}
 // Integrate a body-frame angular velocity (rad/s), the same way engine.js does.
 function qIntegrate(q,g,dt){const [w,x,y,z]=q,[gx,gy,gz]=g,t=dt*.5;return qNorm([w+(-x*gx-y*gy-z*gz)*t,x+(w*gx+y*gz-z*gy)*t,y+(w*gy+z*gx-x*gz)*t,z+(w*gz+x*gy-y*gx)*t]);}
 // The shortest rotation taking unit vector a onto unit vector b.
 function qBetween(a,b){a=unit(a);b=unit(b);const d=dot(a,b);if(d<-.9999){const axis=Math.abs(a[0])<.9?cross(a,[1,0,0]):cross(a,[0,1,0]);return qFromAxisAngle(axis,Math.PI);}const c=cross(a,b);return qNorm([1+d,c[0],c[1],c[2]]);}
 const validQ=q=>Array.isArray(q)&&q.length===4&&q.every(Number.isFinite)&&Math.hypot(...q)>.5;

 // ---------- motion reader ----------
 const MOVES=Object.freeze(['tilt','shake','toss','rock','still','flip','spin','knock']);
 const MOTION={
  stillSpin:.32,        // rad/s: below this the ball counts as held still
  stillAccel:.075,      // g of wobble allowed while still
  shakeStroke:1.05,     // g of jolt that counts as one shake stroke
  shakeStrokes:3,       // strokes in a row for a shake
  shakeWindow:1.1,      // seconds the strokes must fit in
  airLow:.32,           // g: below this the ball is in the air
  airMin:.09,           // seconds of air for a toss or drop
  launch:1.45,          // g: a push before the air means a toss
  dropLanding:3.2,      // g: a landing this hard without a push is a drop
  rockMin:.55,          // rad/s peak per swing
  rockMax:5.5,
  rockHalfMin:.18,      // seconds per half swing
  rockHalfMax:1.3,
  rockSwings:4,         // half swings for a rock
  tiltAngle:.6,         // radians (about 34°) away from the last resting pose
  upsideDown:-.6,       // blue pole this far below level (its y) counts as upside down
  rightUp:.35,          // and this far above level as the right way up again
  upsideHold:.25,       // seconds it must stay that way
  spinRate:4.5,         // rad/s: turning at least this fast counts toward a spin
  spinTurns:1.25,       // whole turns around one axis for a spin
  spinQuiet:.35         // seconds below spinRate/2 that end a spin
 };
 class Motion{
  constructor(options={}){this.config={...MOTION,...options};this.reset();}
  reset(){
   this.q=null;this.felt=[0,-G,0];this.omega=[0,0,0];this.mag=1;this.spin=0;
   this.stillTime=0;this.calmTime=0;this.lastStrong=-9;this.clock=0;
   this.hp=null;this.strokes=[];this.strokeArmed=true;this.strokeAxis=null;this.shakeUntil=-9;this.shakeLevel=0;
   this.air=0;this.inAir=false;this.launchAt=-9;this.landing=null;this.floating=false;
   this.rockAxis=null;this.rockSign=0;this.rockHalfStart=0;this.rockPeak=0;this.rockCount=0;this.rockLast=-9;this.rocking=false;
   this.restDir=null;this.calmDir=null;
   this.upside=false;this.upsideTime=0;this.spinSum=[0,0,0];this.spinQuietT=0;this.spinSent=false;
   this.events=[];this.peakFelt=0;
  }
  // a: accel (m/s², ball frame), g: gyro (rad/s, ball frame), dt seconds, q: engine orientation or null.
  push(a,g,dt,q){
   if(!finite3(a)||!finite3(g)||!(dt>0&&dt<=.1))return;
   const c=this.config;this.clock+=dt;
   if(validQ(q))this.q=qNorm(q);
   else if(!this.q)this.q=qBetween(a,[0,1,0]);
   else this.q=qIntegrate(this.q,g,dt);
   const fw=qRotate(this.q,a);
   this.felt=scale(fw,-1);this.omega=qRotate(this.q,g);
   const mag=len(a)/G,spin=len(g);this.mag=mag;this.spin=spin;
   this.peakFelt=Math.max(this.peakFelt,mag);
   // hold still
   const still=spin<c.stillSpin&&Math.abs(mag-1)<c.stillAccel;
   this.stillTime=still?this.stillTime+dt:0;
   const calm=spin<1.2&&Math.abs(mag-1)<.2;
   this.calmTime=calm?this.calmTime+dt:0;
   if(mag>1.35||mag<.6||spin>6)this.lastStrong=this.clock;
   if(this.stillTime>=4&&!this.stillSent){this.stillSent=true;this.emit('still',{});}
   if(!still&&this.stillTime===0&&this.calmTime<.2)this.stillSent=false;
   this.readShake(a,dt);
   this.readAir(a,mag,dt);
   this.readRock(spin,mag,dt);
   this.readTilt(a,mag,spin);
   this.readUpside(a,mag,dt);
   this.readSpin(g,spin,dt);
  }
  // Flip: the ball rests with its red half on top (blue pole pointing down).
  readUpside(a,mag,dt){
   const c=this.config;
   if(Math.abs(mag-1)>.3||this.spin>3){this.upsideTime=0;return;}
   const y=a[1]/(len(a)||1);
   const want=this.upside?y>c.rightUp:y<c.upsideDown;
   this.upsideTime=want?this.upsideTime+dt:0;
   if(this.upsideTime>=c.upsideHold){this.upside=!this.upside;this.upsideTime=0;this.emit(this.upside?'upside':'rightside',{});}
  }
  // Spin: a steady turn around one axis adds up; back-and-forth rocking cancels out.
  readSpin(g,spin,dt){
   const c=this.config;
   if(spin>=c.spinRate){this.spinSum=add(this.spinSum,scale(g,dt));this.spinQuietT=0;}
   else if(spin<c.spinRate/2){this.spinQuietT+=dt;if(this.spinQuietT>=c.spinQuiet){this.spinSum=[0,0,0];this.spinSent=false;}}
   if(!this.spinSent&&len(this.spinSum)>=c.spinTurns*TAU){this.spinSent=true;this.emit('spin',{turns:len(this.spinSum)/TAU});}
  }
  emit(type,data){this.events.push({type,at:this.clock,...data});}
  take(){const e=this.events;this.events=[];const p=this.peakFelt;this.peakFelt=this.mag;return {events:e,peak:p};}
  readShake(a,dt){
   const c=this.config;
   if(!this.hp)this.hp=[...a];
   const k=1-Math.exp(-dt/.35);for(let i=0;i<3;i++)this.hp[i]+=(a[i]-this.hp[i])*k;
   const d=sub(a,this.hp),m=len(d)/G;
   this.shakeLevel=Math.max(m,this.shakeLevel*Math.exp(-dt/.25));
   if(!this.strokeArmed){if(m<c.shakeStroke*.5)this.strokeArmed=true;return;}
   if(m<c.shakeStroke||this.inAir)return;
   this.strokeArmed=false;
   const dir=unit(d);
   // A shake goes back and forth: each stroke must oppose the last one.
   if(this.strokeAxis&&dot(dir,this.strokeAxis)>.2&&this.clock-this.strokes[this.strokes.length-1]<.5)return;
   this.strokeAxis=dir;
   this.strokes.push(this.clock);
   this.strokes=this.strokes.filter(t=>this.clock-t<=c.shakeWindow);
   if(this.strokes.length>=c.shakeStrokes&&this.clock>this.shakeUntil){this.shakeUntil=this.clock+.9;this.emit('shake',{strokes:this.strokes.length});}
   else if(this.clock<=this.shakeUntil)this.shakeUntil=this.clock+.5;
  }
  readAir(a,mag,dt){
   const c=this.config;
   if(mag>c.launch&&!this.inAir)this.launchAt=this.clock;
   if(mag<c.airLow){
    this.air+=dt;
    if(!this.inAir&&this.air>=.04){this.inAir=true;this.launched=this.clock-this.launchAt<.3;}
    if(this.inAir&&!this.floating&&this.air>=c.airMin){this.floating=true;this.emit('float',{});}
    return;
   }
   if(this.inAir&&mag>.7){
    // Landing: wait a moment for the strongest jolt of the catch.
    if(!this.landing)this.landing={air:this.air,peak:mag,t:0,launched:this.launched};
   }
   if(this.landing){
    this.landing.peak=Math.max(this.landing.peak,mag);this.landing.t+=dt;
    if(this.landing.t>=.06){
     const L=this.landing;this.landing=null;this.inAir=false;this.floating=false;this.air=0;
     if(L.air>=c.airMin){
      if(!L.launched&&(L.peak>=c.dropLanding||L.air>.45))this.emit('drop',{air:L.air,peak:L.peak});
      else this.emit('toss',{air:L.air,peak:L.peak});
     }
     this.emit('land',{air:L.air,peak:L.peak});
    }
    return;
   }
   if(!this.inAir)this.air=0;
  }
  readRock(spin,mag,dt){
   const c=this.config,w=this.omega;
   // Rocking swings the ball back and forth around a level axis.
   const h=[w[0],0,w[2]],hs=len(h);
   if(Math.abs(mag-1)>.45||spin>c.rockMax*1.4){this.rockCount=0;this.rocking=false;return;}
   if(hs>.25){
    if(!this.rockAxis)this.rockAxis=unit(h);
    let s=dot(h,this.rockAxis);
    if(Math.abs(s)<hs*.55){ // swinging around a new axis
     this.rockAxis=unit(h);s=hs;this.rockCount=0;
    }
    const sign=Math.sign(s);
    this.rockPeak=Math.max(this.rockPeak,Math.abs(s));
    if(sign&&sign!==this.rockSign){
     const half=this.clock-this.rockHalfStart;
     if(this.rockSign&&half>=c.rockHalfMin&&half<=c.rockHalfMax&&this.rockPeak>=c.rockMin&&this.rockPeak<=c.rockMax){
      this.rockCount++;this.rockLast=this.clock;this.emit('swing',{count:this.rockCount});
      if(this.rockCount>=c.rockSwings&&!this.rocking){this.rocking=true;this.emit('rock',{});}
     }else if(this.rockSign)this.rockCount=0;
     this.rockSign=sign;this.rockHalfStart=this.clock;this.rockPeak=0;
     if(this.rockAxis&&dot(this.rockAxis,unit(h))<0)this.rockAxis=scale(this.rockAxis,1);
    }
   }
   if(this.clock-this.rockLast>c.rockHalfMax*1.6&&this.rockCount){this.rockCount=0;this.rocking=false;}
  }
  readTilt(a,mag,spin){
   const c=this.config;
   if(mag>1.35||mag<.6)this.lastJolt=this.clock;
   if(Math.abs(mag-1)>.25)return;
   const dir=unit(a);
   if(!this.restDir){this.restDir=dir;return;}
   const jolted=this.clock-(this.lastJolt??-9)<.6||this.shakeLevel>.5;
   if(!jolted&&Math.acos(clamp(dot(dir,this.restDir),-1,1))>c.tiltAngle){this.restDir=dir;this.emit('tilt',{});return;}
   if(this.stillTime>.35)this.restDir=dir;
  }
  get rockingNow(){return this.rockCount>=2&&this.clock-this.rockLast<1.4;}
  get airborne(){return this.floating;}
 }

 // ---------- room physics ----------
 const ROOM=Object.freeze({radius:1,glass:.02,feel:9.5/G,maxFeel:4.2,jolt:3.6});
 const PETS=Object.freeze({
  jelly:{id:'jelly',name:'Jelly Blob',cue:'jelly blob',radius:.25,bounce:.72,grip:2.2,drag:.35,roll:'roll',napAfter:7,dizzyBonks:5,heavy:.85,color:'#5fe3cf',tag:'Super bouncy'},
  dragon:{id:'dragon',name:'Baby Dragon',cue:'baby dragon',radius:.25,bounce:.42,grip:3.2,drag:.5,roll:'roll',napAfter:7,dizzyBonks:4,heavy:1,color:'#9a6bff',tag:'Sneezes sparks'},
  hamster:{id:'hamster',name:'Sleepy Hamster',cue:'sleepy hamster',radius:.25,bounce:.34,grip:3.6,drag:.6,roll:'roll',napAfter:3,dizzyBonks:4,heavy:1.05,color:'#f3b46a',tag:'Loves naps'},
  robot:{id:'robot',name:'Little Robot',cue:'little robot',radius:.25,bounce:.24,grip:1.5,drag:.4,roll:'slide',napAfter:7,dizzyBonks:4,heavy:1.25,color:'#7fd8ff',tag:'Beeps and boops'},
  puppy:{id:'puppy',name:'Space Puppy',cue:'space puppy',radius:.25,bounce:.45,grip:3,drag:.5,roll:'roll',napAfter:7,dizzyBonks:4,heavy:1,color:'#c4a8ff',tag:'Wags its tail'}
 });
 const PET_ORDER=Object.freeze(['jelly','dragon','hamster','robot','puppy']);

 class Room{
  constructor(pet=PETS.jelly){this.setPet(pet);this.reset();}
  setPet(pet){this.pet=pet||PETS.jelly;this.inner=ROOM.radius-this.pet.radius;}
  reset(){this.p=[0,-this.inner*.95,-.25];this.v=[0,0,0];this.slow=null;this.contact=0;this.speed=0;this.events=[];this.wallTime=0;this.normal=[0,-1,0];}
  // felt: what the pet feels in world space (m/s²), omega: wall spin (rad/s, world).
  step(felt,omega,dt){
   const pet=this.pet,events=[];
   // Cartoon physics: quick jolts (shakes, bumps) push the pet much harder
   // than they would in real life, so a small shake sends it bouncing.
   if(!this.slow)this.slow=[...felt];
   const k=1-Math.exp(-dt/.22);this.slow=add(this.slow,scale(sub(felt,this.slow),k));
   const jolt=sub(felt,this.slow);
   let A=scale(add(this.slow,scale(jolt,ROOM.jolt)),ROOM.feel);const am=len(A),cap=ROOM.maxFeel*G*ROOM.feel;if(am>cap)A=scale(A,cap/am);
   const n=Math.max(1,Math.ceil(dt/(1/240))),h=dt/n;
   for(let s=0;s<n;s++){
    this.v=add(this.v,scale(A,h/pet.heavy*1.0+0*h));
    this.v=scale(this.v,Math.exp(-pet.drag*.15*h));
    this.p=add(this.p,scale(this.v,h));
    let r=len(this.p);
    if(r>this.inner){
     const nrm=scale(this.p,1/r);this.p=scale(nrm,this.inner);this.normal=nrm;
     const vn=dot(this.v,nrm);
     if(vn>0){
      if(vn>.55)events.push({type:'bump',speed:vn,normal:nrm,glass:false});
      this.v=sub(this.v,scale(nrm,vn*(1+(vn>.35?pet.bounce:0))));
     }
     // The wall's surface moves when the ball turns; it drags the pet along.
     const pressing=dot(A,nrm)>0;
     if(pressing){
      const wall=cross(omega,scale(nrm,ROOM.radius)),vt=sub(this.v,scale(nrm,dot(this.v,nrm)));
      const rel=sub(vt,wall),k=1-Math.exp(-pet.grip*h);
      this.v=sub(this.v,scale(rel,k));
      this.contact=Math.min(1,this.contact+h*12);
     }else this.contact=Math.max(0,this.contact-h*6);
    }else this.contact=Math.max(0,this.contact-h*6);
    // The front window: the screen is glass. The pet can squish against it.
    const zmax=ROOM.glass-pet.radius*.92;
    if(this.p[2]>zmax){
     this.p[2]=zmax;
     if(this.v[2]>0){if(this.v[2]>.5)events.push({type:'bump',speed:this.v[2],normal:[0,0,1],glass:true});this.v[2]*=-(this.v[2]>.35?pet.bounce*.8:0);}
    }
   }
   this.speed=len(this.v);
   return events;
  }
  // Where the pet touches the wall nearest to "down", for its shadow.
  floorPoint(felt){const d=unit(len(felt)>.5?felt:[0,-1,0]);return scale(d,ROOM.radius);}
 }

 // ---------- brain ----------
 // States: idle, wow, ouch, dizzy, giggle, yawn, asleep, love, wake, sneeze, glitch, whoa, wave.
 const HOLD={ouch:.55,dizzy:3.2,giggle:1.2,yawn:1.5,love:2.6,wake:1.1,sneeze:1.1,glitch:1.4,whoa:1.8,wave:1.8};
 class Brain{
  constructor(pet=PETS.jelly){this.pet=pet;this.reset();}
  reset(){this.state='idle';this.since=0;this.clock=0;this.bumps=[];this.grace=0;this.heartsAt=-9;this.swings=0;this.sleepy=0;this.sneezeReady=true;this.lastShake=-9;this.out=[];}
  set(state){if(state===this.state)return false;this.state=state;this.since=0;this.out.push({type:'state',state});return true;}
  say(type,data={}){this.out.push({type,...data});}
  get asleep(){return this.state==='asleep';}
  // input: {dt, speed, contact, airborne, stillTime, rocking, events:[motion events], bumps:[room bumps]}
  update(i){
   const pet=this.pet,dt=i.dt||0;this.clock+=dt;this.since+=dt;
   const s=this.state;
   const busy=['dizzy','yawn','love','wake','sneeze','glitch','whoa'].includes(s)&&this.since<HOLD[s];
   // events first, so a toss or float protects its own landing
   if((i.events||[]).some(e=>e.type==='float'||e.type==='toss'||e.type==='land'))this.grace=this.clock+.9;
   if(i.airborne)this.grace=this.clock+.9;
   for(const b of i.bumps||[]){
    const hard=b.speed>1.25&&this.clock>this.grace;
    this.bumps.push({t:this.clock,hard});
    this.say('bump',{speed:b.speed,glass:b.glass,normal:b.normal});
    if(this.asleep){
     // The hamster sleeps through anything but a real wallop.
     if(pet.id==='hamster'&&b.speed<2.6)continue;
     if(b.speed>1.4){this.set('wake');continue;}
     continue;
    }
    if(s!=='dizzy'&&b.speed>.9&&!busy&&this.clock>this.grace)this.set('ouch');
   }
   this.bumps=this.bumps.filter(b=>this.clock-b.t<2.6);
   const hardBumps=this.bumps.filter(b=>b.hard).length;
   for(const e of i.events||[]){
    if(e.type==='shake'){
     this.lastShake=this.clock;
     if(pet.id==='hamster'&&this.asleep){this.set('wake');this.say('grumble');continue;}
     if(pet.id==='dragon'&&!this.asleep&&s!=='dizzy'){this.set('sneeze');this.say('sneeze');continue;}
     if(pet.id==='robot'&&s!=='dizzy'){this.set('glitch');this.say('glitch');continue;}
     if(this.asleep)this.set('wake');
    }
    if(e.type==='drop'){this.set('dizzy');this.say('dizzy',{why:'drop'});}
    if(e.type==='toss'&&!['dizzy'].includes(this.state)){
     if(pet.id==='hamster'&&this.asleep)continue;
     this.set('giggle');this.say('giggle');
    }
    if(e.type==='float'&&!this.asleep&&this.state!=='dizzy'){this.set('giggle');this.say('whee');}
    if(e.type==='swing'){this.swings++;if(this.swings%2===0)this.say('heart');}
    if(e.type==='rock'&&this.state!=='asleep'){this.set('love');this.say('love');}
    // Upside down! The pet tumbles to the new floor; turning back is a relief.
    if(e.type==='upside'){if(this.asleep&&pet.id==='hamster'||this.state==='dizzy'){this.say('upside',{quiet:true});continue;}this.set('whoa');this.say('upside');}
    if(e.type==='rightside'&&!this.asleep&&this.state!=='dizzy'){this.set('giggle');this.say('home');}
    // A spin twirls it round the wall until it's dizzy (the hamster too).
    if(e.type==='spin'){this.set('dizzy');this.say('dizzy',{why:'spin'});this.bumps=[];}
   }
   // Too many bonks make anyone dizzy.
   if(this.state!=='dizzy'&&hardBumps>=pet.dizzyBonks&&!(this.asleep&&pet.id==='hamster')){this.set('dizzy');this.say('dizzy',{why:'bonks'});this.bumps=[];}
   const t=this.state,hold=HOLD[t]||0;
   if(t==='love'){if(this.since>=hold)this.set(i.rocking||this.since>=hold?'yawn':'idle');}
   else if(hold&&this.since>=hold){
    if(t==='yawn')this.set('asleep');
    else if(t==='giggle'&&i.airborne)this.since=hold*.5;
    else this.set('idle');
   }
   if(this.state==='idle'||this.state==='wow'){
    if(this.state==='idle'&&i.speed>1.6)this.set('wow');
    else if(this.state==='wow'&&i.speed<.7&&this.since>.35)this.set('idle');
    const napAfter=pet.napAfter;
    if(i.stillTime>=napAfter)this.set('yawn');
    if(i.rocking&&this.swings>=6){this.set('yawn');}
   }
   if(this.asleep){
    // Moving the ball wakes the pet, but not a gentle rock. The hamster keeps snoozing.
    const shove=i.speed>2.4||(i.motionLevel||0)>1.6;
    if(pet.id!=='hamster'&&shove&&!i.rocking&&this.since>1)this.set('wake');
   }
   if(this.state!=='love'&&!i.rocking)this.swings=Math.max(0,this.swings-(dt*.5));
   const out=this.out;this.out=[];return out;
  }
  // What the face shows.
  get face(){
   const s=this.state;
   return {idle:'happy',wow:'wow',ouch:'ouch',dizzy:'dizzy',giggle:'giggle',yawn:'yawn',asleep:'asleep',love:'love',wake:'wake',sneeze:'sneeze',glitch:'glitch',whoa:'wow',wave:'giggle'}[s]||'happy';
  }
  // Knock: a tap on the blue or red side. The pet jumps, looks that way and
  // waves hello (a sleepy hamster only grumbles).
  knock(side){
   if(this.asleep&&this.pet.id==='hamster'){this.say('grumble');const out=this.out;this.out=[];return out;}
   this.set('wave');this.say('knock',{side:side==='red'?'red':'blue'});
   const out=this.out;this.out=[];return out;
  }
 }

 // ---------- discovery: the five moves to find ----------
 class Discovery{
  constructor(){this.found=new Set();}
  mark(move){if(!MOVES.includes(move)||this.found.has(move))return false;this.found.add(move);return true;}
  get next(){return MOVES.find(m=>!this.found.has(m))||null;}
  get done(){return this.found.size===MOVES.length;}
 }
 // Which motion event teaches which move.
 const MOVE_OF={tilt:'tilt',shake:'shake',toss:'toss',drop:'toss',rock:'rock',still:'still',upside:'flip',spin:'spin',knock:'knock'};

 // Synthetic motion for a mouse, finger or keyboard: the same samples a
 // ball would send, so every reaction works without Ball2.
 class Puppet{
  constructor(){this.q=[1,0,0,0];this.acts=[];this.t=0;this.pending=[0,0,0];}
  // Turn the ball by small angles (radians) around the world axes; spread over a few samples.
  turn(x,y,z){this.pending=add(this.pending,[x,y,z]);}
  act(kind){this.acts.push({kind,t:0});}
  // Returns {a,g,q} in the ball frame for this step.
  sample(dt){
   this.t+=dt;
   let fWorld=[0,G,0],wWorld=[0,0,0];
   // a drag or arrow key turns the ball smoothly
   if(len(this.pending)>1e-6){const k=1-Math.exp(-dt/.05),r=scale(this.pending,k);this.pending=sub(this.pending,r);wWorld=add(wWorld,scale(r,1/dt));}
   for(const a of this.acts){
    a.t+=dt;const t=a.t;
    if(a.kind==='shake'){const k=Math.sin(t*TAU*4.2)*3.1*G*(t<.9?1:0);fWorld=add(fWorld,[k,k*.25,0]);wWorld=add(wWorld,[0,0,Math.sin(t*TAU*4.2)*2*(t<.9?1:0)]);a.done=t>.95;}
    else if(a.kind==='toss'){if(t<.14)fWorld=[0,2.1*G,0];else if(t<.72)fWorld=[0,0,0];else if(t<.8)fWorld=[0,2.6*G,0];a.done=t>.95;}
    else if(a.kind==='drop'){if(t<.55)fWorld=[0,0,0];else if(t<.6)fWorld=[0,5*G,0];a.done=t>.8;}
    else if(a.kind==='rock'){const w=Math.sin(t*TAU*.9)*1.5*(t<5/.9?1:0);wWorld=add(wWorld,[0,0,w]);a.done=t>5/.9;}
    else if(a.kind==='flip'){wWorld=add(wWorld,[t<.7?Math.PI/.7:0,0,0]);a.done=t>.72;}
    else if(a.kind==='spin'){const w=t<1.4?TAU*2/1.4*Math.sin(Math.PI*t/1.4)*Math.PI/2:0;wWorld=add(wWorld,[0,0,w]);a.done=t>1.45;}
   }
   this.acts=this.acts.filter(a=>!a.done);
   // integrate the orientation from the world spin
   const wl=len(wWorld);if(wl>1e-6)this.q=qNorm(qMul(qFromAxisAngle(wWorld,wl*dt),this.q));
   const inv=qConj(this.q);
   return {a:qRotate(inv,fWorld),g:qRotate(inv,wWorld),q:[...this.q]};
  }
  get busy(){return this.acts.length>0;}
 }

 return {G,TAU,MOVES,MOTION,MOVE_OF,ROOM,PETS,PET_ORDER,HOLD,Motion,Room,Brain,Discovery,Puppet,
  qMul,qConj,qRotate,qNorm,qIntegrate,qFromAxisAngle,qBetween,dot,cross,len,unit,add,sub,scale,clamp};
});

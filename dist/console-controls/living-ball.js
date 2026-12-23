/* Read-only menu presentation. Uses the already calibrated native quaternion,
   never starts Bluetooth, changes motion thresholds or feeds any game input. */
(function(root,factory){
 const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;
 else if(root.document)root.BallZLivingBall=api.mount(root);
})(typeof globalThis!=='undefined'?globalThis:this,function(){
 'use strict';
 const SIZE=72,STALE=700,INTERVAL=42;
 const RED=[235,83,105],BLUE=[57,117,238],GREEN=[186,251,69];
 const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
 function normalized(q){
  if(!Array.isArray(q)||q.length!==4||!q.every(Number.isFinite))return null;
  const len=Math.hypot(...q);return len>.5&&len<1.5?q.map(v=>v/len):null;
 }
 // Native Ball Twin uses local -Y red, +Y blue, with a centered green groove.
 function axis(q){const [w,x,y,z]=q;return [2*(x*y-w*z),1-2*(x*x+z*z),2*(y*z+w*x)];}
 function blend(a,b,t){if(!a)return b;const sign=a.reduce((s,v,i)=>s+v*b[i],0)<0?-1:1;return normalized(a.map((v,i)=>v*(1-t)+b[i]*sign*t))||b;}
 // Pre-calibration gyro integration has no measured bias yet. This camera
 // follows real relative turns but does not integrate small gyro drift.
 // Gravity independently anchors tilt; absolute heading is not observable.
 function multiply(a,b){
  const [w,x,y,z]=a,[v,i,j,k]=b;
  return [w*v-x*i-y*j-z*k,w*i+x*v+y*k-z*j,w*j-x*k+y*v+z*i,w*k+x*j-y*i+z*v];
 }
 function rotateVector(q,v){
  const [w,x,y,z]=q,[a,b,c]=v,tx=2*(y*c-z*b),ty=2*(z*a-x*c),tz=2*(x*b-y*a);
  return [a+w*tx+y*tz-z*ty,b+w*ty+z*tx-x*tz,c+w*tz+x*ty-y*tx];
 }
 function gravityDirection(acceleration){
  if(!Array.isArray(acceleration)||acceleration.length!==3||!acceleration.every(Number.isFinite))return null;
  const m=Math.hypot(...acceleration);return m>=8.4&&m<=11.2?acceleration.map(v=>v/m):null;
 }
 function gravityCorrection(q,gravity){
  const [x,y,z]=rotateVector(q,gravity);
  const len=Math.hypot(1+y,z,x);
  return len>1e-6?[(1+y)/len,-z/len,0,x/len]:[0,1,0,0];
 }
 function startupReference(q,gravity){
  const up=gravityCorrection(q,gravity);
  const pole=axis(multiply(up,q)),h=Math.hypot(pole[0],pole[2]);
  if(h<.15)return up;
  // Choose a neutral side-on heading at first sight; gravity can't tell
  // which way the player faces.
  const yaw=Math.atan2(pole[2],pole[0])/2;
  return multiply([Math.cos(yaw),0,Math.sin(yaw),0],up);
 }
 function conjugate(q){return [q[0],-q[1],-q[2],-q[3]];}
 function createPreviewPose(){
  // A visual-only gyro noise floor. Slow tilt remains observable through
  // gravity; very slow yaw and sensor bias cannot be distinguished at startup.
  const TURN_SPEED=.16,GRAVITY_STILL=.02,GRAVITY_MS=120,TILT_DEADBAND=.025;
  // Stationary is a property of *any* pose, not just the accepted blue-up
  // pose. Until bias is known, a changing native quaternion on its own is
  // not evidence of a turn. Latch once and consume (but don't render) drift.
  const HOLD_SAMPLES=120,HOLD_GRAVITY=.055,HOLD_RATE=.85,RATE_CHANGE=.25;
  const BLUE_UP_MIN=Math.sqrt(3)/2,NEAR_POLE=Math.cos(Math.PI/30);
  let pose=null,previous=null,previousTime=null,count=0,gravityAnchor=null,gravitySince=0,held=null,blockedAt=0;
  let filteredGravity=null,filteredGyro=null,lastGravityAt=-Infinity;
  const distance=(a,b)=>Math.hypot(...a.map((v,i)=>v-b[i]));
  function reset(){
   pose=previous=null;previousTime=null;count=0;gravityAnchor=held=filteredGravity=filteredGyro=null;
   gravitySince=blockedAt=0;lastGravityAt=-Infinity;
  }
  function sample({quaternion,acceleration,gyro,stationary,tiltOnly=false,sampleCount=0,lastSampleAt,now=0}={}){
   if(!sampleCount||!Number.isFinite(lastSampleAt)||now-lastSampleAt>1000)return null;
   const q=normalized(quaternion);if(!q)return null;
   if(sampleCount<count)reset();count=sampleCount;
   const gravity=gravityDirection(acceleration);
   const realRate=Array.isArray(gyro)&&gyro.length===3&&gyro.every(Number.isFinite);
   const rate=realRate?Math.hypot(...gyro):Infinity;
   const blendVector=(old,next)=>old?old.map((v,i)=>v+(next[i]-v)*.25):next.slice();
   if(realRate)filteredGyro=blendVector(filteredGyro,gyro);
   if(gravity){
    filteredGravity=blendVector(filteredGravity,gravity);lastGravityAt=now;
    if(!gravityAnchor||distance(gravity,gravityAnchor)>GRAVITY_STILL){gravityAnchor=gravity;gravitySince=now;}
   }else gravityAnchor=null;
   const n=stationary?.n||0;
   const average=n>=HOLD_SAMPLES&&Array.isArray(stationary.a)?gravityDirection(stationary.a.map(v=>v/n)):null;
   if(n<blockedAt)blockedAt=0;
   let released=false;
   if(held&&(
    now-lastGravityAt>120||
    (gravity&&distance(gravity,held.gravity)>.11)||
    (filteredGravity&&distance(filteredGravity,held.gravity)>HOLD_GRAVITY)||
    (filteredGyro&&(Math.hypot(...filteredGyro)>HOLD_RATE||distance(filteredGyro,held.gyro)>RATE_CHANGE))
   )){
    held=null;blockedAt=n;released=true;
   }
   // Seed an honest still pose immediately, then re-latch only when gravity
   // and the current measured rate are steady. Native stillness works even
   // when the player has the red side up or is outside the acceptance angle,
   // and the latch survives the native countdown's periodic resets.
   if(!held&&!released&&realRate&&gravity&&rate<=HOLD_RATE&&
     (!pose||(!blockedAt&&(average||now-gravitySince>=GRAVITY_MS)))){
    const reference=average&&distance(gravity,average)<=HOLD_GRAVITY?average:gravity;
    if(!pose)pose=normalized(multiply(startupReference(q,reference),q));
    else if(distance(rotateVector(pose,reference),[0,1,0])>TILT_DEADBAND)
     pose=normalized(multiply(gravityCorrection(pose,reference),pose))||pose;
    held={gravity:reference,gyro:filteredGyro.slice(),axis:axis(pose),accepted:false};
   }
   if(held){
    // Near either pole, sensor mounting/noise must not skew the seam.
    // Only the real accepted blue-up hold may use the wider calibration tolerance.
    const accepted=!tiltOnly&&average&&average[1]>=BLUE_UP_MIN;
    const pole=accepted?1:held.gravity[1]>NEAR_POLE?1:held.gravity[1]<-NEAR_POLE?-1:0;
    if(pole&&(!held.accepted||accepted)){
     const a=[0,pole,0];
     if(distance(held.axis,a)>1e-9){
      pose=normalized(multiply(gravityCorrection(pose,[0,pole,0]),pose))||pose;
      held.axis=a;
     }
     if(accepted)held.accepted=true;
    }
    previous=q;previousTime=now;
    return held.axis;
   }
   if(!pose){
    if(!gravity)return null;
    pose=normalized(multiply(startupReference(q,gravity),q));
   }else{
    const delta=normalized(multiply(conjugate(previous),q));
    const dt=Math.max(1,now-previousTime)/1000;
    const speed=Array.isArray(gyro)&&gyro.length===3&&gyro.every(Number.isFinite)?Math.hypot(...gyro):
     2*Math.atan2(Math.hypot(...delta.slice(1)),Math.abs(delta[0]))/dt;
    // Consume every native delta, even ones we suppress. Otherwise ignored
    // drift accumulates and jumps the preview on the next deliberate turn.
    if(speed>=TURN_SPEED)pose=normalized(multiply(pose,delta))||pose;
    if(released&&gravity&&speed<TURN_SPEED)
     pose=normalized(multiply(gravityCorrection(pose,gravity),pose))||pose;
    // Stable gravity restores the real tilt, even at slow speeds. Don't
    // treat transient linear acceleration or hand tremor as rotation.
    if(gravity&&now-gravitySince>=GRAVITY_MS){
     const up=rotateVector(pose,gravityAnchor);
     // For a stable gravity reference, reject even larger transverse gyro
     // drift immediately; low-speed changes are only visible beyond noise.
     if(speed>=TURN_SPEED||Math.hypot(up[0],up[1]-1,up[2])>TILT_DEADBAND)
      pose=normalized(multiply(gravityCorrection(pose,gravityAnchor),pose))||pose;
    }
   }
   previous=q;previousTime=now;
   return axis(pose);
  }
  return {sample,reset};
 }
 function hemisphere(d){
  const color=d<0?RED:BLUE,t=clamp((Math.abs(d)-.045)/.035,0,1);
  return GREEN.map((v,i)=>v+(color[i]-v)*t);
 }
 // Precomputed camera-space sphere. A tiny canvas keeps WebGL contexts and
 // resources free for the actual games, even when My Ball is open.
 function sphere(size=SIZE){
  const points=[];
  for(let y=0;y<size;y++)for(let x=0;x<size;x++){
   const nx=(x+.5-size/2)/(size/2-1),ny=-(y+.5-size/2)/(size/2-1),d=nx*nx+ny*ny;
   if(d>=1)continue;
   const nz=Math.sqrt(1-d),light=.53+.47*Math.max(0,-.42*nx+.72*ny+.54*nz);
   const sheen=24*Math.pow(Math.max(0,-.23*nx+.39*ny+.89*nz),30);
   points.push({i:(y*size+x)*4,nx,ny,nz,light,sheen,alpha:clamp((1-Math.sqrt(d))*(size/2-1),0,1)*255});
  }
  return points;
 }
 function paint(data,points,a){
  for(const p of points){const d=p.nx*a[0]+p.ny*a[1]+p.nz*a[2],c=d<0?RED:BLUE,t=clamp((Math.abs(d)-.045)/.035,0,1);
   for(let k=0;k<3;k++)data[p.i+k]=(GREEN[k]+(c[k]-GREEN[k])*t)*p.light+p.sheen;data[p.i+3]=p.alpha;}
 }
 // Same sphere, palette, and lighting as paint(), with packed scanlines for
 // the large Retina/TV preview. No object per pixel or per-frame allocation.
 function previewSurface(size){
  const radius=size/2-1,values=new Float32Array(size*size*5),alpha=new Uint8ClampedArray(size*size);
  const starts=new Int32Array(size),ends=new Int32Array(size);
  for(let y=0;y<size;y++){
   const ny=-(y+.5-size/2)/radius,half=Math.sqrt(Math.max(0,1-ny*ny))*radius;
   if(Math.abs(ny)>=1)continue;
   const start=Math.max(0,Math.ceil(size/2-.5-half)),end=Math.min(size,Math.floor(size/2-.5+half)+1);
   starts[y]=start;ends[y]=end;
   for(let x=start;x<end;x++){
    const nx=(x+.5-size/2)/radius,d=nx*nx+ny*ny,nz=Math.sqrt(Math.max(0,1-d));
    const k=y*size+x,i=k*5;
    values[i]=nx;values[i+1]=ny;values[i+2]=nz;
    values[i+3]=.53+.47*Math.max(0,-.42*nx+.72*ny+.54*nz);
    values[i+4]=24*Math.pow(Math.max(0,-.23*nx+.39*ny+.89*nz),30);
    alpha[k]=clamp((1-Math.sqrt(d))*radius,0,1)*255;
   }
  }
  function draw(data,a){
   const [ax,ay,az]=a;
   for(let y=0;y<size;y++){
    for(let k=y*size+starts[y],end=y*size+ends[y];k<end;k++){
     const i=k*5,j=k*4,d=values[i]*ax+values[i+1]*ay+values[i+2]*az;
     const color=d<0?RED:BLUE,t=clamp((Math.abs(d)-.045)/.035,0,1),l=values[i+3],s=values[i+4];
     data[j]=(GREEN[0]+(color[0]-GREEN[0])*t)*l+s;
     data[j+1]=(GREEN[1]+(color[1]-GREEN[1])*t)*l+s;
     data[j+2]=(GREEN[2]+(color[2]-GREEN[2])*t)*l+s;
     data[j+3]=alpha[k];
    }
   }
  }
  return {draw};
 }
 function mount(win){
  const doc=win.document,body=doc.body,consoleEl=doc.getElementById('bzConsole');
  let last=0,frameAt=-Infinity,previous=null,target=null,rendered=null,timer=0,pulseTimer=0,arrivalTimer=0,raf=0;
  const points=sphere(),canvases=new WeakMap();
  const orbs=()=>[...doc.querySelectorAll('.bar .connection .bz-pair-orb,#bzPanel[open][data-panel=controller] .bz-main-ball .bz-pair-orb')];
  const menu=()=>body.classList.contains('bz-console-home')||!!body.dataset.bzGameMenu;
  const reduced=()=>consoleEl?.classList.contains('bz-reduce')||!!win.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  const ready=()=>menu()&&!doc.hidden&&body.dataset.bzBallPower==='live'&&!reduced();
  function ensure(orb){
   let c=canvases.get(orb);if(c)return c;
   const canvas=doc.createElement('canvas');canvas.className='bz-living-ball';canvas.width=canvas.height=SIZE;canvas.setAttribute('aria-hidden','true');
   let ctx;try{ctx=canvas.getContext('2d');}catch{}if(!ctx)return null;
   const pixels=ctx.createImageData(SIZE,SIZE);orb.append(canvas);c={canvas,ctx,pixels};canvases.set(orb,c);return c;
  }
  function draw(a){
   for(const orb of orbs()){if(!orb.getClientRects().length)continue;const c=ensure(orb);if(!c)continue;paint(c.pixels.data,points,a);c.ctx.putImageData(c.pixels,0,0);orb.dataset.living='true';}
  }
  function calm(){body.style.removeProperty('--bz-atmos-x');body.style.removeProperty('--bz-atmos-y');body.style.removeProperty('--bz-atmos-opacity');}
  function reset(hide=true){
   win.clearTimeout(timer);timer=0;if(raf)win.cancelAnimationFrame(raf);raf=0;previous=target=rendered=null;last=0;frameAt=-Infinity;calm();
   if(hide){for(const orb of orbs())delete orb.dataset.living;delete body.dataset.bzLivingPulse;win.clearTimeout(pulseTimer);}
  }
  function check(){
   if(!ready()){reset();return;}
   if(body.dataset.bzMenuOwner!=='ball'||body.dataset.bzControllerState==='waiting'||doc.querySelector('dialog[open]'))calm();
   if(last&&win.performance.now()-last>=STALE){previous=target=rendered=null;last=0;calm();} // freeze last honest orientation until fresh data
  }
  function staleCheck(){
   timer=0;if(!ready()){reset();return;}
   const left=STALE-(win.performance.now()-last);if(left>0){timer=win.setTimeout(staleCheck,left+5);return;}check();
  }
  function sample(q){
   // Invoked from native motion callback: only copy the latest orientation
   // at a bounded rate. Canvas painting never runs on the sensor callback.
   if(!Array.isArray(q)||q.length!==4||!q.every(Number.isFinite))return;
   const t=win.performance.now();if(t-frameAt<INTERVAL||raf)return;
   if(!ready())return;const value=normalized(q);if(!value)return;
   frameAt=t;last=t;target=value;
   if(!timer)timer=win.setTimeout(staleCheck,STALE+5);
   raf=win.requestAnimationFrame(renderFrame);
  }
  function renderFrame(){
   raf=0;if(!ready()||!target)return;
   previous=blend(previous,target,.42);const a=axis(previous);
   // Avoid repeated paint on an entirely stationary ball.
   const changed=!rendered||Math.hypot(...a.map((v,i)=>v-rendered[i]))>.0015;
   if(rendered&&Math.hypot(...a.map((v,i)=>v-rendered[i]))>.055)win.BallZConsolePolish?.activity();
   if(changed||orbs().some(o=>!o.dataset.living&&o.getClientRects().length)){draw(a);rendered=a;}
   // Quiet movement-responsive lighting only; no motion of hit targets.
   if(body.dataset.bzMenuOwner==='ball'&&!doc.querySelector('dialog[open]')&&body.dataset.bzPowerWave!=='true'&&body.dataset.bzControllerState!=='waiting'){
    body.style.setProperty('--bz-atmos-x',(65+clamp(a[0],-1,1)*10).toFixed(1)+'%');
    body.style.setProperty('--bz-atmos-y',(37-clamp(a[1],-1,1)*8).toFixed(1)+'%');
    body.style.setProperty('--bz-atmos-opacity','.055');
   }else calm();
  }
  function pulse(kind){
   if(!menu()||doc.hidden||body.dataset.bzBallPower!=='live'||!['left','right','select','back','wake'].includes(kind))return;
   win.BallZConsolePolish?.activity();
   body.dataset.bzLivingPulse=kind;win.clearTimeout(pulseTimer);pulseTimer=win.setTimeout(()=>delete body.dataset.bzLivingPulse,330);
  }
  function arrive(id){
   if(reduced()||doc.hidden||!['golf','price','color','spin','twin'].includes(id))return;
   body.dataset.bzArrival=id;win.clearTimeout(arrivalTimer);arrivalTimer=win.setTimeout(()=>delete body.dataset.bzArrival,420);
  }
  const observer=new win.MutationObserver(check);
  observer.observe(body,{attributes:true,attributeFilter:['class','data-bz-ball-power','data-bz-game-menu','data-bz-menu-owner','data-bz-controller-state']});
  if(consoleEl)observer.observe(consoleEl,{attributes:true,attributeFilter:['class']});
  doc.addEventListener('visibilitychange',check);
  win.matchMedia?.('(prefers-reduced-motion: reduce)').addEventListener?.('change',check);
  // The game renderer consumes the same calibrated pose without taking input ownership.
  let pose=null,stamp=-Infinity,cache=null;
  function capture(q){
   const t=win.performance.now();
   if(doc.hidden||t-stamp<16)return;
   const n=normalized(q);if(!n)return;
   pose=t-stamp>STALE?n:blend(pose,n,.72);stamp=t;
  }
  function liveAxis(){
   if(doc.hidden||!pose||win.performance.now()-stamp>STALE||
     (typeof phase!=='undefined'&&phase!=='ready')||
     (typeof calDone!=='undefined'&&!calDone))return null;
   return axis(pose);
  }
  function drawBall(ctx,x,y,r,a){
   if(!a||!(r>0))return false;
   if(!cache){
    const canvas=doc.createElement('canvas');canvas.width=canvas.height=SIZE;
    const c=canvas.getContext('2d');if(!c)return false;
    cache={canvas,c,pixels:c.createImageData(SIZE,SIZE)};
   }
   if(!cache.a||a.some((v,i)=>Math.abs(v-cache.a[i])>.001)){
    paint(cache.pixels.data,points,a);cache.c.putImageData(cache.pixels,0,0);cache.a=a.slice();
   }
   const radius=r*SIZE/(SIZE-2);
   ctx.drawImage(cache.canvas,x-radius,y-radius,2*radius,2*radius);return true;
  }
  return {sample,pulse,arrive,capture,liveAxis,draw:drawBall,normalized,axis,hemisphere,sphere,paint,createPreviewPose,previewSurface};
 }
 return {normalized,axis,blend,hemisphere,sphere,paint,createPreviewPose,previewSurface,mount};
});

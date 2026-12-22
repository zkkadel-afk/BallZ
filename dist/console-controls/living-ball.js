/* Read-only menu presentation. Uses the already calibrated native quaternion,
   never starts Bluetooth, changes motion thresholds or feeds any game input. */
(function(root,factory){
 const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;
 else if(root.document)root.BallZLivingBall=api.mount(root);
})(typeof globalThis!=='undefined'?globalThis:this,function(){
 'use strict';
 const SIZE=72,STALE=700,INTERVAL=42;
 const RED=[229,65,85],BLUE=[53,113,230],GREEN=[173,240,55];
 const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
 function normalized(q){
  if(!Array.isArray(q)||q.length!==4||!q.every(Number.isFinite))return null;
  const len=Math.hypot(...q);return len>.5&&len<1.5?q.map(v=>v/len):null;
 }
 // Native Ball Twin uses local -Y red, +Y blue, with a centered green groove.
 function axis(q){const [w,x,y,z]=q;return [2*(x*y-w*z),1-2*(x*x+z*z),2*(y*z+w*x)];}
 function blend(a,b,t){if(!a)return b;const sign=a.reduce((s,v,i)=>s+v*b[i],0)<0?-1:1;return normalized(a.map((v,i)=>v*(1-t)+b[i]*sign*t))||b;}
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
  return {sample,pulse,arrive,capture,liveAxis,draw:drawBall,normalized,axis,hemisphere,sphere,paint};
 }
 return {normalized,axis,blend,hemisphere,sphere,paint,mount};
});

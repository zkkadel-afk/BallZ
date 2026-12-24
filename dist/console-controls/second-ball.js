/* Second ball for any game. The 2-Ball link (BallZMultiLink, created by the
   Trivia bundle) streams ball 2's calibrated accel and gyro but no pose. This
   keeps ball 2's own orientation with the same filter the main engine uses
   and hands every sample to the games that subscribe, in the main ball's
   (a, g, dt, q) shape. Ball 1 still arrives through the normal route input.
   Nothing here touches Bluetooth, ball 1, menus or storage. */
(function(root,factory){
 const api=factory(root);
 if(typeof module==='object'&&module.exports)module.exports=api;
 else root.BallZSecondBall=api.mount(root);
})(typeof globalThis!=='undefined'?globalThis:this,function(root){
 'use strict';
 const mag=v=>Math.hypot(v[0],v[1],v[2]);
 const unit=v=>{const n=Math.hypot(...v)||1;return v.map(x=>x/n);};
 const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
 // World up seen from the ball, as engine.js invRotate([0,1,0]).
 function upInBody([w,x,y,z]){const p=[-x,-y,-z],v=[0,1,0],t=cross(p,v).map(n=>2*n),c=cross(p,t);return v.map((a,i)=>a+w*t[i]+c[i]);}
 // Body-to-world pose from gyro, nudged toward gravity while the ball is calm.
 // The first sample starts level with gravity; heading is relative, as for ball 1.
 class Orientation{
  constructor(){this.reset();}
  reset(){this.q=[1,0,0,0];this.seeded=false;return this;}
  seed(a){
   const u=unit(a),w=1+u[1];
   // Shortest turn from the ball's measured up to world up.
   this.q=w<1e-6?[0,1,0,0]:unit([w,-u[2],0,u[0]]);this.seeded=true;
  }
  push(a,g,dt){
   if(!this.seeded&&mag(a)>8.5&&mag(a)<11.1)this.seed(a);
   const sp=mag(g),an=mag(a);
   let c=sp>.06?[...g]:[0,0,0];
   if(an>8.5&&an<11.1&&sp<3){const err=cross(unit(a),upInBody(this.q));c=c.map((v,i)=>v+2*err[i]);}
   const [w,x,y,z]=this.q,[gx,gy,gz]=c,t=dt*.5;
   this.q=unit([w+(-x*gx-y*gy-z*gz)*t,x+(w*gx+y*gz-z*gy)*t,y+(w*gy+z*gx-x*gz)*t,z+(w*gz+x*gy-y*gx)*t]);
   return this.q;
  }
 }
 function mount(win){
  const listeners=new Set(),pose=new Orientation();
  const link=()=>win.BallZMultiplayer||null;
  function snapshot(){try{return link()?.snapshot()||null;}catch{return null;}}
  function emit(a,g,dt,up){
   const q=pose.push(a,g,dt).slice();
   for(const fn of [...listeners]){try{fn(a,g,dt,q,up);}catch(e){console.warn('Ball 2 listener',e);}}
  }
  // A new link, a lost link or another ball starts the pose fresh.
  let last='';
  win.document?.addEventListener?.('ballz:multiplayer',()=>{const s=snapshot()?.secondary,key=(s?.id||'')+'|'+!!s?.ready;if(key!==last){last=key;pose.reset();}});
  return {
   subscribe(fn){if(typeof fn!=='function')return()=>{};listeners.add(fn);return()=>listeners.delete(fn);},
   emit,snapshot,
   get ready(){return !!snapshot()?.ready;},
   // The link is part of the Trivia bundle; load it before showing a pairing card.
   prepare(){return win.BallZLazyGames?.load?.('trivia')?.then(()=>!!link(),()=>false)??Promise.resolve(!!link());},
   mountGuest(parent){return link()?.mountGuest?.(parent);},
   pose:()=>pose.q.slice()
  };
 }
 return {Orientation,upInBody,mount};
});

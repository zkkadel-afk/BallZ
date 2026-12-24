/* A rope net for the arcade hoop: twelve loops hung from the solid rim,
   integrated as points and cords in the same units as the ball. The ball
   pushes the cords apart, drags them down and lets them whip back. Visual
   only: it reads ball positions and never changes a shot. */
(function(root,factory){const api=factory(typeof require==='function'&&typeof module==='object'?require('./arcade-physics.js'):root.BallZArcadePhysics);if(typeof module==='object'&&module.exports)module.exports=api;else root.BallZArcadeNet=api})(globalThis,function(P){
'use strict';
const LOOPS=12,ROWS=7,TAU=Math.PI*2,H=1/120;
class Net{
 constructor(){
  this.rest=[];this.cords=[];this.left=0;
  for(let j=0;j<ROWS;j++)for(let i=0;i<LOOPS;i++){const y=-.06-(P.NET-.06)*Math.pow(j/(ROWS-1),1.04),a=(i+(j%2)*.5)/LOOPS*TAU,r=P.netRadius(y);this.rest.push([Math.cos(a)*r,y,Math.sin(a)*r])}
  for(let j=0;j<ROWS-1;j++)for(let i=0;i<LOOPS;i++){const a=j*LOOPS+i,b=(j+1)*LOOPS;for(const k of j%2?[i,(i+1)%LOOPS]:[i,(i+LOOPS-1)%LOOPS]){const q=b+k,[x,y,z]=this.rest[a],[u,v,w]=this.rest[q];this.cords.push([a,q,Math.hypot(x-u,y-v,z-w)*1.03])}}
  this.reset();
 }
 reset(){this.at=this.rest.map(p=>[...p]);this.was=this.rest.map(p=>[...p]);this.calm=true}
 // balls(ahead) gives hoop-relative centers at a moment during this frame.
 step(dt,balls){
  if(!(dt>0))return;this.left=Math.min(.1,this.left+dt);
  while(this.left>=H){
   this.left-=H;const list=balls(this.left).filter(b=>b[1]>-2.4&&b[1]<.6&&Math.hypot(b[0],b[2])<1.7);
   if(!list.length&&this.calm)continue;
   let energy=0;const {at,was,rest}=this,R=P.BALL+.035;
   for(let n=LOOPS;n<at.length;n++){const p=at[n],o=was[n],r=rest[n];for(let k=0;k<3;k++){const v=(p[k]-o[k])*.976;o[k]=p[k];p[k]+=v+((r[k]-p[k])*(k===1?120:62))*H*H;energy+=Math.abs(v)+Math.abs(r[k]-p[k])*.1}}
   for(let pass=0;pass<4;pass++){
    for(const [a,b,len] of this.cords){const p=at[a],q=at[b],dx=q[0]-p[0],dy=q[1]-p[1],dz=q[2]-p[2],d=Math.hypot(dx,dy,dz);if(d<=len)continue;const f=(d-len)/d,pin=a<LOOPS;const m=pin?0:.5,k=pin?1:.5;p[0]+=dx*f*m;p[1]+=dy*f*m;p[2]+=dz*f*m;q[0]-=dx*f*k;q[1]-=dy*f*k;q[2]-=dz*f*k}
    for(const b of list)for(let n=LOOPS;n<at.length;n++){const p=at[n],dx=p[0]-b[0],dy=p[1]-b[1],dz=p[2]-b[2],d=Math.hypot(dx,dy,dz);if(d<R&&d>1e-6){const f=(R-d)/d;p[0]+=dx*f;p[1]+=dy*f*.75-.007;p[2]+=dz*f}}
   }
   // Cord stretches only so far, whatever hits it.
   for(let n=LOOPS;n<at.length;n++){const p=at[n],r=rest[n],d=Math.hypot(p[0]-r[0],p[1]-r[1],p[2]-r[2]),most=.12+.55*Math.floor(n/LOOPS)/(ROWS-1);if(d>most)for(let k=0;k<3;k++)p[k]=r[k]+(p[k]-r[k])*most/d}
   this.calm=!list.length&&energy<.02;if(this.calm)this.reset();
  }
 }
 // Cords on the far or near half, as pairs of 3D points.
 half(near){return this.cords.filter(([a,b])=>(this.rest[a][2]+this.rest[b][2]>=0)===near).map(([a,b])=>[this.at[a],this.at[b]])}
}
return {Net,LOOPS,ROWS};
});

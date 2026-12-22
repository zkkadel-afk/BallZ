'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs');
const T=require('../dist/golf-tour'),W=require('../dist/golf-world'),A=require('../dist/tour-art'),G=require('../dist/golf-game');
require('../dist/golf-track');require('../dist/clover-art');for(const f of ['clover-front','clover-back','motion-front','motion-back','vista','clover-course-view'])require('../dist/'+f);
let animated=0,poses=0,max=0;
for(let r=1;r<5;r++)for(let i=0;i<18;i++){
 const c=T.hole(r,i,'club'),before=JSON.stringify(G.newBall(c)),mesh=W.scene(c).mesh,parts=mesh.scenicMotion;
 if(!parts?.length)continue;
 animated++;
 const rest=A.poseMotion(parts,0),total=parts.reduce((sum,p)=>sum+p.data.length,0);
 assert.equal(rest.length,total);assert(total%30===0);assert(rest.every(Number.isFinite));
 max=Math.max(max,total/10);assert(total/10<23000,c.name+' dynamic art budget');
 const move=A.poseMotion(parts,3);assert(move.some((v,i)=>Math.abs(v-rest[i])>1e-4),c.name+' no motion');
 for(const t of [0,1.5,4,9,18,35,60]){
  const data=A.poseMotion(parts,t);assert(data.every(Number.isFinite));assert.equal(data.length,total);
  for(let k=0;k<data.length;k+=10){
   const x=data[k]/.037+320,z=data[k+2]/.037+210;
   if(x>=40&&x<=600){const lane=c.lane(x);assert(z<lane.lo-8||z>lane.hi+8,c.name+' moving decoration collided with lane')}
   const n=Math.hypot(data[k+3],data[k+4],data[k+5]);assert(n<1.00001&&n>=0,c.name+' invalid normal');
  }poses++;
 }
 const world={scenicTime:0};let m=new W.Mesh();
 A.paintMotion(m,parts,world,1000,false);const first=m.data.slice();
 m=new W.Mesh();A.paintMotion(m,parts,world,1010,false);assert.deepEqual(m.data,first,'cache at 24Hz');
 m=new W.Mesh();A.paintMotion(m,parts,world,1100,false);assert.notDeepEqual(m.data,first);
 const last=m.data.slice();m=new W.Mesh();A.paintMotion(m,parts,world,1400,true);assert.deepEqual(m.data,last,'freeze on pause');
 const old=global.matchMedia;global.matchMedia=()=>({matches:true});m=new W.Mesh();A.paintMotion(m,parts,world,1500,false);assert.deepEqual(m.data,first,'reduced motion retains authored scene');global.matchMedia=old;
 assert.equal(JSON.stringify(G.newBall(c)),before);
}
assert(animated>=9,animated+' animated signature locations');
const ui=fs.readFileSync('dist/golf-ui.js','utf8');assert(ui.includes('mark.textContent=number'));assert(ui.includes("mark.setAttribute('aria-current','step')"));assert(ui.includes("'Next: '+upcoming.name"));
console.log(animated+' animated signature landmarks, '+poses+' motion samples, '+max+' peak decorative vertices; safe clearance, pause, motion reduction, actual hole numbering and next-hole labeling.');

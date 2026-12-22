// Scenic animation caching never reuses the moving gameplay obstacle.
const fs=require('node:fs'),assert=require('node:assert/strict');
const W=require('../dist/golf-world'),T=require('../dist/golf-tour'),G=require('../dist/golf-game');
require('../dist/golf-track');for(const file of ['clover-front','clover-back','motion-front','motion-back','vista','clover-course-view'])require('../dist/'+file);
const V=CloverCourseView,raw=[global.motionFront,global.motionBack],counts=[0,0];
global.motionFront=(...args)=>{counts[0]++;raw[0](...args)};
global.motionBack=(...args)=>{counts[1]++;raw[1](...args)};
let frames=0,calls=0;
for(let i=0;i<18;i++){
 const c=T.hole(0,i,'club'),b=G.newBall(c),n=c.clover<=9?0:1,pre=counts[n];
 const live=new W.Mesh();V.paint(live,c,b,{eyesUp:true});
 if(c.clover){
  const reference=new W.Mesh();V.paint(reference,c,b,{});
  assert.deepEqual(new Float32Array(live.data),new Float32Array(reference.data),c.name+' start geometry');
 }
 const baseline=counts[n];
 for(let j=0;j<120;j++){
  b.clock=j/60;const before=JSON.stringify(b);
  const gameplay=new W.Mesh(),merged=new W.Mesh();
  if(c.device)V.device(gameplay,c,b.clock);
  V.paint(merged,c,b,{eyesUp:true,deviceMesh:c.device?gameplay.data:undefined});
  assert.equal(JSON.stringify(b),before);
  if(c.device){
   const start=c.deck&&b.upper?V.deck(c).length:0;
   assert.deepEqual(new Float32Array(merged.data.slice(start,start+gameplay.data.length)),new Float32Array(gameplay.data),c.name+' gameplay pose not exact');
  }
  if(j%20===0){
   const exact=new W.Mesh();const oldClock=b.clock;
   V.paint(exact,c,b,{});
   // Even frame timestamps are exactly the same decorative clock.
   const a=new Float32Array(exact.data),d=new Float32Array(merged.data);
   assert.equal(a.length,d.length);
   for(let k=0;k<a.length;k++)assert(Math.abs(a[k]-d[k])<.00001,c.name+' mesh changed');
  }
  frames++;
 }
 if(c.clover){const work=counts[n]-baseline-6;assert(work<=60,c.name+' redundant frame synthesis '+work);calls+=work;}
 else assert.equal(counts[n],pre);
}
const old=global.matchMedia;global.matchMedia=()=>({matches:true});
const c=T.hole(0,3,'club'),b=G.newBall(c),before=counts[0];
for(let n=0;n<90;n++){b.clock=n/24;V.paint(new W.Mesh(),c,b,{eyesUp:true});}
assert.equal(counts[0]-before,1,'reduced-motion decorative pose should be reused');
global.matchMedia=old;
const ui=fs.readFileSync('dist/golf-ui.js','utf8');assert(ui.includes("eyesUp&&golfState==='rolling'?now-golfLastMap>=80"));
const world=fs.readFileSync('dist/golf-world.js','utf8');assert(world.includes('deviceMesh=moving.data;visibility=[visibility,pc.visibilityIndex(deviceMesh)]'));
assert(world.includes('deviceMesh?{...opt,deviceMesh}:opt'));
console.log(frames+' 60Hz gameplay frames, '+calls+' background mesh builds; all 18 hole geometries preserved at the scenic sample clocks, actual devices at exact live time.');

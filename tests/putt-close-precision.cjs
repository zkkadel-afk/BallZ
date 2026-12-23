const assert=require('node:assert/strict'),fs=require('node:fs');
const G=require('../dist/golf-game'),T=require('../dist/golf-tour'),W=require('../dist/golf-world');
require('../dist/golf-track');require('../dist/clover-course-view');
const c=T.hole(0,0,'club');
function shot(distance,power,angle=0){
 const b={x:c.cup.x-distance,y:c.cup.y,vx:0,vy:0};
 const preview=G.preview(b,c,angle,power).at(-1);
 G.putt(b,angle,power);
 for(let i=0;i<1800;i++){
  const result=G.tick(b,c,1/180);
  if(['hole','water','stop'].includes(result)){
   assert(Math.hypot(b.x-preview.x,b.y-preview.y)<.001,'preview and real shot differ');
   return {result,b};
  }
 }
 assert.fail('shot failed to settle');
}
// Enough power matters, but a strong straight shot cannot routinely drop.
// Very close, physically supported balls can still settle naturally.
for(const [d,soft,firm] of [[20,17,25],[25,19,28],[40,24,35],[60,30,40]]){
 assert.equal(shot(d,4).result,'stop');
 assert.equal(shot(d,soft).result,'hole');
 assert.equal(shot(d,firm).result,'stop');
}
assert.equal(shot(110,40).result,'hole');
assert.equal(shot(110,40).b._closePace,1);
assert.equal(shot(25,19).b._closePace<.6,true);
assert.equal(shot(20,6).result,'stop','default low power should need adjustment');
const flat={cup:{x:560,y:210},tour:false};
for(const d of [1,5,12,18,25,40,70,91]){
 const b={x:560-d,y:210};
 assert(W.closeAim(flat,b));
 for(let i=0;i<8;i++){
  const a=i*Math.PI/4,mesh=new W.Mesh();
  const camera={eye:[0,4,6],dir:[0,-.6,-.8],right:[1,0,0],up:[0,.8,-.6],fov:Math.PI/3,canvas:{getBoundingClientRect:()=>({height:720})}};
  W.paintCloseArrow(mesh,camera,[0,.3,0],a,false);
  assert.equal(mesh.data.length,180);
  assert(mesh.data.every(Number.isFinite));
  const project=(x,y,z)=>[x,.8*y-.6*z];
  const points=[];for(let j=0;j<mesh.data.length;j+=10)points.push(project(...mesh.data.slice(j,j+3)));
  const diameter=Math.max(...points.flatMap(p=>points.map(q=>Math.hypot(p[0]-q[0],p[1]-q[1]))));
  assert(diameter>=.64,'minimum arrow size');
 }
}
assert(!W.closeAim(flat,flat.cup));assert(!W.closeAim(flat,{x:460,y:210}));assert(!W.closeAim(flat,{x:540,y:210,upper:true}));
assert(W.shaders.frag.includes('golfDimple(local)'));
assert(!/ballLogo|logoSegment|BALL-Z/.test(W.shaders.frag),'golf ball has no lettering');
for(const file of ['golf-game.js','golf-ui.js','golf-world.js'])assert.equal(fs.readFileSync('dist/'+file,'utf8'),fs.readFileSync('dist/release/worldtour-1/'+file,'utf8'));
console.log('Close putts: insufficient, soft, hot and unchanged approach shots; preview parity; visible close arrow across bearings; ball-local dimples with no lettering.');

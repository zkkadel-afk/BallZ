'use strict';
const {asset,before}=require('./helpers/versioned-assets.cjs');
const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const T=require('../dist/golf-tour'),G=require('../dist/golf-game'),W=require('../dist/golf-world'),A=require('../dist/tour-art');
require('../dist/golf-track');for(const f of ['clover-front','clover-back','motion-front','motion-back','vista','clover-course-view'])require('../dist/'+f);
const C=require('../dist/clover-art');
const ctx=vm.createContext({window:{devicePixelRatio:1},matchMedia:()=>({matches:false})});
for(const f of ['tour-art','putt-camera'])vm.runInContext(fs.readFileSync('dist/'+f+'.js','utf8'),ctx);
const end='this.up=norm(cross(this.right,this.dir));';
vm.runInContext(fs.readFileSync('dist/golf-world.js','utf8').replace(end,end+'return true;'),ctx);
const names=new Set(),colors=new Set(),features=new Set(),regions=new Set();let max=0,frames=0,meshes=0;
const courseState=c=>JSON.stringify({tee:c.tee,cup:c.cup,water:c.water,sand:c.sand,bumpers:c.bumpers,boosts:c.boosts,loop:c.loop,device:c.device,pipe:c.pipes,points:Array.from({length:57},(_,i)=>[c.lane(40+i*10),c.height(40+i*10)])});
for(let w=0;w<5;w++)for(let j=0;j<18;j++){
 const c=T.hole(w,j,'club'),before=courseState(c),a=w?A.profile(c):C.profile(c),{mesh,p}=W.scene(c);
 assert(a&&mesh.artProfile===a,c.name);assert(p.art===1);assert.equal(p.grass,a.grass);
 assert(mesh.data.every(Number.isFinite),c.name+' invalid geometry');assert(mesh.data.length%30===0);
 assert.equal(courseState(c),before,c.name+' altered gameplay geometry');
 max=Math.max(max,mesh.data.length/10);meshes++;
 names.add(c.name);colors.add(a.grass);regions.add(c.theme);
 if(w){
  features.add(a.feature);assert(mesh.artLandmark&&mesh.landmarks>=1);
  const z=mesh.artLandmark.z/.037+210,x=mesh.artLandmark.x/.037+320;
  assert(c.lane(x).lo-z>120,c.name+' landmark too close to lane');
  const m=new Set();for(let i=9;i<mesh.data.length;i+=10)m.add(mesh.data[i]);
  assert(w===4?m.has(7)&&m.has(39):m.has(46)&&(m.has(49)||m.has(45)),c.name+' no custom material')
 }
 for(const difficulty of ['relaxed','club','expert']){
 const c2=T.hole(w,j,difficulty),b=G.newBall(c2),prior=JSON.stringify(b),goal=c2.surface?.target(b)||c2.cup,angle=Math.atan2(goal.y-b.y,goal.x-b.x);
 for(const [width,height] of [[1363,936],[1920,1080],[390,844],[844,390]]){
  const cam=Object.assign(Object.create(ctx.BallZGolfWorld.World.prototype),{course:c2,last:0,gl:{viewport(){}},canvas:{getBoundingClientRect:()=>({width,height})}});
  const pose=ctx.PuttCamera.introPose(c2,width/height);assert(pose&&pose.anchors.length>=4,c.name);
  assert(cam.draw(c2,b,{angle,eyesUp:true,aim:true,fly:1,snap:true},10),c.name);
  const dot=(a,b)=>a.reduce((r,v,i)=>r+v*b[i],0),f=Math.tan(cam.fov/2);
  for(const q of pose.anchors){const v=[(q.x-320)*.037-cam.eye[0],q.h*.037-cam.eye[1],(q.y-210)*.037-cam.eye[2]],z=dot(v,cam.dir);
    assert(z>0,c.name+' anchor behind');assert(Math.abs(dot(v,cam.right)/(z*f*cam.aspect))<=.89,c.name+' horizontal clip');assert(Math.abs(dot(v,cam.up)/(z*f))<=.81,c.name+' vertical clip');}
  for(const fly of [.65,.30,0]){assert(cam.draw(c2,b,{angle,eyesUp:true,aim:true,fly,snap:fly===0},100+(1-fly)*1000));assert([...cam.eye,...cam.look].every(Number.isFinite));frames++}
  let q=cam.projectBall(c2,b);assert(q&&q.x>0&&q.x<width&&q.y>0&&q.y<height,c.name+' ball out of frame');
  assert.equal(JSON.stringify(b),prior);
 }
 }
}
assert.equal(names.size,90);assert.equal(regions.size,5);assert.equal(features.size,72);assert(colors.size>=85);assert(max<270000,max);
for(const f of ['golf-world','golf-track','golf-ui','clover-art','tour-art'])assert.equal(fs.readFileSync('dist/'+f+'.js','utf8'),fs.readFileSync('dist/release/worldtour-1/'+f+'.js','utf8'));
for(const page of ['index.html','putt-club.html']){
 const h=fs.readFileSync('dist/'+page,'utf8');before(h,'tour-art.js','golf-world.js');
}
console.log(meshes+' real 3D scenes · '+features.size+' new landmark identities · '+colors.size+' distinct turf finishes · '+frames+' valid camera transition samples · max '+max+' vertices. All layouts and balls preserved.');

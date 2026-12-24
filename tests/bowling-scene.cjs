const assert=require('node:assert/strict');
const {BallZBowlingScene,sceneMesh,themes,aimPoint,aimPath,bumperMesh,FX,Trail,PARTY_MAX}=require('../dist/bowling/scene.js');
for(const [name,palette] of Object.entries(themes)){
 const mesh=sceneMesh(palette,name);
 const count=mesh.a.length/11;
 assert(Number.isInteger(count)&&count>10000&&count<45000,name+' mesh budget');
 assert(mesh.a.every(Number.isFinite),name+' finite geometry');
 console.log(name+': '+count+' static vertices');
}
const straight=aimPoint(0,0),pocket=aimPoint(0,.004),gutter=aimPoint(0,.04);
assert.equal(straight.x,0);assert.equal(straight.gutter,false);
assert(pocket.x>.06&&pocket.x<.09&&!pocket.gutter);
assert(gutter.gutter&&gutter.cross<17.95);
const s=Object.create(BallZBowlingScene.prototype);
s.camera={eye:[0,.78,-2.1],target:[0,.18,3.8],fov:.70,aspect:1360/936};
assert(Math.abs(s.aimFromViewport(.5,.44))<1e-12);
const left=s.aimFromViewport(.47,.44),right=s.aimFromViewport(.53,.44);
assert(left<0&&right>0&&Math.abs(left+right)<1e-10);
console.log('Bowling scene: bounded distinct geometry, lane-aligned target with gutter warning, symmetric pointer projection.');

// The drawn guide must agree with the authoritative physics, including rebounds.
const {Lane}=require('../dist/bowling/physics.js');
for(const [x,angle] of [[0,.05],[-.2,.09],[.3,-.06],[0,0]]){
 const path=aimPath(x,angle,true),lane=new Lane(),seen=[];
 lane.launch({x,angle,power:66,hook:0,bumpers:true});
 for(let i=0;i<1200&&lane.ball.z<17&&!lane.done;i++){lane.step(1/240);for(const e of lane.drainEvents())if(e.type==='bumper')seen.push(e.z);}
 assert.equal(path.gutter,false);assert(Math.abs(path.x)<=.43);
 const expected=path.bounces.filter(b=>b[1]<17);
 assert.equal(expected.length,seen.length,'bounce count '+x+' '+angle);
 expected.forEach((b,i)=>assert(Math.abs(b[1]-seen[i])<.25,'bounce position'));
}
const drop=aimPath(0,.04),open=aimPath(0,.01);
assert(drop.gutter&&Math.abs(drop.points[1][1]-aimPoint(0,.04).cross)<1e-9);
assert(!open.gutter&&Math.abs(open.x-aimPoint(0,.01).x)<1e-9&&!open.bounces.length);

// Drive the real render loop against counting WebGL and 2D stand-ins.
let draws=0,overflow=0;const now={t:1000};
Object.defineProperty(globalThis,'performance',{value:{now:()=>now.t},configurable:true});
globalThis.BallZLivingBall={hemisphere:()=>[90,200,60],draw(){}};
const gl=new Proxy({},{get:(o,k)=>k==='drawArrays'?()=>{draws++}:k==='getShaderParameter'||k==='getProgramParameter'?()=>true:k==='getAttribLocation'?()=>1:/^[A-Z_0-9]+$/.test(k)?1:()=>({})});
const canvas2=ctx=>({clientWidth:1280,clientHeight:720,width:0,height:0,addEventListener(){},getContext:k=>k==='webgl'?(ctx?null:gl):ctx});
const pinsUp=()=>new Lane().pins,frame=(scene,state)=>{now.t+=16.7;const before=draws;scene.render({dt:.0167,ball:{x:0,z:0,visible:true},pins:pinsUp(),aim:0,position:0,phase:'aim',...state});for(const f of [scene.floorFX,scene.airFX,scene.glowFX,scene.railFX])if(f){if(f.n>=f.max&&f!==scene.railFX)overflow++;for(let i=0;i<f.n*11;i++)if(!Number.isFinite(f.data[i]))throw new Error('non-finite effect vertex');}return draws>before};
const count=(scene,n,state)=>{let k=0;for(let i=0;i<n;i++)if(frame(scene,state))k++;return k};
{
 const scene=new BallZBowlingScene(canvas2());assert(scene.gl,String(scene.error));
 scene.render({});scene.render({phase:'aim',stage:'nonsense',bumperHit:null,celebrate:null,straight:null});
 for(const stage of [undefined,'move','aim','roll']){
  frame(scene,{stage});const drawn=count(scene,60,{stage});
  assert(drawn>=20&&drawn<=31,'guides refresh near 30 fps, got '+drawn);
 }
 frame(scene,{stage:'aim',reduced:true});assert(count(scene,60,{stage:'aim',reduced:true})<=5,'reduced motion keeps the idle skip');
 assert(frame(scene,{stage:'move'})&&frame(scene,{stage:'aim'})&&frame(scene,{stage:'aim',position:.1}),'state changes draw at once');
 // Bumpers animate in, settle back to the cached refresh, then leave completely.
 assert.equal(count(scene,20,{bumpers:true}),20);count(scene,20,{bumpers:true});assert.equal(scene.rise,1);assert(scene.railCount>0);
 assert.equal(scene.railCount,scene.railFX.max);
 count(scene,40,{bumpers:false});assert.equal(scene.rise,0);assert.equal(scene.railCount,0);
 for(const aim of [.05,.24,-.24])for(const bumpers of [true,false])for(const stage of ['aim','roll'])count(scene,4,{stage,aim,bumpers,position:.3});

 // Trail follows the true path; the first pin starts one shake; nothing leaks to the next ball.
 let z=0;for(;z<17.9;z+=.13)frame(scene,{phase:'rolling',ball:{x:z*.01,z,visible:true},straight:.9});
 assert(scene.trail.n>100&&Math.abs(scene.trail.x[scene.trail.n-1]-scene.trail.z[scene.trail.n-1]*.01)<1e-5);
 assert.equal(scene.shake,null);
 const down=pinsUp();down[0].standing=false;frame(scene,{phase:'rolling',pins:down,ball:{x:0,z:18,visible:true}});
 assert(scene.shake>=0);const first=scene.shake;down[1].standing=false;frame(scene,{phase:'rolling',pins:down,ball:{x:0,z:18.1,visible:true}});assert(scene.shake>first,'one shake per shot');
 const gone={phase:'result',pins:down,ball:{x:0,z:20.7,visible:false}};
 for(const kind of ['strike','spare','nice'])for(let age=0;age<2.4;age+=.1)frame(scene,{...gone,celebrate:{kind,age}});
 frame(scene,{...gone,celebrate:{kind:'strike',age:.2},reduced:true});
 frame(scene,{stage:'move'});
 assert.equal(scene.trail.n,0);assert.equal(scene.shake,null);assert.equal(scene.dolly,0);assert.equal(scene.push,0);assert.equal(scene.follow,0);
 // Reduced motion: the camera neither shakes nor dollies.
 frame(scene,{phase:'rolling',pins:down,ball:{x:0,z:18,visible:true},reduced:true});scene.shake=.02;
 for(let i=0;i<200;i++)frame(scene,{...gone,reduced:true,celebrate:{kind:'strike',age:.3}});
 assert.equal(scene.dolly,0);assert(Math.abs(scene.camera.eye[0])<1e-9&&Math.abs(scene.camera.eye[2]-(scene.follow-2.1))<1e-9);
 assert.equal(overflow,0,'effect batches stay inside their fixed budgets');
}
assert(PARTY_MAX<=160);
const rail=new FX(20000);for(const name of Object.keys(themes)){bumperMesh(rail,name,1,{side:1,z:6,age:.05},false);let top=0;for(let i=0;i<rail.n;i++){top=Math.max(top,rail.data[i*11+1]);assert(Math.abs(rail.data[i*11])>.50,'rails stay off the boards');}assert(top<.19,'rails stay lower than the ball');}
const t=new Trail(),good=[0,0,0],bad=[0,0,0];t.add(0,1,1);t.add(0,2,0);t.color(0,good);t.color(1,bad);assert(good[1]>.9&&good[0]<.8&&bad[0]>.95&&bad[1]<.5,'straight is green, drifting is orange');
for(let i=0;i<400;i++)t.add(0,3+i,1);assert(t.n<=180);

{
 let bad2d=0;const ctx=new Proxy({},{get:(o,k)=>/Gradient$/.test(k)?()=>({addColorStop(){}}):k in o?o[k]:(...a)=>{if(a.some(n=>typeof n==='number'&&!Number.isFinite(n)))bad2d++},set:(o,k,v)=>{o[k]=v;return true}});
 const flat=new BallZBowlingScene(canvas2(ctx));assert(flat.ctx&&!flat.gl);
 for(const stage of ['move','aim','roll'])for(const bumpers of [false,true])for(const aim of [0,.06])count(flat,30,{stage,bumpers,aim});
 for(let z=0;z<20;z+=.2)frame(flat,{phase:'rolling',bumpers:true,bumperHit:{side:1,z,age:.1},ball:{x:0,z,visible:true},straight:.4});
 assert(flat.trail.n>50&&bad2d===0);
}
console.log('Bowling scene effects: physics-matched guide, cached idle, bounded batches, clean shot reset, reduced motion and 2D fallback.');

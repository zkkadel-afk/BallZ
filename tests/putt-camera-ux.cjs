const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const T=require('../dist/golf-tour'),G=require('../dist/golf-game');
const ctx=vm.createContext({window:{devicePixelRatio:1},matchMedia:()=>({matches:false})});
const end='this.up=norm(cross(this.right,this.dir));';
vm.runInContext(fs.readFileSync('dist/golf-world.js','utf8').replace(end,end+'return true;'),ctx);
vm.runInContext(fs.readFileSync('dist/putt-camera.js','utf8'),ctx);
let frames=0;
for(let wi=0;wi<5;wi++)for(let hi=0;hi<18;hi++){
 const c=T.hole(wi,hi,'club');
 for(const [width,height] of [[390,844],[844,390],[1363,936],[1920,1080]]){
  const w=Object.assign(Object.create(ctx.BallZGolfWorld.World.prototype),{course:c,last:0,gl:{viewport(){}},canvas:{getBoundingClientRect:()=>({width,height})}});
  const p=G.newBall(c),goal=c.surface?.target(p)||c.cup,angle=Math.atan2(goal.y-p.y,goal.x-p.x);G.putt(p,angle,78);
  let result;
  for(let i=0;i<220;i++){
   result=i?G.tick(p,c,1/60):'roll';const before=JSON.stringify(p);
   assert(w.draw(c,p,{angle,rolling:true,aim:false,camera:'pov',snap:i===0},i*1000/60+1));
   assert.equal(JSON.stringify(p),before);
   assert([...w.eye,...w.look,...w.dir].every(Number.isFinite));
   const project=w.projectBall(c,p);assert(project&&Number.isFinite(project.x)&&Number.isFinite(project.y),c.name);
   assert(project.x>=width*.08&&project.x<=width*.92&&project.y>=height*.08&&project.y<=height*.85,c.name+' ball outside useful framing '+JSON.stringify(project));
   frames++;
   if(['hole','stop','water'].includes(result))break;
  }
  const before=JSON.stringify(p);w.draw(c,p,{angle,aim:true,rolling:false},w.last+16.67);assert.equal(JSON.stringify(p),before);
 }
}
// At a real portal exit, even a 90ms rendering interval must keep the
// ball framed. A manual overview-to-shot transition is also tested.
for(const [h,pipe] of [[7,0],[9,0],[15,0],[17,1],[18,0]]){
 const c=T.hole(0,h-1,'club'),p=G.newBall(c),entrance=c.pipes[pipe],angle=Math.atan2(entrance.y-p.y,entrance.x-p.x);
 const w=Object.assign(Object.create(ctx.BallZGolfWorld.World.prototype),{course:c,last:0,gl:{viewport(){}},canvas:{getBoundingClientRect:()=>({width:320,height:740})}});
 w.draw(c,p,{angle,aim:true,camera:'overview',snap:true},100);
 G.putt(p,angle,70);
 let crossed=false;
 for(let i=0;i<180;i++){
  const res=G.tick(p,c,.09);w.draw(c,p,{angle,rolling:true,camera:'pov'},190+i*90);
  const q=w.projectBall(c,p);assert(q&&q.x>=0&&q.x<=320&&q.y>=0&&q.y<=740,c.name+' lost ball on portal path');
  if(p.routeFeature)crossed=true;
  if(['hole','stop','water'].includes(res))break;
 }
 assert(crossed,c.name+' did not traverse portal');
}
ctx.matchMedia=()=>({matches:true});
const c=T.hole(0,0,'club'),b=G.newBall(c);G.putt(b,0,83);
const w={angle:0};
for(let i=0;i<60;i++){const p=ctx.PuttCamera.plan(w,c,b,{rolling:true},.016,0,0);assert.equal(p.glide,0);assert.equal(p.heading,p.bearing)}
console.log(frames,'native renderer camera frames; no live-ball mutation; reduced-motion arc/glide disabled.');

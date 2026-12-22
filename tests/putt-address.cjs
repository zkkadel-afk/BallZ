const fs=require('fs'),vm=require('vm'),assert=require('node:assert/strict');
const tour=require('../dist/golf-tour.js');require('../dist/golf-track.js');const G=require('../dist/golf-game.js'),ctx={window:{devicePixelRatio:1}};
const end='this.up=norm(cross(this.right,this.dir));'; const src=fs.readFileSync('dist/golf-world.js','utf8');
vm.runInNewContext(src.replace(end,end+'return true;'),ctx);
let frames=0, maxY={};
for(const [width,height] of [[390,844],[844,390],[1363,936],[1920,1080]]){
 const k=width+'x'+height;let max=0,min=1;
 for(let wi=0;wi<5;wi++)for(let hi=0;hi<18;hi++){
  const course=tour.hole(wi,hi,'club');
  for(const b of [G.newBall(course),{x:course.cup.x-40,y:course.cup.y,vx:0,vy:0}]){
   const cam=Object.assign(Object.create(ctx.BallZGolfWorld.World.prototype),{course,last:0,gl:{viewport(){}},canvas:{getBoundingClientRect:()=>({width,height})}});
   cam.draw(course,b,{aim:true,angle:Math.atan2(course.cup.y-b.y,course.cup.x-b.x),snap:true},33);
   const p=cam.projectBall(course,b);assert(p&&p.x>=0&&p.x<=width&&p.y>=0&&p.y<=height);
   frames++;max=Math.max(max,p.y/height);min=Math.min(min,p.y/height);
  }
 } maxY[k]=[+min.toFixed(3),+max.toFixed(3)];
}
console.log(frames,'finite projected address positions; relative vertical ranges',maxY);

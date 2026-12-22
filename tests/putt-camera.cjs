// Run the renderer through camera setup only. No GPU required.
const fs=require('fs'),vm=require('vm'),assert=require('node:assert/strict');
const tour=require('../dist/golf-tour.js');require('../dist/golf-track.js');
const G=require('../dist/golf-game.js'),ctx={window:{devicePixelRatio:1}};
const end='this.up=norm(cross(this.right,this.dir));';
const src=fs.readFileSync('dist/golf-world.js','utf8');
assert(src.includes(end));vm.runInNewContext(src.replace(end,end+'return true;'),ctx);
let count=0;
for(let i=0;i<90;i++)for(const width of [390,1440]){
 const course=tour.hole(Math.floor(i/18),i%18,'club'),b=G.newBall(course);
 const cam=Object.assign(Object.create(ctx.BallZGolfWorld.World.prototype),{course,last:0,gl:{viewport(){}},canvas:{getBoundingClientRect:()=>({width,height:840})}});
 function frame(opt){cam.draw(course,b,opt,cam.last+33);assert([...cam.eye,...cam.look,...cam.dir].every(Number.isFinite));count++}
 for(let k=52;k>=0;k--)frame({fly:k/52});
 b.vx=400;frame({rolling:true});
 if(course.loop)for(let t=0;t<=1;t+=.125){Object.assign(b,course.loopPoint(t),{loopT:t});frame({rolling:true})}
 Object.assign(b,{x:course.cup.x,y:course.cup.y,vx:12,loopT:null,h:undefined});frame({rolling:true});frame({camera:'overview'});
}
console.log(count,'finite camera frames');

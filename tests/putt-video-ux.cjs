// Rendering only: exact static geometry and dynamic gate mesh visibility.
const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const T=require('../dist/golf-tour.js');require('../dist/golf-track.js');const G=require('../dist/golf-game.js'),W=require('../dist/golf-world.js');
for(const f of ['clover-front','clover-back','motion-front','motion-back','vista','clover-course-view','putt-camera'])require('../dist/'+f+'.js');
const P=global.PuttCamera,wall=new W.Mesh();wall.box(0,0,0,.25,1.2,4,'#eeeeee',0);
const idx=P.visibilityIndex(wall.data),eye=[-3,1,0],ball=[1,.3,0],look=[2,.3,0];
assert(P.obstructed(idx,eye,ball));assert(!P.obstructed(idx,[-3,7,0],ball));
const corrected=P.clearView(idx,eye,look,ball);assert(!corrected.blocked);assert(!P.obstructed(idx,corrected.eye,ball));
const end='this.up=norm(cross(this.right,this.dir));';
const ctx=vm.createContext({window:{devicePixelRatio:1},PuttCamera:P,CloverCourseView:global.CloverCourseView});
vm.runInContext(fs.readFileSync('dist/golf-world.js','utf8').replace(end,end+'return true;'),ctx);
let frames=0,markers=0,clear=0,blockedCandidates=0;
for(const i of [0,1,2,3,4,10,12,15]){
 const c=T.hole(0,i,'club'),base=G.newBall(c),mesh=W.scene(c).mesh,
     vis=P.visibilityIndex(new Float32Array(mesh.data));
 for(const [width,height] of [[1280,740],[390,844]]){
  const camera=Object.assign(Object.create(ctx.BallZGolfWorld.World.prototype),{course:c,last:0,gl:{viewport(){}},visibilityIndex:vis,canvas:{getBoundingClientRect:()=>({width,height})}});
  const b={...base},goal=c.surface?.target(b)||c.cup,a=Math.atan2(goal.y-b.y,goal.x-b.x);
  G.putt(b,a,78);
  for(let k=0;k<140;k++){
   const res=k?G.tick(b,c,1/60):'roll',before=JSON.stringify(b);
   assert(camera.draw(c,b,{rolling:true,camera:'pov',angle:a,snap:k===0},1+k*1000/60));
   assert.equal(JSON.stringify(b),before);
   const p=camera.projectBall(c,b);assert(p&&p.x>=0&&p.x<=width&&p.y>=0&&p.y<=height,c.name);
   if(camera.ballObscured)markers++;else clear++;
   frames++;
   if(['hole','stop','water'].includes(res))break;
  }
 }
}
assert(clear>frames*.8);
const source=fs.readFileSync('dist/golf-ui.js','utf8');assert(source.includes('golfDifficulty!==\'expert\''));assert(source.includes('GOLF_TWIST_SCALE=.90'));
console.log({frames,clear,markers,blockedWall:true,physicsMutation:false});

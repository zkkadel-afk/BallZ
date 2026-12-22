// Clover's 18 story compositions, camera transition and immediate address.
// Tests projection math without requiring WebGL or a physical controller.
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const T=require('../dist/golf-tour'),G=require('../dist/golf-game');
const ctx=vm.createContext({window:{devicePixelRatio:1},matchMedia:()=>({matches:false})});
const end='this.up=norm(cross(this.right,this.dir));';
vm.runInContext(fs.readFileSync('dist/golf-world.js','utf8').replace(end,end+'return true;'),ctx);
vm.runInContext(fs.readFileSync('dist/putt-camera.js','utf8'),ctx);
const C=ctx.PuttCamera;
const dot=(a,b)=>a.reduce((s,v,k)=>s+v*b[k],0);
let frames=0,compositions=0;
for(let h=0;h<18;h++)for(const difficulty of ['relaxed','club','expert']){
 const c=T.hole(0,h,difficulty),b=G.newBall(c),before=JSON.stringify(b),route=C.story(c);
 assert.equal(route.hole,h+1,c.name);assert(route.anchors.length>=4,c.name);
 const tags=route.anchors.map(p=>p.tag);
 assert(tags.includes('cup')&&tags.includes('flag'));
 for(const p of c.pipes||[]){
  assert(route.anchors.some(q=>q.tag==='entrance'&&q.x===p.x&&q.y===p.y));
  assert(route.anchors.some(q=>q.tag==='exit'&&q.x===p.ex&&q.y===p.ey));
 }
 if(c.deck)assert(tags.includes('opening')&&tags.includes('edge')&&tags.includes('upper tee'));
 if(c.loop)assert(tags.includes('loop base')&&tags.includes('loop crown'));
 if(c.bridge)assert(tags.includes('bridge entry')&&tags.includes('bridge exit'));
 if(c.water?.length)assert.equal(tags.filter(t=>t==='bank').length,c.water.length*4);
 if(h===10)assert.equal(tags.filter(t=>t==='oak flank').length,2);
 if(h===4||h===12)assert(tags.filter(t=>t==='track').length>=5);
 const goal=c.surface?.target(b)||c.cup,angle=Math.atan2(goal.y-b.y,goal.x-b.x);
 for(const [width,height] of [[390,844],[1363,936],[1920,1080],[844,390]]){
  const w=Object.assign(Object.create(ctx.BallZGolfWorld.World.prototype),{course:c,last:0,gl:{viewport(){}},canvas:{getBoundingClientRect:()=>({width,height})}});
  assert(w.draw(c,b,{angle,eyesUp:true,aim:true,fly:1,snap:true},10));
  const pose=C.introPose(c,width/height);
  assert([...pose.eye,...pose.look].every(Number.isFinite));
  for(const p of pose.anchors){
   const v=[(p.x-320)*.037-w.eye[0],p.h*.037-w.eye[1],(p.y-210)*.037-w.eye[2]],z=dot(v,w.dir),f=Math.tan(w.fov/2);
   assert(z>2,c.name);assert(Math.abs(dot(v,w.right)/(z*f*w.aspect))<=.79,c.name+' clipped horizontally');assert(Math.abs(dot(v,w.up)/(z*f))<=.62,c.name+' clipped vertically');
  }
  compositions++;
  for(let i=1;i<=84;i++){
   assert(w.draw(c,b,{angle,eyesUp:true,aim:true,fly:1-i/84},10+i*1000/60));
   assert([...w.eye,...w.look,...w.dir].every(Number.isFinite),c.name);frames++;
  }
  // Abrupt motion while the opening view is active must show the exact
  // live aim directly on the next frame, not await the flyover timer.
  w.draw(c,b,{angle,eyesUp:true,aim:true,fly:1,snap:true},1420);
  w.draw(c,b,{angle:angle+.2,eyesUp:true,aim:true,fly:0,snap:true},1436);
  assert(Math.abs(w.angle-(angle+.2))<1e-8);
  const q=w.projectBall(c,b);assert(q&&q.x>0&&q.x<width&&q.y>0&&q.y<height,c.name);
  assert.equal(JSON.stringify(b),before,c.name);
 }
}
for(let i=1;i<5;i++)assert(C.introPose(T.hole(i,0,'club'),1.78));
const ui=fs.readFileSync('dist/golf-ui.js','utf8');
assert(ui.includes('if(firstStory){golfIntroPresented=true;golfIntroAt=performance.now();}'));
assert(ui.includes('golfIntroSnap=immediate&&golfPhysical'));
assert(ui.includes('golfSkipIntro(true);if(signal.events'));
console.log(compositions+' framing compositions, '+frames+' transition frames; all 18 Clover holes, all difficulties, four screen ratios, immediate address, no ball mutation.');

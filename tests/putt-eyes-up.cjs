// Clover-only, presentation-only strength and close-putt framing. No device or GPU required.
const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const G=require('../dist/golf-game'),T=require('../dist/golf-tour'),W=require('../dist/golf-world');
require('../dist/golf-track');
for(const file of ['clover-front','clover-back','motion-front','motion-back','vista','clover-course-view','putt-camera'])require('../dist/'+file);
const C=global.PuttCamera;
assert.equal(W.strengthFraction(4),0);assert.equal(W.strengthFraction(100),1);
for(let p=5;p<=100;p++)assert(W.strengthFraction(p)>W.strengthFraction(p-1));
let gauges=0;
for(let h=0;h<18;h++){
 const c=T.hole(0,h,'club'),b=G.newBall(c),before=JSON.stringify(b);
 for(let a=0;a<Math.PI*2;a+=Math.PI/12){
  const guide=W.aimGuideShape(c,b,a,100);
  let prior=-1,reach=null;
  for(const p of [4,5,10,20,30,50,75,100]){
   const s=W.strengthGuideShape(c,b,a,100,p);
   if(!s)continue;
   assert(guide);assert(s.reach<=guide.reach+.001);assert(s.fill>=s.start&&s.fill<=s.reach);
   assert(s.fill>prior);assert(reach==null||s.reach===reach);
   prior=s.fill;reach=s.reach;
   for(let l=s.start;l<=s.reach+.001;l+=.8){
    const q=s.point(l,0);
    for(const o of [...(c.bumpers||[]),...(c.pipes||[])])assert(Math.hypot(q[0]-o.x,q[1]-o.y)>=o.r+2-.001);
   }
   gauges++;
  }
 }
 assert.equal(JSON.stringify(b),before,c.name);
}
assert(gauges>1000);
const flat={cup:{x:560,y:210},tour:false,bumpers:[{x:125,y:210,r:9}],pipes:[]},ball={x:100,y:210};
const blocked=W.strengthGuideShape(flat,ball,0,100,100);
assert(blocked&&blocked.reach<14,'strength must terminate before obstacle');
const hazard={...flat,bumpers:[],water:[{x:125,y:210,rx:9,ry:12}]};
assert(W.strengthGuideShape(hazard,ball,0,100,100).reach<16);
const reference=W.strengthGuideShape({...flat,bumpers:[]},ball,0,100,55,25);
assert(reference.mark>reference.start&&reference.mark<reference.fill);
assert.equal(W.strengthGuideShape({...flat,bumpers:[]},ball,0,100,55).mark,null);
const context=vm.createContext({window:{devicePixelRatio:1},PuttCamera:C,CloverCourseView:global.CloverCourseView});
const end='this.up=norm(cross(this.right,this.dir));';
vm.runInContext(fs.readFileSync('dist/golf-world.js','utf8').replace(end,end+'return true;'),context);
let views=0;
for(let h=0;h<18;h++){
 const c=T.hole(0,h,'club');
 for(const d of [14,25,48,72]){
  let b={x:c.cup.x-d,y:c.cup.y,vx:0,vy:0};
  if(c.surface){
   const station=c.surface.pin-d,p=c.surface.point(station,0);
   b={x:p.x,y:p.y,h:p.h,station,vx:0,vy:0};
  }
  const a=Math.atan2(c.cup.y-b.y,c.cup.x-b.x),opt={eyesUp:true,aim:true,angle:a,camera:'pov',snap:true};
  const before=JSON.stringify(b);
  if(C.addressLens(c,b,opt,a)>0){
   assert.equal(C.addressLens(c,b,{...opt,eyesUp:false},a),0);
   assert.equal(C.addressLens(c,b,opt,a+Math.PI),0);
   for(const [width,height] of [[1920,1080],[1363,936],[390,844],[844,390]]){
    const cam=Object.assign(Object.create(context.BallZGolfWorld.World.prototype),{course:c,last:0,gl:{viewport(){}},canvas:{getBoundingClientRect:()=>({width,height})}});
    assert(cam.draw(c,b,opt,33));
    for(const point of [b,{...c.cup,h:c.surface?.point(c.surface.pin,0).h}]){
     const q=cam.projectBall(c,point);
     assert(q&&q.x>=0&&q.x<=width&&q.y>=0&&q.y<height*.86,c.name+' near-cup framing '+JSON.stringify(q));
    }
    views++;
   }
  }
  assert.equal(JSON.stringify(b),before);
 }
}
assert(views>200);
const ui=fs.readFileSync('dist/golf-ui.js','utf8');
assert(ui.includes('eyesUp=!cover&&golfPhysical'));
assert(ui.includes('charge:eyesUp&&aim&&powerState?golfPower:undefined'));
assert.equal(ui,fs.readFileSync('dist/release/worldtour-1/golf-ui.js','utf8'));
assert.equal(fs.readFileSync('dist/golf-world.js','utf8'),fs.readFileSync('dist/release/worldtour-1/golf-world.js','utf8'));
console.log({gauges,views,scope:'Clover 18 holes',physicsMutation:false});

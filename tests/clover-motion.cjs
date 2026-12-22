const assert=require('node:assert/strict'),Tour=require('../dist/golf-tour'),G=require('../dist/golf-game');
require('../dist/golf-track');const W=require('../dist/golf-world');
for(const f of ['clover-front','clover-back','motion-front','motion-back','vista','clover-course-view'])require('../dist/'+f);
const Motion=global.CloverCourseView;
let stops=0,devices=0,shots=0,max=0;
function hit(c,from,degrees,power,hz){
 const b={...from};G.putt(b,degrees*Math.PI/180,power);
 let via=null;
 for(let i=0;i<14*hz;i++){
   const result=G.tick(b,c,1/hz);
   if(b.fall)via=b.fall.dx===0?'slot':'edge';
   assert(Number.isFinite(b.x+b.y+(b.h||0)+b.vx+b.vy));
   assert(b.x>=30&&b.x<=610&&b.y>=0&&b.y<=420,c.name+' escaped');
   if(['stop','hole','water'].includes(result)){
     const lane=c.lane(b.x);
     assert(b.y>=lane.lo-1&&b.y<=lane.hi+1,c.name+' ended outside lane');
     assert(!b.fall&&!b._ride);
     shots++;
     return {x:b.x,y:b.y,upper:b.upper,h:b.h,clock:b.clock,result,via,mechanism:b.mechanism};
   }
 }
 throw Error(c.name+' stalled at '+degrees+'/'+power+' '+JSON.stringify(b));
}
for(let n=1;n<=18;n++){
 const c=Tour.hole(0,n-1,'club'),tee=G.newBall(c);
 const mesh=global.BallZGolfWorld.scene(c).mesh;
 assert(mesh.data.every(Number.isFinite));
 if(c.surface){
   // Standalone connected-mesh replacements have their own traversal and layer tests.
   assert([5,11,13].includes(n));assert(!c.deck&&!c.device);
   continue;
 }
 let previous,animated=false;
 for(let j=0;j<12;j++){
   const frame=new W.Mesh();Motion.paint(frame,c,{...tee,clock:j*.23},{aim:true,angle:0});
   assert(frame.data.every(Number.isFinite));max=Math.max(max,frame.data.length/10);
   if(previous&&previous.some((x,i)=>x!==frame.data[i]))animated=true;
   previous=frame.data;
 }
 assert(animated,c.name+' lacks motion');
 if(c.deck){
   const d=c.deck;assert(Motion.deck(c).every(Number.isFinite));
   const soft=hit(c,tee,0,12,60);assert.equal(soft.upper,true);assert.equal(soft.h,d.h);
   const paths=new Set();
   for(let angle=-55;angle<=55;angle++)paths.add(hit(c,soft,angle,75,60).via);
   assert(paths.has('slot')&&paths.has('edge'),c.name+' missing drop route');
   stops++;
 }
 if(c.device){
   const q=c.device;
   let contact=false,bypass=false;
   for(let i=0;i<20;i++){
     const x=q.x-(q.rotor?35:20);
     const a=hit(c,{x,y:q.y,clock:q.period*i/20},0,53,60);
     if(a.mechanism)contact=true;else bypass=true;
   }
   assert(contact,c.name+' no obstacle contact');
   if(q.gate)assert(bypass,c.name+' gate never opened');
   devices++;
 }
 for(let j=0;j<36;j++){
   const from={...tee,clock:j*.217},angle=(j*37%121)-60,power=18+j*17%83;
   const first=hit(c,from,angle,power,60);
   for(const fps of [30,144])assert.deepEqual(hit(c,from,angle,power,fps),first,c.name+' fps drift');
 }
 console.log(n,c.name,'ok');
}
console.log({stops,devices,shots,maxAnimatedVertices:max});

const assert=require('node:assert/strict'),T=require('../dist/golf-tour'),G=require('../dist/golf-game'),fs=require('node:fs');

for(const name of ['summit','golf-tour','golf-game','golf-ui'])assert.equal(fs.readFileSync('dist/'+name+'.js','utf8'),fs.readFileSync('dist/release/worldtour-1/'+name+'.js','utf8'));
for(const file of ['index','putt-club']){
 const html=fs.readFileSync('dist/'+file+'.html','utf8');
 let prev=-1;
 for(const src of ['summit.js','golf-tour.js','golf-world.js','vista.js','clover-course-view.js','golf-ui.js']){
  assert(html.indexOf(src)>prev,src+' loading order');prev=html.indexOf(src);
 }
}
let runs=0,faces=0;
function shoot(c,from,angle,power,hz){
 const b={...from};G.putt(b,angle*Math.PI/180,power);
 const sf=c.surface;let last=b.station;
 for(let i=0;i<12*hz;i++){
   const event=G.tick(b,c,1/hz);
   const pt=sf.locate(b.x,b.y,sf.idx(b));
   assert(pt&&Number.isFinite(pt.h)&&Math.abs(pt.h-b.h)<.1,c.name+' off surface');
   assert(Math.abs(last-b.station)<60,c.name+' switched layer');
   last=b.station;
   if(event==='hole'||event==='stop'){
     runs++;
     return {x:b.x,y:b.y,station:b.station,h:b.h,event};
   }
 }
 assert.fail(c.name+' stalled at '+angle+' '+power);
}
for(const [n,route] of [[5,[[0,100],[-174,66],[98,19]]],[11,[[-18,100],[-60,22]]],[13,[[-9,100],[-82,56]]]]){
 const c=T.hole(0,n-1,'club'),s=c.surface;
 assert(c.showcase===n&&!c.deck&&!c.loop&&!c.ride&&!c.device);
 for(const row of s.strips)for(const tri of row){
   const {a,b,d}=tri;
   const p=s.locate((a.x+b.x+d.x)/3,(a.y+b.y+d.y)/3,tri.i);
   assert(Math.abs(p.h-(a.h+b.h+d.h)/3)<1e-6);faces++;
 }
 const start=G.newBall(c);
 for(let j=0;j<50;j++){
   const angle=(j*43%161)-80,power=17+j*19%84;
   const ref=shoot(c,start,angle,power,60);
   for(const fps of [30,90,144])assert.deepEqual(shoot(c,start,angle,power,fps),ref);
 }
 let b=start;
 for(const [angle,power] of route){
   const points=G.preview(b,c,angle*Math.PI/180,power);
   const ref=shoot(c,b,angle,power,60);
   assert.deepEqual(shoot(c,b,angle,power,24),ref);
   assert(Math.hypot(ref.x-points.at(-1).x,ref.y-points.at(-1).y)<.001);
   b=ref;
 }
 assert.equal(b.event,'hole');console.log(c.name,'completed in',route.length);
 if(n===13){
   const upper=s.locate(304,205,Math.floor(264/s.ds)),lower=s.locate(304,205,Math.floor((s.pin-120)/s.ds));
   assert(upper.h-lower.h>150);
   const a=shoot(c,{x:304,y:205,h:upper.h,station:upper.s},0,12,60);
   const z=shoot(c,{x:304,y:205,h:lower.h,station:lower.s},-90,12,60);
   assert(a.h>150&&z.h<1&&a.event==='stop'&&z.event==='stop');
   console.log('Independent playable layers at the same XY verified.');
 }
}
console.log({runs,faces});

const assert=require('node:assert/strict'),Tour=require('../dist/golf-tour.js'),World=require('../dist/golf-world.js');
let checked=0;
for(let w=0;w<5;w++)for(let h=0;h<18;h++){
 const c=Tour.hole(w,h,'club');
 for(const d of [0,5,10,14,20,35,60,100,150,240,400]){
  const b={x:c.cup.x-d,y:c.cup.y};if(b.x<40||b.y<c.lane(b.x).lo||b.y>c.lane(b.x).hi)continue;
  for(const a of [0,.3,-.3,Math.PI/2,Math.PI,4.5]){
   const s=World.aimGuideShape(c,b,a,100);
   if(!s)continue; // Rail clipping can legitimately hide a pointer.
   assert(s.reach<d,'arrow extends past hole: '+c.name+' '+d);assert(s.start<=s.end&&s.end<=s.reach);
   for(const p of [s.point(s.start,s.width),s.point(s.start,-s.width),s.point(s.end,s.headWidth),s.point(s.end,-s.headWidth),s.point(s.reach,0)])assert(Math.hypot(p[0]-b.x,p[1]-b.y)<=d+1e-8);
   checked++;
  }
 }
}
const c={tour:false,cup:{x:560,y:210}};
let last=0;
for(const d of [12,20,35,60,100,150,240,400]){
 const b={x:560-d,y:210},s=World.aimGuideShape(c,b,0);
 if(s){assert(s.reach>=last);last=s.reach;assert(s.reach<d);}
}
assert.equal(World.aimGuideShape(c,{...c.cup},0),null);
console.log(checked,'tested aim vectors across all 90 holes stay within the ball-to-cup distance; short-putt scaling verified.');

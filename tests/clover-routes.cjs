const assert=require('node:assert/strict'),T=require('../dist/golf-tour'),G=require('../dist/golf-game');
const course=n=>T.hole(0,n-1,'club');
function roll(c,angle,power,fps=60,from=c.tee){
 const b={...from};G.putt(b,angle,power);let ride=null;
 for(let i=0;i<fps*14;i++){
  const event=G.tick(b,c,1/fps);
  if(b._ride)ride=b._ride.p||'jump';
  assert([b.x,b.y,b.vx,b.vy].every(Number.isFinite));
  if(!b._ride){const l=c.lane(b.x);assert(b.y>=l.lo&&b.y<=l.hi&&b.x>=40&&b.x<=600,c.name+' outside course')}
  if(['hole','water','stop'].includes(event))return {x:b.x,y:b.y,ride,event};
 }
 throw Error('shot timed out '+c.name);
}
for(let n=1;n<=18;n++){
 const c=course(n);
 for(const p of c.pipes){
   for(const [x,y] of [[p.x,p.y],[p.ex,p.ey]]){
     const l=c.lane(x);assert(y>l.lo+p.r&&y<l.hi-p.r,'rim clearance '+c.name);
     assert(c.bumpers.every(q=>Math.hypot(q.x-x,q.y-y)>p.r+q.r),'bumper clearance '+c.name);
   }
   const aim=Math.atan2(p.y-c.tee.y,p.x-c.tee.x);
   const results=[];
   for(const power of [55,70,85]){
     const a=roll(c,aim,power);assert.equal(a.ride,p,c.name+' pipe blocked');
     for(const hz of [30,90,144])assert.deepEqual(roll(c,aim,power,hz),a);
     results.push(a);
   }
   assert(Math.hypot(results[0].x-results[2].x,results[0].y-results[2].y)>1,'speed matters');
   console.log(c.name,p.color,'exit reachable, stable, speed dependent');
 }
 if(c.pipes.length){
  let bypass=false;
  for(let deg=-40;deg<=40&&!bypass;deg+=2)for(const power of [78,94,100]){
    const r=roll(c,deg*Math.PI/180,power);
    if(!r.ride&&r.x>c.pipes[0].ex-20&&r.event!=='water')bypass=true;
  }
  assert(bypass,'no surface route '+c.name);
 }
}
const jump=course(14);assert.equal(roll(jump,0,85).ride,'jump');assert.equal(roll(jump,0,85).event!=='water',true);
assert.equal(roll(jump,0,60).event,'water');
console.log('Portal alternatives and jump checks passed');

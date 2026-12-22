/* Learning curve and route rewards are course-specific and deterministic. */
const assert=require('node:assert/strict'),T=require('../dist/golf-tour'),G=require('../dist/golf-game');
const gateHoles=[1,3,8,18];let windows=[];
for(const d of ['relaxed','club','expert']){
 let lastEarly=1;
 for(const h of gateHoles){
  const c=T.hole(0,h-1,d),q=c.device,steps=2400;
  let open=0,run=0,longest=0;
  for(let j=0;j<steps*2;j++){
   const t=j*q.period/steps,pose=c.pose(t);
   assert.equal(pose.open,pose.lift>=16);assert(pose.lift>=0&&pose.lift<=39);
   if(j<steps&&pose.open)open++;
   run=pose.open?0:run+1;longest=Math.max(run,longest);
   assert(Math.abs(pose.lift-c.pose(t+q.period).lift)<1e-8);
  }
  const share=open/steps,closed=longest*q.period/steps;
  assert(Math.abs(share-q.openShare)<.002);
  assert(share<=lastEarly+.003);lastEarly=share;
  if(d!=='expert'&&h===1)assert(closed<1.05);
  const l=c.lane(q.x);
  assert(Math.max(q.y-q.reach-l.lo,l.hi-q.y-q.reach)>=2*G.R+5,'No bypass for '+c.name);
  windows.push({difficulty:d,hole:h,open:Math.round(share*100),closed:+closed.toFixed(2)});
 }
}
const d2=T.hole(0,1,'club'),d10=T.hole(0,9,'club'),expert=T.hole(0,1,'expert');
assert(d2.deck.r>d10.deck.r&&d2.deck.r>expert.deck.r);
assert(d2.deck.y-d2.deck.r>d2.deck.center(d2.deck.slot)-d2.deck.half(d2.deck.slot));
assert(d2.deck.y+d2.deck.r<d2.deck.center(d2.deck.slot)+d2.deck.half(d2.deck.slot));
function shot(c,angle,power,from=c.tee){
 const b={...from};G.putt(b,angle,power);
 for(let i=0;i<14*60;i++){const res=G.tick(b,c,1/60);if(['stop','water','hole'].includes(res))return {b,res};}
 throw Error(c.name+' timed out');
}
let count=0;
for(const n of [7,9,15,17,18]){
 const c=T.hole(0,n-1,'club');
 for(const p of c.pipes){
  const angle=Math.atan2(p.y-c.tee.y,p.x-c.tee.x),{b,res}=shot(c,angle,70);
  assert.notEqual(res,'water');assert.equal(b.routeFeature,n===7?'Wishing well':'Pipe shortcut');count++;
  G.putt(b,0,10);assert.equal(b.routeFeature,null);
 }
}
const jump=T.hole(0,13,'club'),clear=shot(jump,0,85);assert.notEqual(clear.res,'water');assert.equal(clear.b.routeFeature,'Pond jump');
const fail=shot(jump,0,60);assert.equal(fail.res,'water');
const upper=shot(d2,0,100);assert.equal(upper.b.upper,false);assert.equal(upper.b.routeFeature,'Upper green drop');
console.log('All six portal rewards, actual jump and upper green exit recorded on live physics; replay/preview state remains local.');
console.table(windows);

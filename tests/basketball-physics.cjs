const assert=require('node:assert/strict');
const P=require('../dist/basketball/physics.js');
for(const d of P.DISTANCES){
 const p=P.idealPower(d),s=P.shot(0,p,d);
 assert(s.make&&s.swish&&s.error<1e-8);
 assert.equal(s.points,d>=5.65?3:2);
 const ball=P.ballAt(s,s.rimTime);assert(Math.abs(ball.x)<1e-7&&Math.abs(ball.y-P.RIM_Y)<1e-7&&Math.abs(ball.z-d)<1e-7);
 assert(P.ballAt(s,s.rimTime+.25).y<P.RIM_Y);
 const band=P.powerBand(d);assert(band.min<p&&band.max>p&&band.max-band.min>.20);
 assert(P.shot(0,band.min,d).make&&P.shot(0,band.max,d).make);
 assert(!P.shot(1,p,d).make&&!P.shot(-1,p,d).make,'hard lean must miss');
 assert(!P.shot(0,.15,d).make&&!P.shot(0,.99,d).make,'meter extremes must miss');
}
for(let t=0;t<12;t+=.01){const x=P.meter(t);assert(x>=.1499&&x<=.99001)}
assert(Math.abs(P.meter(1)-P.meter(3.65))<1e-9);
const s=P.shot(0,.6,4.2),f=P.shot(0,0,4.2),r=P.scoreRound([s,s,f,s]);
assert.deepEqual([r.score,r.made,r.attempts,r.bestStreak,r.streak],[6,3,4,2,1]);
console.log('Hoop Club physics: exact ballistic center shots, rim tolerance and timing bands, misses, shot heights, 3-point range, score/streak purity.');

for(const {distance:d,targetX} of P.SHOT_SPOTS){
 const aim=P.idealAim(d,targetX),power=P.idealPower(d),s=P.shot(aim,power,d,'club',targetX);
 assert(s.make&&s.swish&&s.error<1e-8);const at=P.ballAt(s,s.rimTime);assert(Math.abs(at.x-targetX)<1e-7&&Math.abs(at.z-d)<1e-7);
 const band=P.aimBand(d,targetX);assert(band.min<=aim&&band.max>=aim);
 const p=P.powerBand(d,'club',aim,targetX);assert(p.possible&&p.min<power&&p.max>power);
 assert(P.shot(aim,p.min,d,'club',targetX).make&&P.shot(aim,p.max,d,'club',targetX).make);
 if(targetX){assert(!P.shot(0,power,d,'club',targetX).make);assert(!P.powerBand(d,'club',0,targetX).possible);}
}
console.log('Varied court locations: exact scoped hoop position, real aim bands, honest power bands, virtual net entry and center-only misses verified.');

let shortest=Infinity;
for(const {distance:d,targetX} of P.SHOT_SPOTS){
 const b=P.aimBand(d,targetX);
 for(let i=0;i<=50;i++){
  const a=b.min+(b.max-b.min)*i/50,p=P.powerBand(d,'club',a,targetX);
  const seconds=(p.max-p.min)*2.65/1.68;
  assert(p.possible&&seconds>=.25,'every green aim must offer at least 250ms of shooting time');shortest=Math.min(shortest,seconds);
 }
}
console.log('Every green aim across five shot spots (255 samples) has at least '+Math.round(shortest*1000)+'ms of usable power time.');

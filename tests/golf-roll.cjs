const assert=require('node:assert/strict'),Roll=require('../dist/golf-roll.js'),G=require('../dist/golf-game.js');
const r=new Roll(800),dt=1/800,still=[0,0,9.81];function feed(det,n,a,g){for(let i=0;i<n;i++)det.push(a,g,dt);}
feed(r,500,[0,9.81,0],[0,0,0]);assert.equal(r.state,'place','upright ball is not armed');
feed(r,400,still,[0,0,0]);assert.equal(r.state,'ready');
for(let i=0;i<1000;i++){const angle=i*dt*5;r.push([9.81*Math.sin(angle),0,9.81*Math.cos(angle)],[0,5,0],dt);}
assert.equal(r.state,'rolling');feed(r,400,still,[0,0,0]);assert.equal(r.state,'done');assert(r.result.turns>.9&&r.result.turns<1.1);assert(r.result.power>45&&r.result.power<53);
const other=new Roll();feed(other,400,still,[0,0,0]);feed(other,1000,still,[6,0,0]);assert.notEqual(other.state,'done');
const airborne=new Roll();feed(airborne,400,still,[0,0,0]);feed(airborne,150,[0,0,0],[0,0,0]);assert.equal(airborne.state,'unsafe');
const bad=new Roll();feed(bad,400,still,[0,0,0]);bad.push([NaN,0,0],[0,0,0]);assert.equal(bad.state,'unsafe');
const short=new Roll();feed(short,400,still,[0,0,0]);feed(short,100,still,[0,5,0]);feed(short,400,still,[0,0,0]);assert.notEqual(short.state,'done');
assert.equal(G.courses.length,12);assert.equal(G.courseIndex(0,3,0,'club'),1);
assert.equal(new Set(Array.from({length:12},(_,i)=>G.courseIndex(i,12,0,'club'))).size,12);
for(let v=0;v<4;v++)for(let i=0;i<12;i++){const c=G.courseAt(i,v,'expert');assert.equal(c.cupRadius,10);assert.equal(c.cupSpeed,100);for(const p of [c.tee,c.cup])assert(c.walls.concat(c.water).every(w=>!(p.x>=w.x&&p.x<=w.x+w.w&&p.y>=w.y&&p.y<=w.y+w.h)));}
console.log('Groove roll lab: opt-in detector placement, coherent turn integration, stationary completion, short/off-axis rejection, flight and signal-loss cancellation; 12 tournament holes and stricter cups passed.');

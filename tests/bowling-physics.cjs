const assert=require('node:assert/strict');
const {Lane,Match,WIDTH,HEAD,spots}=require('../dist/bowling/physics.js');
assert(Math.abs(WIDTH-1.0668)<1e-6);
assert.equal(spots.length,10);
assert.equal(spots[0].z,HEAD);
function deliver(options,mask,dt=1/60){
 const lane=new Lane();if(mask)lane.rack(mask);
 assert(lane.launch(options));assert(!lane.launch(options),'prevent duplicate delivery');
 const events=[];let ticks=0;
 while(lane.active&&ticks*dt<19){lane.step(dt);events.push(...lane.drainEvents());ticks++}
 assert(lane.done,'delivery settled');
 assert.equal(lane.ball.visible,false);
 assert(events.filter(e=>e.type==='finish').length===1);
 assert(lane.pins.every(p=>Number.isFinite(p.x)&&Number.isFinite(p.z)&&p.fall>=0&&p.fall<=1&&Number.isFinite(p.fallAngle)));
 assert.equal(lane.result.knocked,lane.initial.reduce((n,init,i)=>n+(init&&!lane.result.standing[i]?1:0),0));
 const falls=events.filter(e=>e.type==='pinfall'),standing=[...lane.initial];
 assert.equal(falls.length,lane.result.knocked,'one event for each actual pinfall, never an extra scoring event');
 assert.equal(lane.knocked,lane.result.knocked);
 assert.equal(new Set(falls.map(e=>e.id)).size,falls.length,'no duplicated pin id');
 falls.forEach((e,i)=>{
  assert.equal(standing[e.id],true,'only a previously standing pin can fall');
  standing[e.id]=false;
  assert.equal(e.knocked,i+1,'immediately increasing delivery-local count');
  assert.deepEqual(e.standing,standing,'each event represents the exact standing deck at that instant');
  assert(e.time>0&&e.time<lane.time,'fall occurs before settled outcome');
  assert(e.strength>=0&&e.strength<=1&&Number.isFinite(e.x)&&Number.isFinite(e.z));
 });
 assert.deepEqual(standing,lane.result.standing);
 const impacts=events.filter(e=>e.type==='impact');
 impacts.forEach(e=>{
  assert(['ball','pin','wall'].includes(e.source)&&e.impulse>=.75);
  assert.equal(e.strength,Math.max(0,Math.min(1,e.impulse/13)),'strength reflects actual collision impulse');
  assert(e.pinIds.every(id=>Number.isInteger(id)&&id>=0&&id<10));
  assert(Number.isFinite(e.x)&&Number.isFinite(e.z)&&e.time>0);
 });
 assert(lane.pins.every(p=>Number.isFinite(p.yaw)&&Number.isFinite(p.tumble)&&p.fallDuration>=.235&&p.fallDuration<=.44));
 return {result:lane.result,events,time:ticks*dt,lane};
}
const pocket=deliver({x:.07,power:72});
assert.equal(pocket.result.knocked,10,'solid pocket shot can strike');
assert(pocket.events.some(e=>e.type==='impact'));
const gutter=deliver({angle:.085,power:80});
assert(gutter.result.gutter);assert.equal(gutter.result.knocked,0);assert(gutter.events.some(e=>e.type==='gutter'));
assert(!gutter.events.some(e=>e.type==='impact'||e.type==='pinfall'),'gutters generate no fictional impacts/pins');
const center=deliver({x:0,power:71});assert(center.result.knocked>2&&center.result.knocked<10,'direct head-pin hit can leave a split');
const slow=deliver({x:.07,power:15});assert(slow.result.knocked>0,'gentle roll reaches pin deck');assert(slow.time>pocket.time);
const firstHit=run=>run.events.find(e=>e.type==='impact'&&e.source==='ball');
assert(firstHit(pocket).impulse>firstHit(slow).impulse,'higher speed delivers a stronger real first impact');
assert(pocket.events.some(e=>e.type==='impact'&&e.source==='pin'),'independent pin-to-pin impulses are represented');
assert(pocket.events.filter(e=>e.type==='pinfall').every(e=>e.knocked<=10));
const spareMask=Array(10).fill(false);spareMask[9]=true;
const spare=deliver({x:.35,angle:.0058,power:58},spareMask);
assert.equal(spare.result.knocked,1,'remaining corner pin can be picked up');
assert.equal(spare.result.standing.filter(Boolean).length,0);
assert.deepEqual(deliver({x:.07,power:72},undefined,1/120).result,pocket.result,'fixed-step physics independent of paint frequency');
assert.deepEqual(deliver({x:.07,power:72},undefined,1/30).result,pocket.result);
assert.deepEqual(deliver({x:.07,power:72},undefined,1/30).events,pocket.events,'same confirmed events at different frame rates');
// A paused delivery is observational: no acceleration, integration, or duplicate knockdown.
const paused=new Lane();paused.launch({x:.07,power:72});
const pausedEvents=[];let n=0;
while(paused.active&&paused.knocked<3&&n++<1000){paused.step(1/60);pausedEvents.push(...paused.drainEvents())}
assert(paused.active&&paused.knocked>=3&&paused.knocked<10);
const snapshot=JSON.stringify({time:paused.time,ball:paused.ball,pins:paused.pins,knocked:paused.knocked});
paused.step(0).step(-1).step(NaN);assert.equal(JSON.stringify({time:paused.time,ball:paused.ball,pins:paused.pins,knocked:paused.knocked}),snapshot);
assert.equal(paused.drainEvents().length,0);
while(paused.active&&n++<1500){paused.step(1/60);pausedEvents.push(...paused.drainEvents())}
assert(paused.done);assert.deepEqual(paused.result,pocket.result);assert.deepEqual(pausedEvents,pocket.events);
paused.rack(spareMask);assert.equal(paused.knocked,0);assert.equal(paused.drainEvents().length,0);assert.equal(paused.pins.filter(p=>p.standing).length,1);
const a=new Lane(),b=new Lane();
a.launch({power:50,hook:-1});b.launch({power:50,hook:1});
for(let i=0;i<120;i++){a.step(1/60);b.step(1/60)}
assert(a.ball.x<b.ball.x,'opposite hook yields opposite bend');
assert.equal(new Lane().launch({x:Infinity,angle:NaN,power:NaN,hook:NaN}),true,'bad input uses safe fallback');
assert.equal(new Lane().rack(Array(10).fill(false)).launch({}),false,'cannot deliver against an empty rack');
function match(seq,n=10){const m=new Match(1,n);for(const p of seq)m.record(p);assert(m.finished);return m}
assert.equal(match(Array(12).fill(10)).players[0].total,300);
assert.equal(match(Array(21).fill(5)).players[0].total,150);
assert.equal(match(Array.from({length:10},()=>[9,0]).flat()).players[0].total,90);
assert.equal(match(Array(20).fill(0)).players[0].total,0);
const textbook=[10,7,3,9,0,10,0,8,8,2,0,6,10,10,10,8,1];
const ex=match(textbook);assert.equal(ex.players[0].total,167);assert.equal(ex.scoreFrame(0,9),167);
assert.equal(match([10,10,10,10,10],3).players[0].total,90);
let m=new Match(2,3);
assert.equal(m.scoreFrame(0,0),null);
let r=m.record(10);assert(r.strike&&r.rerack&&r.turnChanged);assert.equal(m.playerIndex,1);
r=m.record(7);assert(!r.rerack&&!r.turnChanged);assert.equal(m.currentMax,3);
assert.throws(()=>m.record(4),RangeError);r=m.record(3);assert(r.spare&&r.rerack&&r.turnChanged);
assert.equal(m.playerIndex,0);assert.equal(m.frameIndex,1);
m.record(7);m.record(1);assert.equal(m.scoreFrame(0,0),18);assert.equal(m.players[0].total,26);
m.record(4);m.record(2);assert.equal(m.scoreFrame(1,0),14);assert.equal(m.players[1].total,20);
assert.equal(m.frameIndex,2);
r=m.record(10);assert(r.rerack&&r.strike&&!r.turnChanged);
r=m.record(6);assert(!r.rerack);assert.equal(m.currentMax,4);
r=m.record(4);assert(r.spare&&r.turnChanged);
r=m.record(8);assert(!r.rerack);
r=m.record(2);assert(r.rerack&&r.spare);assert.equal(m.currentMax,10);
r=m.record(7);assert(r.finished);
assert.equal(m.players[0].total,46);assert.equal(m.players[1].total,37);
assert.throws(()=>m.record(0));
console.log('Bowling: deterministic contact simulation, pocket strike, gutters, spare masks, variable power/hook, correct standard ten-pin and multiplayer quick-game rules.');

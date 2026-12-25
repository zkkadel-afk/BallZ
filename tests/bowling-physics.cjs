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
// Fine sweeps, both sides: straight rolls pay off and results fall away naturally.
function sweep(lo,hi,n=30){
 const side=s=>Array.from({length:n},(_,i)=>deliver({x:s*(lo+(hi-lo)*(i+.5)/n),power:72}));
 const right=side(1),left=side(-1),runs=[...right,...left];
 const mean=list=>list.reduce((sum,run)=>sum+run.result.knocked,0)/list.length;
 assert(Math.abs(mean(right)-mean(left))<=.1*mean(runs),'left and right play alike');
 assert(runs.every(run=>!run.result.gutter&&run.time<6.1),'on-lane rolls settle promptly');
 return {mean:mean(runs),strikes:runs.filter(run=>run.result.knocked===10).length/runs.length,min:Math.min(...runs.map(run=>run.result.knocked))};
}
const dead=sweep(0,.03),near=sweep(.03,.10),off=sweep(.10,.20),wide=sweep(.20,.35),edge=sweep(.35,.42);
// Forgiving but not automatic: straight rolls never go badly, while strikes
// still ask for a good line. The 1-3 and 1-2 pockets reward it best.
assert(dead.strikes>=.25&&dead.min>=8&&dead.mean>=9,'a dead straight roll always does well');
assert(near.mean>=9&&near.strikes>=.4&&near.strikes<=.75&&near.min>=8,'the pockets strike most often');
assert(off.mean>=7.4&&off.mean<=8.5&&off.strikes<.2);
assert(wide.mean>=5.3&&wide.mean<=6.9&&wide.strikes===0);
assert(edge.mean>=2.8&&edge.min>=1,'even an edge ball knocks something down');
assert(near.mean>off.mean&&off.mean>wide.mean&&wide.mean>edge.mean);
assert.equal(deliver({power:72}).result.knocked,10,'a perfect roll strikes');
// Pins are pushed on by the ball and never outrun a plausible elastic hit.
{
 const lane=new Lane();lane.launch({power:72});let fastest=0;
 while(lane.active){lane.step(1/240);for(const p of lane.pins)fastest=Math.max(fastest,Math.hypot(p.vx,p.vz))}
 assert(fastest>4&&fastest<11,'pins scatter without exploding');
 assert(lane.pins[0].z>HEAD,'head pin falls away from the ball');
}
const slow=deliver({x:.07,power:15});assert(slow.result.knocked>0,'gentle roll reaches pin deck');assert(slow.time>pocket.time);
const firstHit=run=>run.events.find(e=>e.type==='impact'&&e.source==='ball');
assert(firstHit(pocket).impulse>firstHit(slow).impulse,'higher speed delivers a stronger real first impact');
assert(pocket.events.some(e=>e.type==='impact'&&e.source==='pin'),'independent pin-to-pin impulses are represented');
assert(pocket.events.filter(e=>e.type==='pinfall').every(e=>e.knocked<=10));
const spareMask=Array(10).fill(false);spareMask[9]=true;
const spare=deliver({x:.35,angle:.0058,power:58},spareMask);
assert.equal(spare.result.knocked,1,'remaining corner pin can be picked up');
assert.equal(spare.result.standing.filter(Boolean).length,0);
const only=(...ids)=>Array.from({length:10},(_,i)=>ids.includes(i));
for(const offset of [-.1,-.05,0,.05,.1])for(const id of [0,4,7])assert.equal(deliver({x:spots[id].x+offset,power:72},only(id)).result.knocked,1,'fair hit on a lone pin picks it up');
assert.equal(deliver({x:.38,power:72},only(5,9)).result.knocked,2,'adjacent pair spare');
for(let x=-.4;x<=.4;x+=.05)assert(deliver({x,power:72},only(6,9)).result.knocked<2,'7-10 split is no freebie');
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
// Curve: an early, growing, mirror-symmetric arc.
function arc(hook){
 const lane=new Lane();lane.launch({power:72,hook});const at=[];
 while(lane.ball.z<HEAD-.2){lane.step(1/240);if(lane.ball.z>=(at.length+1)*4.5)at.push(lane.ball.x)}
 assert.equal(lane.gutter,false);assert(lane.time>2.3&&lane.time<3);
 return {end:lane.ball.x,at};
}
assert.equal(arc(0).end,0,'no hook is dead straight');
let previousEnd=0;
for(const [hook,lo,hi] of [[.15,.06,.09],[.3,.14,.19],[.6,.32,.38],[.85,.46,.52]]){
 const right=arc(hook),left=arc(-hook);
 assert(right.end>=lo&&right.end<=hi,`hook ${hook} bends ${right.end}`);
 assert(right.end>previousEnd);previousEnd=right.end;
 assert.equal(left.end,-right.end,'mirror symmetric');
 assert(right.at[1]>.15*right.end,'bend is under way by mid-lane');
 right.at.slice(1).forEach((x,i)=>assert(x>right.at[i]));
}
// Live steering bends the path without a jump in position or velocity.
{
 const lane=new Lane();assert.equal(lane.steer(.5),false,'nothing to steer before launch');
 lane.launch({power:72});for(let i=0;i<120;i++)lane.step(1/240);
 const before={...lane.ball};
 assert.equal(lane.steer(NaN),false);assert.equal(lane.hook,0);
 assert.equal(lane.steer(5),true);assert.equal(lane.hook,1,'clamped');
 assert.deepEqual({...lane.ball},before);
 lane.step(1/240);assert(lane.ball.vx>0&&lane.ball.vx<.01&&Math.abs(lane.ball.x)<1e-4,'smooth change');
 while(lane.ball.z<HEAD-.2)lane.step(1/240);
 assert(lane.ball.x>.1&&lane.ball.x<arc(.85).end,'late steering bends less than a full-lane hook');
 while(lane.active)lane.step(1/60);assert.equal(lane.steer(0),false);
 const lost=new Lane();lost.launch({angle:.2,power:72});while(!lost.gutter)lost.step(1/240);
 assert.equal(lost.steer(-1),false,'no steering out of the gutter');
 const railed=new Lane();railed.launch({angle:.1,power:72,bumpers:true});while(!railed.bumped)railed.step(1/240);
 assert.equal(railed.steer(1),false,'no steering after a bumper');
}
// Bumpers: controlled rebounds, no gutters, every ball reaches the pins.
assert.equal(pocket.result.bumped,false);assert.equal(gutter.result.bumped,false);
assert(!gutter.events.some(e=>e.type==='bumper'),'bumpers are opt-in');
for(const angle of [-.24,-.1,-.04,0,.04,.1,.24])for(const hook of [-1,-.5,0,.5,1])for(const x of [-.4,0,.4])for(const power of [15,72]){
 const run=deliver({x,angle,hook,power,bumpers:true}),hits=run.events.filter(e=>e.type==='bumper');
 assert.equal(run.result.gutter,false);assert(run.result.knocked>0,'bumped ball reaches the pins');
 assert.equal(run.result.bumped,hits.length>0);assert(hits.length<=8,'no grinding');
 hits.forEach((e,i)=>{
  assert(Math.abs(e.side)===1&&Math.sign(e.x)===e.side&&e.z>0&&e.z<=HEAD+.05&&e.strength>=0&&e.strength<=1);
  if(i)assert(e.time-hits[i-1].time>=.12-1e-9);
 });
}
const bumpShot={x:.1,angle:.09,power:72,hook:.6,bumpers:true},bumped=deliver(bumpShot);
assert(bumped.result.bumped);
for(const dt of [1/30,1/120,1/144]){const run=deliver(bumpShot,undefined,dt);assert.deepEqual(run.result,bumped.result);assert.deepEqual(run.events,bumped.events,'bumpers are frame-rate independent')}
{
 const lane=new Lane();lane.launch(bumpShot);assert.equal(lane.bumpers,true);
 while(lane.active){const vx=lane.ball.vx,was=lane.bumped;lane.step(1/240);if(!was&&lane.bumped){const kept=-lane.ball.vx/vx;assert(kept>.4&&kept<=.52,'lively, controlled rebound')}}
 lane.rack();assert.equal(lane.bumpers,false);assert.equal(lane.bumped,false);
}
// A little sensitivity to the green line: near misses still score well, a very
// crooked roll finds the gutter, and bumpers save it without a big reward.
{
 const {curveFor}=require('../dist/bowling/controls.js');
 const roll=(d,bumpers=false)=>{const out=[];for(let x=-.12;x<.121;x+=.04)for(const s of [-1,1])out.push(deliver({x,power:72,hook:curveFor(s*d),bumpers}).result);return {mean:out.reduce((n,r)=>n+r.knocked,0)/out.length,low:Math.min(...out.map(r=>r.knocked)),gutters:out.filter(r=>r.gutter).length}};
 assert(roll(4).mean>=9&&roll(4).low>=8,'on the line stays easy');assert(roll(10).mean>=8,'a small miss stays friendly');
 const off=roll(20);assert(off.mean>=5&&off.mean<=7.3&&!off.gutters);
 const poor=roll(32);assert(poor.mean<=3&&poor.gutters>0,'badly crooked rolls leave one or two pins or a gutter');
 const saved=roll(40,true);assert(!saved.gutters&&saved.low>=1&&saved.mean<=4.6,'bumpers save a bad roll without rewarding it');
}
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
console.log('Bowling: deterministic contact simulation, straight-roll payoff sweeps, smooth curve and live steering, bumpers, gutters, spare masks, variable power/hook, correct standard ten-pin and multiplayer quick-game rules.');

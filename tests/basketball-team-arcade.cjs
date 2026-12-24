const assert=require('node:assert/strict');
const M=require('../dist/court-games/model.js'),A=require('../dist/court-games/arcade-scene.js'),C=require('../dist/court-games/full-court-camera.js');
const rest={mag:1,spd:0,vertical:1,side:0,forward:0,g:[0,0,0]};
function push(d,s,seconds,dt){let event;for(let i=0;i<Math.round(seconds/dt);i++){const e=d.push({...rest,...s,dt});if(e)event=e}return event}
for(const dt of [.00125,.01,.02]){
 const p=new M.PassPush();
 push(p,{},.25,dt);assert(!push(p,{forward:.31},.09,dt));assert.equal(push(p,{forward:-.25},.08,dt),true);
 assert(!push(p,{forward:.31},.09,dt));assert(!push(p,{forward:-.25},.08,dt),'return does not cause another pass');
 p.reset();push(p,{},.25,dt);push(p,{forward:.31,vertical:.6,mag:.68},.09,dt);assert(!push(p,{forward:-.25},.08,dt),'dribble is not a pass');
 p.reset();push(p,{},.25,dt);push(p,{forward:.31,side:.3},.09,dt);assert(!push(p,{forward:-.25},.08,dt),'crossover is not a pass');
 p.reset();push(p,{},.25,dt);push(p,{forward:.31,mag:.12},.09,dt);assert(!push(p,{forward:-.25},.08,dt),'airborne movement is not a pass');
 p.reset();push(p,{},.25,dt);push(p,{forward:.3,spd:10,g:[10,0,0]},.09,dt);assert(!push(p,{forward:-.25},.08,dt),'hand rotation is not a pass');
 const a=new M.SpinShot({minTurns:.12});push(a,{},.20,dt);push(a,{mag:1.55,vertical:1.55},.055,dt);
 const speed=2*Math.PI/.24;push(a,{mag:.12,vertical:.12,spd:speed,g:[speed,0,0]},.24,dt);
 assert.equal(push(a,{mag:1.5,vertical:1.5},.04,dt),'shot','sustained flight exit scores at once');assert(!push(a,{},.18,dt),'one shot per flight');assert(Math.abs(a.turns-1)<.09);
 a.reset();push(a,{},.25,dt);push(a,{spd:speed,g:[speed,0,0]},.30,dt);assert.notEqual(a.phase,'released','held spin cannot shoot');
}
const match=new M.Match({junior:true,motionPlay:true,liveCourt:true,teamPlay:true,skillShots:true});
assert.equal(match.totalRounds,6);assert.equal(match.activePlayer,0);
const receiver=match.passTarget;assert.notEqual(receiver,0);assert(match.pass());assert.equal(match.phase,'pass');assert.equal(match.activePlayer,0);
assert(!match.dribble()&&!match.shoot(3)&&!match.pass());match.tick(.2);assert.equal(match.activePlayer,0);match.tick(.2);
assert.equal(match.activePlayer,receiver);assert.equal(match.passes,1);assert.equal(match.score,0);assert.equal(match.dribbles,0);
assert(!match.pass(),'cooldown prevents duplicate passes');
match.tick(1);assert(match.dribble());assert.equal(match.phase,'shoot');assert(match.pass(),'pass can be used at the shooting spot');
match.tick(.4);assert.equal(match.phase,'shoot');assert.equal(match.passes,2);
match.aimShot(match.aimTarget);assert(match.shoot(3));
for(let pos=0;pos<6;pos++){
 assert.equal(match.possession,pos);assert.equal(match.attackEnd,pos<3?0:1);
 if(pos){while(match.phase==='drive')assert(match.dribble());match.aimShot(match.aimTarget);assert(match.shoot(3))}
 assert(Number.isFinite(match.score));match.next();assert.equal(match.phase,'defend');
 // A real guard position in front of the rival earns a steal.
 for(let t=0;t<420&&match.phase==='defend';t++){match.steer(match.target);match.tick(.02);if(match.guardWindow)match.contest()}
 assert(['stop','opponent'].includes(match.phase));match.next()
}
assert.equal(match.phase,'finish');assert(match.steals>0);assert(match.score>=12);
const rival=new M.Match({junior:true,motionPlay:true,teamPlay:true,liveCourt:true,skillShots:true});
rival.dribble();rival.aimShot(rival.aimTarget);rival.shoot(3);rival.next();rival.steer(rival.target);rival.tick(1.5);rival.next();
while(rival.phase==='drive')rival.dribble();rival.aimShot(rival.aimTarget);rival.shoot(3);rival.next();
let rivalReceiver=null,rivalFrom=rival.rivalPlayer;
for(let i=0;i<240&&!rival.rivalPass&&rival.phase==='defend';i++){rival.steer(rival.target>.0?-1:1);rival.tick(.02)}
assert(rival.rivalPass,'AI teammate receives a later-possession pass');rivalReceiver=rival.rivalPass.to;assert.notEqual(rivalReceiver,rivalFrom);
rival.tick(.35);assert.equal(rival.rivalPlayer,rivalReceiver);assert.equal(rival.opponent,0,'pass is not a score');
const r=new M.ArcadeRound();r.tick(10);assert.equal(r.remaining,30,'instructions do not spend timed play');assert(!r.shoot(.01));
assert(r.shoot(1));assert.equal(r.score,0);assert.equal(r.attempts,1);
r.tick(.23);assert(r.shoot(.25));r.tick(.46);assert.equal(r.score,2,'perfect scores two on first rim arrival');r.tick(.30);assert.equal(r.score,2,'short misses do not score');
assert.equal(r.last.kind,'short');assert(r.shoot(2.15));r.tick(.69);assert.equal(r.last.kind,'long');assert.equal(r.score,2);
r.tick(r.remaining-.10);assert(r.shoot(1));r.tick(.16);assert.equal(r.remaining,0);assert(!r.done,'in-progress shot counts after buzzer');assert(!r.shoot(1),'no new attempts after buzzer');r.tick(1.38);assert(r.done);assert.equal(r.score,6,'final ten seconds double a perfect');
assert.equal(r.attempts,4);
let labels=[];function fakeCanvas(w=960,h=540){let c;const el={width:w,height:h,getBoundingClientRect:()=>({width:w,height:h}),getContext:()=>c};const gradient={addColorStop(){}};c=new Proxy({canvas:el,createLinearGradient:()=>gradient,createRadialGradient:()=>gradient,fillText(v){labels.push(v)}},{get(t,k){return k in t?t[k]:(...args)=>{for(const v of args)if(typeof v==='number')assert(Number.isFinite(v),'finite '+k)}},set(t,k,v){t[k]=v;return true}});return el}
global.document={createElement:()=>fakeCanvas()};global.BallZLivingBall={draw(){}};
const team=new M.Match({junior:true,motionPlay:true,teamPlay:true,liveCourt:true,skillShots:true}),camera=new C.CameraScene(),ctx=fakeCanvas().getContext('2d');
const draw=()=>camera.draw(ctx,960,540,1,team,{t:1000,dt:.016,feedback:0,dribbles:team.dribbles,pulse:0,axis:[1,0,0],physical:true,liveOffset:0,shotStage:'ready'});
draw();for(const n of ['2','5','11','8','12','23'])assert(labels.includes(n),'six visible numbered athletes: '+n);
for(const [w,h] of [[960,540],[320,500],[800,280],[1366,768]])for(const lane of [-1,1]){
 const z=(1-.82)*C.L,g=C.cameraGeometry(w,h,lane*C.LX,z,{team:true});
 for(const wing of [-1,1]){const body=g.point(wing*C.LX,1,z);assert(body.x>w*.015&&body.x<w*.985&&body.y>0&&body.y<h,'both team wings stay in the camera after a pass')}
}
const next=team.passTarget;team.pass();team.tick(.18);draw();team.tick(.30);draw();assert.equal(camera.activeId,next);
for(const [w,h] of [[960,540],[320,500],[800,280]]){
 const el=fakeCanvas(w,h),scene=new A.Scene(el),round=new M.ArcadeRound();
 scene.draw({round,gate:{phase:'ready'},liveOffset:.2});round.shoot(1);round.tick(.3);scene.draw({round,gate:{phase:'flight'}});round.tick(.5);scene.draw({round,gate:{phase:'ready'}})
}
console.log('3v3: supported pass, no false shot/dribble, six rendered jerseys, receiving-player switch, passes at shooting spot, steals, six rounds and halftime. Arcade: one-turn release, held-spin rejection, overlapping shots, correct misses, timer and buzzer, three viewport renders.');


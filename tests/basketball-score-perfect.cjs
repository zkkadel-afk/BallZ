const assert=require('node:assert/strict');
const M=require('../dist/court-games/model.js'),A=require('../dist/court-games/arcade-scene.js'),C=require('../dist/court-games/full-court-camera.js'),F=require('../dist/court-games/perfect-feedback.js');
const cases=(w)=>[
 [w.min-.001,false,false],[w.min,true,false],[w.perfectMin-.001,true,false],[w.perfectMin,true,true],
 [w.target,true,true],[w.perfectMax,true,true],[w.perfectMax+.001,true,false],[w.max,true,false],[w.max+.001,false,false]
];
for(const [turns,make,perfect] of cases(M.SPIN_WINDOWS.arcade)){
 const r=new M.ArcadeRound();assert(r.shoot(turns));assert.equal(r.score,0);
 const at=r.shots[0].flight.score;assert(at>=.68-1e-9);r.tick(at-.01);assert.equal(r.score,0);r.tick(.02);
 assert.equal(r.last.make,make,'Arcade '+turns);assert.equal(r.last.perfect,perfect);assert.equal(r.score,make?(perfect?2:1):0);assert.equal(r.last.kind,make?(perfect||Math.abs(turns-1)<.22?'swish':'bank'):Math.abs(turns-1)<.67?'rim-out':turns<1?'short':'long');
}
function nextShot(m,turns,aim=.5){
 for(let i=0;i<m.driveGoal;i++)assert(m.dribble());
 const meter=new M.AimMeter();for(let i=0;i<60;i++)meter.tick(.01,true);assert(meter.lock(aim));assert(m.lockTiming(meter));
 const score=m.score,points=m.shotPoints;assert(m.shoot(turns));assert.equal(m.score-score,m.shotResult.make?points:0);
 return m.shotResult
}
function fresh(){return new M.Match({junior:true,motionPlay:true,skillShots:true,liveCourt:true,teamPlay:true,timedAim:true,dribblesPerDrive:3})}
for(const [turns,make,perfect] of cases(M.SPIN_WINDOWS.full)){
 const m=fresh(),r=nextShot(m,turns);
 assert.equal(r.make,make,'Full '+turns);assert.equal(r.perfect,perfect);assert.equal(r.kind,make?'swish':turns<2.5?'short':'long')
}
for(const aim of [.06,.94]){const r=nextShot(fresh(),3,aim);assert(!r.make&&!r.perfect,'a perfect spin still requires sufficient aim')}
for(const turns of [2.5,3.5])assert(nextShot(fresh(),turns,.64).make,'green aim accepts the whole legal spin window');
const a=new M.ArcadeRound();
for(const [t,streak] of [[1,1],[1.02,2],[.98,3],[.85,0],[1,1],[1.3,0],[1,1]]){
 const before=a.score;assert(a.shoot(t));a.tick(a.shots.at(-1).flight.score+.01);assert.equal(a.last.perfectStreak,streak);assert.equal(a.score-before,a.last.points)
}
const m=fresh();for(const [t,streak] of [[3,1],[2.9,2],[3.1,3],[2.6,0],[3,1],[3.6,0]]){
 assert.equal(nextShot(m,t).perfectStreak,streak);m.next();m.stop();m.next()
}
m.reset();assert.equal(m.perfectStreak,0);
// FX is local to the landed rim, scales with streak, expires, and respects reduced motion.
let paths=0,colors=[];
function canvas(w=960,h=540){
 let ctx;const el={width:w,height:h,getBoundingClientRect(){return {width:w,height:h}},getContext(){return ctx}};
 const gradient={addColorStop(_,v){colors.push(v)}};
 ctx=new Proxy({canvas:el,createLinearGradient(){return gradient},createRadialGradient(){return gradient},quadraticCurveTo(){paths++}},
 {get(t,k){return k in t?t[k]:(...a)=>a.forEach(x=>{if(typeof x==='number')assert(Number.isFinite(x))})},set(t,k,v){if(k==='strokeStyle'||k==='fillStyle')colors.push(v);t[k]=v;return true}});
 return el
}
global.document={createElement(){return canvas()}};global.BallZLivingBall={draw(){}};
const ctx=canvas().getContext('2d');paths=0;F.draw(ctx,100,100,30,8,.25,1,false);const single=paths;assert(single>0);
paths=0;F.draw(ctx,100,100,30,8,.25,3,false);assert(paths>single);
paths=0;F.draw(ctx,100,100,30,8,.25,3,true);assert.equal(paths,0,'reduced motion uses steady glow, no flames');
assert(!F.active({perfect:false},0));assert(!F.active({perfect:true},F.LIFE));assert(F.active({perfect:true},0));
const arcade=new A.Scene(canvas()),round=new M.ArcadeRound();round.shoot(1);round.tick(.3);colors=[];arcade.draw({round,gate:{phase:'ready'}});assert(!colors.includes('#70ff8c'),'no celebration before rim');
round.tick(.39);colors=[];arcade.draw({round,gate:{phase:'ready'}});assert(colors.includes('#70ff8c'),'perfect rim is green');assert(colors.includes('#b4ff9a'),'perfect net is green');
round.tick(.73);colors=[];arcade.draw({round,gate:{phase:'ready'}});assert(!colors.includes('#70ff8c'),'perfect effect expires');
const full=fresh(),c=new C.CameraScene();nextShot(full,3);const draw=f=>c.draw(ctx,960,540,1,full,{t:1000,dt:.016,feedback:f,dribbles:3,pulse:0,axis:[1,0,0],physical:true,liveOffset:0,shotStage:'ready'});
colors=[];draw(.4);assert(!colors.includes('#b9ff9f'));colors=[];draw(.9);assert(colors.includes('#b9ff9f'),'full court perfect net lights up on arrival');colors=[];draw(1.55);assert(!colors.includes('#b9ff9f'));
console.log('Inclusive make/perfect boundaries, aim-independent spin window with Full Court aim check, no streak bonus, streak reset, landed-only green rim/net, tiered flame effect, expiry and reduced-motion fallback passed.');


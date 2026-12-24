const assert=require('node:assert/strict');
const M=require('../dist/court-games/model.js'),R=require('../dist/court-games/arcade-scene.js');
const g=R.photoGeom(1280,720);
for(const [turns,kind,make] of [[1,'swish',true],[.62,'bank',true],[.5,'rim-out',false],[1.6,'rim-out',false],[.2,'short',false],[1.9,'long',false]]){
 const r=new M.ArcadeRound();assert(r.shoot(turns));assert(!r.score);const s=r.shots[0];assert.equal(s.kind,kind);assert.equal(s.make,make);
 const at=s.flight.score;r.tick(at-.02);assert.equal(r.score,0,'never scores before the ball drops');r.tick(.03);assert.equal(r.score,make?(turns===1?2:1):0);
 // A miss may touch the hoop but never travels down inside the net.
 if(!make)for(let age=0;age<s.flight.end;age+=.01){const q=R.shotPose(g,{...s,age});if(q.at[1]<-.6&&q.at[1]>-1.5)assert(Math.hypot(q.at[0],q.at[2])>.9,'a miss stays outside the net')}
 r.tick(3);assert(!r.shots.length);
}
const r=new M.ArcadeRound();for(let i=0;i<5;i++){assert(r.shoot(1));r.tick(1.7)}assert.equal(r.streak,5);assert.equal(r.bestStreak,5);r.shoot(.2);r.tick(1.7);assert.equal(r.streak,0);assert.equal(r.bestStreak,5);
r.remaining=.01;r.beginRelease();r.tick(.02);assert(!r.done);assert(r.shoot(1));r.tick(.68);assert(!r.done);r.tick(2.2);assert(r.done);assert(!r.shoot(1));
const moving=new M.ArcadeRound({challenge:'moving'});assert.notEqual(moving.hoopAt(0),moving.hoopAt(.5));assert(moving.shoot(1));assert.equal(moving.shots[0].hoop,moving.hoopAt(.68));
assert.equal(M.SPIN_WINDOWS.full.min,2.5);
console.log('Arcade trajectories, score, streak, moving hoop, buzzer grace and Full Court spin contract passed.');

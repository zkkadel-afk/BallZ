/* Replays historical physical Ball2 captures at their native sample clock.
 * The archived trials are not a new live hardware session. */
const assert=require('node:assert/strict'),fs=require('node:fs'),zlib=require('node:zlib');
const M=require('../dist/court-games/model.js'),dt=1/800,TAU=2*Math.PI,G=9.81;
const captures=JSON.parse(zlib.gunzipSync(fs.readFileSync(__dirname+'/fixtures/prototype-flight-movement.json.gz'))).captures;
const replay=c=>{
 const detector=new M.SpinShot(),results=[];
 for(const r of c.rows){
  const event=detector.push(M.sample(r.slice(15,18),r.slice(3,6),dt,r.slice(11,15)));
  if(event==='shot'){results.push(detector.turns);detector.reset(true)}
 }
 return results
};
const air=replay(captures.find(x=>x.id==='airtime'));
assert.equal(air.length,3);
for(const [i,n] of [2.72,2.99,3.11].entries())assert(Math.abs(air[i]-n)<.04,'archived near-three-turn toss '+(i+1));
const catches=replay(captures.find(x=>x.id==='catch'));
assert.equal(catches.length,3);for(const [i,n] of [.33,.51,.99].entries())assert(Math.abs(catches[i]-n)<.04);
assert.equal(replay(captures.find(x=>x.id==='flight')).length,1,'sub-minimum spin attempts cannot produce a basket');
for(const c of captures.filter(x=>['roll','lift','slide','discovery'].includes(x.id)))assert.deepEqual(replay(c),[],'no false shot from '+c.id);
// Synthetic fast airborne rotation with the observed prototype sensor offset.
// No fake revolutions are added, and a sustained supported spin is excluded.
for(const axis of [[1,0,0],[0,-1,0],[0,0,1]]){
 const d=new M.SpinShot(),q=[1,0,0,0],r=[.00134,-.00435,.00449],speed=50,w=axis.map(x=>x*speed),dot=w.reduce((a,x,i)=>a+x*r[i],0),a=w.map((x,i)=>x*dot-speed**2*r[i]);
 const feed=(a,g,time)=>{let event;for(let i=0;i<Math.round(time/dt);i++)event=d.push(M.sample(a,g,dt,q))||event;return event};
 feed([0,G,0],[0,0,0],.20);
 feed([0,G*1.55,0],[0,0,0],.04);
 assert(Math.hypot(...a)>G*.34);
 feed(a,w,.55);assert.equal(d.phase,'flight');assert(Math.abs(d.turns-speed*.55/TAU)<.001);
 assert.equal(feed([0,2*G,0],[0,0,0],.04),'shot');assert.equal(feed([0,G,0],[0,0,0],.18),undefined);
 d.reset();feed([0,G,0],[0,0,0],.25);
 feed([a[0],a[1]+G,a[2]],w,.55);assert.notEqual(d.phase,'released');
}
// Every new production drive requires three committed moves.
const m=new M.Match({junior:true,liveCourt:true,teamPlay:true,motionPlay:true,dribblesPerDrive:3});
for(let p=0;p<6;p++){
 assert.equal(m.driveGoal,3);assert.equal(m.driveFraction,0);
 for(let n=1;n<=3;n++){assert(m.dribble());assert.equal(m.driveFraction,n/3);assert.equal(m.phase,n===3?'shoot':'drive')}
 assert(!m.dribble());assert(m.shoot());m.next();m.stop();m.next()
}
console.log('Archived Ball2: all three near-3-spin tosses, three catch trials, no false shots from roll/lift/slide/discovery. Fast off-center rotation and exactly three committed dribbles per drive verified.');

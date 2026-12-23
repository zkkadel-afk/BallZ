const assert=require('node:assert/strict'),{band,motionPower,AimFilter,TossInput,upward}=require('../dist/putt-motion.js');
const {RollLabInput,wrap}=require('../dist/roll-lab-core.js');
assert.deepEqual([0,91.9,92,229.9,230,400].map(band),['precision','precision','approach','approach','drive','drive']);
assert.equal(motionPower(100,'drive'),100);assert.equal(motionPower(100,'approach'),65);
const q=[1,0,0,0],g=[0,0,0],dt=1/800;
function feed(t,a,time,gyro=g,orientation=q){for(let n=0;n<Math.round(time/dt);n++)t.push(a,gyro,orientation,dt);}
function ready(t){feed(t,[0,9.81,0],.30);assert.equal(t.state,'ready');}
function toss(accel,duration){
 const t=new TossInput();ready(t);feed(t,[0,9.81+accel,0],duration);assert.equal(t.state,'motion');feed(t,[0,0,0],.035);assert.equal(t.state,'motion');feed(t,[0,0,0],.018);assert.equal(t.state,'spent');assert(!t.recovered);return t;
}
const soft=toss(5,.12),medium=toss(8,.15),strong=toss(12,.20);
assert(soft.result.power<medium.result.power);assert(medium.result.power<strong.result.power);assert.equal(strong.result.power,100);
const shot=medium.result;feed(medium,[0,0,0],.2);assert(!medium.recovered);
feed(medium,[0,30,0],.016);feed(medium,[0,9.81,0],.03,[0,3,0]);assert(!medium.recovered);feed(medium,[0,9.81,0],.04,[0,3,0]);assert(medium.recovered,'moving supported grip re-arms without stillness');assert.equal(medium.result,shot);
feed(medium,[0,25,0],.2);assert.equal(medium.result,shot,'no second launch before rearm');
for(const [a,time,b] of [[[0,0,0],.3,[0,25,0]],[[20,9.81,0],.2,[0,0,0]],[[0,35,0],.008,[0,0,0]],[[0,13,0],.04,[0,0,0]]]){
 const t=new TossInput();ready(t);feed(t,a,time);feed(t,b,.15);feed(t,[0,9.81,0],.3);assert(!t.result,'drop, lateral shake, impact, weak impulse cannot launch');
}
// A sustained, qualified launch above the old ceiling still commits once.
const powerful=toss(45,.15);assert.equal(powerful.result.power,100);
assert(Math.abs(upward([9.81,0,0],[Math.SQRT1_2,0,0,Math.SQRT1_2])-9.81)<1e-8);
const aim=new AimFilter();let prev=0;for(let i=0;i<80;i++){let a=aim.advance(i===0?1:0,.016,false);assert(Math.abs(wrap(a-prev))<=.95*.016+1e-8);prev=a;}assert(prev>.85&&prev<1);
aim.reset(Math.PI-.01);assert(Math.abs(wrap(aim.advance(.3,.016,true)-(Math.PI-.01)))<=.45*.016+1e-8);
const lab=new RollLabInput(12.5).setAimTuning({leanGain:1.05,headingGain:.68,timeConstant:.17,maxRate:.95});assert(lab.aimTuning);lab.arm('tilt',0);
console.log('Distance bands, release-time toss power, orientation, weak/invalid gesture rejection, catch recovery, one-shot gating, smooth capped aim passed.');

// Softer, imperfect motions: a brief settle is enough; an off-axis wrist
// wiggle or borderline low-g blip doesn't throw away a valid small launch.
{
 const t=new TossInput();feed(t,[0,9.81,0],.19);assert.equal(t.state,'ready');
 feed(t,[0,13.81,0],.09);feed(t,[9,7,0],.015);feed(t,[0,13.81,0],.03);
 feed(t,[0,4.05,0],.022);feed(t,[0,5.25,0],.009);feed(t,[0,3.8,0],.020);
 assert.equal(t.state,'spent');assert(t.result.power>20&&t.result.power<40);
 const shot=t.result;feed(t,[0,0,0],.07);feed(t,[0,31,0],.01);
 feed(t,[0,9.81,0],.19);feed(t,[0,12.2,0],.006,[0,1.5,0]);feed(t,[0,9.81,0],.14);
 assert(t.recovered);assert.equal(t.result,shot,'catch and noise never change power');
}
for(const held of [9.15,10.6]){
 const t=new TossInput();feed(t,[0,held,0],.2);assert.equal(t.state,'ready');
 feed(t,[0,held+3.4,0],.11);feed(t,[0,0,0],.05);
 assert(t.result,'quiet calibration offset does not hide a gentle toss');
 assert(Math.abs(t.result.speed-.374)<.01);
}
{
 const t=new TossInput();ready(t);feed(t,[0,15.81,0],.1);feed(t,[0,9.81,0],.14);
 assert.equal(t.state,'ready');feed(t,[0,0,0],.13);feed(t,[0,30,0],.02);
 assert(!t.result,'a lift, pause and later drop are not a toss');
 feed(t,[0,9.81,0],.2);assert.equal(t.state,'ready');
 feed(t,[0,13.81,0],.10);feed(t,[0,0,0],.02);feed(t,[0,21,0],.02);
 assert(!t.result,'a short low-g burst does not qualify');assert(t.retry);
 feed(t,[0,9.81,0],.2);feed(t,[0,13.81,0],.1);feed(t,[0,0,0],.05);
 assert(t.result,'retry does not require returning to aim');
}
{
 const t=new TossInput();ready(t);feed(t,[0,15.81,0],.1);
 t.push([0,0,0],g,q,.1);feed(t,[0,0,0],.15);assert(!t.result,'missing motion samples cannot be joined into a launch');
}

// Real prototype motion shapes, isolated as three separately armed shots.
// The raw trace is unaltered in the first pass; a second pass scales only
// pre-release acceleration (synthetic gentler push, not live validation).
const fs=require('node:fs'),zlib=require('node:zlib');
const captures=JSON.parse(zlib.gunzipSync(fs.readFileSync(__dirname+'/fixtures/prototype-flight-movement.json.gz'))).captures;
const grav=q=>{const [w,x,y,z]=q;return [2*(x*y+w*z),1-2*(x*x+z*z),2*(y*z-w*x)].map(n=>n*9.81)};
const flight=captures.find(c=>c.id==='flight').rows;
for(const [start,end,release] of [[0,850,320],[900,2050,1363],[2100,3180,2490]])for(const scale of [1,.35]){
 const t=new TossInput(),orientation=flight[start].slice(11,15);
 feed(t,grav(orientation),.3,g,orientation);
 for(let i=start;i<end;i++){
  const r=flight[i],pose=r.slice(11,15);let a=r.slice(15,18);
  if(i<release&&scale<1){const base=grav(pose);a=a.map((n,k)=>base[k]+scale*(n-base[k]));}
  t.push(a,r.slice(3,6),pose,dt);
 }
 assert(t.result,'recorded release recognized at '+start+' scale '+scale);
 if(scale<1)assert(t.result.power>25&&t.result.power<70,'small motion has useful controllable power');
}
for(const c of captures.filter(c=>['roll','lift','slide','discovery'].includes(c.id))){
 const t=new TossInput();for(const r of c.rows)t.push(r.slice(15,18),r.slice(3,6),r.slice(11,15),dt);
 assert(!t.result,'no false toss during archived '+c.id);
}
console.log('Forgiving settle, measured hold baseline, release noise, gentler power, retries, stale input, all three isolated recorded tosses and four negative movement captures passed.');

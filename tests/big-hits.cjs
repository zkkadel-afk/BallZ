/* Synthetic regression: excited, full-swing slaps count as one hit each.
   Not live hardware testing and not advice to strike the ball hard. */
const assert=require('node:assert/strict');
const {ImpactDetector:Impact,ShakeDetector:Shake}=require('../dist/motion-events.js');
const {MotionInput}=require('../dist/internet-engine.js');
const fs=require('node:fs'),path=require('node:path');
const G=9.81,dt=1/800,rest=[0,0,G];
const shared=fs.readFileSync(path.join(__dirname,'../dist/motion-events.js'),'utf8');
assert.equal(fs.readFileSync(path.join(__dirname,'../dist/release/worldtour-1/motion-events.js'),'utf8'),shared,'live copy matches the tested detector');

// A slap the way an excited kid does it: the ball swings toward the hand
// first (smooth, several g), then the sharp slap, then ringing and recoil.
function slaps(count,{axis=2,sign=1,period=.4,swing=3,peak=20,ring=2,dance=0,tilt=0}={}){
 const out=[],start=Math.round(.5/dt),total=Math.round((.5+count*period+.6)/dt);
 for(let i=0;i<total;i++){
  const t=i*dt,a=[...rest];
  if(tilt){const th=tilt*Math.PI/180*Math.min(1,Math.max(0,(i-start)/120));a[1]=G*Math.sin(th);a[2]=G*Math.cos(th);}
  a[2]+=dance*G*Math.sin(2*Math.PI*2*t);a[0]+=dance*.6*G*Math.sin(2*Math.PI*1.3*t+1);
  for(let k=0;k<count;k++){
   const j=i-start-Math.round(k*period/dt);
   if(j>=-40&&j<0)a[axis]-=sign*swing*G*Math.sin(Math.PI*(j+40)/40);
   if(j>=0&&j<6)a[axis]+=sign*peak*G*Math.sin(Math.PI*(j+.5)/6);
   if(j>=6&&j<90)a[axis]-=sign*ring*G*Math.exp(-(j-6)/25)*Math.sin(2*Math.PI*25*(j-6)*dt);
  }
  out.push([a,[6,3,2]]);
 }
 return out;
}
const hits=(mode,wave)=>{const d=new Impact(mode),seen=[];for(const [a,g] of wave){const e=d.push(a,g);if(e)seen.push(e.color);}return seen;};
const modes=['standard','sensitive','buttons'];

for(const mode of modes){
 assert.deepEqual(hits(mode,slaps(1)),['groove'],mode+': one swing-and-slap is one hit');
 assert.deepEqual(hits(mode,slaps(1,{swing:4,peak:40})),['groove'],mode+': a very hard slap after a big swing still counts');
 assert.equal(hits(mode,slaps(8,{period:.3})).length,8,mode+': eight excited slaps in a row all count');
 assert.equal(hits(mode,slaps(6,{period:.25,peak:30})).length,6,mode+': fast hard slaps on the beat all count');
 assert.equal(hits(mode,slaps(4,{dance:1.2})).length,4,mode+': slaps while dancing with the ball count');
 assert.equal(hits(mode,slaps(3,{tilt:50})).length,3,mode+': a slap that knocks the ball to a new angle counts');
 assert.deepEqual(hits(mode,slaps(3,{axis:1,sign:1,peak:25})),['red','red','red'],mode+': hard red slaps stay red');
 assert.deepEqual(hits(mode,slaps(3,{axis:1,sign:-1,peak:25})),['blue','blue','blue'],mode+': hard blue slaps stay blue');
}
// Gentle taps keep working exactly as before in the sensitive modes.
for(const mode of ['sensitive','buttons'])assert.equal(hits(mode,slaps(4,{swing:0,peak:3,ring:.3})).length,4,mode+': gentle taps');
// Shaking and swinging alone are still not hits.
const shake=(amp,hz,sec=3)=>Array.from({length:Math.round(sec/dt)},(_,i)=>{const s=Math.sin(2*Math.PI*hz*i*dt);return [[amp*G*s*.3,amp*G*s,G],[2,2,2]];});
for(const mode of modes){
 for(const [amp,hz] of [[3,5],[6,6],[8,8]])assert.deepEqual(hits(mode,shake(amp,hz)),[],mode+': '+amp+' g shake is not a hit');
 assert.deepEqual(hits(mode,slaps(0,{dance:1.5}).concat(slaps(0,{dance:1.5}))),[],mode+': dancing alone is not a hit');
 const swingOnly=slaps(3,{peak:0,ring:0,swing:4});assert.deepEqual(hits(mode,swingOnly),[],mode+': a swing with no slap is not a hit');
}
// The shared game input path (used by many games) reports the big slap too.
const input=new MotionInput({Impact,Shake,gameplayPause:true});input.start();
for(const [a,g] of slaps(1,{swing:4,peak:25}))input.push(a,g,dt);
assert.deepEqual(input.drain().events.map(e=>e.type),['tap'],'game input reports one tap for a big swing-and-slap');
console.log('Big hits: swing-and-slap, very hard, fast repeated, dancing, knocked-angle and colored slaps count once each; shakes, swings and dancing alone do not.');

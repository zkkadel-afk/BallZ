const assert=require('node:assert/strict'),fs=require('node:fs'),zlib=require('node:zlib'),{RemoteMotion}=require('../dist/remote-motion.js');
const m=new RemoteMotion(),neutral=[0,0,-9.81];
let events=[],scroll=0,vx=0,vy=0;
function feed(a,g,n){for(let i=0;i<n;i++){m.push(a,g);const d=m.drain();events.push(...d.events);scroll+=d.scroll;vx=d.vx;vy=d.vy;}}
feed(neutral,[4,0,0],1000);assert.equal(m.state,'off');assert.equal(events.length,0);
m.arm();feed([0,-9.81,0],[0,0,0],1000);assert.equal(m.state,'align');feed(neutral,[3,0,0],800);assert.equal(m.state,'align');feed(neutral,[0,0,0],1000);assert.equal(m.state,'ready');assert(events.includes('aligned'));
events=[];scroll=0;feed(neutral,m.basis.right.map(v=>-2*v),200);assert(scroll>90);scroll=0;feed(neutral,m.basis.right.map(v=>2*v),200);assert(scroll<-90);
feed(neutral,[0,0,0],300);const b=m.basis;
function tilt(x,y){return b.up.map((v,i)=>9.81*(v*Math.sqrt(1-x*x-y*y)-x*b.right[i]-y*b.front[i]));}
events=[];feed(tilt(-.45,0),[0,0,0],1200);assert.deepEqual(events,['left']);
feed(neutral,[0,0,0],500);feed(tilt(.45,0),[0,0,0],1000);assert.deepEqual(events,['left','right']);
m.setMode('mouse');feed(neutral,[0,0,0],1000);events=[];feed(tilt(.35,0),[0,0,0],500);assert(vx>200);assert(Math.abs(vy)<10);feed(tilt(-.35,0),[0,0,0],500);assert(vx<-200);feed(tilt(0,-.35),[0,0,0],500);assert(vy<-200);feed(tilt(0,.35),[0,0,0],500);assert(vy>200);assert.equal(events.length,0);
feed([0,0,0],[0,0,0],110);assert.equal(m.state,'off');assert(events.includes('flight'));
const fixture=JSON.parse(zlib.gunzipSync(fs.readFileSync('tests/fixtures/prototype-round3-replay.json.gz')));
for(const r of fixture.captures.filter(r=>['lightBlue','lightRed','shake'].includes(r.id))){
 m.mode='nav';m.arm();events=[];const baseline=r.rows.slice(0,200).reduce((v,x)=>v.map((s,k)=>s+x[k]/200),[0,0,0]);feed(baseline,[0,0,0],1000);assert.equal(m.state,'ready',r.id);events=[];for(const row of r.rows)feed(row.slice(0,3),row.slice(3,6),1);feed(baseline,[0,0,0],500);
 const wanted={lightBlue:'select',lightRed:'back',shake:'home'}[r.id];assert.equal(events.filter(e=>e===wanted).length,r.id==='shake'?3:5,r.id+': '+events);
 assert(events.every(e=>e===wanted),r.id+' unexpected command '+events);
}
console.log('Remote motion: still grip, scrolling, tilt latching, air mouse, flight shutdown, real gentle taps and three shakes passed.');

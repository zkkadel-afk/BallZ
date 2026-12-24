const assert=require('node:assert/strict'),fs=require('node:fs'),{Session,rotate,G,R}=require('../dist/ball-twin/motion-engine.js');
const dt=1/800,Q=[0,0,0,1],still=[0,-G,0],zero=[0,0,0],near=(a,b,e)=>Math.abs(a-b)<=e;
function feed(s,a,g,q,n){for(let i=0;i<n;i++)assert(s.push(a,g,q,dt));}
const s=new Session();
assert(!s.push([NaN,0,0],zero,Q,dt));assert(!s.push(still,zero,Q,.2));assert.equal(s.t,0);
feed(s,[0,G,0],zero,[1,0,0,0],1000);assert(!s.ready);
feed(s,still,[0,1,0],Q,1000);assert(!s.ready);
feed(s,still,zero,Q,600);assert(!s.ready);
feed(s,[0,-G,0],[0,1,0],Q,50);assert.equal(s.setupProgress,0);
s.startCapture('floor+lift');
feed(s,still,zero,Q,900);assert(s.ready);assert.deepEqual(s.position,[0,R,0]);assert.equal(s.lastEvent.type,'reference');
feed(s,still,zero,Q,1600);assert.deepEqual(s.position,[0,R,0],'no stationary drift');
feed(s,[0,-(G+4),0],zero,Q,360);feed(s,[0,-(G-4),0],zero,Q,360);feed(s,still,zero,Q,400);
assert(s.position[1]>.5&&s.position[1]<.95);assert.equal(s.state,'held');assert.equal(s.lastEvent.type,'lift');assert.deepEqual(s.velocity,zero);
const height=s.position[1];feed(s,still,[0,-2,0],Q,400);assert.equal(s.state,'twist');assert(!s.orbit);assert.equal(s.avatarYaw,0);assert(near(height,s.position[1],.001));
let theta=0;for(let i=0;i<2514;i++){theta+=2*dt;const q=[0,Math.sin(theta/2),0,Math.cos(theta/2)];s.push([2.32,-G,0],[0,-2,0],q,dt);}
assert(s.orbit);assert(s.orbitRadius>.45&&s.orbitRadius<.7);assert(near(s.avatarYaw,Math.PI*2,.12));feed(s,still,zero,Q,400);
assert(!s.orbit);assert(s.orbitPose);assert.equal(s.lastEvent.type,'turn_end');
const cap=s.stopCapture();assert(cap.rawSamples.length>5000);assert(cap.samples.length<cap.rawSamples.length);assert(cap.rawSamples.every(x=>x.length===11));assert(cap.events.some(e=>e.type==='turn_start'));assert(cap.rawSamples[0][0]>=0);
const flight=new Session();feed(flight,still,zero,Q,900);feed(flight,[0,-(G+8),0],zero,Q,200);feed(flight,zero,zero,Q,320);assert(flight.flight);feed(flight,[0,-G*3.2,0],zero,Q,25);assert(!flight.flight);assert(near(flight.lastFlight.airtimeSeconds,.4,.005));assert(near(flight.lastFlight.equalHeightEstimateM,.1962,.005));assert(flight.events.some(e=>e.type==='impact'));assert(flight.position[1]>=R);
const shake=new Session();feed(shake,still,zero,Q,900);for(let k=0;k<7;k++)feed(shake,[k%2===0?8:-8,-G,0],zero,Q,100);
assert(shake.events.some(e=>e.type==='shake'));assert(shake.position.every(Number.isFinite));
for(let i=0;i<10;i++)feed(shake,[30,-G*2,30],[3,4,2],Q,400);assert(shake.position[0]<=.85&&shake.position[1]<=2.8&&shake.position[2]<=.7);
assert(rotate(Q,[0,-G,0])[1]>9.8);
s.reset();assert(!s.ready&&s.position[1]===R&&s.records.length===0&&s.rawTrace.length===0);
const html=fs.readFileSync('dist/index.html','utf8'),other=fs.readFileSync('dist/putt-club.html','utf8');
assert.equal(html,other);assert(fs.readFileSync('dist/console-shell/console.js','utf8').includes("launch({entry:soloEntries.find(e=>e.id==='twin')})"),'Twin opens from the console menu');assert(!html.includes('data-bz-roadmap="ball-twin"'));assert(!html.includes('data-bz-roadmap="earthball"'),'EarthBall shipped as Spin the World');for(const name of ['ball-beats','motion-canvas'])assert(html.includes('data-bz-roadmap="'+name+'"'));
assert(!html.includes('src="ball-twin/twin-renderer.js'));assert(html.includes('id="twinCapture" hidden'));
console.log('Ball Twin: red-up auto reference, invalid input, zero drift at rest, synthetic lift, wrist twist vs 360-degree body turn, flight, shake, bounds, full-rate capture, reset, lazy route and roadmap passed.');

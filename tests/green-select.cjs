/* Green-select parity checks: real sensor captures and attenuated impulses. */
const assert=require('node:assert/strict'),fs=require('node:fs'),zlib=require('node:zlib');
const {ImpactDetector,ShakeDetector}=require('../dist/motion-events');
const {MotionInput}=require('../dist/internet-engine');
const M=require('../dist/console-controls/motion-menu-core');global.BallZMenuMotion=M;
const G=9.81,dt=1/800;
function load(name){return JSON.parse(zlib.gunzipSync(fs.readFileSync(__dirname+'/fixtures/'+name+'.json.gz'))).captures;}
function replay(c,scale=1,priceDial=false){
 const baseline=c.rows.slice(0,100).reduce((v,r)=>v.map((s,k)=>s+r[k]/100),[0,0,0]),up=baseline.map(x=>x/Math.hypot(...baseline)),actions=[],events=[];
 const play=new MotionInput({Impact:ImpactDetector,Shake:ShakeDetector,menuShake:true});
 const nav=new M.ButtonNavigation(new MotionInput({Impact:ImpactDetector,Shake:ShakeDetector}),ShakeDetector);nav.start();play.start();
 function step(a,g){nav.push(a,g,dt,up);const result=nav.frame();if(result.action)actions.push(result.action);play.push(a,g,dt,priceDial);events.push(...play.drain().events.map(x=>x.color||x.type));}
 for(let i=0;i<380;i++)step(baseline,[0,0,0]);
 for(const r of c.rows)step(r.slice(0,3).map((v,k)=>baseline[k]+(v-baseline[k])*scale),r.slice(3,6));
 for(let i=0;i<700;i++)step(baseline,[0,0,0]);
 return {actions,events};
}
const expectation={red:['red','left'],blue:['blue','right'],groove:['groove','select'],lightRed:['red','left'],lightBlue:['blue','right'],lightGroove:['groove','select']};
for(const c of [...load('prototype-round3-replay'),...load('prototype-sensitive-validation')]){
 const result=replay(c),ex=expectation[c.id];
 if(ex||['quiet','shake','double'].includes(c.id))assert.deepEqual(replay(c,1,true),result,c.id+' Price dial must retain real tap/shake behavior');
 if(ex){assert.deepEqual(result.actions,Array(5).fill(ex[1]),c.id+' navigation');assert.deepEqual(result.events,Array(5).fill(ex[0]),c.id+' gameplay');}
 if(c.id==='quiet')assert.deepEqual(result,{actions:[],events:[]});
 if(c.id==='shake'){assert(result.actions.length&&result.actions.every(x=>x==='menu'));assert(result.events.length&&result.events.every(x=>x==='shake'));}
}
const validation=load('prototype-sensitive-validation');
const lightGreen=validation.find(c=>c.id==='lightGroove');
assert.deepEqual(replay(lightGreen,.5),{actions:Array(5).fill('select'),events:Array(5).fill('groove')});
const softer=replay(lightGreen,.35);assert(softer.actions.length>=4&&softer.actions.every(x=>x==='select'));assert(softer.events.length>=4&&softer.events.every(x=>x==='groove'));
for(const id of ['lightRed','lightBlue'])for(const scale of [.35,.5,1]){
 const r=replay(validation.find(c=>c.id===id),scale);assert(!r.actions.includes('select')&&!r.events.includes('groove'),id+' must not become green');
}
for(const c of load('prototype-flight-movement')){
 const r=replay(c);assert(!r.actions.includes('select')&&!r.events.includes('groove'),c.id+' must not select');
}
assert.deepEqual(fs.readFileSync('dist/motion-events.js'),fs.readFileSync('dist/release/worldtour-1/motion-events.js'));
assert.deepEqual(fs.readFileSync('dist/internet-engine.js'),fs.readFileSync('dist/release/worldtour-1/internet-engine.js'));
console.log('Green select: full-speed green/red/blue parity, five half-strength green taps, four or more at 35% acceleration, no green selection from red/blue, shake, or movement.');

// Clear, ordinary rotations preserve precisely the existing dial gain;
// the new tolerance is only needed when fast rotation hits a motion gate.
function cleanDial(on,gyro){
 const input=new MotionInput({Impact:ImpactDetector,Shake:ShakeDetector,menuShake:true});input.start();
 for(let i=0;i<800;i++)input.push([0,9.81,0],[0,gyro,0],dt,on);
 return input.drain();
}
for(const speed of [-12,-2,-.5,.5,2,12])assert.deepEqual(cleanDial(true,speed),cleanDial(false,speed));
console.log('Price dial: original normal/fine twist gain and every archived tap/shake action preserved.');

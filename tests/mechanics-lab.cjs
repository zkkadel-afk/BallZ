const assert=require('node:assert/strict');
const fs=require('node:fs');
const {PLAN,COLUMNS,Recorder}=require('../dist/mechanics/lab-core.js');
const base=[Math.SQRT1_2,0,0,Math.SQRT1_2],still=[9.81,0,0],raw=[0,0,0],dt=1/800;
const mul=([a,b,c,d],[w,x,y,z])=>[a*w-b*x-c*y-d*z,a*x+b*w+c*z-d*y,a*y-b*z+c*w+d*x,a*z+b*y-c*x+d*w];
const rotation=t=>mul(base,[Math.cos(t/2),0,Math.sin(t/2),0]);
const grav=([w,x,y,z])=>[2*(x*y+w*z),1-2*(x*x+z*z),2*(y*z-w*x)].map(v=>v*9.81);
let i=0,time=0;
function trace(rec,seconds,g=[0,0,0],pose=()=>base,a=null){
 for(let k=0;k<Math.round(seconds/dt);k++){time+=dt*1000;const q=pose(k*dt);rec.push({sampleIndex:++i,now:time,a:a||grav(q),g,q,rawG:raw,rawA:raw,dt});}
}
assert.equal(new Set(PLAN.map(t=>t.id)).size,PLAN.length);
for(const t of PLAN){assert(t.steps.length>1);assert(t.steps.reduce((n,s)=>n+s.seconds,0)<65);assert(t.steps.filter(s=>s.expected).length<=1);}
let r=new Recorder(PLAN.find(t=>t.id==='held-spin'),{surface:'Hard floor'},time);
r.setStage(0,time);trace(r,.45);assert.equal(r.detectors.putt.state,'ready','baseline arms from held pose — reason to gather data');
r.setStage(1,time);trace(r,.27,[0,6,0],t=>rotation(6*t));assert.equal(r.detectors.putt.state,'spent');
r.end(time);let e=r.export('matched');assert.equal(e.summary.detectors.putt.falseLaunches,1);assert.equal(e.summary.detectors.bowling.falseLaunches,1);
assert.equal(e.samples[0].length,COLUMNS.length);assert.equal(e.samples[0][2],0);assert(e.samples.at(-1)[2]===1);assert.equal(e.stages.length,2);
r=new Recorder(PLAN.find(t=>t.id==='soft-roll'),{surface:'Carpet'},time);
r.setStage(0,time);trace(r,.45);r.setStage(1,time);trace(r,.45);r.setStage(2,time);trace(r,.45);r.setStage(3,time);trace(r,.27,[0,1.4,0],t=>rotation(1.4*t));r.setStage(4,time);trace(r,.45);r.end(time);
e=r.export('matched');for(const d of Object.values(e.summary.detectors)){assert.equal(d.expected,1);assert.equal(d.launches,1);assert.equal(d.falseLaunches,0);}
assert.equal(e.environment.surface,'Carpet');assert(e.events.find(x=>x.classifier==='putt'&&x.to==='spent').result.power>4);
r=new Recorder(PLAN[0],{},time);r.setStage(0,time);trace(r,.5);
time+=1100;i+=4;trace(r,.2);r.end(time,'interrupted');e=r.export('uncertain');assert.equal(e.summary.gaps,1);assert.equal(e.summary.missingIndices,4);assert(e.summary.maxGapMs>1000);assert(e.events.some(x=>x.kind==='classifier-gap'));assert.equal(e.reason,'interrupted');
const n=e.samples.length;trace(r,.2);assert.equal(r.samples.length,n);
const html=fs.readFileSync('dist/mechanics-lab.html','utf8'),js=fs.readFileSync('dist/mechanics/lab.js','utf8');
for(const m of js.matchAll(/\bel\('([^']+)'\)/g))assert(html.includes('id="'+m[1]+'"'),'missing DOM node '+m[1]);
assert(html.indexOf('engine.js')<html.indexOf('mechanics/lab.js'));
console.log('Mechanics Lab: 14 labeled tests, raw/calibrated schema, real Putt and Bowling classifier baseline, expected/false launches, stage labels and gap detection verified.');

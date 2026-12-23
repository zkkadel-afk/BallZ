const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const {create}=require('../dist/console-controls/instruction-gate.js');
let now=0,shown=true,epoch=0;const gate=create({now:()=>now,visible:()=>shown,epoch:()=>epoch,readMs:2500});
const source=fs.readFileSync('dist/engine.js','utf8'),native=source.slice(source.indexOf('function autoAlign('),source.indexOf('function invRotate(')),phaseFn=source.slice(source.indexOf('function setPhase('),source.indexOf('// Give ordinary packet jitter'));
const modal={open:false,hidden:true,showModal(){assert(!this.hidden);this.open=true},close(){this.open=false}};
const remembered=new Map(),timers=new Map();let nextTimer=0;
const ctx={performance:{now:()=>now},setTimeout(fn,delay){assert.equal(delay,1200);timers.set(++nextTimer,fn);return nextTimer},clearTimeout(id){timers.delete(id)},alignmentReadGate:gate,alignmentReadMs:2500,alignmentDeviceId:null,device:{id:'new-ball'},localStorage:{getItem:k=>remembered.get(k),setItem:(k,v)=>remembered.set(k,v)},mag:a=>Math.hypot(...a),sub:(a,b)=>a.map((v,i)=>v-b[i]),alignmentSamples:800,phase:'connecting',autoPending:true,stationary:null,tiltMode:false,calDone:false,bias:null,impactDetector:{reset(){}},connectionTrace:{stages:{}},connectionMark(){},recordConnectionResult(){},navigationMark(){},align(a,manual){return !manual||Math.abs(a[1]/Math.hypot(...a))<=.5},status(){},onPhase(p){modal.hidden=p!=='calibrating'},$:id=>id==='calibration'?modal:null,syncRememberedUI(){}};
const policy=source.slice(source.indexOf('const alignedBalls='),source.indexOf('let liveSampleAt='));
vm.createContext(ctx);vm.runInContext(policy+native+phaseFn,ctx);
ctx.configureAlignment('new-ball',false);
ctx.setPhase('calibrating','Red faces you');assert(modal.open);
const push=(n,a=[0,0,9.81])=>{for(let i=0;i<n;i++)ctx.autoAlign([0,0,0],a)};
push(1600);assert(!ctx.calDone);assert.equal(ctx.stationary,null,'correct pose held before reading is ignored');
now=2499;push(800);assert(!ctx.calDone);now=2500;push(400);assert.equal(ctx.stationary.n,400);
shown=false;epoch++;push(40);assert.equal(ctx.stationary,null);now+=10000;shown=true;epoch++;
push(800);assert(!ctx.calDone);now+=2500;push(1600);assert(!ctx.calDone,"two seconds cannot skip the startup challenge");push(1199);assert(!ctx.calDone);push(1);assert(ctx.calDone);assert(!modal.open,'native ready closes calibration dialog');
ctx.calDone=false;ctx.autoPending=true;ctx.setPhase('calibrating','Red faces you');now+=2500;push(2800,[0,9.81,0]);assert(!ctx.calDone,'vertical pose still rejected');push(2800);assert(ctx.calDone);
// Returning startup still shows the 3.5-second challenge. Only an already-ready
// link recovery uses fresh 400-sample (0.5s) evidence, with the quiet fallback.
function restart(id,warm,recovery=false){ctx.calDone=false;ctx.autoPending=true;ctx.stationary=null;ctx.device={id};ctx.configureAlignment(id,warm,recovery);ctx.setPhase('calibrating','Red faces you');}
restart('new-ball',false);assert.equal(ctx.alignmentReadMs,0);assert.equal(ctx.alignmentSamples,2800);assert(modal.open,'returning startup shows the challenge');push(1600);assert(!ctx.calDone);push(1199);assert(!ctx.calDone);push(1);assert(ctx.calDone);
restart('new-ball',false,true);assert.equal(ctx.alignmentReadMs,0);assert.equal(ctx.alignmentSamples,400);assert(modal.hidden&&!modal.open,'remembered ball starts without a grip prompt');assert.equal(timers.size,1);
push(399);assert(!ctx.calDone);ctx.autoAlign([1.5,0,0],[0,0,9.81]);assert.equal(ctx.stationary,null,'movement still restarts warm calibration');
push(400,[0,9.81,0]);assert(!ctx.calDone,'invalid orientation never finishes warm alignment');
push(399);assert(!ctx.calDone);push(1);assert(ctx.calDone);assert(!modal.open&&modal.hidden);assert.equal(timers.size,0,'quick alignment cancels the fallback');
restart('old-authorized',true,true);assert.equal(ctx.alignmentReadMs,0);push(200);assert(!ctx.calDone);assert(!modal.open);
for(const [id,fn] of timers){timers.delete(id);fn()}assert(modal.open&&!modal.hidden,'slow or invalid pose reveals the original grip prompt');assert(!ctx.calDone);
restart('old-authorized',false,true);assert.equal(ctx.alignmentReadMs,0,'retry of same returning device does not restore delay');push(399);assert(!ctx.calDone);push(1);assert(ctx.calDone);
restart('different-new-ball',false);assert.equal(ctx.alignmentReadMs,2500);assert.equal(ctx.alignmentSamples,2800);assert(modal.open,'first-time ball still shows prompt immediately');push(800);assert(!ctx.calDone,'brand new ball still gets read-in');
restart('new-ball',false,true);push(399);shown=false;epoch++;push(50);assert.equal(ctx.stationary,null);shown=true;epoch++;push(1);push(399);assert(!ctx.calDone);push(1);assert(ctx.calDone,'warm visible return uses fresh samples without an artificial wait');
assert.equal(remembered.get('ballz-aligned-v1:new-ball'),'1');
const coach=require('../dist/console-controls/connection-ux.js');
assert.equal(coach.alignmentCoachView({reading:true}).message,'Waiting for motion');
console.log('Calibration: first-time reading window, returning startup 2800 samples, ready link recovery 400 samples, same-device retry, different device, hidden-tab reset, valid pose checks and modal lifecycle passed.');

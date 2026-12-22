const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const {Blob}=require('node:buffer');
const ids=new Set([...fs.readFileSync('dist/index.html','utf8').matchAll(/\bid="([^"]+)"/g)].map(x=>x[1])),nodes=new Map(),storage=new Map(),blobs=[],downloads=[];
const canvasCtx={clearRect(){},fillRect(){},beginPath(){},moveTo(){},lineTo(){},stroke(){},fillText(){}};
function element(){return {textContent:'',value:'',hidden:false,disabled:false,style:{},children:[],width:960,height:240,append(...x){this.children.push(...x)},replaceChildren(){this.children=[]},setAttribute(){},remove(){},click(){downloads.push(this.download)},scrollIntoView(){},getContext(){return canvasCtx;}};}
let clock=0;const ctx=vm.createContext({$:id=>{assert(ids.has(id),'Unknown DOM id '+id);if(!nodes.has(id))nodes.set(id,element());return nodes.get(id);},document:{body:element(),createElement:element},performance:{now:()=>clock},page:"studio",localStorage:{getItem:k=>storage.get(k),setItem:(k,v)=>storage.set(k,v)},accel:[0,9.81,0],gyro:[0,0,0],q:[1,0,0,0],sampleNo:0,rotate:v=>v,invRotate:v=>v,confirm:()=>true,Blob,URL:{createObjectURL:b=>{blobs.push(b);return 'blob:test';},revokeObjectURL(){}},setTimeout(){}});
for(const f of ['motion-events.js','flight-metrics.js','intelligence.js','calibration-profile.js','studio.js'])vm.runInContext(fs.readFileSync('dist/'+f,'utf8'),ctx);
const run=code=>vm.runInContext(code,ctx);
run('studioPhase("ready");studioBegin()');clock+=3001;run('studioCaptureFrame(performance.now())');run('for(let n=0;n<4800;n++){sampleNo++;studioSample();}');clock+=6000;run('studioCaptureFrame(performance.now())');
assert.equal(run('studioSaved.records.quiet.evaluation.state'),'reference-match');assert.equal(run('studioSaved.records.quiet.summary.sampleCount'),4800);assert(storage.get('ballz-calibration-studio-v1'));
run('$("studioReference").value="1.2";$("studioCompare").onclick()');assert.equal(run('studioSaved.records.quiet.evaluation.state'),'review');run('$("studioReference").value="1";$("studioCompare").onclick()');assert.equal(run('studioSaved.records.quiet.evaluation.state'),'reference-match');
run('studioSelect(iCalTests.findIndex(t=>t.id==="xMinus"));studioBegin()');clock+=3001;run('studioCaptureFrame(performance.now())');run('accel=[-9.81,0,0];for(let n=0;n<3200;n++){sampleNo++;studioSample();}');clock+=4000;run('studioCaptureFrame(performance.now())');assert.equal(run('studioSaved.records.xMinus.reference'),-9.81);assert.equal(run('studioSaved.records.xMinus.evaluation.state'),'reference-match');
// Realistic time + packet cadence; guide must not arm on stale, opposite or moving readings.
function feedPose(a,g,ms){run('accel='+JSON.stringify(a)+';gyro='+JSON.stringify(g));for(let n=0;n<Math.ceil(ms/20);n++){clock+=20;run('for(let k=0;k<16;k++){sampleNo++;studioSample();}studioFrame(performance.now())');}}
run('studioSelect(iCalTests.findIndex(t=>t.id==="xPlus"))');
feedPose([-9.81,0,0],[0,0,0],1800);assert.equal(run('studioCapture'),null);assert.equal(nodes.get('poseTargetLabel').textContent,'Wrong side');
feedPose([9.81,0,0],[0,1,0],1800);assert.equal(run('studioCapture'),null);
feedPose([9.81,0,0],[0,0,0],800);assert.equal(run('studioCapture'),null);
clock+=1000;run('studioFrame(performance.now())');assert.equal(run('studioCapture'),null);
feedPose([9.81,0,0],[0,0,0],1600);assert.equal(run('studioCapture?.autoPose'),true);
feedPose([0,9.81,0],[0,.7,0],500);assert.equal(run('studioCapture'),null);assert.equal(run('studioSaved.records.xPlus'),undefined);
feedPose([9.5,.08,-.06],[0,0,0],5800);assert.equal(run('studioSaved.records.xPlus.complete'),true);assert.equal(run('studioCapture'),null);
feedPose([9.5,.08,-.06],[0,0,0],1800);assert.equal(run('studioCapture'),null);
// Saved poses must keep the live target moving without automatically replacing the recording.
const settledLeft=nodes.get('poseDot').style.left,settledTop=nodes.get('poseDot').style.top;
feedPose([0,9.81,0],[0,0,0],800);
assert.notEqual(nodes.get('poseDot').style.left,settledLeft);
assert.equal(nodes.get('poseTargetLabel').textContent,'Move toward center');
feedPose([9.5,-.08,.06],[0,0,0],1800);assert.notEqual(nodes.get('poseDot').style.top,settledTop);
assert.equal(run('studioCapture'),null);assert.equal(run('studioSaved.records.xPlus.complete'),true);
clock+=1000;run('studioFrame(performance.now())');assert(nodes.get('poseDot').hidden);
console.log('Saved pose target stays live, does not overwrite recording, and hides stale dot.');
run('studioSelect(iCalTests.findIndex(t=>t.id==="zMinus"));$("poseAuto").checked=false;$("poseAuto").onchange()');
feedPose([0,0,-9.81],[0,0,0],2000);assert.equal(run('studioCapture'),null);
run('studioSelect(iCalTests.findIndex(t=>t.id==="zPlus"));page="lab"');
feedPose([0,0,9.81],[0,0,0],2000);assert.equal(run('studioCapture'),null);run('page="studio"');
console.log('Automatic alignment: opposite orientation, movement, stale samples, steady capture, drift retry, no overwrite, manual opt-out, and page gating passed.');
for(const label of ['Spin','Shake'])for(let r=0;r<3;r++){run('$("gestureName").value='+JSON.stringify(label)+';gestureBegin("train")');clock+=3001;run('gestureFrame(performance.now())');run(label==='Spin'?'for(let n=0;n<2000;n++){accel=[0,9.81,0];gyro=[n<1500?5:0,0,0];sampleNo++;studioSample();}':'for(let n=0;n<2000;n++){gyro=[0,0,0];accel=[n<1500?20*Math.sin(n*.08):0,9.81,0];sampleNo++;studioSample();}');clock+=2500;run('gestureFrame(performance.now())');}
assert.equal(run('studioSaved.gestures.length'),2);assert.equal(run('studioSaved.gestures[0].examples.length'),3);
run('gestureBegin("recognize")');clock+=3001;run('gestureFrame(performance.now())');run('for(let n=0;n<2000;n++){accel=[0,9.81,0];gyro=[n<1500?5:0,0,0];sampleNo++;studioSample();}');clock+=2500;run('gestureFrame(performance.now())');assert(nodes.get('gestureResult').textContent.includes('Candidate: Spin'));
run('studioDownload(false);studioDownload(true)');
(async()=>{const reports=await Promise.all(blobs.map(async b=>JSON.parse(await b.text())));assert.equal(reports[0].recordings.length,3);assert.equal(reports[0].gestureModels.length,2);assert.equal(reports[1].sampleCaptures.length,3);assert(downloads.every(x=>x.startsWith('BallZ-calibration-')));run('studioPhase("disconnected")');assert(nodes.get('studioStart').disabled);
const fixture=require('./fixtures/prototype-foundation.json').records;
run('studioUseDevice("prototype-A");studioSaved.records='+JSON.stringify(fixture)+';studioPersist()');assert(run('studioUnitCorrection("prototype-A")'));
run('studioUseDevice("other-ball-B")');assert.equal(run('studioUnitCorrection("other-ball-B")'),null);assert.equal(run('Object.keys(studioSaved.records).length'),0);
assert.equal(run('studioUnitCorrection("prototype-A")'),null);
run('studioUseDevice("prototype-A")');assert(run('studioUnitCorrection("prototype-A")'));assert.equal(run('Object.keys(studioSaved.records).length'),9);
console.log('Per-ball storage and correction isolation passed.');
// A deliberate early finish is a complete movement test, even if it misses its expected count.
run('studioUseDevice("finish-test");studioPhase("ready");studioSelect(iCalTests.findIndex(t=>t.id==="lightRed"));studioBegin()');clock+=3001;run('studioCaptureFrame(performance.now())');
feedPose([0,9.81,0],[0,0,0],2200);assert.equal(nodes.get('studioStop').textContent,'Finish & save');assert(!nodes.get('studioStop').disabled);
run('$("studioStop").onclick()');assert.equal(run('studioSaved.records.lightRed.complete'),true);assert.equal(run('studioSaved.records.lightRed.completionMode'),'user-finished');assert.equal(run('studioSaved.records.lightRed.evaluation.state'),'review');
// Recover exact completed movement counts from old short captures, without fabricating missing taps.
run('studioSaved.records.shake={id:"shake",reference:3,complete:false,reason:"Stopped by user",summary:{sampleCount:5893,shakes:3,flights:0,redTaps:0,blueTaps:0,grooveTaps:0}};studioRecoverCountMatches()');
assert.equal(run('studioSaved.records.shake.complete'),true);assert.equal(run('studioSaved.records.shake.evaluation.state'),'reference-match');assert.equal(run('studioSaved.records.shake.completionMode'),'recovered-target-count');
console.log('Manual finish accepts short completed movements; legacy exact counts recover; misses remain review rather than fabricated matches.');
run('studioSelect(iCalTests.findIndex(t=>t.id==="spinX"))');feedPose([9.81,0,0],[0,0,0],1800);
assert.equal(run('studioCapture'),null);assert(nodes.get('poseAutoWrap').hidden);assert(!nodes.get('poseGuide').hidden);
run('studioBegin()');clock+=3001;run('studioCaptureFrame(performance.now())');
feedPose([9.81,0,0],[Math.PI,0,0],6000);assert(!nodes.get('rotationGuide').hidden);assert(nodes.get('poseGuide').hidden);assert(nodes.get('rotationStatus').textContent.includes('Perfect'));feedPose([9.81,0,0],[0,0,0],400);
run('$("studioStop").onclick()');assert.equal(run('studioSaved.records.spinX.evaluation.state'),'reference-match');assert(!nodes.get('poseGuide').hidden);
console.log('Rotation positioning remains manual; live axis guide switches during recording; three counted turns match.');
run('studioSelect(iCalTests.findIndex(t=>t.id==="tumble"))');assert.equal(nodes.get('studioNext').textContent,'Finish round');assert(!nodes.get('studioNext').disabled);
run('$("studioNext").onclick()');assert(nodes.get('studioExportRoundMessage').textContent.includes('recorded'));assert(!nodes.get('studioAdvanceRound').hidden);
run('$("studioAdvanceRound").onclick()');assert.equal(run('iCalTests[studioSelection].id'),'flight');assert(!nodes.get('flightGuide').hidden);
console.log('Last test Finish round reveals export/next round controls, including incomplete rounds; next round opens flight guide.');


run('studioPhase("ready");page="lab";studioResetLive();studioUseDevice("motion-test-device")');
feedPose([0,0,0],[0,0,2],400);feedPose([0,9.81,0],[0,0,0],300);
assert.equal(run('studioSaved.motionLog.at(-1).kind'),'flight');
assert(run('studioSaved.motionLog.at(-1).peakFlightRPM')>0);
run('for(let n=0;n<1000;n++)studioMotionLogSample([0,9.81,0],[0,4,0],0);for(let n=0;n<300;n++)studioMotionLogSample([0,9.81,0],[0,0,0],0)');
assert.equal(run('studioSaved.motionLog.at(-1).kind'),'possible-roll');
run('studioSamples.set("discovery",{id:"discovery",recordedAt:"2026-12-20T23:00:00.000Z",rows:Array.from({length:9536},(_,i)=>[0,9.81,0,0,i<9000?3:0,0,0,9.81,0,0,0,1,0,0,0])});$("gestureName").value="Wand gesture";gestureImportDiscovery()');
assert.equal(run('studioSaved.gestures[0].duration'),12);assert.equal(run('studioSaved.gestures[0].examples.length'),1);
run('gestureImportDiscovery()');assert.equal(run('studioSaved.gestures[0].examples.length'),1);
console.log('Motion history stores spin/flight and possible roll, long discovery import and duplicate rejection passed.');
const previousStorage=new Map([['ballz-device','legacy-prototype'],['ballz-calibration-studio-v1',JSON.stringify({records:fixture,gestures:[],circumferenceCm:null})]]);
const oldCtx=vm.createContext({$:ctx.$,document:ctx.document,performance:ctx.performance,page:'studio',localStorage:{getItem:k=>previousStorage.get(k),setItem:(k,v)=>previousStorage.set(k,v)},accel:[0,9.81,0],gyro:[0,0,0],q:[1,0,0,0],sampleNo:0,rotate:v=>v,invRotate:v=>v,confirm:()=>true,Blob,URL:ctx.URL,setTimeout(){}});
for(const f of ['motion-events.js','flight-metrics.js','intelligence.js','calibration-profile.js','studio.js'])vm.runInContext(fs.readFileSync('dist/'+f,'utf8'),oldCtx);
assert(vm.runInContext('studioUnitCorrection("legacy-prototype")',oldCtx));assert(previousStorage.get('ballz-calibration-device-v2:legacy-prototype'));assert(previousStorage.get('ballz-calibration-studio-v1'));
vm.runInContext('studioUseDevice("brand-new-ball")',oldCtx);assert.equal(vm.runInContext('studioUnitCorrection("brand-new-ball")',oldCtx),null);
console.log('Legacy report migration preserves the original and never assigns its correction to a new ball.');


console.log('Synthetic Studio UI: countdown, capture, reference re-comparison, negative-axis reference, storage, custom training and recognition, both exports, disconnect reset passed.');})().catch(err=>{console.error(err);process.exitCode=1});

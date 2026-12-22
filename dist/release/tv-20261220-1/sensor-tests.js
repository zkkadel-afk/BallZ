/* Labeled recordings plus independent, experimental event candidates.
   No camera, microphone or network submission. All analysis is local. */
const TESTS=[
 {id:'still',title:'Stillness',duration:6,instruction:'Place the ball on a stable surface. Leave it completely still.'},
 {id:'red-up',title:'Red facing up',duration:6,instruction:'Hold the red side straight up, then keep the ball still.'},
 {id:'blue-up',title:'Blue facing up',duration:6,instruction:'Hold the blue side straight up, then keep the ball still.'},
 {id:'red-taps',title:'Red taps',duration:10,instruction:'Tap the red side five times, about one second apart.'},
 {id:'blue-taps',title:'Blue taps',duration:10,instruction:'Tap the blue side five times, about one second apart.'},
 {id:'groove-taps',title:'Green groove taps',duration:10,instruction:'Tap directly on the green line five times, about one second apart.'},
 {id:'double-tap',title:'Double taps',duration:10,instruction:'Tap red twice quickly. Repeat three times, pausing between pairs.'},
 {id:'shake',title:'Shake',duration:8,instruction:'Shake the ball back and forth three separate times, with pauses.'},
 {id:'spin',title:'Clean spin',duration:10,instruction:'Hold the ball securely. Rotate it around one axis for three full turns.'},
 {id:'tumble',title:'Tumble',duration:8,instruction:'Hold the ball securely and rotate it in changing directions.'},
 {id:'toss',title:'Toss and catch',duration:12,instruction:'Make three very small upward tosses and catch the ball gently. Stay clear of people and objects.'},
 {id:'roll',title:'Roll',duration:10,instruction:'Roll the ball gently along its green groove on a clear, flat surface. Let it stop.'},
];
const hz=800, sec=n=>n/hz, fmt=(v,d=2)=>Number(v).toFixed(d);
class TrialAnalysis{
 constructor(){this.n=0;this.accelMin=Infinity;this.accelMax=0;this.omegaMax=0;this.still=0;this.upVotes={red:0,blue:0,groove:0,other:0};this.taps=[];this.doubleTaps=[];this.lastPair=-Infinity;this.flight=null;this.flights=[];this.path=0;this.axisSum=[0,0,0];this.rolling=0;this.shakeDetector=new ShakeDetector();}
 tap(t,n){
  const prev=this.taps.at(-1);this.taps.push({sample:n,color:t.color,forceG:t.force,side:t.side});
  if(prev&&prev.color===t.color&&n-prev.sample>=.08*hz&&n-prev.sample<=.42*hz&&prev.sample>this.lastPair){this.doubleTaps.push({sample:n,intervalSeconds:sec(n-prev.sample),color:t.color});this.lastPair=n;}
 }
 push(a,g,pole,bodyUp){
  const i=++this.n,am=Math.hypot(...a),sp=Math.hypot(...g),gs=am/9.81;
  this.accelMin=Math.min(this.accelMin,gs);this.accelMax=Math.max(this.accelMax,gs);this.omegaMax=Math.max(this.omegaMax,sp);
  if(sp<.25&&Math.abs(gs-1)<.12){this.still++;let y=bodyUp[1];this.upVotes[y<-.85?'red':y>.85?'blue':Math.abs(y)<.17?'groove':'other']++;}
  if(sp>1.5){this.path+=sp/hz;for(let k=0;k<3;k++)this.axisSum[k]+=g[k]/hz;if(Math.abs(g[1])/sp>.8&&Math.abs(pole[1])<.35)this.rolling+=sp/hz;}
  // Flight candidates: sustained near-weightlessness (at least 100 ms); landing is only an impact candidate, not a proven catch.
  if(gs<.35){if(!this.flight)this.flight={start:i,low:0};this.flight.low++;}
  else if(this.flight){
   const f=this.flight;this.flight=null;
   if(f.low>=hz*.10){const t=sec(f.low);this.flights.push({startSample:f.start,endSample:i,airtimeSeconds:t,equalHeightEstimateM:9.81*t*t/8,exitG:gs,peakAfterG:gs});}
  }
  const last=this.flights.at(-1);if(last&&i-last.endSample<hz*.15)last.peakAfterG=Math.max(last.peakAfterG,gs);
  // Sustained high-pass motion windows distinguish shaking from brief impact spikes.
  this.shakeDetector.push(a);
 }
 summary(){
  const n=Math.max(1,this.n),axis=this.path?Math.min(1,Math.hypot(...this.axisSum)/this.path):0,turns=this.path/(Math.PI*2);
  return {samples:this.n,stillFraction:this.still/n,upVotes:this.upVotes,taps:this.taps,doubleTaps:this.doubleTaps,shakeEpisodes:this.shakeDetector.episodes,flights:this.flights,rotations:turns,axisCoherence:axis,grooveRollTurns:this.rolling/(Math.PI*2),minG:Number.isFinite(this.accelMin)?this.accelMin:0,maxG:this.accelMax,peakRPM:this.omegaMax*60/(2*Math.PI)};
 }
}
let testIndex=0,testRun=null,testRecords=[],testLatest=null,testPhaseValue='disconnected';
function testUpdateList(){
 const list=$('testList');list.replaceChildren();
 for(const [i,t] of TESTS.entries()){
  const done=testRecords.some(r=>r.testId===t.id&&r.complete);const b=document.createElement('button');b.className='test-step'+(i===testIndex?' active':'')+(done?' complete':'');b.disabled=!!testRun;
  b.setAttribute('aria-current',i===testIndex?'step':'false');const title=document.createElement('span');title.textContent=t.title;const mark=document.createElement('span');mark.className='step-status';mark.textContent=done?'Recorded':'';
  b.append(title,mark);b.onclick=()=>testSelect(i);list.append(b);
 }
 const done=TESTS.filter(t=>testRecords.some(r=>r.testId===t.id&&r.complete)).length;
 $('testProgress').textContent=done+' / '+TESTS.length+' recorded';
 $('testSaved').textContent=testRecords.length?testRecords.length+' recordings in this tab. Download before reloading.':'No recordings yet.';
 $('testExport').disabled=!testRecords.length||!!testRun;$('testRawExport').disabled=$('testExport').disabled;$('testClear').disabled=!testRecords.length||!!testRun;
}
function testButtons(){
 $('testStart').disabled=testPhaseValue!=='ready'||!!testRun;
 $('testStart').textContent=testLatest?'Repeat test':'Start test';
 $('testStop').hidden=!testRun;$('testNext').disabled=!!testRun||testIndex===TESTS.length-1;
}
function testSelect(i){
 if(testRun)return;testIndex=i;const t=TESTS[i];$('testTitle').textContent=t.title;$('testInstruction').textContent=t.instruction;
 testLatest=testRecords.filter(r=>r.testId===t.id).at(-1)||null;
 $('testState').textContent=testLatest?'Recorded':'Ready';$('testTimer').textContent=t.duration+'s';
 $('testHint').textContent=testPhaseValue==='ready'?'Press Start. You have three seconds to get ready.':'Connect your ball to start.';
 $('testSamples').textContent=testLatest?.summary.samples||0;
 testShowResults(testLatest);testButtons();testUpdateList();
}
function testShowResults(r){
 $('testResults').hidden=!r;if(!r)return;const s=r.summary,rows=[];
 const taps=color=>s.taps.filter(t=>t.color===color).length;
 const row=(k,v)=>rows.push([k,String(v)]);
 switch(r.testId){
 case 'still':row('Stillness',fmt(s.stillFraction*100,1)+'%');row('Detected taps',s.taps.length);row('Peak angular speed',fmt(s.peakRPM,1)+' RPM');break;
 case 'red-up':case 'blue-up':{const v=s.upVotes,top=Object.entries(v).sort((a,b)=>b[1]-a[1])[0];row('Most common up-facing side',top[1]?top[0]:'Uncertain');row('Stable readings',fmt(100*s.stillFraction,1)+'%');break;}
 case 'red-taps':case 'blue-taps':case 'groove-taps':case 'double-tap':row('Red / blue / groove taps',taps('red')+' / '+taps('blue')+' / '+taps('groove'));row('Double-tap pairs',s.doubleTaps.length);row('Peak impact acceleration',s.taps.length?fmt(Math.max(...s.taps.map(t=>t.forceG)),1)+' g':'—');break;
 case 'shake':row('Shake episodes',s.shakeEpisodes.length);row('Sustained activity',fmt(s.shakeEpisodes.reduce((n,r)=>n+r.activeWindows,0)*.05,2)+'s');break;
 case 'spin':case 'tumble':row('Total angular travel',fmt(s.rotations)+' turns');row('Peak speed',fmt(s.peakRPM,1)+' RPM');row('Single-axis consistency',fmt(s.axisCoherence*100,1)+'%');break;
 case 'toss':row('Free-flight candidates',s.flights.length);s.flights.slice(0,8).forEach((f,i)=>row('Flight '+(i+1),fmt(f.airtimeSeconds)+'s · ~'+fmt(f.equalHeightEstimateM*100,0)+' cm*'));row('Catch vs. drop','Not yet confirmed');break;
 case 'roll':row('Groove-aligned angular travel',fmt(s.grooveRollTurns)+' turns');row('Estimated distance',fmt(s.grooveRollTurns)+' ball circumferences*');break;
 }
 row('Sensor coverage',fmt(s.samples/(r.duration*hz)*100,0)+'% of planned samples');
 if(r.testId==='toss'||r.testId==='roll')row('* Estimate',r.testId==='toss'?'Equal launch/catch height only':'Assumes rolling without slipping');
 $('testResultRows').replaceChildren();
 for(const [k,v] of rows){const e=document.createElement('div');e.className='test-result-row';const a=document.createElement('span'),b=document.createElement('strong');a.textContent=k;b.textContent=v;e.append(a,b);$('testResultRows').append(e);}
 $('testNote').value=r.note||'';
}
function testStart(){
 if(testRun||testPhaseValue!=='ready')return;const t=TESTS[testIndex];testLatest=null;$('testResults').hidden=true;
 testRun={test:t,phase:'countdown',begin:performance.now()+3000,raw:[],taps:[],analysis:new TrialAnalysis(),meta:null};
 $('testState').textContent='Get ready';$('testTimer').textContent='3';$('testHint').textContent='Do the movement when the timer turns to GO.';testButtons();testUpdateList();
}
function testFinish(reason,complete=false){
 const r=testRun;if(!r)return;testRun=null;
 if(r.phase==='recording'&&r.raw.length){
  testLatest={testId:r.test.id,title:r.test.title,instruction:r.test.instruction,duration:r.test.duration,recordedAt:new Date().toISOString(),complete:complete&&r.raw.length>=r.test.duration*hz*.85,stopReason:reason,metadata:{...r.meta,detectorVersion:4},summary:r.analysis.summary(),raw:r.raw,note:''};
  testRecords.push(testLatest);$('testState').textContent=testLatest.complete?'Recorded':'Partial recording';$('testHint').textContent=testLatest.complete?'Review the result, then go to the next test.':'Recording stopped early. Repeat this test for a complete capture.';$('testTimer').textContent='Done';testShowResults(testLatest);
 }else{$('testState').textContent='Ready';$('testHint').textContent='Start when you are ready.';$('testTimer').textContent=r.test.duration+'s';}
 testButtons();testUpdateList();
}
function testPhase(p){testPhaseValue=p;if(p!=='ready'&&testRun)testFinish('Connection or alignment interrupted');testButtons();if(p==='ready'&&!testRun&&!testLatest)$('testHint').textContent='Press Start. You have three seconds to get ready.';}
function testLeave(){if(testRun)testFinish('Left test page');}
function testFrame(now){
 $('testAccel').textContent=testPhaseValue==='ready'?fmt(Math.hypot(...accel)/9.81)+' g':'—';$('testSpeed').textContent=testPhaseValue==='ready'?fmt(Math.hypot(...gyro)*60/(2*Math.PI),0)+' RPM':'—';
 if(!testRun)return;
 const r=testRun;
 if(r.phase==='countdown'){if(now<r.begin){$('testTimer').textContent=String(Math.ceil((r.begin-now)/1000));return;}
  r.phase='recording';r.start=now;r.end=now+r.test.duration*1000;r.meta={sampleRateHz:hz,initialQuaternion:[...q],gyroBias:[...bias],axisMapping:'raw X, -raw Z, raw Y',accelScale:[.009460614,.009535537,.0096242045],gyroScale:.00244346,unitCorrection:typeof activeUnitCorrection!=='undefined'?activeUnitCorrection:null,tiltMode,firstSampleNumber:sampleNo+1};
  $('testState').textContent='GO';$('testHint').textContent='Perform the movement now.';
 }
 $('testTimer').textContent=Math.max(0,(r.end-now)/1000).toFixed(1);$('testSamples').textContent=r.raw.length;
 if(now>=r.end)testFinish('Time elapsed',true);
}
function testSample(g,a){
 const r=testRun;if(!r||r.phase!=='recording')return;
 // Bound data even if browser paint is paused.
 if(r.raw.length>=r.test.duration*hz+800)return;
 r.raw.push([...g,...a]);r.analysis.push(accel,gyro,rotate([0,1,0]),invRotate([0,1,0]));
}
function testTap(t){const r=testRun;if(r?.phase==='recording')r.analysis.tap(t,r.raw.length+1);}
$('testStart').onclick=testStart;$('testStop').onclick=()=>testFinish('Stopped by user');$('testNext').onclick=()=>testSelect(Math.min(TESTS.length-1,testIndex+1));
$('testNote').oninput=e=>{if(testLatest)testLatest.note=e.target.value.slice(0,2000);};
function downloadTestReport(includeRaw){
 const recordings=testRecords.map(({raw,...record})=>includeRaw?{...record,raw}:{...record,rawSampleCount:raw.length});
 const payload={format:includeRaw?'BallZ sensor test v1':'BallZ sensor test summary v1',sampleFormat:['gyroRawX','gyroRawY','gyroRawZ','accelRawX','accelRawY','accelRawZ'],calibration:'Independent approximation, not factory calibrated',access:'Local recording exported by user',recordingCount:recordings.length,completeCount:recordings.filter(r=>r.complete).length,sampleCount:testRecords.reduce((n,r)=>n+r.raw.length,0),rawSamplesIncluded:includeRaw,recordings};
 const url=URL.createObjectURL(new Blob([JSON.stringify(payload,null,includeRaw?0:2)],{type:'application/json'})),a=document.createElement('a');
 a.href=url;a.download='BallZ-'+(includeRaw?'raw-sensor-data':'test-summary')+'-'+new Date().toISOString().replace(/[:.]/g,'-')+'.json';document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),30000);
}
$('testExport').onclick=()=>downloadTestReport(false);
$('testRawExport').onclick=()=>downloadTestReport(true);
$('testClear').onclick=()=>{if(confirm('Clear all test recordings? Download them first if needed.')){testRecords=[];testSelect(testIndex);}};
testSelect(0);

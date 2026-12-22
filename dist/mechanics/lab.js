/* Runs on a separate page using the actual Ball2 BLE decoder. No game state,
   scorecards, calibration writes, uploads, or requests to an external server. */
'use strict';
const ML=window.BallZMechanicsLab, tests=ML.PLAN;
const sessionId=(globalThis.crypto?.randomUUID?.()||Date.now().toString(36));
let records=[],index=0,mode='idle',recorder=null,stageIndex=-1,deadline=0,stageStart=0,lastSampleAt=-Infinity,connectionReady=false,latest=null,lastRender=0,storageFailed=false,db=null,saveBusy=false;
let audio=null,utterance=null;
const now=()=>performance.now(),test=()=>tests[index],el=id=>document.getElementById(id);
const done=(t,s=el('surface').value)=>records.some(r=>r.testId===t.id&&r.environment.surface===s&&r.confirmation==='matched'&&!r.reason);
const clamp=(n,a,b)=>Math.max(a,Math.min(b,n));
function studioUnitCorrection(id){
 try{const saved=JSON.parse(localStorage.getItem('ballz-calibration-device-v2:'+encodeURIComponent(id))||'null');return BallZCalibration.fit(saved?.records)}catch{return null}
}
function cue(modeName,title,detail,symbol='●',timer='',progress=0){
 const box=el('cue');box.dataset.mode=modeName;el('cueTitle').textContent=title;el('cueDetail').textContent=detail;el('cueSymbol').textContent=symbol;el('cueTime').textContent=timer;el('cueProgress').style.width=clamp(progress,0,100)+'%';
}
function sound(){
 try{if(!audio)audio=new(window.AudioContext||window.webkitAudioContext)();if(audio.state==='suspended')audio.resume().catch(()=>{});
 const osc=audio.createOscillator(),gain=audio.createGain();osc.type='sine';osc.frequency.value=750;gain.gain.setValueAtTime(.095,audio.currentTime);gain.gain.exponentialRampToValueAtTime(.001,audio.currentTime+.16);osc.connect(gain);gain.connect(audio.destination);osc.start();osc.stop(audio.currentTime+.17);}catch{}
}
function say(text){
 sound();
 if(!el('voice').checked||!window.speechSynthesis||!window.SpeechSynthesisUtterance)return;
 try{speechSynthesis.cancel();utterance=new SpeechSynthesisUtterance(text);utterance.rate=1.08;speechSynthesis.speak(utterance)}catch{}
}
function stageList(){
 el('stages').replaceChildren(...test().steps.map((s,i)=>{
  const node=document.createElement('div');node.className='stage'+(i<stageIndex?' done':i===stageIndex?' current':'');
  const bar=document.createElement('i'),name=document.createElement('span');name.textContent=s.title;node.append(bar,name);return node;
 }));
}
function list(){
 el('testList').replaceChildren(...tests.map((t,i)=>{
  const b=document.createElement('button'),ok=done(t);b.type='button';b.className='testrow'+(i===index?' active':'')+(ok?' done':'');b.disabled=mode!=='idle'||saveBusy;
  const m=document.createElement('span');m.className='mark';m.textContent=ok?'✓':(i+1)+'.';
  const title=document.createElement('span');title.textContent=t.title;b.append(m,title);b.onclick=()=>select(i);return b;
 }));
 const count=tests.filter(t=>done(t)).length;
 el('progressText').textContent=count+' / '+tests.length;el('progressBar').style.width=(count/tests.length*100)+'%';
 el('export').textContent='Download recordings ('+records.length+')';el('export').disabled=!records.length||saveBusy;el('clear').disabled=!records.length||mode!=='idle'||saveBusy;
}
function updateControls(){
 const fresh=connectionReady&&now()-lastSampleAt<900&&!document.hidden;
 el('start').disabled=!fresh||mode!=='idle'||saveBusy;el('start').hidden=mode!=='idle';el('next').hidden=mode!=='idle';el('next').disabled=mode!=='idle'||index===tests.length-1;
 el('cancel').hidden=!['arming','active'].includes(mode);el('review').hidden=mode!=='review';el('surface').disabled=mode!=='idle'||saveBusy;
 el('confirm').disabled=saveBusy||!!recorder?.reason;el('repeat').disabled=saveBusy;el('uncertain').disabled=saveBusy;
 el('signal').textContent=fresh?'Live':connectionReady?'Waiting':'Offline';el('signal').dataset.good=String(fresh);
}
function idle(){
 mode='idle';stageIndex=-1;recorder=null;el('notes').value='';
 el('testTitle').textContent=test().title;el('testNumber').textContent='TEST '+(index+1)+' OF '+tests.length;
 el('status').textContent=done(test())?'Confirmed':'Waiting';
 const seconds=test().steps.reduce((n,s)=>n+s.seconds,0);
 cue('idle',connectionReady?'Ready for this test':'Connect Ball2',connectionReady?test().setup+' Press Start, then follow the prompts. About '+seconds+' seconds.':'Use the same ball you play with. Keep this tab visible.','●',connectionReady?'Ready':'Waiting');
 el('samples').textContent='0';el('storage').textContent='Not recording';el('puttState').textContent='—';el('bowlState').textContent='—';el('launches').textContent='—';stageList();list();updateControls();
}
function select(i){if(mode!=='idle'||saveBusy)return;index=clamp(i,0,tests.length-1);idle();}
function moveNext(){
 const next=tests.findIndex((t,i)=>i>index&&!done(t)),earlier=tests.findIndex(t=>!done(t));
 const i=next>=0?next:earlier>=0?earlier:Math.min(index+1,tests.length-1);
 index=i;idle();
 if(tests.every(t=>done(t))){cue('idle','Testing complete','Download your recordings and attach them to our chat. You can switch surfaces or repeat any test if you like.','✓','Complete',100);}
}
function start(){
 if(el('start').disabled||mode!=='idle')return;
 mode='arming';stageIndex=-1;deadline=now()+4000;el('status').textContent='Get ready';say('Get ready. '+test().setup);
 cue('countdown','Get ready',test().setup,'●','4 seconds',0);list();updateControls();
}
function beginStage(i,t){
 if(i>=test().steps.length){finish();return;}
 stageIndex=i;stageStart=t;const s=test().steps[i];deadline=t+s.seconds*1000;recorder.setStage(i,t);stageList();el('status').textContent='Recording';
 cue('active',s.title,s.detail,s.expected?'▶':'●',s.seconds+' seconds',0);say(s.title+'. '+s.detail);
}
function finish(reason=null){
 if(mode!=='active'&&mode!=='arming')return;
 if(!recorder){
  mode='idle';idle();if(reason)cue('error','Test interrupted',reason,'!','Retry');return;
 }
 const t=now();recorder.end(t,reason);mode='review';stageIndex=test().steps.length;
 try{window.speechSynthesis?.cancel()}catch{}
 say(reason?'Test interrupted.':'Test complete.');
 const s=recorder.summary();
 cue(reason?'error':'review',reason?'Capture interrupted':'Test complete',reason||'Confirm that you followed the movements shown. Then move to the next test.',''+(reason?'!':'✓'),reason?'Retry':'Review',100);
 el('status').textContent=reason?'Interrupted':'Review';el('sampleSummary').textContent=s.samples.toLocaleString()+' motion samples · '+s.gaps+' signal gaps over 300 ms. '+(reason?'Save as uncertain or repeat.':'Only confirm if you followed the cues.');
 el('storage').textContent='Review needed';stageList();list();updateControls();
}
function onPhase(p,detail){
 const wasReady=connectionReady;connectionReady=p==='ready';
 el('connectionStatus').textContent=({ready:'Ball2 connected',calibrating:'Match your Ball2',connecting:'Connecting',reconnecting:'Reconnecting',disconnected:'Ball disconnected',error:'Connection needs attention'})[p]||p;
 el('connectionDetail').textContent=detail;
 el('connectionDot').className='dot '+(connectionReady?'ready':['calibrating','connecting','reconnecting'].includes(p)?'wait':'');
 el('connect').hidden=['ready','calibrating','connecting','reconnecting'].includes(p);
 el('disconnect').hidden=['disconnected','error'].includes(p);
 if(!connectionReady){lastSampleAt=-Infinity;if(recorder&&!recorder.ended)recorder.event('connection-phase',now(),{phase:p,detail});if(['arming','active'].includes(mode))finish('The motion stream disconnected. No result will be counted.');}
 if(mode==='idle'&&wasReady!==connectionReady)idle();
 updateControls();
}
// testSample runs once per decoded raw pair, AFTER the engine has updated its
// calibrated values and gravity-corrected orientation. Capture both in order.
function testSample(rawG,rawA){
 if(!connectionReady||document.hidden)return;
 const t=now();lastSampleAt=t;
 latest={spin:Math.hypot(...gyro),acceleration:Math.hypot(...accel)};
 if(mode==='active'&&recorder){
  recorder.push({sampleIndex:sampleNo,now:t,a:accel,g:gyro,q,rawG,rawA,dt:1/BallZCalibration.MODEL.sampleRateHz});
 }
}
function openStorage(){
 return new Promise((resolve,reject)=>{
  const req=indexedDB.open('ballz-mechanics-lab-v1',1);
  req.onupgradeneeded=()=>req.result.createObjectStore('records',{keyPath:'id'});
  req.onsuccess=()=>resolve(req.result);req.onerror=()=>reject(req.error);req.onblocked=()=>reject(Error('Browser storage blocked'));
 });
}
function transaction(mode,operation){
 return new Promise((resolve,reject)=>{
  if(!db)return reject(Error('Local database unavailable'));
  const tx=db.transaction('records',mode),req=operation(tx.objectStore('records'));
  tx.oncomplete=()=>resolve(req?.result);tx.onerror=()=>reject(tx.error);tx.onabort=()=>reject(tx.error||Error('Transaction aborted'));
 });
}
async function initStorage(){
 try{db=await openStorage();records=await transaction('readonly',s=>s.getAll());records.sort((a,b)=>a.createdAt.localeCompare(b.createdAt));el('saveStatus').textContent=records.length?records.length+' recordings restored from this browser.':'No saved recordings yet.';const next=tests.findIndex(t=>!done(t));if(mode==='idle'&&next>=0)index=next;}catch{storageFailed=true;el('saveStatus').textContent='Browser storage unavailable. Download before closing this tab.';}
 if(mode==='idle')idle();else list();
}
async function save(confirmation){
 if(mode!=='review'||!recorder||saveBusy)return;
 if(confirmation==='matched'&&recorder.reason)return;
 saveBusy=true;updateControls();list();
 const row={id:sessionId+'-'+Date.now()+'-'+records.length,createdAt:new Date().toISOString(),...recorder.export(confirmation,el('notes').value.trim())};
 records.push(row);
 try{await transaction('readwrite',s=>s.put(row));el('saveStatus').textContent=records.length+' recordings saved in this browser.';}catch{storageFailed=true;el('saveStatus').textContent='Saved in this tab only. Download before closing.';}
 saveBusy=false;moveNext();
}
function download(){
 if(!records.length)return;
 const payload={format:'BallZ Mechanics Lab v1',createdAt:new Date().toISOString(),model:BallZCalibration.MODEL.id,nominalRateHz:800,columns:ML.COLUMNS,classifierProfiles:ML.profiles,interpretation:'Human-confirmed timed cue windows; actual floor contact is not directly sensed. Calibrated accel in m/s², gyro in rad/s, world +Y gravity, quaternion wxyz. Receipt times may repeat because BLE batches samples.',records};
 const blob=new Blob([JSON.stringify(payload)],{type:'application/json'}),url=URL.createObjectURL(blob),a=document.createElement('a');
 a.href=url;a.download='BallZ-Mechanics-Lab-'+new Date().toISOString().slice(0,10)+'.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),10000);el('saveStatus').textContent='Downloaded '+records.length+' recordings. Attach the file in chat. '+(blob.size/1048576).toFixed(1)+' MB.';
}
async function clear(){
 if(mode!=='idle'||!records.length||!confirm('Delete the saved Mechanics Lab recordings on this browser? Download them first if you need them.'))return;
 try{if(db)await transaction('readwrite',s=>s.clear());}catch{el('saveStatus').textContent='Could not clear browser storage.';return;}
 records=[];el('saveStatus').textContent='Saved recordings cleared.';index=0;idle();
}
function frame(t){
 const isRecording=mode==='active'||mode==='arming';
 if(isRecording&&(!connectionReady||t-lastSampleAt>1500||document.hidden))finish('Motion signal paused. Reconnect if needed and repeat this test.');
 if(mode==='arming'){
  if(t>=deadline){
   recorder=new ML.Recorder(test(),{surface:el('surface').value,model:BallZCalibration.MODEL.id,deviceName:device?.name||'Ball2',calibration:activeUnitCorrection||null,gyroBias:[...bias]},t);
   mode='active';beginStage(0,t);
  }else{el('cueTime').textContent=Math.ceil((deadline-t)/1000)+' seconds';el('cueProgress').style.width=(100-(deadline-t)/40)+'%';}
 }else if(mode==='active'){
  if(recorder.ended)finish(recorder.reason||'Capture interrupted.');
  else if(t>=deadline)beginStage(stageIndex+1,t);
  else{el('cueTime').textContent=Math.ceil((deadline-t)/1000)+' seconds';el('cueProgress').style.width=(100*(t-stageStart)/(deadline-stageStart))+'%';}
 }
 if(t-lastRender>150){
  lastRender=t;updateControls();
  if(recorder){el('samples').textContent=recorder.samples.length.toLocaleString();if(mode==='active')el('storage').textContent='Recording';el('puttState').textContent=recorder.detectors.putt.state;el('bowlState').textContent=recorder.detectors.bowling.state;el('launches').textContent=recorder.events.filter(e=>e.kind==='classifier-state'&&e.to==='spent').length+' (both)';}
  if(latest&&connectionReady){el('spin').textContent=latest.spin.toFixed(2)+' rad/s';el('gravity').textContent=(latest.acceleration/9.81).toFixed(2)+' g';}
 }
 requestAnimationFrame(frame);
}
el('connect').onclick=()=>{sound();chooseDevice(chooseAmongBalls)};
el('disconnect').onclick=disconnectBall;el('start').onclick=start;el('next').onclick=()=>select(index+1);el('cancel').onclick=()=>finish('Stopped by tester.');
el('confirm').onclick=()=>save('matched');el('uncertain').onclick=()=>save('uncertain');el('repeat').onclick=()=>idle();el('export').onclick=download;el('clear').onclick=clear;
el('surface').onchange=()=>{index=Math.max(0,tests.findIndex(t=>!done(t)));idle();};
document.addEventListener('visibilitychange',()=>{if(document.hidden&&['arming','active'].includes(mode))finish('The test tab was hidden. Repeat to capture an uninterrupted trace.');});
window.addEventListener('beforeunload',e=>{if(['active','review','arming'].includes(mode)||(storageFailed&&records.length)){e.preventDefault();e.returnValue='';}});
idle();initStorage();onPhase(navigator.bluetooth?'disconnected':'error',navigator.bluetooth?'Connect Ball2 to start testing.':'Use desktop Chrome with Bluetooth enabled.');
if(navigator.bluetooth)restoreDevice();
requestAnimationFrame(frame);

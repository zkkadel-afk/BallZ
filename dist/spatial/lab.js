/* Dedicated page; reuses the production decoder and calibrated sensor stream. */
'use strict';
const SP=window.BallZSpatialLab, spEl=id=>document.getElementById(id), spNow=()=>performance.now();
let spIndex=0,spMode='idle',spStage=-1,spDeadline=0,spStart=0,spStageAt=0,spLast=-Infinity,spReady=false,spRows=[],spRecords=[],spResult=null,spInterrupted='',spCaptureFeet=3,spDb=null,spStorageWarning=false,spBusy=false,spBeep=null;
const spHz=BallZCalibration.MODEL.sampleRateHz,spTest=()=>SP.PLAN[spIndex],spRound=n=>Math.round(n*1e5)/1e5;
function studioUnitCorrection(id){try{const s=JSON.parse(localStorage.getItem('ballz-calibration-device-v2:'+encodeURIComponent(id))||'null');return BallZCalibration.fit(s?.records)}catch{return null}}
function spCue(mode,title,detail,time='Ready',progress=0){
 spEl('cue').dataset.mode=mode;spEl('cueTitle').textContent=title;spEl('cueDetail').textContent=detail;spEl('cueTime').textContent=time;spEl('cueProgress').style.width=Math.max(0,Math.min(100,progress))+'%';
}
function spSay(text){
 try{if(!spBeep)spBeep=new (window.AudioContext||window.webkitAudioContext)();if(spBeep.state==='suspended')spBeep.resume().catch(()=>{});const o=spBeep.createOscillator(),g=spBeep.createGain();o.frequency.value=740;g.gain.setValueAtTime(.075,spBeep.currentTime);g.gain.exponentialRampToValueAtTime(.001,spBeep.currentTime+.18);o.connect(g);g.connect(spBeep.destination);o.start();o.stop(spBeep.currentTime+.19)}catch{}
 if(spEl('voice').checked)try{speechSynthesis.cancel();const u=new SpeechSynthesisUtterance(text);u.rate=1.1;speechSynthesis.speak(u)}catch{}
}
function spActive(){return spMode==='countdown'||spMode==='capture'}
function spControls(){
 spEl('start').hidden=spMode!=='idle';spEl('start').disabled=!spReady||spNow()-spLast>600||spBusy;
 spEl('stop').hidden=!spActive();spEl('review').hidden=spMode!=='review';
 spEl('leg').disabled=spMode!=='idle';spEl('export').disabled=!spRecords.length||spActive()||spBusy;spEl('clear').disabled=!spRecords.length||spMode!=='idle'||spBusy;
 spEl('signal').textContent=spReady&&spNow()-spLast<600?'Live':spReady?'Waiting for data':'Disconnected';
 spEl('samples').textContent=spRows.length.toLocaleString();spEl('storage').textContent=spMode==='capture'?'Recording':spMode==='review'?'Review needed':'Not recording';
}
function spList(){
 const done=new Set(spRecords.filter(r=>r.confirmation==='matched'&&r.result.valid).map(r=>r.testId));
 spEl('progressText').textContent=done.size+' / '+SP.PLAN.length;spEl('progressBar').style.width=100*done.size/SP.PLAN.length+'%';
 spEl('export').textContent='Download results ('+spRecords.length+')';
 spEl('testList').replaceChildren(...SP.PLAN.map((t,i)=>{const b=document.createElement('button'),m=document.createElement('span'),n=document.createElement('span');b.className='testrow'+(i===spIndex?' active':'')+(done.has(t.id)?' done':'');b.disabled=spMode!=='idle'||spBusy;m.className='mark';m.textContent=done.has(t.id)?'✓':'○';n.textContent=t.title;b.append(m,n);b.onclick=()=>{spIndex=i;spIdle()};return b}));
}
function spStages(){for(let i=0;i<3;i++)spEl('stage'+i).className='stage'+(i<spStage?' done':i===spStage?' current':'')}
function spIdle(){
 spMode='idle';spStage=-1;spRows=[];spResult=null;spInterrupted='';spEl('testNumber').textContent='TEST '+(spIndex+1)+' OF '+SP.PLAN.length;spEl('testTitle').textContent=spTest().title;spEl('status').textContent='Ready';spStages();
 spCue('idle',spReady?spTest().title:'Connect Ball2',spReady?spTest().instruction+' Start with the red side facing the forward mark.':'Connect and hold Ball2 still for alignment.');
 spList();spControls();
}
function spLeg(){const n=Number(spEl('leg').value);return Number.isFinite(n)&&n>=.5&&n<=20?n:3;}
function spStartTest(){
 if(spMode!=='idle'||!spReady||spNow()-spLast>600)return;
 spCaptureFeet=spLeg();spEl('leg').value=spCaptureFeet;spRows=[];spMode='countdown';spDeadline=spNow()+4000;spStage=-1;spEl('status').textContent='Get ready';spCue('countdown','Get into position','Face the forward mark with the red side of Ball2.','4 seconds');spSay('Get ready.');spStages();spList();spControls();
}
function spNextStage(i,t){
 if(i===3){spFinish();return;} spMode='capture';spStage=i;spStageAt=t;spDeadline=t+(i===1?spTest().seconds:2)*1000;if(i===0)spStart=t;
 const title=i===0?'Hold still':i===1?spTest().title:'Stop and hold still',detail=i===0?'Hold at chest height. Red side faces the forward mark.':i===1?spTest().instruction+(spTest().legs?' Each leg: '+spCaptureFeet+' feet.':''):'Stay in your final position. Do not move Ball2.';
 spEl('status').textContent='Recording';spCue('active',title,detail,Math.ceil((spDeadline-t)/1000)+' seconds');spSay(i===1?spTest().title+' now.':title);spStages();spControls();
}
function spFinish(reason=''){
 if(!spActive())return;
 spInterrupted=reason;try{speechSynthesis.cancel()}catch{}
 if(!spRows.length){spIdle();spCue('error','Test stopped',reason||'No motion samples.','Retry');return;}
 spMode='review';spStage=3;spResult=SP.analyze(spRows,spHz,{interrupted:!!reason});spEl('status').textContent=reason?'Interrupted':'Review';spCue(reason?'error':'review',reason?'Test interrupted':'Test complete',reason||'Enter the actual number of steps and compare the estimate.','Review',100);spSay(reason?'Test interrupted.':'Test complete.');
 spEl('steps').value=spTest().control?'0':'';spEl('distance').value=spCaptureFeet;spEl('distance').disabled=!spTest().legs;spEl('notes').value='';spStages();spControls();spReview();
}
function spReference(){
 const input=spEl('steps').value,steps=Number(input),feet=spTest().legs?Number(spEl('distance').value):0;
 if(input===''||!Number.isInteger(steps)||steps<0||steps>100||spTest().legs&&(!Number.isFinite(feet)||feet<.5||feet>20))return null;
 return SP.reference(spTest(),feet,steps);
}
const spFeet=m=>(m/SP.FT).toFixed(2)+' ft',spSigned=n=>(n>=0?'+':'')+n;
function spDirection(d){if(d===null||!Number.isFinite(d))return '—';const labels=['Forward','Forward-right','Right','Back-right','Backward','Back-left','Left','Forward-left'];return labels[Math.round((d+360)%360/45)%8]+' · '+Math.round(d)+'°'}
function spMetric(label,value,context,warn){
 const b=document.createElement('div'),l=document.createElement('small'),s=document.createElement('strong'),p=document.createElement('span');b.dataset.warn=String(!!warn);l.textContent=label;s.textContent=value;p.textContent=context;b.append(l,s,p);return b;
}
function spDraw(result,ref){
 const canvas=spEl('path'),c=canvas.getContext('2d');if(!c)return;
 const W=canvas.width,H=canvas.height;const path=result?.path||[],expected=ref?[ref.xM,ref.zM]:null;
 let range=Math.max(.5,...path.flatMap(p=>p.map(Math.abs)),...(expected?.map(Math.abs)||[]))*1.18;
 const scale=Math.min((W-70)/(range*2),(H-58)/(range*2)),cx=W/2,cy=H/2,xy=p=>[cx+p[0]*scale,cy-p[1]*scale];
 c.clearRect(0,0,W,H);c.font='13px system-ui';c.fillStyle='#a5b1c6';c.textAlign='center';c.fillText('FORWARD',cx,17);c.fillText('BACK',cx,H-6);c.textAlign='right';c.fillText('RIGHT',W-8,cy-7);c.textAlign='left';c.fillText('LEFT',8,cy-7);
 c.strokeStyle='#354052';c.lineWidth=1;c.beginPath();c.moveTo(cx,26);c.lineTo(cx,H-26);c.moveTo(25,cy);c.lineTo(W-25,cy);c.stroke();
 function line(points,color,dashed=false){if(!points.length)return;c.strokeStyle=color;c.lineWidth=3;c.setLineDash(dashed?[6,5]:[]);c.beginPath();points.forEach((p,i)=>i?c.lineTo(...xy(p)):c.moveTo(...xy(p)));c.stroke();c.setLineDash([]);const end=xy(points.at(-1));c.fillStyle=color;c.beginPath();c.arc(...end,5,0,Math.PI*2);c.fill()}
 if(expected)line(spTest().id==='corner'?[[0,0],[0,ref.zM],expected]:[[0,0],expected],'#72acff',true);if(path.length)line(path,'#73f6a5');c.fillStyle='#e2e8f0';c.beginPath();c.arc(cx,cy,3,0,Math.PI*2);c.fill();
 c.fillStyle='#a5b1c6';c.textAlign='left';c.fillText('Start',cx+7,cy+16);
}
function spReview(){
 if(!spResult)return;const r=spResult,ref=spReference(),cmp=SP.compare(r,ref),valid=r.valid&&!spInterrupted;
 spEl('quality').dataset.warn=String(!valid);spEl('quality').textContent=(valid?'Complete trace. Estimates are experimental.':'Review recommended: '+(spInterrupted||r.reason))+' '+(spTest().control?'Expected: no steps and near-zero endpoint.':'Compare the endpoint, not total walking path.');
 spEl('results').replaceChildren(
 spMetric('Step candidates',r.steps===null?'—':String(r.steps),cmp?'Actual '+ref.steps+' · error '+spSigned(cmp.stepError):'Enter actual steps',cmp&&cmp.stepError!==0),
 spMetric('Net displacement',r.displacementM===null?'—':spFeet(r.displacementM),cmp?'Target '+spFeet(cmp.expectedDisplacementM)+' · endpoint error '+spFeet(cmp.endpointErrorM):'Experimental sensor estimate',!valid),
 spMetric('Endpoint direction',spDirection(r.directionDeg),cmp&&cmp.directionErrorDeg!==null?'Error '+Math.round(cmp.directionErrorDeg)+'°':r.directionDeg===null?'Too little displacement to tell':'Relative to start, not compass',!valid));
 spDraw(r,ref);spEl('save').disabled=spBusy||!valid||!ref;spEl('uncertain').disabled=spBusy;spEl('repeat').disabled=spBusy;
}
function onPhase(p,detail){
 spReady=p==='ready';spEl('connectionStatus').textContent=({ready:'Ball2 connected',calibrating:'Match your Ball2',connecting:'Connecting',reconnecting:'Reconnecting',disconnected:'Ball disconnected',error:'Connection needs attention'})[p]||p;spEl('connectionDetail').textContent=detail;
 spEl('connectionDot').className='dot '+(spReady?'ready':['calibrating','connecting','reconnecting'].includes(p)?'wait':'');
 spEl('connect').hidden=['ready','calibrating','connecting','reconnecting'].includes(p);spEl('disconnect').hidden=['disconnected','error'].includes(p);if(!spReady){spLast=-Infinity;if(spActive())spFinish('Motion connection interrupted. Repeat after reconnecting.');}
 if(spMode==='idle')spIdle();spControls();
}
function testSample(rawG,rawA){
 if(!spReady||document.hidden)return;const t=spNow();if(spActive()&&spLast!==-Infinity&&t-spLast>600){spFinish('Sensor stream stalled. Repeat this test.');}
 spLast=t;if(spMode!=='capture')return;
 spRows.push([sampleNo,spRound(t-spStart),spStage,...accel.map(spRound),...gyro.map(spRound),...q.map(spRound),...rawG,...rawA]);
}
function spTransaction(mode,op){return new Promise((resolve,reject)=>{if(!spDb)return reject(Error('Storage unavailable'));const tx=spDb.transaction('records',mode),req=op(tx.objectStore('records'));tx.oncomplete=()=>resolve(req?.result);tx.onerror=()=>reject(tx.error);tx.onabort=()=>reject(tx.error||Error('Storage interrupted'))})}
async function spInitStorage(){
 try{spDb=await new Promise((resolve,reject)=>{const req=indexedDB.open('ballz-spatial-lab-v1',1);req.onupgradeneeded=()=>req.result.createObjectStore('records',{keyPath:'id'});req.onsuccess=()=>resolve(req.result);req.onerror=()=>reject(req.error);req.onblocked=()=>reject(Error('Blocked'))});
 const saved=await spTransaction('readonly',s=>s.getAll());spRecords=saved.sort((a,b)=>a.createdAt.localeCompare(b.createdAt));const done=new Set(spRecords.filter(r=>r.confirmation==='matched'&&r.result.valid).map(r=>r.testId));const next=SP.PLAN.findIndex(t=>!done.has(t.id));if(spMode==='idle'){spIndex=next<0?0:next;spIdle()}spEl('saveStatus').textContent=spRecords.length+' recordings restored.';spList();spControls();
 }catch{spStorageWarning=true;spEl('saveStatus').textContent='Browser storage unavailable. Download before leaving this page.'}finally{spBusy=false;spControls();spList()}
}
async function spSave(confirmation){
 if(spMode!=='review'||spBusy||!spResult)return;const ref=spReference();
 if(confirmation==='matched'&&(!ref||!spResult.valid||spInterrupted))return;
 spBusy=true;spReview();spControls();
 const rec={id:crypto.randomUUID?.()||String(Date.now())+'-'+Math.random(),createdAt:new Date().toISOString(),testId:spTest().id,instruction:spTest().instruction,confirmation,interrupted:spInterrupted||null,reference:ref,result:spResult,comparison:SP.compare(spResult,ref),notes:spEl('notes').value.trim(),deviceName:device?.name||'Ball2',calibration:activeUnitCorrection||null,gyroBias:[...bias],rows:spRows};
 spRecords.push(rec);try{await spTransaction('readwrite',s=>s.put(rec));spEl('saveStatus').textContent='Saved locally. Download whenever ready.'}catch{spStorageWarning=true;spEl('saveStatus').textContent='Saved in this tab only. Download before leaving.'}
 spBusy=false;if(confirmation==='matched'&&spIndex<SP.PLAN.length-1)spIndex++;spIdle();if(confirmation==='matched'&&new Set(spRecords.filter(r=>r.confirmation==='matched'&&r.result.valid).map(r=>r.testId)).size===SP.PLAN.length)spCue('review','All six tests recorded','Download results and attach the JSON in chat. Repeat any test if you want a second measurement.','Done',100);
}
function spExport(){
 if(!spRecords.length||spActive())return;
 const payload={format:'BallZ Room Tracking Lab v1',createdAt:new Date().toISOString(),nominalSampleRateHz:spHz,model:BallZCalibration.MODEL.id,columns:SP.COLUMNS,referenceFrame:'Red side horizontal and forward at baseline; positive x right, positive z forward. Not geographic direction.',method:'Experimental acceleration peaks and rest-to-rest drift-corrected horizontal inertial integration; no stride calibration; not ground truth.',records:spRecords};
 const url=URL.createObjectURL(new Blob([JSON.stringify(payload)],{type:'application/json'})),a=document.createElement('a');a.href=url;a.download='BallZ-Room-Tracking-'+new Date().toISOString().slice(0,10)+'.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),10000);spEl('saveStatus').textContent='Downloaded '+spRecords.length+' recordings. Attach the JSON in chat.';
}
async function spClear(){if(spMode!=='idle'||spBusy||!confirm('Clear only Room Tracking Lab recordings from this browser? Download them first.'))return;try{if(spDb)await spTransaction('readwrite',s=>s.clear());spRecords=[];spIndex=0;spIdle();spEl('saveStatus').textContent='Room Tracking recordings cleared.'}catch{spEl('saveStatus').textContent='Could not clear local recordings.'}}
let spLastRender=0;
function spFrame(t){
 if(spActive()&&(!spReady||t-spLast>600||document.hidden))spFinish('Motion stream interrupted. Repeat when Ball2 is live.');
 if(spMode==='countdown'&&t>=spDeadline)spNextStage(0,t);
 else if(spMode==='capture'&&t>=spDeadline)spNextStage(spStage+1,t);
 if(t-spLastRender>100){
 spLastRender=t;
 if(spActive()){spEl('cueTime').textContent=Math.max(0,Math.ceil((spDeadline-t)/1000))+' seconds';const duration=spMode==='countdown'?4000:spDeadline-spStageAt;spEl('cueProgress').style.width=Math.min(100,100*(1-Math.max(0,spDeadline-t)/duration))+'%'}
 spControls();}
 requestAnimationFrame(spFrame);
}
spEl('connect').onclick=()=>chooseDevice(chooseAmongBalls);spEl('disconnect').onclick=disconnectBall;spEl('start').onclick=spStartTest;spEl('stop').onclick=()=>spFinish('Stopped by tester.');spEl('steps').oninput=spEl('distance').oninput=spReview;spEl('save').onclick=()=>spSave('matched');spEl('repeat').onclick=spIdle;spEl('uncertain').onclick=()=>spSave('uncertain');spEl('export').onclick=spExport;spEl('clear').onclick=spClear;
document.addEventListener('visibilitychange',()=>{if(document.hidden&&spActive())spFinish('Test tab was hidden. Repeat for uninterrupted data.')});
window.addEventListener('beforeunload',e=>{if(spActive()||spMode==='review'||spStorageWarning&&spRecords.length){e.preventDefault();e.returnValue=''}});
spBusy=true;spIdle();spInitStorage();onPhase(navigator.bluetooth?'disconnected':'error',navigator.bluetooth?'Connect Ball2 to start testing.':'Use desktop Chrome with Bluetooth enabled.');if(navigator.bluetooth)restoreDevice();requestAnimationFrame(spFrame);

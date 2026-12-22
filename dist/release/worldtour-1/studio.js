/* Calibration Studio: local-only reference validation & reusable motion intelligence. */
const studioTracker=new MotionIntelligence(),studioSensitive=new ImpactDetector('sensitive');
let studioSensitiveTaps=0,studioRollCandidate=null,studioCurrentRollMps=0,studioLogKey='';
let studioPhaseValue='disconnected',studioCapture=null,studioSelection=0,studioRoundIndex=0,studioLastDraw=0,gestureCapture=null;
const studioKey='ballz-calibration-studio-v1',studioDevicePrefix='ballz-calibration-device-v2:',studioSamples=new Map(),studioSampleHistory=new Map();
const studioEmpty=()=>({records:{},circumferenceCm:null,gestures:[],history:[],motionLog:[]});
function studioRead(key){try{const x=JSON.parse(localStorage.getItem(key)||'null');if(x&&x.records&&typeof x.records==='object')return {records:x.records,circumferenceCm:Number(x.circumferenceCm)>0?Number(x.circumferenceCm):null,gestures:Array.isArray(x.gestures)?x.gestures.filter(m=>typeof m.label==='string'&&Array.isArray(m.examples)):[],history:Array.isArray(x.history)?x.history:[],motionLog:Array.isArray(x.motionLog)?x.motionLog.slice(-60):[]};}catch{}return null;}
function studioLastDevice(){try{return localStorage.getItem('ballz-device')||null;}catch{return null;}}
let studioDeviceId=studioLastDevice(),studioStorageKey=studioDeviceId?studioDevicePrefix+encodeURIComponent(studioDeviceId):studioKey;
let studioSaved=studioRead(studioStorageKey)||studioEmpty();
try{
 // The older local reports belonged to the last connected ball. Migrate once,
 // only when its previous device identity was already remembered in this browser.
 const migrated=localStorage.getItem('ballz-calibration-migrated-v2');
 if(studioDeviceId&&!migrated){const old=studioRead(studioKey);if(old&&!localStorage.getItem(studioStorageKey)){studioSaved=old;localStorage.setItem(studioStorageKey,JSON.stringify(old));}localStorage.setItem('ballz-calibration-migrated-v2','yes');}
}catch{}
function studioPersist(){try{localStorage.setItem(studioStorageKey,JSON.stringify(studioSaved));}catch{}}
function studioFlexible(t){return ['Touch','Rotation','Flight','Discovery'].includes(t.group);}
function studioGentle(t){return ['lightRed','lightBlue','lightGroove'].includes(t?.id);}
function studioCanAccept(r,t){return r&&!r.complete&&studioFlexible(t)&&r.summary?.sampleCount>=2*I_HZ&&r.reason==='Stopped by user';}
function studioRecoverCountMatches(){
 let changed=false;
 for(const t of iCalTests){const r=studioSaved.records[t.id];if(t.group!=='Touch'||!studioCanAccept(r,t))continue;
  const result=iEvaluate(t,r.summary,r.reference,true);if(result.state!=='reference-match')continue;
  r.originalStopReason=r.reason;r.complete=true;r.completionMode='recovered-target-count';r.reason='Expected movements recorded before timer ended';r.evaluation=result;changed=true;
 }
 if(changed)studioPersist();
}
function studioAcceptShort(){
 const t=iCalTests[studioSelection],r=studioSaved.records[t.id];if(studioCapture||!studioCanAccept(r,t))return;
 r.originalStopReason=r.reason;r.complete=true;r.completionMode='user-confirmed-short';r.reason='User confirmed all planned movements were performed';r.evaluation=iEvaluate(t,r.summary,r.reference,true);studioPersist();studioSelect(studioSelection);
}

function studioUnitCorrection(id){if(!id||id!==studioDeviceId)return null;return BallZCalibration.fit(studioSaved.records);}
function studioUseDevice(id){
 if(!id||id===studioDeviceId)return;
 if(studioCapture)studioFinish('Changed connected ball',false);if(gestureCapture)gestureFinish(false,'Changed connected ball');
 studioPersist();studioDeviceId=id;studioStorageKey=studioDevicePrefix+encodeURIComponent(id);studioSaved=studioRead(studioStorageKey)||studioEmpty();studioRecoverCountMatches();studioSamples.clear();studioSampleHistory.clear();studioRollCandidate=null;studioCurrentRollMps=0;studioLogKey='';poseReset();$('studioCircumference').value=studioSaved.circumferenceCm??'';
 studioSelect(studioSelection);gestureList();studioLoadSamples();
}
// Raw mapped samples can be large: save them to the browser's IndexedDB rather
// than overflowing localStorage. Reports remain in localStorage. No server upload.
let studioDbPromise=null;
function studioDB(){
 if(typeof indexedDB==='undefined')return Promise.resolve(null);
 if(!studioDbPromise)studioDbPromise=new Promise(resolve=>{try{const r=indexedDB.open('ballz-research-v2',2);r.onupgradeneeded=()=>{const store=r.result.objectStoreNames.contains('captures')?r.transaction.objectStore('captures'):r.result.createObjectStore('captures',{keyPath:'key'});if(!store.indexNames.contains('scope'))store.createIndex('scope','scope');};r.onsuccess=()=>resolve(r.result);r.onerror=()=>resolve(null);r.onblocked=()=>resolve(null);}catch{resolve(null);}});
 return studioDbPromise;
}
async function studioSaveSample(capture,scope=studioStorageKey){const db=await studioDB();if(!db)return;try{const tx=db.transaction('captures','readwrite');tx.objectStore('captures').put({key:scope+'|'+capture.id+'|'+capture.recordedAt,scope,capture});}catch{}}
async function studioLoadSamples(){
 const scope=studioStorageKey,db=await studioDB();if(!db||scope!==studioStorageKey)return;
 try{const request=db.transaction('captures','readonly').objectStore('captures').index('scope').getAll(scope);request.onsuccess=()=>{
  if(scope!==studioStorageKey)return;
  for(const x of request.result){const r=studioSaved.records[x.capture?.id];if(x.scope!==scope||!x.capture)continue;if(r&&r.recordedAt===x.capture.recordedAt){if(!studioSamples.has(r.id))studioSamples.set(r.id,x.capture);}else if(studioSaved.history.some(y=>y.id===x.capture.id&&y.recordedAt===x.capture.recordedAt))studioSampleHistory.set(x.capture.id+'|'+x.capture.recordedAt,x.capture);}
  if(!studioCapture){studioList();studioResults(studioSaved.records[iCalTests[studioSelection].id]);gestureButtons();}
 };}catch{}
}
async function studioClearSamples(scope=studioStorageKey){const db=await studioDB();if(!db)return;try{const tx=db.transaction('captures','readwrite'),store=tx.objectStore('captures'),r=store.index('scope').openCursor(scope);r.onsuccess=()=>{const c=r.result;if(!c)return;if(c.value.scope===scope)c.delete();c.continue();};}catch{}}
const studioRounds=[
 {title:'Foundation',tests:iCalTests.slice(0,7),hint:'Run these seven baseline and gravity tests first.'},
 {title:'Orientation',tests:iCalTests.slice(7,9),hint:'Confirm orientation and a known angle.'},
 {title:'Touch',tests:iCalTests.filter(t=>t.group==='Touch'),hint:'Test color taps, gentle sensitivity, double taps and shaking.'},
 {title:'Rotation',tests:iCalTests.filter(t=>t.group==='Rotation'),hint:'Measure known rotations and individual gyro axes.'},
 {title:'Flight',tests:iCalTests.filter(t=>t.group==='Flight'),hint:'Use small controlled tosses and independently measured timing or height.'},
 {title:'Translation',tests:iCalTests.filter(t=>t.group==='Translation'),hint:'Use measured roll or movement distances.'},
 {title:'Discovery',tests:iCalTests.filter(t=>t.group==='Discovery'),hint:'Record and describe a new safe movement.'}
];
const studioNames={red:'Red tap',blue:'Blue tap',groove:'Groove tap',double:'Double tap',shake:'Shake',flight:'Flight candidate'};
const sFmt=(n,d=2)=>Number.isFinite(n)?n.toFixed(d):'—';
const sWrite=(id,text)=>{const e=$(id);if(e&&e.textContent!==String(text))e.textContent=String(text);};
// Pose guidance is deliberately direction-based: accelerometer scale is what we're testing.
const poseHoldMs=1300,poseMinSamples=520,poseFreshMs=350;
let poseAutoArmed=true,poseGuideState=null;
function poseSpec(t=iCalTests[studioSelection]){
 if(Number.isInteger(t.gravityAxis))return {axis:t.gravityAxis,sign:t.sign};
 if(t.id==='spin'||Number.isInteger(t.gyroAxis))return {axis:t.gyroAxis??1,sign:1,rotation:true};
 if(t.id==='redUp')return {axis:1,sign:-1};if(t.id==='blueUp')return {axis:1,sign:1};return null;
}
function poseReset(){poseGuideState=null;}
function poseMetrics(a,spec){
 const length=iVec(a),side=a.filter((_,k)=>k!==spec.axis),cos=length>0?iClamp(a[spec.axis]*spec.sign/length):0;
 return {length,side,angle:Math.acos(cos)*180/Math.PI,opposite:cos<0};
}
function poseObserve(a,g,now){
 const spec=poseSpec();if(!spec||page!=='studio'||studioPhaseValue!=='ready')return;
 if(!a.every(Number.isFinite)||!g.every(Number.isFinite)){poseReset();return;}
 if(poseGuideState&&now-poseGuideState.last>poseFreshMs&&studioCapture?.autoPose)studioCapture.poseLost=true;
 if(!poseGuideState||now-poseGuideState.last>poseFreshMs){poseGuideState={a:[...a],g:iVec(g),last:now,since:null,count:0,bad:0};}
 const h=poseGuideState;h.last=now;h.a=h.a.map((x,i)=>x+.035*(a[i]-x));h.g+=.035*(iVec(g)-h.g);
 const m=poseMetrics(h.a,spec),raw=poseMetrics(a,spec),good=m.angle<=4&&m.length>=7.5&&m.length<=12&&h.g<.22&&iVec(g)<.5&&raw.angle<=8&&raw.length>=7&&raw.length<=13;
 h.good=good;h.metrics=m;
 if(good){if(h.since===null){h.since=now;h.count=0;}h.count++;}else{h.since=null;h.count=0;}
 if(studioCapture?.autoPose&&studioCapture.stage==='record'){
  const moved=m.angle>8||h.g>.45||m.length<7||m.length>12.5;
  h.bad=moved?h.bad+1:0;if(h.bad>=160)studioCapture.poseLost=true;
 }
}
function poseProgress(now){const h=poseGuideState;if(!h||!h.good||now-h.last>poseFreshMs||h.since===null)return 0;return Math.min(1,(now-h.since)/poseHoldMs,h.count/poseMinSamples);}
function poseFrame(now){
 const spec=poseSpec();if(!spec||spec.rotation||page!=='studio'||studioPhaseValue!=='ready'||studioCapture||gestureCapture||!poseAutoArmed||studioSaved.records[iCalTests[studioSelection].id]?.complete)return;
 if(poseProgress(now)>=1)studioBegin(true);
}
function poseDraw(now){
 const spec=poseSpec(),el=$('poseGuide'),rotating=!!spec?.rotation&&studioCapture?.stage==='record';el.hidden=!spec||rotating;$('studioAxes').hidden=!!spec;$('rotationGuide').hidden=!rotating;
 if(!spec)return;
 if(rotating){
  const speed=iVec(gyro),fraction=speed>.65?Math.abs(gyro[spec.axis])/speed:0,onAxis=speed>.65&&fraction>=.85;
  sWrite('rotationStatus',speed<=.65?'Ready to turn':onAxis?'Perfect — keep turning':'Keep the same axis upright');
  sWrite('rotationHint','Turn like a jar lid. Count three full turns yourself. Stop when done.');
  $('rotationIndicator').setAttribute('data-good',String(onAxis));$('rotationAxisFill').style.width=(100*fraction)+'%';return;
 }
 const h=poseGuideState,ready=studioPhaseValue==='ready'&&h&&now-h.last<=poseFreshMs&&h.metrics;
 const recorded=!!studioSaved.records[iCalTests[studioSelection].id]?.complete,recording=studioCapture?.stage==='record';
 const auto=poseAutoArmed&&!recorded&&!spec.rotation,as=['X','Y','Z'];
 $('poseAutoWrap').hidden=!!spec.rotation;
 sWrite('poseInstruction',spec.rotation?'Set the dot in the green circle first. You will turn the ball like a jar lid.':recorded&&!studioCapture?'Test saved. You can still move the ball to check its position.':'Slowly turn the ball until the dot reaches the target.');
 for(let i=0;i<3;i++){sWrite('poseGoal'+as[i],(i===spec.axis?spec.sign*I_G:0).toFixed(2));sWrite('poseLive'+as[i],ready?sFmt(h.a[i]):'—');}
 $('poseDot').hidden=!ready;$('poseAuto').disabled=!!studioCapture||recorded;$('poseAuto').checked=auto;
 const progress=poseProgress(now);
 $('poseHoldFill').style.width=(100*progress)+'%';$('poseHold').setAttribute('aria-valuenow',String(Math.round(100*progress)));
 let state='waiting',label='Waiting for ball',message='Connect your ball to begin.';
 if(!ready){message=studioPhaseValue==='ready'?'Waiting for fresh sensor readings…':'Connect your ball to begin.';}
 else{
  const m=h.metrics,sideLen=iVec(m.side),r=m.angle<=4?.08*m.angle/4:Math.min(.44,.08+(m.angle-4)*.36/45);
  // Show the actual direction of the two other axes, not a fixed physical turn direction.
  const dx=sideLen>1e-5?m.side[0]/sideLen*r:(m.opposite?.44:0),dy=sideLen>1e-5?m.side[1]/sideLen*r:0;
  $('poseDot').style.left=(50+100*dx)+'%';$('poseDot').style.top=(50-100*dy)+'%';
  if(recording){state='recording';label='Recording';message='Recording — keep the ball still!';}
  else if(m.opposite){state='opposite';label='Wrong side';message='Flip the ball over, then turn toward the center.';}
  else if(m.length<7.5||m.length>12){state='moving';label='Hold still';message='Hold the ball still. Let the reading settle.';}
  else if(m.angle>4){state='moving';label='Move toward center';message='Turn slowly. Keep moving the dot toward the center.';}
  else if(!h.good){state='moving';label='Nearly there';message='You’re in the right spot. Stop moving.';}
  else{state='aligned';label='On target';message=spec.rotation?'Perfect. Press Start calibration, then turn the ball after the countdown.':auto?'Perfect! Hold still — recording starts automatically.':recorded?'On target. Test already saved. The dot stays live.':'On target. Press Start calibration when ready.';}
 }
 sWrite('poseStatus',message);sWrite('poseTargetLabel',label);sWrite('poseAngle',ready?h.metrics.angle.toFixed(1)+'° from target':'Waiting for live readings');
 $('poseTarget').setAttribute('data-state',state);$('poseTarget').setAttribute('aria-label',label);el.setAttribute('data-locked',String(state==='aligned'||state==='recording'));
}
function studioPhase(p){
 studioPhaseValue=p;
 if(p!=='ready'){poseReset();if(studioCapture)studioFinish('Connection or alignment interrupted',false);if(gestureCapture)gestureFinish(false,'Connection or alignment interrupted');studioTracker.reset();studioSensitive.reset();studioSensitiveTaps=0;studioRollCandidate=null;studioCurrentRollMps=0;}
 studioButtons();studioFit();studioDraw(true);
}
function studioRecordEvents(events){if(studioCapture?.stage==='record')studioCapture.events.push(...events);}
function studioTap(t){const events=studioTracker.tap(t.color,t.force,sampleNo);if(!studioGentle(studioCapture?.test))studioRecordEvents(events);}
function studioSample(){
 const a=[...accel],raw=typeof rawAccel!=='undefined'?[...rawAccel]:a,g=[...gyro],pole=rotate([0,1,0]),up=invRotate([0,1,0]);
 studioRecordEvents(studioTracker.push(a,g,pole[1],sampleNo));
 studioMotionLogSample(a,g,pole[1]);
 const light=studioSensitive.push(a,g);if(light){studioSensitiveTaps++;if(studioGentle(studioCapture?.test))studioRecordEvents([{kind:light.color,sample:sampleNo,detail:light.force.toFixed(1)+' g · sensitive candidate',detector:'sensitive-v1'}]);}
 if(poseSpec())poseObserve(raw,g,performance.now());
 const c=studioCapture?.stage==='record'?studioCapture:null,custom=gestureCapture?.stage==='record'?gestureCapture:null;
 if(!c&&!custom)return;
 const row=[...raw,...g,...rotate(raw),pole[1],up[1],...q,...a,...rotate(a)];
 if(c&&c.rows.length<c.test.duration*I_HZ){if(!c.rows.length)c.firstSampleNumber=sampleNo;c.rows.push(row);if(c.rows.length>=c.test.duration*I_HZ)c.readyToFinish=true;}
 if(custom&&custom.rows.length<(custom.duration??2.5)*I_HZ){custom.rows.push(row);if(custom.rows.length>=(custom.duration??2.5)*I_HZ)custom.readyToFinish=true;}
}
function studioSaveLog(entry){studioSaved.motionLog.push({time:new Date().toISOString(),...entry});if(studioSaved.motionLog.length>60)studioSaved.motionLog.shift();studioPersist();}
function studioCircumference(){return studioSaved.circumferenceCm||BallZCalibration.MODEL.nominalCircumferenceCm;}
function studioMotionLogSample(a,g,poleY){
 const f=studioTracker.flight;
 if(page!=='lab'||studioPhaseValue!=='ready'){f.completed.length=0;studioRollCandidate=null;studioCurrentRollMps=0;return;}
 for(const entry of f.completed.splice(0))studioSaveLog({kind:'flight',...entry});
 const speed=iVec(g),gravity=iVec(a)/I_G,eligible=speed>1.5&&Math.abs(g[1])/speed>.8&&Math.abs(poleY)<.35&&gravity>.75&&gravity<1.25&&!f.inFlight;
 studioCurrentRollMps=eligible?speed*studioCircumference()/100/(2*Math.PI):0;
 if(eligible){
  if(!studioRollCandidate)studioRollCandidate={turns:0,peakMps:0,quiet:0,circumferenceCm:studioCircumference()};
  const c=studioRollCandidate;c.turns+=speed/I_HZ/(2*Math.PI);c.peakMps=Math.max(c.peakMps,studioCurrentRollMps);c.quiet=0;
 }else if(studioRollCandidate&&++studioRollCandidate.quiet>=.35*I_HZ){
  const c=studioRollCandidate;if(c.turns>=.5)studioSaveLog({kind:'possible-roll',turns:c.turns,distanceCm:c.turns*c.circumferenceCm,peakMps:c.peakMps,circumferenceCm:c.circumferenceCm});studioRollCandidate=null;
 }
}
function studioRenderMotionLog(){
 const data=studioSaved.motionLog,key=(studioDeviceId||'none')+'|'+data.length+'|'+(data.at(-1)?.time||'');if(key===studioLogKey)return;studioLogKey=key;
 const root=$('motionLog');root.replaceChildren();
 if(!data.length){const p=document.createElement('p');p.className='muted';p.textContent='No motion history yet. Make a small toss or roll in Motion Lab.';root.append(p);return;}
 for(const item of data.slice(-12).reverse()){
  const row=document.createElement('div');row.className='motion-log-row';
  const title=document.createElement('div'),name=document.createElement('strong'),time=document.createElement('small'),values=document.createElement('span');name.textContent=item.kind==='flight'?'Flight candidate':'Possible roll';time.textContent=new Date(item.time).toLocaleTimeString([], {hour:'numeric',minute:'2-digit'});title.append(name,time);
  values.textContent=item.kind==='flight'?sFmt(item.airtimeSeconds,2)+' s · '+sFmt(item.equalHeightEstimateM*3.28084,2)+' ft · '+sFmt(item.verticalLaunchEstimateMps*2.23694,1)+' mph · '+sFmt(item.peakFlightRPM,0)+' RPM in flight · '+sFmt(item.postFlightPeakG,1)+' g after flight':sFmt(item.distanceCm/30.48,2)+' ft · '+sFmt(item.peakMps*2.23694,1)+' mph peak (no slip assumed)';
  row.append(title,values);root.append(row);
 }
}
function studioResetLive(){studioTracker.reset();studioSensitive.reset();studioSensitiveTaps=0;studioRollCandidate=null;studioCurrentRollMps=0;studioDraw(true);}
function studioButtons(){
 $('studioStart').disabled=studioPhaseValue!=='ready'||!!studioCapture||!!gestureCapture;$('studioStop').hidden=!studioCapture;
 const c=studioCapture,t=iCalTests[studioSelection];
 $('studioStop').textContent=c?.stage==='countdown'?'Cancel':c&&studioFlexible(c.test)?'Finish & save':'Stop early';
 $('studioStop').disabled=!!(c?.stage==='record'&&studioFlexible(c.test)&&c.rows.length<2*I_HZ);
 $('studioAccept').hidden=!!studioCapture||!studioCanAccept(studioSaved.records[t.id],t);
 const active=studioRounds[studioRoundIndex],last=active.tests.at(-1)===iCalTests[studioSelection];
 $('studioNext').disabled=!!studioCapture||!!gestureCapture;$('studioNext').textContent=last?'Finish round':'Next test';$('studioCompare').disabled=!!studioCapture||!!gestureCapture||!studioSaved.records[iCalTests[studioSelection].id];$('studioCompare').hidden=!studioSaved.records[iCalTests[studioSelection].id];$('studioRound').disabled=!!studioCapture||!!gestureCapture;
 $('studioReference').disabled=!!studioCapture;$('studioCircumference').disabled=!!studioCapture;$('studioReset').disabled=!!studioCapture||!!gestureCapture;$('studioResetLive').disabled=!!studioCapture||!!gestureCapture;gestureButtons();
}
function studioFinishRound(){
 if(studioCapture||gestureCapture)return;
 const round=studioRounds[studioRoundIndex],count=round.tests.filter(t=>studioSaved.records[t.id]?.complete).length;
 sWrite('studioExportRoundMessage',count===round.tests.length?round.title+' round recorded. Export both files, then move to the next round.':count+' of '+round.tests.length+' tests recorded. Export progress now or return to the remaining tests.');
 $('studioAdvanceRound').hidden=studioRoundIndex===studioRounds.length-1;
 $('studioExportPanel').scrollIntoView({behavior:'smooth',block:'start'});
}
function studioAdvanceRound(){
 if(studioCapture||gestureCapture||studioRoundIndex>=studioRounds.length-1)return;
 studioSelect(iCalTests.indexOf(studioRounds[studioRoundIndex+1].tests[0]));
 try{window.scrollTo({top:0,behavior:'smooth'});}catch{}
}
function studioNextTest(){const active=studioRounds[studioRoundIndex];if(active.tests.at(-1)===iCalTests[studioSelection])studioFinishRound();else studioSelect(studioSelection+1);}
function studioList(){
 const root=$('studioTests');root.replaceChildren();
 const round=studioRounds[studioRoundIndex];
 for(const [pos,t] of round.tests.entries()){
  const i=iCalTests.indexOf(t),b=document.createElement('button');b.className='studio-step'+(i===studioSelection?' selected':'');b.disabled=!!studioCapture||!!gestureCapture;b.setAttribute('aria-current',i===studioSelection?'step':'false');
  const label=document.createElement('span'),status=document.createElement('small'),r=studioSaved.records[t.id];label.textContent=(pos+1)+'. '+t.name;status.textContent=r?(r.evaluation.state==='reference-match'?'Matched':r.evaluation.state==='review'?'Review':r.evaluation.state==='partial'?'Partial':'Captured'):'Not run';
  b.append(label,status);b.onclick=()=>studioSelect(i);root.append(b);
 }
 const records=Object.values(studioSaved.records),roundComplete=round.tests.filter(t=>studioSaved.records[t.id]?.complete).length,matched=round.tests.filter(t=>studioSaved.records[t.id]?.evaluation.state==='reference-match').length,total=records.filter(r=>r.complete).length;
 $('studioAdvanceRound').hidden=roundComplete!==round.tests.length||studioRoundIndex===studioRounds.length-1;
 $('studioAdvanceRound').disabled=!!studioCapture||!!gestureCapture;
 sWrite('studioProgress',roundComplete+' / '+round.tests.length+' in this round');sWrite('studioMatches',matched+' matched · '+total+' / '+iCalTests.length+' total');sWrite('studioRoundHint',round.hint);$('studioProgressFill').style.width=(100*roundComplete/round.tests.length)+'%';
 studioFit();$('studioExport').disabled=!records.length||!!studioCapture;$('studioExportSamples').disabled=!(studioSamples.size||studioSampleHistory.size)||!!studioCapture;
}
function studioSelect(i){
 if(studioCapture||gestureCapture)return;poseReset();poseAutoArmed=true;studioSelection=i;const t=iCalTests[i],r=studioSaved.records[t.id];const roundIndex=studioRounds.findIndex(x=>x.tests.includes(t));if(roundIndex>=0&&roundIndex!==studioRoundIndex){studioRoundIndex=roundIndex;sWrite('studioExportRoundMessage','After finishing the round, download both files and send them for analysis.');}$('studioRound').value=String(studioRoundIndex);$('studioCircWrap').hidden=t.id!=='roll';$('studioReferenceDetails').open=!!t.optional||t.id==='roll'||t.id==='tilt45';
 sWrite('studioTestName',t.name);sWrite('studioInstruction',poseSpec(t)?.rotation?'Move the dot into the green circle. Keep this side facing up and turn the ball like a jar lid, three full turns.':t.gravityAxis!=null?'Hold the ball in your hands. Slowly rotate it using the target below.':t.description);sWrite('studioReferenceLabel','Independent reference ('+t.unit+')');
 $('studioReference').value=r?.reference??t.reference??'';$('studioNotes').value=r?.notes??'';$('studioReference').placeholder=t.optional?'Optional — measured reference':'Enter known count or angle';
 $('studioReference').min=Number.isInteger(t.gravityAxis)?'-20':'0';$('studioReference').step=t.unit==='taps'||t.unit==='pairs'||t.unit==='groups'||t.unit==='flights'?'1':'any';
 $('studioReferenceNote').textContent=t.optional?'Leave blank to capture without claiming accuracy. Enter an independently measured value to compare.':'Use the known reference from the instructions. You can change it if the movement actually differs.';
 if(t.id==='roll')$('studioReferenceNote').textContent='Enter the independently measured travel distance and ball circumference. No slipping assumed.';
 sWrite('studioTimer',t.duration+'s');sWrite('studioState',r?'Recorded':'Ready');sWrite('studioHint',studioPhaseValue==='ready'?(poseSpec(t)?.rotation?'Get on target, then start. Count three full turns yourself.':poseSpec(t)?'Follow the dot. The test can start on its own.':'Start when you are ready. Three-second countdown.'):'Connect and align the ball first.');
 studioResults(r);studioButtons();studioList();poseDraw(performance.now());studioFlightGuide();
}
function studioFit(){
 const current=typeof activeUnitCorrection!=='undefined'?activeUnitCorrection:null,proposal=studioUnitCorrection(studioDeviceId);
 const state=studioPhaseValue==='ready'?(current?'Individual sensor correction active':proposal?'Individual correction saved · applies at next connection':'Automatic startup alignment active · no individual gravity correction yet'):proposal?'Individual correction saved · applies when connected':'Connect your ball to start';
 sWrite('studioCalibrationStatus','Shared BallZ model profile · '+state);
 const root=$('studioFitAxes');root.replaceChildren();
 for(const fit of iSixPose(studioSaved.records)){const card=document.createElement('div'),axis=document.createElement('strong'),status=document.createElement('small'),detail=document.createElement('span');axis.textContent=fit.axis+' axis';status.textContent=Number.isFinite(fit.biasMps2)?(current?'Active correction on this ball':proposal?'Validated · next connection':fit.state):fit.state;detail.textContent=Number.isFinite(fit.biasMps2)?'Offset '+fit.biasMps2.toFixed(3)+' m/s² · gain ×'+fit.scaleCorrection.toFixed(4):'—';card.append(axis,status,detail);root.append(card);}
}
function studioResultRow(root,k,v){const row=document.createElement('div');row.className='studio-result-row';const a=document.createElement('span'),b=document.createElement('strong');a.textContent=k;b.textContent=v;row.append(a,b);root.append(row);}
function studioResults(r){
 const root=$('studioResults');root.replaceChildren();root.hidden=!r;if(!r){$('studioReplay').hidden=true;return;}
 const m=r.summary,t=iCalTests.find(x=>x.id===r.id),result=document.createElement('p');result.className='studio-result-status '+r.evaluation.state;result.textContent=r.evaluation.message;root.append(result);
 studioResultRow(root,I_LABELS[t.metric]||t.metric,sFmt(m[t.metric],t.unit==='taps'||t.unit==='pairs'||t.unit==='groups'||t.unit==='flights'?0:2)+' '+(Number.isFinite(m[t.metric])?t.unit:''));
 if(r.reference!=null){studioResultRow(root,'Independent reference',sFmt(r.reference,2)+' '+t.unit);studioResultRow(root,'Signed error',sFmt(r.evaluation.error,2)+' '+t.unit);}
 studioResultRow(root,'Sample count',m.sampleCount.toLocaleString());
 if(r.complete&&r.completionMode&&r.completionMode!=='timed')studioResultRow(root,'Recording','Saved after planned movements, before full timer');
 studioResultRow(root,'Observed sample throughput',sFmt(m.observedRateHz,0)+' samples/s');
 studioResultRow(root,'Peak acceleration',sFmt(m.peakG,1)+' g');
 studioResultRow(root,'Peak angular speed',sFmt(m.peakRPM,0)+' RPM');
 if(t.group==='Foundation'){studioResultRow(root,'Stillness',sFmt(100*m.staticFraction,1)+'%');studioResultRow(root,'Acceleration variability',sFmt(m.noiseG,3)+' g');studioResultRow(root,'Residual gyro noise',sFmt(m.gyroNoiseRps,3)+' rad/s');studioResultRow(root,'Orientation change',sFmt(m.orientationDriftDeg,1)+'°');}
 if(t.group==='Touch'){studioResultRow(root,'Red / blue / groove',m.redTaps+' / '+m.blueTaps+' / '+m.grooveTaps);studioResultRow(root,'Double taps',m.doubleTaps);studioResultRow(root,'Shake candidates',m.shakes);studioResultRow(root,'Flight candidates',m.flights);}
 if(t.group==='Flight'){studioResultRow(root,'Candidate flights',m.flights);studioResultRow(root,'Median airtime',sFmt(m.airtimeS)+' s');studioResultRow(root,'Estimated vertical release speed',sFmt(Number.isFinite(m.verticalLaunchMps)?m.verticalLaunchMps*2.23694:null,1)+' mph');for(const [i,f] of m.flightsDetail.slice(0,12).entries())studioResultRow(root,'Flight '+(i+1),sFmt(f.airtimeSeconds)+' s · '+sFmt(f.riseCm,0)+' cm est. · '+sFmt(f.landingPeakG,1)+' g landing peak');}
 if(t.group==='Rotation')studioResultRow(root,'Single-axis consistency',sFmt(m.axisCoherence,1)+'%');
 if(t.id==='roll')studioResultRow(root,'Groove-aligned angular travel',sFmt(m.rollTurns)+' turns');
 if(t.id==='slide'||t.id==='lift'){studioResultRow(root,'Drift quality',m.translation.reason);studioResultRow(root,'Peak estimated translation speed',sFmt(m.peakTranslationMps,2)+' m/s');studioResultRow(root,'Uncorrected terminal drift',sFmt(m.translation.terminalDriftMps,2)+' m/s');}
 studioReplay(r);
}
function studioReplay(record){
 const capture=studioSamples.get(record.id),panel=$('studioReplay');panel.hidden=!capture||!capture.rows.length;if(panel.hidden)return;
 const canvas=$('studioReplayCanvas'),ctx=canvas.getContext('2d'),W=canvas.width,H=canvas.height,rows=capture.rows,n=rows.length;
 ctx.clearRect(0,0,W,H);ctx.fillStyle='#10151e';ctx.fillRect(0,0,W,H);
 let maxG=4,maxR=120;for(const row of rows){maxG=Math.max(maxG,iVec(row.slice(0,3))/I_G);maxR=Math.max(maxR,iRPM(iVec(row.slice(3,6))));}
 ctx.strokeStyle='#2a3240';ctx.lineWidth=1;for(let j=1;j<4;j++){ctx.beginPath();ctx.moveTo(0,j*H/4);ctx.lineTo(W,j*H/4);ctx.stroke();}
 for(const f of record.summary.flightsDetail){ctx.fillStyle='#b9fa661a';ctx.fillRect(f.startSample/n*W,0,Math.max(1,(f.endSample-f.startSample)/n*W),H);}
 const buckets=Math.min(W,n),stride=Math.ceil(n/buckets);
 for(const [kind,max,color] of [[0,maxG,'#b9fa66'],[1,maxR,'#6e95ff']]){
  ctx.strokeStyle=color;ctx.lineWidth=1.8;ctx.beginPath();let started=false;
  for(let i=0;i<n;i+=stride){let p=0;for(let j=i;j<Math.min(n,i+stride);j++)p=Math.max(p,kind?iRPM(iVec(rows[j].slice(3,6))):iVec(rows[j].slice(0,3))/I_G);
   const x=i/n*W,y=H-8-p/max*(H-16);if(started)ctx.lineTo(x,y);else{ctx.moveTo(x,y);started=true;}}
  ctx.stroke();
 }
 for(const e of capture.events){const x=(e.sample-capture.firstSampleNumber)/n*W;if(x<0||x>W)continue;ctx.strokeStyle=e.kind==='red'?'#f45166':e.kind==='blue'?'#4c7afe':e.kind==='groove'?'#b9fa66':'#e9c977';ctx.lineWidth=1;ctx.beginPath();ctx.moveTo(x,0);ctx.lineTo(x,H);ctx.stroke();}
 sWrite('studioReplayScale',n.toLocaleString()+' samples · '+(n/I_HZ).toFixed(2)+' s · '+maxG.toFixed(1)+' g / '+maxR.toFixed(0)+' RPM');
}
function studioBegin(autoPose=false){
 if(studioCapture||gestureCapture||studioPhaseValue!=='ready')return;
 autoPose=autoPose===true;
 const t=iCalTests[studioSelection],raw=String($('studioReference').value).trim(),reference=raw===''?null:Number(raw),cm=String($('studioCircumference').value).trim()===''?null:Number($('studioCircumference').value);
 if(reference!=null&&(!Number.isFinite(reference)||(reference<0&&!Number.isInteger(t.gravityAxis)))){sWrite('studioHint','Enter a valid reference for this measurement, or leave it blank.');return;}
 if(cm!==null&&(!Number.isFinite(cm)||cm<=0)){sWrite('studioHint','Enter a positive measured circumference, or leave it blank.');return;}
 studioSaved.circumferenceCm=cm;studioPersist();studioCapture={test:t,reference,circumferenceCm:cm,stage:autoPose?'record':'countdown',autoPose,unitCorrection:typeof activeUnitCorrection!=='undefined'?activeUnitCorrection:null,begin:performance.now()+3000,rows:[],events:[],notes:String($('studioNotes').value).slice(0,2000)};
 if(autoPose){studioCapture.start=performance.now();studioCapture.deadline=studioCapture.start+(t.duration+4)*1000;if(poseGuideState)poseGuideState.bad=0;}
 $('studioResults').hidden=true;$('studioReplay').hidden=true;sWrite('studioState',autoPose?'Recording':'Get ready');sWrite('studioTimer',autoPose?t.duration+'s':'3');sWrite('studioHint',autoPose?'Hold the ball still until the recording finishes.':'Prepare for the movement.');studioButtons();studioList();
}
function studioFinish(reason,complete,completionMode='timed'){
 const c=studioCapture;if(!c)return;studioCapture=null;poseReset();if(c.autoPose&&!complete)poseAutoArmed=false;
 if(c.stage==='record'&&c.rows.length>0){
  const elapsed=Math.max(.001,(performance.now()-c.start)/1000),summary=iSummarize(c.rows,c.events,c.circumferenceCm,I_HZ,elapsed);
  complete=!!complete&&(completionMode==='user-finished'?studioFlexible(c.test)&&c.rows.length>=2*I_HZ:c.rows.length>=c.test.duration*I_HZ);
  const record={id:c.test.id,recordedAt:new Date().toISOString(),reference:c.reference,circumferenceCm:c.circumferenceCm,complete,reason,completionMode,detector:studioGentle(c.test)?'sensitive-v1':'standard',unitCorrection:c.unitCorrection,notes:String($('studioNotes').value).slice(0,2000),summary,evaluation:iEvaluate(c.test,summary,c.reference,complete)};
  const previous=studioSaved.records[c.test.id],previousCapture=studioSamples.get(c.test.id);if(previous)studioSaved.history.push(previous);if(previousCapture)studioSampleHistory.set(previousCapture.id+'|'+previousCapture.recordedAt,previousCapture);
  studioSaved.records[c.test.id]=record;studioSamples.set(c.test.id,{id:c.test.id,recordedAt:record.recordedAt,firstSampleNumber:c.firstSampleNumber,rows:c.rows,events:c.events,detector:studioGentle(c.test)?'sensitive-v1':'standard',completionMode,unitCorrection:c.unitCorrection});studioSaveSample(studioSamples.get(c.test.id));studioPersist();
  studioResults(record);sWrite('studioState',complete?'Recorded':'Partial');sWrite('studioTimer','Done');sWrite('studioHint',complete?'Review the result, then select the next calibration.':'Repeat when ready to complete the capture.');
 }else{sWrite('studioState','Ready');sWrite('studioTimer',c.test.duration+'s');sWrite('studioHint','Capture canceled.');}
 studioButtons();studioList();poseDraw(performance.now());studioFlightGuide();
}
function studioLeave(){poseReset();if(studioCapture)studioFinish('Left Calibration Studio',false);if(gestureCapture)gestureFinish(false,'Left Calibration Studio');}
function studioCaptureFrame(now){
 const c=studioCapture;if(!c)return;
 if(c.autoPose&&(c.poseLost||!poseGuideState||now-poseGuideState.last>poseFreshMs)){studioCapture=null;poseReset();sWrite('studioState','Try again');sWrite('studioTimer',c.test.duration+'s');sWrite('studioHint','The ball moved before the test finished. Return the dot to the center to retry.');studioButtons();studioList();return;}
 if(c.stage==='countdown'){
  if(now<c.begin){sWrite('studioTimer',Math.ceil((c.begin-now)/1000));return;}
  c.stage='record';c.start=now;c.deadline=now+(c.test.duration+4)*1000;sWrite('studioState','Recording');sWrite('studioHint','Perform the movement now.');studioButtons();
 }
 sWrite('studioTimer',Math.max(0,c.test.duration-c.rows.length/I_HZ).toFixed(1)+'s');const flexible=studioFlexible(c.test);
 if(flexible)$('studioStop').disabled=c.rows.length<2*I_HZ;
 sWrite('studioHint',c.autoPose?'Keep the ball still. Recording automatically.':flexible?(poseSpec(c.test)?.rotation?'Turn three times in the same direction, then click Finish & save.':'Do the movements, then click Finish & save.'):'Keep still until the timer finishes.');
 if(c.readyToFinish)studioFinish('Requested samples collected',true);
 else if(now>=c.deadline)studioFinish('Sensor coverage was too low to finish on time',false);
}
function studioScope(){
 const canvas=$('studioScope'),ctx=canvas.getContext('2d'),W=canvas.width,H=canvas.height,scope=studioTracker.scope;
 ctx.clearRect(0,0,W,H);ctx.fillStyle='#10151e';ctx.fillRect(0,0,W,H);
 ctx.strokeStyle='#2a3240';ctx.lineWidth=1;for(let n=1;n<4;n++){const y=n*H/4;ctx.beginPath();ctx.moveTo(0,y);ctx.lineTo(W,y);ctx.stroke();}
 if(!scope.length){ctx.fillStyle='#a2a8b9';ctx.font='16px system-ui';ctx.textAlign='center';ctx.fillText('Connect the ball to view the live signal',W/2,H/2);return;}
 const gMax=Math.max(4,...scope.map(x=>x[0])),rpmMax=Math.max(120,...scope.map(x=>x[1]));
 for(const [k,max,color] of [[0,gMax,'#b9fa66'],[1,rpmMax,'#6e95ff']]){ctx.beginPath();ctx.strokeStyle=color;ctx.lineWidth=2;for(let i=0;i<scope.length;i++){const x=(160-scope.length+i)*W/159,y=H-12-Math.min(1,scope[i][k]/max)*(H-24);if(i)ctx.lineTo(x,y);else ctx.moveTo(x,y);}ctx.stroke();}
 sWrite('scopeScale','Auto scale · '+gMax.toFixed(1)+' g / '+rpmMax.toFixed(0)+' RPM · last 4 seconds');
}
let studioTimelineKey='';
function studioRenderTimeline(){
 const key=studioTracker.eventLog.map(e=>e.kind+':'+e.sample).join('|');if(key===studioTimelineKey)return;studioTimelineKey=key;
 const root=$('studioTimeline');root.replaceChildren();if(!studioTracker.eventLog.length){const p=document.createElement('p');p.className='muted';p.textContent='No events yet. Move, tap or spin the ball.';root.append(p);return;}
 for(const e of studioTracker.eventLog.slice(0,20)){const row=document.createElement('div');row.className='studio-event';const a=document.createElement('strong'),b=document.createElement('span');a.textContent=studioNames[e.kind]||e.kind;b.textContent=e.detail;row.append(a,b);root.append(row);}
}
function studioFlightGuide(){
 const t=iCalTests[studioSelection],c=studioCapture;
 $('flightGuide').hidden=t.group!=='Flight';
 if(t.group!=='Flight')return;
 const count=c?.stage==='record'?c.events.filter(e=>e.kind==='flight').length:studioSaved.records[t.id]?.summary?.flights??0;
 sWrite('flightGuideCount',count+'/3');
 sWrite('flightGuideStatus',c?.stage==='record'?(count>=3?'Three tosses detected. Finish & save when still.':'Make your three small tosses.'):studioSaved.records[t.id]?.complete?'Test saved. Start if you want to repeat.':'Make three small tosses once the countdown ends.');
}
function studioDraw(force=false){
 const now=performance.now();if(!force&&now-studioLastDraw<125)return;studioLastDraw=now;
 const ready=studioPhaseValue==='ready',m=studioTracker,f=m.flight.latest;
 sWrite('studioMotion',ready?m.status:'Ball disconnected');sWrite('intelG',ready?sFmt(m.currentG,2)+' g':'—');sWrite('intelPeakG',ready?sFmt(m.peakG,1)+' g':'—');
 sWrite('intelRPM',ready?sFmt(m.rpm,0)+' RPM':'—');sWrite('intelPeakRPM',ready?sFmt(m.peakRPM,0)+' RPM':'—');
 sWrite('intelTurns',ready?sFmt(m.turns,2)+' turns':'—');sWrite('intelRoll',ready?sFmt(m.rollTurns,2)+' turns':'—');
 sWrite('intelHeight',ready&&f?sFmt(f.equalHeightEstimateM*3.28084,2)+' ft':'—');sWrite('intelAirtime',ready&&f?sFmt(f.airtimeSeconds,2)+' s':'—');
 sWrite('intelSpeed',ready&&f?sFmt(f.verticalLaunchEstimateMps*2.23694,1)+' mph':'—');
 sWrite('intelRollCm',ready?sFmt(m.rollTurns*studioCircumference(),1)+' cm':'—');sWrite('intelRollSpeed',ready?sFmt(studioCurrentRollMps*2.23694,1)+' mph':'—');
 sWrite('intelTouches',ready?Object.values(m.counts).slice(0,3).reduce((a,b)=>a+b,0):'—');sWrite('intelSensitiveTaps',ready?studioSensitiveTaps:'—');sWrite('intelShakes',ready?m.counts.shake:'—');
 const axesText=ready?'Accel XYZ (m/s²): '+accel.map(v=>v.toFixed(2)).join(' · ')+' | Gyro XYZ (rad/s): '+gyro.map(v=>v.toFixed(2)).join(' · '):'Accel XYZ — | Gyro XYZ —';sWrite('intelAxes',axesText);sWrite('studioAxes',axesText);sWrite('intelRate',ready?$('rate').textContent+' samples/s':'—');sWrite('intelSamples',ready?m.samples.toLocaleString():'—');
 poseDraw(now);studioFlightGuide();studioScope();studioRenderTimeline();studioRenderMotionLog();
}
function studioFrame(now){studioCaptureFrame(now);gestureFrame(now);poseFrame(now);studioDraw();}
function studioDownload(raw){
 const records=Object.values(studioSaved.records),payload={format:'BallZ Calibration Studio v2',detector:'Shared model profile; per-unit correction when validated',modelProfile:BallZCalibration.MODEL,unitCorrectionProposal:studioUnitCorrection(studioDeviceId),note:'Raw mapped body accelerations retained. Calibrated columns may include a device-specific correction. Experimental estimates.',sampleRateNominalHz:I_HZ,recordings:records,priorAttempts:studioSaved.history,circumferenceCm:studioSaved.circumferenceCm,gestureModels:studioSaved.gestures,motionHistory:studioSaved.motionLog,gravityFitProposal:iSixPose(studioSaved.records)};
 if(raw){payload.sampleFormat=['aX','aY','aZ','gX','gY','gZ','worldAX','worldAY','worldAZ','poleY','bodyUpY','qW','qX','qY','qZ','calAX','calAY','calAZ','calWorldAX','calWorldAY','calWorldAZ'];payload.sampleCaptures=[...studioSamples.values()];payload.priorSampleCaptures=[...studioSampleHistory.values()];}
 const url=URL.createObjectURL(new Blob([JSON.stringify(payload,null,raw?0:2)],{type:'application/json'})),a=document.createElement('a');a.href=url;a.download='BallZ-calibration-'+(raw?'samples':'report')+'-'+new Date().toISOString().replace(/[:.]/g,'-')+'.json';document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),30000);
}
function gestureDuration(){return [2.5,5,8,12].includes(Number($('gestureDuration').value))?Number($('gestureDuration').value):2.5;}
function gestureLength(m){return m.duration??2.5;}
function gestureModelsForDuration(){return studioSaved.gestures.filter(m=>gestureLength(m)===gestureDuration());}
function gestureButtons(){
 const blocked=studioPhaseValue!=='ready'||!!studioCapture||!!gestureCapture;
 $('gestureTrain').disabled=blocked;$('gestureRecognize').disabled=blocked||gestureModelsForDuration().filter(m=>m.examples.length>=3).length<2;$('gestureStop').hidden=!gestureCapture;$('gestureName').disabled=!!gestureCapture||!!studioCapture;$('gestureDuration').disabled=!!gestureCapture||!!studioCapture;const discovery=studioSamples.get('discovery');$('gestureImport').disabled=!!gestureCapture||!!studioCapture||!discovery||studioSaved.gestures.some(m=>m.sourceCapture===discovery.recordedAt);
}
function gestureList(){
 const root=$('gestureModels');root.replaceChildren();
 if(!studioSaved.gestures.length){const p=document.createElement('p');p.className='muted';p.textContent='No custom motions trained yet.';root.append(p);}
 for(const m of studioSaved.gestures){const row=document.createElement('div');row.className='gesture-model';const info=document.createElement('div'),name=document.createElement('strong'),count=document.createElement('small');name.textContent=m.label;count.textContent=gestureLength(m)+'s · '+m.examples.length+' / 3 minimum examples'+(m.examples.length>=3?' · Ready to compare':'');info.append(name,count);
 const add=document.createElement('button');add.className='quiet';add.textContent='Use label';add.disabled=!!gestureCapture||!!studioCapture;add.onclick=()=>{$('gestureName').value=m.label;$('gestureDuration').value=String(gestureLength(m));gestureButtons();};
 const remove=document.createElement('button');remove.className='quiet';remove.textContent='Remove';remove.disabled=!!gestureCapture||!!studioCapture;remove.onclick=()=>{if(!confirm('Remove this gesture signature?'))return;studioSaved.gestures=studioSaved.gestures.filter(x=>x!==m);studioPersist();gestureList();gestureButtons();};
 row.append(info,add,remove);root.append(row);}
 gestureButtons();
}
function gestureBegin(mode){
 if(studioPhaseValue!=='ready'||studioCapture||gestureCapture)return;
 const label=$('gestureName').value.trim().slice(0,40),found=studioSaved.gestures.find(x=>x.label===label);
 if(mode==='train'&&(!label||(!found&&studioSaved.gestures.length>=8))){sWrite('gestureResult',label?'Maximum eight gesture labels. Remove one to add another.':'Give your movement a short name.');return;}
 if(mode==='train'&&found&&gestureLength(found)!==gestureDuration()){sWrite('gestureResult','Use the same recording length as your earlier examples.');return;}if(mode==='recognize'&&gestureModelsForDuration().filter(x=>x.examples.length>=3).length<2)return;
 gestureCapture={mode,label,duration:gestureDuration(),stage:'countdown',begin:performance.now()+3000,rows:[]};sWrite('gestureTimer','3');sWrite('gestureResult','Get ready, then perform the same compact movement once.');studioButtons();gestureList();
}
function gestureFrame(now){
 const c=gestureCapture;if(!c)return;
 if(c.stage==='countdown'){if(now<c.begin){sWrite('gestureTimer',Math.ceil((c.begin-now)/1000));return;}c.stage='record';c.deadline=now+(c.duration+4)*1000;sWrite('gestureResult','Perform the motion now.');}
 sWrite('gestureTimer',Math.max(0,c.duration-c.rows.length/I_HZ).toFixed(1)+'s');
 if(c.readyToFinish)gestureFinish(true);else if(now>=c.deadline)gestureFinish(false,'Not enough sensor samples. Connect and try again.');
}
function gestureFinish(complete,reason='Recording canceled.'){
 const c=gestureCapture;if(!c)return;gestureCapture=null;sWrite('gestureTimer','Ready');
 if(!complete){sWrite('gestureResult',reason);studioButtons();gestureList();return;}
 const fp=iFingerprint(c.rows);
 if(fp.activity<.04){sWrite('gestureResult','Not enough movement. Repeat with a recognizable, safe gesture.');studioButtons();gestureList();return;}
 if(c.mode==='train'){
  let m=studioSaved.gestures.find(x=>x.label===c.label);if(!m){m={label:c.label,duration:c.duration,examples:[]};studioSaved.gestures.push(m);}
  m.examples.push(fp.vector);if(m.examples.length>6)m.examples.shift();studioPersist();sWrite('gestureResult','Saved '+m.label+' example '+m.examples.length+'. '+(m.examples.length<3?'Record more examples.':'Template ready to compare.'));
 }else{
  const result=iMatchGesture(fp,gestureModelsForDuration());sWrite('gestureResult',(result.matched?'Candidate: '+result.label+' · ':'')+result.reason+(Number.isFinite(result.distance)?' Feature distance '+result.distance.toFixed(3)+', lower is closer.':''));
 }
 studioButtons();gestureList();
}
function gestureImportDiscovery(){
 if(studioCapture||gestureCapture)return;
 const capture=studioSamples.get('discovery'),label=$('gestureName').value.trim().slice(0,40);
 if(!capture||!label){sWrite('gestureResult','Give your discovery movement a name first.');return;}
 if(studioSaved.gestures.some(m=>m.sourceCapture===capture.recordedAt)){sWrite('gestureResult','This discovery recording was already used.');return;}
 const duration=[2.5,5,8,12].reduce((a,b)=>Math.abs(b-capture.rows.length/I_HZ)<Math.abs(a-capture.rows.length/I_HZ)?b:a);
 if(Math.abs(capture.rows.length/I_HZ-duration)>1){sWrite('gestureResult','Discovery duration does not match a training window. Record a new example.');return;}
 const fp=iFingerprint(capture.rows);if(fp.activity<.04){sWrite('gestureResult','Not enough movement in the discovery recording.');return;}
 let m=studioSaved.gestures.find(x=>x.label===label);
 if(m&&gestureLength(m)!==duration){sWrite('gestureResult','Use a new label with the discovery recording length.');return;}
 if(!m&&studioSaved.gestures.length>=8){sWrite('gestureResult','Maximum eight labels.');return;}
 if(!m){m={label,duration,examples:[]};studioSaved.gestures.push(m);}
 m.sourceCapture=capture.recordedAt;m.examples.push(fp.vector);if(m.examples.length>6)m.examples.shift();
 $('gestureDuration').value=String(duration);studioPersist();gestureList();sWrite('gestureResult','Discovery saved as example '+m.examples.length+'. Repeat the same movement twice more at '+duration+' seconds.');
}
$('gestureImport').onclick=gestureImportDiscovery;$('gestureDuration').onchange=gestureButtons;
$('gestureOpen').onclick=()=>{const detail=$('gestureDetails');detail.open=true;try{const parent=detail.parentElement.closest('details');if(parent)parent.open=true;}catch{}detail.scrollIntoView({behavior:'smooth',block:'start'});};
$('gestureTrain').onclick=()=>gestureBegin('train');$('gestureRecognize').onclick=()=>gestureBegin('recognize');$('gestureStop').onclick=()=>gestureFinish(false);
$('studioNotes').oninput=()=>{const r=studioSaved.records[iCalTests[studioSelection].id];if(r&&!studioCapture){r.notes=String($('studioNotes').value).slice(0,2000);studioPersist();}};
$('studioRound').onchange=()=>{if(studioCapture||gestureCapture)return;const n=Number($('studioRound').value);if(studioRounds[n])studioSelect(iCalTests.indexOf(studioRounds[n].tests[0]));};
$('studioCompare').onclick=()=>{
 if(studioCapture||gestureCapture)return;const t=iCalTests[studioSelection],r=studioSaved.records[t.id];if(!r)return;
 const raw=String($('studioReference').value).trim(),reference=raw===''?null:Number(raw);
 if(reference!=null&&(!Number.isFinite(reference)||(reference<0&&!Number.isInteger(t.gravityAxis)))){sWrite('studioHint','Enter a valid reference.');return;}
 r.reference=reference;
 if(t.id==='roll'){const cm=Number($('studioCircumference').value);r.circumferenceCm=cm>0?cm:null;r.summary.rollCm=cm>0?r.summary.rollTurns*cm:null;}
 r.evaluation=iEvaluate(t,r.summary,reference,r.complete);studioPersist();studioResults(r);studioList();sWrite('studioHint','Reference comparison updated without repeating the capture.');
};
$('poseAuto').onchange=()=>{poseAutoArmed=$('poseAuto').checked;poseReset();};
$('studioStart').onclick=()=>studioBegin(false);$('studioStop').onclick=()=>{const c=studioCapture;if(!c)return;poseAutoArmed=false;if(c.stage==='record'&&studioFlexible(c.test)&&c.rows.length>=2*I_HZ)studioFinish('User finished planned movements',true,'user-finished');else studioFinish('Stopped by user',false);};$('studioAccept').onclick=studioAcceptShort;$('studioNext').onclick=studioNextTest;$('studioAdvanceRound').onclick=studioAdvanceRound;$('studioExport').onclick=()=>studioDownload(false);$('studioExportSamples').onclick=()=>studioDownload(true);
$('studioResetLive').onclick=studioResetLive;$('studioReset').onclick=()=>{if(!confirm('Clear calibration reports saved on this browser? Export them first if needed.'))return;studioSaved.records={};studioSaved.history=[];studioSamples.clear();studioSampleHistory.clear();studioClearSamples();studioPersist();studioSelect(studioSelection);};
$('studioCircumference').value=studioSaved.circumferenceCm??'';$('studioCircumference').onchange=()=>{const value=Number($('studioCircumference').value);studioSaved.circumferenceCm=value>0?value:null;studioPersist();studioDraw(true);};
studioRecoverCountMatches();studioSelect(0);gestureList();studioDraw(true);studioLoadSamples();

// The saved-ball connection can finish while the rest of the games load.
if(typeof startEarlyRestore==='function')startEarlyRestore();

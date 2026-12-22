/* Standalone test page. Shared engine supplies samples; this page owns all test state. */
'use strict';
const labSpaces=BallZPlaySpace;
let labSpace=labSpaces.get();
const lab= new BallZRollLab.RollLabInput(labSpaces.profile().fullScale||21), L=BallZRollLab, labG=BallZGolf;
const labAudio=new BallZAudio.ShowAudio({volume:.34,music:false});
const labCanvas=$('green'), labCtx=labCanvas.getContext('2d'), labBase=labG.courseAt(0,0,'club');
const labDistances={short:{title:'Short putt',tee:{x:320,y:150},cup:{x:320,y:100}},medium:{title:'Medium putt',tee:{x:320,y:260},cup:{x:320,y:100}},long:{title:'Long putt',tee:{x:320,y:350},cup:{x:320,y:75}},angle:{title:'Angled putt',tee:{x:256,y:300},cup:{x:397,y:105}}};
let labDistance='medium',labCourse,labBall,labStrokes=0,labRolling=false,labHoled=false,labMode='physical',labScreenAngle=-Math.PI/2,labLastAngle=-Math.PI/2,labLastResult=null,labLastShotAt=0,labLastSample=0,labLastFrame=0,labLastState='',labLastCue=0,labRefAt=0,labHandledResult=null,labSessionSamples=0,labQuiet=0,labQuietAt=0,labQuietProof=0,labTapAt=0,labConnected=false,labTrace=[],labEvents=[],labDropped=0,labRenderKey='',labNotice='',labError='',labLastTraceTime=0;
const precision=x=>Math.round(x*1000)/1000, degrees=x=>Math.round(x*180/Math.PI), labTime=()=>performance.now();
function studioUnitCorrection(id){
 try{const saved=JSON.parse(localStorage.getItem('ballz-calibration-device-v2:'+encodeURIComponent(id))||'null');return BallZCalibration.fit(saved?.records)}catch{return null}
}
function labCircumference(){
 try{const saved=JSON.parse(localStorage.getItem('ballz-calibration-device-v2:'+encodeURIComponent(device?.id||''))||'null');const cm=Number(saved?.circumferenceCm);if(cm>=20&&cm<=60)return cm}catch{}
 return BallZCalibration.MODEL.nominalCircumferenceCm;
}
function labUnlock(){labAudio.unlock();labAudio.configure({muted:!$('sound').checked,music:false});labAudio.setScene('play')}
function labRecord(kind,detail={},trace=true){
 const event={kind,atMs:Math.round(labTime()),sampleClockMs:Math.round(labSessionSamples/800*1000),distance:labDistance,mode:labMode,space:labSpace,strokes:labStrokes,...detail};
 if(trace)event.trace=labTrace.slice();
 labEvents.push(event);if(labEvents.length>60){labEvents.shift();labDropped++}
}
function labCancel(reason='',dropRef=false){
 if(dropRef)lab.reset();else lab.pause(reason);
 labRefAt=0;labHandledResult=null;labLastState='';labNotice=reason;
}
function labResetGreen(distance=labDistance){
 labCancel();labDistance=distance;
 const d=labDistances[distance];labCourse={...labBase,tee:{...d.tee},cup:{...d.cup}};
 labBall=labG.newBall(labCourse);labStrokes=0;labRolling=false;labHoled=false;labLastResult=null;
 labScreenAngle=Math.atan2(d.cup.y-d.tee.y,d.cup.x-d.tee.x);labLastAngle=labScreenAngle;
 $('distanceTitle').textContent=d.title;
 for(const button of document.querySelectorAll('[data-distance]'))button.setAttribute('aria-pressed',String(button.dataset.distance===distance));
 labDraw();labRender();
}
function labSetForward(){
 if(labSpace==='seated'||!labConnected||labRolling||document.hidden||labTime()-labLastSample>300)return;
 labUnlock();labCancel();lab.reset();lab.mode='physical';labRefAt=labTime()+2200;
 labNotice='';labRecord('reference-request',{},false);labRender();
}
function labArm(){
 if(labSpace==='seated'||!labConnected||labRolling||document.hidden||labTime()-labLastSample>300)return;
 if(labHoled)labResetGreen();
 if(labMode==='physical'&&lab.reference===null){labSetForward();return}
 labCancel();lab.arm(labMode,labScreenAngle);labNotice='';labRecord('arm',{},false);labRender();
}
function labActive(){return labRefAt>0||['reference','place','ready','motion'].includes(lab.state)}
function labHandleArm(){
 labUnlock();if(labActive()){labCancel('Disarmed');labRender();return}labArm();
}
function onPhase(p,detail){
 labConnected=p==='ready';
 $('connectionStatus').textContent=({ready:'Ball2 connected',calibrating:'Match your ball',connecting:'Connecting',reconnecting:'Connecting',disconnected:'Ball disconnected',error:'Connection needs attention'})[p]||p;
 $('connectionDetail').textContent=detail;
 $('connect').hidden=['ready','calibrating','connecting','reconnecting'].includes(p);
 $('disconnect').hidden=['disconnected','error'].includes(p);
 if(!labConnected){labCancel('',true);labQuiet=0;labQuietProof=0;labQuietAt=0;labLastSample=0;}
 labRender();
}
function onTap(t){
 const now=labTime();
 // One deliberate blue tap after the ball is retrieved; never interpret rolling impacts as shots.
 if(t.color!=='blue'||!labConnected||labRolling||labActive()||document.hidden||now-labLastShotAt<950||now-labTapAt<1000||now-labQuietAt>160||labQuietProof<.45||lab.reference===null&&labMode==='physical')return;
 labTapAt=now;labArm();
}
function onMotion(sp,dt){
 if(!labConnected||document.hidden)return;
 const now=labTime();
 if(labLastSample&&now-labLastSample>300){labCancel('Signal paused — arm again',true);labRecord('signal-gap',{},false);labQuiet=0;labQuietProof=0;labQuietAt=0;}
 labLastSample=now;
 const an=Math.hypot(...accel)/9.81;
 if(sp<.55&&an>.85&&an<1.15){labQuiet+=dt;if(labQuiet>=.45){labQuietAt=now;labQuietProof=labQuiet;}}else labQuiet=0;
 if(labRefAt&&now>=labRefAt){labRefAt=0;lab.mode='physical';lab.startReference();}
 if(!labRolling)lab.push(accel,gyro,q,dt);
 else { // Continue recording the actual physical travel, not gameplay input.
  const p=L.pose(q);if(p)lab.latest={...p,spin:sp,axis:gyro[1],gravity:an,stable:false};
 }
 if(++labSessionSamples%8===0){
  const p=lab.latest;labTrace.push([Math.round(labSessionSamples/800*1000),...accel.map(precision),...gyro.map(precision),...(p?[precision(p.heading),precision(p.tilt)]:[null,null])]);
  if(labTrace.length>650)labTrace.shift();
 }
}
function labLaunch(result,demo=false){
 if(labRolling||labHoled)return;
 labLastResult={...result,demo};labLastAngle=result.angle;
 labG.putt(labBall,result.angle,result.power);labStrokes++;
 labRolling=true;labLastShotAt=labTime();labRefAt=0;
 labAudio.tone({freq:300,endFreq:110,duration:.075,amp:.095,type:'triangle',attack:.003});
 labRecord(demo?'demo-shot':'shot',{result:{...result,estimatedSpeedMps:result.angularSpeed*labCircumference()/(100*2*Math.PI)},virtualStart:{x:labBall.x,y:labBall.y}},!demo);
}
function labDemo(){
 if(labRolling)return;
 labUnlock();if(labHoled)labResetGreen();labCancel('Demo');
 const angle=labMode==='screen'?labScreenAngle:Math.atan2(labCourse.cup.y-labBall.y,labCourse.cup.x-labBall.x);
 const suggested=labG.suggestedPower(labG.dist(labBall,labCourse.cup));
 labLaunch({angle,power:suggested,angularSpeed:(labSpaces.profile(labSpace).fullScale||21)*Math.pow(suggested/100,1/.84),windowMs:0,tiltDeg:0},true);labRender();
}
function labCurrentAim(){
 if(labMode==='screen')return labScreenAngle;
 if(lab.state==='motion')return lab.candidate.angle;
 if(lab.state==='spent'&&lab.result)return lab.result.angle;
 return lab.reference===null?-Math.PI/2:lab.angle;
}
function labDraw(){
 const c=labCtx,b=labBall,club=labCourse;if(!b)return;
 c.clearRect(0,0,640,420);
 const back=c.createLinearGradient(0,0,640,420);back.addColorStop(0,'#102821');back.addColorStop(1,'#12211f');c.fillStyle=back;c.fillRect(0,0,640,420);
 // A clean, top-down instrumentation green; actual putting collision boundaries are unchanged.
 c.save();c.beginPath();c.roundRect(30,30,580,360,14);c.fillStyle='#507a40';c.fill();c.clip();
 const turf=c.createLinearGradient(0,30,0,390);turf.addColorStop(0,'#80ad5b');turf.addColorStop(1,'#588b46');c.fillStyle=turf;c.fillRect(30,30,580,360);
 for(let y=35;y<390;y+=38){c.fillStyle='rgba(255,255,255,.028)';c.fillRect(30,y,580,19)}c.restore();
 c.strokeStyle='#d5d0a6';c.lineWidth=3;c.beginPath();c.roundRect(30,30,580,360,14);c.stroke();
 const cup=club.cup;c.beginPath();c.arc(cup.x,cup.y,club.cupRadius,0,Math.PI*2);c.fillStyle='#172a20';c.fill();c.lineWidth=1.5;c.strokeStyle='#d1e1b0';c.stroke();
 c.beginPath();c.moveTo(cup.x,cup.y);c.lineTo(cup.x,cup.y-27);c.strokeStyle='#eee9df';c.lineWidth=2;c.stroke();
 c.beginPath();c.moveTo(cup.x,cup.y-27);c.lineTo(cup.x+21,cup.y-20);c.lineTo(cup.x,cup.y-13);c.fillStyle='#f16c64';c.fill();
 if(!labHoled){
  if(!labRolling){
   const a=labCurrentAim(),length=70,ex=b.x+Math.cos(a)*length,ey=b.y+Math.sin(a)*length;
   c.save();c.strokeStyle=lab.state==='ready'?'#e1ff92':'#f1f2d8';c.lineWidth=2.7;c.lineCap='round';
   c.beginPath();c.moveTo(b.x+Math.cos(a)*11,b.y+Math.sin(a)*11);c.lineTo(ex,ey);c.stroke();
   c.beginPath();c.moveTo(ex-Math.cos(a-.55)*11,ey-Math.sin(a-.55)*11);c.lineTo(ex,ey);c.lineTo(ex-Math.cos(a+.55)*11,ey-Math.sin(a+.55)*11);c.stroke();c.restore();
  }
  c.beginPath();c.arc(b.x+1,b.y+3,9.5,0,Math.PI*2);c.fillStyle='#20372688';c.fill();
  const ballShade=c.createRadialGradient(b.x-3,b.y-4,1,b.x,b.y,9);ballShade.addColorStop(0,'#fff');ballShade.addColorStop(.9,'#dce6dc');ballShade.addColorStop(1,'#abb7a9');
  c.beginPath();c.arc(b.x,b.y,8,0,Math.PI*2);c.fillStyle=ballShade;c.fill();
 }
}
function labRender(){
 if(!labBall)return;
 const now=labTime(),active=labActive(),mode=labMode,reference=lab.reference!==null,hasSignal=labConnected&&now-labLastSample<300,canRoll=labSpace!=='seated';
 let state=lab.state,title='',detail='';
 if(labRolling){state='rolling';title='Rolling…';detail='Let the real ball roll to a soft stop. No need to stop it by hand.'}
 else if(labRefAt){state='reference';title='Point straight ahead';detail='Set the groove toward the screen, red on your right. Hold still for the tone.'}
 else if(!canRoll){state='idle';title='Seated play';detail='Use handheld putting in Putt Club, or select Compact or Open to test a real roll.'}
 else if(!labConnected&&labLastResult?.demo){state='spent';title=labHoled?'Holed!':'Demo complete';detail='Connect Ball2 to try the real motion controls.'}
 else if(!labConnected){state='idle';title=phase==='calibrating'?'Match your Ball2':'Connect your Ball2';detail=phase==='calibrating'?'Red toward you. Groove vertical. Hold still.':'Use desktop Chrome and keep this tab active.'}
 else if(!hasSignal){state='idle';title='Waiting for motion';detail='Keep your ball connected, then arm when samples resume.'}
 else if(labHoled){state='spent';title='Holed!';detail='Retrieve Ball2. Tap blue or start the next putt.'}
 else if(state==='reference'){title='Set forward';detail='Groove toward the screen. Red on your right. Hold still.'}
 else if(state==='place'){title='Place the ball';detail=lab.reason||'Red on your right. Hold still briefly, then roll.'}
 else if(state==='ready'){title='Ready to roll';detail=mode==='physical'?'Turn the groove to aim, then roll forward.':'Aim is set on the green. Roll forward.'}
 else if(state==='motion'){title='Measuring roll';detail='Release naturally.'}
 else if(state==='rejected'){title='Roll not counted';detail=lab.reason+'. Arm and try again.'}
 else if(state==='spent'||labLastResult){title='Next putt';detail='Retrieve Ball2. Tap blue or arm next putt.'}
 else{title=mode==='physical'&&!reference?'Set your forward direction':'Ready to set up';detail=labNotice||(mode==='physical'&&!reference?'Set the ball on the floor, groove pointing toward the screen.':'Arm, place and roll.');}
 const key=[state,title,detail,labStrokes,labHoled,reference,mode,labSpace,active,hasSignal,labRolling,labLastResult?.power,labLastResult?.demo].join('|');
 if(key!==labRenderKey){labRenderKey=key;$('status').dataset.state=state;$('statusTitle').textContent=title;$('statusText').textContent=detail;$('strokes').textContent=labStrokes;
  $('arm').disabled=!canRoll||!hasSignal||labRolling;$('arm').textContent=active?'Disarm':labHoled?'Next putt':mode==='physical'&&!reference?'Set forward & arm':'Arm next putt';
  $('zero').hidden=mode!=='physical';$('zero').disabled=!canRoll||!hasSignal||labRolling||!reference;$('demo').disabled=labRolling;$('physicalGuide').hidden=mode!=='physical'||!canRoll;$('screenGuide').hidden=mode!=='screen'||!canRoll;$('playSpace').disabled=labRolling;$('playSpace').value=labSpace;$('spaceCopy').textContent=labSpace==='seated'?'Handheld mode is in Putt Club.':labSpace==='compact'?'Short rolls reach full in-game power with less movement.':'A wider speed range for more room.';
  for(const el of document.querySelectorAll('input[name=mode]'))el.disabled=labRolling;
  $('lastShot').textContent=labLastResult?(labLastResult.demo?'Demo · ':'')+Math.round(labLastResult.power)+'% · '+(labLastResult.power<30?'Soft':labLastResult.power<70?'Medium':'Firm'):'No shots yet';
 }
 const angle=labRolling?labLastAngle:labCurrentAim(),delta=degrees(L.wrap(angle+Math.PI/2));
 $('aimLabel').textContent='Aim: '+(Math.abs(delta)<1?'straight':Math.abs(delta)+'° '+(delta>0?'right':'left'));
 const p=labConnected?lab.latest:null;
 $('tilt').textContent=p?degrees(p.tilt)+'°':'—';$('speed').textContent=p?Math.abs(p.axis).toFixed(1)+' rad/s':'—';$('heading').textContent=p&&reference?degrees(L.wrap(p.heading-lab.reference))+'°':'—';
 $('window').textContent=labLastResult&&!labLastResult.demo?labLastResult.windowMs+' ms':'—';
}
function labFrame(now){
 const dt=labLastFrame?Math.min(.06,Math.max(0,(now-labLastFrame)/1000)):0;labLastFrame=now;
 if(labConnected&&labLastSample&&now-labLastSample>300&&labActive()){
  labCancel('Signal paused — arm again',true);labRecord('signal-gap',{},false);
 }
 if(lab.state!==labLastState){
  const old=labLastState;labLastState=lab.state;
  if(lab.state==='ready'&&now-labLastCue>1000){labLastCue=now;labAudio.cue('lock');if(old==='reference')labRecord('reference-set',{heading:lab.reference},false)}
  if(lab.state==='rejected'){labRecord('rejected',{reason:lab.reason});labAudio.cue('miss');}
 }
 if(lab.state==='spent'&&lab.result!==labHandledResult&&lab.result&&!labRolling){
  labHandledResult=lab.result;labLaunch(lab.result);
 }
 if(labRolling&&!document.hidden){
  const result=labG.tick(labBall,labCourse,dt);
  if(result==='hole'||result==='stop'||result==='water'){
   labRolling=false;labHoled=result==='hole';labAudio.cue(labHoled?'success':'neutral');
   labRecord('virtual-result',{result,position:{x:labBall.x,y:labBall.y},distanceRemaining:labG.dist(labBall,labCourse.cup)},!labLastResult?.demo);
   if(!labHoled)labScreenAngle=Math.atan2(labCourse.cup.y-labBall.y,labCourse.cup.x-labBall.x);
  }
 }
 labDraw();labRender();requestAnimationFrame(labFrame);
}
function setLabSpace(space){
 if(space===labSpace)return;
 labSpace=space;lab.setScale(labSpaces.profile(space).fullScale||21);
 if(!labRolling)labCancel('Play space changed');labRender();
}
$('playSpace').value=labSpace;$('playSpace').onchange=()=>labSpaces.set($('playSpace').value);labSpaces.subscribe(setLabSpace);
$('connect').onclick=()=>{labUnlock();chooseDevice(chooseAmongBalls)};
$('disconnect').onclick=disconnectBall;
$('arm').onclick=labHandleArm;$('zero').onclick=labSetForward;$('reset').onclick=()=>labResetGreen();
$('demo').onclick=labDemo;$('sound').onchange=labUnlock;
document.querySelectorAll('[data-distance]').forEach(btn=>btn.onclick=()=>labResetGreen(btn.dataset.distance));
document.querySelectorAll('input[name=mode]').forEach(input=>input.onchange=()=>{if(input.checked&&!labRolling){labMode=input.value;labCancel();labRender();}});
labCanvas.addEventListener('pointerdown',e=>{
 if(labMode!=='screen'||labRolling||labHoled||lab.state==='motion')return;
 const r=labCanvas.getBoundingClientRect(),x=(e.clientX-r.left)*640/r.width,y=(e.clientY-r.top)*420/r.height;if(Math.hypot(x-labBall.x,y-labBall.y)<4)return;
 labScreenAngle=Math.atan2(y-labBall.y,x-labBall.x);if(labActive())lab.angle=labScreenAngle;labDraw();
});
$('missed').onclick=()=>{labRecord('player-marked-missed-roll',{state:lab.state,notes:$('notes').value.trim()});$('missed').textContent='Missed roll marked';setTimeout(()=>$('missed').textContent='Mark missed roll',1200)};
$('export').onclick=()=>{
 const payload={format:'BallZ Roll Lab v2',playSpace:labSpace,model:BallZCalibration.MODEL.id,nominalRateHz:800,traceRateHz:100,traceColumns:['t_ms','ax','ay','az','gx','gy','gz','heading_rad','tilt_rad'],circumferenceCm:labCircumference(),heading:'relative initial groove orientation; not compass or confirmed contact',events:labEvents,droppedEvents:labDropped,notes:$('notes').value.trim(),latestTrace:labTrace};
 const url=URL.createObjectURL(new Blob([JSON.stringify(payload,null,2)],{type:'application/json'})),a=document.createElement('a');a.href=url;a.download='BallZ-Roll-Lab-test.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),3000);
};
document.addEventListener('visibilitychange',()=>{if(document.hidden){labCancel('Tab paused',true);labQuiet=0;labAudio.setScene('off');}else{labLastFrame=0;labAudio.setScene('play')}});
labResetGreen();onPhase(navigator.bluetooth?'disconnected':'error',navigator.bluetooth?'Connect Ball2 to try physical putting.':'Bluetooth unavailable here — try a demo, or open this page in desktop Chrome.');
if(navigator.bluetooth)restoreDevice();
requestAnimationFrame(labFrame);

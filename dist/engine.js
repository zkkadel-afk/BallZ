
window.BallZBluetoothEngineStarted=true;
const S='e4755024-39d9-40ce-b56b-9f1edb6eb6a0',C='c0ef558a-2058-fabf-a140-8d5acde50b39',D='daad3d52-237c-90a7-b54b-8854a134d801',E='1d1f4039-23f5-33b2-c24e-704351f20585';
const steps=[[C,'03060003400000000004000000'],[C,'03020003400000000001000000'],[C,'03010005400000000000000000'],[C,'03030000400000000000000000'],[C,'030d0003400000000000000000'],[E,'08000000000000'],[E,'07000000000000'],[C,'030300044000000000ffffffff']];
const $=id=>document.getElementById(id),sleep=ms=>new Promise(r=>setTimeout(r,ms));
let device,chars={},busy=false,armed=false,decoder=null,packets=0,preStartPackets=0,motionNotifications=[],commandReplies=[],logs=[],heads=[],prefix=[],started=false,lastCount=0,lastAt=0;
let gyro=[0,0,0],accel=[0,0,0],rawAccel=[0,0,0],activeUnitCorrection=null,bias=[0,0,0],turns=0,q=[1,0,0,0],cal=null,calDone=false;
let stationary=null,autoPending=true,tiltMode=false,alignmentSamples=800,alignmentReadMs=2500,alignmentDeviceId=null;
const alignmentReadGate=window.BallZInstructionGate?.create({readMs:2500});
// Store only successful calibration familiarity, never pose or gyro bias.
// Warm reconnects also recognize existing players from older releases.
const alignedBalls=new Set();
let alignmentPromptTimer=null,quietRecoveryPose=false,alignmentStats=null;
function alignmentTiming(){
 if(!alignmentStats)return null;
 const {startedAt,...stats}=alignmentStats;
 return {...stats,elapsedMs:stats.elapsedMs??Math.max(0,Math.round(performance.now()-startedAt))};
}
function knownAlignedBall(id){
 if(!id)return false;if(alignedBalls.has(id))return true;
 try{return localStorage.getItem('ballz-aligned-v1:'+id)==='1'}catch{return false}
}
function rememberAlignedBall(id){
 if(!id)return;alignedBalls.add(id);try{localStorage.setItem('ballz-aligned-v1:'+id,'1')}catch{}
}
function configureAlignment(id,warm,readyRecovery=false){
 const returning=!!warm||knownAlignedBall(id)||!!id&&id===alignmentDeviceId&&alignmentReadMs===0;
 alignmentDeviceId=id;alignmentReadMs=returning?0:2500;quietRecoveryPose=!!readyRecovery&&returning;alignmentSamples=quietRecoveryPose?400:2800; // 3.5s of fresh samples at 800Hz on startup
}
function resetAlignmentRead(){alignmentReadGate?.reset(alignmentReadMs);}

let liveSampleAt=null,liveSampleCount=0,liveStreamTimer=null,streamGraceUntil=0,linkEstablished=false,notificationBindings=[],streamRecoveries=0,lastRecoveryReason=null;
const impactDetector=new ImpactDetector();
let tapCounts={red:0,blue:0,groove:0}, tapHistory=[], lastTap=null,sampleNo=0;
const dot=(a,b)=>a.reduce((s,x,i)=>s+x*b[i],0), cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]], times=(a,k)=>a.map(x=>x*k), unit=a=>times(a,1/(Math.hypot(...a)||1)), sub=(a,b)=>a.map((x,i)=>x-b[i]);
function matrixQuaternion(m){
 const [a,b,c]=m,[x,y,z]=a,[d,e,f]=b,[g,h,i]=c,t=x+e+i;let v;
 if(t>0){let s=Math.sqrt(t+1)*2;v=[s/4,(h-f)/s,(z-g)/s,(d-y)/s];}
 else if(x>e&&x>i){let s=Math.sqrt(1+x-e-i)*2;v=[(h-f)/s,s/4,(y+d)/s,(z+g)/s];}
 else if(e>i){let s=Math.sqrt(1+e-x-i)*2;v=[(z-g)/s,(y+d)/s,s/4,(f+h)/s];}
 else {let s=Math.sqrt(1+i-x-e)*2;v=[(d-y)/s,(z+g)/s,(f+h)/s,s/4];}
 return unit(v);
}
// Visible setup accepts blue facing up, within the same 30° pose tolerance.
const ALIGNMENT_BLUE_UP_MIN=Math.sqrt(3)/2;
const ALIGNMENT_RED_TILT_LIMIT=.5; // existing silent live-recovery grip
function align(up,manual=false){
 up=unit(up);let red=[0,-1,0];
 if(manual&&(quietRecoveryPose?Math.abs(dot(red,up))>ALIGNMENT_RED_TILT_LIMIT:up[1]<ALIGNMENT_BLUE_UP_MIN))return false;
 // Gravity gives true up, not player heading. Use a well-conditioned body
 // reference for blue-up; retain the old convention during silent recovery.
 let ref=manual&&!quietRecoveryPose?[0,0,1]:Math.abs(dot(red,up))>.97?[0,0,1]:red;
 let forward=unit(sub(ref,times(up,dot(ref,up)))),right=unit(cross(up,forward));
 q=matrixQuaternion([right,up,forward]);return true;
}
function autoAlign(v,a){
 if(!autoPending)return;
 const stats=alignmentStats??(alignmentStats={startedAt:performance.now(),targetSamples:alignmentSamples,samples:0,readGate:0,gyroRejected:0,gravityRejected:0,shiftRejected:0,poseRejected:0,longestHold:0});
 stats.samples++;
 if(alignmentReadGate&&!alignmentReadGate.ready()){stats.readGate++;stationary=null;return;}
 const g=mag(v),m=mag(a);
 const forgiving=alignmentSamples===2800&&!tiltMode;
 // Only the visible startup challenge gets hand-wobble tolerance.
 // Use the initial gravity direction, not a moving reference that could
 // let a player slowly turn the ball through a much larger angle.
 const gravityValid=m>=8.4&&m<=11.2;
 const magnitudeShift=forgiving&&stationary&&Math.abs(m-stationary.firstMagnitude)>.9;
 if(g>.85||!gravityValid||magnitudeShift){
  if(g>.85)stats.gyroRejected++;else if(!gravityValid)stats.gravityRejected++;else stats.shiftRejected++;
  // A short hand twitch pauses the ring, but its samples never enter
  // the gravity or gyro-bias averages. Sustained movement still resets.
  if(forgiving&&stationary){
   const now=performance.now();stationary.pauseAt??=now;
   stationary.pauseSamples=(stationary.pauseSamples||0)+1;
   if(now-stationary.pauseAt<=200&&stationary.pauseSamples<=160){stats.briefMotionSamples=(stats.briefMotionSamples||0)+1;return;}
  }
  stationary=null;return;
 }
 // Test gravity direction only on usable samples, not during a twitch
 // when linear acceleration can temporarily resemble a large tilt.
 if(forgiving&&stationary){
  if(stationary.pauseAt!==null&&performance.now()-stationary.pauseAt>200){stationary=null;return;}
  const f=stationary.first,fm=stationary.firstMagnitude;
  const cosine=(f[0]*a[0]+f[1]*a[1]+f[2]*a[2])/(fm*m);
  if(cosine<Math.cos(Math.PI/9)-1e-12){stats.shiftRejected++;stationary=null;return;}
 }
 if(!stationary)stationary={n:0,sum:[0,0,0],a:[0,0,0],first:[...a],firstMagnitude:m};
 if(!forgiving&&mag(sub(a,stationary.first))>.9){stats.shiftRejected++;stationary=null;return;}
 stationary.pauseAt=null;stationary.pauseSamples=0;
 stationary.n++;if(stationary.n>stats.longestHold)stats.longestHold=stationary.n;for(let i=0;i<3;i++){stationary.sum[i]+=v[i];stationary.a[i]+=a[i];}
 if(stationary.n>=alignmentSamples){
   const avg=stationary.a.map(x=>x/stationary.n);
   if(!align(avg,!tiltMode)){stats.poseRejected++;stationary=null;return;}stats.elapsedMs=Math.max(0,Math.round(performance.now()-stats.startedAt));bias=stationary.sum.map(x=>x/stationary.n);impactDetector.reset(avg);
   stationary=null;autoPending=false;calDone=true;lastConnectionFailure=lastNotificationCapture=null;rememberAlignedBall(device?.id);navigationMark('firstReadyMs');if(connectionTrace?.stages.ready===undefined){connectionMark('ready');recordConnectionResult('ready');}setPhase('ready',tiltMode?'Tilt aligned · heading approximate':'View matched · ready to play');
 }
}
function invRotate(v){let [w,x,y,z]=q;let p=[-x,-y,-z],t=times(cross(p,v),2);return v.map((a,i)=>a+w*t[i]+cross(p,t)[i]);}
function clearTaps(){tapCounts={red:0,blue:0,groove:0};lastTap=null;tapHistory=[];}
function tapTest(a){
 const t=impactDetector.push(a,gyro);if(!t)return;
 tapCounts[t.color]++;lastTap={color:t.color,force:t.force,side:t.side,at:performance.now()};
 tapHistory.push({sample:sampleNo,color:t.color,force:t.force,side:t.side,vector:t.vector});
 if(tapHistory.length>80)tapHistory.shift();
 if(calDone){if(typeof onTap==="function")onTap(lastTap);if(typeof testTap==="function")testTap(lastTap);}
}
const mag=a=>Math.hypot(...a),hex=a=>Array.from(a,x=>x.toString(16).padStart(2,'0')).join(' ');
function log(t){logs.push(new Date().toISOString().slice(11,23)+' '+t);if(logs.length>130)logs.shift();if($('log'))$('log').textContent=logs.join('\n');}
function status(t){log(t);$('connectionDetail').textContent=t;}
// A scrambled stream (see the decoder) also shows as an acceleration that
// never comes near gravity. Real play leaves that band for about a second at
// most (a long toss); four seconds means the data is wrong, so restart the
// stream: the reconnect screen shows and the next header resyncs decoding.
const ENGINE_SCRAMBLED_ACCEL_SAMPLES=3200;
let engineOffGravitySamples=0;
function engineScrambledAccel(a){
 const m=mag(a);if(m>=6&&m<=14){engineOffGravitySamples=0;return false;}
 if(++engineOffGravitySamples<ENGINE_SCRAMBLED_ACCEL_SAMPLES)return false;
 engineOffGravitySamples=0;log('Motion data out of range for 4 s; restarting the stream');recoverLink('motion-stream-scrambled');return true;
}
// A resting ball turns at zero, so its average gyro reading is the bias. A
// bias taken while the ball was slowly turning (a quick recovery uses half a
// second of samples) would otherwise turn a still ball on screen for good.
// Only a second of true rest qualifies: hand tremor, rolling, sliding and
// impacts are far noisier than the sensor's own noise (about 0.02 rad/s).
const ENGINE_REST_SAMPLES=800,ENGINE_REST_GYRO_SD=.03,ENGINE_REST_ACCEL_SD=.12,ENGINE_REST_MAX_SHIFT=.9;
let engineRestWindow=null,engineBiasRefinements=0;
function engineRefineBias(v,a){
 if(impactDetector.impact){engineRestWindow=null;return;}
 const r=engineRestWindow??(engineRestWindow={n:0,g:[0,0,0],g2:[0,0,0],a:[0,0,0],a2:[0,0,0]});
 r.n++;for(let i=0;i<3;i++){r.g[i]+=v[i];r.g2[i]+=v[i]*v[i];r.a[i]+=a[i];r.a2[i]+=a[i]*a[i];}
 if(r.n<ENGINE_REST_SAMPLES)return;
 engineRestWindow=null;
 const mean=x=>x.map(s=>s/r.n),sd=(s,s2)=>Math.max(...s.map((x,i)=>Math.sqrt(Math.max(0,s2[i]/r.n-(x/r.n)**2))));
 const g=mean(r.g),down=mag(mean(r.a));
 if(sd(r.g,r.g2)>ENGINE_REST_GYRO_SD||sd(r.a,r.a2)>ENGINE_REST_ACCEL_SD||down<9||down>10.6)return;
 if(mag(sub(g,bias))>ENGINE_REST_MAX_SHIFT)return;
 bias=g;engineBiasRefinements++;
}
function sample(g,a){
  sampleNo++;let v=BallZCalibration.rawGyro(g);rawAccel=BallZCalibration.rawAccel(a);accel=BallZCalibration.correct(rawAccel,activeUnitCorrection);
  if(!v.every(Number.isFinite)||!accel.every(Number.isFinite))return;
  // Actual decoded gyro/accel samples are the heartbeat, not a GATT flag
  // or the arrival of empty/partial notifications.
  if(started&&armed){
   if(liveSampleCount===0){connectionMark('firstSample');navigationMark('firstMotionMs');finishConnectionWatchdog();if(phase!=='calibrating'&&phase!=='ready')setPhase('calibrating','Blue side up!');}
   liveSampleAt=lastAt=performance.now();
   if(++liveSampleCount===200){
    connectionMark('liveStream');navigationMark('firstStableStreamMs');retryCount=0;autoConnecting=false;pickerNeeded=false;
    wakeRetryUsed=false;wakeBackoff=0;rangeRecovery=false;fastGattUsed=false;stopWakeWatch();
   }
  }
  if(started&&armed&&engineScrambledAccel(accel))return;
  if(!cal)autoAlign(v,accel);
  if(calDone&&!cal)engineRefineBias(v,accel);
  gyro=v.map((x,i)=>x-bias[i]);const sp=mag(gyro);if(!cal){if(calDone)tapTest(accel);
  const dt=1/BallZCalibration.MODEL.sampleRateHz;if(calDone&&sp>.08)turns+=sp*dt/(2*Math.PI);
  let corrected=sp>.06?[...gyro]:[0,0,0], an=mag(accel);
  if(calDone&&an>8.5&&an<11.1&&sp<3&&!impactDetector.impact){let gravity=invRotate([0,1,0]),err=cross(unit(accel),gravity);corrected=corrected.map((v,i)=>v+2*err[i]);}
  let [w,x,y,z]=q,[gx,gy,gz]=corrected,t=dt*.5;q=[w+(-x*gx-y*gy-z*gz)*t,x+(w*gx+y*gz-z*gy)*t,y+(w*gy+z*gx-x*gz)*t,z+(w*gz+x*gy-y*gx)*t];q=unit(q);if(calDone){if(typeof onMotion==="function")onMotion(sp,dt);if(typeof testSample==="function")testSample(g,a);}}
}
function packet(ev){if(!device?.gatt.connected)return;const v=ev.target.value,b=new Uint8Array(v.buffer,v.byteOffset,v.byteLength);
  // Command-channel replies are diagnostic only: a ball can acknowledge a
  // write and still answer that it refused it. Never decode them as motion.
  if(ev.target.uuid===C){if(commandReplies.length<24)commandReplies.push({atMs:connectionTrace?Math.round(performance.now()-connectionTrace.startedAt):null,acknowledged:startupAcknowledged,length:b.length,bytes:hex(b.subarray(0,32))});return;}
  if(ev.target.uuid!==D)return;packets++;
  if(!armed)preStartPackets++;
  if(motionNotifications.length<16)motionNotifications.push({beforeStart:!armed,atMs:connectionTrace?Math.round(performance.now()-connectionTrace.startedAt):null,acknowledged:startupAcknowledged,length:b.length,bytes:hex(b.subarray(0,128))});
  if(!armed)return;
  if(heads.length===0)log('First motion notification received ('+b.length+' bytes)');
  if(heads.length<16)heads.push(hex(b));
  try{
    // Header: a per-ball clock trim byte, then stream version 3.
    if(!started){for(let i=0;i<b.length;i++){prefix.push(b[i]);if(prefix.length>5)prefix.shift();if(prefix.length===5&&prefix[1]===3&&!prefix[2]&&!prefix[3]&&!prefix[4]){started=true;connectionMark('header');log('Motion stream header received');cancelStreamRecovery();decoder=new Ball2Decoder(sample);startLiveWatch();decoder.feed(Uint8Array.from([...prefix,...b.subarray(i+1)]));return;}}return;}
    decoder.feed(b);
  }catch(e){log('Decoder stopped: '+e.message);recoverLink(/scrambled/.test(e.message)?'motion-stream-scrambled':'decoder-error');}
}
let rangeRecovery=false,fastGattUsed=false,fastGattTimer=null;
let phase='disconnected',wanted=false,retryTimer=null,retryCount=0,epoch=0,timeout=null,settlePending=null,pickerNeeded=false,wakeWatch=null,wakeCandidate=null,wakeRetryUsed=false,wakePoll=null,wakeBackoff=0,stopDiscovery=null,chooseAmongBalls=false,knownBallChoices=[],resumeAfterPageShow=false;
let chooserOpen=false,rememberedDevice=null,restoring=false,manualPause=false,autoConnecting=false,lastRestore=-Infinity,permissionLookup=null,nativePermissionLookup=null,nativePermissionWake=null,reauthorizeId=null;
let permissionRetryTimer=null,permissionRetryPending=false,permissionRetryBackoff=0;
const BALL_ID_KEY='ballz-device',BALL_NAME_KEY='ballz-device-name';
// Chrome can report an authorized ball as "Unknown or Unsupported Device
// (address)". Keep the real name per ball whenever Chrome or a nearby
// advertisement supplies it, and never show players the raw address.
const BALL_NAMES_KEY='ballz-ball-names-v1';
function ballNames(){
 try{const names=JSON.parse(localStorage.getItem(BALL_NAMES_KEY)||'{}');return names&&typeof names==='object'&&!Array.isArray(names)?names:{}}catch{return {}}
}
function rememberBallName(id,name){
 if(!id||typeof name!=='string'||!/^Ball ?2/.test(name))return;
 const names=ballNames();if(names[id]===name)return;
 names[id]=name.slice(0,40);try{localStorage.setItem(BALL_NAMES_KEY,JSON.stringify(names))}catch{}
}
const ballProfileKey=id=>'ballz-player-stats-v1:ball:'+encodeURIComponent(id);
function ballNickname(id){
 try{const name=JSON.parse(localStorage.getItem(ballProfileKey(id))||'null')?.nickname;return typeof name==='string'?name.trim():''}catch{return ''}
}
// Nicknames live in the existing per-ball profile. Its store caches records,
// so use it when loaded; early startup has no cache to fall out of step with.
function renameBall(d,name){
 name=String(name??'').replace(/\s+/g,' ').trim().slice(0,24);
 if(window.BallZMyBall?.rename)window.BallZMyBall.rename(d.id,name);
 else try{const key=ballProfileKey(d.id);localStorage.setItem(key,JSON.stringify({...JSON.parse(localStorage.getItem(key)||'{}'),nickname:name}))}catch{}
 return {name:ballLabel(d),nickname:ballNickname(d.id)};
}
function ballLabel(d){
 const nickname=ballNickname(d.id);if(nickname)return nickname;
 if(/^Ball ?2/.test(d.name||''))return d.name;
 const known=ballNames()[d.id];if(typeof known==='string'&&known)return known;
 const address=/([0-9a-f]{2}):([0-9a-f]{2})\)?$/i.exec(d.name||'');
 return address?'Ball2 · '+(address[1]+address[2]).toUpperCase():'Ball2';
}
function rememberedBall(){
 try{return {id:localStorage.getItem(BALL_ID_KEY),name:localStorage.getItem(BALL_NAME_KEY)}}catch{return {id:null,name:null}}
}
function rememberBall(d){
 if(!d?.id)return;
 rememberedDevice=d;rememberBallName(d.id,d.name);
 try{localStorage.setItem(BALL_ID_KEY,d.id);if(d.name)localStorage.setItem(BALL_NAME_KEY,d.name);else localStorage.removeItem(BALL_NAME_KEY)}catch{}
}
// Browser-granted handles (not localStorage IDs) authorize a silent reconnect.
// Share a bounded lookup between startup and the manual button, so clicking
// while the page is restoring doesn't force Chrome to show a new chooser.
function permittedBalls(bt){
 if(typeof bt.getDevices!=='function')return Promise.resolve({state:'unsupported',devices:[]});
 if(permissionLookup)return permissionLookup;
 const lookup=async()=>{
  let timer;
  try{
   const preflight=window.BallZBluetoothPreflight;
   if(!nativePermissionLookup){
    const prior=preflight?.permissions?.();
    const native=prior||Promise.resolve().then(()=>bt.getDevices()).then(devices=>({state:'checked',devices}),error=>({state:'error',devices:[],error}));
    nativePermissionLookup=native;
    // A slow browser permission restore is still in flight after the UI
    // deadline. Keep its result available to the next attempt, not a second
    // competing getDevices request.
   }
   const result=await Promise.race([
    nativePermissionLookup,
    new Promise(resolve=>{timer=setTimeout(()=>resolve({state:'timeout',devices:[]}),1200);})
   ]);
   if(result.state!=='timeout')nativePermissionLookup=null;
   else if(nativePermissionWake!==nativePermissionLookup){
    const pending=nativePermissionWake=nativePermissionLookup;
    // If the original grant arrives late, use it immediately rather than
    // waiting out the next progressive retry delay.
    pending.then(()=>{
     if(nativePermissionLookup!==pending||!permissionRetryPending||restoring||wanted||busy||manualPause||document.hidden)return;
     stopPermissionRetry(false);lastRestore=-Infinity;restoreDevice();
    });
   }
   if(result.state!=='checked')preflight?.cancel?.();
   return result;
  }finally{clearTimeout(timer);}
 };
 permissionLookup=lookup().finally(()=>{permissionLookup=null;});
 return permissionLookup;
}
function ballCandidates(devices,saved){
 // Only previously authorized Ball2s (including the exact original saved
 // device, which may not advertise its name consistently, and any ball that
 // has already been played here, since Chrome may not report its name).
 return [...new Map(devices.filter(x=>x?.id&&(x.id===saved.id||x.name?.startsWith('Ball2')||knownAlignedBall(x.id))).map(x=>[x.id,x])).values()];
}
function matchingBall(devices,saved){
 const candidates=ballCandidates(devices,saved);
 return candidates.length===1?candidates[0]:null;
}
// If more than one authorized Ball2 exists, look for nearby advertisements
// from only those devices. Never guess between multiple or unverifiable
// candidates; Chrome's filtered chooser will let the player decide.
function scanNearbyBalls(candidates){
 if(candidates.length<2)return Promise.resolve(candidates[0]||null);
 if(typeof AbortController!=='function'||candidates.some(d=>typeof d.watchAdvertisements!=='function'))return Promise.resolve(null);
 return new Promise(resolve=>{
  const observed=new Set(),watches=[],active=new Set();let done=false,timer;
  function finish(){
   if(done)return;done=true;clearTimeout(timer);if(stopDiscovery===finish)stopDiscovery=null;
   for(const {d,controller,heard} of watches){try{d.removeEventListener('advertisementreceived',heard);controller.abort()}catch{}}
   resolve(active.size===candidates.length&&observed.size===1?candidates.find(d=>observed.has(d.id)):null);
  }
  stopDiscovery=finish;timer=setTimeout(finish,900);
  for(const d of candidates){
   if(done)break;
   const controller=new AbortController(),heard=e=>{
    if(done||(e.device||e.target)?.id!==d.id)return;
    rememberBallName(d.id,e.name);observed.add(d.id);if(observed.size>1)finish();
   };
   watches.push({d,controller,heard});
   try{d.addEventListener('advertisementreceived',heard);Promise.resolve(d.watchAdvertisements({signal:controller.signal})).then(()=>active.add(d.id),()=>{});}catch{}
  }
 });
}
function showKnownBallChoices(){
 const last=rememberedBall().id;
 return !!window.BallZConnectionUX?.chooseKnown?.(knownBallChoices.map(d=>({id:d.id,name:ballLabel(d),nickname:ballNickname(d.id),last:d.id===last})).sort((a,b)=>b.last-a.last),chooseAuthorizedBall,()=>chooseDevice(true),(id,name)=>renameBall(knownBallChoices.find(d=>d.id===id)||{id},name));
}
function chooseAuthorizedBall(id){
 if(!chooseAmongBalls||busy||wanted)return;
 const d=knownBallChoices.find(candidate=>candidate.id===id);
 if(!d)return;
 chooseAmongBalls=false;knownBallChoices=[];pickerNeeded=false;manualPause=false;wakeRetryUsed=false;
 startConnectionTrace('authorized-choice');retryCount=0;wanted=true;autoConnecting=true;rememberBall(d);openDevice(d);
}
function askWhichBall(candidates){
 knownBallChoices=candidates;chooseAmongBalls=true;pickerNeeded=true;manualPause=true;wanted=false;
 setPhase('disconnected','Multiple Ball2s available · choose which ball to connect');
 showKnownBallChoices();
}
function syncRememberedUI(){
 const idle=['disconnected','error'].includes(phase);
 if(idle){
  const text=chooseAmongBalls?'Choose ball':'Connect ball';
  for(const id of ['connect','golfConnect','priceTVConnect','heroConnect']){const node=$(id);if(node)node.textContent=text;}
 }
 // Background retries for an absent ball must not take away the way out.
 const switchable=idle||['connecting','reconnecting'].includes(phase)&&!chooserOpen;
 const other=$('changeBall');if(other)other.hidden=!(switchable&&rememberedDevice&&navigator.bluetooth);
 const cancel=$('disconnect');if(cancel)cancel.textContent=['connecting','reconnecting'].includes(phase)?'Cancel':'Disconnect';
}
function setPhase(p,detail){
 if(alignmentPromptTimer!==null){clearTimeout(alignmentPromptTimer);alignmentPromptTimer=null;}
 // Remembered balls still need live stationary samples and a valid pose.
 // Give that quick check time to finish without interrupting the console.
 const quietAlignment=p==='calibrating'&&alignmentReadMs===0&&alignmentSamples===400;
 const nativeDetail=quietAlignment?'Hold the ball still for a moment':detail;
 phase=p;if(p==='calibrating')resetAlignmentRead();status(nativeDetail);
 if(typeof onPhase==='function')onPhase(p,nativeDetail);
 else{
  // The header is already painted while the game bundle is still loading.
  // Reflect real native readiness and permit cancellation immediately.
  const title=$('connectionStatus'),dot=$('connectionDot'),connect=$('connect'),disconnect=$('disconnect'),calibration=$('calibration');
  if(title)title.textContent={disconnected:'Ball disconnected',connecting:'Connecting',reconnecting:'Connecting',calibrating:'Match your ball',ready:'Ball connected',error:'Connection needs attention'}[p];
  const bar=connect?.closest?.('.connection');if(bar)bar.dataset.state=p;
  if(dot)dot.className='dot '+(p==='ready'?'ready':p==='disconnected'||p==='error'?'':'wait');
  if(connect)connect.hidden=['ready','calibrating','connecting','reconnecting'].includes(p);
  if(disconnect)disconnect.hidden=p==='disconnected'||p==='error';
  if(calibration)calibration.hidden=p!=='calibrating';
 }
 const alignmentDialog=$('calibration');
 if(alignmentDialog?.showModal){
  if(quietAlignment){
   if(alignmentDialog.open)alignmentDialog.close();
   alignmentDialog.hidden=true;
   alignmentPromptTimer=setTimeout(()=>{
    alignmentPromptTimer=null;if(phase!=='calibrating')return;
    quietRecoveryPose=false;stationary=null;status(detail);alignmentDialog.hidden=false;
    if(!alignmentDialog.open){try{alignmentDialog.showModal();}catch{}}
   },1200);
  }else if(p==='calibrating'&&!alignmentDialog.open){try{alignmentDialog.showModal();}catch{}}
  else if(p!=='calibrating'&&alignmentDialog.open){alignmentDialog.close();}
 }
 syncRememberedUI();
}
// Give ordinary packet jitter and browser scheduling headroom. On a stale
// stream, pause gameplay through the standard phase hook and re-open the
// already permitted link. Stale notifications from old links are discarded.
const LIVE_STREAM_TIMEOUT_MS=2500,LIVE_STREAM_BUSY_GRACE_MS=750;
function stopLiveWatch(){
 if(liveStreamTimer!==null){clearTimeout(liveStreamTimer);liveStreamTimer=null;}
}
function startLiveWatch(){
 if(!started||!armed||!wanted||document.hidden)return;
 stopLiveWatch();streamGraceUntil=performance.now()+LIVE_STREAM_TIMEOUT_MS;
 const run=epoch;let lateGraceUsed=false;
 function check(){
  if(run!==epoch||!started||!armed||!wanted||document.hidden)return;
  if(!device?.gatt.connected){recoverLink('link-not-connected');return;}
  const now=performance.now(),next=Math.max(streamGraceUntil,(liveSampleAt??0)+LIVE_STREAM_TIMEOUT_MS);
  if(now<next){lateGraceUsed=false;schedule(next-now);return;}
  // If the main thread itself was stalled, allow queued notifications to
  // arrive before treating a delayed timer as a radio failure.
  if(!lateGraceUsed&&now-next>LIVE_STREAM_BUSY_GRACE_MS){lateGraceUsed=true;streamGraceUntil=now+LIVE_STREAM_BUSY_GRACE_MS;schedule(LIVE_STREAM_BUSY_GRACE_MS);return;}
  recoverLink(liveSampleCount?'motion-stream-stalled':'header-without-samples');
 }
 function schedule(wait){
  const timer=setTimeout(()=>{if(liveStreamTimer!==timer)return;liveStreamTimer=null;check();},Math.max(1,wait));
  liveStreamTimer=timer;
 }
 schedule(LIVE_STREAM_TIMEOUT_MS);
}
function detachNotifications(){
 for(const [c,listener] of notificationBindings){try{c.removeEventListener('characteristicvaluechanged',listener)}catch{}}
 notificationBindings=[];
}
function abandonLink(){
 engineOffGravitySamples=0;engineRestWindow=null;
 linkEstablished=false;stopLiveWatch();detachNotifications();
 armed=false;started=false;calDone=false;chars={};activeUnitCorrection=null;
}
function recoverLink(reason){
 if(!wanted||manualPause||!device)return;
 const d=device,wasLive=phase==='ready'||liveSampleCount>=200;
 if(wasLive){const alignedRecovery=phase==='ready'||!!connectionTrace?.alignedRecovery;startConnectionTrace('link-lost');connectionTrace.alignedRecovery=alignedRecovery;}
 connectionMark('transportInterrupted');lastRecoveryReason=reason;streamRecoveries++;
 log('Automatic Bluetooth recovery: '+reason);
 // Invalidate native operations and notification callbacks before asking
 // Chrome to disconnect. Its disconnect event must not start a second retry.
 ++epoch;busy=false;finishConnectionWatchdog();clearTimeout(retryTimer);retryTimer=null;
 abandonLink();autoConnecting=true;
 try{d.gatt.disconnect()}catch{}
 scheduleReconnect(wasLive);
}
function resetConnection(){
 abandonLink();decoder=null;liveSampleAt=null;lastAt=0;liveSampleCount=0;streamGraceUntil=0;prefix=[];heads=[];motionNotifications=[];commandReplies=[];preStartPackets=0;packets=lastCount=0;turns=0;q=[1,0,0,0];bias=[0,0,0];rawAccel=[0,0,0];activeUnitCorrection=null;calDone=false;cal=null;autoPending=true;stationary=null;alignmentStats=null;tiltMode=false;sampleNo=0;impactDetector.reset();clearTaps();
}
function recenter(tilt=false){if(!started||!device?.gatt.connected)return;activeUnitCorrection=typeof studioUnitCorrection==="function"?studioUnitCorrection(device.id):null;autoPending=true;calDone=false;stationary=null;engineRestWindow=null;alignmentStats=null;tiltMode=tilt;quietRecoveryPose=false;alignmentSamples=800;alignmentReadMs=knownAlignedBall(device.id)?0:alignmentReadMs;impactDetector.reset();setPhase('calibrating',tilt?'Hold the ball still for one second':'Blue side up!');}
// Keep retrying the exact authorized, remembered Ball2 while the arcade
// is visible. This does not depend on motion or advertisement API support.
// Advertisement events can accelerate one retry; later attempts are paced
// to avoid a tight loop against an advertising but unreachable peripheral.
const BACKGROUND_RETRY_DELAYS=[2000,3000,5000,8000,10000];
// Rapid false out-of-range errors on a nearby, awake saved Ball2 need
// a short recovery burst, not seconds of idle backoff. After that, pace
// attempts normally so a genuinely sleeping ball does not cause a tight loop.
const RANGE_RETRY_DELAYS=[300,700];
const FAST_GATT_RECOVERY_MS=3000;
function clearFastGattTimer(){clearTimeout(fastGattTimer);fastGattTimer=null;}
function stopWakeWatch(clearCandidate=true){
 if(clearCandidate)wakeCandidate=null;
 if(wakePoll!==null){clearTimeout(wakePoll);wakePoll=null;}
 const watch=wakeWatch;wakeWatch=null;
 if(!watch)return;
 try{watch.device.removeEventListener('advertisementreceived',watch.heard);watch.controller.abort();}catch{}
}
function permittedRetry(d){
 return !!d?.gatt&&d.id===rememberedBall().id&&d.id!==reauthorizeId;
}
function passiveReconnect(d,source){
 if(wakeCandidate!==d||!permittedRetry(d)||document.hidden||wanted||busy)return;
 // One advertisement-triggered attempt per polling interval, not per session.
 wakeRetryUsed=source==='advertisement';
 stopWakeWatch();manualPause=false;pickerNeeded=false;
 startConnectionTrace(source==='advertisement'?'nearby':'automatic-retry');
 retryCount=0;wanted=true;autoConnecting=true;openDevice(d);
}
function startWakeWatch(d,quick=false,afterFastTimeout=false){
 if(!permittedRetry(d))return;
 wakeCandidate=d;
 if(document.hidden||wanted||busy)return;
 if(wakePoll===null){
  const slot=wakeBackoff++;
  const wait=afterFastTimeout?300:quick&&slot<RANGE_RETRY_DELAYS.length?RANGE_RETRY_DELAYS[slot]:BACKGROUND_RETRY_DELAYS[Math.min(Math.max(0,slot-(rangeRecovery?RANGE_RETRY_DELAYS.length:0)),BACKGROUND_RETRY_DELAYS.length-1)];
  const poll=setTimeout(()=>{
   if(wakePoll!==poll)return;
   wakePoll=null;passiveReconnect(d,'timer');
  },wait);
  wakePoll=poll;
 }
 if(phase==='disconnected')setPhase('disconnected','Listening for your saved ball nearby · reconnecting automatically');
 if(wakeRetryUsed||wakeWatch||typeof d.watchAdvertisements!=='function'||typeof AbortController!=='function')return;
 const controller=new AbortController(),watch={device:d,controller,heard:null};
 watch.heard=event=>{
  const source=event.device||event.target;if(source?.id===d.id)rememberBallName(d.id,event.name);
  if(wakeWatch===watch&&source?.id===d.id)passiveReconnect(d,'advertisement');
 };
 wakeWatch=watch;
 const failed=error=>{
  if(wakeWatch!==watch)return;
  log('Optional nearby detection unavailable: '+(error?.message||error));
  wakeWatch=null;
  try{d.removeEventListener('advertisementreceived',watch.heard);controller.abort()}catch{}
  // Timed retries continue even on browsers without advertisement watching.
 };
 try{
  d.addEventListener('advertisementreceived',watch.heard);
  Promise.resolve(d.watchAdvertisements({signal:controller.signal})).catch(failed);
 }catch(error){failed(error);}
}
// A temporary Chrome permission-lookup failure is not a revoked grant.
function stopPermissionRetry(reset=true){
 if(permissionRetryTimer!==null){clearTimeout(permissionRetryTimer);permissionRetryTimer=null;}
 if(reset){permissionRetryPending=false;permissionRetryBackoff=0;}
}
function schedulePermissionRetry(){
 if(!rememberedBall().id||manualPause)return;
 permissionRetryPending=true;
 if(document.hidden||permissionRetryTimer!==null)return;
 const wait=BACKGROUND_RETRY_DELAYS[Math.min(permissionRetryBackoff++,BACKGROUND_RETRY_DELAYS.length-1)];
 const timer=setTimeout(()=>{
  if(permissionRetryTimer!==timer)return;
  permissionRetryTimer=null;
  if(!document.hidden&&!manualPause&&!wanted&&!busy)restoreDevice();
 },wait);
 permissionRetryTimer=timer;
}
function resumeBluetooth(){
 // A focus/visibility event can arrive before the calibration module loads.
 // Let the startup hook own that first attempt so per-ball correction is ready.
 if(typeof studioUseDevice!=='function'&&typeof onPhase!=='function')return;
 if(document.hidden){stopWakeWatch(false);stopPermissionRetry(false);stopLiveWatch();return;}
 if(started&&armed&&wanted&&liveStreamTimer===null)startLiveWatch();
 if(wakeCandidate&&!wanted&&!busy){startWakeWatch(wakeCandidate);return;}
 if(permissionRetryPending&&performance.now()-lastRestore<2000){schedulePermissionRetry();return;}
 restoreDevice();
}
// A browser GATT call can remain pending indefinitely (even before service
// discovery). One deadline covers connection, notifications, startup writes,
// retries and receipt of the first motion packet. Never wait on that promise
// to release the UI, and invalidate its epoch before disconnecting.
// A ball heard advertising is awake, and its link can take ten seconds or
// more to open. Give that attempt longer and never cut it short.
const AWAKE_LINK_DEADLINE_MS=15000;
const CONNECTION_DEADLINE_MS=10000,STREAM_RECOVERY_MS=3500,WARM_STREAM_RECOVERY_MS=2200;
const COLD_STARTUP_GAP_MS=100,WARM_STARTUP_GAP_MS=40;
let connectionTrace=null,arcadeBootAt=null;
// Measured from navigation, even if the first successful boot takes retries.
const navigationConnection={firstLinkMs:null,firstMotionMs:null,firstStableStreamMs:null,firstReadyMs:null};
function navigationMark(key){if(navigationConnection[key]===null)navigationConnection[key]=Math.round(performance.now());}
function markArcadeBoot(){arcadeBootAt=performance.now();connectionMark('arcadeReady');}
function startConnectionTrace(mode){
 const preflight=mode==='restore'&&window.BallZBluetoothPreflight?.available?window.BallZBluetoothPreflight:null;
 connectionTrace={mode,startedAt:preflight?.startedAt??performance.now(),preflight,attempts:[],stages:{}};
 if(preflight)connectionMark('appReady');
 if(arcadeBootAt!==null)connectionTrace.stages.arcadeReady=Math.max(0,Math.round(arcadeBootAt-connectionTrace.startedAt));
}
function connectionMark(stage){
 if(!connectionTrace)return;
 const elapsed=Math.max(0,Math.round(performance.now()-connectionTrace.startedAt));
 connectionTrace.stages[stage]=elapsed;
 const attempt=connectionTrace.attempts.at(-1);if(attempt)attempt.stages[stage]=elapsed;
}
function connectionTiming(){
 if(!connectionTrace)return null;
 const {mode,stages,attempts,preflight,startedAt}=connectionTrace,ready=stages.ready;
 return {mode,...(mode==='restore'?{navigationToReadyMs:ready===undefined?null:Math.round(startedAt+ready),navigationToArcadeMs:arcadeBootAt===null?null:Math.round(arcadeBootAt)}:{}),...(preflight?{preflight:preflight.timing()}:{}),alignment:alignmentTiming(),motionMs:stages.firstSample??null,totalMs:ready??Math.max(0,Math.round(performance.now()-connectionTrace.startedAt)),stages:{...stages},attempts:attempts.map(a=>({...a,stages:{...a.stages}}))};
}
// Small local-only history makes real-hardware latency and failure
// distributions easy to report across reloads. No device identifier is kept.
const CONNECTION_HISTORY_KEY='ballz-connection-history-v1';
function connectionHistory(){
 try{const values=JSON.parse(localStorage.getItem(CONNECTION_HISTORY_KEY)||'[]');return Array.isArray(values)?values.slice(-12):[]}catch{return []}
}
function recordConnectionResult(result){
 if(!connectionTrace||connectionTrace.recorded)return;
 connectionTrace.recorded=true;
 try{
  const history=connectionHistory();
  history.push({result,recordedAt:new Date().toISOString(),...connectionTiming(),navigation:{...navigationConnection}});
  localStorage.setItem(CONNECTION_HISTORY_KEY,JSON.stringify(history.slice(-12)));
 }catch{}
}
function connectionReport(){
 return {build:'hand-tolerance-v8-motion-capture-5',latest:connectionTiming(),navigation:{...navigationConnection},recent:connectionHistory(),
  health:{phase,link:!!device?.gatt.connected,liveSamples:liveSampleCount,lastSampleAgeMs:liveSampleAt===null?null:Math.round(performance.now()-liveSampleAt),recoveries:streamRecoveries,lastRecoveryReason,biasRefinements:engineBiasRefinements}};
}
// A slow radio link must not consume the time needed to start motion.
// Prompt links keep the single original deadline. Only a link that used most
// of it gets a fresh one, once per deadline, so retries stay bounded.
const SLOW_LINK_MS=4000;
let linkDeadlineExtended=false,deadlineStartedAt=0;
function extendDeadlineAfterLink(waitedMs){
 if(timeout===null||linkDeadlineExtended||!(waitedMs>=SLOW_LINK_MS))return;
 linkDeadlineExtended=true;clearTimeout(timeout);timeout=setTimeout(connectionTimedOut,CONNECTION_DEADLINE_MS);
}
let streamRecoveryTimer=null,startupAcknowledged=0,lastConnectionFailure=null,lastNotificationCapture=null;
function cancelStreamRecovery(){clearTimeout(streamRecoveryTimer);streamRecoveryTimer=null;}
function connectionDiagnostics(){
 return {build:'hand-tolerance-v8-motion-capture-5',timing:connectionTiming(),lastFailure:lastConnectionFailure,lastNotificationCapture,preStartPackets,notifications:motionNotifications.map(n=>({...n})),commandReplies:commandReplies.map(n=>({...n})),phase,detail:$('connectionDetail')?.textContent,ball:device?.name||rememberedBall().name,gattConnected:!!device?.gatt.connected,acknowledgedStartupCommands:startupAcknowledged,packets,started,armed,liveSamples:liveSampleCount,lastSampleAgeMs:liveSampleAt===null?null:Math.round(performance.now()-liveSampleAt),streamRecoveries,lastRecoveryReason,headers:heads.slice(),logs:logs.slice()};
}
function finishConnectionWatchdog(){
 cancelStreamRecovery();clearFastGattTimer();clearTimeout(timeout);timeout=null;
 if(settlePending){const settle=settlePending;settlePending=null;settle();}
}
function connectionTimedOut(fastGatt=false){
 if(!fastGatt){const stages=connectionTrace?.attempts.at(-1)?.stages||{};lastConnectionFailure={stage:stages.gattConnected===undefined?'bluetooth':stages.notificationsReady===undefined?'setup':started?'samples':startupAcknowledged<8?'setup':packets>preStartPackets?'header':'stream',acknowledged:startupAcknowledged,packets,preStartPackets,headers:heads.slice(),notifications:motionNotifications.map(n=>({...n})),commandReplies:commandReplies.map(n=>({...n}))};if(packets||commandReplies.length)lastNotificationCapture=lastConnectionFailure;}
 connectionMark(fastGatt?'gattFastTimeout':'timeout');recordConnectionResult(fastGatt?'gatt-fast-timeout':'timeout');++epoch;wanted=false;busy=false;autoConnecting=false;manualPause=true;pickerNeeded=!permittedRetry(rememberedDevice);
 clearTimeout(retryTimer);retryTimer=null;finishConnectionWatchdog();
 abandonLink();
 log(fastGatt?'Saved ball GATT stalled after out-of-range; cancelling for one prompt retry.':'Bluetooth connection timed out before motion data arrived. Startup acknowledgements: '+startupAcknowledged+'/8; motion notifications: '+packets+'.');
 // Disconnect even if connected is false: Chrome may have a pending connect.
 try{device?.gatt.disconnect()}catch{}
 setPhase('disconnected',pickerNeeded?'Connection timed out · select your ball in Bluetooth if needed':'Listening for your saved ball nearby · reconnecting automatically');
 if(fastGatt)wakeRetryUsed=true; // Let native cancellation settle before the next request.
 startWakeWatch(rememberedDevice,false,fastGatt);
}
function waitForSavedBall(result,quick=false){
 recordConnectionResult(result);wanted=false;busy=false;autoConnecting=false;manualPause=true;pickerNeeded=!permittedRetry(rememberedDevice);
 clearTimeout(retryTimer);retryTimer=null;finishConnectionWatchdog();
 setPhase('disconnected',pickerNeeded?'Could not reach your ball · select it again in Bluetooth':'Listening for your saved ball nearby · reconnecting automatically');
 startWakeWatch(rememberedDevice,quick);
}
function scheduleReconnect(fast=false){
 if(retryTimer||!wanted||!device)return;
 if(retryCount>=4){
  waitForSavedBall('retry-exhausted');return;
 }
 // Once a healthy link drops, start the first reconnect promptly and
 // still use the shorter proven warm handshake. Failed attempts keep
 // the existing exponential backoff and conservative startup spacing.
 const wait=fast&&retryCount===0?100:Math.min(4000,500*2**retryCount++);
 setPhase('reconnecting','Looking for your saved ball · retry in '+Math.max(1,Math.ceil(wait/1000))+'s');
 retryTimer=setTimeout(()=>{retryTimer=null;if(wanted&&!manualPause)openDevice(device);},wait);
}
function lost(ev){if(ev.target!==device||!linkEstablished||device?.gatt.connected)return;recoverLink('gatt-disconnected');}
async function openDevice(d){
 // Only release the guest if this exact device is becoming the primary.
 window.BallZMultiplayer?.releaseForPrimary(d.id);
 const warm=!!autoConnecting&&retryCount===0;
 if(!connectionTrace)startConnectionTrace(warm?'remembered':'new');
 connectionTrace.attempts.push({warm,stages:{}});connectionMark('gattStart');
 const run=++epoch;busy=true;cancelStreamRecovery();startupAcknowledged=0;clearTimeout(retryTimer);retryTimer=null;resetConnection();
 // Never reuse orientation or gyro bias across connections. The warm path
 // still observes fresh, continuous stationary samples. Only a live recovery is quick.
 configureAlignment(d.id,warm,!!connectionTrace.alignedRecovery);if(typeof studioUseDevice==="function")studioUseDevice(d.id);activeUnitCorrection=typeof studioUnitCorrection==="function"?studioUnitCorrection(d.id):null;setPhase(autoConnecting?'reconnecting':'connecting',connectionTrace?.mode==='automatic-retry'?'Listening for your saved ball nearby · reconnecting automatically':autoConnecting?'Connecting to your saved ball…':'Opening Bluetooth connection…');
 const heardAwake=connectionTrace.mode==='nearby';
 // Reuse the same deadline across retry attempts.
 if(timeout===null){
  const trace=connectionTrace.preflight,early=trace?.timing?.()?.gattStart;
  const spent=Number.isFinite(early)?Math.max(0,performance.now()-trace.startedAt-early):0;
  linkDeadlineExtended=false;deadlineStartedAt=performance.now()-spent;timeout=setTimeout(connectionTimedOut,Math.max(1,(heardAwake?AWAKE_LINK_DEADLINE_MS:CONNECTION_DEADLINE_MS)-spent));
 }
 let settle;const cancelled=new Promise(resolve=>{settle=resolve;settlePending=resolve;});
 const active=()=>run===epoch&&wanted&&device===d;
 // A single fast cancellation after a reported range error, only while
 // native GATT itself remains unopened. Once linked, keep the original
 // full deadline for discovery, subscriptions, commands and valid motion.
 if(warm&&rangeRecovery&&!heardAwake&&!fastGattUsed&&permittedRetry(d)){
  clearFastGattTimer();
  fastGattTimer=setTimeout(()=>{
   fastGattTimer=null;
   if(!active()||d.gatt.connected||linkEstablished)return;
   fastGattUsed=true;connectionTimedOut(true);
  },FAST_GATT_RECOVERY_MS);
 }
 // Keep the proven Ball2 command bytes and notification ordering unchanged.
 // A failed stream start may leave the peripheral connected but not sending
 // a fresh header. Repeat the same initialization on that link at most once.
 async function sendStartup(recovery=false){
  connectionMark(recovery?'recoveryStart':'startupStart');
  const gap=warm&&!recovery?WARM_STARTUP_GAP_MS:COLD_STARTUP_GAP_MS;
  for(let i=0;i<steps.length;i++){
   if(!active()||started)return;
   const [u,h]=steps[i];
   if(!chars[u])throw Error('Missing startup channel');
   // Entering streaming state can resume an earlier stream at once, header
   // included, before the explicit start request. Listen from that command.
   if(i===steps.length-2){prefix=[];armed=true;}
   if(i===steps.length-1){
    setPhase('connecting','Waiting for precision stream…');
   }
   await chars[u].writeValueWithResponse(Uint8Array.from(h.match(/../g),x=>parseInt(x,16)));
   if(!active())return;
   startupAcknowledged=i+1;connectionMark((recovery?'recoveryCommand':'command')+(i+1));
   log((recovery?'Recovery startup ':'Startup ')+(i+1)+' acknowledged');
   if(started){connectionMark(recovery?'recoveryAck':'startupAck');return;}
   if(i<steps.length-1)await sleep(gap);
  }
  connectionMark(recovery?'recoveryAck':'startupAck');
 }
 function failed(e){
  if(!active())return;
  clearFastGattTimer();
  const beforeLink=!linkEstablished&&!d.gatt.connected;
  connectionMark('attemptFailed');const attempt=connectionTrace?.attempts.at(-1);if(attempt)attempt.errorName=e.name;
  abandonLink();log(e.name+': '+e.message);
  if(e.name==='SecurityError'||e.name==='NotAllowedError'){
   recordConnectionResult('permission-required');rememberedDevice=null;reauthorizeId=d.id;wanted=false;autoConnecting=false;manualPause=true;pickerNeeded=true;
   finishConnectionWatchdog();try{if(d.gatt.connected)d.gatt.disconnect()}catch{};
   setPhase('disconnected','Ball remembered · select it again to grant Bluetooth permission');
  }else if(beforeLink&&e.name==='NetworkError'&&/no longer in range|not in range/i.test(e.message)&&permittedRetry(d)){
   // An authorized device is not necessarily advertising. Stop hammering
   // GATT and listen immediately; timed attempts also work without scan APIs.
   rangeRecovery=true;connectionMark('notReachable');waitForSavedBall('not-reachable',true);
  }else{try{if(d.gatt.connected)d.gatt.disconnect()}catch{}scheduleReconnect();}
 }
 const handshake=async()=>{
  if(device!==d){device?.removeEventListener('gattserverdisconnected',lost);device=d;device.addEventListener('gattserverdisconnected',lost);}
  const preflight=window.BallZBluetoothPreflight;
  const early=preflight?.takeLink?.(d,warm);
  let g,prepared,preflightReused=false;
  if(early){
   connectionMark('preflightClaimed');
   const result=await early;
   if(!active()){if(result.gatt?.connected&&(!wanted||device!==d))result.gatt.disconnect();return;}
   if(result.error)throw result.error;
   if(result.preparationError)throw result.preparationError;
   g=result.gatt;prepared=result.characteristics;preflightReused=!!g?.connected;
   if(Array.isArray(prepared))connectionMark('preflightServiceClaimed');
   // The speculative link is the first real attempt, not a free retry.
  }else preflight?.cancel?.();
  if(!g||!g.connected){prepared=null;preflightReused=false;g=d.gatt.connected?d.gatt:await d.gatt.connect();}
  if(!active()){if(g.connected&&(!wanted||device!==d))g.disconnect();return;}
  if(!g.connected)throw Error('Bluetooth link closed during setup');
  clearFastGattTimer();linkEstablished=true;connectionMark('gattConnected');extendDeadlineAfterLink(performance.now()-deadlineStartedAt);
  const earlyLinkMs=preflightReused?preflight?.timing?.()?.gattConnected:null;
  if(navigationConnection.firstLinkMs===null&&Number.isFinite(earlyLinkMs))navigationConnection.firstLinkMs=Math.round(preflight.startedAt+earlyLinkMs);
  else navigationMark('firstLinkMs');log('Bluetooth GATT link opened');
  connectionMark('serviceStart');
  let list=prepared;
  if(!Array.isArray(list)){const svc=await g.getPrimaryService(S);if(!active())return;list=await svc.getCharacteristics();}
  if(!active())return;chars={};for(const c of list)chars[c.uuid]=c;connectionMark('serviceDiscovered');
  connectionMark('notificationsStart');
  for(const u of [C,D]){if(!active())return;const c=chars[u];if(!c)throw Error('Missing motion channel');const listener=event=>{if(active()&&linkEstablished&&event.target===c&&chars[u]===c)packet(event);};c.addEventListener('characteristicvaluechanged',listener);notificationBindings.push([c,listener]);await c.startNotifications();}
  if(!active())return;
  connectionMark('notificationsReady');log('Motion notification channels subscribed');
  await sendStartup();
  if(!active())return;
  rememberBall(d);
  if(started)return;
  streamRecoveryTimer=setTimeout(async()=>{
   streamRecoveryTimer=null;
   if(!active()||started||!d.gatt.connected)return;
   log('Motion header not received after startup; restarting the stream on the same Bluetooth link.');
   armed=false;prefix=[];startupAcknowledged=0;busy=true;
   try{setPhase('connecting','Restarting precision stream…');await sendStartup(true);}
   catch(e){failed(e);}
   finally{if(active())busy=false;}
  },warm?WARM_STREAM_RECOVERY_MS:STREAM_RECOVERY_MS);
 };
 try{await Promise.race([handshake(),cancelled]);}
 catch(e){failed(e);}
 finally{if(settlePending===settle)settlePending=null;if(run===epoch)busy=false;}
}

async function chooseDevice(forceChooser=false){
 // An explicit switch interrupts a pending reconnect to the previous ball.
 // Only an already open browser chooser is left alone.
 if(chooserOpen||busy&&forceChooser!==true)return;
 if(!navigator.bluetooth){setPhase('error','Open BallZ in desktop Chrome with Bluetooth enabled');return;}
 if(forceChooser!==true&&chooseAmongBalls&&showKnownBallChoices())return;
 const other=forceChooser===true||pickerNeeded;
 if(other)window.BallZBluetoothPreflight?.cancel?.();
 if(stopDiscovery)stopDiscovery();
 if(device?.gatt.connected||wanted||busy)disconnectBall();
 stopWakeWatch();stopPermissionRetry();lastConnectionFailure=lastNotificationCapture=null;wakeRetryUsed=false;wakeBackoff=0;rangeRecovery=false;fastGattUsed=false;manualPause=false;autoConnecting=false;retryCount=0;
 // A BluetoothDevice handle still authorized in this tab can reconnect without the chooser.
 startConnectionTrace(other?'chooser':'connect');
 if(!other&&rememberedDevice?.gatt){
  wanted=true;autoConnecting=true;
  await openDevice(rememberedDevice);return;
 }
 busy=true;wanted=true;
 const requestEpoch=++epoch;
 try{
  // A click is a reconnect attempt, not an instruction to pair again.
  // Explicit Switch ball always goes straight to the chooser.
  if(!other&&rememberedBall().id&&typeof navigator.bluetooth.getDevices==='function'){
   const saved=rememberedBall();
   setPhase('reconnecting','Checking your saved Bluetooth connection…');
   connectionMark('permissionStart');const allowed=await permittedBalls(navigator.bluetooth);
   if(!wanted||requestEpoch!==epoch)return;connectionMark('permissionChecked');
   const existing=matchingBall(allowed.devices,saved);
   if(existing&&existing.id!==reauthorizeId){rememberBall(existing);autoConnecting=true;await openDevice(existing);return;}
  }
  // requestDevice needs actual browser user activation. Never open the
  // native picker from background restore, an elapsed click, or ball motion.
  if(navigator.userActivation?.isActive===false){wanted=false;manualPause=true;pickerNeeded=true;setPhase('disconnected','Tap Connect again to choose your ball in Bluetooth');return;}
  connectionMark('chooserStart');chooserOpen=true;setPhase('connecting','Choose your Ball2 in the Bluetooth dialog');
  let d;try{d=await navigator.bluetooth.requestDevice({filters:[{namePrefix:'Ball2'},{services:[S]}],optionalServices:[S]});}finally{chooserOpen=false;}
  if(!wanted||requestEpoch!==epoch)return;
  connectionMark('chooserSelected');reauthorizeId=null;pickerNeeded=false;chooseAmongBalls=false;knownBallChoices=[];rememberBall(d);await openDevice(d);
 }catch(e){
  if(requestEpoch===epoch){wanted=false;manualPause=true;setPhase('disconnected',e.name==='NotFoundError'?(chooseAmongBalls?'Multiple Ball2s available · choose which ball to connect':'No ball selected. Your previous ball is still remembered.'):e.message);}
 }finally{if(requestEpoch===epoch)busy=false;}
}
function startEarlyRestore(){
 // Called after the calibration/profile module loads; the app's ordinary
 // restore call is a deduplicated fallback. No game code is needed yet.
 const connect=$('connect'),disconnect=$('disconnect'),tilt=$('tiltOnly');
 if(connect){connect.onclick=chooseDevice;connect.disabled=false;}
 if(disconnect)disconnect.onclick=disconnectBall;
 const alignmentDialog=$('calibration');if(alignmentDialog)alignmentDialog.oncancel=e=>{e.preventDefault();disconnectBall();};
 const alignCancel=$('bzAlignCancel');if(alignCancel)alignCancel.onclick=disconnectBall;
 if(tilt)tilt.onclick=()=>{tiltMode=true;stationary=null;resetAlignmentRead();status('Tilt-only alignment · hold still');};
 if(window.BallZBootCancelled){manualPause=true;return;}
 if(!document.hidden&&rememberedBall().id)return restoreDevice();
}
async function restoreDevice(){
 if(document.hidden||restoring||busy||wanted||manualPause||!navigator.bluetooth)return;
 const saved=rememberedBall();
 if(performance.now()-lastRestore<2000)return;lastRestore=performance.now();
 stopPermissionRetry(false);permissionRetryPending=false;
 const bt=navigator.bluetooth,run=epoch;restoring=true;startConnectionTrace('restore');
 try{
  let d=rememberedDevice;
  let permissionState='checked',permissionError=null;
  if(!d){
   connectionMark('permissionStart');const allowed=await permittedBalls(bt);
   permissionState=allowed.state;permissionError=allowed.error;
   if(allowed.error)log('Saved Bluetooth permission check: '+allowed.error.message);
   if(run!==epoch||busy||wanted||manualPause)return;connectionMark('permissionChecked');
   const candidates=ballCandidates(allowed.devices,saved);
   d=candidates.length===1?candidates[0]:await scanNearbyBalls(candidates);
   if(run!==epoch||busy||wanted||manualPause)return;connectionMark('nearbyChecked');
   if(!d&&candidates.length>1){stopPermissionRetry();askWhichBall(candidates);return;}
  }
  if(run!==epoch||busy||wanted||manualPause)return;
  if(d){
   stopPermissionRetry();rememberBall(d);wanted=true;retryCount=0;autoConnecting=true;
   await openDevice(d);
  }else if(saved.id){
   const transient=permissionState==='timeout'||permissionState==='error'&&!['SecurityError','NotAllowedError'].includes(permissionError?.name);
   if(transient){
    recordConnectionResult('lookup-retry');
    setPhase('disconnected','Listening for your saved ball nearby · retrying Bluetooth automatically');
    schedulePermissionRetry();
   }else{
    stopPermissionRetry();recordConnectionResult('permission-needed');
    setPhase('disconnected',permissionState==='unsupported'?'Ball remembered · browser cannot restore Bluetooth permission after refresh':'Ball remembered · tap Connect to grant Bluetooth access');
   }
  }else syncRememberedUI();
 }catch(e){
  if(run===epoch&&!busy&&!wanted&&!manualPause){
   log('Remembered-device reconnect unavailable: '+e.message);
   if(saved.id){
    if(['SecurityError','NotAllowedError'].includes(e.name)){stopPermissionRetry();setPhase('disconnected','Ball remembered · browser needs Bluetooth permission again');}
    else{setPhase('disconnected','Listening for your saved ball nearby · retrying Bluetooth automatically');schedulePermissionRetry();}
   }
  }
 }finally{restoring=false;}
}
function disconnectBall(){
 lastConnectionFailure=lastNotificationCapture=null;
 connectionMark('cancelled');recordConnectionResult('cancelled');window.BallZBluetoothPreflight?.cancel?.();if(stopDiscovery)stopDiscovery();chooseAmongBalls=false;knownBallChoices=[];stopWakeWatch();stopPermissionRetry();wakeRetryUsed=false;wakeBackoff=0;rangeRecovery=false;fastGattUsed=false;
 if(phase==='connecting'||phase==='reconnecting')pickerNeeded=!!reauthorizeId;
 chooserOpen=false;manualPause=true;autoConnecting=false;wanted=false;++epoch;
 finishConnectionWatchdog();clearTimeout(retryTimer);retryTimer=null;abandonLink();busy=false;
 try{device?.gatt.disconnect()}catch{}
 setPhase('disconnected',rememberedBall().id?'Ball remembered · ready to connect':'Connect once, play anything');
}
// Player 1 leaves a two-ball session: player 2's authorized ball carries on
// alone through the ordinary connection path. Let its old link close first.
function adoptBall(d){
 if(!d?.gatt||!d.id)return false;
 disconnectBall();const run=epoch;
 setPhase('reconnecting','Connecting to your saved ball…');
 setTimeout(()=>{
  if(run!==epoch)return;
  startConnectionTrace('handoff');manualPause=false;pickerNeeded=false;retryCount=0;wanted=true;autoConnecting=true;rememberBall(d);openDevice(d);
 },400);
 return true;
}
if($('changeBall'))$('changeBall').onclick=()=>chooseDevice(true);
document.addEventListener('visibilitychange',resumeBluetooth);
window.addEventListener('focus',resumeBluetooth);
// A reload must release the old GATT link rather than leaving a pending
// request/notification session competing with the fresh document.
window.addEventListener('pagehide',()=>{
 connectionMark('pagehide');recordConnectionResult('navigation');
 window.BallZBluetoothPreflight?.cancel?.();
 resumeAfterPageShow=!manualPause&&(wanted||restoring)||!!wakeCandidate||permissionRetryPending;
 if(stopDiscovery)stopDiscovery();stopWakeWatch();stopPermissionRetry();++epoch;wanted=false;busy=false;manualPause=true;autoConnecting=false;
 finishConnectionWatchdog();clearTimeout(retryTimer);retryTimer=null;abandonLink();
 try{device?.gatt.disconnect()}catch{}
});
window.addEventListener('pageshow',event=>{
 if(event.persisted&&resumeAfterPageShow){resumeAfterPageShow=false;manualPause=false;restoring=false;lastRestore=-Infinity;restoreDevice();}
});
function rotate(v){const [w,x,y,z]=q,[a,b,c]=v;let t=[2*(y*c-z*b),2*(z*a-x*c),2*(x*b-y*a)];return[a+w*t[0]+y*t[2]-z*t[1],b+w*t[1]+z*t[0]-x*t[2],c+w*t[2]+x*t[1]-y*t[0]];}

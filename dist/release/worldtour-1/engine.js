
const S='e4755024-39d9-40ce-b56b-9f1edb6eb6a0',C='c0ef558a-2058-fabf-a140-8d5acde50b39',D='daad3d52-237c-90a7-b54b-8854a134d801',E='1d1f4039-23f5-33b2-c24e-704351f20585';
const steps=[[C,'03060003400000000004000000'],[C,'03020003400000000001000000'],[C,'03010005400000000000000000'],[C,'03030000400000000000000000'],[C,'030d0003400000000000000000'],[E,'08000000000000'],[E,'07000000000000'],[C,'030300044000000000ffffffff']];
const $=id=>document.getElementById(id),sleep=ms=>new Promise(r=>setTimeout(r,ms));
let device,chars={},busy=false,armed=false,decoder=null,packets=0,logs=[],heads=[],prefix=[],started=false,lastCount=0,lastAt=0;
let gyro=[0,0,0],accel=[0,0,0],rawAccel=[0,0,0],activeUnitCorrection=null,bias=[0,0,0],turns=0,q=[1,0,0,0],cal=null,calDone=false;
let stationary=null,autoPending=true,tiltMode=false;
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
function align(up,manual=false){
 up=unit(up);let red=[0,-1,0];if(manual&&Math.abs(dot(red,up))>.35)return false;
 // Gravity provides true up. Heading is a convention unless manually matched.
 let ref=Math.abs(dot(red,up))>.97?[0,0,1]:red;
 let forward=unit(sub(ref,times(up,dot(ref,up)))),right=unit(cross(up,forward));
 q=matrixQuaternion([right,up,forward]);return true;
}
function autoAlign(v,a){
 if(!autoPending)return;
 const g=mag(v),m=mag(a);
 if(g>.85||m<8.4||m>11.2){stationary=null;return;}
 if(!stationary)stationary={n:0,sum:[0,0,0],a:[0,0,0],first:[...a]};
 if(mag(sub(a,stationary.first))>.9){stationary=null;return;}
 stationary.n++;for(let i=0;i<3;i++){stationary.sum[i]+=v[i];stationary.a[i]+=a[i];}
 if(stationary.n>=800){
   const avg=stationary.a.map(x=>x/stationary.n);
   if(!align(avg,!tiltMode)){stationary=null;return;}bias=stationary.sum.map(x=>x/stationary.n);impactDetector.reset(avg);
   stationary=null;autoPending=false;calDone=true;setPhase('ready',tiltMode?'Tilt aligned · heading approximate':'View matched · ready to play');
 }
}
function invRotate(v){let [w,x,y,z]=q;let p=[-x,-y,-z],t=times(cross(p,v),2);return v.map((a,i)=>a+w*t[i]+cross(p,t)[i]);}
function clearTaps(){tapCounts={red:0,blue:0,groove:0};lastTap=null;tapHistory=[];}
function tapTest(a){
 const t=impactDetector.push(a,gyro);if(!t)return;
 tapCounts[t.color]++;lastTap={color:t.color,force:t.force,side:t.side,at:performance.now()};
 tapHistory.push({sample:sampleNo,color:t.color,force:t.force,side:t.side,vector:t.vector});
 if(tapHistory.length>80)tapHistory.shift();
 if(calDone){onTap(lastTap);if(typeof testTap==="function")testTap(lastTap);}
}
const mag=a=>Math.hypot(...a),hex=a=>Array.from(a,x=>x.toString(16).padStart(2,'0')).join(' ');
function log(t){logs.push(new Date().toISOString().slice(11,23)+' '+t);if(logs.length>130)logs.shift();if($('log'))$('log').textContent=logs.join('\n');}
function status(t){log(t);$('connectionDetail').textContent=t;}
function sample(g,a){
  sampleNo++;let v=BallZCalibration.rawGyro(g);rawAccel=BallZCalibration.rawAccel(a);accel=BallZCalibration.correct(rawAccel,activeUnitCorrection);
  if(!cal)autoAlign(v,accel);
  gyro=v.map((x,i)=>x-bias[i]);const sp=mag(gyro);if(!cal){if(calDone)tapTest(accel);
  const dt=1/BallZCalibration.MODEL.sampleRateHz;if(calDone&&sp>.08)turns+=sp*dt/(2*Math.PI);
  let corrected=sp>.06?[...gyro]:[0,0,0], an=mag(accel);
  if(calDone&&an>8.5&&an<11.1&&sp<3&&!impactDetector.impact){let gravity=invRotate([0,1,0]),err=cross(unit(accel),gravity);corrected=corrected.map((v,i)=>v+2*err[i]);}
  let [w,x,y,z]=q,[gx,gy,gz]=corrected,t=dt*.5;q=[w+(-x*gx-y*gy-z*gz)*t,x+(w*gx+y*gz-z*gy)*t,y+(w*gy+z*gx-x*gz)*t,z+(w*gz+x*gy-y*gx)*t];q=unit(q);if(calDone){onMotion(sp,dt);if(typeof testSample==="function")testSample(g,a);}}
}
function packet(ev){if(ev.target.uuid!==D||!device?.gatt.connected)return;const v=ev.target.value,b=new Uint8Array(v.buffer,v.byteOffset,v.byteLength);packets++;if(!armed)return;
  if(heads.length===0)log('First motion notification received ('+b.length+' bytes)');
  if(heads.length<16)heads.push(hex(b));
  try{
    if(!started){for(let i=0;i<b.length;i++){prefix.push(b[i]);if(prefix.length>5)prefix.shift();if(prefix.join(',')==='229,3,0,0,0'){started=true;log('Motion stream header received');retryCount=0;autoConnecting=false;pickerNeeded=false;wakeRetryUsed=false;stopWakeWatch();finishConnectionWatchdog();decoder=new Ball2Decoder(sample);setPhase('calibrating','Hold red toward you, green groove vertical');decoder.feed(Uint8Array.from([...prefix,...b.subarray(i+1)]));lastAt=performance.now();return;}}return;}
    const before=decoder.samples;decoder.feed(b);if(decoder.samples>before)lastAt=performance.now();
  }catch(e){armed=false;setPhase('error','Decoder stopped: '+e.message);}
}
let phase='disconnected',wanted=false,retryTimer=null,retryCount=0,epoch=0,timeout=null,settlePending=null,pickerNeeded=false,wakeWatch=null,wakeCandidate=null,wakeRetryUsed=false,stopDiscovery=null,chooseAmongBalls=false,knownBallChoices=[],resumeAfterPageShow=false;
let rememberedDevice=null,restoring=false,manualPause=false,autoConnecting=false,lastRestore=-Infinity,permissionLookup=null,reauthorizeId=null;
const BALL_ID_KEY='ballz-device',BALL_NAME_KEY='ballz-device-name';
function rememberedBall(){
 try{return {id:localStorage.getItem(BALL_ID_KEY),name:localStorage.getItem(BALL_NAME_KEY)}}catch{return {id:null,name:null}}
}
function rememberBall(d){
 if(!d?.id)return;
 rememberedDevice=d;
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
   return await Promise.race([
    Promise.resolve().then(()=>bt.getDevices()).then(devices=>({state:'checked',devices}),error=>({state:'error',devices:[],error})),
    new Promise(resolve=>{timer=setTimeout(()=>resolve({state:'timeout',devices:[]}),1200);})
   ]);
  }finally{clearTimeout(timer);}
 };
 permissionLookup=lookup().finally(()=>{permissionLookup=null;});
 return permissionLookup;
}
function ballCandidates(devices,saved){
 // Only previously authorized Ball2s (including the exact original saved
 // device, which may not advertise its name consistently).
 return [...new Map(devices.filter(x=>x?.id&&(x.id===saved.id||x.name?.startsWith('Ball2'))).map(x=>[x.id,x])).values()];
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
    observed.add(d.id);if(observed.size>1)finish();
   };
   watches.push({d,controller,heard});
   try{d.addEventListener('advertisementreceived',heard);Promise.resolve(d.watchAdvertisements({signal:controller.signal})).then(()=>active.add(d.id),()=>{});}catch{}
  }
 });
}
function showKnownBallChoices(){
 return !!window.BallZConnectionUX?.chooseKnown?.(knownBallChoices.map(d=>({id:d.id,name:d.name||'Ball2'})),chooseAuthorizedBall,()=>chooseDevice(true));
}
function chooseAuthorizedBall(id){
 if(!chooseAmongBalls||busy||wanted)return;
 const d=knownBallChoices.find(candidate=>candidate.id===id);
 if(!d)return;
 chooseAmongBalls=false;knownBallChoices=[];pickerNeeded=false;manualPause=false;wakeRetryUsed=false;
 retryCount=0;wanted=true;autoConnecting=true;rememberBall(d);openDevice(d);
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
 const other=$('changeBall');if(other)other.hidden=!(idle&&rememberedDevice&&navigator.bluetooth);
 const cancel=$('disconnect');if(cancel)cancel.textContent=['connecting','reconnecting'].includes(phase)?'Cancel':'Disconnect';
}
function setPhase(p,detail){phase=p;status(detail);if(typeof onPhase==='function')onPhase(p,detail);syncRememberedUI();}
function resetConnection(){
 decoder=null;started=false;armed=false;prefix=[];heads=[];packets=lastCount=0;turns=0;q=[1,0,0,0];bias=[0,0,0];rawAccel=[0,0,0];activeUnitCorrection=null;calDone=false;cal=null;autoPending=true;stationary=null;tiltMode=false;sampleNo=0;impactDetector.reset();clearTaps();
}
function recenter(tilt=false){if(!started||!device?.gatt.connected)return;activeUnitCorrection=typeof studioUnitCorrection==="function"?studioUnitCorrection(device.id):null;autoPending=true;calDone=false;stationary=null;tiltMode=tilt;impactDetector.reset();setPhase('calibrating',tilt?'Hold the ball still for one second':'Hold red toward you, green groove vertical');}
// Listen only for the explicitly authorized, exact saved Ball2. This is
// optional browser support, never a broad Bluetooth scan or a new permission
// request. The arcade remains usable while the ball is asleep.
function stopWakeWatch(clearCandidate=true){
 if(clearCandidate)wakeCandidate=null;
 const watch=wakeWatch;wakeWatch=null;
 if(!watch)return;
 try{watch.device.removeEventListener('advertisementreceived',watch.heard);watch.controller.abort();}catch{}
}
function startWakeWatch(d){
 if(wakeRetryUsed||!d||d.id!==rememberedBall().id||typeof d.watchAdvertisements!=='function'||typeof AbortController!=='function')return;
 wakeCandidate=d;
 if(document.hidden||wakeWatch||wanted||busy)return;
 const controller=new AbortController(),watch={device:d,controller,heard:null};
 watch.heard=event=>{
  const source=event.device||event.target;
  if(wakeWatch!==watch||source?.id!==d.id||d.id!==rememberedBall().id||document.hidden||wanted||busy)return;
  // Only one extra wake-triggered retry for each failed session; do not
  // repeatedly block the UI if a ball is advertising but cannot connect.
  wakeRetryUsed=true;stopWakeWatch();manualPause=false;pickerNeeded=false;
  retryCount=0;wanted=true;autoConnecting=true;openDevice(d);
 };
 wakeWatch=watch;
 const failed=error=>{
  if(wakeWatch!==watch)return;
  log('Wake detection unavailable: '+(error?.message||error));stopWakeWatch();
  if(!wanted&&!busy&&phase==='disconnected')setPhase('disconnected','Connection timed out · select your ball in Bluetooth if needed');
 };
 try{
  d.addEventListener('advertisementreceived',watch.heard);
  Promise.resolve(d.watchAdvertisements({signal:controller.signal})).then(()=>{
   if(wakeWatch===watch&&!wanted&&!busy&&phase==='disconnected')setPhase('disconnected','Listening for your saved ball nearby · connect anytime');
  },failed);
 }catch(error){failed(error);}
}
function resumeBluetooth(){
 if(document.hidden){stopWakeWatch(false);return;}
 if(wakeCandidate&&!wanted&&!busy){startWakeWatch(wakeCandidate);return;}
 restoreDevice();
}
// A browser GATT call can remain pending indefinitely (even before service
// discovery). One deadline covers connection, notifications, startup writes,
// retries and receipt of the first motion packet. Never wait on that promise
// to release the UI, and invalidate its epoch before disconnecting.
const CONNECTION_DEADLINE_MS=10000,STREAM_RECOVERY_MS=3500;
let streamRecoveryTimer=null,startupAcknowledged=0;
function cancelStreamRecovery(){clearTimeout(streamRecoveryTimer);streamRecoveryTimer=null;}
function connectionDiagnostics(){
 return {build:'99-stream-recovery',phase,detail:$('connectionDetail')?.textContent,ball:device?.name||rememberedBall().name,gattConnected:!!device?.gatt.connected,acknowledgedStartupCommands:startupAcknowledged,packets,started,armed,headers:heads.slice(),logs:logs.slice()};
}
function beginStreamDeadline(){
 clearTimeout(timeout);
 timeout=setTimeout(connectionTimedOut,CONNECTION_DEADLINE_MS);
}
function finishConnectionWatchdog(){
 cancelStreamRecovery();clearTimeout(timeout);timeout=null;
 if(settlePending){const settle=settlePending;settlePending=null;settle();}
}
function connectionTimedOut(){
 ++epoch;wanted=false;busy=false;autoConnecting=false;manualPause=true;pickerNeeded=true;
 clearTimeout(retryTimer);retryTimer=null;finishConnectionWatchdog();
 armed=false;started=false;calDone=false;chars={};activeUnitCorrection=null;
 log('Bluetooth connection timed out before motion data arrived. Startup acknowledgements: '+startupAcknowledged+'/8; motion notifications: '+packets+'.');
 // Disconnect even if connected is false: Chrome may have a pending connect.
 try{device?.gatt.disconnect()}catch{}
 setPhase('disconnected','Connection timed out · select your ball in Bluetooth if needed');
 startWakeWatch(rememberedDevice);
}
function scheduleReconnect(){
 if(retryTimer||!wanted||!device)return;
 if(retryCount>=4){
  wanted=false;busy=false;autoConnecting=false;manualPause=true;pickerNeeded=true;finishConnectionWatchdog();
  setPhase('disconnected','Could not reach your ball · wake it and select it again in Bluetooth');
  startWakeWatch(rememberedDevice);return;
 }
 const wait=Math.min(15000,1000*2**retryCount++);
 setPhase('reconnecting','Looking for your saved ball · retry in '+Math.round(wait/1000)+'s');
 retryTimer=setTimeout(()=>{retryTimer=null;if(wanted&&!manualPause)openDevice(device);},wait);
}
function lost(ev){if(ev.target!==device)return;cancelStreamRecovery();armed=false;started=false;calDone=false;chars={};if(wanted){if(!busy)scheduleReconnect();}else if(phase!=='disconnected')setPhase('disconnected',rememberedBall().id?'Ball remembered · ready to connect':'Connect once, play anything');}
async function openDevice(d){
 const run=++epoch;busy=true;cancelStreamRecovery();startupAcknowledged=0;clearTimeout(retryTimer);retryTimer=null;resetConnection();if(typeof studioUseDevice==="function")studioUseDevice(d.id);activeUnitCorrection=typeof studioUnitCorrection==="function"?studioUnitCorrection(d.id):null;setPhase(autoConnecting?'reconnecting':'connecting',autoConnecting?'Connecting to your saved ball…':'Opening Bluetooth connection…');
 // Reuse the same deadline across retry attempts.
 if(timeout===null)timeout=setTimeout(connectionTimedOut,CONNECTION_DEADLINE_MS);
 let settle;const cancelled=new Promise(resolve=>{settle=resolve;settlePending=resolve;});
 const active=()=>run===epoch&&wanted&&device===d;
 // Keep the proven Ball2 command bytes and notification ordering unchanged.
 // A failed stream start may leave the peripheral connected but not sending
 // a fresh header. Repeat the same initialization on that link at most once.
 async function sendStartup(recovery=false){
  for(let i=0;i<steps.length;i++){
   if(!active()||started)return;
   const [u,h]=steps[i];
   if(!chars[u])throw Error('Missing startup channel');
   if(i===steps.length-1){
    prefix=[];armed=true;
    if(!recovery)beginStreamDeadline();
    setPhase('connecting','Waiting for precision stream…');
   }
   await chars[u].writeValueWithResponse(Uint8Array.from(h.match(/../g),x=>parseInt(x,16)));
   if(!active())return;
   startupAcknowledged=i+1;
   log((recovery?'Recovery startup ':'Startup ')+(i+1)+' acknowledged');
   if(started)return;
   await sleep(100);
  }
 }
 function failed(e){
  if(!active())return;
  armed=false;log(e.name+': '+e.message);
  if(e.name==='SecurityError'||e.name==='NotAllowedError'){
   rememberedDevice=null;reauthorizeId=d.id;wanted=false;autoConnecting=false;manualPause=true;pickerNeeded=true;
   finishConnectionWatchdog();if(d.gatt.connected)d.gatt.disconnect();
   setPhase('disconnected','Ball remembered · select it again to grant Bluetooth permission');
  }else{if(d.gatt.connected)d.gatt.disconnect();scheduleReconnect();}
 }
 const handshake=async()=>{
  if(device!==d){device?.removeEventListener('gattserverdisconnected',lost);device=d;device.addEventListener('gattserverdisconnected',lost);}
  let g=await d.gatt.connect();if(!active()){if(g.connected&&(!wanted||device!==d))g.disconnect();return;}
  log('Bluetooth GATT link opened');
  let svc=await g.getPrimaryService(S);if(!active())return;const list=await svc.getCharacteristics();if(!active())return;chars={};for(const c of list)chars[c.uuid]=c;
  for(const u of [C,D]){if(!active())return;const c=chars[u];if(!c)throw Error('Missing motion channel');c.removeEventListener('characteristicvaluechanged',packet);c.addEventListener('characteristicvaluechanged',packet);await c.startNotifications();}
  if(!active())return;
  log('Motion notification channels subscribed');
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
  },STREAM_RECOVERY_MS);
 };
 try{await Promise.race([handshake(),cancelled]);}
 catch(e){failed(e);}
 finally{if(settlePending===settle)settlePending=null;if(run===epoch)busy=false;}
}

async function chooseDevice(forceChooser=false){
 if(busy)return;
 if(!navigator.bluetooth){setPhase('error','Open BallZ in desktop Chrome with Bluetooth enabled');return;}
 if(forceChooser!==true&&chooseAmongBalls&&showKnownBallChoices())return;
 const other=forceChooser===true||pickerNeeded;
 if(stopDiscovery)stopDiscovery();
 if(device?.gatt.connected||wanted)disconnectBall();
 stopWakeWatch();wakeRetryUsed=false;manualPause=false;autoConnecting=false;retryCount=0;
 // A BluetoothDevice handle still authorized in this tab can reconnect without the chooser.
 if(!other&&rememberedDevice?.gatt){
  wanted=true;autoConnecting=true;
  await openDevice(rememberedDevice);return;
 }
 busy=true;wanted=true;
 const requestEpoch=++epoch;
 try{
  // A click is a reconnect attempt, not an instruction to pair again.
  // Explicit Switch ball always goes straight to the chooser.
  if(!other&&typeof navigator.bluetooth.getDevices==='function'){
   const saved=rememberedBall();
   setPhase('reconnecting','Checking your saved Bluetooth connection…');
   const allowed=await permittedBalls(navigator.bluetooth);
   if(!wanted||requestEpoch!==epoch)return;
   const existing=matchingBall(allowed.devices,saved);
   if(existing&&existing.id!==reauthorizeId){rememberBall(existing);autoConnecting=true;await openDevice(existing);return;}
  }
  // requestDevice needs actual browser user activation. Never open the
  // native picker from background restore, an elapsed click, or ball motion.
  if(navigator.userActivation?.isActive===false){wanted=false;manualPause=true;setPhase('disconnected','Click Connect to choose your ball in Bluetooth');return;}
  setPhase('connecting','Choose your Ball2 in the Bluetooth dialog');
  const d=await navigator.bluetooth.requestDevice({filters:[{namePrefix:'Ball2'},{services:[S]}],optionalServices:[S]});
  if(!wanted||requestEpoch!==epoch)return;
  reauthorizeId=null;pickerNeeded=false;chooseAmongBalls=false;knownBallChoices=[];rememberBall(d);await openDevice(d);
 }catch(e){
  if(requestEpoch===epoch){wanted=false;manualPause=true;setPhase('disconnected',e.name==='NotFoundError'?(chooseAmongBalls?'Multiple Ball2s available · choose which ball to connect':'No ball selected. Your previous ball is still remembered.'):e.message);}
 }finally{if(requestEpoch===epoch)busy=false;}
}
async function restoreDevice(){
 if(restoring||busy||wanted||manualPause||!navigator.bluetooth)return;
 const saved=rememberedBall();
 if(performance.now()-lastRestore<2000)return;lastRestore=performance.now();
 const bt=navigator.bluetooth,run=epoch;restoring=true;
 try{
  let d=rememberedDevice;
  let permissionState='checked';
  if(!d){
   const allowed=await permittedBalls(bt);
   permissionState=allowed.state;
   if(allowed.error)log('Saved Bluetooth permission check: '+allowed.error.message);
   if(run!==epoch||busy||wanted||manualPause)return;
   const candidates=ballCandidates(allowed.devices,saved);
   d=await scanNearbyBalls(candidates);
   if(run!==epoch||busy||wanted||manualPause)return;
   if(!d&&candidates.length>1){askWhichBall(candidates);return;}
  }
  if(run!==epoch||busy||wanted||manualPause)return;
  if(d){
   rememberBall(d);wanted=true;retryCount=0;autoConnecting=true;
   await openDevice(d);
  }else if(saved.id){
   setPhase('disconnected',permissionState==='unsupported'?'Ball remembered · browser cannot restore Bluetooth permission after refresh':permissionState==='timeout'?'Ball remembered · Bluetooth check timed out. Connect to retry.':'Ball remembered · tap Connect to grant Bluetooth access');
  }else syncRememberedUI();
 }catch(e){
  if(run===epoch&&!busy&&!wanted&&!manualPause){
   log('Remembered-device reconnect unavailable: '+e.message);
   if(saved.id)setPhase('disconnected','Ball remembered · browser needs Bluetooth permission again');
  }
 }finally{restoring=false;}
}
function disconnectBall(){
 if(stopDiscovery)stopDiscovery();chooseAmongBalls=false;knownBallChoices=[];stopWakeWatch();wakeRetryUsed=false;
 if(phase==='connecting'||phase==='reconnecting')pickerNeeded=true;
 manualPause=true;autoConnecting=false;wanted=false;++epoch;
 finishConnectionWatchdog();clearTimeout(retryTimer);retryTimer=null;armed=false;started=false;calDone=false;activeUnitCorrection=null;busy=false;
 try{device?.gatt.disconnect()}catch{}
 setPhase('disconnected',rememberedBall().id?'Ball remembered · ready to connect':'Connect once, play anything');
}
if($('changeBall'))$('changeBall').onclick=()=>chooseDevice(true);
document.addEventListener('visibilitychange',resumeBluetooth);
window.addEventListener('focus',resumeBluetooth);
// A reload must release the old GATT link rather than leaving a pending
// request/notification session competing with the fresh document.
window.addEventListener('pagehide',()=>{
 resumeAfterPageShow=!manualPause&&(wanted||restoring)||!!wakeCandidate;
 if(stopDiscovery)stopDiscovery();stopWakeWatch();++epoch;wanted=false;busy=false;manualPause=true;autoConnecting=false;
 finishConnectionWatchdog();clearTimeout(retryTimer);retryTimer=null;armed=false;started=false;calDone=false;
 try{device?.gatt.disconnect()}catch{}
});
window.addEventListener('pageshow',event=>{
 if(event.persisted&&resumeAfterPageShow){resumeAfterPageShow=false;manualPause=false;restoring=false;lastRestore=-Infinity;restoreDevice();}
});
function rotate(v){const [w,x,y,z]=q,[a,b,c]=v;let t=[2*(y*c-z*b),2*(z*a-x*c),2*(x*b-y*a)];return[a+w*t[0]+y*t[2]-z*t[1],b+w*t[1]+z*t[0]-x*t[2],c+w*t[2]+x*t[1]-y*t[0]];}

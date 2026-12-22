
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
  if(heads.length<16)heads.push(hex(b));
  try{
    if(!started){for(let i=0;i<b.length;i++){prefix.push(b[i]);if(prefix.length>5)prefix.shift();if(prefix.join(',')==='229,3,0,0,0'){started=true;decoder=new Ball2Decoder(sample);setPhase('calibrating','Hold red toward you, green groove vertical');decoder.feed(Uint8Array.from([...prefix,...b.subarray(i+1)]));lastAt=performance.now();return;}}return;}
    const before=decoder.samples;decoder.feed(b);if(decoder.samples>before)lastAt=performance.now();
  }catch(e){armed=false;setPhase('error','Decoder stopped: '+e.message);}
}
let phase='disconnected',wanted=false,retryTimer=null,retryCount=0,epoch=0,timeout=null;
function setPhase(p,detail){phase=p;status(detail);if(typeof onPhase==='function')onPhase(p,detail);}
function resetConnection(){
 decoder=null;started=false;armed=false;prefix=[];heads=[];packets=lastCount=0;turns=0;q=[1,0,0,0];bias=[0,0,0];rawAccel=[0,0,0];activeUnitCorrection=null;calDone=false;cal=null;autoPending=true;stationary=null;tiltMode=false;sampleNo=0;impactDetector.reset();clearTaps();
}
function recenter(tilt=false){if(!started||!device?.gatt.connected)return;activeUnitCorrection=typeof studioUnitCorrection==="function"?studioUnitCorrection(device.id):null;autoPending=true;calDone=false;stationary=null;tiltMode=tilt;impactDetector.reset();setPhase('calibrating',tilt?'Hold the ball still for one second':'Hold red toward you, green groove vertical');}
function scheduleReconnect(){
 clearTimeout(retryTimer);if(!wanted||!device)return;
 const wait=Math.min(15000,1000*2**Math.min(retryCount++,4));
 setPhase('reconnecting','Retrying Bluetooth in '+Math.round(wait/1000)+'s');
 retryTimer=setTimeout(()=>openDevice(device),wait);
}
function lost(ev){if(ev.target!==device)return;clearTimeout(timeout);armed=false;started=false;calDone=false;chars={};if(wanted)scheduleReconnect();else setPhase('disconnected','Connect once, play anything');}
async function openDevice(d){
 const run=++epoch;busy=true;clearTimeout(retryTimer);resetConnection();if(typeof studioUseDevice==="function")studioUseDevice(d.id);activeUnitCorrection=typeof studioUnitCorrection==="function"?studioUnitCorrection(d.id):null;setPhase('connecting','Opening Bluetooth connection…');
 try{
  if(device!==d){device?.removeEventListener('gattserverdisconnected',lost);device=d;device.addEventListener('gattserverdisconnected',lost);}
  let g=await d.gatt.connect();if(run!==epoch||!wanted){if(g.connected)g.disconnect();return;}
  let svc=await g.getPrimaryService(S);chars={};for(const c of await svc.getCharacteristics())chars[c.uuid]=c;
  for(const u of [C,D]){if(run!==epoch||!wanted)return;const c=chars[u];if(!c)throw Error('Missing motion channel');c.removeEventListener('characteristicvaluechanged',packet);c.addEventListener('characteristicvaluechanged',packet);await c.startNotifications();}
  for(let i=0;i<steps.length;i++){if(run!==epoch||!wanted)return;let [u,h]=steps[i];if(i===steps.length-1){armed=true;setPhase('connecting','Waiting for precision stream…');}await chars[u].writeValueWithResponse(Uint8Array.from(h.match(/../g),x=>parseInt(x,16)));log('Startup '+(i+1)+' acknowledged');await sleep(100);}
  if(run!==epoch||!wanted)return;retryCount=0;try{localStorage.setItem('ballz-device',d.id);}catch{}
  clearTimeout(timeout);timeout=setTimeout(()=>{if(!started&&run===epoch){setPhase('error','No precision stream. Reconnect or copy diagnostics.');}},5000);
 }catch(e){if(run===epoch&&wanted){armed=false;log(e.name+': '+e.message);if(d.gatt.connected)d.gatt.disconnect();scheduleReconnect();}}finally{if(run===epoch)busy=false;}
}
async function chooseDevice(){if(busy)return;if(!navigator.bluetooth){setPhase('error','Open BallZ in desktop Chrome with Bluetooth enabled');return;}if(device?.gatt.connected||wanted){disconnectBall();}busy=true;wanted=true;setPhase('connecting','Choose your Ball2 in the Bluetooth dialog');try{const d=await navigator.bluetooth.requestDevice({filters:[{namePrefix:'Ball2'},{services:[S]}],optionalServices:[S]});if(!wanted)return;retryCount=0;await openDevice(d);}catch(e){wanted=false;setPhase('disconnected',e.name==='NotFoundError'?'No ball selected. Try again.':e.message);}finally{busy=false;}}
async function restoreDevice(){if(!navigator.bluetooth?.getDevices)return;try{const id=localStorage.getItem('ballz-device');if(!id)return;const ds=await navigator.bluetooth.getDevices(),d=ds.find(x=>x.id===id);if(d&&!busy&&!wanted){wanted=true;await openDevice(d);}}catch(e){log('Remembered-device reconnect unavailable: '+e.message);}}
function disconnectBall(){wanted=false;++epoch;clearTimeout(timeout);clearTimeout(retryTimer);armed=false;started=false;calDone=false;activeUnitCorrection=null;busy=false;device?.gatt.disconnect();setPhase('disconnected','Connect once, play anything');}
function rotate(v){const [w,x,y,z]=q,[a,b,c]=v;let t=[2*(y*c-z*b),2*(z*a-x*c),2*(x*b-y*a)];return[a+w*t[0]+y*t[2]-z*t[1],b+w*t[1]+z*t[0]-x*t[2],c+w*t[2]+x*t[1]-y*t[0]];}

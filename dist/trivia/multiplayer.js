/* Two-player transport. The existing primary engine remains authoritative.
   The guest has its own GATT notifications, decoder, gyro bias, gravity
   reference and lifetime; it never calls the primary engine or its storage. */
(function(root,factory){
 const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;
 else root.BallZMultiLink=api;
})(typeof globalThis!=='undefined'?globalThis:this,function(){
 const SERVICE='e4755024-39d9-40ce-b56b-9f1edb6eb6a0',COMMAND='c0ef558a-2058-fabf-a140-8d5acde50b39',DATA='daad3d52-237c-90a7-b54b-8854a134d801',EXTRA='1d1f4039-23f5-33b2-c24e-704351f20585';
 const STEPS=[[COMMAND,'03060003400000000004000000'],[COMMAND,'03020003400000000001000000'],[COMMAND,'03010005400000000000000000'],[COMMAND,'03030000400000000000000000'],[COMMAND,'030d0003400000000000000000'],[EXTRA,'08000000000000'],[EXTRA,'07000000000000'],[COMMAND,'030300044000000000ffffffff']];
 // A nearby ball can briefly look out of range, more so while ball 1 streams.
 // Pace quick refusals instead of spending both attempts within a second.
 const LINK_RETRY_DELAYS=[400,1000,2000,3000,4000,5000];
 const length=v=>Math.hypot(...v),unit=v=>v.map(x=>x/(length(v)||1));
 function create({bluetooth,primary,Decoder,calibration,now=()=>performance.now(),sleep=ms=>new Promise(r=>setTimeout(r,ms)),timer=setTimeout,untimer=clearTimeout,onChange=()=>{},onSample=()=>{},calibrationSamples=400,gap=100,deadline=10000,linkDeadline=15000,recoveryDelay=3500,activated=()=>false}){
  let guest=null,phase='disconnected',detail='Choose a different ball for Player 2.',epoch=0,deadlineTimer=null,recoveryTimer=null,channels=[],lostHandler=null,packetHandler=null,armed=false,decoder=null,prefix=[],last=-Infinity,still=null,bias=[0,0,0],gravity=[0,1,0],remembered=null;
  let linkTries=0,needsScan=false,scan=null,lastFailure=null,openedAt=0;
  let stage='idle',attempt=0,packets=0,acknowledged=0,progress=0;
  function snapshot(){
   const p=primary(),same=!!guest&&p.id===guest.id,connected=!!guest?.gatt.connected,streaming=connected&&now()-last<1500;
   const stale=phase==='ready'&&!streaming;
   return {id:guest?.id||remembered?.id||null,name:guest?.name||remembered?.name||'Ball 2',phase:stale?'stale':phase,detail:stale?'Ball 2 lost its motion signal. Try again.':detail,ready:!same&&phase==='ready'&&streaming,connected:connected&&!same,supported:!!bluetooth?.requestDevice,primaryReady:!!p.ready,busy:['choosing','connecting','reconnecting','calibrating'].includes(phase),stage,attempt:attempt+1,packets,acknowledged,progress};
  }
  function set(p,d){phase=p;detail=d;onChange(snapshot());}
  // Ball 1 can miss a moment of motion while the radio opens a second link.
  // Only a lost ball 1 link, not that pause, should stop ball 2.
  function primaryAlive(){const p=primary();return !!(p.ready||p.id&&p.linked);}
  function stopScan(){
   const s=scan;scan=null;if(!s)return;
   try{s.device.removeEventListener('advertisementreceived',s.heard);s.controller.abort();}catch{}
  }
  // Where Chrome offers it, listening makes the computer rediscover the ball.
  function listenFor(d,found){
   if(typeof d.watchAdvertisements!=='function'||typeof AbortController!=='function')return;
   const s={device:d,controller:new AbortController(),heard:()=>{if(scan===s)found();}};scan=s;
   try{d.addEventListener('advertisementreceived',s.heard);Promise.resolve(d.watchAdvertisements({signal:s.controller.signal})).catch(()=>{if(scan===s)stopScan();});}catch{stopScan();}
  }
  function clearTimers(){if(deadlineTimer!==null)untimer(deadlineTimer);if(recoveryTimer!==null)untimer(recoveryTimer);deadlineTimer=recoveryTimer=null;}
  function clean(disconnect=true){
   ++epoch;clearTimers();stopScan();armed=false;decoder=null;prefix=[];last=-Infinity;still=null;
   const d=guest;guest=null;
   if(d&&lostHandler)d.removeEventListener('gattserverdisconnected',lostHandler);
   for(const c of channels)c.removeEventListener('characteristicvaluechanged',packetHandler);
   channels=[];lostHandler=packetHandler=null;
   // Chrome also needs disconnect() to cancel a still-pending GATT connect.
   if(disconnect&&d&&primary().id!==d.id){try{d.gatt.disconnect();}catch{}}
  }
  function disconnect(){clean();remembered=null;needsScan=false;stage='idle';progress=0;set('disconnected','Choose a different ball for Player 2.');}
  // Release this link but hand its authorized ball to the primary engine.
  function handoff(){const d=remembered;disconnect();return d;}
  function releaseForPrimary(id){if(guest?.id===id||remembered?.id===id)disconnect();}
  function fail(message){needsScan=stage==='bluetooth';clean();set('error',message);}
  function failureDetail(){
   if(stage==='bluetooth')return 'Could not link ball 2. Keep both balls close to your computer, then try again.';
   if(stage==='service'||stage==='notifications'||stage==='startup')return 'Ball 2 linked, but setup stopped. Try again.';
   if(packets)return 'Ball 2 linked, but its motion format was not recognized. Try again.';
   return 'Ball 2 linked, but no motion arrived. Close other apps using this ball, then try again.';
  }
  async function connect({retry=false}={}){
   const p=primary();
   if(!p.ready){set('disconnected','Connect and align ball 1 first.');return false;}
   if(!bluetooth?.requestDevice){set('error','Use desktop Chrome with Bluetooth.');return false;}
   if(snapshot().busy)return false;
   if(guest||phase==='ready')clean();
   const run=++epoch;set('choosing','Choose a different Ball2 in Bluetooth.');
   let d;
   try{
    // Request synchronously in the pointer gesture, or reuse the same
    // authorized device on a deliberate reconnect.
    // After a failed link, a real click reopens the chooser: its scan lets
    // Chrome find a ball that the old handle can no longer reach.
    d=retry&&remembered&&!(needsScan&&activated())?remembered:await bluetooth.requestDevice({filters:[{namePrefix:'Ball2'},{services:[SERVICE]}],optionalServices:[SERVICE]});
    if(run!==epoch)return false;
    if(!d?.gatt||!d.id||d.id===primary().id){set('error','That is ball 1. Choose another Ball2.');return false;}
    if(!primaryAlive()){set('disconnected','Connect and align ball 1 first.');return false;}
    remembered=d;linkTries=0;needsScan=false;lastFailure=null;
    return await open(d,0);
   }catch(e){if(run===epoch){if(e.name==='NotFoundError')set('disconnected','No ball chosen. Connect ball 2 when you are ready.');else fail('Could not choose ball 2. Try again.');}return false;}
  }
  async function open(d,nextAttempt){
   const run=++epoch;attempt=nextAttempt;guest=d;openedAt=now();last=-Infinity;bias=[0,0,0];gravity=[0,1,0];still=null;
   packets=acknowledged=progress=0;stage='bluetooth';
   const active=()=>run===epoch&&guest===d&&primary().id!==d.id;
   function recover(error=null){
    if(!active())return;
    const message=failureDetail(),refused=stage==='bluetooth'&&!!error;
    lastFailure={stage,error:error?.name||'timeout',message:error?.message||'',attempt:attempt+1,linkTries,elapsedMs:Math.round(now()-openedAt)};
    if(!primaryAlive()||(refused?linkTries>=LINK_RETRY_DELAYS.length:attempt>=1)){fail(message);return;}
    const wait=refused?LINK_RETRY_DELAYS[linkTries++]:400,next=refused?attempt:1;
    clean();const waiting=epoch;set('reconnecting',refused?'Looking for ball 2… Keep it close.':'Trying ball 2 again… No need to choose it again.');
    const again=()=>{
     if(waiting!==epoch)return;
     clearTimers();stopScan();
     if(primaryAlive())open(d,next);else set('disconnected','Reconnect ball 1, then try ball 2 again.');
    };
    recoveryTimer=timer(again,wait);if(refused)listenFor(d,again);
   }
   try{
    const cleanupLate=()=>{if(primary().id!==d.id&&guest!==d){try{if(d.gatt.connected)d.gatt.disconnect();}catch{}}};
    lostHandler=()=>{if(active()){if(phase!=='ready')recover();else{clean(false);set('disconnected','Ball 2 disconnected. Try again to keep playing.');}}};
    d.addEventListener('gattserverdisconnected',lostHandler);
    set('connecting',attempt?'Connecting again…':'Connecting ball 2…');
    deadlineTimer=timer(()=>recover(),linkDeadline);
    const g=d.gatt.connected?d.gatt:await d.gatt.connect();
    if(!active()){cleanupLate();return false;}
    // Opening the link must not use up the time needed to start motion.
    untimer(deadlineTimer);deadlineTimer=timer(()=>recover(),deadline);
    stage='service';set('connecting','Ball 2 linked. Getting it ready…');
    const svc=await g.getPrimaryService(SERVICE);if(!active()){cleanupLate();return false;}
    const list=await svc.getCharacteristics();if(!active()){cleanupLate();return false;}
    const chars=Object.fromEntries(list.map(c=>[c.uuid,c]));
    function sample(rawG,rawA){
     if(!active())return;
     const a=calibration.rawAccel(rawA),v=calibration.rawGyro(rawG);
     if(!a.every(Number.isFinite)||!v.every(Number.isFinite))return;
     last=now();
     if(phase!=='ready'){
      if(length(v)>.85||length(a)<8.4||length(a)>11.2){still=null;if(progress){progress=0;onChange(snapshot());}return;}
      if(!still)still={n:0,first:[...a],sum:[0,0,0],acc:[0,0,0]};
      if(length(a.map((x,k)=>x-still.first[k]))>.9){still=null;if(progress){progress=0;onChange(snapshot());}return;}
      still.n++;for(let k=0;k<3;k++){still.sum[k]+=v[k];still.acc[k]+=a[k];}
      const next=Math.min(1,Math.floor(still.n/calibrationSamples*10)/10);
      if(next!==progress){progress=next;onChange(snapshot());}
      if(still.n<calibrationSamples)return;
      bias=still.sum.map(x=>x/still.n);gravity=unit(still.acc);still=null;clearTimers();stage='ready';set('ready','Ready to play!');
     }
     const gyro=v.map((x,k)=>x-bias[k]),mag=length(a);
     if(mag>8.4&&mag<11.2&&length(gyro)<3)gravity=unit(gravity.map((x,k)=>.994*x+.006*a[k]/mag));
     onSample(a,gyro,1/calibration.MODEL.sampleRateHz,gravity);
    }
    packetHandler=ev=>{
     if(!active()||!armed||ev.target.uuid!==DATA)return;
     try{
      packets++;
      const v=ev.target.value,b=new Uint8Array(v.buffer,v.byteOffset,v.byteLength);
      if(!decoder){
       for(let i=0;i<b.length;i++){
        prefix.push(b[i]);if(prefix.length>5)prefix.shift();
        if(prefix.length===5&&prefix[1]===3&&!prefix[2]&&!prefix[3]&&!prefix[4]){
         decoder=new Decoder(sample);clearTimers();stage='alignment';
         deadlineTimer=timer(()=>{if(active()&&phase==='calibrating')fail('Ball 2 sent motion, but alignment did not finish. Rest it on a table, then try again.');},30000);
         set('calibrating','Rest ball 2 on a table. Almost ready!');decoder.feed(Uint8Array.from([...prefix,...b.subarray(i+1)]));return;
        }
       }return;
      }
      decoder.feed(b);
     }catch(e){if(active())fail('Ball 2 motion stream stopped. Reconnect to try again.');}
    };
    stage='notifications';
    for(const u of [COMMAND,DATA]){
     if(!active()){cleanupLate();return false;}const c=chars[u];if(!c)throw Error('Motion channel missing');
     c.addEventListener('characteristicvaluechanged',packetHandler);channels.push(c);await c.startNotifications();
    }
    const startup=async()=>{
     stage='startup';set('connecting','Starting ball 2 motion…');
     for(let i=0;i<STEPS.length;i++){
      if(!active()||decoder)return;
      const [u,h]=STEPS[i];if(!chars[u])throw Error('Startup channel missing');
      // Entering streaming state can already send the stream header.
      if(i===STEPS.length-2){prefix=[];armed=true;}
      await chars[u].writeValueWithResponse(Uint8Array.from(h.match(/../g),x=>parseInt(x,16)));
      if(!active())return;
      acknowledged=i+1;
      if(decoder)return;
      if(i<STEPS.length-1)await sleep(gap);
     }
     if(active()&&!decoder){stage='stream';set('connecting','Waiting for ball 2 motion…');}
    };
    await startup();
    if(!active()){cleanupLate();return false;}
    if(!decoder)recoveryTimer=timer(async()=>{recoveryTimer=null;if(!active()||decoder)return;armed=false;prefix=[];try{await startup();}catch{recover();}},recoveryDelay);
    return true;
   }catch(e){if(active()){if(e.name==='NetworkError')recover(e);else{lastFailure={stage,error:e.name,message:e.message,attempt:attempt+1,linkTries,elapsedMs:Math.round(now()-openedAt)};fail(failureDetail());}}return false;}
  }
  return {snapshot,diagnostics:()=>({phase,stage,attempt:attempt+1,linkTries,packets,acknowledged,lastFailure}),connect,disconnect,handoff,releaseForPrimary};
 }
 return {create,SERVICE,COMMAND,DATA,EXTRA,STEPS};
});

/* Two-player transport. The existing primary engine remains authoritative.
   The guest has its own GATT notifications, decoder, gyro bias, gravity
   reference and lifetime; it never calls the primary engine or its storage. */
(function(root,factory){
 const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;
 else root.BallZMultiLink=api;
})(typeof globalThis!=='undefined'?globalThis:this,function(){
 const SERVICE='e4755024-39d9-40ce-b56b-9f1edb6eb6a0',COMMAND='c0ef558a-2058-fabf-a140-8d5acde50b39',DATA='daad3d52-237c-90a7-b54b-8854a134d801',EXTRA='1d1f4039-23f5-33b2-c24e-704351f20585';
 const STEPS=[[COMMAND,'03060003400000000004000000'],[COMMAND,'03020003400000000001000000'],[COMMAND,'03010005400000000000000000'],[COMMAND,'03030000400000000000000000'],[COMMAND,'030d0003400000000000000000'],[EXTRA,'08000000000000'],[EXTRA,'07000000000000'],[COMMAND,'030300044000000000ffffffff']];
 const length=v=>Math.hypot(...v),unit=v=>v.map(x=>x/(length(v)||1));
 function create({bluetooth,primary,Decoder,calibration,now=()=>performance.now(),sleep=ms=>new Promise(r=>setTimeout(r,ms)),timer=setTimeout,untimer=clearTimeout,onChange=()=>{},onSample=()=>{},calibrationSamples=400,gap=100,deadline=15000,recoveryDelay=3500}){
  let guest=null,phase='disconnected',detail='Connect ball 2.',epoch=0,deadlineTimer=null,recoveryTimer=null,channels=[],lostHandler=null,packetHandler=null,armed=false,decoder=null,prefix=[],last=-Infinity,still=null,bias=[0,0,0],gravity=[0,1,0],remembered=null;
  function snapshot(){
   const p=primary(),same=!!guest&&p.id===guest.id,connected=!!guest?.gatt.connected,streaming=connected&&now()-last<1500;
   const stale=phase==='ready'&&!streaming;
   return {id:guest?.id||remembered?.id||null,name:guest?.name||remembered?.name||'Ball 2',phase:stale?'stale':phase,detail:stale?'Motion stopped. Reconnect ball 2.':detail,ready:!same&&phase==='ready'&&streaming,connected:connected&&!same,supported:!!bluetooth?.requestDevice,primaryReady:!!p.ready,busy:['choosing','connecting','calibrating'].includes(phase)};
  }
  function set(p,d){phase=p;detail=d;onChange(snapshot());}
  function clearTimers(){if(deadlineTimer!==null)untimer(deadlineTimer);if(recoveryTimer!==null)untimer(recoveryTimer);deadlineTimer=recoveryTimer=null;}
  function clean(disconnect=true){
   ++epoch;clearTimers();armed=false;decoder=null;prefix=[];last=-Infinity;still=null;
   const d=guest;guest=null;
   if(d&&lostHandler)d.removeEventListener('gattserverdisconnected',lostHandler);
   for(const c of channels)c.removeEventListener('characteristicvaluechanged',packetHandler);
   channels=[];lostHandler=packetHandler=null;
   if(disconnect&&d&&primary().id!==d.id){try{if(d.gatt.connected)d.gatt.disconnect();}catch{}}
  }
  function disconnect(){clean();remembered=null;set('disconnected','Connect ball 2.');}
  function releaseForPrimary(id){if(guest?.id===id||remembered?.id===id){clean();remembered=null;set('disconnected','Choose a different ball for Player 2.');}}
  function fail(message){clean();set('error',message);}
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
    d=retry&&remembered?remembered:await bluetooth.requestDevice({filters:[{namePrefix:'Ball2'},{services:[SERVICE]}],optionalServices:[SERVICE]});
    if(run!==epoch)return false;
    if(!d?.gatt||!d.id||d.id===primary().id){set('error','That is ball 1. Choose another Ball2.');return false;}
    if(!primary().ready){set('disconnected','Connect and align ball 1 first.');return false;}
    guest=remembered=d;last=-Infinity;bias=[0,0,0];gravity=[0,1,0];still=null;
    const active=()=>run===epoch&&guest===d&&primary().id!==d.id;
    const cleanupLate=()=>{if(primary().id!==d.id&&guest!==d){try{if(d.gatt.connected)d.gatt.disconnect();}catch{}}};
    lostHandler=()=>{if(run===epoch&&guest===d){clean(false);set('disconnected','Ball 2 disconnected. Reconnect to continue.');}};
    d.addEventListener('gattserverdisconnected',lostHandler);
    set('connecting','Connecting to ball 2…');
    deadlineTimer=timer(()=>{if(active())fail('Ball 2 did not start. Wake it and try again.');},deadline);
    const g=d.gatt.connected?d.gatt:await d.gatt.connect();
    if(!active()){cleanupLate();return false;}
    const svc=await g.getPrimaryService(SERVICE);if(!active()){cleanupLate();return false;}
    const list=await svc.getCharacteristics();if(!active()){cleanupLate();return false;}
    const chars=Object.fromEntries(list.map(c=>[c.uuid,c]));
    function sample(rawG,rawA){
     if(!active())return;
     const a=calibration.rawAccel(rawA),v=calibration.rawGyro(rawG);
     if(!a.every(Number.isFinite)||!v.every(Number.isFinite))return;
     last=now();
     if(phase!=='ready'){
      if(length(v)>.85||length(a)<8.4||length(a)>11.2){still=null;return;}
      if(!still)still={n:0,first:[...a],sum:[0,0,0],acc:[0,0,0]};
      if(length(a.map((x,k)=>x-still.first[k]))>.9){still=null;return;}
      still.n++;for(let k=0;k<3;k++){still.sum[k]+=v[k];still.acc[k]+=a[k];}
      if(still.n<calibrationSamples)return;
      bias=still.sum.map(x=>x/still.n);gravity=unit(still.acc);still=null;clearTimers();set('ready','Ready for 2-Ball play.');
     }
     const gyro=v.map((x,k)=>x-bias[k]),mag=length(a);
     if(mag>8.4&&mag<11.2&&length(gyro)<3)gravity=unit(gravity.map((x,k)=>.994*x+.006*a[k]/mag));
     onSample(a,gyro,1/calibration.MODEL.sampleRateHz,gravity);
    }
    packetHandler=ev=>{
     if(!active()||!armed||ev.target.uuid!==DATA)return;
     try{
      const v=ev.target.value,b=new Uint8Array(v.buffer,v.byteOffset,v.byteLength);
      if(!decoder){
       for(let i=0;i<b.length;i++){
        prefix.push(b[i]);if(prefix.length>5)prefix.shift();
        if(prefix.join(',')==='229,3,0,0,0'){
         decoder=new Decoder(sample);clearTimers();
         deadlineTimer=timer(()=>{if(active()&&phase==='calibrating')fail('Ball 2 needs a still moment to align. Try again.');},30000);
         set('calibrating','Hold ball 2 still for a moment.');decoder.feed(Uint8Array.from([...prefix,...b.subarray(i+1)]));return;
        }
       }return;
      }
      decoder.feed(b);
     }catch(e){if(active())fail('Ball 2 motion stream stopped. Reconnect to try again.');}
    };
    for(const u of [COMMAND,DATA]){
     if(!active()){cleanupLate();return false;}const c=chars[u];if(!c)throw Error('Motion channel missing');
     c.addEventListener('characteristicvaluechanged',packetHandler);channels.push(c);await c.startNotifications();
    }
    const startup=async()=>{
     for(let i=0;i<STEPS.length;i++){
      if(!active()||decoder)return;
      const [u,h]=STEPS[i];if(!chars[u])throw Error('Startup channel missing');
      if(i===STEPS.length-1){prefix=[];armed=true;}
      await chars[u].writeValueWithResponse(Uint8Array.from(h.match(/../g),x=>parseInt(x,16)));
      if(!active()||decoder)return;
      if(i<STEPS.length-1)await sleep(gap);
     }
    };
    await startup();
    if(!active()){cleanupLate();return false;}
    if(!decoder)recoveryTimer=timer(async()=>{if(!active()||decoder)return;armed=false;prefix=[];try{await startup();}catch{if(active())fail('Ball 2 startup failed. Try again.');}},recoveryDelay);
    return true;
   }catch(e){if(run===epoch){if(e.name==='NotFoundError'&&!guest)set('disconnected','No second ball selected.');else fail('Could not connect ball 2. Wake it and try again.');}return false;}
  }
  return {snapshot,connect,disconnect,releaseForPrimary};
 }
 return {create,SERVICE,COMMAND,DATA,EXTRA,STEPS};
});

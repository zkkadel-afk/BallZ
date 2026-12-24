/* Overlap a single previously authorized Ball2's GATT handshake with
   loading the arcade. Prepare the service/characteristics too, but never open
   a picker, subscribe, write commands, or start its motion stream.
   The normal engine claims the exact handle or cancels the speculative link. */
(function(root,factory){
 const api=factory();
 if(typeof module==='object'&&module.exports)module.exports=api;
 else if(!root.BallZBluetoothEngineStarted)root.BallZBluetoothPreflight=api.start(root);
})(typeof window!=='undefined'?window:globalThis,function(){
 'use strict';
 const MOTION_SERVICE='e4755024-39d9-40ce-b56b-9f1edb6eb6a0';
 function start(win){
  const bt=win.navigator?.bluetooth,doc=win.document;
  if(!bt||typeof bt.getDevices!=='function'||doc?.hidden)return null;
  let saved;try{saved=win.localStorage.getItem('ballz-device')}catch{return null}
  if(!saved)return null;
  const now=()=>win.performance.now(),startedAt=now(),stages={permissionStart:startedAt};
  let stopped=false,claimed=false,lookupTaken=false,entry=null,timer=null;
  function cleanup(){
   if(timer!==null){win.clearTimeout(timer);timer=null;}
   win.removeEventListener?.('pagehide',cancel);
   doc?.removeEventListener?.('visibilitychange',visibility);
  }
  function cancel(){
   if(claimed||stopped)return;
   stopped=true;cleanup();
   if(entry?.openedHere){try{entry.device.gatt.disconnect()}catch{}}
  }
  function visibility(){if(doc.hidden)cancel();}
  win.addEventListener?.('pagehide',cancel);
  doc?.addEventListener?.('visibilitychange',visibility);
  timer=win.setTimeout(cancel,8000); // Unclaimed, speculative work cannot live forever.
  const lookup=Promise.resolve().then(()=>bt.getDevices()).then(devices=>{
   stages.permissionChecked=now();
   if(!Array.isArray(devices))return {state:'error',devices:[]};
   // The normal engine makes any multi-ball choice, including a nearby scan.
   const played=id=>{try{return win.localStorage.getItem('ballz-aligned-v1:'+id)==='1'}catch{return false}};
   const candidates=[...new Map(devices.filter(d=>d?.id&&(d.id===saved||d.name?.startsWith('Ball2')||played(d.id))).map(d=>[d.id,d])).values()];
   const d=candidates.length===1&&candidates[0].id===saved?candidates[0]:null;
   if(!stopped&&d?.gatt&&typeof d.gatt.connect==='function'){
    const openedHere=!d.gatt.connected;stages.gattStart=now();
    entry={device:d,openedHere,promise:null};
    const connect=()=>d.gatt.connected?d.gatt:d.gatt.connect();
    entry.promise=Promise.resolve().then(()=>{
     if(stopped)return null;
     return connect();
    }).then(async gatt=>{
     if(!gatt)return {error:Error('Preflight cancelled')};
     stages.gattConnected=now();
     if(stopped){if(!claimed&&openedHere)try{d.gatt.disconnect()}catch{};return {error:Error('Preflight cancelled')};}
     // Read the exact motion service while the arcade is downloading. The
     // engine shares this one promise, never a competing GATT request.
     // Subscriptions, command writes and calibration still belong to it.
     if(typeof gatt.getPrimaryService!=='function')return {gatt};
     try{
      stages.serviceStart=now();
      const service=await gatt.getPrimaryService(MOTION_SERVICE);
      if(stopped)return {error:Error('Preflight cancelled')};
      const characteristics=await service.getCharacteristics();
      if(stopped)return {error:Error('Preflight cancelled')};
      stages.serviceDiscovered=now();
      return {gatt,characteristics};
     }catch(preparationError){return {gatt,preparationError};}
    },error=>({error}));
   }
   return {state:'checked',devices};
  },error=>({state:'error',devices:[],error}));
  return {
   get startedAt(){return startedAt;},
   get available(){return !stopped&&!lookupTaken;},
   permissions(){if(stopped||lookupTaken)return null;lookupTaken=true;return lookup;},
   takeLink(device,allow=true){
    if(claimed||!entry||entry.device!==device)return null;
    // A later explicit reconnect of the same handle owns the link even
    // if the speculative request was cancelled; its late resolution must
    // never disconnect the engine's new session.
    if(stopped||!allow){claimed=true;cleanup();return null;}
    claimed=true;cleanup();return entry.promise;
   },
   timing(){return Object.fromEntries(Object.entries(stages).map(([k,v])=>[k,Math.max(0,Math.round(v-startedAt))]));},
   cancel
  };
 }
 return {start};
});

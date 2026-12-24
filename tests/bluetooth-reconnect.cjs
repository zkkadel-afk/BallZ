const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const source=fs.readFileSync('dist/engine.js','utf8');
function setup({id=null,allowed=[],selected=null,unsupported=false}={}){
 const data=new Map(id?[['ballz-device',id]]:[]),nodes=new Map(),events={},timers=new Map(),openCalls=[],permissions=[];
 let counter=0;
 const bt={requestDevice:async()=>{permissions.push('chooser');if(!selected)throw Object.assign(Error('Cancelled'),{name:'NotFoundError'});return selected}};
 if(!unsupported)bt.getDevices=async()=>allowed;
 const ctx=vm.createContext({navigator:{bluetooth:bt},document:{getElementById:id=>{if(!nodes.has(id))nodes.set(id,{textContent:'',hidden:true});return nodes.get(id)},addEventListener:(e,fn)=>{events[e]=fn}},window:{addEventListener:(e,fn)=>{events[e]=fn}},localStorage:{getItem:k=>data.get(k)||null,setItem:(k,v)=>data.set(k,v),removeItem:k=>data.delete(k)},performance:{now:()=>5000+counter*3000},setTimeout:(fn,ms)=>{let i=++counter;timers.set(i,{fn,ms});return i},clearTimeout:i=>timers.delete(i),ImpactDetector:class{reset(){}},openCalls,AbortController,calibrationCalls:[],studioUseDevice:id=>ctx.calibrationCalls.push(id),studioUnitCorrection:id=>({id}),console});
 vm.runInContext(source,ctx);
 const run=s=>vm.runInContext(s,ctx);
 const stub=()=>run('openDevice=async d=>{openCalls.push(d.id);device=d;busy=false;}');
 return {run,stub,data,nodes,bt,ctx,timers,openCalls,permissions,events};
}
function ball(id){return {id,name:'Ball2 '+id,gatt:{connected:false,disconnect(){this.connected=false}},addEventListener(){},removeEventListener(){}}}
(async()=>{
 const a=ball('a'),b=ball('b');
 let t=setup({id:'b',allowed:[b],selected:a});t.stub();await t.run('restoreDevice()');assert.deepEqual(t.openCalls,['b']);assert.equal(t.permissions.length,0);assert.equal(t.data.get('ballz-device'),'b');
 t.run('disconnectBall()');assert.equal(t.nodes.get('connect').textContent,'Connect ball');assert.equal(t.nodes.get('changeBall').hidden,false);
 await t.run('restoreDevice()');assert.deepEqual(t.openCalls,['b']);await t.run('chooseDevice()');assert.deepEqual(t.openCalls,['b','b']);assert.equal(t.permissions.length,0);
 t.run('disconnectBall()');await t.run('chooseDevice(true)');assert.deepEqual(t.openCalls,['b','b','a']);assert.equal(t.permissions.length,1);assert.equal(t.data.get('ballz-device'),'a');
 t=setup({id:'a',allowed:[b],selected:a});t.stub();await t.run('restoreDevice()');assert.deepEqual(t.openCalls,['b']);assert.equal(t.permissions.length,0);assert.equal(t.data.get('ballz-device'),'b');
 t=setup({id:'a',unsupported:true,selected:a});t.stub();await t.run('restoreDevice()');assert.equal(t.openCalls.length,0);assert.equal(t.permissions.length,0);await t.run('chooseDevice()');assert.deepEqual(t.openCalls,['a']);assert.equal(t.data.get('ballz-device'),'a');
 t=setup({id:'a',allowed:[a,b],selected:b});t.stub();await t.run('restoreDevice()');assert.equal(t.openCalls.length,0);assert.equal(t.nodes.get('connect').textContent,'Choose ball');assert.equal(t.permissions.length,0);await t.run('chooseDevice()');assert.deepEqual(t.openCalls,['b']);assert.equal(t.permissions.length,1);
 t=setup({allowed:[a,b]});t.stub();await t.run('restoreDevice()');assert.equal(t.openCalls.length,0);assert.equal(t.nodes.get('connect').textContent,'Choose ball');
 t.run('chooseAuthorizedBall("unknown")');assert.equal(t.openCalls.length,0);t.run('chooseAuthorizedBall("b")');assert.deepEqual(t.openCalls,['b']);assert.equal(t.permissions.length,0,'Choosing an authorized Ball2 needs no browser picker');
 t=setup({allowed:[a]});t.stub();await t.run('restoreDevice()');assert.deepEqual(t.openCalls,['a']);
 // Only scan authorized Ball2s when more than one is known.
 // A sole detected device is selected, otherwise present a choice.
 for(const present of [['one'],['one','two'],[]]){
  const one=ball('one'),two=ball('two'),headphones=ball('headphones');headphones.name='Headphones';
  headphones.watchAdvertisements=()=>{throw Error('Never scan non-Ball2 device')};
  const callbacks=new Map(),signals=[];
  for(const d of [one,two]){
   d.addEventListener=(type,fn)=>{if(type==='advertisementreceived')callbacks.set(d.id,fn)};
   d.watchAdvertisements=({signal})=>{signals.push(signal);return Promise.resolve()};
  }
  t=setup({id:'one',allowed:[one,two,headphones],selected:two});t.stub();const pending=t.run('restoreDevice()');
  for(let i=0;i<25;i++)await Promise.resolve();
  for(const id of present){callbacks.get(id)({device:id==='one'?one:two});}
  const timer=[...t.timers.values()].find(x=>x.ms===900);if(timer)timer.fn();
  await pending;assert(signals.every(signal=>signal.aborted));assert.equal(t.permissions.length,0);
  if(present.length===1)assert.deepEqual(t.openCalls,['one']);
  else{assert.equal(t.openCalls.length,0);assert.equal(t.nodes.get('connect').textContent,'Choose ball');await t.run('chooseDevice()');assert.deepEqual(t.openCalls,['two']);assert.equal(t.permissions.length,1);}
 }
 // A refresh explicitly releases the previous GATT session but retains the
 // authorized ID. The next document reconnects without the chooser.
 {
  const d=ball('reload');let disconnects=0;d.gatt.disconnect=()=>{disconnects++};
  t=setup({id:d.id,allowed:[d]});t.stub();await t.run('restoreDevice()');
  t.events.pagehide();assert.equal(disconnects,1);assert.equal(t.run('wanted'),false);assert.equal(t.data.get('ballz-device'),d.id);
  t=setup({id:d.id,allowed:[d]});t.stub();await t.run('restoreDevice()');assert.deepEqual(t.openCalls,[d.id]);assert.equal(t.permissions.length,0);
 }
 // Pressing Reconnect during startup shares the permitted-device lookup:
 // it may not open the chooser or connect to a second ball.
 t=setup({id:'a',allowed:[a],selected:b});t.stub();let resolve,lookups=0;
 t.bt.getDevices=()=>{lookups++;return new Promise(r=>resolve=r)};
 const restoring=t.run('restoreDevice()'),choosing=t.run('chooseDevice()');
 await Promise.resolve();resolve([a]);await Promise.all([restoring,choosing]);
 assert.deepEqual(t.openCalls,['a']);assert.equal(t.data.get('ballz-device'),'a');assert.equal(t.permissions.length,0);assert.equal(lookups,1);
 t=setup({id:'a',allowed:[a],selected:b});t.stub();await t.run('chooseDevice()');assert.deepEqual(t.openCalls,['a']);assert.equal(t.permissions.length,0,'Reconnect without a startup restore');
 // A browser lookup that stalls must not trap the UI or bring up permission by itself.
 t=setup({id:'a',selected:a});t.stub();t.bt.getDevices=()=>new Promise(()=>{});
 const stalled=t.run('restoreDevice()');await Promise.resolve();
 [...t.timers.values()].find(x=>x.ms===1200).fn();await stalled;
 assert.equal(t.permissions.length,0);assert.equal(t.run('restoring'),false);assert.equal(t.run('phase'),'disconnected');

 // A delayed getDevices result must be reused, even after the first UI deadline.
 {
  const d=ball('slow-permission');t=setup({id:d.id,allowed:[d]});t.stub();
  let release,lookups=0;t.bt.getDevices=()=>{lookups++;return new Promise(r=>release=r)};
  const pending=t.run('restoreDevice()');await Promise.resolve();
  [...t.timers.values()].find(x=>x.ms===1200).fn();await pending;
  assert.equal(t.run('permissionRetryPending'),true);assert.equal(lookups,1);
  release([d]);for(let i=0;i<40;i++)await Promise.resolve();
  assert.deepEqual(t.openCalls,[d.id]);assert.equal(lookups,1);assert.equal(t.permissions.length,0);
 }
 t=setup({id:'a',allowed:[a]});t.stub();await t.run('restoreDevice()');for(const ms of [500,1000,2000,4000]){t.run('scheduleReconnect()');const next=[...t.timers.values()].at(-1);assert.equal(next.ms,ms);next.fn();await Promise.resolve();}t.run('scheduleReconnect()');assert.equal(t.run('wanted'),false);assert.equal(t.run('phase'),'disconnected');assert.equal(t.permissions.length,0);
 t=setup({id:'a',allowed:[a],selected:a});a.gatt.connect=async()=>{throw Object.assign(Error('Revoked'),{name:'SecurityError'})};await t.run('restoreDevice()');assert.equal(t.run('rememberedDevice'),null);assert.equal(t.run('phase'),'disconnected');assert.equal(t.data.get('ballz-device'),'a');assert.deepEqual(t.ctx.calibrationCalls,['a']);t.stub();await t.run('chooseDevice()');assert.equal(t.permissions.length,1);
 t=setup({selected:b});let savedAtOpen;t.ctx.check=()=>savedAtOpen=t.data.get('ballz-device');t.run('openDevice=async d=>{check();device=d;busy=false;}');await t.run('chooseDevice()');assert.equal(savedAtOpen,'b');
 t=setup({id:'b',selected:null});t.stub();await t.run('chooseDevice()');assert.equal(t.data.get('ballz-device'),'b');assert.equal(t.run('wanted'),false);
 // Simulate the reported hang: Chrome never resolves gatt.connect.
 // The app must stop finding the ball, cancel native work, preserve identity,
 // and keep retrying the granted handle without a picker.
 for(const stage of ['connect','service','characteristics','notifications','write','first stream']){
  const d=ball('stalled-'+stage);let late,disconnects=0;
  t=setup({id:d.id,allowed:[d],selected:d});
  const channels=t.run('[C,D,E]').map(uuid=>({uuid,removeEventListener(){},addEventListener(){},async startNotifications(){},async writeValueWithResponse(){}}));
  const svc={getCharacteristics:async()=>channels};
  const never=()=>new Promise(r=>{late=r});
  d.gatt.disconnect=function(){disconnects++;this.connected=false};
  d.gatt.connect=async()=>{d.gatt.connected=true;return d.gatt};
  d.gatt.getPrimaryService=async()=>svc;
  if(stage==='connect')d.gatt.connect=never;
  if(stage==='service')d.gatt.getPrimaryService=never;
  if(stage==='characteristics')svc.getCharacteristics=never;
  if(stage==='notifications')channels[0].startNotifications=never;
  if(stage==='write')channels[0].writeValueWithResponse=never;
  const pending=t.run('restoreDevice()');
  for(let i=0;i<100;i++){await Promise.resolve();for(const [id,task] of t.timers)if([40,100].includes(task.ms)){t.timers.delete(id);task.fn();}}
  assert.equal(t.run('wanted'),true,stage);
  const deadline=[...t.timers.entries()].find(([,x])=>x.ms===10000);
  assert.ok(deadline,'watchdog in '+stage);t.timers.delete(deadline[0]);deadline[1].fn();await pending;
  assert.equal(t.run('phase'),'disconnected',stage);assert.equal(t.run('busy'),false,stage);
  const failure=t.run('connectionDiagnostics().lastFailure');assert(failure,stage);
  assert.equal(failure.stage,stage==='connect'?'bluetooth':['service','characteristics','notifications','write'].includes(stage)?'setup':'stream',stage);
  assert.equal(t.run('restoring'),false,stage);assert.equal(t.run('wanted'),false,stage);assert.equal(t.run('pickerNeeded'),false,stage);assert.equal(t.timers.get(t.run('wakePoll')).ms,2000,stage);
  assert.equal(t.data.get('ballz-device'),d.id,stage);assert.equal(disconnects,1,stage);assert.equal(t.permissions.length,0,stage);
  // Old operations resolving after the timeout cannot resurrect the session.
  if(late){late(stage==='connect'?d.gatt:stage==='service'?svc:stage==='characteristics'?channels:undefined);for(let i=0;i<15;i++)await Promise.resolve();}
  assert.equal(t.run('phase'),'disconnected',stage);
  t.stub();await t.run('chooseDevice()');assert.equal(t.permissions.length,0,'manual reconnect uses saved ball: '+stage);assert.equal(t.run('wakePoll'),null);
  assert.equal(t.run('pickerNeeded'),false,stage);assert.equal(t.run('connectionDiagnostics().lastFailure'),null,'deliberate reconnect clears the failure');
 }
 for(const earlyOnly of [false,true]){
  const d=ball('capture-'+earlyOnly);d.gatt.connected=true;t=setup({id:d.id,allowed:[d]});t.ctx.d=d;
  t.ctx.early={target:{uuid:t.run('D'),value:new DataView(Uint8Array.from([229,3,0,0,0]).buffer)}};
  t.ctx.later={target:{uuid:t.run('D'),value:new DataView(Uint8Array.from([12,34,56]).buffer)}};
  t.run("device=d;rememberBall(d);startConnectionTrace('connect');connectionTrace.attempts.push({warm:false,stages:{}});connectionMark('gattConnected');connectionMark('notificationsReady');packet(early);startupAcknowledged=8;armed=true");
  assert.equal(t.run('started'),false,'diagnostic capture must not decode a pre-start header');
  if(!earlyOnly)t.run('packet(later)');
  t.run('connectionTimedOut()');const failure=t.run('connectionDiagnostics().lastFailure');
  assert.equal(failure.stage,earlyOnly?'stream':'header');assert.equal(failure.preStartPackets,1);assert.equal(failure.packets,earlyOnly?1:2);
  assert.equal(failure.notifications[0].bytes,'e5 03 00 00 00');assert.equal(failure.notifications[0].beforeStart,true);assert.equal(typeof failure.notifications[0].atMs,'number');
  if(!earlyOnly){assert.equal(failure.notifications[1].bytes,'0c 22 38');assert.equal(failure.notifications[1].beforeStart,false);assert.equal(failure.headers[0],'0c 22 38');}
  t.run('resetConnection()');assert.equal(t.run('connectionDiagnostics().notifications.length'),0);assert.equal(t.run('preStartPackets'),0);
  assert.equal(t.run('connectionDiagnostics().lastFailure.notifications[0].bytes'),'e5 03 00 00 00','retry preserves failed-session bytes');
  t.run("startConnectionTrace('automatic-retry');connectionTrace.attempts.push({warm:true,stages:{}});connectionTimedOut()");
  assert.equal(t.run('connectionDiagnostics().lastFailure.stage'),'bluetooth');assert.equal(t.run('connectionDiagnostics().lastNotificationCapture.notifications[0].bytes'),'e5 03 00 00 00','a later silent failure cannot erase captured notifications');
  t.run('disconnectBall()');assert.equal(t.run('connectionDiagnostics().lastFailure'),null);assert.equal(t.run('connectionDiagnostics().lastNotificationCapture'),null);
 }
 {
  const d=ball('bounded-capture');d.gatt.connected=true;t=setup();t.ctx.d=d;
  const storage=new Uint8Array(304);storage.fill(90);t.ctx.notification={target:{uuid:t.run('D'),value:new DataView(storage.buffer,2,300)}};
  t.run('device=d;for(let i=0;i<20;i++)packet(notification)');const report=t.run('connectionDiagnostics()');
  assert.equal(report.notifications.length,16);assert.equal(report.notifications[0].length,300);assert.equal(report.notifications[0].bytes.split(' ').length,128);assert.equal(report.preStartPackets,20);
 }
 // User cancellation also frees a stuck GATT request immediately.
 {
  const d=ball('cancel-pending');d.gatt.connect=()=>new Promise(()=>{});
  t=setup({id:d.id,allowed:[d],selected:d});const pending=t.run('restoreDevice()');
  for(let i=0;i<20;i++)await Promise.resolve();
  t.run('disconnectBall()');await pending;assert.equal(t.run('restoring'),false);
  assert.equal(t.run('busy'),false);assert.equal(t.run('phase'),'disconnected');
  assert.equal([...t.timers.values()].some(x=>x.ms===10000),false);
  t.stub();await t.run('chooseDevice()');assert.equal(t.permissions.length,0,'Cancel preserves an already authorized ball');
 }
 // A remembered ball can wake later; no other device is queried, no
 // permission picker, and a failed advertisement-triggered retry is paced.
 {
  const d=ball('wake-me'),other=ball('other-ball');other.name='Headphones';const listeners=new Map();let watchStarts=0,signals=[],attempts=0;
  d.addEventListener=(type,fn)=>listeners.set(type,fn);
  d.removeEventListener=(type,fn)=>{if(listeners.get(type)===fn)listeners.delete(type)};
  d.watchAdvertisements=({signal})=>{watchStarts++;signals.push(signal);return Promise.resolve()};
  d.gatt.connect=()=>{attempts++;return new Promise(()=>{})};
  other.watchAdvertisements=()=>{throw Error('must never watch another ball')};
  t=setup({id:d.id,allowed:[other,d],selected:d});
  const pending=t.run('restoreDevice()');for(let i=0;i<25;i++)await Promise.resolve();
  const expire=()=>{const entry=[...t.timers.entries()].find(([,x])=>[10000,15000].includes(x.ms));assert.ok(entry);t.timers.delete(entry[0]);entry[1].fn()};
  expire();await pending;for(let i=0;i<10;i++)await Promise.resolve();
  assert.equal(t.run('phase'),'disconnected');assert.match(t.nodes.get('connectionDetail').textContent,/Listening for your saved ball/);
  assert.equal(watchStarts,1);assert.equal(attempts,1);assert.equal(t.permissions.length,0);
  const old= listeners.get('advertisementreceived');old({device:other});assert.equal(attempts,1);
  t.ctx.document.hidden=true;t.events.visibilitychange();assert.equal(signals[0].aborted,true);
  old({device:d});assert.equal(attempts,1);
  t.ctx.document.hidden=false;t.events.visibilitychange();assert.equal(watchStarts,2);
  listeners.get('advertisementreceived')({device:d});assert.equal(attempts,2);assert.equal(signals[1].aborted,true);
  assert.equal(t.run('phase'),'reconnecting');assert.equal(t.permissions.length,0);
  expire();for(let i=0;i<20;i++)await Promise.resolve();
  assert.equal(t.run('phase'),'disconnected');assert.equal(watchStarts,2,'Only one immediate advertisement-triggered retry');
  assert.equal(t.run('pickerNeeded'),false);
  const poll=t.run('wakePoll'),task=t.timers.get(poll);
  assert.ok(task,'Timed retry without needing any advertisement or motion');
  t.timers.delete(poll);task.fn();assert.equal(attempts,3);assert.equal(t.permissions.length,0);
  expire();for(let i=0;i<20;i++)await Promise.resolve();
  assert.equal(t.run('phase'),'disconnected');assert.equal(watchStarts,3,'A timer retry re-arms nearby detection');
  const next=t.timers.get(t.run('wakePoll'));assert.ok(next.ms>task.ms,'Back off after repeated failures');
  t.stub();await t.run('chooseDevice()');assert.equal(t.permissions.length,0);
  next.fn();assert.equal(t.openCalls.length,1,'Canceled poll cannot affect current connect');
 }
 // Chrome reports the saved ball unreachable immediately when idle.
 {
  const d=ball('idle-range');let calls=0,heard,watchStarts=0;
  d.gatt.connect=async()=>{calls++;throw Object.assign(Error('Bluetooth Device is no longer in range.'),{name:'NetworkError'})};
  d.watchAdvertisements=async()=>{watchStarts++};d.addEventListener=(type,fn)=>{if(type==='advertisementreceived')heard=fn};
  t=setup({id:d.id,allowed:[d]});await t.run('restoreDevice()');assert.equal(calls,1);assert.equal(watchStarts,1);
  assert.equal(t.run('phase'),'disconnected');assert.equal(t.run('retryTimer'),null);assert.equal(t.timers.get(t.run('wakePoll')).ms,300);assert.equal(t.permissions.length,0);
  heard({device:d});for(let i=0;i<30;i++)await Promise.resolve();assert.equal(calls,2);
  const timer=t.run('wakePoll');t.timers.get(timer).fn();for(let i=0;i<30;i++)await Promise.resolve();
  assert.equal(calls,3);assert.equal(watchStarts,2);assert.equal(t.permissions.length,0);
  heard({device:d});for(let i=0;i<30;i++)await Promise.resolve();assert.equal(calls,4,'a newly observed advertisement can accelerate another connection');
 }
 // Physical trace: an awake remembered ball is rejected immediately,
 // then native GATT stalls. Retry promptly, cancel only the first stalled
 // pre-link attempt, and keep full discovery/stream deadlines thereafter.
 {
  const d=ball('false-range');let calls=0,disconnects=0,late;
  d.gatt.connect=()=>{calls++;if(calls<=2)return Promise.reject(Object.assign(Error('Bluetooth Device is no longer in range.'),{name:'NetworkError'}));return new Promise(r=>{late=r})};
  d.gatt.disconnect=function(){disconnects++;this.connected=false};
  t=setup({id:d.id,allowed:[d]});await t.run('restoreDevice()');
  const poll=async ms=>{const id=t.run('wakePoll'),task=t.timers.get(id);assert.equal(task.ms,ms);t.timers.delete(id);task.fn();for(let i=0;i<25;i++)await Promise.resolve()};
  await poll(300);assert.equal(calls,2);
  await poll(700);assert.equal(calls,3);
  const fast=t.run('fastGattTimer');assert.equal(t.timers.get(fast).ms,3000);
  const old=late;t.timers.get(fast).fn();t.timers.delete(fast);
  assert.equal(disconnects,1);assert.equal(t.run('connectionReport().recent.at(-1).result'),'gatt-fast-timeout');
  await poll(300);assert.equal(calls,4);assert.equal(t.run('fastGattTimer'),null);
  assert.equal(t.timers.get(t.run('timeout')).ms,10000);
  old(d.gatt);for(let i=0;i<20;i++)await Promise.resolve();
  assert.equal(t.run('wanted'),true);assert.equal(disconnects,1);assert.equal(t.permissions.length,0);
  t.run('disconnectBall()');
 }
 // Physical trace: the saved ball is out of range, then wakes and is heard.
 // Its slow link must be left alone, not cancelled three seconds in.
 {
  const d=ball('wakes-slowly');let calls=0,disconnects=0,late,heard;
  d.gatt.connect=()=>{calls++;if(calls===1)return Promise.reject(Object.assign(Error('Bluetooth Device is no longer in range.'),{name:'NetworkError'}));return new Promise(r=>{late=r})};
  d.gatt.disconnect=function(){disconnects++;this.connected=false};
  d.gatt.getPrimaryService=()=>new Promise(()=>{});
  d.watchAdvertisements=async()=>{};d.addEventListener=(e,fn)=>{if(e==='advertisementreceived')heard=fn};d.removeEventListener=()=>{};
  t=setup({id:d.id,allowed:[d]});await t.run('restoreDevice()');
  heard({device:d});for(let i=0;i<30;i++)await Promise.resolve();
  assert.equal(calls,2);assert.equal(t.run('connectionTrace.mode'),'nearby');
  assert.equal(t.run('fastGattTimer'),null,'an awake ball is never cut short');assert.equal(t.timers.get(t.run('timeout')).ms,15000);
  d.gatt.connected=true;late(d.gatt);for(let i=0;i<30;i++)await Promise.resolve();
  assert.equal(t.run('linkEstablished'),true);assert.equal(disconnects,0);t.run('disconnectBall()');
 }
 // Once GATT opens, the shorter recovery timer must not truncate the
 // service/notification/stream initialization deadline.
 {
  const d=ball('range-then-link');let calls=0;
  d.gatt.connect=async()=>{if(++calls===1)throw Object.assign(Error('not in range'),{name:'NetworkError'});d.gatt.connected=true;return d.gatt};
  d.gatt.getPrimaryService=()=>new Promise(()=>{});
  t=setup({id:d.id,allowed:[d]});await t.run('restoreDevice()');
  t.timers.get(t.run('wakePoll')).fn();for(let i=0;i<25;i++)await Promise.resolve();
  assert.equal(t.run('linkEstablished'),true);assert.equal(t.run('fastGattTimer'),null);
  assert.equal(t.timers.get(t.run('timeout')).ms,10000);t.run('disconnectBall()');
 }
 // Cancel/manual reconnect stops passive discovery; a rejected browser watch
 // leaves a normal, usable manual reconnect action.
 for(const reject of [false,true]){
  const d=ball('watch-'+reject);let signal,heard;
  d.addEventListener=(type,fn)=>{if(type==='advertisementreceived')heard=fn};
  d.watchAdvertisements=opts=>{signal=opts.signal;return reject?Promise.reject(Error('not supported')):Promise.resolve()};
  d.gatt.connect=()=>new Promise(()=>{});
  t=setup({id:d.id,allowed:[d],selected:d});const pending=t.run('restoreDevice()');for(let i=0;i<25;i++)await Promise.resolve();
  [...t.timers.values()].find(x=>x.ms===10000).fn();await pending;for(let i=0;i<10;i++)await Promise.resolve();
  if(reject){assert.equal(signal.aborted,true);assert.match(t.nodes.get('connectionDetail').textContent,/Listening for your saved ball/)}
  t.stub();await t.run('chooseDevice()');assert.equal(signal.aborted,true);assert.equal(t.permissions.length,0);
  heard({device:d});assert.equal(t.openCalls.length,1,'Late advertising event ignored');
 }
 // Already authorized but initially unreachable, with no advertisement API:
 // retries run without touching the ball or selecting it. Once it answers,
 // the same handle reaches calibration using the established startup protocol.
 {
  const d=ball('hands-free');let attempts=0,available=false;
  t=setup({id:d.id,allowed:[d]});
  d.gatt.connect=async()=>{attempts++;if(!available)return new Promise(()=>{});d.gatt.connected=true;return d.gatt};
  const [cmd,stream,extra]=t.run('[C,D,E]');
  const channels=[cmd,stream,extra].map(uuid=>({uuid,addEventListener(){},removeEventListener(){},async startNotifications(){},async writeValueWithResponse(){}}));
  d.gatt.getPrimaryService=async()=>({getCharacteristics:async()=>channels});
  const drain=async()=>{for(let i=0;i<100;i++){await Promise.resolve();for(const [id,task] of [...t.timers])if([40,100].includes(task.ms)){t.timers.delete(id);task.fn()}}};
  const pending=t.run('restoreDevice()');await drain();
  const deadline=t.run('timeout');t.timers.get(deadline).fn();await pending;
  assert.equal(attempts,1);const poll=t.run('wakePoll');assert.equal(t.timers.get(poll).ms,2000);
  // Hide the page: no radio polling. Show again: rearm retry without a chooser.
  const stale=t.timers.get(poll);t.ctx.document.hidden=true;t.events.visibilitychange();
  assert.equal(t.run('wakePoll'),null);stale.fn();assert.equal(attempts,1);
  t.ctx.document.hidden=false;t.events.visibilitychange();const retry=t.run('wakePoll');
  available=true;t.timers.get(retry).fn();await drain();
  assert.equal(attempts,2);assert.equal(t.permissions.length,0);
  assert.equal(t.run('startupAcknowledged'),8);assert.equal(t.run('wakePoll'),null);
  t.ctx.Ball2Decoder=class{feed(){}};
  t.ctx.header={target:{uuid:stream,value:new DataView(Uint8Array.from([229,3,0,0,0]).buffer)}};
  t.run('packet(header)');
  assert.equal(t.run('phase'),'connecting','Header alone is not live motion');
  assert.ok(t.run('wakeBackoff')>0,'A header alone is not proof of a healthy stream');
  t.ctx.BallZCalibration={rawGyro:g=>g,rawAccel:a=>a,correct:a=>a,MODEL:{sampleRateHz:800}};
  t.run('for(let i=0;i<200;i++)sample([0,0,0],[0,0,9.81])');
  assert.equal(t.run('phase'),'calibrating');
  assert.equal(t.run('wakeBackoff'),0,'Valid decoded samples reset the backoff');
  assert.equal(t.run('wakePoll'),null);assert.equal(t.run('wanted'),true);
 }
 // Actual handshake: exact channel subscriptions, exact startup writes, unit selection.
 const c=ball('c'),writes=[],notifications=[];t=setup({selected:c});
 const [C,D,E]=t.run('[C,D,E]');const chars=[C,D,E].map(uuid=>({uuid,removeEventListener(){},addEventListener(){},async startNotifications(){notifications.push(uuid)},async writeValueWithResponse(bytes){writes.push([uuid,Buffer.from(bytes).toString('hex')])}}));
 c.gatt.connect=async()=>{c.gatt.connected=true;return c.gatt};c.gatt.getPrimaryService=async()=>({getCharacteristics:async()=>chars});
 const pending=t.run('chooseDevice()');for(let i=0;i<100;i++){await Promise.resolve();for(const [id,task] of t.timers)if([40,100].includes(task.ms)){t.timers.delete(id);task.fn();}}
 await pending;assert.deepEqual(notifications,[C,D]);assert.deepEqual(writes,JSON.parse(JSON.stringify(t.run('steps'))));assert.deepEqual(t.ctx.calibrationCalls,['c']);assert.equal(t.run('activeUnitCorrection.id'),'c');assert.equal(t.data.get('ballz-device'),'c');
 // The first valid motion sample cancels the deadline; normal alignment may take
 // as long as the player needs without disconnecting a healthy ball.
 t.ctx.Ball2Decoder=class{feed(){}};
 t.ctx.header={target:{uuid:D,value:new DataView(Uint8Array.from([229,3,0,0,0]).buffer)}};
 t.run('packet(header)');
 assert.equal(t.run('phase'),'connecting');assert.notEqual(t.run('timeout'),null);
 t.ctx.BallZCalibration={rawGyro:g=>g,rawAccel:a=>a,correct:a=>a,MODEL:{sampleRateHz:800}};
 t.run('sample([0,0,0],[0,9.81,0])');
 assert.equal(t.run('phase'),'calibrating');
 assert.equal(t.run('wanted'),true);
 assert.equal(t.run('timeout'),null);
 assert.equal([...t.timers.values()].some(x=>x.ms===10000),false);

 // Live stream watchdog checks actual samples, not a Bluetooth link or
 // the header. Long ordinary jitter, hidden tabs, and stale callbacks must
 // not disconnect a healthy controller.
 {
  const d=ball('health'),t=setup({id:d.id,allowed:[d]});
  let now=0,disconnects=0;d.gatt.connected=true;d.gatt.disconnect=()=>{disconnects++;d.gatt.connected=false};
  t.ctx.performance.now=()=>now;t.ctx.d=d;
  t.ctx.Ball2Decoder=class{feed(){}};
  t.ctx.BallZCalibration={rawGyro:g=>g,rawAccel:a=>a,correct:a=>a,MODEL:{sampleRateHz:800}};
  t.ctx.header={target:{uuid:t.run('D'),value:new DataView(Uint8Array.from([229,3,0,0,0]).buffer)}};
  t.run("device=d;rememberBall(d);wanted=true;armed=true;linkEstablished=true;alignmentSamples=400;impactDetector.push=()=>null;startConnectionTrace('restore');packet(header)");
  const fire=()=>{const id=t.run('liveStreamTimer'),task=t.timers.get(id);assert.ok(task);t.timers.delete(id);task.fn()};
  assert.notEqual(t.run('phase'),'calibrating');assert.equal(t.run('liveSampleCount'),0);
  now=1400;t.run('for(let i=0;i<400;i++)sample([.02,0,0],[0,9.81,0])');
  assert.equal(t.run('phase'),'ready');assert.equal(t.run('connectionTiming().stages.firstSample'),1400);
  assert.equal(t.run('connectionReport().recent[0].result'),'ready');assert.equal(t.run('connectionReport().navigation.firstMotionMs'),1400);assert.equal(t.run('connectionReport().recent[0].navigation.firstReadyMs'),1400);
  now=2500;fire();assert.equal(disconnects,0);assert.equal(t.timers.get(t.run('liveStreamTimer')).ms,1400);
  // The old timer cannot fire while the tab is hidden. On resume give
  // notifications a fresh grace window rather than believing old timestamps.
  const old=t.timers.get(t.run('liveStreamTimer'));t.ctx.document.hidden=true;t.events.visibilitychange();
  now=22000;old.fn();assert.equal(disconnects,0);assert.equal(t.run('liveStreamTimer'),null);
  t.ctx.document.hidden=false;t.events.visibilitychange();assert.ok(t.run('liveStreamTimer'));
  now=23500;t.run('sample([0,0,0],[0,0,9.81])');now=24500;fire();assert.equal(disconnects,0);
  now=26000;fire();assert.equal(disconnects,1,'Loss of real samples triggers recovery');
  assert.equal(t.run('phase'),'reconnecting');assert.equal(t.run('calDone'),false);assert.equal(t.run('lastRecoveryReason'),'motion-stream-stalled');
  assert.equal(t.timers.get(t.run('retryTimer')).ms,100,'Fast recovery of an established live link');
  assert.equal(t.run('retryCount'),0,'First recovery retains warm startup');
  assert.equal(t.run('connectionDiagnostics().streamRecoveries'),1);assert.equal(t.permissions.length,0);
 }
 {
  const d=ball('header-only'),t=setup({id:d.id,allowed:[d]});let now=0,disconnects=0;
  d.gatt.connected=true;d.gatt.disconnect=()=>{disconnects++;d.gatt.connected=false};t.ctx.d=d;t.ctx.performance.now=()=>now;
  t.ctx.Ball2Decoder=class{feed(){}};
  t.ctx.header={target:{uuid:t.run('D'),value:new DataView(Uint8Array.from([229,3,0,0,0]).buffer)}};
  t.run("device=d;rememberBall(d);wanted=true;armed=true;linkEstablished=true;startConnectionTrace('restore');packet(header)");
  const id=t.run('liveStreamTimer');now=2500;t.timers.get(id).fn();
  assert.equal(disconnects,1);assert.equal(t.run('lastRecoveryReason'),'header-without-samples');
  assert.equal(t.run('phase'),'reconnecting');assert.equal(t.run('calDone'),false);assert.equal(t.permissions.length,0);
 }
 // A native disconnect during an awaited service-discovery call must
 // immediately release that attempt rather than waiting the 10-second timeout.
 {
  const d=ball('mid-handshake'),t=setup({id:d.id,allowed:[d]});let resolveService;
  d.gatt.connect=async()=>{d.gatt.connected=true;return d.gatt};
  d.gatt.getPrimaryService=()=>new Promise(r=>{resolveService=r});
  const pending=t.run('restoreDevice()');for(let i=0;i<30;i++)await Promise.resolve();
  assert.equal(t.run('linkEstablished'),true);assert.equal(t.run('busy'),true);
  d.gatt.connected=false;t.ctx.event={target:d};t.run('lost(event)');await pending;
  assert.equal(t.run('busy'),false);assert.equal(t.run('restoring'),false);
  assert.equal(t.run('phase'),'reconnecting');assert.equal(t.run('timeout'),null);
  assert.equal(t.timers.get(t.run('retryTimer')).ms,500);
  // Old async operations cannot resume the handshake or change new state.
  resolveService({getCharacteristics:()=>{throw Error('Stale service must never be used')}});
  for(let i=0;i<15;i++)await Promise.resolve();
  assert.equal(t.run('phase'),'reconnecting');assert.equal(t.permissions.length,0);
 }
 // Native characteristic objects can be reused across links. Late callbacks
 // on the exact same object must still be ignored by generation, not UUID.
 {
  const d=ball('generation'),t=setup({id:d.id,allowed:[d]});let connections=0;
  const [cmd,stream,extra]=t.run('[C,D,E]');const channels=[cmd,stream,extra].map(uuid=>({uuid,listener:null,addEventListener(_,fn){this.listener=fn},removeEventListener(_,fn){if(this.listener===fn)this.listener=null},async startNotifications(){},async writeValueWithResponse(){}}));
  d.gatt.connect=async()=>{connections++;d.gatt.connected=true;return d.gatt};
  d.gatt.getPrimaryService=async()=>({getCharacteristics:async()=>channels});
  t.ctx.Ball2Decoder=class{feed(){}};t.ctx.event={target:d};
  const drain=async()=>{for(let i=0;i<100;i++){await Promise.resolve();for(const [id,task] of [...t.timers])if([40,100].includes(task.ms)){t.timers.delete(id);task.fn()}}};
  const initial=t.run('restoreDevice()');await drain();await initial;
  const old=channels[1].listener;assert.equal(typeof old,'function');d.gatt.connected=false;t.run('lost(event)');
  assert.equal(channels[1].listener,null);const retry=t.run('retryTimer');t.timers.get(retry).fn();await drain();
  assert.equal(connections,2);assert.notEqual(channels[1].listener,old);
  channels[1].value=new DataView(Uint8Array.from([229,3,0,0,0]).buffer);const ev={target:channels[1]};
  old(ev);assert.equal(t.run('packets'),0);assert.equal(t.run('started'),false);
  channels[1].listener(ev);assert.equal(t.run('packets'),1);assert.equal(t.run('started'),true);
 }
 // Temporary permission enumeration failures automatically retry, but an
 // explicit denial is correctly presented as a permission requirement.
 {
  const d=ball('permission-retry'),t=setup({id:d.id,allowed:[d]});let count=0;
  t.bt.getDevices=async()=>{if(++count===1)throw Error('Temporary Bluetooth service error');return [d]};
  t.stub();await t.run('restoreDevice()');const id=t.run('permissionRetryTimer');
  assert.ok(id);assert.equal(t.timers.get(id).ms,2000);assert.equal(t.permissions.length,0);assert.equal(t.run('connectionReport().recent.at(-1).result'),'lookup-retry');
  t.timers.get(id).fn();for(let i=0;i<40;i++)await Promise.resolve();
  assert.deepEqual(t.openCalls,[d.id]);assert.equal(t.permissions.length,0);assert.equal(t.run('permissionRetryTimer'),null);
 }
 {
  const d=ball('permission-denied'),t=setup({id:d.id,allowed:[d]});
  t.bt.getDevices=async()=>{throw Object.assign(Error('Permission denied'),{name:'SecurityError'})};
  t.stub();await t.run('restoreDevice()');assert.equal(t.run('permissionRetryTimer'),null);
  assert.equal(t.openCalls.length,0);assert.equal(t.permissions.length,0);
 }
 // The first-stream watchdog is independent of a slow initial GATT setup.
 // A stream retry never disconnects or reopens the browser chooser; it uses
 // the same already-tested startup bytes, and does so at most once.
 for(const outcome of ['recovery-header','late-first-header','no-header','cancel-recovery']){
  const d=ball('stream-'+outcome),written=[],subscribed=[];let disconnects=0,resolveGatt;
  t=setup({id:d.id,allowed:[d]});
  const [cmd,stream,extra]=t.run('[C,D,E]');
  const channels=[cmd,stream,extra].map(uuid=>({uuid,removeEventListener(){},addEventListener(){},async startNotifications(){subscribed.push(uuid)},async writeValueWithResponse(bytes){written.push([uuid,Buffer.from(bytes).toString('hex')])}}));
  d.gatt.connect=()=>new Promise(r=>{resolveGatt=()=>{d.gatt.connected=true;r(d.gatt)}});
  d.gatt.getPrimaryService=async()=>({getCharacteristics:async()=>channels});
  d.gatt.disconnect=()=>{disconnects++;d.gatt.connected=false};
  t.ctx.Ball2Decoder=class{feed(){}};
  t.ctx.header={target:{uuid:stream,value:new DataView(Uint8Array.from([229,3,0,0,0]).buffer)}};
  const pending=t.run('restoreDevice()'),gaps=[];
  const drain=async()=>{for(let i=0;i<120;i++){await Promise.resolve();for(const [id,task] of [...t.timers])if([40,100].includes(task.ms)){gaps.push(task.ms);t.timers.delete(id);task.fn()}}};
  await drain();
  const handshakeDeadline=[...t.timers.entries()].find(([,x])=>x.ms===10000)[0];
  resolveGatt();await drain();await pending;
  assert.equal(t.timers.has(handshakeDeadline),true,'one deadline spans handshake and first motion');
  const streamDeadline=[...t.timers.entries()].find(([,x])=>x.ms===10000);
  assert.ok(streamDeadline);
  const recover=[...t.timers.entries()].find(([,x])=>x.ms===2200);
  assert.ok(recover,'one recovery scheduled');
  assert.deepEqual(gaps,Array(7).fill(40),'warm reconnect starts with seven short, acknowledged command gaps');
  assert.equal(t.run('alignmentSamples'),2800);
  assert.equal(t.run('connectionTiming().attempts[0].warm'),true);
  assert.ok(t.run('connectionTiming().stages.startupAck>=connectionTiming().stages.gattConnected'));
  assert.equal(t.run('connectionDiagnostics().acknowledgedStartupCommands'),8);
  if(outcome==='late-first-header'){
   t.run('packet(header)');await drain();
   assert.equal(t.timers.has(recover[0]),false,'fast path cancels recovery');
   recover[1].fn();await drain(); // stale timer must not send any bytes
   assert.equal(written.length,8);
  }else{
   t.timers.delete(recover[0]);const recovering=recover[1].fn();
   if(outcome==='cancel-recovery'){t.run('disconnectBall()');await drain();await recovering;assert.ok(written.length<16);assert.equal(t.run('wanted'),false);continue;}
   await drain();await recovering;
   assert.deepEqual(gaps.slice(7),Array(7).fill(100),'fallback uses proven cold startup spacing');
   assert.equal(written.length,16);assert.deepEqual(written.slice(0,8),written.slice(8));
   assert.equal(disconnects,0);
   assert.equal([...t.timers.values()].some(task=>task.ms===2200),false,'no repeat recovery');
   if(outcome==='recovery-header'){t.run('packet(header)');await drain();}
   else{t.timers.delete(streamDeadline[0]);streamDeadline[1].fn();await drain();assert.equal(t.run('phase'),'disconnected');assert.equal(disconnects,1);assert.equal(t.run('wanted'),false);continue;}
  }
  assert.deepEqual(subscribed,[cmd,stream]);
  assert.equal(t.permissions.length,0);
  assert.equal(t.run('phase'),'connecting');assert.notEqual(t.run('timeout'),null);
  t.ctx.BallZCalibration={rawGyro:g=>g,rawAccel:a=>a,correct:a=>a,MODEL:{sampleRateHz:800}};
  t.run('sample([0,0,0],[0,9.81,0])');
  assert.equal(t.run('phase'),'calibrating');
  assert.equal(t.run('timeout'),null);
  assert.equal(disconnects,0);
 }
 // Early GATT and permission work must be reused by the runtime, not
 // duplicated when the game scripts have finished loading.
 {
  const d=ball('prewarmed'),t=setup({id:d.id,allowed:[d]});let lookups=0,connections=0,claims=0;
  t.bt.getDevices=async()=>{lookups++;return [d]};
  d.gatt.connect=async()=>{connections++;throw Error('duplicate GATT')};
  const channels=t.run('[C,D,E]').map(uuid=>({uuid,removeEventListener(){},addEventListener(){},async startNotifications(){},async writeValueWithResponse(){}}));
  d.gatt.connected=true;d.gatt.getPrimaryService=async()=>({getCharacteristics:async()=>channels});
  t.ctx.window.BallZBluetoothPreflight={available:true,startedAt:1000,permissions:()=>Promise.resolve({state:'checked',devices:[d]}),takeLink:x=>{assert.equal(x,d);claims++;return Promise.resolve({gatt:d.gatt});},cancel(){},timing:()=>({permissionStart:0,gattConnected:350})};
  const pending=t.run('restoreDevice()');
  for(let i=0;i<120;i++){await Promise.resolve();for(const [id,task] of [...t.timers])if([40,100].includes(task.ms)){t.timers.delete(id);task.fn()}}
  await pending;
  assert.equal(lookups,0);assert.equal(connections,0);assert.equal(claims,1);
  assert.equal(t.run('connectionTiming().preflight.gattConnected'),350);
  assert.ok(t.run('connectionTiming().stages.preflightClaimed>=connectionTiming().stages.appReady'));
 }
 // Failed early GATT is the first genuine attempt, not a reason to
 // launch another native operation immediately.
 {
  const d=ball('preflight-failure');t=setup({id:d.id,allowed:[d]});let connects=0;
  d.gatt.connect=async()=>{connects++;throw Error('Unexpected duplicate connect')};
  t.ctx.window.BallZBluetoothPreflight={available:true,startedAt:1000,permissions:()=>Promise.resolve({state:'checked',devices:[d]}),takeLink:()=>Promise.resolve({error:Object.assign(Error('Bluetooth Device is no longer in range.'),{name:'NetworkError'})}),cancel(){},timing:()=>({})};
  await t.run('restoreDevice()');assert.equal(connects,0);assert.equal(t.run('connectionReport().recent[0].result'),'not-reachable');
  assert.equal(t.run('phase'),'disconnected');assert.ok(t.run('wakePoll'));
 }
 // Timed, integrated warm boot: real preflight + engine, while an unrelated
 // game bundle is still loading. Radio/notification timings are modeled,
 // not a hardware benchmark. The engine must reach native ready without app.js.
 {
  const {start}=require('../dist/console-controls/bluetooth-preflight.js');
  const d=ball('fast-boot');t=setup({id:d.id,allowed:[d]});
  let now=0,sequence=0,lookups=0,connections=0,serviceReads=0,characteristicReads=0;
  const scheduled=new Map(),writes=[],subscriptions=[];
  const timer=(fn,ms)=>{const id=++sequence;scheduled.set(id,{at:now+ms,fn});return id};
  const cancel=id=>scheduled.delete(id);
  const flush=async()=>{for(let i=0;i<40;i++)await Promise.resolve()};
  const advance=async to=>{
   await flush();
   while(true){const next=[...scheduled.entries()].filter(([,x])=>x.at<=to).sort((a,b)=>a[1].at-b[1].at||a[0]-b[0])[0];if(!next)break;now=next[1].at;scheduled.delete(next[0]);next[1].fn();await flush();}
   now=to;await flush();
  };
  const delay=(ms,value)=>new Promise(resolve=>timer(()=>resolve(value),ms));
  t.ctx.performance.now=()=>now;t.ctx.setTimeout=timer;t.ctx.clearTimeout=cancel;
  t.bt.getDevices=async()=>{lookups++;return [d]};
  const [cmd,stream,extra]=t.run('[C,D,E]');
  const channels=[cmd,stream,extra].map(uuid=>({uuid,removeEventListener(){},addEventListener(){},startNotifications(){subscriptions.push(uuid);return delay(45)},writeValueWithResponse(bytes){writes.push([uuid,Buffer.from(bytes).toString('hex')]);if(writes.length===8)timer(()=>{
   t.run('packet(header)');
   for(let n=1;n<=140;n++)timer(()=>t.run('for(let i=0;i<20;i++)sample([.02,0,0],[0,9.81,0])'),n*25);
   // After initial alignment, model a continuing notification heartbeat
   // throughout the long arcade load rather than a disconnected stream.
   for(let n=1;n<=12;n++)timer(()=>t.run('sample([.02,0,0],[0,9.81,0])'),3500+n*800);
  },100);return delay(20)}}));
  d.gatt.connect=async()=>{connections++;await delay(350);d.gatt.connected=true;return d.gatt};
  d.gatt.getPrimaryService=async()=>{serviceReads++;return delay(120,{getCharacteristics:async()=>{characteristicReads++;return delay(120,channels)}})};
  t.ctx.Ball2Decoder=class{feed(){}};
  t.ctx.BallZCalibration={rawGyro:g=>g,rawAccel:a=>a,correct:a=>a,MODEL:{sampleRateHz:800}};
  t.ctx.header={target:{uuid:stream,value:new DataView(Uint8Array.from([229,3,0,0,0]).buffer)}};
  t.run('impactDetector.push=()=>null');
  t.ctx.window.BallZBluetoothPreflight=start({navigator:t.ctx.navigator,localStorage:t.ctx.localStorage,performance:t.ctx.performance,document:t.ctx.document,setTimeout:timer,clearTimeout:cancel});
  await advance(700);
  assert.equal(serviceReads,1);assert.equal(characteristicReads,1);assert.equal(writes.length,0);assert.equal(subscriptions.length,0);
  assert.equal(t.run('typeof onMotion'),'undefined');
  const boot=t.run('startEarlyRestore()');await advance(5900);await boot;
  assert.equal(t.run('phase'),'ready');assert.equal(t.run('calDone'),true);assert.equal(t.run('alignmentSamples'),2800);assert.equal(t.nodes.get('connectionStatus').textContent,'Ball connected');assert.equal(t.nodes.get('connect').hidden,true);assert.equal(t.nodes.get('disconnect').hidden,false);
  assert.ok(t.run('connectionReport().navigation.firstMotionMs')<3000,'modeled remembered link reaches motion within target');
  assert.ok(t.run('connectionTiming().navigationToReadyMs')<6000);assert.equal(t.run('connectionReport().navigation.firstReadyMs'),t.run('connectionTiming().navigationToReadyMs'));assert.equal(t.run('connectionReport().navigation.firstLinkMs'),350);
  assert.equal(t.run('connectionTiming().navigationToArcadeMs'),null);
  assert.equal(connections,1);assert.equal(lookups,1);assert.equal(serviceReads,1);assert.equal(characteristicReads,1);
  assert.deepEqual(subscriptions,[cmd,stream]);assert.deepEqual(writes,JSON.parse(JSON.stringify(t.run('steps'))));
  assert.equal(t.ctx.calibrationCalls.length,1);assert.equal(t.run('activeUnitCorrection.id'),d.id);
  // App boot later adopts the existing connection and cannot duplicate it.
  await advance(12000);t.run('markArcadeBoot()');await t.run('restoreDevice()');
  assert.equal(t.run('connectionTiming().navigationToArcadeMs'),12000);assert.equal(connections,1);assert.equal(lookups,1);
  assert.equal(t.run('phase'),'ready');
  console.log('Fast remembered boot (modeled BLE): ready in '+t.run('connectionTiming().navigationToReadyMs')+' ms, before 12 s game load; one link, one discovery, unchanged radio startup and longer visible alignment.');
 }
 // Early restore never triggers a first-time pairing or background connect.
 {
  const noSaved=setup({allowed:[ball('nearby')]});await noSaved.run('startEarlyRestore()');assert.equal(noSaved.openCalls.length,0);
  const hidden=setup({id:'nearby',allowed:[ball('nearby')]});hidden.ctx.document.hidden=true;hidden.stub();await hidden.run('startEarlyRestore()');assert.equal(hidden.openCalls.length,0);
 }
 // Return to play only after fresh stable samples; never trust a saved pose.
 {
  const t=setup({id:'ready'});
  t.run("startConnectionTrace('restore');alignmentSamples=400;quietRecoveryPose=true;phase='calibrating'");
  t.run('for(let i=0;i<399;i++)autoAlign([.02,0,0],[0,0,9.81])');
  assert.equal(t.run('calDone'),false);
  t.run('autoAlign([1.5,0,0],[0,0,9.81])');
  assert.equal(t.run('stationary'),null,'movement resets warm alignment');
  t.run('for(let i=0;i<400;i++)autoAlign([0,0,0],[0,9.81,0])');
  assert.equal(t.run('calDone'),false,'wrong orientation never counts as ready');
  t.run('for(let i=0;i<399;i++)autoAlign([.02,0,0],[0,0,9.81])');
  assert.equal(t.run('calDone'),false);
  t.run('autoAlign([.02,0,0],[0,0,9.81])');
  assert.equal(t.run('calDone'),true);assert.equal(t.run('phase'),'ready');
  assert.ok(Math.abs(t.run('bias[0]')-.02)<1e-8);
  assert.equal(t.run('connectionTiming().stages.ready'),t.run('connectionTiming().totalMs'));
 }
 {
  const t=setup();t.run("alignmentSamples=800;phase='calibrating'");
  t.run('for(let i=0;i<800;i++)autoAlign([0,0,0],[0,-9.81,0])');assert.equal(t.run('calDone'),false,'red up cannot qualify');
  t.run('for(let i=0;i<800;i++)autoAlign([0,0,0],[0,0,9.81])');assert.equal(t.run('calDone'),false,'horizontal cannot qualify');
  t.run('for(let i=0;i<800;i++)autoAlign([0,0,0],[0,9.81*.8,9.81*.6])');assert.equal(t.run('calDone'),false,'excessive tilt still fails actual native alignment');
  t.run('for(let i=0;i<799;i++)autoAlign([0,0,0],[0,9.81*Math.sqrt(1-.45**2),9.81*.45])');assert.equal(t.run('calDone'),false);
  t.run('autoAlign([0,0,0],[0,9.81*Math.sqrt(1-.45**2),9.81*.45])');assert.equal(t.run('calDone'),true,'relaxed blue-up grip is accepted only after the full stationary window');
  assert.equal(t.run('alignmentTiming().poseRejected'),3);assert.equal(t.run('alignmentTiming().longestHold'),800);assert.equal(t.run('alignmentTiming().samples'),3200);
  assert.ok(t.run('q.every(Number.isFinite) && Math.abs(Math.hypot(...q)-1)<1e-6'),'blue-up calibration produces a valid quaternion');
  assert.ok(t.run('Math.abs(invRotate([0,1,0])[1]-Math.sqrt(1-.45**2))<1e-6'),'calibration preserves gravity direction');
 }
 // Visible startup: gentle 20-degree drift preserves progress, a short
 // gyro spike pauses without biasing calibration, and larger/sustained
 // motion still resets. Require all 2800 qualifying samples.
 {
  const t=setup();
  t.run("configureAlignment('returning',true);phase='calibrating'");
  t.run('for(let i=0;i<1400;i++)autoAlign([.02,0,0],[0,9.81,0])');
  t.run('for(let i=0;i<100;i++)autoAlign([1.2,0,0],[0,9.81*Math.cos(Math.PI/12),9.81*Math.sin(Math.PI/12)])');
  assert.equal(t.run('stationary.n'),1400,'brief movement pauses the ring');
  assert.equal(t.run('alignmentTiming().briefMotionSamples'),100);
  t.run('for(let i=0;i<1399;i++)autoAlign([.02,0,0],[0,9.81*Math.cos(Math.PI/9),9.81*Math.sin(Math.PI/9)])');
  assert.equal(t.run('stationary.n'),2799);assert.equal(t.run('calDone'),false);
  t.run('autoAlign([.02,0,0],[0,9.81*Math.cos(Math.PI/9),9.81*Math.sin(Math.PI/9)])');
  assert.equal(t.run('calDone'),true);assert.ok(Math.abs(t.run('bias[0]')-.02)<1e-8,'moving samples never affect gyro bias');
 }
 {
  const t=setup();t.run("configureAlignment('returning',true);phase='calibrating'");
  t.run('for(let i=0;i<1000;i++)autoAlign([0,0,0],[0,9.81,0])');
  t.run('autoAlign([0,0,0],[0,9.81*Math.cos(Math.PI*21/180),9.81*Math.sin(Math.PI*21/180)])');
  assert.equal(t.run('stationary'),null,'21 degree drift resets the hold');
  t.run('for(let i=0;i<1000;i++)autoAlign([0,0,0],[0,9.81,0])');
  t.run('for(let i=0;i<161;i++)autoAlign([1.2,0,0],[0,9.81,0])');
  assert.equal(t.run('stationary'),null,'sustained movement resets the hold');
  t.run('for(let i=0;i<2800;i++)autoAlign([0,0,0],[0,-9.81,0])');
  assert.equal(t.run('calDone'),false,'red up still cannot qualify');
 }
 // Exact blue-up is nonsingular; a stable heading convention remains finite.
 {
  const t=setup();t.run("alignmentSamples=800;phase='calibrating'");
  t.run('for(let i=0;i<800;i++)autoAlign([0,0,0],[0,9.81,0])');
  assert.equal(t.run('calDone'),true,'exact blue-up qualifies');
  assert.ok(t.run('q.every(Number.isFinite) && Math.abs(Math.hypot(...q)-1)<1e-6'));
  assert.ok(t.run('Math.abs(invRotate([0,1,0])[1]-1)<1e-6'));
 }
 // The saved ball is asleep and its native connect is pending. Picking up a
 // different ball must work immediately, not silently wait for a retry gap.
 {
  const old=ball('old'),fresh=ball('fresh');let late,cancelled=0;
  old.gatt.connect=()=>new Promise(r=>{late=r});old.gatt.disconnect=function(){cancelled++;this.connected=false};
  const t=setup({id:'old',allowed:[old],selected:fresh});
  const channels=t.run('[C,D,E]').map(uuid=>({uuid,removeEventListener(){},addEventListener(){},async startNotifications(){},async writeValueWithResponse(){}}));
  fresh.gatt.connect=async()=>{fresh.gatt.connected=true;return fresh.gatt};
  fresh.gatt.getPrimaryService=async()=>({getCharacteristics:async()=>channels});
  const pending=t.run('restoreDevice()');for(let i=0;i<30;i++)await Promise.resolve();
  assert.equal(t.run('busy'),true);assert.equal(t.run('phase'),'reconnecting');
  assert.equal(t.nodes.get('changeBall').hidden,false,'switching stays available during a reconnect');
  await t.run('chooseDevice()');assert.equal(t.permissions.length,0,'an ordinary Connect click still cannot interrupt');
  const switching=t.run('chooseDevice(true)');assert.equal(t.permissions.length,1,'chooser opens inside the click');
  assert.equal(t.nodes.get('changeBall').hidden,true);
  await t.run('chooseDevice(true)');assert.equal(t.permissions.length,1,'never open two choosers');
  for(let i=0;i<60;i++)await Promise.resolve();await pending;
  assert(cancelled>=1);assert.equal(t.run('device.id'),'fresh');assert.equal(t.data.get('ballz-device'),'fresh');
  old.gatt.connected=true;late(old.gatt);for(let i=0;i<30;i++)await Promise.resolve();
  assert.equal(old.gatt.connected,false,'a late link to the old ball is released');
  assert.equal(t.run('device.id'),'fresh');assert.equal(t.run('linkEstablished'),true);
  t.ctx.reply={target:{uuid:t.run('C'),value:new DataView(Uint8Array.from([3,6,1]).buffer)}};
  t.run('packet(reply)');assert.equal(t.run('packets'),0,'a command reply is not motion');
  t.run('connectionTimedOut()');assert.equal(t.run('connectionDiagnostics().lastFailure.commandReplies[0].bytes'),'03 06 01');
  await switching;
 }
 // A link that opens just as the deadline expires still gets time to start
 // motion. The extension is granted once, not on every retry.
 {
  const d=ball('slow-link');let open;d.gatt.connect=()=>new Promise(r=>{open=()=>{d.gatt.connected=true;r(d.gatt)}});
  d.gatt.getPrimaryService=()=>new Promise(()=>{});
  const t=setup({selected:d});let clock=0;t.ctx.performance={now:()=>clock};const pending=t.run('chooseDevice()');for(let i=0;i<20;i++)await Promise.resolve();
  const first=t.run('timeout');assert.equal(t.timers.get(first).ms,10000);
  clock=10005;open();for(let i=0;i<20;i++)await Promise.resolve();
  assert(!t.timers.has(first),'the expiring connection deadline is cancelled');
  const second=t.run('timeout');assert.notEqual(second,first);assert.equal(t.timers.get(second).ms,10000);
  t.run('extendDeadlineAfterLink(9000)');assert.equal(t.run('timeout'),second,'only one extension');
  t.timers.get(second).fn();await pending;
  assert.equal(t.run('phase'),'disconnected');assert.equal(t.run('connectionDiagnostics().lastFailure.stage'),'setup');
 }
 // Header byte 0 is a per-ball clock trim. Every ball must start the stream
 // and decode identically; only the version identifies the format.
 for(const file of ['../dist/decoder.js','../dist/release/worldtour-1/decoder.js']){
  const Decoder=require(file);
  const decode=(first,version=3)=>{
   const h=new Uint8Array(63);h.set([first,version,0,0,0,0x44,0x44,0x44,0,0x44,0x44,0x44,0,0x44,0x44,0x44,7]);
   const out=[],d=new Decoder((g,a)=>out.push([[...g],[...a]]));d.feed(h);
   d.feed(Uint8Array.from({length:200},(_,i)=>(i*73+19)&255));return out;
  };
  const original=decode(0xe5);assert(original.length>0);
  for(const first of [0xdc,0x00,0x03,0x7f,0xff])assert.deepEqual(decode(first),original,file);
  assert.throws(()=>decode(0xe5,2),/Unexpected sensor header/);
 }
 for(const first of [0xdc,0xe5,0x03]){
  const d=ball('clock-'+first);d.gatt.connected=true;const t=setup({id:d.id,allowed:[d]});
  t.ctx.Ball2Decoder=class{feed(b){t.ctx.fed=[...b]}};t.ctx.d=d;
  const send=bytes=>{t.ctx.ev={target:{uuid:t.run('D'),value:new DataView(Uint8Array.from(bytes).buffer)}};t.run('packet(ev)')};
  t.run('device=d;wanted=true;armed=true');
  send([9,4,0,0,0]);assert.equal(t.run('started'),false,'another version is not a header');
  send([first,3,0]);assert.equal(t.run('started'),false);send([0,0,68]);
  assert.equal(t.run('started'),true);assert.deepEqual(t.ctx.fed,[first,3,0,0,0,68]);
 }
 // Captured order: the header follows the enter-streaming command (7), before
 // the start request (8). It must be used, and 8 must not then be sent.
 // Data from a stream left over before command 7 is never treated as a header.
 for(const early of [true,false]){
  const d=ball('early-'+early),t=setup({selected:d}),written=[];
  const [cmd,stream,extra]=t.run('[C,D,E]');
  t.ctx.Ball2Decoder=class{feed(b){(t.ctx.fed??=[]).push(...b)}};
  const send=bytes=>data.fn({target:Object.assign(data,{value:new DataView(Uint8Array.from(bytes).buffer)})});
  const make=uuid=>({uuid,removeEventListener(){},addEventListener(_,fn){this.fn=fn},async startNotifications(){},async writeValueWithResponse(b){
   written.push(Buffer.from(b).toString('hex'));
   if(written.length===1)send([220,3,0,0,0,1]);
   if(b[0]===7&&early)send([220,3,0,0,0,68]);
   if(written.length===8&&!early)send([220,3,0,0,0,68]);
  }});
  const data=make(stream),channels=[make(cmd),data,make(extra)];
  d.gatt.connect=async()=>{d.gatt.connected=true;return d.gatt};
  d.gatt.getPrimaryService=async()=>({getCharacteristics:async()=>channels});
  const pending=t.run('chooseDevice()');
  for(let i=0;i<200;i++){await Promise.resolve();for(const [id,task] of [...t.timers])if([40,100].includes(task.ms)){t.timers.delete(id);task.fn();}}
  await pending;
  assert.equal(t.run('started'),true);assert.equal(written.length,early?7:8);
  assert.deepEqual(t.ctx.fed,[220,3,0,0,0,68],'only the new stream is decoded');
 }
 // Chrome may hide a ball's name. Never list its raw address, and keep it
 // selectable after another ball becomes the last used one.
 {
  const odd=ball('odd'),named=ball('named');odd.name='Unknown or Unsupported Device (60:5F:E7:64:1B:B3)';named.name='Ball2-5F2';
  const other=ball('mouse');other.name='Unknown or Unsupported Device (11:22:33:44:55:66)';
  const t=setup({id:'named',allowed:[odd,named,other]});t.stub();t.data.set('ballz-aligned-v1:odd','1');
  let shown;t.ctx.window.BallZConnectionUX={chooseKnown:list=>{shown=JSON.parse(JSON.stringify(list));return true}};
  await t.run('restoreDevice()');
  assert.deepEqual(shown,[{id:'named',name:'Ball2-5F2',nickname:'',last:true},{id:'odd',name:'Ball2 · 1BB3',nickname:'',last:false}]);
  t.run("rememberBallName('odd','Ball2-39C');rememberBallName('odd','Unknown or Unsupported Device (x)')");
  t.ctx.odd=odd;assert.equal(t.run('ballLabel(odd)'),'Ball2-39C');
  t.data.set('ballz-player-stats-v1:ball:odd',JSON.stringify({nickname:'Red One'}));assert.equal(t.run('ballLabel(odd)'),'Red One');
  t.data.set('ballz-player-stats-v1:ball:odd',JSON.stringify({nickname:'',spin:4}));
  assert.equal(t.run("renameBall(odd,'  Big   Red ').name"),'Big Red');
  assert.deepEqual(JSON.parse(t.data.get('ballz-player-stats-v1:ball:odd')),{nickname:'Big Red',spin:4},'renaming keeps saved scores');
  assert.equal(t.run("renameBall(odd,'').name"),'Ball2-39C','a blank name restores the default');
  t.data.set('ballz-player-stats-v1:ball:a%2Fb%3D%3D',JSON.stringify({nickname:'Encoded'}));assert.equal(t.run("ballLabel({id:'a/b=='})"),'Encoded','real browser IDs are base64');
  t.data.set('ballz-ball-names-v1','broken');t.data.delete('ballz-player-stats-v1:ball:odd');assert.equal(t.run('ballLabel(odd)'),'Ball2 · 1BB3');
 }
 console.log('Bluetooth reconnect: saved-device matching, no unexpected chooser, cancel, switch, revoked permission, bounded retries, stalled native GATT calls, stream timeout, targeted advertisement discovery, automatic timed recovery without movement, cancel recovery, startup bytes and per-ball calibration all passed.');
})().catch(e=>{console.error(e);process.exitCode=1});

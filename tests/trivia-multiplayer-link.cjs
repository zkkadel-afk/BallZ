const assert=require('node:assert/strict');
const {create,SERVICE,COMMAND,DATA,EXTRA,STEPS}=require('../dist/trivia/multiplayer.js');
const calibration=require('../dist/calibration-profile.js');
class Target{
 constructor(){this.listeners=new Map();}
 addEventListener(k,f){if(!this.listeners.has(k))this.listeners.set(k,new Set());this.listeners.get(k).add(f);}
 removeEventListener(k,f){this.listeners.get(k)?.delete(f);}
 fire(k){for(const f of this.listeners.get(k)||[])f({target:this});}
}
class Characteristic extends Target{
 constructor(uuid){super();this.uuid=uuid;this.writes=[];this.started=false;}
 async startNotifications(){this.started=true;}
 async writeValueWithResponse(bytes){this.writes.push(Buffer.from(bytes).toString('hex'));}
 send(bytes){this.value=new DataView(Uint8Array.from(bytes).buffer);this.fire('characteristicvaluechanged');}
}
class Device extends Target{
 constructor(id){super();this.id=id;this.name='Ball2 '+id;this.chars=[COMMAND,DATA,EXTRA].map(u=>new Characteristic(u));this.disconnects=0;this.connects=0;this.gatt={connected:false,connect:async()=>{this.connects++;this.gatt.connected=true;return this.gatt;},getPrimaryService:async u=>{assert.equal(u,SERVICE);return {getCharacteristics:async()=>this.chars};},disconnect:()=>{this.disconnects++;this.gatt.connected=false;this.fire('gattserverdisconnected');}};}
 get data(){return this.chars[1];}
}
let primary={id:'one',ready:true};const first=new Device('one'),second=new Device('two');first.gatt.connected=true;
let chosen=first,time=0,events=[],samples=0,decoderCount=0,timeoutId=0,timers=new Map();
class Decoder{constructor(fn){this.fn=fn;decoderCount++;}feed(){for(let i=0;i<3;i++)this.fn([0,0,0],[0,0,-1028]);}}
const link=create({bluetooth:{requestDevice:async()=>chosen},primary:()=>primary,Decoder,calibration,now:()=>time,sleep:async()=>{},timer:fn=>{timers.set(++timeoutId,fn);return timeoutId;},untimer:id=>timers.delete(id),onChange:s=>events.push(s.phase),onSample:()=>samples++,calibrationSamples:3});
(async()=>{
 assert(!await link.connect(),'duplicate ball cannot connect as guest');assert.equal(first.disconnects,0);assert.equal(first.connects,0);
 chosen=second;assert(await link.connect());assert(second.chars[0].started&&second.chars[1].started);
 for(const [uuid,hex] of STEPS)assert(second.chars.find(c=>c.uuid===uuid).writes.includes(hex));
 assert.equal(link.snapshot().phase,'connecting');
 second.data.send([12,229,3]);second.data.send([0,0,0,12]);assert.equal(link.snapshot().phase,'ready');assert.equal(decoderCount,1);assert(samples>0);
 time=1600;assert.equal(link.snapshot().phase,'stale');assert(!link.snapshot().ready);
 second.data.send([1]);assert(link.snapshot().ready);
 second.gatt.disconnect();assert(!link.snapshot().ready);assert.equal(link.snapshot().id,'two');assert.equal(first.disconnects,0);
 assert(await link.connect({retry:true}));second.data.send([220,3,0,0,0]);assert(link.snapshot().ready);assert.equal(decoderCount,2);
 link.releaseForPrimary('one');assert(link.snapshot().ready);
 link.releaseForPrimary('two');assert(!link.snapshot().ready);assert.equal(second.data.listeners.get('characteristicvaluechanged').size,0);assert.equal(first.disconnects,0);
 primary={id:'one',ready:false};assert(!await link.connect());assert.equal(second.connects,2);
 async function fixture(stage='stream',always=false){
  const d=new Device('guest-'+stage),pending=new Map();let id=0,t=0,picks=0,late;
  const never=()=>new Promise(resolve=>{late=resolve});
  const g=d.gatt,connect=g.connect;
  g.connect=async()=>{if(stage==='bluetooth'&&(always||d.connects===0)){d.connects++;return never();}return connect();};
  const service=g.getPrimaryService;
  g.getPrimaryService=async u=>stage==='service'&&(always||d.connects===1)?never():service(u);
  for(const c of d.chars){
   const notify=c.startNotifications.bind(c),write=c.writeValueWithResponse.bind(c);
   c.startNotifications=async()=>stage==='notifications'&&(always||d.connects===1)?never():notify();
   c.writeValueWithResponse=async bytes=>stage==='startup'&&(always||d.connects===1)?never():write(bytes);
  }
  const transport=create({bluetooth:{requestDevice:async()=>{picks++;return d;}},primary:()=>({id:'primary',ready:true}),Decoder,calibration,calibrationSamples:3,now:()=>t,sleep:async()=>{},timer:(fn,ms)=>{pending.set(++id,{fn,at:t+ms});return id;},untimer:id=>pending.delete(id)});
  const flush=async()=>{for(let i=0;i<50;i++)await Promise.resolve();};
  const advance=async ms=>{const end=t+ms;while(true){const next=[...pending].sort((a,b)=>a[1].at-b[1].at).find(([,task])=>task.at<=end);if(!next)break;t=next[1].at;pending.delete(next[0]);next[1].fn();await flush();}t=end;await flush();};
  const start=transport.connect();await flush();
  return {d,transport,start,advance,flush,pending,get picks(){return picks;},resolveLate:()=>late?.(stage==='bluetooth'?g:undefined)};
 }
 for(const stage of ['bluetooth','service','notifications','startup','stream']){
  const f=await fixture(stage);assert.equal(f.transport.snapshot().stage,stage);
  await f.advance(10000);if(stage==='bluetooth'){assert.equal(f.transport.snapshot().phase,'connecting','a slow link is not cut off at ten seconds');await f.advance(5000);}
  assert.equal(f.transport.snapshot().phase,'reconnecting');
  assert.equal(f.d.disconnects,1,'cancel native work even when GATT has not opened: '+stage);
  await f.advance(400);assert.equal(f.d.connects,2);assert.equal(f.picks,1,'automatic retry never opens a second chooser');
  f.d.data.send([229,3,0,0,0]);assert(f.transport.snapshot().ready,stage);
  assert.equal(f.transport.snapshot().attempt,2);assert.equal(f.pending.size,0);
  f.resolveLate();await f.flush();assert(f.transport.snapshot().ready,'late old work cannot reset new session: '+stage);
  f.transport.disconnect();assert.equal(f.pending.size,0);
 }
 {
  const f=await fixture();await f.advance(20400);assert.equal(f.transport.snapshot().phase,'error');
  assert.equal(f.d.connects,2,'retries are bounded');assert.equal(f.pending.size,0);assert.match(f.transport.snapshot().detail,/no motion/);assert(!/wake/i.test(f.transport.snapshot().detail));
 }
 for(const stage of ['bluetooth','service','notifications','startup']){
  const f=await fixture(stage,true);await f.advance(stage==='bluetooth'?30400:20400);assert.equal(f.transport.snapshot().phase,'error');
  assert.match(f.transport.snapshot().detail,stage==='bluetooth'?/Could not link/:/setup stopped/);assert.equal(f.pending.size,0);f.transport.disconnect();
 }
 {
  const f=await fixture();f.d.data.send([12,34,56]);await f.advance(10400);f.d.data.send([12,34,56]);await f.advance(10000);
  assert.equal(f.transport.snapshot().phase,'error');assert.match(f.transport.snapshot().detail,/motion format/);assert.equal(f.transport.snapshot().acknowledged,8);
 }
 {
  const f=await fixture();const final=f.d.chars[0],write=final.writeValueWithResponse.bind(final);
  f.transport.disconnect();final.writeValueWithResponse=async bytes=>{await write(bytes);if(bytes[1]===3&&bytes[3]===4)f.d.data.send([229,3,0,0,0]);};
  await f.transport.connect();assert(f.transport.snapshot().ready);assert.equal(f.transport.snapshot().acknowledged,8,'final startup ACK is counted even if motion arrives first');f.transport.disconnect();
 }
 {
  const f=await fixture('bluetooth');f.transport.disconnect();assert.equal(f.d.disconnects,1);await f.advance(30000);assert.equal(f.d.connects,1);assert.equal(f.pending.size,0);
 }
 {
  const f=await fixture();await f.advance(10000);f.transport.disconnect();await f.advance(30000);assert.equal(f.d.connects,1,'Cancel prevents a queued retry');
 }
 // Quick "out of range" refusals are paced, not fatal within a second.
 async function refusing(count,{linked=true,watch=false}={}){
  const d=new Device('shy'),pending=new Map();let id=0,t=0,picks=0,ready=true,click=true,aborted=0;
  const connect=d.gatt.connect;
  d.gatt.connect=async()=>{if(d.connects<count){d.connects++;const e=Error('Bluetooth Device is no longer in range.');e.name='NetworkError';throw e;}return connect();};
  if(watch)d.watchAdvertisements=async({signal})=>signal.addEventListener('abort',()=>aborted++);
  const transport=create({bluetooth:{requestDevice:async()=>{picks++;return d;}},primary:()=>({id:'primary',ready,linked}),activated:()=>click,Decoder,calibration,calibrationSamples:3,now:()=>t,sleep:async()=>{},timer:(fn,ms)=>{pending.set(++id,{fn,at:t+ms});return id;},untimer:x=>pending.delete(x)});
  const flush=async()=>{for(let i=0;i<50;i++)await Promise.resolve();};
  const advance=async ms=>{const end=t+ms;while(true){const next=[...pending].sort((a,b)=>a[1].at-b[1].at).find(([,x])=>x.at<=end);if(!next)break;t=next[1].at;pending.delete(next[0]);next[1].fn();await flush();}t=end;await flush();};
  return {d,transport,advance,flush,pending,setReady:v=>ready=v,setClick:v=>click=v,get picks(){return picks;},get aborted(){return aborted;}};
 }
 {
  const f=await refusing(4);await f.transport.connect();await f.advance(1000);assert.equal(f.transport.snapshot().phase,'reconnecting');
  f.setReady(false); // ball 1 pauses for a moment while the radio is busy
  await f.advance(6000);assert.equal(f.d.connects,5);assert.equal(f.picks,1);
  f.d.data.send([229,3,0,0,0]);assert(f.transport.snapshot().phase==='ready');f.transport.disconnect();assert.equal(f.pending.size,0);
 }
 {
  const f=await refusing(7);await f.transport.connect();await f.advance(60000);assert.equal(f.transport.snapshot().phase,'error');assert.equal(f.d.connects,7,'refusals stay bounded');assert.equal(f.pending.size,0);
  assert.match(f.transport.snapshot().detail,/Could not link/);assert(!/other apps/.test(f.transport.snapshot().detail));
  assert.equal(f.transport.diagnostics().lastFailure.error,'NetworkError');
  await f.transport.connect({retry:true});assert.equal(f.picks,2,'a click after a failed link rescans in the chooser');f.transport.disconnect();
 }
 {
  const f=await refusing(7);await f.transport.connect();await f.advance(60000);f.setClick(false);
  await f.transport.connect({retry:true});assert.equal(f.picks,1,'a ball press reuses the authorized ball');f.transport.disconnect();
 }
 {
  const f=await refusing(3,{watch:true});await f.transport.connect();await f.advance(1400);assert.equal(f.d.connects,3);
  f.d.fire('advertisementreceived');await f.flush();assert.equal(f.d.connects,4,'hearing the ball links at once');assert.equal(f.aborted,3);
  f.transport.disconnect();assert.equal(f.pending.size,0);assert.equal(f.d.listeners.get('advertisementreceived').size,0);
 }
 {
  const f=await refusing(9,{linked:false});await f.transport.connect();f.setReady(false);await f.advance(400);assert.equal(f.transport.snapshot().phase,'disconnected','losing ball 1 stops ball 2');assert.equal(f.pending.size,0);
 }
 console.log('Guest link: independent calibration, freshness, identity, same-link and full-link recovery, bounded retries, cancellation at every startup stage and late-response isolation.');
})().catch(e=>{console.error(e);process.exitCode=1});

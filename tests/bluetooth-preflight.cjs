const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const {start}=require('../dist/console-controls/bluetooth-preflight.js');
function setup({saved='saved',devices=[],hidden=false}={}){
 let lookups=0,time=0,seq=0;const events=new Map(),docEvents=new Map(),timers=new Map();
 const win={navigator:{bluetooth:{getDevices:async()=>{lookups++;return devices;},requestDevice(){throw Error('No picker allowed');}}},localStorage:{getItem:()=>saved},performance:{now:()=>time},document:{hidden,addEventListener:(k,v)=>docEvents.set(k,v),removeEventListener:k=>docEvents.delete(k)},addEventListener:(k,v)=>events.set(k,v),removeEventListener:k=>events.delete(k),setTimeout:(fn,ms)=>{timers.set(++seq,{fn,ms});return seq;},clearTimeout:id=>timers.delete(id)};
 return {win,events,docEvents,timers,get lookups(){return lookups},tick(ms){time+=ms}};
}
function ball(id){let calls=0,disconnections=0,finish;const d={id,name:'Ball2 '+id,gatt:{connected:false,connect(){calls++;return new Promise(r=>finish=()=>{this.connected=true;r(this)});},disconnect(){disconnections++;this.connected=false}}};return {d,get calls(){return calls},get disconnections(){return disconnections},finish:()=>finish()};}
const flush=async()=>{for(let i=0;i<12;i++)await Promise.resolve()};
(async()=>{
 const b=ball('saved'),ctx=setup({devices:[b.d]});const p=start(ctx.win);
 await flush();assert.equal(ctx.lookups,1);assert.equal(b.calls,1,'GATT opens before engine loads');assert(p.available);
 ctx.tick(400);b.finish();await flush();
 const allowed=await p.permissions();assert.deepEqual(allowed.devices,[b.d]);
 assert.equal(p.permissions(),null,'permission lookup consumed only once');
 const result=await p.takeLink(b.d);assert.equal(result.gatt,b.d.gatt);assert.equal(b.calls,1,'engine reuses exact link');assert.equal(p.timing().gattConnected,400);p.cancel();assert.equal(b.disconnections,0,'claimed link owned by engine');
 for(const ids of [['saved','other'],['other'],[]]){
  const balls=ids.map(ball),c=setup({devices:balls.map(x=>x.d)}),p=start(c.win);await p.permissions();await flush();
  assert(balls.every(x=>x.calls===0),'no speculative connections with multiple or unrelated authorized balls');p.cancel();
 }
 assert.equal(start(setup({saved:null}).win),null);assert.equal(start(setup({hidden:true}).win),null);
 {
  const b=ball('saved'),c=setup({devices:[b.d]}),p=start(c.win);await flush();
  c.events.get('pagehide')();assert.equal(b.disconnections,1);b.finish();await flush();
  assert.equal(b.d.gatt.connected,false,'late native completion cancelled');assert.equal(p.takeLink(b.d),null);
 }
 {
  const b=ball('saved'),c=setup({devices:[b.d]}),p=start(c.win);await flush();
  p.cancel();assert.equal(p.takeLink(b.d),null);b.finish();await flush();
  assert.equal(b.d.gatt.connected,true,'engine-owned replacement link not disconnected by stale preflight');
 }
 {
  const b=ball('saved'),c=setup({devices:[b.d]}),p=start(c.win);await flush();const timer=[...c.timers.values()][0];assert.equal(timer.ms,8000);timer.fn();assert.equal(b.disconnections,1,'abandoned page preflight is bounded');
 }
 // Warm service discovery starts without waiting for the arcade or starting
 // notifications. The engine consumes the same promise, even mid-discovery.
 {
  const b=ball('saved'),c=setup({devices:[b.d]});let serviceCalls=0,characteristicCalls=0,settleService;
  const channels=[{uuid:'motion',startNotifications(){throw Error('Only the engine may subscribe')}}];
  b.d.gatt.getPrimaryService=uuid=>{serviceCalls++;assert.equal(uuid,'e4755024-39d9-40ce-b56b-9f1edb6eb6a0');return new Promise(r=>settleService=r)};
  const p=start(c.win);await flush();c.tick(250);b.finish();await flush();
  assert.equal(serviceCalls,1);const prior=p.takeLink(b.d);assert(prior);
  c.tick(100);settleService({getCharacteristics:async()=>{characteristicCalls++;return channels;}});await flush();
  const result=await prior;assert.deepEqual(result.characteristics,channels);assert.equal(characteristicCalls,1);assert.equal(b.calls,1);
  assert.equal(p.timing().serviceDiscovered,350);
 }
 // Cancelled speculation must not issue a new service operation even when a
 // late completion belongs to the next engine attempt.
 {
  const b=ball('saved'),c=setup({devices:[b.d]});let serviceCalls=0;
  b.d.gatt.getPrimaryService=()=>{serviceCalls++;throw Error('Must not discover after cancellation')};
  const p=start(c.win);await flush();p.cancel();p.takeLink(b.d);b.finish();await flush();
  assert.equal(serviceCalls,0);
 }
 console.log('Early Bluetooth: one permission query and one exact GATT link; no picker, multi-ball safety, hidden pages, cancellation, late completion, bounded speculation, timing passed.');
})().catch(e=>{console.error(e);process.exitCode=1});

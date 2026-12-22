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
 assert(await link.connect({retry:true}));second.data.send([229,3,0,0,0]);assert(link.snapshot().ready);assert.equal(decoderCount,2);
 link.releaseForPrimary('one');assert(link.snapshot().ready);
 link.releaseForPrimary('two');assert(!link.snapshot().ready);assert.equal(second.data.listeners.get('characteristicvaluechanged').size,0);assert.equal(first.disconnects,0);
 primary={id:'one',ready:false};assert(!await link.connect());assert.equal(second.connects,2);
 console.log('Guest link: duplicate rejection without touching primary; startup bytes, independent decoder, stream freshness, reconnect, listener cleanup and safe handover.');
})().catch(e=>{console.error(e);process.exitCode=1});

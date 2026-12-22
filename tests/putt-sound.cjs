// Offline Web Audio double. Optional PCM output uses the same source buffers, envelope
// targets and simulated shots as the preview. No browser compressor in this mix.
const assert=require('node:assert/strict'),fs=require('node:fs');
const G=require('../dist/golf-game'),T=require('../dist/golf-tour');
require('../dist/putt-sound');
const {rate,surface,rail}=PuttSound,events=[],out=[];
let live=[];
const param=()=>({value:0,setTargetAtTime(v,t,s){this.target=v;this.k=1-Math.exp(-1/(s*rate))},
 step(){if(this.k)this.value+=(this.target-this.value)*this.k;return this.value}});
const ctx={currentTime:0,createGain:()=>({gain:param(),connect(){},disconnect(){}}),
 createBuffer(_,len){let a=new Float32Array(len);return {getChannelData:()=>a,length:len}},
 createBufferSource:()=>({playbackRate:param(),pos:0,connect(g){this.g=g},disconnect(){},
 start(t){this.t=t;live.push(this);events.push({t,len:this.buffer.length,loop:this.loop})},stop(t){this.end=t}})};
const audio={ctx,scene:'play',fxBus:{},gain(g,v,s){g.gain.setTargetAtTime(v,ctx.currentTime,s)}};
const play=PuttSound.create(audio);
function frame(){
 const end=Math.round((ctx.currentTime+1/24)*rate);
 while(out.length<end){
   let v=0;
   for(const s of live){
     if(out.length/rate<s.t)continue;
     const data=s.buffer.getChannelData(0);
     if(s.loop)s.pos%=data.length;
     if(s.end<=out.length/rate||s.pos>=data.length){s.done=true;continue}
     const i=Math.floor(s.pos),f=s.pos-i;
     v+=s.g.gain.step()*(data[i]*(1-f)+(data[i+1]||0)*f);
     s.pos+=s.playbackRate.step();
   }
   out.push(v);
 }
 live=live.filter(s=>!s.done);
 ctx.currentTime+=1/24;
}
const cheers=()=>events.filter(e=>e.len===Math.round(2.05*rate));
for(const count of [2,1]){
 const c=T.hole(0,0,'club'),b=G.newBall(c);
 if(count===2){b.x=c.cup.x-40;b.y=c.cup.y}
 const angle=Math.atan2(c.cup.y-b.y,c.cup.x-b.x),power=count===1?83:Math.round(G.suggestedPower(40));
 play('idle',c,b);G.putt(b,angle,power);play('strike',c,b);
 let result;
 for(let i=0;i<300;i++){
   const {banks,_lip:lip,vx,vy}=b;result=G.tick(b,c,1/24);
   const before=JSON.stringify(b);
   play('tick',c,b,{result,shots:count,incoming:Math.hypot(vx,vy),banks,lip,vx,vy});
   assert.equal(JSON.stringify(b),before);
   if(result==='hole'){assert.equal(cheers().length,count===1?1:0);if(count===1)assert(Math.abs(cheers()[0].t-ctx.currentTime-.225)<1e-5);break}
   frame();
 }
 assert.equal(result,'hole');play('off');frame();
}
assert.equal(cheers().length,1);
assert(out.every(Number.isFinite));
if(process.argv[2])fs.writeFileSync(process.argv[2],Buffer.from(new Float32Array(out).buffer));
const c=T.hole(0,2,'club'),b=G.newBall(c);
assert.equal(surface(c,{x:c.bridge.x,y:c.bridge.y}),'wood');assert.equal(surface(c,b),'grass');assert.equal(surface(c,{...b,_ride:{p:{}}}),null);
assert.equal(rail(c,b),'stone');assert.equal(rail({...c,theme:'night'},b),'metal');
assert.equal(rail(T.hole(3,0,'club'),b),'timber');
const hit={result:'hole',shots:1,incoming:100,banks:0,vx:100,vy:0};
audio.muted=true;const n=events.length;play('tick',c,b,hit);assert.equal(events.length,n);
audio.muted=false;play('tick',c,{...b,_lip:{}},{...hit,result:'roll'});
play('tick',c,{...b,rim:true},{...hit,result:'stop',lip:{}});
assert.equal(cheers().length,1);
play('off');assert(live.every(s=>s.end<=ctx.currentTime+.041));
const portal=T.hole(0,6,'club'),bp=G.newBall(portal);
play('idle',portal,bp);
const beforeRoute=events.length;
play('tick',portal,{...bp,vx:140,_ride:{p:{}}},{result:'roll',incoming:140,vx:140,vy:0,banks:0});
assert.equal(events.length,beforeRoute+1,'tube arrival is audible exactly once');
play('tick',portal,{...bp,vx:140,_ride:{p:{}}},{result:'roll',incoming:140,vx:140,vy:0,banks:0,ride:{}});
assert.equal(events.length,beforeRoute+1);
play('tick',portal,{...bp,vx:140,routeFeature:'Wishing well'},{result:'roll',incoming:140,vx:140,vy:0,banks:0,ride:{}});
assert.equal(events.length,beforeRoute+2,'exit is audible exactly once');
play('tick',portal,{...bp,vx:140,routeFeature:'Wishing well'},{result:'roll',incoming:140,vx:140,vy:0,banks:0,route:'Wishing well'});
assert.equal(events.length,beforeRoute+2);play('off');

// New foley follows actual play events. No raw sensor input.
const close=T.hole(0,0,'club'),nearBall=G.newBall(close);
play('idle',close,nearBall);const beforeNear=events.length;
play('near',close,nearBall);assert.equal(events.length,beforeNear+1);
play('idle',close,nearBall);assert.equal(events.length,beforeNear+1);
const jump=T.hole(0,13,'club'),bj=G.newBall(jump);play('idle',jump,bj);
const beforeJump=events.length;
play('tick',jump,{...bj,vx:170,_ride:{jump:true}},{result:'roll',incoming:170,vx:170,vy:0,banks:0});
assert.equal(events.length,beforeJump+1);
play('tick',jump,{...bj,vx:170,_ride:{jump:true}},{result:'roll',incoming:170,vx:170,vy:0,banks:0,ride:{jump:true}});
assert.equal(events.length,beforeJump+1);play('off');
console.log('Ace delay, non-ace, near-miss, jump, lip-out, mute, shutdown, surface and rail checks passed.');

// Presentation-only Clover Hills feature ambience and end-of-hole lens.
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const G=require('../dist/golf-game'),T=require('../dist/golf-tour');require('../dist/tour-art');require('../dist/putt-sound');
const S=PuttSound, keys=new Set(), identities=new Set();
for(let h=0;h<18;h++){
 const c=T.hole(0,h,'club'),profile=S.placeProfile(c);
 assert(profile&&profile.hole===h+1&&profile.volume>0&&profile.volume<=.056,c.name);
 assert(Number.isFinite(profile.x)&&Number.isFinite(profile.y));
 keys.add(profile.key);identities.add(JSON.stringify(profile));
 const near=S.placeMix(profile,{x:profile.x,y:profile.y}),far=S.placeMix(profile,{x:profile.x-560,y:profile.y});
 assert(near.gain<=profile.volume&&far.gain<near.gain*.3);
 for(const dir of [0,Math.PI/2,Math.PI,3*Math.PI/2]){
  const b={x:profile.x-75,y:profile.y-100},mix=S.placeMix(profile,b,dir),opposite=S.placeMix(profile,b,dir+Math.PI);
  assert(Math.abs(mix.pan)<=.65&&Math.abs(mix.pan+opposite.pan)<1e-8);
 }
}
assert.equal(identities.size,18);
assert.equal(keys.size,6);
for(const key of keys){
 const a=S.sample(key);assert.equal(a.length,8*S.rate);assert.equal(a[0],0);assert(Math.abs(a.at(-1))<.015,key+' loud loop seam');
 assert(a.every(v=>Number.isFinite(v)&&Math.abs(v)<=.90001));
 const rms=Math.sqrt(a.reduce((t,v)=>t+v*v,0)/a.length);
 assert(rms>.015&&rms<.5,key+' rms '+rms);
}
for(let i=1;i<5;i++)for(let h=0;h<18;h++){const p=S.placeProfile(T.hole(i,h,'club'));assert(p&&p.hole===h+1&&p.volume<=.056);const a=S.sample(p.key);assert(a.every(Number.isFinite));}
let starts=0,stops=0,pans=0,active=0,targets=[];
const param=()=>({value:0,setTargetAtTime(v){this.value=v;targets.push(v)}});
const ac={currentTime:0,createGain:()=>({gain:param(),connect(){},disconnect(){}}),
 createBuffer(_,len){return {getChannelData:()=>new Float32Array(len)}},
 createBufferSource:()=>({playbackRate:param(),connect(){},disconnect(){},start(){starts++;active++},stop(){stops++;active--;this.onended?.()}}),
 createStereoPanner(){pans++;return {pan:param(),connect(){},disconnect(){}}}};
const audio={ctx:ac,scene:'play',fxBus:{},gain(g,v){g.gain.value=v}};
const play=S.create(audio);
for(let h=0;h<18;h++){
 const c=T.hole(0,h,'club'),b=G.newBall(c),pre=JSON.stringify(b);
 play('idle',c,b,{angle:0});assert.equal(active,5);const count=starts;
 for(let i=1;i<=50;i++){ac.currentTime+=.03;play('idle',c,b,{angle:i*.07});}
 assert.equal(starts,count);assert.equal(JSON.stringify(b),pre);assert(targets.every(v=>Number.isFinite(v)&&Math.abs(v)<=.65));
}
assert.equal(pans,18);audio.muted=true;play('idle',T.hole(0,0,'club'),{});assert.equal(active,0);
assert.equal(starts,stops);

const ctx=vm.createContext({window:{devicePixelRatio:1},matchMedia:()=>({matches:false})});
const end='this.up=norm(cross(this.right,this.dir));';
vm.runInContext(fs.readFileSync('dist/golf-world.js','utf8').replace(end,end+'return true;'),ctx);
vm.runInContext(fs.readFileSync('dist/putt-camera.js','utf8'),ctx);
const C=ctx.PuttCamera,dot=(a,b)=>a.reduce((s,v,k)=>s+v*b[k],0);
let count=0,minY=1,maxY=-1,flagTop=0;
for(let h=0;h<18;h++){
 const c=T.hole(0,h,'club'),p=G.newBall(c);
 p.x=c.cup.x;p.y=c.cup.y;p.vx=p.vy=0;
 if(c.surface){p.station=c.surface.pin;p.h=c.surface.point(c.surface.pin,0).h;}else p.h=c.height(c.cup.x);
 delete p.upper;delete p.fall;
 const before=JSON.stringify(p);
 for(let i=0;i<8;i++)for(const [width,height] of [[390,844],[1920,1080],[844,390]]){
  const angle=i*Math.PI/4;
  const w=Object.assign(Object.create(ctx.BallZGolfWorld.World.prototype),{course:c,last:0,gl:{viewport(){}},canvas:{getBoundingClientRect:()=>({width,height})}});
  for(let k=0;k<100;k++)assert(w.draw(c,p,{angle,eyesUp:true,holed:k>0,aim:k===0,camera:'pov',snap:k===0},10+k*16.67));
  const y=(c.surface?.point(c.surface.pin,0).h??c.height(c.cup.x))*.037;
  const project=(lift)=>{const v=[(c.cup.x-320)*.037-w.eye[0],y+lift-w.eye[1],(c.cup.y-210)*.037-w.eye[2]],z=dot(v,w.dir),f=Math.tan(w.fov/2);return [dot(v,w.right)/(z*f*w.aspect),dot(v,w.up)/(z*f)];};
  const cup=project(.02),flag=project(1.99);
  assert(cup.every(Number.isFinite)&&flag.every(Number.isFinite),c.name);
  assert(Math.abs(cup[0])<.55&&cup[1]>-.02&&cup[1]<.65,c.name+' cup not framed '+JSON.stringify(cup));
  assert(Math.abs(flag[0])<.85&&flag[1]<1,c.name+' flag clipped '+JSON.stringify(flag));
  minY=Math.min(minY,cup[1]);maxY=Math.max(maxY,cup[1]);flagTop=Math.max(flagTop,flag[1]);
  assert.equal(JSON.stringify(p),before);
  count++;
 }
}
const c=T.hole(0,0,'club'),w={angle:0};
assert.equal(C.cupFinish(w,c,{eyesUp:true,holed:true},.15,0,1.78),null);
assert.equal(C.cupFinish(w,c,{eyesUp:true,holed:true,paused:true},10,0,1.78),null);
ctx.matchMedia=()=>({matches:true});
assert.equal(C.cupFinish(w,c,{eyesUp:true,holed:true},10,0,1.78),null);
console.log('18 landmark sound profiles (6 distinct original beds), stereo and mono compatibility, fade/mute lifecycle; '+count+' finish camera compositions across three aspect ratios. Cup NDC y '+minY.toFixed(2)+'–'+maxY.toFixed(2)+', flag top '+flagTop.toFixed(2)+'.');

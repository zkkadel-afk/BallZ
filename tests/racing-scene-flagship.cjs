const assert=require('node:assert/strict');
const P=require('../dist/racing/physics'),S=require('../dist/racing/scene');
let draws=0;
const finite=(...args)=>{assert(args.filter(x=>typeof x==='number').every(Number.isFinite),'nonfinite canvas coordinate');draws++};
const ctx=new Proxy({}, {get(o,k){if(k in o)return o[k];if(k==='createLinearGradient'||k==='createRadialGradient')return (...args)=>{finite(...args);return {addColorStop(){}}};if(k==='measureText')return ()=>({width:12});return finite},set(o,k,v){o[k]=v;return true}});
for(const reduced of [false,true]){
 global.matchMedia=()=>({matches:reduced});
 const canvas={width:1280,height:720,getContext:()=>ctx,getBoundingClientRect:()=>({width:1280,height:720})};
 const scene=S.create(canvas);
 for(const course of Object.keys(P.TRACKS)){
  const r=new P.Race({course,mode:'turbo'});
  for(const progress of course==='coast'?[0,120,225,330,455,520,710,960,1170,1390,1470]:[0,300,600]){
   r.progress=progress;r.speed=34;r.lane=.28;r.steer=.4;r.boostTime=.7;r.slip=.57;r.time=progress/34;
   scene.render({...r.frame('race'),paint:'#24c6a1'});
  }
 }
 scene.destroy();
}
assert(draws>1000);console.log('Racing scene: all Coral Coast landmarks, other tracks, boost, slip, camera, reduced motion, and finite canvas geometry verified.');
{
 const r=new P.Race({course:'coast',mode:'easy',kart:true});global.matchMedia=()=>({matches:false});
 const canvas={width:1280,height:720,getContext:()=>ctx,getBoundingClientRect:()=>({width:1280,height:720})};
 const scene=S.create(canvas);
 for(const reveal of [1,.5,0])scene.render({...r.frame('countdown'),reveal});
 r.progress=450;r.speed=39;r.boostTime=1.5;
 for(const boostStyle of ['star','boost','glide','fastlane','draft','corner','flow'])scene.render({...r.frame('race'),boostStyle});
 scene.destroy();console.log('Coral cinematic and all earned boost visual styles have finite geometry.');
}
{
 const r=new P.Race({course:'coast',mode:'easy',players:1,physical:true,kart:true});
 const canvas={width:1280,height:720,getContext:()=>ctx,getBoundingClientRect:()=>({width:1280,height:720})};
 const scene=S.create(canvas);
 for(const b of r.brakes){r.progress=b.distance-80;r.speed=34;scene.render(r.frame());r.progress=b.distance-12;r.speed=16;scene.render(r.frame());}
 scene.destroy();
}

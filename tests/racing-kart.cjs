const assert=require('node:assert/strict'),P=require('../dist/racing/physics.js');
const newRace=(course='coast',mode='easy')=>new P.Race({course,mode,kart:true});
const run=(r,seconds,steer=0,throttle=0)=>{const e=[];for(let i=0;i<seconds*120;i++){r.step(1/120,steer,throttle);e.push(...r.drain())}return e};
const old=new P.Race({course:'coast'}),kart=newRace(),quick=newRace();run(old,.01);run(quick,.1,.45);run(kart,.8,.45);
assert(kart.yaw>0&&kart.lane>.2&&kart.lane<.6,'the wheel turns the kart nose and it travels where it points');
assert(quick.lane<kart.lane*.2,'turning builds up smoothly instead of strafing sideways');
assert.equal(new P.Race({course:'coast',kart:true},old.save()).kart,false,'old saves retain old rules');
for(const [kind,type] of [['glide','glide'],['fastlane','fastlane']]){
 const r=newRace(),p=r.track.pads.find(p=>p.kind===kind);r.progress=p.distance-1;r.lane=p.lane;r.speed=30;
 const e=run(r,.1);assert(e.some(e=>e.type===type));assert(r.boost>.8);assert(kind==='glide'?r.hop>0:r.burstTime>0);
 const resumed=new P.Race({course:'coast',kart:true},r.save());assert.equal(resumed.hop,r.hop);assert.equal(resumed.burstTime,r.burstTime);
}
const d=newRace();d.progress=40;d.speed=28;d.rivals.forEach((r,i)=>{r.progress=60+i*80;r.speed=29;r.lane=0;r.target=28});let events=run(d,1.8);assert(events.some(e=>e.type==='draft'),'draft rewards close trailing');assert(d.draftCooldown>0);
const f=newRace('alpine');f.progress=120;f.speed=29;f.lane=f.track.curve(160)*.55;events=run(f,1.4);assert(events.some(e=>e.type==='flow'),'steady inside corner rewards boost');assert(f.flowLocked);
console.log('Kart rules: forgiving input, legacy resume, automatic draft, glide and fast-lane boosts, and corner flow verified.');
const close=(r,skill)=>{
 while(!r.done){
  const g=r.nextMarker,curve=r.track.curve(r.progress+24),target=g&&g.distance-r.progress<100?g.lane:curve*.5;
  r.step(1/60,Math.max(-1,Math.min(1,(target-r.lane)*1.8+curve*.17-r.lateral*.4))*skill,0);
 }
 return r;
};
for(const mode of ['easy','turbo']){
 const r=close(newRace('coast',mode),1),margin=r.progress-Math.max(...r.rivals.map(x=>x.progress));
 assert.equal(r.position,1);assert(margin>=0&&margin<50,'skilled race has a tighter but beatable fixed rival');console.log('Close finish',mode,Math.round(margin),'m');
 const start=newRace('coast',mode),old=start.save();delete old.coastChallenge;
 assert(!new P.Race({course:'coast',mode,kart:true},old).coastChallenge,'old save retains prior rival pace');
 assert(!newRace('alpine',mode).coastChallenge);
}

for(const throttle of [undefined,0]){
 const neutral=newRace('metro','turbo');
 for(let i=0;!neutral.done&&i<120*90;i++)neutral.step(1/120,0,throttle);
 assert(neutral.done&&neutral.position>1,'Metro Turbo must not award first place to neutral input');
}
assert.equal(close(newRace('metro','turbo'),1).position,1,'guided Metro Turbo remains beatable');
const metro=newRace('metro','turbo'),checkpoint=metro.save(),base=P.MODES.turbo.ai[2];
assert.equal(metro.rivals[2].target,base+2.5);
assert.equal(new P.Race({course:'metro',mode:'turbo',kart:true},checkpoint).rivals[2].target,base+2.5);
checkpoint.rivals[2].target=base;
assert.equal(new P.Race({course:'metro',mode:'turbo',kart:true},checkpoint).rivals[2].target,base);
assert.equal(newRace('metro','easy').rivals[2].target,P.MODES.easy.ai[2]);
assert.equal(newRace('alpine','turbo').rivals[2].target,base);
assert.equal(new P.Race({course:'metro',mode:'turbo'}).rivals[2].target,base);
console.log('Metro Turbo neutral input cannot win, guided play can, and original checkpoint pace/other modes stay intact.');

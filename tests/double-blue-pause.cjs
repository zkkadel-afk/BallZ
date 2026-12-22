/* Shared gameplay pause regression. Synthetic 800Hz streams, not a physical Ball2 test. */
const assert=require('node:assert/strict');
const {ImpactDetector:Impact,ShakeDetector:Shake}=require('../dist/motion-events.js');
const M=require('../dist/console-controls/motion-menu-core.js');
const {MotionInput}=require('../dist/internet-engine.js');
const G=9.81,dt=1/800,up=[0,0,1],rest=[0,0,G],zero=[0,0,0];
function setup(kind='dial'){
 const input=new MotionInput({Impact,Shake,menuShake:true,gameplayPause:kind!=='nav'});
 const nav=kind==='button'||kind==='nav'?new M.ButtonNavigation(input,Shake):null;
 if(nav){nav.setGameplayPause(kind==='button');nav.start()}else input.start();
 let e=[];
 function feed(sec,a=rest,g=zero){for(let i=0;i<Math.round(sec/dt);i++){
  let t=i*dt,v=typeof a==='function'?a(t):a,rate=typeof g==='function'?g(t):g;
  if(nav){nav.push(v,rate,dt,up);const x=nav.frame();if(x.action)e.push(x.action)}else{input.push(v,rate,dt);for(const x of input.drain().events)e.push(x.type==='tap'?x.color:x.type)}
 }}
 function tap(color='blue',gap=.13,force=4){const v=[...rest];v[color==='groove'?2:1]+=(color==='blue'?-1:1)*force*G;feed(.008,v);feed(gap)}
 return {input,nav,feed,tap,e};
}
for(const mode of ['dial','button']){
 const pause=mode==='dial'?'pause':'menu',blue=mode==='dial'?'blue':'right',red=mode==='dial'?'red':'left',green=mode==='dial'?'groove':'select';
 {const t=setup(mode);t.feed(.5);t.tap('blue',.15);assert.deepEqual(t.e,[],'first blue is held until pair window resolves');t.feed(.5);assert.deepEqual(t.e,[blue],'single blue retains its action');}
 {const t=setup(mode);t.feed(.5);t.tap('blue',.13);t.tap('blue',.5);assert.deepEqual(t.e,[pause],'double blue never delivers an answer, stroke or two moves');t.feed(.5);assert.deepEqual(t.e,[pause]);}
 {const t=setup(mode);t.feed(.5);t.tap('blue',.25);t.tap('blue',.6);assert.deepEqual(t.e,[pause],'slower intentional double tap also pauses');}
 {const t=setup(mode);t.feed(.5);t.tap('red',.8);t.tap('groove',.6);assert.deepEqual(t.e,[red,green],'red and green normal');}
 {const t=setup(mode);t.feed(.5);t.feed(.7,x=>[0,0,G+.8*G*Math.sin(x*2*Math.PI*5)]);t.feed(.6);assert(!t.e.includes(pause),'shake cannot pause');}
 {const t=setup(mode);t.feed(.5);t.tap('blue',.045);t.feed(.11,rest,[0,0,4]);t.tap('blue',.6);assert(!t.e.includes(pause),'rotation breaks a pair');}
 {const t=setup(mode);t.feed(.5);t.tap('blue',.045);t.feed(.16,[0,0,0]);t.feed(.5);assert(!t.e.includes(pause),'airborne ball cannot pause');}
}
{const t=setup('nav');t.feed(.5);t.tap();t.tap('blue',.6);assert.deepEqual(t.e,['right','right'],'menu retains rapid blue browsing');}
console.log('Universal blue-pause arbitration: two taps pause without side effects, single blue remains, red/green and menu browsing unchanged, no shake/rotation/flight pause.');

for(const mode of ['dial','button']){
 const pause=mode==='dial'?'pause':'menu';
 // A real held-ball tap may be soft, angled, and include a tiny gyro spike.
 const t=setup(mode);t.feed(.35);t.feed(.22,rest,[0,1.2,0]);
 const oblique=[1.68*G,-.80*G,G];
 t.feed(.009,oblique,[0,3.5,0]);t.feed(.43);t.feed(.009,oblique,[0,3.5,0]);t.feed(.62);
 assert.deepEqual(t.e,[pause],'soft oblique slower double tap pauses without a gameplay action');
 const mixed=setup(mode);mixed.feed(.3);mixed.tap('blue',.1);mixed.tap('red',.1);mixed.tap('blue',.6);
 assert(!mixed.e.includes(pause),'alternating impacts do not pause');
 const bounce=setup(mode);bounce.feed(.3);bounce.tap('blue',.025);bounce.tap('blue',.6);
 assert(!bounce.e.includes(pause),'recoil after one tap is not a double');
}
console.log('Soft oblique taps, a comfortable cadence, tap recoil and mixed impacts verified.');

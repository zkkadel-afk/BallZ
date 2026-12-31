/* Synthetic calibrated streams, plus the existing detector's real API.
 * These validate gating and mappings, not live hardware reliability. */
const assert=require('node:assert/strict');
const Controls=require('../dist/bowling/controls.js');
const dt=1/800,zero=[0,0,0],blue=[1,0,0,0];
const rot=(axis,angle)=>{const a=[Math.cos(angle/2),0,0,0];a[axis+1]=Math.sin(angle/2);return a;};
const mul=([a,b,c,d],[w,x,y,z])=>[a*w-b*x-c*y-d*z,a*x+b*w+c*z-d*y,a*y-b*z+c*w+d*x,a*z+b*y-c*x+d*w];
const base=rot(2,Math.PI/2);
const pose=(heading=0,tilt=0,roll=0)=>mul(mul(mul(rot(1,-heading),rot(2,tilt)),base),rot(1,roll));
const grav=([w,x,y,z])=>[2*(x*y+w*z),1-2*(x*x+z*z),2*(y*z-w*x)].map(v=>v*9.81);
function setup(mode,space='compact'){
 let clock=1000;const launch=[],actions=[],aim=[],power=[],status=[],diagnostics=[];
 const c=new Controls({onAim:v=>aim.push(v),onPower:v=>power.push(v),onLaunch:r=>launch.push(r),onAction:a=>actions.push(a),onMenu:()=>actions.push('menu'),onStatus:s=>status.push(s),onDiagnostic:e=>diagnostics.push(e)},{now:()=>clock}).configure(mode,{space});
 function feed(sec,g=zero,q=mode==='roll'?base:blue,a=null){
  for(let n=0;n<Math.round(sec/dt);n++){
   const t=n*dt,p=typeof q==='function'?q(t):q,gy=typeof g==='function'?g(t):g,acc=typeof a==='function'?a(t):a||grav(p);clock+=dt*1000;c.sample(acc,gy,p,dt);
  }
 }
 function tap(color){const a=[0,9.81,0]; if(color==='green')a[0]+=28;else a[1]+=(color==='red'?1:-1)*32;feed(.007,zero,blue,a);feed(.76,zero,blue);}
 return {c,launch,actions,aim,power,status,feed,tap,diagnostics,jump:ms=>{clock+=ms;return c.health(clock)},clock:()=>clock};
}
function roll(speed,space='compact'){
 const x=setup('roll',space);x.c.startShot(0);x.feed(.40);assert.equal(x.c.roll.state,'ready');
 x.feed(.42,zero,pose(0,-.22));assert(x.c.aim>.006,'red-down lean steers right');assert.equal(x.launch.length,0);
 x.feed(.42,zero,pose(0,.22));assert(x.c.aim<-.006,'blue-down lean steers left');assert.equal(x.launch.length,0);
 const aimed=x.c.aim;
 x.feed(.27,[0,speed,0],t=>pose(.02,.22,t*speed));assert.equal(x.launch.length,1);assert.equal(x.launch[0].angle,aimed);assert.equal(x.launch[0].hook,0);
 return x;
}
const soft=roll(2),med=roll(7),hard=roll(12.5),open=roll(7,'open');
assert(soft.launch[0].power<med.launch[0].power&&med.launch[0].power<hard.launch[0].power);assert(hard.launch[0].power===100);assert(open.launch[0].power<med.launch[0].power,'compact motion needs less physical speed than open');
// Explicit next-shot call alone is insufficient: backwards roll, a soft
// stop and a stationary floor ball cannot silently arm the next throw.
med.c.startShot();med.feed(.6,[0,-6,0]);med.feed(.8);med.feed(.3,[0,-5,0]);med.feed(.5);assert.equal(med.launch.length,1);assert.equal(med.c.state,'retrieving');
med.feed(.45,zero,blue);assert.equal(med.c.state,'roll','blue-up settled hold proves pickup');med.feed(.45);assert.equal(med.c.roll.state,'ready');med.feed(.27,[0,6,0],t=>pose(0,0,t*6));assert.equal(med.launch.length,2);
med.feed(.4,zero,blue);med.feed(.5);med.feed(.35,[0,10,0]);assert.equal(med.launch.length,2,'even complete pickup/placement cannot auto-arm a new turn');
// Invalid packet gaps, a drop, a pickup impact, and a tiny spin are not roll releases.
for(const action of [x=>x.feed(.13,zero,base,[0,0,0]),x=>x.feed(.002,[0,7,0],base,[0,45,0]),x=>{x.feed(.025,[0,7,0]);x.feed(.1)},x=>{x.feed(.04,[0,7,0]);x.c.sample([NaN,0,0],zero,base,dt);x.feed(.12,[0,7,0]);},x=>{x.feed(.05,[0,7,0]);x.c.lastSample=-100000;x.feed(.2,[0,7,0]);}]){
 const x=setup('roll');x.c.startShot();x.feed(.4);action(x);assert.equal(x.launch.length,0);
}
// Stop from route exit or pause suppresses motion; resume must settle afresh.
{const x=setup('roll');x.c.startShot();x.feed(.4);x.c.stop();x.feed(.6,[0,10,0]);assert.equal(x.launch.length,0);x.c.startShot();x.feed(.24,[0,10,0]);assert.equal(x.launch.length,0);}
// Twist: only the shared blue-up settled dial can select the two-stage shot.
{const x=setup('twist');x.c.startShot();x.feed(.37);assert(x.c.motion.enabled);x.feed(.27,[0,-2,0]);assert(x.c.aim>.012&&x.c.aim<.025,'fine handheld aim, less than the lane edge after a small twist');x.feed(.4);x.tap('green');assert.equal(x.c.stage,'power');x.feed(.25,[0,-2,0]);assert.equal(x.launch.length,0);x.feed(.4);x.feed(.30,[0,-2,0]);assert(x.c.power>65);x.feed(.45);x.tap('green');assert.equal(x.launch.length,1);x.tap('green');assert.equal(x.launch.length,1);}
// Toss: dial lock precedes a gentle, measured upward impulse and confirmed
// low-g release. Catch and pickup are excluded from the power calculation.
function toss(strength){const x=setup('toss');x.c.startShot();x.feed(.38);x.tap('green');assert.equal(x.c.state,'toss');x.feed(.25);x.feed(.13,zero,blue,[0,9.81+strength,0]);x.feed(.052,zero,blue,[0,0,0]);assert.equal(x.launch.length,1);return x;}
const t1=toss(4.3),t2=toss(9);assert(t1.launch[0].power<t2.launch[0].power);
t2.c.startShot();t2.feed(.16,zero,blue,[0,0,0]);t2.feed(.01,zero,blue,[0,35,0]);assert.equal(t2.c.state,'retrieving');t2.feed(.35);assert.equal(t2.c.state,'dial');assert.equal(t2.launch.length,1);
{const x=setup('toss');x.c.startShot();x.feed(.39);x.tap('green');x.feed(.22);x.feed(.20,zero,blue,[0,0,0]);x.feed(.015,zero,blue,[0,35,0]);assert.equal(x.launch.length,0,'fall and catch cannot count');}
// Existing menu gestures are routed once during an exclusive Bowling nav session.
{const x=setup('twist');x.c.navigation();x.feed(.35);x.tap('red');x.tap('blue');x.tap('green');assert.deepEqual(x.actions,['right','left','select']);assert.equal(x.launch.length,0);x.c.stop();x.tap('green');assert.deepEqual(x.actions,['right','left','select']);}
console.log('Bowling motion: compact/open roll power, bounded tilt aim, explicit one-shot arming, pickup and catch guards, invalid/stale/impact rejection, seated twist, toss and exclusive Ball2 menu navigation passed (synthetic).');

// Bowling's 18 m lane calls for milliradian steering rather than golf's
// large compass turn. A small lean moves a pocket-width; a deliberately
// large combined tilt/swivel can still aim at a gutter, then recenter.
{
 const x=setup('roll');x.c.startShot();x.feed(.4);
 x.feed(.24,zero,pose(0,-.105));assert(x.c.aim>.002&&x.c.aim<.005,'subtle tilt is usable promptly');
 x.feed(.36,zero,pose(0,-.26));assert(x.c.aim>.008&&x.c.aim<.014,'moderate lean stays in the lane');
 x.feed(1.3,zero,pose(1.8,-.65));assert(x.c.aim>.038&&x.c.aim<=Controls.MAX_AIM,'large deliberate gesture reaches the gutter');
 x.feed(1.40);assert(Math.abs(x.c.aim)<.002,'clipped aiming never shifts physical neutral');
 x.feed(1.1,zero,pose(1.8,-.65));assert(x.c.aim>=.038);
 const a=x.c.aim;x.feed(.275,[0,8,0],t=>pose(1.8,-.65,t*8));assert.equal(x.launch.length,1);assert.equal(x.launch[0].angle,a,'launch freezes precisely the capped aim');
}
// Both directions, including a long measured swivel past the shared
// circular classifier's pi boundary, never flip suddenly to the other gutter.
for(const sign of [-1,1]){
 const x=setup('roll');x.c.startShot();x.feed(.40);
 for(let i=1;i<=24;i++){x.feed(.40,zero,pose(sign*i*.4));assert(sign*x.c.aim>=-.0002,'continuous swivel must not suddenly reverse');assert(Math.abs(x.c.aim)<=Controls.MAX_AIM);}
 for(let i=23;i>=0;i--)x.feed(.40,zero,pose(sign*i*.4));x.feed(1.2);assert(Math.abs(x.c.aim)<.0015,'reverse swivel restores original aim');
 assert.equal(x.launch.length,0);
}
// A gradual pole-pinch can leave the green groove horizontal throughout
// pickup: still floor -> measured upward lift -> braking -> held calm.
// This is conservative evidence, not a sensor claim of floor contact.
const upAt=force=>grav(base).map(v=>v*force/9.81);
function recoverFromRoll(){const x=setup('roll');x.c.startShot();x.feed(.4);x.feed(.27,[0,6,0],t=>pose(0,0,t*6));assert.equal(x.launch.length,1);x.c.startShot();x.feed(.3);assert.equal(x.c.state,'retrieving');return x;}
{
 const x=recoverFromRoll();x.feed(.10,zero,base,upAt(11.5));x.feed(.075,zero,base,upAt(8.4));x.feed(.25);assert.equal(x.c.state,'roll','pinch lift and hold can recover without turning blue up');assert.equal(x.c.roll.state,'place','pickup does not bypass fresh floor placement');
 x.feed(.20);x.feed(.3,[0,7,0],t=>pose(0,0,t*7));assert.equal(x.launch.length,1,'immediate carry/placement motion never bowls');
 x.feed(.40);x.feed(.27,[0,6,0],t=>pose(0,0,t*6));assert.equal(x.launch.length,2);
}
for(const action of [
 x=>{x.feed(2);x.feed(.4,[0,-6,0]);x.feed(1);},
 x=>{x.feed(.018,zero,base,upAt(15));x.feed(.075,zero,base,upAt(8));x.feed(.5);},
 x=>{x.feed(.11,zero,base,[11.5,8,0]);x.feed(.075,zero,base,upAt(8));x.feed(.5);},
 x=>{x.feed(.1,zero,base,upAt(11.5));x.feed(.5);},
 x=>{x.feed(.12,zero,base,[0,0,0]);x.feed(.014,zero,base,upAt(35));x.feed(.5);},
 x=>{x.feed(.08,zero,base,upAt(11.5));x.c.sample([NaN,0,0],zero,base,dt);x.feed(.075,zero,base,upAt(8));x.feed(.5);}
]){const x=recoverFromRoll();action(x);assert.equal(x.c.state,'retrieving','rest, axial return, impacts, lateral bumps, simple launch/no brake, drop/catch, and stale evidence cannot satisfy pinch pickup');assert.equal(x.launch.length,1);}
// Explicit player handoff safely accepts off-groove pickup, quiet grip and
// green navigation selection without requiring the incoming player to set
// down the ball before selecting Ready.
{
 const x=recoverFromRoll();x.c.navigation();const handled=pose(0,1.18);
 x.feed(.23,[0,0,1.2],handled);x.feed(.52,zero,handled);assert.equal(x.c.recovery,null);assert.equal(x.c.state,'navigation');
 x.feed(.42,[0,0,-6.55],t=>rot(2,(Math.PI/2+1.18)*(1-t/.42)));x.feed(.35,zero,blue);x.tap('green');assert.deepEqual(x.actions,['select']);assert.equal(x.launch.length,1);
 x.c.startShot();assert.equal(x.c.roll.state,'place');
}
// Next-bowler screen: once the rolled ball rests, a green-up hold (or the
// ball sitting on the floor) answers green, red and blue taps straight away.
// A still-rolling ball's bumps never choose.
for(const [color,a,want] of [['green',[9.81+28,0,0],'select'],['red',[9.81,32,0],'right'],['blue',[9.81,-32,0],'left']]){
 const x=setup('roll');x.c.startShot();x.feed(.4);x.feed(.27,[0,6,0],t=>pose(0,0,t*6));assert.equal(x.launch.length,1);x.c.navigation();
 x.feed(.3,[0,6,0],t=>pose(0,0,1.62+t*6));x.feed(.007,[0,6,0],base,a);x.feed(.3,[0,6,0],t=>pose(0,0,t*6));assert.deepEqual(x.actions,[],'a rolling ball cannot choose');assert.equal(x.c.recovery,'roll');
 x.feed(.6,zero,base);x.feed(.007,zero,base,a);x.feed(.76,zero,base);assert.deepEqual(x.actions,[want],color+' tap works on the next-bowler screen');assert.equal(x.launch.length,1);
 x.c.startShot();assert.equal(x.c.state,'roll');assert.equal(x.c.roll.state,'place','the next turn still starts from a fresh placement');
}
// Pause/disconnect must discard partial pickup evidence. A stale hold is
// never allowed to become an immediate navigation action when resumed.
{
 const x=recoverFromRoll();x.feed(.28,zero,blue);x.c.stop();x.c.navigation();x.feed(.15,zero,blue);assert.equal(x.c.recovery,'roll');
 x.feed(.36,zero,blue);assert.equal(x.c.recovery,null);x.feed(.3,zero,blue);x.tap('green');assert.deepEqual(x.actions,['select']);assert.equal(x.launch.length,1);
 x.c.observeRecovery();x.feed(.6,[0,8,0]);assert.equal(x.launch.length,1,'resumed virtual animation cannot arm again');
}
// A status should be emitted again after pause/resume even if the previous
// and current actual prompts are identical; the UI replaced its text.
{
 const x=setup('roll');x.c.startShot();const first=x.status.at(-1),count=x.status.length;x.c.stop();x.c.startShot();assert.equal(x.status.length,count+1);assert.equal(x.status.at(-1),first);
}
console.log('Bowling polish: lane-scale tilt + swivel clipping and neutral preservation, exact release aim, conservative pinch recovery, handoff, and paused/disconnected continuity passed (synthetic).');

// Replay three actual earlier Ball2 flight traces through the complete new
// adapter, including synthetic menu/aim confirmation before each shot.
// These are archived sensor streams, not a fresh hardware test.
const fs=require('node:fs'),zlib=require('node:zlib');
const traces=JSON.parse(zlib.gunzipSync(fs.readFileSync(__dirname+'/fixtures/prototype-flight-movement.json.gz'))).captures;
const flight=traces.find(c=>c.id==='flight').rows;
for(const [start,end] of [[0,850],[900,2050],[2100,3180]]){
 const x=setup('toss');x.c.startShot();x.feed(.4);x.tap('green');const q=flight[start].slice(11,15);x.c.toss.arm();x.feed(.3,zero,q);
 for(let i=start;i<end;i++){const row=flight[i];x.c.sample(row.slice(15,18),row.slice(3,6),row.slice(11,15),dt);}
 assert.equal(x.launch.length,1,'archived toss release should launch once at '+start);
}
for(const trace of traces.filter(c=>['roll','lift','slide','discovery'].includes(c.id))){
 const x=setup('toss');x.c.startShot();x.feed(.4);x.tap('green');x.c.toss.arm();
 for(const row of trace.rows)x.c.sample(row.slice(15,18),row.slice(3,6),row.slice(11,15),dt);
 assert.equal(x.launch.length,0,'archived '+trace.id+' cannot cause a toss launch');
}
console.log('Three archived positive Ball2 release streams launch exactly once; four archived non-toss movement captures produce no phantom shot.');

// Bowling has one pause owner at a time. Blue cannot adjust the seated dial;
// a deliberate pair pauses once, and hard floor impacts or recovery cannot pause.
function shortBlue(x,q,rest,strength=4){x.feed(.008,zero,q,rest.map((v,i)=>v-(i===1?strength*9.81:0)));x.feed(.17,zero,q,rest);}
function shortGreen(x,q,rest,strength=4){x.feed(.008,zero,q,rest.map((v,i)=>v+(i===0?strength*9.81:0)));x.feed(.17,zero,q,rest);}
for(const mode of ['roll','twist','toss']){
 const x=setup(mode);x.c.startShot();x.feed(.8,zero,blue);
 const a=x.c.aim,p=x.c.power;shortBlue(x,blue,grav(blue));
 assert(x.c.pauseWaiting,mode+' visibly waits for the second blue tap');
 shortBlue(x,blue,grav(blue));x.feed(.6,zero,blue);
 assert.deepEqual(x.actions,['menu'],mode+' pauses once');
 assert.equal(x.launch.length,0);assert.equal(x.c.aim,a);assert.equal(x.c.power,p);
}
// A deliberate pair works in the actual green-down setup and aiming poses.
for(const [q,settle] of [[base,.18],[base,.55],[pose(0,.65),.55]]){
 const x=setup('roll');x.c.startShot();x.feed(settle,zero,q);
 shortBlue(x,q,grav(q),2.2);
 assert(x.c.pauseWaiting,'first gentle sideways blue tap is recognized');
 assert.equal(x.actions.length,0,'one blue tap does not pause');
 shortBlue(x,q,grav(q),2.2);
 assert.deepEqual(x.actions,['menu'],'two deliberate sideways blue taps pause');
 assert.equal(x.launch.length,0,'pause cannot launch a ball');
}
// A rolling ball cannot turn the previous quiet tap into a pause; retrieval
// still requires pickup and is not treated as an ordinary pre-roll hold.
{
 const x=setup('roll');x.c.startShot();x.feed(.5);shortBlue(x,base,grav(base),2.2);
 x.feed(.27,[0,6,0],t=>pose(0,0,t*6));assert.equal(x.launch.length,1);
 shortBlue(x,base,grav(base),2.2);shortBlue(x,base,grav(base),2.2);
 assert.equal(x.actions.length,0,'roll and unconfirmed retrieval cannot pause');
}
{
 const x=setup('roll');x.c.startShot();x.feed(.5);shortBlue(x,base,grav(base));shortBlue(x,base,grav(base));x.feed(.5);
 assert(!x.actions.includes('menu'),'floor tap-like contacts do not pause');
 assert.equal(x.launch.length,0);
}
console.log('Bowling: one pause gesture owner, visible first-tap feedback, no dial movement from blue taps, sideways pause, hard floor impact and retrieval rejection.');

{
 const x=setup('twist');x.c.startShot(.021);x.feed(.4);const before=x.c.aim;
 assert.equal(x.jump(400),null);assert(x.c.snapshot().recovering);
 for(let n=0;n<500;n++)x.c.sample(grav(blue),zero,blue,dt);
 assert(x.c.snapshot().recovering,'batch cannot satisfy wall time');
 x.feed(.5);assert(!x.c.snapshot().recovering);assert.equal(x.c.aim,before);assert.equal(x.launch.length,0);
 x.c.sample([NaN,0,0],zero,blue,dt);assert(x.c.snapshot().recovering);
 x.feed(.5);assert(!x.c.snapshot().recovering);assert.equal(x.launch.length,0);
 assert.equal(x.jump(2300),'stale');assert(x.diagnostics.some(e=>e.event==='recovered'));
}
{
 const x=setup('roll');x.c.startShot(.01);x.feed(.42);x.feed(.04,[0,7,0]);assert.equal(x.jump(350),null);
 x.feed(.20,[0,7,0]);assert.equal(x.launch.length,0,'missing roll data cannot invent a release');x.feed(.65);assert.equal(x.c.roll.state,'ready');
}
console.log('Bowling packet holds recover without a modal, preserve aim, reject incomplete rolls and report sustained loss.');

// ---- Sport mode: move, lock, aim, lock, then roll. Only straightness counts.
// A physically honest rolling ball: it travels at `drift` degrees from the
// green line, optionally bending. The green line's red pole points right.
{
 const quat=(axis,angle)=>{const s=Math.sin(angle/2);return [Math.cos(angle/2),axis[0]*s,axis[1]*s,axis[2]*s];};
 const inverse=(q,v)=>{const [w,x,y,z]=q,c=[w,-x,-y,-z];const p=mul(mul(c,[0,...v]),q);return p.slice(1);};
 function floorRoll(x,{speed=6,drift=0,bend=0,seconds=.9,start=base}={}){
  let q=start;
  x.feed(seconds,t=>{
   const h=(drift+bend*t)*Math.PI/180,dir=[Math.sin(h),0,-Math.cos(h)];
   const spin=[dir[2]*speed,0,-dir[0]*speed]; // up × travel
   q=mul(quat(spin.map(v=>v/speed),speed*dt),q);const n=Math.hypot(...q);q=q.map(v=>v/n);
   return inverse(q,spin);
  },()=>q);
  return q;
 }
 function sport(){
  const x=setup('sport');x.position=[];x.stage=[];x.straight=[];x.curve=[];x.shake=0;
  Object.assign(x.c.callbacks,{onPosition:v=>x.position.push(v),onStage:s=>x.stage.push(s),onStraight:r=>x.straight.push(r),onCurve:l=>x.curve.push(l.result.hook),onShake:()=>x.shake++});
  x.c.startShot();return x;
 }
 const twist=(x,turn)=>x.feed(.25,[0,-turn,0],blue);
 function toRoll(){const x=sport();x.feed(.4,zero,blue);x.tap('green');x.feed(.4,zero,blue);x.tap('green');assert.equal(x.c.state,'roll');return x;}
 {
  const x=sport();assert.equal(x.c.stage,'move');x.feed(.4,zero,blue);
  twist(x,3);assert.equal(x.c.position,0,'twisting no longer slides');
  x.tap('red');assert(Math.abs(x.c.position-.08)<1e-9,'red steps right');assert.equal(x.c.aim,0,'moving never aims');
  for(let i=0;i<5;i++)x.tap('red');assert(Math.abs(x.c.position-.4)<1e-9,'five taps from the middle reach the edge; extra taps stay');
  for(let i=0;i<10;i++)x.tap('blue');assert(Math.abs(x.c.position+.4)<1e-9,'ten blue taps cross the whole lane');
  for(let i=0;i<5;i++)x.tap('red');assert(Math.abs(x.c.position)<1e-9,'five red taps come back to the middle');
  x.tap('blue');assert(Math.abs(x.c.position+.08)<1e-9,'blue steps left');
  x.feed(.4,zero,blue);const locked=x.c.position;x.tap('green');assert.equal(x.c.stage,'aim');
  x.feed(.4,zero,blue);twist(x,-2);assert.equal(x.c.aim,0,'twisting no longer aims');
  x.tap('blue');assert(x.c.aim<-.005,'blue aims left');assert.equal(x.c.position,locked,'position stays locked');
  for(let i=0;i<3;i++)x.tap('blue');assert(x.c.aim>-Controls.SPORT_AIM,'four blue taps are not the edge yet');
  x.tap('blue');x.tap('blue');assert(Math.abs(x.c.aim+Controls.SPORT_AIM)<1e-9,'aim stops at the edge after five');assert.equal(x.c.stage,'aim');
  x.feed(.4,zero,blue);x.tap('red');assert(x.c.aim<0&&x.c.aim>-Controls.SPORT_AIM,'red aims back right');
  x.feed(.4,zero,blue);const aim=x.c.aim;x.tap('green');assert.equal(x.c.state,'roll');assert.equal(x.launch.length,0,'locking never bowls');
  x.feed(.3,zero,base);assert.equal(x.c.line.state,'ready');floorRoll(x);
  assert.equal(x.launch.length,1);assert.equal(x.launch[0].angle,aim);assert.equal(x.launch[0].position,locked);
  assert.deepEqual(x.stage,['move','aim','roll']);
 }
 {const x=sport();x.feed(.4,zero,blue);x.tap('green');x.feed(.4,zero,blue);x.tap('red');assert.equal(x.c.stage,'aim','red aims right, it does not go back');assert(x.c.aim>0);}
 const rolled=options=>{const x=toRoll();x.feed(.35,zero,base);floorRoll(x,options);x.feed(.3,zero,()=>base);assert.equal(x.launch.length,1,JSON.stringify(options)+' always bowls exactly once');assert.equal(x.straight.length,1);return x;};
 const straight=rolled();assert(Math.abs(straight.straight[0].degrees)<1);assert(Math.abs(straight.straight[0].hook)<.02);assert.equal(straight.straight[0].straight,1);
 const small=rolled({drift:4}).straight[0];assert(small.hook>0&&small.hook<=.05,'a small wobble still counts as straight');
 const left=rolled({drift:-22}).straight[0],right=rolled({drift:22}).straight[0];
 assert(left.hook<-.2&&right.hook>.2,'left drift curves left, right drift curves right');assert(Math.abs(left.hook+right.hook)<.02);
 assert(rolled({drift:35}).straight[0].hook>right.hook);rolled({drift:60});rolled({drift:-60});
 assert(rolled({bend:60}).straight[0].hook>.1,'a roll that starts straight and bends still curves');
 // Speed is irrelevant: gentle and firm rolls give the same shot.
 const gentle=rolled({speed:2.2,drift:12,seconds:1.3}),firm=rolled({speed:16,drift:12,seconds:.6});
 assert.equal(gentle.launch[0].power,firm.launch[0].power);assert(Math.abs(gentle.straight[0].hook-firm.straight[0].hook)<.03);
 // Green line can face any way on the floor, and either pole may be on the right.
 const turned=pose(1.1);{const x=toRoll();x.feed(.35,zero,turned);assert.equal(x.c.line.state,'ready');const h=1.1*180/Math.PI;floorRoll(x,{drift:h-22,start:turned});x.feed(.3,zero,turned);assert(x.straight[0].hook<-.2,'drift is measured from the green line, not the room');}
 {const x=toRoll(),reversed=pose(Math.PI);x.feed(.35,zero,reversed);floorRoll(x,{drift:-22,start:reversed});x.feed(.3,zero,reversed);assert.equal(x.launch.length,1);assert(x.straight[0].hook<-.2,'blue on the right still curves the true way');}
 // A small backswing, a nudge, lifting off or lost packets never bowl.
 {const x=toRoll();x.feed(.35,zero,base);floorRoll(x,{speed:-3,seconds:.2});assert.equal(x.launch.length,0);}
 {const x=toRoll();x.feed(.35,zero,base);floorRoll(x,{speed:3,seconds:.08});x.feed(.3,zero,base);assert.equal(x.launch.length,0);assert(x.status.includes('Roll a little farther'));floorRoll(x);assert.equal(x.launch.length,1);}
 {const x=toRoll();x.feed(.35,zero,base);x.feed(.3,zero,blue);x.feed(.1,[0,8,0],blue);assert.equal(x.launch.length,0);}
 {const x=toRoll();x.feed(.35,zero,base);floorRoll(x,{seconds:.03});x.jump(400);x.feed(.05,[0,8,0],base);assert.equal(x.launch.length,0);x.feed(.5,zero,base);floorRoll(x);assert.equal(x.launch.length,1);}
 // Lowering the ball by hand while the wrist pitches forward is not a roll.
 {
  const x=toRoll();x.feed(.35,zero,base);let q=base;const T=1,H=.6,w=Math.PI/2;
  x.feed(T,()=>inverse(q,[-w,0,0]),()=>{q=mul(quat([-1,0,0],w*dt),q);return q;},t=>inverse(q,[0,9.81-H*2*Math.PI/(T*T)*Math.sin(2*Math.PI*t/T),0]));
  assert.equal(x.launch.length,0,'carrying to the floor never bowls');
 }
 // Any placement works: sideways or right after setting it down.
 for(const drift of [80,-90,130]){const x=toRoll();x.feed(.35,zero,base);floorRoll(x,{drift});assert.equal(x.launch.length,1,'sideways placement still bowls');}
 {const x=toRoll();x.feed(.12,zero,base);floorRoll(x);assert.equal(x.launch.length,1,'a quick roll counts');}
 // Rolling back off a wall does not spoil a good shot.
 {const x=toRoll();x.feed(.35,zero,base);const q=floorRoll(x,{drift:5,seconds:.5});floorRoll(x,{drift:185,seconds:.5,start:q});assert(Math.abs(x.straight[0].degrees)<8);}
 // Next turn starts from any resting place, simply by holding blue up.
 {const x=rolled();x.c.startShot();assert.equal(x.c.state,'dial');x.feed(.6,zero,base);assert(x.c.motion.enabled,'any steady grip is ready for blue/red taps, no blue on top needed');assert(!x.status.slice(-3).some(m=>/Hold blue up/.test(m)));assert.equal(x.launch.length,1);}
 // Menus stay closed until the rolled ball is really picked up.
 {const x=rolled();x.c.navigation();x.feed(.3,zero,base);x.feed(.007,zero,base,[28,9.8,0]);x.feed(.5,zero,base);assert.equal(x.actions.length,0);}
 // Shake toggles bumpers in Move and Aim, without locking, sliding or bowling.
 const shakeIt=x=>{x.feed(.3,zero,blue);x.feed(.7,zero,blue,t=>[Math.sin(t*TAUS)*16,9.81,0]);x.feed(.6,zero,blue);};const TAUS=Math.PI*2*5;
 {const x=sport();shakeIt(x);assert.equal(x.shake,1);assert.equal(x.c.stage,'move');assert(Math.abs(x.c.position)<.02);x.feed(.4,zero,blue);x.tap('green');assert.equal(x.c.stage,'aim');assert.equal(x.shake,1,'a tap is not a shake');shakeIt(x);assert.equal(x.shake,2);assert.equal(x.c.stage,'aim');assert.equal(x.launch.length,0);}
 // Bowling Club pauses with two green taps at every step; two blue taps just step left.
 for(const make of [sport,()=>{const x=sport();x.feed(.4,zero,blue);x.tap('green');return x;}]){const x=make();x.feed(.8,zero,blue);shortGreen(x,blue,grav(blue));shortGreen(x,blue,grav(blue));x.feed(.5,zero,blue);assert.deepEqual(x.actions,['menu']);assert.equal(x.launch.length,0);}
 {const x=toRoll();x.feed(.5,zero,base);shortGreen(x,base,grav(base),2.2);shortGreen(x,base,grav(base),2.2);assert.deepEqual(x.actions,['menu']);assert.equal(x.launch.length,0);}
 {const x=sport();x.feed(.8,zero,blue);const stage=x.c.stage;shortGreen(x,blue,grav(blue));shortGreen(x,blue,grav(blue));x.feed(.6,zero,blue);assert.equal(x.c.stage,stage,'a green pair pauses without locking');}
 {const x=sport();x.feed(.8,zero,blue);shortBlue(x,blue,grav(blue));x.feed(.25,zero,blue);assert(Math.abs(x.c.position+.08)<1e-9,'blue steps left with no pause wait');x.feed(.6,zero,blue);assert.deepEqual(x.actions,[]);
  shortBlue(x,blue,grav(blue));x.feed(.45,zero,blue);shortBlue(x,blue,grav(blue));x.feed(.6,zero,blue);assert.deepEqual(x.actions,[],'quick blue taps never pause Bowling');}
 // One green locks once its pause window closes, so locking Move then Aim at a normal pace never pauses.
 {const x=sport();x.feed(.8,zero,blue);shortGreen(x,blue,grav(blue));x.feed(.5,zero,blue);assert.equal(x.c.stage,'aim');shortGreen(x,blue,grav(blue));x.feed(.6,zero,blue);assert.equal(x.c.state,'roll');assert.deepEqual(x.actions,[]);}
 // Messy real-life rolls: straight from the hands with no pause, sensor noise,
 // hard floor bumps, bad packets and Bluetooth gaps. Two full spins always bowl.
 {
  let seed=11;const rnd=()=>(seed=(seed*16807)%2147483647)/2147483647,noise=k=>(rnd()+rnd()+rnd()-1.5)*k;
  function messy({speed,drift,gap,bumps,wobble,spins}){
   const x=toRoll();let q=blue,elapsed=0;
   // Tip from blue-up to green-down while lowering, never resting.
   const down=.5+rnd()*.5,w=Math.PI/2/down;let k=0;
   x.feed(down,()=>[noise(.3),noise(.3),w],()=>{k+=dt;q=rot(2,Math.min(Math.PI/2,w*k));return q;},()=>grav(q).map(v=>v+noise(2)));
   const setDown=x.launch.length;
   if(gap)x.jump(gap);
   const h0=drift*Math.PI/180;let bump=0;
   x.feed(spins*2*Math.PI/speed+.02,t=>{
    elapsed+=dt;const h=h0+wobble*Math.sin(t*7),dir=[Math.sin(h),0,-Math.cos(h)],s=[dir[2]*speed,0,-dir[0]*speed];
    q=mul(quat(s.map(v=>v/speed),speed*dt),q);const n=Math.hypot(...q);q=q.map(v=>v/n);
    return inverse(q,s).map(v=>v+noise(.4));
   },()=>q,()=>{if(bumps&&rnd()<.004)bump=6;const up=grav(q);return bump-->0?up.map(v=>v*(2+rnd()*4)):rnd()<.002?[NaN,0,0]:up.map(v=>v+noise(5));});
   return {x,setDown};
  }
  let early=0;
  for(let i=0;i<120;i++){
   const {x,setDown}=messy({speed:2.5+rnd()*20,drift:noise(80),gap:i%3?0:200+rnd()*600,bumps:i%2,wobble:rnd()*.4,spins:2.05});
   early+=setDown;assert.equal(x.launch.length,1,'messy roll '+i+' bowls exactly once');
  }
  assert.equal(early,0,'setting the ball down never bowls');
  for(let i=0;i<40;i++)assert.equal(messy({speed:3+rnd()*8,drift:noise(40),gap:0,bumps:0,wobble:.1,spins:.75}).x.launch.length,1,'a short roll straight from the hands counts');
  // Rolling before the aim is locked still counts; twisting to aim never does.
  for(const taps of [0,1])for(const speed of [7,-7]){
   const x=sport();x.feed(.4,zero,blue);if(taps){x.tap('green');x.feed(.3,zero,blue);}
   floorRoll(x,{speed,drift:10,seconds:2.4});x.feed(.3,zero,base);assert.equal(x.launch.length,1);assert(Math.abs(x.straight[0].degrees)<20);assert.equal(x.c.stage,'roll');
  }
  {const x=sport();x.feed(.4,zero,blue);for(let i=0;i<8;i++)twist(x,i%2?14:-14);assert.equal(x.launch.length,0);}
  // Any two spins, even tumbling on the wrong axis.
  for(const axis of [[1,0,0],[0,0,1],[.6,.8,0],[.58,.58,.58]]){const x=toRoll();let q=blue;x.feed(2*2*Math.PI/8+.02,axis.map(v=>v*8),()=>(q=mul(q,quat(axis,8*dt))));assert.equal(x.launch.length,1);}
 }
 // curveFor is smooth, symmetric and never reverses.
 for(let d=0;d<60;d+=.5){assert(Controls.curveFor(d+.5)>=Controls.curveFor(d));assert(Math.abs(Controls.curveFor(d)+Controls.curveFor(-d))<1e-12);}
 console.log('Bowling rolls: 120 messy rolls with no pause, bumps and signal gaps all bowl once; two spins always count, even before locking.');
 console.log('Bowling sport: move/aim/roll locking, true-path straightness, left/right curves, speed independence, no rejected crooked rolls, shake bumpers and pause passed (synthetic).');
}

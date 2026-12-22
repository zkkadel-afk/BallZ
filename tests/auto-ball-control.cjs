/* Production opt-in automatic menu ownership; uses the actual unchanged
   motion classifiers and deterministic packet stream. */
const assert=require('node:assert/strict'),fs=require('node:fs');
const {ConsoleInput}=require('../dist/console-controls/motion-menu-core.js');
const {MotionInput}=require('../dist/release/worldtour-1/internet-engine.js');
const {ImpactDetector,ShakeDetector}=require('../dist/release/worldtour-1/motion-events.js');
const G=9.81,dt=1/800,base=[0,0,G],up=[0,0,1],zero=[0,0,0];
const env={home:true,ready:true,visible:true,remote:false};
const s=new ConsoleInput(new MotionInput({Impact:ImpactDetector,Shake:ShakeDetector}),ShakeDetector,{buttons:true,retainOnStale:true,autoActivate:true});
let now=0,frame=0,actions=[];
function draw(){let a=s.frame(now);if(a.action)actions.push(a.action);return a;}
function feed(sec,acc=base,gyro=zero){for(let i=0;i<Math.round(sec/dt);i++){now+=dt*1000;s.environment(envNow,now);s.push(typeof acc==='function'?acc(i*dt):acc,gyro,dt,up,now);if(++frame%16===0)draw();}return draw();}
function shake(){feed(.85,t=>[4*G*Math.sin(10*Math.PI*t),0,G]);feed(.65);}
function tap(sign){feed(.008,[0,sign*4*G,G]);feed(.62);}
let envNow={...env,ready:false};
function change(v){envNow={...env,...v};s.environment(envNow,now);}
change({ready:false});feed(.4);assert.equal(s.mode,'mouse');
change({ready:true});assert.equal(s.mode,'ball');assert.equal(s.reason,'auto');
assert.equal(draw().state,'settling');feed(.008,[0,-4*G,G]);feed(.4);
assert.deepEqual(actions,[],'movement before the quiet settle is not a command');
tap(-1);assert.deepEqual(actions,['right'],'first deliberate tap works without a shake');
// The current BallZ control legend assigns SHAKE to Menu and GREEN to
// Choose. Automatic ownership must not remap either gesture to activation.
shake();assert.deepEqual(actions,['right','menu'],'shake opens Menu once, not Select or Activate');
feed(.008,[4*G,0,G]);feed(.62);
assert.deepEqual(actions,['right','menu','select'],'green still chooses after the shake');
let n=actions.length;
change({home:false});shake();assert.equal(actions.length,n,'game route receives no menu input');
change({home:true});feed(.4);tap(1);assert.equal(actions.at(-1),'left');
n=actions.length;now+=1600;assert.equal(draw().state,'waiting');feed(.4);tap(-1);assert.equal(actions.length,n+1);
s.mouse(now,'manual');assert.equal(s.mode,'mouse');n=actions.length;shake();tap(-1);assert.equal(actions.length,n);assert.equal(s.mode,'mouse','manual pause does not self-reactivate');
change({home:false});change({home:true});assert.equal(s.mode,'mouse','explicit pause survives navigation');
s.activate(now,'manual');feed(.4);tap(1);assert.equal(actions.at(-1),'left');
n=actions.length;feed(.02,[NaN,0,G]);assert.equal(s.mode,'mouse');assert.equal(s.autoHold,'recover');feed(.30);assert.equal(s.mode,'mouse');feed(.3,[2*G,0,G]);assert.equal(s.mode,'mouse');feed(.6);assert.equal(s.mode,'ball');assert.equal(s.reason,'recover');assert.equal(actions.length,n,'quiet fault recovery emits no selection');
feed(.3);tap(-1);assert.equal(actions.at(-1),'right');
change({visible:false});assert.equal(s.mode,'mouse');change({visible:true});assert.equal(s.mode,'ball');assert.equal(draw().state,'settling');
change({remote:true});assert.equal(s.mode,'mouse');change({remote:false});assert.equal(s.mode,'ball');
change({ready:false});assert.equal(s.mode,'mouse');change({ready:true});assert.equal(s.mode,'ball','reconnect automatically restores menu control');
assert.equal(draw().action,null);
const ctrl=fs.readFileSync('dist/console-controls/menu-controls.js','utf8');
assert(ctrl.includes('autoActivate:true'));assert(!ctrl.includes('Shake to activate'));assert(!ctrl.includes('Shake to take control'));assert(ctrl.includes("if(e.isTrusted&&onMenu()&&!onHome()&&controlled())lobby?.followPointer"));
console.log('Automatic Ball2 startup, fresh quiet gating, first tap/selection, game isolation, stale recovery, manual Pause, safe recovery, tab/Remote switching and reconnection passed.');

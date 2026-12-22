/* Real menu classifiers, simulated steady packet stream, wall-clock stall,
   and route transitions. No live Bluetooth or gameplay mutation. */
const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const {ConsoleInput}=require('../dist/console-controls/motion-menu-core.js');
const {MotionInput}=require('../dist/release/worldtour-1/internet-engine.js');
const {ImpactDetector,ShakeDetector}=require('../dist/release/worldtour-1/motion-events.js');
const {menuRoute}=require('../dist/console-controls/lobby-controls.js');
const G=9.81,dt=1/800,base=[0,0,G],zero=[0,0,0],up=[0,0,1],env={home:true,ready:true,visible:true,remote:false};
let now=0,frame=0,actions=[];
const s=new ConsoleInput(new MotionInput({Impact:ImpactDetector,Shake:ShakeDetector}),ShakeDetector,{buttons:true,retainOnStale:true});
s.environment(env,now);
function draw(){let a=s.frame(now);if(a.action)actions.push(a.action);return a;}
function feed(sec,acc=base){for(let i=0;i<Math.round(sec/dt);i++){now+=dt*1e3;s.push(typeof acc==='function'?acc(i*dt):acc,zero,dt,up,now);if(++frame%16===0)draw();}draw();}
function shake(){feed(.85,t=>[4*G*Math.sin(10*Math.PI*t),0,G]);feed(.65);}
function tap(sign){feed(.008,[0,sign*4*G,G]);feed(.62);}
feed(.4);shake();assert.equal(s.mode,'ball','one shake activates');assert.deepEqual(actions,[]);
tap(-1);assert.equal(actions.at(-1),'right');shake();assert.equal(actions.at(-1),'menu');
for(const route of ['golf','price','color','spin','twin']){
 const state={visible:true,lobby:true,golfState:'lobby',twinMenu:true};assert.equal(menuRoute(route,state),route);
 // Menu-to-menu: no deactivation, even when rendering blocks for 1.7 s.
 s.environment(env,now);s.resetPipeline(now);const before=actions.length;
 now+=1700;assert.equal(draw().state,'waiting');assert.equal(s.mode,'ball');assert.equal(actions.length,before);
 now+=4000;assert.equal(draw().state,'waiting');assert.equal(s.mode,'ball');feed(.45);
 tap(1);assert.equal(actions.at(-1),'left',route+' resumes after fresh settled motion without a second wake');
 shake();assert.equal(actions.at(-1),'menu');
 // Actual gameplay: no menu actions and no ring; ownership resumes on return.
 s.environment({...env,home:false},now);const n=actions.length;
 feed(.4);shake();assert.equal(actions.length,n);assert.equal(s.mode,'ball');s.environment(env,now);feed(.4);tap(-1);assert.equal(actions.at(-1),'right');
}
s.environment({...env,ready:false},now);assert.equal(s.mode,'mouse','true disconnect deactivates');
s.environment(env,now);feed(.4);shake();assert.equal(s.mode,'ball');feed(.5);feed(.02,[NaN,0,G]);assert.equal(s.mode,'mouse','invalid motion still fails closed');
// A flight candidate must not be replayed into a new route.
const script=fs.readFileSync('dist/console-controls/menu-controls.js','utf8');
assert(script.includes('retainOnStale:true'));assert(!script.includes("mouse('keyboard')"));assert(!script.includes("mouse('mouse')"));
assert(script.includes('originalPage.apply(this,args)')&&script.includes("if(transfer&&onMenu()&&session.listening)"));
for(const id of ['menu-controls','lobby-controls','motion-menu-core'])new vm.Script(fs.readFileSync('dist/console-controls/'+id+'.js','utf8'));
console.log('Controller continuity: one shake, all five menus, 1.7s + 4s stale stalls, fresh rearm, gameplay suspension/return, disconnect and invalid-sample isolation passed.');

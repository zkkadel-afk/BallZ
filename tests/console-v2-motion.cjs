const assert=require('node:assert/strict'),path=require('node:path');
const target=path.resolve(process.argv[2]||'.');
const {MotionInput}=require(path.join(target,'dist/internet-engine.js'));
const {ImpactDetector,ShakeDetector}=require(path.join(target,'dist/motion-events.js'));
const {MenuMotion,projectYaw}=require('../dist/console-controls/motion-menu-core.js');
const input=new MotionInput({Impact:ImpactDetector,Shake:ShakeDetector,hz:800});
const menu=new MenuMotion(input),dt=1/800;
let actions=[],count=0,up=[0,1,0],base=[0,9.81,0];
function sample(a,g,u=up){menu.push(a,g,dt,u);if(++count%16===0){const r=menu.frame();if(r.action)actions.push([r.action,r.reason]);}}
function run(sec,a=base,g=[0,0,0],u=up){for(let i=0;i<Math.round(sec/dt);i++)sample(a,g,u);}
function reset(u=up){up=u;base=up.map(v=>v*9.81);menu.start();actions=[];count=0;run(.35);}
function tap(color){const a=[...base];a[1]+=(color==='red'?1:-1)*4*9.81;run(.008,a);run(.49);}
function yaw(speed){return up.map(x=>x*speed);}
function names(){return actions.map(a=>a[0]);}
const orientations=[[0,1,0],[0,0,1],[0,0,-1],[1,0,0],[0.6,0,0.8],[0,-1,0]];
for(const u of orientations){
 reset(u);run(3);assert.deepEqual(names(),[],'quiet must not cause commands');
 run(.15,base,yaw(-2));run(.3);assert.deepEqual(names(),[],'partial turn must reset');
 run(.7,base,yaw(-2));assert.deepEqual(names(),['right'],'same right direction '+u);
 run(1.3,base,yaw(-2));assert.deepEqual(names(),['right'],'held twist only one command');
 run(.6);run(.7,base,yaw(2));assert.deepEqual(names(),['right','left'],'same left direction '+u);
 reset(u);tap('blue');assert.deepEqual(names(),['select'],'blue color stays body-frame');run(.6);tap('red');assert.deepEqual(names(),['select','back'],'red color stays body-frame');
 let perp=Math.abs(u[0])<.9?[1,0,0]:[0,0,1];const dot=perp.reduce((s,x,i)=>s+x*u[i],0);perp=perp.map((x,i)=>2*(x-dot*u[i]));reset(u);run(.75,base,perp);assert.deepEqual(names(),[],'off-axis motion must not browse');
 reset(u);run(.4,base,yaw(-10));run(.6);assert.deepEqual(names(),[],'fast spin must not browse');
}
const g=[1,2,3],p=projectYaw(g,[0,0,1]);assert.equal(p[1],3);assert(Math.abs(Math.hypot(...p)-Math.hypot(...g))<1e-10);
assert.equal(projectYaw(g,[0,0,0]),null);assert.equal(projectYaw(g,[NaN,0,1]),null);
reset([0,0,1]);run(.15,[0,0,0]);assert.deepEqual(names(),['fault']);assert.equal(actions[0][1],'flight');assert.equal(menu.active,false);
reset();sample([NaN,0,0],[0,0,0]);const invalid=menu.frame();assert.equal(invalid.action,'fault');assert.equal(invalid.reason,'signalLost');
reset();sample(base,[0,0,0],[NaN,0,0]);assert.equal(menu.frame().reason,'signalLost');
reset();menu.stop();run(.8,base,yaw(-2));assert.deepEqual(names(),[]);
console.log('V2: six gravity-axis orientations (including red-forward groove-vertical variants and blue-up), yaw left/right, preserved tap colors and gyro norm; partial/held/off-axis/fast motion rejection, flight/invalid orientation shutdown and off-state passed.');

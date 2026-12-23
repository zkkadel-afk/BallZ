const assert=require('node:assert/strict'),fs=require('node:fs');
const {ButtonNavigation,MenuChoiceBridge,attachRemoteButtons}=require('../dist/console-controls/motion-menu-core');
const {MotionInput}=require('../dist/release/worldtour-1/internet-engine');
const {ImpactDetector,ShakeDetector}=require('../dist/release/worldtour-1/motion-events');
const {RemoteMotion}=require('../dist/release/worldtour-1/remote-motion');
const G=9.81,dt=1/800,base=[0,0,G],up=[0,0,1],zero=[0,0,0];
const input=()=>new MotionInput({Impact:ImpactDetector,Shake:ShakeDetector});
function stream(push){
 const feed=(s,a=base)=>{for(let i=0;i<Math.round(s/dt);i++)push(a)};
 const tap=(color)=>{feed(.008,color==='groove'?[4*G,0,G]:[0,(color==='red'?4:-4)*G,G]);feed(.75)};
 return {feed,tap};
}
{
 const target=input(),bridge=new MenuChoiceBridge(target,MotionInput,ImpactDetector,ShakeDetector),events=[];
 const s=stream(a=>{bridge.push('pause',a,zero,dt,up);events.push(...target.drain().events)});
 s.feed(.45);for(const c of ['blue','red','groove'])s.tap(c);
 assert.deepEqual(events.map(x=>x.color),['blue','red','groove'],'native direct menus recover the original sensor color');
}
{
 const remote=new RemoteMotion(),events=[];attachRemoteButtons(remote,input(),ShakeDetector);remote.arm();
 const s=stream(a=>{remote.push(a,zero);events.push(...remote.drain().events)});
 s.feed(1.2);assert(events.includes('aligned'));events.length=0;
 s.tap('blue');s.tap('red');s.tap('groove');
 assert.deepEqual(events,['left','right','select'],'standalone Navigation Remote uses the same direction rule');
 remote.setMode('mouse');s.feed(1.3);events.length=0;s.tap('blue');assert(events.includes('select'),'Air Mouse blue-select remains unchanged');
}
{
 const nav=new ButtonNavigation(input(),ShakeDetector,{tossChoice:true}),actions=[];
 nav.setGameplayPause(true);nav.start();
 const s=stream(a=>{nav.push(a,zero,dt,up);let {action}=nav.frame();if(action)actions.push(action)});
 s.feed(.45);s.tap('red');s.tap('blue');s.tap('groove');
 assert.deepEqual(actions,['left','right','select'],'Trivia answer and legacy gameplay pole actions stay unchanged');
}
{
 const D=require('../dist/console-controls/direct-menu'),hits=[];
 D.register('fixture',()=>({key:'pause',kind:'pause',items:[D.custom('resume','Resume',()=>hits.push('resume'),'blue'),D.custom('restart','Restart',()=>hits.push('restart'),'red')]}));
 assert(D.dispatch('fixture','left'));assert.deepEqual(hits,['resume'],'blue resumes with remapped navigation alias');
 assert(D.dispatch('fixture','right','keyboard'));assert.deepEqual(hits,['resume','resume'],'keyboard direct-action behavior is retained');
}
for(const f of ['index.html','putt-club.html']){
 const html=fs.readFileSync('dist/'+f,'utf8');
 assert(html.includes('<b>Left</b><small>Tap blue</small>'));assert(html.includes('<b>Right</b><small>Tap red</small>'));
}
const menu=fs.readFileSync('dist/console-controls/menu-controls.js','utf8');
assert(menu.includes("['left','Tap blue','Left','Tap blue for left.']"));assert(menu.includes("['right','Tap red','Right','Tap red for right.']"));
assert(menu.includes("gestures=['tap-side-blue','tap-red','tap-green'"),'guide animation depicts the same physical colors as the text');
const style=fs.readFileSync('dist/console-controls/gesture-legend.css','utf8');
assert.match(style,/\[data-gesture=left\] small\{color:var\(--bz-legend-blue\)/);
assert.match(style,/\[data-gesture=right\] small\{color:var\(--bz-legend-red\)/);
console.log('Red is Right: native raw-color bridge, Navigation Remote, Air Mouse, named game actions, keyboard shortcuts, active legends and animation sequence verified.');

/* Deterministic DOM fixture; production game JS and physics, simulated sensor
   callbacks and requestAnimationFrame. No BLE, browser permissions or audio. */
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const Physics=require('../dist/racing/physics.js');
// A skilful Ball2 driver for the wheel model: steers the kart's nose toward the
// next star, and leans back before bumps and sharp turns.
function ballDriver(r){
 const h=r.nextHazard,cur=r.currentTurn;let throttle=1;
 if(h&&h.distance-r.progress<30&&Math.abs(r.speed)>(h.kind==='turn'?h.safe:h.limit)*.95)throttle=-.2;
 if(cur)throttle=0;
 const g=r.nextMarker,target=g&&g.distance-r.progress<90?g.lane:r.track.curve(r.progress+24)*.4;
 const lat=(target-r.lane)*1.6,yaw=Math.asin(Math.max(-.35,Math.min(.35,lat*6.8/Math.max(5,r.speed))));
 return {steer:Math.max(-1,Math.min(1,(yaw-r.yaw)*4+r.track.curve(r.progress)*.0047*r.speed/1.15)),throttle};
}
const source=fs.readFileSync('dist/racing/game.js','utf8');
function harness({paired=false,store=new Map(),direct=false,readFirst=false,sound=false,reduced=true,realMotion=false,narration=false,firstLesson=false,voiceBusy=false,greenGo=true}={}){
 // Other flow tests explicitly click the new Skip lesson button on every fresh race.
 // Lesson-specific tests leave it visible and exercise the full flow.
 let runningSim,renders=0,lastFrame;let t=1000,raf=[],seq=0,home=0,mode='off',status='off',callbacks,controllerReady=paired,recenters=0,actualControls=null;
 const events={},windowEvents={};
 const match=(n,s)=>{
  const m=/^([a-z]+)?(?:\.([\w-]+))?(?:\[([^\]]+)\])?$/i.exec(s.trim());
  if(!m)return false;
  return (!m[1]||n.tagName===m[1].toUpperCase())&&(!m[2]||n.className.split(/\s+/).includes(m[2]))&&(!m[3]||(m[3]==='hidden'?n.hidden:m[3].startsWith('data-')?Object.hasOwn(n.dataset,m[3].slice(5).replace(/-([a-z])/g,(_,x)=>x.toUpperCase())):false));
 };
 class Node{
  constructor(tagName='div'){
   this.tagName=tagName.toUpperCase();this.children=[];this.dataset={};this.style={};this.className='';this.hidden=false;this.disabled=false;this.attrs={};this.events={};this.parentElement=null;this._text='';
   this.classList={toggle:(k,v)=>{const c=new Set(this.className.split(/\s+/).filter(Boolean));if(v)c.add(k);else c.delete(k);this.className=[...c].join(' ')},add:k=>this.classList.toggle(k,true),remove:k=>this.classList.toggle(k,false),contains:k=>this.className.split(/\s+/).includes(k)};
  }
  get isConnected(){for(let a=this;a;a=a.parentElement)if(a===root)return true;return false}
  set textContent(v){this._text=String(v);this.replaceChildren()}get textContent(){return this._text+this.children.map(c=>typeof c==='string'?c:c.textContent).join('')}
  set innerHTML(html){this.replaceChildren();this._text='';const stack=[this];for(const token of html.match(/<[^>]*>|[^<]+/g)||[]){
   if(token.startsWith('</')){if(stack.length>1)stack.pop();continue}
   if(token.startsWith('<')){const tm=/^<([a-z][a-z0-9-]*)\b(.*?)\/?\s*>$/is.exec(token);if(!tm)continue;const n=new Node(tm[1]);const attrs=tm[2].matchAll(/([\w-]+)(?:="([^"]*)")?/g);for(const a of attrs){const k=a[1],v=a[2]??'';if(k==='id')n.id=v;else if(k==='class')n.className=v;else if(k==='hidden')n.hidden=true;else if(k==='disabled')n.disabled=true;else if(k.startsWith('data-'))n.dataset[k.slice(5).replace(/-([a-z])/g,(_,x)=>x.toUpperCase())]=v;else n.attrs[k]=v}stack.at(-1).append(n);if(!['INPUT','IMG','BR','HR','META','LINK'].includes(n.tagName))stack.push(n)
   }else stack.at(-1).append(token)
  }}
  append(...kids){for(const c of kids){if(typeof c==='object')c.parentElement=this;this.children.push(c)}}
  prepend(c){c.parentElement=this;this.children.unshift(c)}
  before(...kids){let p=this.parentElement,i=p.children.indexOf(this);for(const c of kids){c.parentElement=p;p.children.splice(i++,0,c)}}
  replaceChildren(...kids){for(const c of this.children)if(typeof c==='object')c.parentElement=null;this.children=[];this.append(...kids)}
  querySelectorAll(s){const r=[];function walk(n){for(const c of n.children)if(typeof c==='object'){if(match(c,s))r.push(c);walk(c)}}walk(this);return r}
  querySelector(s){if(s.includes(' ')){const [first,last]=s.split(' ');return this.querySelector(first)?.querySelector(last)||null}if(s.startsWith('#'))return byId(s.slice(1),this);return this.querySelectorAll(s)[0]||null}
  closest(s){for(let n=this;n;n=n.parentElement)if(match(n,s))return n;return null}
  getClientRects(){return this.closest('[hidden]')||!this.isConnected?[]:[{}]}
  setAttribute(k,v){this.attrs[k]=String(v)}
  focus(){this.events.focus?.()}
  scrollIntoView(){}
  addEventListener(k,fn){this.events[k]=fn}
  click(){if(!this.disabled)this.onclick?.()}
  getContext(){return {clearRect(){}}}
 }
 const root=new Node('section');root.id='racing';
 function byId(id,n=root){if(n.id===id)return n;for(const c of n.children)if(typeof c==='object'){const result=byId(id,c);if(result)return result}return null}
 const document={hidden:false,getElementById:id=>byId(id),createElement:tag=>new Node(tag),addEventListener:(k,fn)=>{events[k]=fn}};
 const w={BallZRacingPhysics:{...Physics,Race:class extends Physics.Race{constructor(...args){super(...args);runningSim=this}}},BallZRacingControls:{create(c){callbacks=c;if(realMotion){actualControls=require('../dist/racing/controls.js').create(c,{now:()=>t});return actualControls;}return {activate(m){if(m!==mode){mode=m;status=m==='steer'?'settling':m==='nav'?'ready':'off'}},setReady(r){controllerReady=r;if(!r&&mode==='steer')status='waiting'},sample(){},tick(){},recenter(){recenters++;status='settling'},snapshot(){return {state:status}}}}},BallZRacingScene:{create:()=>({render(f){renders++;lastFrame=f},destroy(){}})},BallZLivingBall:{liveAxis:()=>[1,0,0],draw:()=>true},BallZMasterSound:{muted:true},matchMedia:()=>({matches:reduced}),addEventListener:(k,fn)=>{windowEvents[k]=fn}};
 const coach={gesture:null};w.BallZLiveCoach={show(host,gesture,opts){assert(opts.valid());coach.gesture=gesture},hide(){coach.gesture=null}};const cardSteps=(globalThis.__raceCardSteps||=[]);w.BallZMoveCard={lesson:()=>({step(k,o){if(k){assert(/^Turn (left|right)$/.test(o.verb));cardSteps.push(k)}return k?'big':'hidden'},hide(){},get current(){return null}})};
 const spoken=[];let voicePlaying=false; if(narration){w.BallZMasterSound.muted=false;w.BallZVoice={get speaking(){return voicePlaying},speak(words,opts){if(!opts?.valid||opts.valid()){spoken.push({words,state:w.BallZRacing?.state});voicePlaying=voiceBusy;return true;}return false;},stop(){voicePlaying=false;}};}
 let music=null,muteListener=null;
 if(sound){
  w.Audio=class{constructor(src){this.src=src;this.paused=true;this.duration=90;music=this}play(){this.paused=false;return Promise.resolve()}pause(){this.paused=true}};
  w.BallZMasterSound={muted:false,subscribe(fn){muteListener=fn}};
 }
 const context={document,window:w,navigator:{},console,localStorage:{getItem:k=>store.get(k),setItem:(k,v)=>store.set(k,v),removeItem:k=>store.delete(k)},performance:{now:()=>t},requestAnimationFrame:fn=>{raf.push([++seq,fn]);return seq},cancelAnimationFrame:id=>{raf=raf.filter(x=>x[0]!==id)},showPage:()=>{home++;w.BallZRacing.leave()},phase:paired?'ready':'off',calDone:paired};Object.assign(context,w);context.globalThis=context;
 if(readFirst)w.BallZInstructionGate={create:o=>require('../dist/console-controls/instruction-gate.js').create({...o,now:()=>t,visible:()=>!document.hidden})};
 if(direct){Object.defineProperty(globalThis,"performance",{configurable:true,value:{now:()=>t}});w.BallZDirectMenu=require("../dist/console-controls/direct-menu.js");w.BallZDirectMenu.reset();}
 vm.runInNewContext(source,context);
 const api=w.BallZRacing;const get=id=>byId(id);
 const tick=(seconds)=>{for(let i=0;i<Math.ceil(seconds*60);i++){t+=1000/60;const q=raf;raf=[];for(const [,fn]of q)fn(t)}};
 const slowFrames=(seconds,hz)=>{for(let i=0;i<Math.round(seconds*hz);i++){t+=1000/hz;const q=raf;raf=[];for(const [,fn]of q)fn(t)}};
 // Wheel hold (blue left, red right, green up): turn = steering (right +),
 // lean = forward (+). greenGo taps green whenever the hold screen is up.
 const feedMotion=(seconds,turn=0,lean=0,scale=1)=>{
  const mod=require('../dist/racing/controls.js'),u=[Math.cos(turn)*Math.cos(lean),Math.sin(turn),Math.cos(turn)*Math.sin(lean)];
  let k=[u[2],0,-u[0]];const kn=Math.hypot(...k),ang=Math.acos(Math.max(-1,Math.min(1,u[1])));k=kn<1e-9?[1,0,0]:k.map(v=>v/kn);
  const sn=Math.sin(ang/2),q=[Math.cos(ang/2),-k[0]*sn,-k[1]*sn,-k[2]*sn],gravity=mod.bodyUp(q).map(v=>v*9.81),n=Math.round(seconds*800);
  for(let i=0;i<n;i++){t+=1.25;api.sample(gravity.map(v=>v*scale),[0,0,0],1/800,q);if(i%13===12||i===n-1){if(greenGo&&api.state==='align')api.action('start');const queue=raf;raf=[];for(const [,fn]of queue)fn(t)}}
 };
 // One real tap on the held wheel: red pushes along +Y, blue -Y, green +Z.
 const tapMotion=color=>{const mod=require('../dist/racing/controls.js'),q=[Math.SQRT1_2,0,0,-Math.SQRT1_2],g=mod.bodyUp(q).map(v=>v*9.81),hit=g.slice();
  if(color==='red')hit[1]+=4*9.81;else if(color==='blue')hit[1]-=4*9.81;else hit[2]+=4*9.81;
  for(let i=0;i<Math.round(.658*800);i++){t+=1.25;api.sample(i<6?hit:g,[0,0,0],1/800,q);if(i%13===12){const queue=raf;raf=[];for(const [,fn]of queue)fn(t)}}};
 const current=()=>root.querySelectorAll('button[data-choice]').find(b=>b.attrs['aria-current']==='true');
 return {api,get,tick,slowFrames,spoken,finishVoice(){voicePlaying=false},voicePlaying:()=>voicePlaying,coach,feedMotion,tapMotion,actualControls:()=>actualControls,lastFrame:()=>lastFrame,music:()=>music,mute(value){w.BallZMasterSound.muted=value;muteListener?.(value)},hide(value){document.hidden=value;events.visibilitychange?.()},renders:()=>renders,current,store,sim:()=>runningSim,phase(next){context.phase=next?'ready':'off';context.calDone=next;api.setReady(next)},event(a){api.action(a);if(!firstLesson&&get('raceAlignSkip')&&!get('raceAlignSkip').hidden)get('raceAlignSkip').click()},motionReady(){status='ready';callbacks.onReady();if(greenGo&&api.state==='align')api.action('start')},green(){api.action('start')},motionStatus(state,progress){status=state;callbacks.onStatus({state,progress})},motionSteer(v){callbacks.onSteer(v)},motionThrottle(v){callbacks.onThrottle(v)},motionPauseHint(v){callbacks.onPauseHint(v)},key(key,kind='keydown'){windowEvents[kind]?.({key,preventDefault(){}})},motionFault(reason){status='waiting';callbacks.onFault(reason)},mode:()=>mode,recenters:()=>recenters,home:()=>home};
}
const saveKey='ballz-racing-sprint-v1';
{
 const h=harness();h.api.enter();assert.equal(h.api.state,'setup');assert.equal(h.current().dataset.course,'coast');
 h.event('menu');assert.equal(h.api.state,'setup','undisplayed shake cannot leave race setup');assert.equal(h.home(),0);
 h.api.startDemo();assert.equal(h.api.state,'countdown');h.tick(3.3);assert.equal(h.api.state,'race');h.tick(4);
 assert(h.sim().progress>0);
 h.event('menu');assert.equal(h.api.state,'paused');h.event('menu');assert.equal(h.api.state,'paused','undisplayed shake cannot resume race');const paused=h.sim().progress;h.tick(2);assert.equal(h.sim().progress,paused);
 h.event('select');assert.equal(h.api.state,'countdown');h.tick(3);assert.equal(h.api.state,'race');h.tick(3);
 h.api.leave();assert.equal(h.api.active,false);
 // Races are short: leaving one ends it and nothing is offered later.
 assert(!h.store.has(saveKey));assert(!h.api.hasSaved);assert.equal(h.api.resumeSaved,undefined);
 h.api.enter();h.api.startDemo();assert.equal(h.api.state,'countdown','quick launch starts a new race');assert.equal(h.sim().progress,0);
 h.tick(65);assert.equal(h.api.state,'results');assert(!h.store.has(saveKey));
 assert.match(h.get('raceDialogTitle').textContent,/^[1-4](st|nd|rd|th) place!$/);assert.match(h.get('raceOverlay').textContent,/(Gold|Silver|Bronze) medal/);assert.match(h.get('raceOverlay').textContent,/First race recorded!/);assert(h.get('raceDialogInner').querySelector('.race-medal-emblem'));assert.equal(h.get('raceDialogInner').querySelector('.race-star-art').children.length,Physics.TRACKS.coast.gates.length);assert(h.get('raceDialogInner').querySelector('.race-result-details'));
 const records=JSON.parse(h.store.get('ballz-racing-driver-records-v2'));assert(Physics.validTrace(records['coast-r3-easy-demo-kart'].trace,Physics.TRACKS.coast.length,true));assert(['bronze','silver','gold'].includes(records['coast-r3-easy-demo-kart'].medal));
 h.event('select');assert.equal(h.api.state,'countdown','race again is primary result action');assert(h.get('raceIntroRivals').hidden,'rival introduction appears only once');h.tick(4);assert(h.get('raceGhostDelta').hidden,'no constant PB telemetry on Coast');assert(h.lastFrame().opponents.some(o=>o.ghost),'ghost is still rendered');h.sim().progress=h.sim().track.length-150;h.tick(.1);assert(!h.get('raceGhostDelta').hidden,'PB gap appears on final stretch');
}
{
 const h=harness({paired:true});h.api.enter();assert.equal(h.mode(),'nav');
 h.event('select');assert.equal(h.api.state,'align','choose one course and drive directly');assert.equal(h.mode(),'steer');assert.equal(h.recenters(),1,'new race acquires a fresh grip');
 h.tick(5);assert.equal(h.api.state,'align','never countdown without fresh neutral');
 h.motionReady();h.tick(.35);h.motionFault('stale');h.tick(1.5);assert.equal(h.api.state,'align','fresh-neutral timer canceled on signal loss');
 h.motionReady();h.tick(1.0);assert.equal(h.api.state,'countdown');h.tick(4);assert.equal(h.api.state,'race');assert(['left','right','hold'].includes(h.coach.gesture),'real next marker teaches one steering action');
 h.tick(3);h.motionFault('stale');assert.equal(h.api.state,'paused');assert.equal(h.mode(),'nav');assert.equal(h.coach.gesture,null);
 const progress=h.sim().progress;h.tick(3);
 h.event('select');assert.equal(h.api.state,'align');assert.equal(h.recenters(),2,'explicit Continue must acquire a fresh grip, not require the old pose');h.tick(1.5);assert.equal(h.api.state,'align','resume still waits for fresh motion');h.motionReady();h.tick(4);assert.equal(h.api.state,'race');
 h.phase(false);assert.equal(h.api.state,'paused','disconnect pauses automatically');
 assert(h.sim().progress>=progress,'a dropped ball keeps the race while you reconnect');
 h.phase(true);h.event('select');assert.equal(h.api.state,'align');
 h.api.leave();
 h.api.enter();assert.equal(h.api.state,'setup');h.event('select');assert.equal(h.api.state,'align','a new race never asks about an old one');assert(!h.store.has(saveKey));
}
{
 // Saves from before this change are cleared and never offered.
 const oldConfig={course:'metro',mode:'turbo',players:2,physical:false};
 const old=JSON.stringify({v:1,config:oldConfig,driver:0,results:[],sim:new Physics.Race(oldConfig).save()});
 const store=new Map([[saveKey,old],['ballz-racing-pref-v1',JSON.stringify(oldConfig)]]);
 const h=harness({store});h.api.enter();assert.equal(h.get('raceParty'),null);
 assert.equal(h.current().dataset.course,'metro','retains the old track preference');
 assert(!h.api.hasSaved);assert(!store.has(saveKey));
 h.event('select');assert.equal(h.api.state,'countdown');h.tick(4);
 assert.equal(JSON.parse(store.get('ballz-racing-pref-v1')).players,1);
 assert.equal(JSON.parse(store.get('ballz-racing-pref-v1')).mode,'turbo');assert(!store.has(saveKey));
}
console.log('Racing UI: guest launch, resume and replay, hold-before-countdown, stale/connection pause, fresh resume, no saved races, old saves cleared and solo-only entry verified.');

{
 const h=harness();h.api.enter();h.get('raceHelp').click();h.event('select');
 assert.equal(h.api.state,'practice');assert.equal(h.get('racePracticePrompt').textContent,'Turn left');
 h.key('ArrowLeft');h.tick(.55);h.key('ArrowLeft','keyup');assert.equal(h.get('racePracticePrompt').textContent,'Turn right');
 h.key('ArrowRight');h.tick(.55);h.key('ArrowRight','keyup');assert.equal(h.get('racePracticePrompt').textContent,'Center the ball');
 h.tick(.55);assert.equal(h.api.state,'setup');assert.equal(h.get('raceDialogTitle').textContent,'You’re ready to race!');
 assert(!h.store.has(saveKey));h.event('select');h.api.startDemo();h.tick(3.5);
 assert(!h.get('raceCoach').hidden);assert(h.get('raceCoachDistance').textContent==='★');assert.equal(h.get('raceCoach').dataset.direction,'left');
 h.tick(55);assert.equal(h.api.state,'results');assert(h.store.has('ballz-racing-driver-records-v2'));
}
{
 const h=harness({paired:true});h.api.enter();h.get('raceHelp').click();h.event('select');assert.equal(h.api.state,'practice');
 h.tick(2);assert.equal(h.get('racePracticePrompt').textContent,'Hold it like a wheel');h.motionStatus('settling',.35);assert.equal(h.get('racePracticePrompt').textContent,'Hold still');assert.equal(h.get('racePracticeProgress').style.width,'35%');
 h.motionReady();h.motionSteer(-.6);h.tick(.3);h.motionFault('stale');h.tick(2);assert.equal(h.get('racePracticePrompt').textContent,'Hold it like a wheel');h.motionStatus('settling',.35);assert.equal(h.get('racePracticePrompt').textContent,'Hold still');assert.equal(h.get('racePracticeProgress').style.width,'35%');
 h.motionReady();h.motionSteer(-.6);h.tick(.55);assert.equal(h.get('racePracticePrompt').textContent,'Turn right');
 h.motionSteer(.7);h.tick(.55);assert.equal(h.get('racePracticePrompt').textContent,'Hold it like a wheel','steering-only lesson: no lean steps');assert(!h.get('racePracticeMatch').hidden);h.tick(.6);assert.equal(h.api.state,'practice','requires fresh grip');h.motionReady();assert.equal(h.get('racePracticePrompt').textContent,'Hold still');h.tick(.55);assert.equal(h.api.state,'setup');assert(!h.store.has(saveKey));
}
{
 const h=harness({paired:true});h.api.enter();h.get('raceHelp').click();h.event('select');h.phase(false);assert.equal(h.api.state,'setup');assert(!h.store.has(saveKey));
}
console.log('Racing optional steering school: keyboard, calibrated physical callbacks, held target thresholds, stale/disconnected recovery, next-star coaching and persistent star records verified.');

{
 const h=harness({paired:true});h.api.enter();h.get('raceMoreOptions').click();h.get('raceSpeedChoice').click();assert.equal(h.get('raceQuestion').textContent,'Choose your speed');
 h.event('right');h.event('select');assert.equal(h.get('raceQuestion').textContent,'Pick your track');assert(h.get('raceSpeedChoice').textContent.includes('Turbo'));h.event('select');assert.equal(h.api.state,'align');
}
console.log('Solo-first track launch, optional turbo, medal records and ghost replay verified.');

{
 const h=harness({paired:true});h.api.enter();h.get('raceMoreOptions').click();h.get('raceCup').click();assert.equal(h.get('raceQuestion').textContent,'Coral Cup');
 assert(h.get('raceChoices').querySelectorAll('button')[1].disabled);
 h.event('select');
 for(let i=0;i<3;i++){
  assert.equal(h.api.state,'align');h.motionReady();h.tick(4);assert.equal(h.api.state,'race');
  assert.equal(h.get('raceCornerScore').hidden,i===0);if(i>0)assert(h.get('raceCornerHits').textContent.endsWith('/ '+[0,2,4][i]));
  for(let k=0;k<3800&&h.api.state==='race';k++){
   const d=ballDriver(h.sim());h.motionThrottle(d.throttle);h.motionSteer(d.steer);h.tick(1/60);
  }
  assert.equal(h.api.state,'results');assert.equal(h.sim().position,1);assert.equal(h.sim().stars,7);
  if(i<2)h.event('select');
 }
 assert.equal(h.get('raceDialogTitle').textContent,'Coral Cup champion!');
 h.api.leave();h.api.enter();h.get('raceMoreOptions').click();h.get('raceGarage').click();assert.equal(h.get('raceQuestion').textContent,'Your garage');
 const paints=h.get('raceChoices').querySelectorAll('button');assert(paints.slice(0,4).every(p=>!p.disabled));assert(paints[4].disabled);paints[3].click();assert(h.get('raceChoices').querySelectorAll('button')[3].textContent.includes('Equipped'));
}
console.log('Coral Cup: all three heats, clean-corner goals, champion award, locked/unlocked liveries and equipment verified.');
{
 const h=harness();h.api.enter();h.api.startDemo();h.tick(3.5);
 const r=h.sim(),g=r.nextMarker,reach=g.width/2+.10;
 // Slightly inside the same green collection region drawn in the HUD.
 r.lane=g.lane+reach-.07;r.lateral=0;r.heading=0;h.tick(.05);
 assert.equal(h.get('raceCoachPrompt').textContent,'↑');
 assert.equal(h.get('raceCoach').dataset.direction,'center');
}
console.log('Coral Coast green gate and hold-line instruction agree.');

{
 const h=harness({paired:true,direct:true});h.api.enter();
 h.event('left');assert.equal(h.api.state,'setup','blue browses without launching a course');
 h.event('right');assert.equal(h.api.state,'setup','red browses without launching a course');
 h.event('select');assert.equal(h.api.state,'setup','first green arms choice');h.tick(.5);h.event('select');assert.equal(h.api.state,'align','fresh green confirms highlighted course');
 h.motionReady();h.tick(4);assert.equal(h.api.state,'race');h.tick(1);
 h.event('menu');assert.equal(h.api.state,'paused');
 const before=h.sim();h.event('select');assert.equal(h.get('raceDialogTitle').textContent,'Start over?');assert.equal(h.sim(),before,'green Start over asks, does not restart');
 h.event('left');assert.equal(h.get('raceDialogTitle').textContent,'Paused','blue cancels the confirmation');
 h.event('left');assert.equal(h.api.state,'align','one blue resumes');
 h.motionReady();h.tick(4);assert.equal(h.api.state,'race');h.tick(1);h.api.leave();
 h.api.enter();assert.equal(h.api.state,'setup');
 h.event('right');assert.equal(h.api.state,'setup','lobby red browses');
 h.api.leave();
}
console.log('Racing actual menu action dispatch: course browsing, green restart confirmation, and blue cancel/resume verified.');

{
 const h=harness({paired:true,direct:true});h.api.enter();h.event('select');h.tick(.5);h.event('select');
 assert.equal(h.get('raceDialogTitle').textContent,'Hold it like a wheel');
 assert.equal(h.get('raceInstruction').textContent,'Turn to steer');
 h.tick(.1);{const ring=h.get('raceAlignRing'),art=ring.querySelector('svg');assert.match(art.attrs['aria-label'],/blue on the left, red on the right, green stripe up the middle/);assert.equal(ring.dataset.live,'false','picture rocks to show the move until the grip settles');assert.equal(h.get('raceOverlay').querySelectorAll('img').length,0,'a drawn picture, not a photo');assert.equal(h.get('raceAlignGo').textContent,'Start');assert(!/toss/i.test(h.get('raceOverlay').textContent),'no toss on the hold screen');}
 h.motionReady();h.tick(4);assert.equal(h.api.state,'race');
 assert.equal(h.get('raceHint').textContent,'Turn to steer · Grab stars and pads');assert(!/lean/i.test(h.get('raceHint').textContent));
 h.motionPauseHint(true);assert(h.get('racePauseHint').textContent.includes('Tap blue again'));
 h.motionPauseHint(false);assert(h.get('racePauseHint').textContent.includes('Tap blue twice'));
 h.motionThrottle(1);h.tick(2);assert(h.sim().speed>25);
 h.motionThrottle(-.56);h.tick(1.6);assert(h.sim().speed>25,'steering only: leaning back never brakes or reverses');
 assert.notEqual(h.get('raceBoostLabel').textContent,'REVERSE');assert.notEqual(h.get('raceBoostLabel').textContent,'BRAKE');
 h.api.leave();
}
console.log('Racing UI: grip and simple directions persist, first tap acknowledgement, steady steering-only speed passed.');

{
 const h=harness({paired:true,readFirst:true});h.api.enter();h.event('select');
 assert.equal(h.api.state,'align');assert.equal(h.mode(),'off','cannot acquire grip before reading');
 h.motionReady();h.tick(2.45);assert.equal(h.api.state,'align');assert.equal(h.recenters(),0);
 h.tick(.12);assert.equal(h.mode(),'steer');assert.equal(h.recenters(),1);
 h.tick(2);assert.equal(h.api.state,'align','held-over ready event cannot launch');h.motionReady();h.tick(1);assert.equal(h.api.state,'countdown');
 console.log('Racing reading-first grip: correct pose before reading cannot launch, new grip after the window is required.');
}

{
 const h=harness({paired:true});h.api.enter();h.get('raceHelp').click();h.event('select');h.motionReady();h.motionSteer(-.6);h.tick(.55);
 assert.equal(h.get('racePracticePrompt').textContent,'Turn right');h.event('menu');assert.equal(h.api.state,'practice');assert.equal(h.get('racePracticePrompt').textContent,'Turn left');
 console.log('Racing practice Back returns to the prior steering instruction.');
}

{
 const h=harness();h.api.enter();h.tick(.5);const idle=h.renders();h.tick(2);
 assert.equal(h.renders(),idle,'reduced-motion lobby freezes the canvas');
 h.api.startDemo();h.tick(3.5);assert.equal(h.api.state,'race');
 const before=h.sim().time;h.slowFrames(1,10);
 assert(Math.abs(h.sim().time-before-1)<.01,'10 fps brief load does not slow race clock');
 h.event('back');h.tick(.2);assert.equal(h.api.state,'paused');const paused=h.renders(),time=h.sim().time;
 h.tick(2);assert.equal(h.renders(),paused,'paused canvas is not redrawn continuously');assert.equal(h.sim().time,time);
}
console.log('Smooth racing: low-refresh timing, reduced-motion lobby and frozen pause verified.');

{
 const h=harness({paired:true});h.api.enter();h.get('raceMoreOptions').click();h.get('raceTour').click();assert.equal(h.get('raceQuestion').textContent,'World Tour');
 assert(h.get('raceChoices').querySelectorAll('button')[1].disabled);h.event('select');
 for(const course of ['coast','alpine','metro']){
  assert.equal(h.api.state,'align');h.motionReady();h.tick(4);
  assert.equal(h.sim().track.id,course);
  for(let k=0;k<4300&&h.api.state==='race';k++){
   const d=ballDriver(h.sim());h.motionThrottle(d.throttle);h.motionSteer(d.steer);h.tick(1/60);
  }
  assert.equal(h.api.state,'results');console.log('Tour',course,h.sim().result());
  if(course!=='metro')h.event('select');
 }
 assert.equal(h.get('raceDialogTitle').textContent,'World Tour champion!');
 h.api.leave();h.api.enter();h.get('raceMoreOptions').click();h.get('raceGarage').click();assert(!h.get('raceChoices').querySelectorAll('button')[4].disabled);
}
console.log('World Tour: three tracks, progression and Aurora championship livery verified.');

{
 const h=harness({sound:true});h.api.enter();assert.equal(h.music(),null,'no game music in lobby');
 h.api.startDemo();h.tick(4);assert.equal(h.api.state,'race');const song=h.music();
 assert(song&&!song.paused&&song.src.includes('turbo-tags.mp3'));assert(song.volume<=.07);
 const r=h.sim();r.progress=r.track.length-130;r.rivals[0].progress=r.progress+8;r.rivals[1].progress=r.progress-75;r.rivals[2].progress=r.progress-80;
 h.tick(.5);assert(!h.get('raceRemaining')&&!h.get('raceFieldLegend'));assert(song.volume>.065&&song.volume<=.11);assert(song.playbackRate>1&&song.playbackRate<=1.075);
 h.mute(true);assert(song.paused);h.mute(false);assert(!song.paused);
 h.event('back');assert(song.paused);h.event('select');h.tick(3);assert(!song.paused);
 h.hide(true);assert(song.paused);h.hide(false);h.event('select');h.tick(3);
 h.tick(10);assert.equal(h.api.state,'results');assert(song.paused);
 assert(/ahead|behind|Photo finish/.test(h.get('raceDialogInner').textContent),'actual finish margin');
 h.api.leave();assert(song.paused);
}
{
 const h=harness({sound:true});h.api.enter();h.event('right');h.event('select');h.tick(4);assert.equal(h.sim().track.id,'alpine');assert.equal(h.music(),null,'new soundtrack only plays on Coral Coast');
}
console.log('Coral Coast finale: quiet soundtrack and acceleration, mute, pause, background, finish and non-Coast isolation verified.');

{
 const h=harness({reduced:false});h.api.enter();h.api.startDemo();h.tick(.1);
 assert.equal(h.api.state,'countdown');assert.equal(h.get('raceStartLights').dataset.count,'3');assert(!h.get('raceIntroRivals').hidden);assert(h.lastFrame().reveal>0);
 assert.equal(h.get('raceSpeed').textContent,'0');h.tick(1);assert.equal(h.get('raceStartLights').dataset.count,'2');assert(h.lastFrame().reveal<.4);
 h.tick(1);assert.equal(h.get('raceStartLights').dataset.count,'1');assert.equal(h.lastFrame().reveal,0);
 h.tick(1);assert.equal(h.api.state,'race','intro fits existing countdown');assert(!h.get('raceFieldMarkers').hidden);assert(!h.get('raceFieldLegend'));
 const r=h.sim();r.progress=500;r.rivals[0].progress=700;r.rivals[1].progress=350;r.rivals[2].progress=800;h.tick(.05);
 const y=id=>Number(h.get(id).attrs.cy);
 assert(y('raceMarker1')>y('raceMarkerYou')&&y('raceMarker0')<y('raceMarkerYou')&&y('raceMarker2')<y('raceMarker0'));
 assert(h.get('raceMapRoad').attrs.points.split(' ').length===65);assert(!h.get('raceRemaining'));
 const assertCleanHud=()=>{
  assert.equal(h.get('raceStage').dataset.coastHud,'true');assert(!h.get('raceCoach').hidden,'keeps the color-coded steering guide');
  for(const id of ['raceGear','raceSection','raceCornerScore','raceDriver','racePower'])assert(h.get(id).hidden,id+' is not competing with live guidance');
  for(const id of ['raceRank','raceClock','raceStars','raceSpeed','raceBoostLabel','raceFieldMarkers','racePause'])assert(!h.get(id).hidden,id+' remains');
 };
 assertCleanHud();
 h.event('back');assert.equal(h.api.state,'paused');assert(!h.get('raceHudChoice'));assert.equal(h.get('raceDialogInner').querySelectorAll('button[data-choice]').length,3,'one page of pause choices');
 h.event('select');h.tick(3);assert.equal(h.api.state,'race');assertCleanHud();
 // Real physics boost events select the effects; no new control inputs.
 const gate=r.track.gates.find(g=>g.distance>r.progress+1);r.progress=gate.distance-1;r.lane=gate.lane;r.speed=30;r.lateral=0;r.steer=0;h.tick(.1);
 assert.equal(h.lastFrame().boostStyle,'star');assert.equal(h.get('raceToast').dataset.boostStyle,'star');
 h.tick(60);assert.equal(h.api.state,'results');assert(h.get('raceDialogInner').querySelector('.race-replay-tip'));assert(h.get('raceDialogInner').querySelector('.race-medal-burst'));assert.equal(h.get('raceDialogInner').querySelectorAll('button[data-choice]').length,3);
 h.api.leave();h.api.enter();h.event('right');h.event('select');h.tick(4);
 assert.equal(h.sim().track.id,'alpine');assert.equal(h.get('raceStage').dataset.coastHud,'false');assert(!h.get('raceFieldMarkers').hidden);assert(h.get('raceStartLights').hidden);
 h.event('back');assert.equal(h.get('raceDialogInner').querySelectorAll('button[data-choice]').length,3,'Alpine pause uses the same three actions');assert(h.get('raceDialogInner').textContent.includes('Home'));
}
{
 for(const oldSetting of ['false','true']){
  const store=new Map([['ballz-racing-coast-minimal-hud-v1',oldSetting]]);
  const h=harness({store});h.api.enter();h.api.startDemo();h.tick(.2);assert.equal(h.lastFrame().reveal,0,'reduced motion has no camera reveal');h.tick(3);
  assert.equal(h.get('raceStage').dataset.coastHud,'true');assert(h.get('raceGear').hidden);h.api.leave();h.api.enter();h.api.startDemo();assert.equal(h.api.state,'countdown');h.tick(3);
  assert.equal(h.get('raceStage').dataset.coastHud,'true','legacy preference is ignored in the next race');assert(h.get('raceCornerScore').hidden);
 }
 const h=harness({paired:true,direct:true});h.api.enter();h.event('select');h.tick(.5);h.event('select');h.motionReady();h.tick(4);
 h.event('menu');h.event('right');assert.equal(h.api.state,'paused','first red asks for the same tap again');h.tick(.5);h.event('right');assert.equal(h.api.state,'setup','fresh red leaves to the tracks without a pause paging step');
 assert(!h.store.has(saveKey),'choosing a track ends the race');

}
console.log('Coral race-day: no added countdown delay, camera reveal/reduced motion, four real racer positions, unified HUD, legacy preference ignored, one-page pause and explicit direct resume, boost effects, result tip, medal and non-Coast isolation verified.');

{
 const h=harness({paired:true});h.api.enter();
 assert(h.get('raceSpeedChoice').hidden&&h.get('raceCup').hidden&&h.get('raceTour').hidden&&h.get('raceGarage').hidden);
 const deck=()=>h.get('raceChoices').querySelectorAll('button[data-course]').map(b=>b.dataset.course+':'+b.dataset.deck).join(' ');
 // The last track played is big in the middle; blue and red move the way the arrows point.
 assert.equal(deck(),'metro:left coast:big alpine:right');
 h.event('left');assert.equal(deck(),'metro:big coast:right alpine:right');h.event('right');h.event('right');assert.equal(deck(),'metro:left coast:left alpine:big');
 h.event('right');assert.equal(deck(),'metro:left coast:left alpine:big','the picture stays while red moves on to Race options');
 assert.equal(h.current().id,'raceMoreOptions');h.event('select');
 assert.equal(h.get('raceQuestion').textContent,'Race options');assert(!h.get('raceSpeedChoice').hidden&&!h.get('raceGarage').hidden&&h.get('raceParty')===null);
 assert.equal(h.get('raceBack').textContent,'Back');h.get('raceSpeedChoice').click();assert.equal(h.get('raceQuestion').textContent,'Choose your speed');assert.equal(Physics.MODES.turbo.name,'Turbo');h.get('raceBack').click();h.get('raceBack').click();
 assert.equal(h.get('raceQuestion').textContent,'Pick your track');assert(h.get('raceSpeedChoice').hidden);
 assert(h.get('raceBack').hidden,'no Home button on the track picker; toss and Esc still go home');
}
{
 // Track picker: plain Race options, no guessed lap times, and the badge's way to Controls really works.
 const h=harness({paired:true});h.api.enter();
 assert.equal(h.get('raceMoreOptions').textContent,'Race options');assert(!/~\d+s/.test(h.get('raceChoices').textContent));
 assert.equal(h.get('raceInputLabel').textContent,'Keep tapping red for Controls ↗');
 for(let i=0;i<8;i++)h.event('right');
 assert.equal(h.current().id,'raceHelp','red ends on Controls');h.event('select');assert(!h.get('raceOverlay').hidden,'green opens Controls');
}
{
 const h=harness({paired:true});h.api.enter();h.event('select');h.motionReady();h.tick(85);
 assert.equal(h.api.state,'results');h.phase(false);h.event('select');
 assert.equal(h.api.state,'paused');assert(JSON.parse(h.store.get('ballz-racing-pref-v1')).physical,'replay retains physical controller even disconnected');
 h.phase(true);h.event('select');assert.equal(h.api.state,'align');h.tick(2);assert.equal(h.api.state,'align');
 h.motionReady();h.tick(5);assert.equal(h.api.state,'race');
}
console.log('Ball navigation through isolated race options and disconnected physical replay/reconnect verified.');

{
 // Real production Racing -> real production SteeringControls. The only
 // simulated components are sensor packets, frame clock, renderer and audio.
 const h=harness({paired:true,realMotion:true});h.api.enter();h.event('select');
 h.feedMotion(5);assert.equal(h.api.state,'race');assert(h.actualControls().snapshot().health.driving);
 h.feedMotion(.5,15*Math.PI/180);const n=h.actualControls().neutral;
 h.tick(.42);assert.equal(h.api.state,'race');assert(h.get('raceOverlay').hidden);assert.equal(h.get('raceStage').dataset.motionHold,'true');
 const frozen=h.sim().time,position=h.sim().progress,rendered=h.renders();
 h.tick(.4);assert.equal(h.sim().time,frozen);assert.equal(h.sim().progress,position);assert.equal(h.renders(),rendered);assert(!h.get('raceMotionHold').hidden);
 h.feedMotion(.5,15*Math.PI/180);
 assert.equal(h.api.state,'race');assert(h.get('raceOverlay').hidden&&h.get('raceMotionHold').hidden);
 assert.equal(h.actualControls().neutral,n);assert(h.sim().time>frozen&&h.sim().time<frozen+.5,'no catch-up or time penalty');
 assert(h.api.diagnostics().events.some(e=>e.event==='auto-recovered'));
 h.tick(2.3);assert.equal(h.api.state,'paused');assert.equal(h.get('raceDialogTitle').textContent,'Paused');assert(h.get('raceMotionHold').hidden);
 const log=h.api.diagnostics().events;assert(log.some(e=>e.event==='pause'&&e.cause==='stale'));assert(log.some(e=>e.event==='fault'&&e.validGapMs>=2200));
 h.api.leave();
}
{
 const h=harness({paired:true,realMotion:true});h.api.enter();h.event('select');h.feedMotion(2);
 assert.equal(h.api.state,'countdown');h.tick(.4);const before=h.get('raceCountText').textContent;h.tick(.4);assert.equal(h.get('raceCountText').textContent,before);
 h.feedMotion(4);assert.equal(h.api.state,'race','countdown automatically recovers');
 h.get('racePause').click();assert.equal(h.api.diagnostics().events.at(-1).cause,'screen-button');
 h.api.leave();
}
console.log('Actual Racing + actual controller: brief signal hold freezes race, rivals, time, rendering and countdown; tilted sensor recovery resumes without overlay or new grip; sustained loss records cause and shows pause.');

// Drive a real paired race with an instrumented narrator. Visual guidance
// remains active as each star passes; only the speed-bump warning is voiced midrace.
{
 const h=harness({paired:true,narration:true});h.api.enter();h.event('select');h.motionReady();h.tick(4.5);
 assert.equal(h.api.state,'race');
 assert(!h.get('raceCoach').hidden);assert(h.get('raceCoachDistance').textContent==='★');
 for(let k=0;k<4200&&h.api.state==='race';k++){const d=ballDriver(h.sim());h.motionThrottle(d.throttle);h.motionSteer(d.steer);h.tick(1/60)}
 assert.equal(h.api.state,'results');assert.equal(h.sim().position,1,'a skillful driver still earns the winning narration');
 const said=h.spoken.filter(e=>e.state==='race').map(e=>e.words);
 assert.equal(said[0],'Game on');
 assert(!said.some(w=>/lean|bump|slow/i.test(w)),'steering-only races: Ryan never asks to lean or slow down: '+said);
 assert(!said.some(w=>/\b(red|blue|green|yellow)\b/i.test(w)),'Ryan never says a colour in Racing');
 assert(h.spoken.some(e=>e.state==='align'&&/steering wheel/i.test(e.words)));
 assert(h.spoken.some(e=>e.state==='results'&&/driving|win|race/i.test(e.words)));
 console.log('Race narration: visual star guidance kept, one start cue, no lean or bump warnings (no colours), and one result cue.');
}

{
 const h=harness({paired:true,narration:true});h.api.enter();h.event('select');h.motionReady();h.tick(4.5);
 h.get('racePause').click();assert.equal(h.api.state,'paused');h.event('select');assert.equal(h.api.state,'align');
 h.motionReady();h.tick(4.5);assert.equal(h.api.state,'race');
 assert.equal(h.spoken.filter(e=>e.state==='align'&&/steering wheel/.test(e.words)).length,1,'routine resume does not repeat the grip lesson');assert(h.spoken.filter(e=>e.state==='align').every(e=>/steering wheel/.test(e.words)),'hold screen narration names no colour');
 assert.deepEqual(h.spoken.filter(e=>e.state==='race'&&!/^Lean backward/.test(e.words)).map(e=>e.words),['Game on'],'resume does not repeat the start cue');
 // Exercise the ordinary-result branch independently of finishing position.
 const actualResult=h.sim().result.bind(h.sim());h.sim().result=()=>({...actualResult(),position:2});
 h.motionThrottle(1);h.tick(85);assert.equal(h.api.state,'results');
 assert.equal(h.spoken.filter(e=>e.state==='results').length,0,'an ordinary first recorded loss earns no generic praise');
}
console.log('Racing narrator: routine resume and ordinary non-winning result stay quiet.');


{
 const h=harness({paired:true,firstLesson:true});h.api.enter();h.event('select');const race=h.sim();
 assert.equal(h.get('raceDialogTitle').textContent,'Hold it like a wheel');assert(!h.get('raceDialogInner').querySelector('.race-driving-guide'));
 h.motionReady();h.tick(1);assert.equal(h.api.state,'practice');assert.equal(h.get('racePracticeArt').dataset.motion,'left');assert.equal(h.sim(),race);
 h.motionSteer(-.7);h.tick(.55);assert.equal(h.get('racePracticeArt').dataset.motion,'right');
 h.motionSteer(.7);h.tick(.55);assert.equal(h.get('racePracticePrompt').textContent,'Hold it like a wheel');assert(!h.get('racePracticeMatch').hidden);h.tick(.6);assert.equal(h.api.state,'practice');assert.equal(h.recenters(),2);
 h.motionReady();h.tick(.55);assert.equal(h.api.state,'countdown');assert.equal(h.sim(),race);assert.equal(race.time,0);
 assert.equal(h.store.get('ballz-race-driving-practice-v1'),undefined,'no permanent lesson suppression');
}
{
 const h=harness({paired:true,firstLesson:true});h.api.enter();h.event('select');h.motionReady();h.tick(1);const race=h.sim();
 assert.equal(h.get('racePracticeSkip').textContent,'Skip');assert.equal(h.get('racePracticeSkip').attrs['aria-label'],'Skip, tap red');h.event('lesson-skip');assert.equal(h.api.state,'align');assert.equal(h.sim(),race);h.tick(2);assert.equal(h.api.state,'align');
 h.motionReady();h.tick(1);assert.equal(h.api.state,'countdown');assert.equal(h.sim(),race);
}
console.log('Every racing lesson: one animated action at a time, fresh neutral before launch, skip safely re-aligns, race preserved.');

{
 const h=harness({paired:true,narration:true});h.api.enter();h.event('select');h.motionReady();h.tick(4.5);
 const r=h.sim();assert.equal(r.steerOnly,true);assert.equal(r.brakes.length,0,'no speed bumps');assert.equal(r.turns.length,0,'no sharp-turn slides');
 r.speed=r.mode.target;h.motionThrottle(-1);h.tick(1.5);assert(r.speed>r.mode.target*.97,'leaning back never slows the kart');assert(!r.reverseIntent);
 assert.notEqual(h.get('raceCoachDistance').textContent,'BUMP');assert(!h.spoken.some(e=>/bump|lean/i.test(e.words)));
 assert(!/BRAKE|REVERSE/.test(h.get('raceDialogInner').textContent||''));
 console.log('Steering-only Ball2 race: no bumps, no turn slides, leaning back never brakes or reverses.');
}

{
 // Real controller at the same 800 Hz as the hardware. The final grip may
 // differ from the original one; the old <.10 throttle gate stranded players.
 const h=harness({paired:true,firstLesson:true,realMotion:true,readFirst:true});const rad=Math.PI/180;
 h.api.enter();h.event('select');h.feedMotion(4,0,10*rad);
 assert.equal(h.api.state,'practice');assert.equal(h.get('racePracticePrompt').textContent,'Turn left');
 h.feedMotion(3,-40*rad,10*rad);assert.equal(h.get('racePracticePrompt').textContent,'Turn right');
 h.feedMotion(3,40*rad,10*rad);assert.equal(h.get('racePracticePrompt').textContent,'Hold it like a wheel');assert(!h.get('racePracticeMatch').hidden);
 h.feedMotion(3,-8*rad,-8*rad);assert.equal(h.api.state,'countdown','fresh wheel grip succeeds despite a slightly different turn and lean than the first grip');
 assert(Math.abs(h.actualControls().neutral+8*rad)<.01);assert(Math.abs(h.actualControls().steer)<.1);assert(Math.abs(h.actualControls().throttle)<.1);
 console.log('Real 800 Hz tutorial: final fresh grip with different pitch reaches countdown; explicit movement and result labels.');
}

{
 const h=harness({paired:true,direct:true});h.api.enter();h.get('raceHelp').click();h.tick(.2);
 h.event('left');assert(h.get('raceOverlay').hidden,'blue goes back from help');h.get('raceHelp').click();h.event('select');assert.equal(h.api.state,'practice');
 assert.equal(h.get('racePracticeSkip').textContent,'Skip');assert.equal(h.get('racePracticeSkip').attrs['aria-label'],'Skip, tap red');h.event('lesson-skip');assert.equal(h.api.state,'setup');
 console.log('Racing lesson: green Practice, blue Back, red skip and sensor-owned progress verified.');
}

{
 // Old completion marker must not suppress any future fresh race lesson.
 const h=harness({paired:true,firstLesson:true,store:new Map([['ballz-race-driving-practice-v1','true']])});
 h.api.enter();h.event('select');assert.equal(h.get('raceAlignSkip').textContent,'Skip');h.motionReady();h.tick(1);assert.equal(h.api.state,'practice');
 h.event('lesson-skip');h.motionReady();h.tick(4.2);assert.equal(h.api.state,'race');
 h.event('menu');h.event('select');assert(!h.get('raceAlignSkip'),'resume does not repeat instructions');h.motionReady();h.tick(3.5);assert.equal(h.api.state,'race');
 h.sim().progress=h.sim().track.length-1;h.sim().speed=20;h.tick(.5);assert.equal(h.api.state,'results');h.event('select');assert.equal(h.get('raceAlignSkip').textContent,'Skip');h.motionReady();h.tick(1);assert.equal(h.api.state,'practice','race again repeats lesson');
}
{
 const h=harness({paired:true,firstLesson:true,realMotion:true,readFirst:true});h.api.enter();h.event('select');h.feedMotion(.3);h.tapMotion('red');assert.equal(h.api.state,'align');assert(h.get('raceAlignSkip').hidden,'one red tap skips during initial reading');h.feedMotion(4);assert.equal(h.api.state,'countdown');
}
{
 const h=harness({paired:true,firstLesson:true,realMotion:true,readFirst:true});h.api.enter();h.event('select');h.feedMotion(4);assert.equal(h.api.state,'practice');h.feedMotion(.3);h.tapMotion('red');assert.equal(h.api.state,'align','one red tap skips inside the lesson');h.feedMotion(4);assert.equal(h.api.state,'countdown');
}
// Ryan never names a colour in Racing.
{const src=require('fs').readFileSync('dist/racing/game.js','utf8'),said=[...src.matchAll(/(?:gripWords=|practiceMoves=|const words=)[^\n]*/g)].map(m=>m[0]).join(' ');
 for(const quote of said.match(/["'][A-Z][^"']*["']/g)||[])assert(!/\b(red|blue|green)\b/i.test(quote),'Ryan says no colour in Racing: '+quote);}
console.log('Racing instructions repeat on replays; one red tap skips during reading and practice without bypassing fresh grip.');

{
 // Narration keeps its pictured step on-screen even when motion is already correct.
 const h=harness({paired:true,firstLesson:true,narration:true,voiceBusy:true});h.api.enter();h.event('select');
 assert.equal(h.spoken.at(-1).words,"Hold your ball like a steering wheel.");h.motionReady();h.tick(2);assert.equal(h.api.state,'align');
 h.finishVoice();h.tick(.1);assert.equal(h.api.state,'practice');assert.equal(h.spoken.at(-1).words,'Turn left.');
 h.motionSteer(-.7);h.tick(.7);assert.equal(h.get('racePracticePrompt').textContent,'Turn left');h.motionSteer(0);h.finishVoice();h.tick(.1);assert.equal(h.spoken.at(-1).words,'Turn right.');
 h.motionSteer(.7);h.tick(.7);h.motionSteer(0);h.finishVoice();h.tick(.1);assert.equal(h.spoken.at(-1).words,"Hold your ball level.");
 h.tick(.6);h.motionReady();h.tick(.7);assert.equal(h.api.state,'practice','final grip cannot cut off Ryan');h.finishVoice();h.tick(.1);assert.equal(h.api.state,'countdown');
}
{
 const h=harness({paired:true,firstLesson:true,narration:true,voiceBusy:true});h.api.enter();h.event('select');assert(h.voicePlaying());h.event('lesson-skip');assert(!h.voicePlaying(),'red skip interrupts the lesson on request');h.motionReady();h.tick(1);assert.equal(h.api.state,'countdown');
}
console.log('All driving instructions use Ryan; motion completion waits for speech, explicit skip stops it, and muted play remains unblocked.');

{
 // The wheel hold screen waits for green once the grip has settled.
 const h=harness({paired:true,greenGo:false});h.api.enter();h.event('select');assert.equal(h.api.state,'align');
 assert.equal(h.get('raceAlignGo').dataset.ready,'false');
 h.motionReady();h.tick(3);assert.equal(h.api.state,'align','a settled grip waits for green');
 assert.equal(h.get('raceDialogTitle').textContent,'Tap green to go');assert.equal(h.get('raceAlignGo').dataset.ready,'true');assert.equal(h.get('raceAlignRing').dataset.matched,'true');
 h.green();h.tick(1.2);assert.equal(h.api.state,'countdown','green starts');
}
{
 // An early green tap is kept until the grip is ready; a dropped grip clears it.
 const h=harness({paired:true,greenGo:false});h.api.enter();h.event('select');
 h.green();h.tick(2);assert.equal(h.api.state,'align','never starts before a fresh grip');
 h.motionReady();h.tick(1.2);assert.equal(h.api.state,'countdown');
 const g=harness({paired:true,greenGo:false});g.api.enter();g.event('select');g.green();g.motionFault('flight');g.motionReady();g.tick(2);assert.equal(g.api.state,'align','a dropped ball needs a new green tap');
 g.key('Enter');g.tick(1.2);assert.equal(g.api.state,'countdown','Enter works as green');
}
{
 // Real controller: the drawn wheel turns with the ball, and a real green tap starts.
 const h=harness({paired:true,realMotion:true,greenGo:false}),rad=Math.PI/180;h.api.enter();h.event('select');
 const ring=h.get('raceAlignRing'),wheel=ring.querySelector('g.race-hold-wheel');
 assert.equal(ring.dataset.live,'false');assert.equal(wheel.style.transform||'','');
 h.feedMotion(1.5);assert.equal(h.api.state,'align');assert.equal(ring.dataset.live,'true','grip settled: the picture follows the ball');
 h.feedMotion(.6,30*rad);const turned=Number(/rotate\((-?[\d.]+)deg\)/.exec(wheel.style.transform)?.[1]);assert(Math.abs(turned-30)<1.5,'turning right turns the drawn wheel right: '+wheel.style.transform);
 h.feedMotion(.6,-25*rad);assert(/rotate\(-2[0-9]/.test(wheel.style.transform),'turning left turns it left');
 h.feedMotion(.6);h.tapMotion('green');h.feedMotion(1.5);assert.equal(h.api.state,'countdown','one real green tap starts the race');
}
console.log('Wheel hold screen: waits for green, remembers an early tap, Enter works, drawn wheel turns with the real ball, real green tap starts.');

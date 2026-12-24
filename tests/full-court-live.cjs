const assert=require('node:assert/strict'),M=require('../dist/court-games/model.js'),fs=require('node:fs'),vm=require('node:vm');
const Pose=require('../dist/console-controls/living-ball.js');
const steady={mag:1,vertical:1,spd:0,g:[0,0,0],dt:.01,tilt:0};
function push(m,patch,duration,dt=.01){let event=null;for(let i=0;i<Math.round(duration/dt);i++)event=m.push({...steady,...patch,dt})||event;return event}
const spinning={mag:.10,vertical:.10,g:[20*Math.PI,0,0],spd:20*Math.PI};
const liftSignal={mag:1.55,vertical:1.55};
for(const dt of [.00125,.01,.02]){
 const shot=new M.SpinShot(),arm=()=>{shot.reset();push(shot,{},.22,dt);assert.equal(shot.phase,'ready')},launch=()=>{arm();push(shot,liftSignal,.04,dt)};
 arm();push(shot,{g:[20,0,0],spd:20},.7,dt);assert.equal(shot.phase,'ready','hand spin not a release');
 arm();push(shot,liftSignal,.04,dt);push(shot,{mag:.62,vertical:.62,g:[20,0,0],spd:20},.3,dt);assert.equal(shot.phase,'ready','supported flick never enters flight');
 launch();assert.equal(push(shot,spinning,.30,dt),null,'airborne rotation is provisional, no shot yet');assert.equal(shot.phase,'flight');assert(Math.abs(shot.turns-3)<.02);
 assert.equal(push(shot,liftSignal,.04,dt),'shot','qualified flight commits at sustained flight end');assert.equal(shot.phase,'released');
 assert.equal(push(shot,{},.18,dt),null,'no catch or settle required');
 assert.equal(shot.phase,'released');assert(Math.abs(shot.turns-3)<.02);assert(!push(shot,spinning,.09,dt),'one shot per release');
 arm();assert.equal(push(shot,spinning,.12,dt),'retry','drop without upward lift fails');
 launch();push(shot,spinning,.05,dt);assert.equal(push(shot,liftSignal,.04,dt),'retry','brief hand unload cannot qualify even with fast spin');
 launch();push(shot,{mag:.12,vertical:.12},.16,dt);assert.equal(push(shot,liftSignal,.04,dt),'retry','nonspinning toss can retry');
 launch();push(shot,spinning,.10,dt);push(shot,{...spinning,g:[0,-20*Math.PI,0]},.10,dt);push(shot,{...spinning,g:[0,0,20*Math.PI]},.10,dt);assert(Math.abs(shot.turns-3)<.02,'forward, backwards and changed-axis rotation all add equally');assert.equal(push(shot,liftSignal,.04,dt),'shot');assert.equal(push(shot,{},.18,dt),null);
 launch();push(shot,spinning,.14,dt);push(shot,{...spinning,g:[-20*Math.PI,0,0]},.14,dt);assert(Math.abs(shot.turns-2.8)<.02,'opposite rotation adds instead of cancelling');assert.equal(push(shot,liftSignal,.04,dt),'shot');assert.equal(push(shot,{},.18,dt),null);
 launch();push(shot,spinning,.30,dt);assert.equal(push(shot,{},.48,dt),'shot','soft return without impact completes exactly one shot');assert(!push(shot,{},.48,dt),'no duplicate after soft return');
 launch();push(shot,spinning,.30,dt);assert.equal(push(shot,{mag:5.4,vertical:5.4},.04,dt),'shot','landing magnitude does not erase valid flight');assert.equal(push(shot,{},.18,dt),null);
 launch();push(shot,spinning,.30,dt);assert.equal(push(shot,liftSignal,.04,dt),'shot');assert.equal(push(shot,spinning,.06,dt),null,'second unload cannot duplicate a committed shot');
 launch();assert.equal(push(shot,spinning,.96,dt),null,'recorded-length flight does not expire');assert(Math.abs(shot.turns-9.6)<.03);assert.equal(push(shot,liftSignal,.04,dt),'shot');assert.equal(push(shot,{},.18,dt),null);
}
// A repeating in-hand down/up rhythm need not stop between bounces.
for(const dt of [.00125,.01,.02]){
 const rhythm=new M.Dribble({rhythm:true});push(rhythm,{},.25,dt);
 assert(!push(rhythm,{mag:2.2,vertical:2.2},.08,dt),'upward pulse without down stroke cannot count');
 let count=0;for(let i=0;i<3;i++){
  assert(!push(rhythm,{mag:.60,vertical:.60},.13,dt),'down stroke is not a dribble alone');
  assert(rhythm.bounce>0.6,'ball moves toward the virtual floor before reversal');
  if(push(rhythm,{mag:1.5,vertical:1.5},.07,dt))count++;
 }
 assert.equal(count,3,'three distinct down/up strokes, no between-stroke hold');
 assert(!push(rhythm,{},.6,dt),'no phantom dribble after the last rebound');
 assert.equal(rhythm.bounce,0,'ball returns to hand');
 rhythm.reset();push(rhythm,{},.25,dt);push(rhythm,{mag:.60,vertical:.60},.1,dt);assert(push(rhythm,{mag:9,vertical:9},.02,dt),'a qualified downstroke can rebound without an arbitrary force cutoff');assert(!push(rhythm,{},.4,dt),'rebound only counts once');
}
// The production directional detector must tolerate ordinary wrist drift,
// gentle acceleration, short catch impacts, and no additional arm/pause.
for(const dt of [.00125,.01,.02]){
 const d=new M.Dribble({rhythm:true,directional:true});
 const motion=(vertical,horizontal,seconds,spd=0)=>push(d,{vertical,mag:Math.hypot(vertical,horizontal),spd},seconds,dt);
 assert(!motion(2.5,0,.04),'standalone impact cannot advance');
 assert(!motion(.82,.10,.10),'gentle downstroke alone cannot advance');
 assert(motion(1.20,.12,.07),'gentle supported rebound counts');
 motion(1,0,.12);
 assert(!motion(.65,.08,.035),'first part of a downstroke');
 motion(.98,.30,.02,5); // Brief sideways/rotation sample must not erase the stroke.
 assert(!motion(.62,.09,.05));
 assert(motion(1.40,.14,.04),'noisy wrist motion counts');
 motion(1,0,.12);
 assert(!motion(.10,.05,.10),'low-g unload alone does not award a dribble');
 assert(motion(3.2,.22,.02),'qualified downstroke plus short bounce impact counts');
 motion(1,0,.18);
 for(let i=0;i<4;i++){
  assert(!motion(.60,.65,.10));assert(!motion(1.50,.65,.07));motion(1,0,.15);
 }
 d.reset();
 assert(!motion(.70,.07,.08));assert(motion(1.32,.07,.04),'recovery requires no separate still period');
}
const skill=new M.Match({junior:true,motionPlay:true,skillShots:true});
skill.dribble();skill.aimShot(.98);assert(!skill.aimOnTarget);assert(skill.shoot(3));assert.equal(skill.phase,'miss');assert.equal(skill.score,0);assert(!skill.shoot());const locked=skill.shotResult.offset;skill.aimShot(-1);assert.equal(skill.shotResult.offset,locked,'aim is frozen after release');skill.next();skill.steer(skill.target);skill.tick(1.5);skill.next();
skill.dribble();skill.dribble();skill.aimShot(skill.aimTarget);assert(skill.aimOnTarget);skill.shoot(3);assert.equal(skill.phase,'basket');assert.equal(skill.score,2);
for(const [turns,kind,make] of [[1,'short',false],[2.75,'swish',true],[3,'swish',true],[3.25,'swish',true],[4,'long',false]]){
 const b=new M.Match({junior:true,motionPlay:true,skillShots:true});b.dribble();
 assert(!b.shoot(),'physical mode fails closed without measured rotations');
 assert(b.shoot(turns));assert.equal(b.shotResult.kind,kind);assert.equal(b.shotResult.make,make);assert.equal(b.score,make?2:0);
}
const C=require('../dist/court-games/full-court-camera.js'),origin={x:1,y:2.2,z:12};
assert(Math.abs(C.shotFlightPosition(origin,.78,{offset:locked,make:false,kind:'rim-out'}).x-locked)<1e-9);
assert(C.shotFlightPosition(origin,1.3,{offset:locked,make:false,kind:'rim-out'}).x>locked);
assert.equal(C.shotFlightPosition(origin,.78,{offset:0,make:true,kind:'swish'}).x,0);
assert(C.shotFlightPosition(origin,.78,{offset:0,depth:-1,make:false,kind:'short'}).z<C.RIM_Z);
assert(C.shotFlightPosition(origin,.78,{offset:0,depth:.7,make:false,kind:'long'}).z>C.RIM_Z);
const lift=new M.LiveLift();push(lift,{mag:.55,vertical:.55},.10);assert(lift.offset<-.06,'live negative vertical response before dribble confirms');push(lift,{mag:1.6,vertical:1.6},.18);const moving=lift.offset;assert(moving>-.5,'rebound reverses motion');push(lift,{},.8);assert(Math.abs(lift.offset)<.03,'no drift once still');
// Supported side sweeps and defensive raises never rely on absolute position.
for(const dt of [.00125,.01,.02]){
 const side=new M.SideSweep(),raise=new M.GuardRaise(),rest={side:0};
 push(side,rest,.20,dt);assert(!push(side,{side:-.24},.08,dt),'side acceleration alone is not a crossover');
 assert.equal(push(side,{side:.23},.08,dt),-1,'leftward held sweep and braking');
 assert(!push(side,rest,.30,dt),'no duplicate on settling');
 side.reset();push(side,rest,.20,dt);push(side,{side:.29,mag:.20},.12,dt);assert(!push(side,{side:-.25},.08,dt),'airborne movement cannot cross over');
 side.reset();push(side,rest,.20,dt);push(side,{side:.28,mag:1.03,spd:10,g:[10,0,0]},.12,dt);assert(!push(side,{side:-.27},.08,dt),'hand spin is not a sweep');
 push(raise,rest,.16,dt);assert(!push(raise,{side:0,mag:1.32,vertical:1.32},.08,dt),'lift alone is not a contest');
 assert.equal(push(raise,{side:0,mag:.79,vertical:.79},.07,dt),true,'supported up-and-stop movement can contest');
 assert(!push(raise,rest,.40,dt),'no repeated contest while still');
 raise.reset();push(raise,rest,.16,dt);push(raise,{side:0,mag:1.32,vertical:1.32},.08,dt);assert(!push(raise,{side:0,mag:.12,vertical:.12},.08,dt),'a toss is not a contest');
}
const live=new M.Match({junior:true,motionPlay:true,skillShots:true,liveCourt:true});
assert.equal(live.shotPoints,2);assert(live.crossover(-1));assert.equal(live.hand,-1);assert.equal(live.crossovers,1);assert.equal(live.dribbles,0);assert.equal(live.score,0);
const rivalBefore=live.rivalLane;live.tick(.25);assert.equal(live.rivalLane,rivalBefore,'rival reacts late to crossover');
live.tick(1);assert.notEqual(live.rivalLane,rivalBefore,'defender resumes chase');
live.dribble();live.aimShot(live.aimTarget);assert(live.shoot(3));assert.equal(live.score,2);live.next();live.steer(-1);live.tick(1);live.steer(live.target);live.tick(.4);assert.equal(live.phase,'stop');live.next();
// Second possession has a changing rival lane instead of a static target.
live.tick(.2);assert(live.crossover(-1));live.dribble();live.dribble();live.aimShot(live.aimTarget);assert(live.shoot(3));live.next();
const initialTarget=live.target;live.steer(1);for(let i=0;i<35;i++){live.tick(.08);assert(Number.isFinite(live.rivalLane))}
assert.notEqual(live.target,initialTarget,'rival feints in response to player');
for(let i=0;i<50&&!live.guardWindow&&live.phase==='defend';i++){live.steer(live.target>=0?-1:1);live.tick(.08)}
assert(live.guardWindow,'rival winds up for a shot');live.steer(live.target);assert(live.contest());assert.equal(live.phase,'stop');assert.equal(live.result,'block');assert.equal(live.blocks,1);live.next();
live.steer(0);while(live.phase==='drive')live.dribble();assert.equal(live.shotPoints,3,'final spot is behind the visible arc');live.aimShot(live.aimTarget);const prior=live.score;assert(live.shoot(3));assert.equal(live.score-prior,3);assert.equal(live.shotResult.points,3);
assert.equal(M.shotValue(0,.25),2);assert.equal(M.shotValue(0,.38),3);
const spatial=new M.Match({junior:true,motionPlay:true,skillShots:true,liveCourt:true});
assert(!spatial.roomPose(2,0),'out-of-bounds frames rejected');assert(spatial.roomPose(.15,.25));assert.equal(spatial.driveFraction,0,'room motion alone grants no forward distance');spatial.dribble();assert.equal(spatial.phase,'drive','a measured approach alone is not a dribble or a shot');
assert(spatial.roomPose(.15,.95));assert.equal(spatial.phase,'shoot','confirmed position plus real dribble reaches shooting spot');assert.equal(spatial.score,0);
console.log('Live court: supported side sweeps, raises, crossover hand switch and defender lag, reactive rival attack and contest, geometry-based 3-pointer, optional room position gating.');
const m=new M.Match({junior:true,motionPlay:true});
assert.equal(m.attackEnd,0);assert(m.driveStart>m.driveEnd);assert(!m.shoot());
for(let i=0;i<3;i++){
 assert.equal(m.attackEnd,i?1:0,'switch basket after first round');
 for(let j=0;j<m.driveGoal;j++)assert(m.dribble());
 assert.equal(m.phase,'shoot');assert.equal(m.lane,m.target,'dribble brings child into open lane');const launch=m.lane;m.steer(1);assert.equal(m.lane,launch,'release not ruined by wrist orientation');assert(m.shoot());assert(!m.shoot());
 m.next();m.steer(m.target);m.tick(.9);assert(m.retreating);assert.equal(m.defenseProgress,0);m.tick(.49);assert.equal(m.phase,'stop');m.next()
}
assert.equal(m.phase,'finish');assert.equal(m.score,6);assert.equal(m.stops,3);
console.log('Spin shots at 50/100/800 Hz, hand spins, drops, nonspinning toss, strong impact, live vertical response, assisted drive, side switch, and controlled retreat passed.');

function runtime({narration=false,devDemo=true,realPause=false}={}){
 let t=1000,raf=[],seq=0,picture=null,events={};
 const match=(n,s)=>{
  const m=/^([a-z]+)?(?:\.([\w-]+))?(?:\[([^\]]+)\])?$/i.exec(s.trim());
  if(!m)return false;
  return (!m[1]||n.tagName===m[1].toUpperCase())&&(!m[2]||n.className.split(/\s+/).includes(m[2]))&&(!m[3]||(m[3]==='hidden'?n.hidden:m[3].startsWith('data-')?Object.hasOwn(n.dataset,m[3].slice(5).replace(/-([a-z])/g,(_,x)=>x.toUpperCase())):false));
 };
 class Node{
  constructor(tagName='div'){
   this.tagName=tagName.toUpperCase();this.children=[];this.dataset={};this.style={setProperty(){}};this.className='';this.hidden=false;this.disabled=false;this.attrs={};this.events={};this.parentElement=null;this._text='';
   this.classList={toggle:(k,v)=>{const c=new Set(this.className.split(/\s+/).filter(Boolean));if(v)c.add(k);else c.delete(k);this.className=[...c].join(' ')},add:k=>this.classList.toggle(k,true),remove:k=>this.classList.toggle(k,false),contains:k=>this.className.split(/\s+/).includes(k)};
  }
  get lastElementChild(){return this.children.filter(c=>typeof c==='object').at(-1)||null}
  get firstElementChild(){return this.children.find(c=>typeof c==='object')||null}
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

 const root=new Node('section');root.id='court-games';
 function byId(id,n=root){if(n.id===id)return n;for(const c of n.children)if(typeof c==='object'){const result=byId(id,c);if(result)return result}return null}
 const document={hidden:false,getElementById:id=>byId(id),createElement:tag=>new Node(tag),addEventListener:(k,fn)=>{events[k]=fn}};
 const w={
  BallZDevDemo:devDemo,BallZCourtModel:M,BallZFullCourtCamera:C,BallZArcadeCourt:{Scene:class{draw(o){picture={arcade:o.round.score,remaining:o.round.remaining,attempts:o.round.attempts,gate:o.gate.phase}}}},BallZBasketballPhysics:require('../dist/basketball/physics.js'),BallZBasketballScene:{Scene:class{draw(){}}},
  BallZFullCourtScene:{Scene:class{reset(){}draw(model,options){picture={phase:model.phase,score:model.score,count:model.dribbles,shotAim:model.shotAim,aimLock:model.aimLock,shotResult:model.shotResult,lane:model.lane,hand:model.hand,crossovers:model.crossovers,room:model.hasRoom,blocks:model.blocks,target:model.target,rivalStage:model.rivalStage,activePlayer:model.activePlayer,passes:model.passes,passOptions:model.passOptions,passFlight:model.passFlight,possession:model.possession,assists:model.assists,...options}}}},
  BallZLivingBall:{axis:Pose.axis},BallZMasterSound:{muted:true},
  BallZMenuMotion:{ButtonNavigation:class{start(){}stop(){}push(){}frame(){return null}},BluePauseGesture:realPause?require('../dist/console-controls/motion-menu-core.js').BluePauseGesture:class{reset(){}push(){return null}}},
  BallZInternet:{MotionInput:class{}}
 };
 const coaching={gesture:null,opts:null,events:[]};w.BallZLiveCoach={show(host,gesture,opts){assert(opts.valid());coaching.gesture=gesture;coaching.opts=opts;if(opts.success)coaching.events.push({gesture,words:opts.words});},hide(){coaching.gesture=null;coaching.opts=null}};
 const moveCard={shown:null,note:'',show(o){moveCard.shown=o},hint(t){moveCard.note=t},success(){},bump(){},hide(){moveCard.shown=null}};w.BallZMoveCard={create:()=>moveCard};
 const requests=[];if(narration)w.BallZVoice={courtCue(mode,title,opts){if(!opts.valid||opts.valid())requests.push({mode,title,state:w.BallZCourtGames?.state,at:t});return true;},stop(){},discard(){}};
 const context={document,window:w,navigator:{},console,localStorage:{getItem(){return null},setItem(){}},performance:{now:()=>t},
  requestAnimationFrame:fn=>{raf.push([++seq,fn]);return seq},cancelAnimationFrame:id=>{raf=raf.filter(x=>x[0]!==id)},showPage:()=>w.BallZCourtGames.leave(),ImpactDetector:require('../dist/motion-events.js').ImpactDetector,ShakeDetector:class{}};
 vm.runInNewContext(fs.readFileSync('dist/court-games/game.js','utf8'),context);
 const api=w.BallZCourtGames,q0=[Math.SQRT1_2,0,0,Math.SQRT1_2],g0=[0,0,0];
 function frame(){const q=raf;raf=[];for(const [,fn]of q)fn(t)}
 function sample(seconds,mag=1,gyro=g0,q=q0,side=0,forward=0,dt=.01){const [w,x,y,z]=q,a=[2*(x*y+w*z),1-2*(x*x+z*z),2*(y*z-w*x)].map(v=>v*9.81*mag);a[1]+=side*9.81;const n=Math.hypot(a[0],a[2]);if(n>0){const f0=-a[2]/n,f2=a[0]/n;a[0]+=f0*forward*9.81;a[2]+=f2*forward*9.81;}
  for(let i=0;i<Math.round(seconds/dt);i++){t+=dt*1000;api.sample(a,gyro,dt,q);frame()}
 }
 function aim(target=.5,q=q0){
  for(let i=0;i<500;i++){
   const el=byId('cgAim');
   if(el.dataset.ready==='true'&&Number(el.dataset.position)>=target&&Number(el.dataset.position)<target+.022){sample(.02,1,g0,q,-2.4);sample(.28,1,g0,q);assert(picture.aimLock,'physical blue tap locks aim');return picture.aimLock}
   sample(.01,1,g0,q)
  }
  assert.fail('timing meter never reached requested position')
 }
 function advance(seconds){for(let i=0;i<Math.round(seconds/.01);i++){t+=10;frame()}}
 return {api,root,get:byId,sample,aim,advance,frame,requests,coaching,moveCard,now:()=>t,picture:()=>picture,key:key=>events.keydown({key,preventDefault(){},stopPropagation(){}})}
}
{
 const h=runtime();h.api.setReady(true);h.api.enter();h.get('cgFull').click();h.sample(.5);
 assert.equal(h.root.dataset.fcPhase,'drive');assert(h.get('cgDemo').hidden,'paired controls are hidden');assert.match(h.get('cgDetail').textContent,/Down, then up.*in your hands/);assert(!h.get('cgKey').textContent.includes('Pass'),'initial coach teaches one motion');assert.equal(h.picture().showPassHint,false);assert.equal(h.coaching.gesture,'dribble');
 h.sample(.10,.60);assert(h.picture().liveOffset<0,'real vertical response before dribble complete');assert.equal(h.picture().dribbles,0,'ball bounces without speculative court movement');assert.equal(h.picture().count,0);assert.equal(h.root.dataset.fcDribblePreview,'true');assert.equal(h.get('cgTitle').textContent,'Bring it up!');assert.equal(h.coaching.gesture,'up');
 h.sample(.07,1.50);h.sample(.18);assert.equal(h.picture().count,1);assert.equal(h.root.dataset.fcPhase,'drive');assert.equal(h.picture().showPassHint,false,'optional pass indicator stays hidden while learning the initial sequence');assert(h.coaching.events.some(e=>e.gesture==='dribble'&&e.words==='You did it.'),'the confirmed first dribble displayed feedback and requested praise');const first=h.picture().dribbles;h.sample(.12,.60);assert(h.picture().dribbles>=first);h.sample(.07,1.50);h.sample(.18);assert.equal(h.picture().count,2);const second=h.picture().dribbles;h.sample(.12,.60);assert(h.picture().dribbles>=second);h.sample(.07,1.50);h.sample(.18);assert.equal(h.picture().count,3);assert.equal(h.root.dataset.fcPhase,'shoot');assert.equal(h.get('cgTitle').textContent,'Lock aim');assert.equal(h.coaching.gesture,'tap-blue');assert(!h.get('cgAim').hidden,'visible original timing meter');assert.match(h.get('cgDetail').textContent,/Blue side up.*needle reaches green/);
 assert(!h.get('cgKey').textContent.includes('Green · Shoot'));
 assert(h.get('cgKey').textContent.includes('3 spins')&&!h.get('cgKey').textContent.includes('Catch'),'shooting target and catch instructions remain visible');
 h.key(' ');h.sample(.16);assert.equal(h.picture().score,0,'keyboard does not override physical release');
 h.sample(.25,1,[12,0,0]);assert.equal(h.root.dataset.fcPhase,'shoot','held spins do not launch');
 h.sample(.20);h.sample(.04,1.55);h.sample(.30,.12,[20*Math.PI,0,0]);h.sample(.04,1.55);h.sample(.18);assert.equal(h.picture().score,0,'even a complete toss cannot shoot before aim lock');
 assert(h.aim(.5).green);assert.equal(h.picture().score,0,'blue tap cannot score');assert(h.get('cgAim').hidden);assert.match(h.get('cgDetail').textContent,/Too many or too few is a miss/);h.sample(.20);h.sample(.04,1.55);const q1=[Math.SQRT1_2,Math.SQRT1_2,0,0];
 h.sample(.10,.12,[20*Math.PI,0,0],q1);h.sample(.10,.12,[0,-20*Math.PI,0],q1);h.sample(.10,.12,[0,0,20*Math.PI],q1);
 assert.equal(h.root.dataset.fcPhase,'shoot','three turns in flight alone cannot register a shot');assert.equal(h.picture().score,0);
 assert.equal(h.picture().shotStage,'flight');assert(h.get('cgKey').textContent.includes('3 spins'));assert(!h.get('cgProgress').hidden,'live spin progress visible');
 assert(h.picture().axis.every((x,i)=>Math.abs(x-Pose.axis(q1)[i])<1e-6),'render uses current sample, not predicted quaternion');
 h.sample(.04,1);assert.equal(h.picture().score,2,'sustained flight end commits without hold');
 h.sample(.16);assert.equal(h.root.dataset.fcPhase,'basket','qualified flight commits once');assert.equal(h.picture().score,2);assert(Math.abs(h.picture().shotResult.turns-3)<.02);
 assert.equal(h.get('fcYou').textContent,'0','visual scoreboard waits for rim');
 assert.equal(h.root.dataset.fcQuiet,'true');assert.equal(h.root.dataset.fcHighlight,'none');assert.equal(h.get('cgTitle').textContent,'Shot in the air');
 h.sample(.88);assert.equal(h.get('fcYou').textContent,'2');assert.equal(h.root.dataset.fcHighlight,h.picture().shotResult.perfect?'perfect':'make');
 h.api.setReady(false);assert.equal(h.api.state,'pause');h.advance(2);h.api.setReady(true);h.get('cgResume').click();h.sample(.45);
 assert.equal(h.get('fcYou').textContent,'2','no loss or duplication after reconnect');
}
{
 const h=runtime();h.api.setReady(true);h.api.enter();h.get('cgFull').click();h.sample(.5);
 h.sample(.10,.60);assert(h.picture().dribbleBounce>.35);h.sample(.06,1.50);
 assert.equal(h.picture().count,1,'confirmed reversal advances the player without extra stillness');
 h.sample(.20);for(let i=0;i<2;i++){h.sample(.12,.60);h.sample(.07,1.5);h.sample(.20)}const aim=h.aim(.90);assert(!aim.green&&aim.quality==='late');assert.equal(h.picture().score,0);
 h.sample(.20);h.sample(.04,1.55);
 const opposite=[Math.SQRT1_2,Math.SQRT1_2,0,0];h.sample(.30,.12,[0,0,-20*Math.PI],opposite);h.sample(.04,1.55);h.sample(.16);
 assert.equal(h.root.dataset.fcPhase,'miss','qualified three-spin release can miss if timing was late');
 assert.equal(h.picture().score,0);assert(h.picture().shotResult.offset>.4,'flight did not change the locked aim');
 h.sample(.88);assert.equal(h.get('fcYou').textContent,'0');assert.equal(h.get('cgTitle').textContent,'Airball!');
 h.sample(.90);assert.equal(h.root.dataset.fcPhase,'defend','miss passes possession like a made shot');
}
{
 const h=runtime();h.api.setReady(true);h.api.enter();h.get('cgFull').click();h.sample(.50);
 const neutral=[Math.SQRT1_2,0,0,Math.SQRT1_2];
 h.sample(.085,1,[0,0,0],neutral,-.25);h.sample(.08,1,[0,0,0],neutral,.24);
 assert.equal(h.picture().crossovers,1);assert.equal(h.picture().hand,-1);assert(h.picture().lane<-.3,'side sweep steers athlete');assert.equal(h.picture().count,0);
 assert(!h.get('cgKey').textContent.includes('Crossover'),'optional crossover coaching is deferred until the first dribble; actual crossover still works');
 h.sample(.5);assert(h.picture().lane<-.3,'recenter does not erase lateral move');
 // Alternating side sweeps can still cross over, but cannot earn travel.
 for(let i=0;i<4;i++){const dir=i%2===0?1:-1;h.sample(.085,1,[0,0,0],neutral,.25*dir);h.sample(.08,1,[0,0,0],neutral,-.24*dir);h.sample(.70)}
 assert(h.picture().crossovers>=3);assert.equal(h.picture().count,0);assert.equal(h.picture().dribbles,0);assert.equal(h.picture().phase,'drive');
 // A diagonal/rotational shake with enough vertical component to have
 // fooled the former down/up detector must not award any dribbles.
 for(let i=0;i<5;i++){h.sample(.12,.60,[0,0,0],neutral,.65);h.sample(.07,1.50,[0,0,0],neutral,-.65);h.sample(.20)}
 assert.equal(h.picture().count,0,'mixed-axis shaking cannot run down court');
 for(let i=0;i<4;i++){h.sample(.025,.60);h.sample(.025,1.50);h.sample(.18)}
 assert.equal(h.picture().count,0,'very brief vertical flicks cannot count as deliberate strokes');
 h.sample(.25);for(let i=1;i<=3;i++){h.sample(.12,.60,[0,0,0],neutral,.08);h.sample(.07,1.50,[0,0,0],neutral,-.08);h.sample(.20);assert.equal(h.picture().count,i)}
 assert.equal(h.picture().phase,'shoot','three actual directed down/up strokes are required');
 console.log('Full Court anti-shake: repeated crossovers, diagonal shakes and short flicks earn zero distance; 3 sustained vertical dribbles reach the shot.');
}
{
 const h=runtime();h.api.setReady(true);h.api.enter();h.get('cgFull').click();h.sample(.24);
 // Begin as soon as the initial ready grip is accepted; no hidden wait.
 const q=[Math.SQRT1_2,0,0,Math.SQRT1_2];
 h.sample(.10,.82,[0,0,0],q,.10);h.sample(.07,1.20,[0,0,0],q,-.12);
 assert.equal(h.picture().count,1,'soft first dribble after ready counts');
 h.sample(.12);
 h.sample(.035,.65,[0,0,0],q,.08);h.sample(.02,.98,[0,0,0],q,.30);h.sample(.05,.62,[0,0,0],q,.09);
 h.sample(.04,1.40,[0,0,0],q,-.14);assert.equal(h.picture().count,2,'brief lateral noise during a downstroke does not erase it');
 h.sample(.15);h.sample(.10,.10);h.sample(.01,3.2);assert.equal(h.picture().count,3,'quick rebound after unload counts');assert.equal(h.picture().phase,'shoot');
 console.log('Full Court: gentle strokes, brief sideways noise and quick rebounds advance without additional stillness.');
}

{
 const h=runtime();let forward=.25,valid=true;
 assert(h.api.setRoomSource(({phase,round})=>({calibrated:true,valid,phase,round,lane:.15,forward,at:h.now()})));
 h.api.setReady(true);h.api.enter();h.get('cgFull').click();h.sample(.50);assert(h.picture().room);
 assert(!h.api.setRoomSource(null),'room source cannot be replaced mid-game');
 h.sample(.10,.60);h.sample(.07,1.5);h.sample(.12);assert.equal(h.picture().count,1);assert.equal(h.picture().phase,'drive');
 forward=.96;h.sample(.20);assert.equal(h.picture().phase,'drive');for(let i=0;i<2;i++){h.sample(.12,.60);h.sample(.07,1.5);h.sample(.20)}assert.equal(h.picture().phase,'shoot');assert.equal(h.picture().score,0);
}
{
 const h=runtime();let valid=true;
 h.api.setRoomSource(({phase,round})=>({calibrated:true,valid,phase,round,lane:0,forward:.1,at:h.now()}));
 h.api.setReady(true);h.api.enter();h.get('cgFull').click();h.sample(.50);assert(h.picture().room);
 valid=false;h.sample(.45);assert.equal(h.api.state,'pause','stale room data stops gameplay safely');assert(h.get('cgOverlayText').textContent.includes('Room tracking paused'));
 h.get('cgResume').click();h.sample(.5);assert.equal(h.picture().room,false,'continue with normal Ball2 controls');
}
{
 const h=runtime();let defenseLane=1;
 h.api.setRoomSource(({phase,round})=>({calibrated:true,valid:true,phase,round,lane:phase==='defend'?defenseLane:0,forward:.96,at:h.now()}));
 h.api.setReady(true);h.api.enter();h.get('cgFull').click();h.sample(.50);
 for(let i=0;i<3;i++){h.sample(.12,.60);h.sample(.07,1.50);h.sample(.20)}h.aim(.5);h.sample(.20);h.sample(.04,1.55);h.sample(.30,.12,[20*Math.PI,0,0]);h.sample(.04,1.55);h.sample(.16);
 assert.equal(h.picture().score,2);h.sample(1.8);h.sample(5);
 assert.equal(h.picture().phase,'defend');assert.equal(h.picture().rivalStage,'shoot','rival visibly prepares a contested shot');
 defenseLane=h.picture().target;h.sample(.04);h.sample(.08,1.32);h.sample(.07,.79);
 assert.equal(h.picture().phase,'stop','supported physical raise during rival windup blocks shot');assert.equal(h.picture().blocks,1);
 assert.equal(h.root.dataset.fcQuiet,'true');assert.equal(h.root.dataset.fcHighlight,'none');assert.equal(h.get('cgTitle').textContent,'Watch the play');
 h.sample(.28);assert.equal(h.root.dataset.fcHighlight,'block');assert.equal(h.get('cgTitle').textContent,'Blocked!');
}
console.log('Rhythmic dribbles, floor-to-hand animation, deliberate aim, stable release, real misses and possession transition passed.');
console.log('Actual Full Court runtime: motion samples animate the ball before confirmation and advance the player only on committed dribbles, confirm flight and recovery before release, keep the live pose, update at rim, never use a green tap, and preserve the basket after reconnect.');

{
 const h=runtime();h.api.setReady(true);h.api.enter();h.get('cgFull').click();h.sample(.65);
 const q=[Math.SQRT1_2,0,0,Math.SQRT1_2];const id=h.picture().activePlayer;
 assert(!h.get('cgKey').textContent.includes('Pass'),'pass hint hidden until the first drive (actual pass remains available)');
 h.sample(.09,1,[0,0,0],q,0,.31);h.sample(.08,1,[0,0,0],q,0,-.25);
 assert.equal(h.picture().phase,'pass');h.sample(.50);assert.notEqual(h.picture().activePlayer,id);assert.equal(h.picture().passes,1);assert.equal(h.picture().score,0);assert.equal(h.picture().count,0);
 assert(!h.get('cgKey').textContent.includes('Pass'),'pass cooldown removes unavailable instruction');
 h.sample(.65);assert(!h.get('cgKey').textContent.includes('Pass'),'no optional hint before the first completed drive');for(let i=0;i<3;i++){h.sample(.12,.60);h.sample(.07,1.50);h.sample(.25)}
 assert.equal(h.picture().phase,'shoot','new ball carrier can continue the drive');
}
{
 const h=runtime();h.api.setReady(true);h.api.enter();h.get('cgArcade').click();assert.equal(h.api.state,'play','connected Arcade Basketball starts on court from the mode picker');h.sample(1);
 assert.equal(h.get('cgRound').textContent,'30s');assert.equal(h.picture().attempts,0);
 assert(h.get('cgLobby').hidden,'the extra Play screen is not shown');assert.equal(h.root.dataset.arcadeTeach,'true','court waits in grey for the first shot');assert.equal(h.moveCard.shown.verb,'1 clean spin!');assert.match(h.moveCard.shown.line,/not a full spin, is a miss/);assert.equal(h.moveCard.shown.gesture,'shoot');assert.equal(h.moveCard.shown.size,'big');assert.equal(h.coaching.gesture,null,'one card, not two');
 assert(!h.get('cgKey').textContent.includes('Catch'));
 h.sample(.30,1,[26,0,0]);assert.equal(h.picture().attempts,0,'held spin cannot start the clock');
 h.sample(.25);h.sample(.05,1.55);h.sample(.08,.12,[2*Math.PI/.24,0,0]);h.sample(.08,.12,[0,-2*Math.PI/.24,0]);h.sample(.08,.12,[0,0,2*Math.PI/.24]);assert(h.get('cgSpinRead').hidden,'no numerical spin overlay during shooting');h.sample(.04,1.55);
 assert.equal(h.picture().attempts,1,'flight end commits immediately');h.sample(.17);assert.equal(h.picture().attempts,1);assert.equal(h.picture().arcade,0);
 h.sample(.75);assert.equal(h.picture().arcade,2);assert.equal(h.get('cgPoints').textContent,'2');assert.equal(h.root.dataset.arcadeTeach,'false');h.sample(1.2);assert.equal(h.moveCard.shown.size,'chip','after the first basket the card is a chip');
 h.api.setReady(false);const time=h.picture().remaining;h.advance(2);assert.equal(h.api.state,'pause');h.api.setReady(true);h.get('cgResume').click();h.sample(.1);assert(Math.abs(h.picture().remaining-time)<.2);assert.equal(h.picture().arcade,2);
 h.sample(30);assert.equal(h.api.state,'finish');assert(h.get('cgOverlayText').textContent.includes('2 points'));
}
console.log('Actual route callbacks: Ball2 supported pass switches player, no false score; Arcade qualifying shot starts clock, score waits for rim, reconnect freezes time, results at buzzer.');

{
 const h=runtime(),q=[1,0,0,0];h.api.setReady(true);h.api.enter();h.get('cgFull').click();
 // Blue/red poles vertical: the player's ordinary grip must not block dribble.
 h.sample(.50,1,[0,0,0],q);for(let i=0;i<3;i++){h.sample(.12,.60,[0,0,0],q);h.sample(.07,1.50,[0,0,0],q);h.sample(.22,1,[0,0,0],q)}
 assert.equal(h.picture().count,3);assert.equal(h.picture().phase,'shoot');assert(!h.get('cgAim').hidden);
 assert(h.aim(.5,q).green,'tap aim does not require a red-left/blue-right grip')
}
console.log('Natural grip, total signed-independent multi-axis airborne travel, and blue timing aim are verified through production callbacks.');

// A real arcade callback reserves a last toss on release, not on catch.
{
 const h=runtime({narration:true});h.api.setReady(true);h.api.enter();h.get('cgArcade').click();assert.equal(h.api.state,'play','connected Arcade Basketball starts on court from the mode picker');h.sample(.6);
 const spin=[2*Math.PI/.30,0,0];
 h.sample(.04,1.55);h.sample(.30,.1,spin);h.sample(.04,1.55);h.sample(.18);h.sample(.75);
 assert.equal(h.picture().arcade,2);
 h.sample(h.picture().remaining-.20);h.sample(.04,1.55);h.sample(.30,.1,spin);
 assert.equal(h.picture().remaining,0);assert.equal(h.api.state,'play','buzzer waits for a previously released toss');
 assert.equal(h.requests.filter(e=>e.title==='Time!').length,1,'clock cue is requested on the buzzer even with a pending shot');
 assert.equal(h.requests.find(e=>e.title==='Time!').state,'play');
 h.sample(.04,1.55);h.sample(.18);h.sample(3.4);
 assert.equal(h.picture().arcade,6);assert.equal(h.api.state,'finish','last released basket scores before results');
 assert.equal(h.requests.filter(e=>e.title==='Time!').length,1,'result overlay must not request the buzzer voice again');
}
console.log('Arcade production callback: pre-buzzer release finishes after time, scores once, and then shows results.');

// Public mode cannot launch a demonstration, even through a deep link.
{
 const h=runtime({devDemo:false});h.api.enter();h.get('cgFull').click();
 assert.equal(h.api.state,'setup');assert.equal(h.get('cgDemoStart'),null);
 h.api.setReady(true);assert(h.get('cgBall'));h.get('cgBall').click();assert.equal(h.api.state,'play');
}
{
 const h=runtime({devDemo:true});h.api.enter();h.get('cgFull').click();
 assert(h.get('cgDemoStart'));h.get('cgDemoStart').click();assert.equal(h.api.state,'play');
}
{
 const h=runtime({devDemo:false});h.api.enter();
 assert.deepEqual(h.get('cgCards').children.map(b=>b.id),['cgArcade','cgFull']);
 assert.equal(h.get('cgFull').lastElementChild.textContent,'3v3 basketball · (beta)');
 h.api.setReady(true);assert.equal(h.get('cgArcade').dataset.bzConfirm,'twice','late connection arms the same deliberate motion confirmation');
 h.api.setReady(false);assert.equal(h.get('cgArcade').dataset.bzConfirm,undefined);
 h.get('cgArcade').click();
 assert.equal(h.api.state,'setup');assert.equal(h.get('cgDemoStart'),null);
 h.api.setReady(true);assert(h.get('cgBall'));h.get('cgBall').click();assert.equal(h.api.state,'play');assert.equal(h.get('cgRound').textContent,'30s');
}
console.log('Ball-first basketball: both modes require Ball2 in public use; explicit developer mode retains demo testing.');


// Courtside visual renderer: geometry, body poses and shot/ball position
// remain presentation-only. The real Match is never modified by drawing.
{
 const C=require('../dist/court-games/full-court-camera.js'),m=new M.Match({junior:true,motionPlay:true,skillShots:true,liveCourt:true,teamPlay:true,timedAim:true,dribblesPerDrive:3});
 const values=a=>assert(a.every(x=>typeof x!=='number'||Number.isFinite(x)),'nonfinite projected coordinate: '+a);
 const grad={addColorStop(...args){values(args)}};
 const common=new Proxy({}, {get(o,k){return k==='createLinearGradient'||k==='createRadialGradient'? (...args)=>{values(args);return grad}:k in o?o[k]:(...args)=>values(args)},set(o,k,v){o[k]=v;return true}});
 const priorDoc=global.document,priorBall=global.BallZLivingBall,axis=[.27,.82,.51];let seen=0;
 global.document={createElement:()=>({width:1,height:1,getContext:()=>common})};
 global.BallZLivingBall={draw(c,x,y,r,a){values([x,y,r]);assert.strictEqual(a,axis,'live axis is never replaced');seen++}};
 const cam=new C.CameraScene(),o={t:0,dt:.016,feedback:0,dribbles:0,pulse:0,axis,physical:true,liveOffset:0,shotStage:'ready',dribbleBounce:0,shotLift:0,noMotion:false};
 try{
  for(const [w,h] of [[1600,780],[1024,600],[375,590]]){
   cam.reset();const before=JSON.stringify(m);const g=cam.draw(common,w,h,1,m,o);assert.equal(JSON.stringify(m),before);
   const rim=g.point(0,C.RIM_Y,C.RIM_Z);assert(rim.x>0&&rim.x<w&&rim.y>5&&rim.y<h,'hoop stays on screen');
   for(const lane of [-1,0,1]){const q=C.cameraGeometry(w,h,lane*C.LX,6.6,{team:true}),u=q.point(lane*C.LX,1.8,6.6);assert(u.x>0&&u.x<w&&u.y>0&&u.y<h,'controlled athlete visible')}
  }
  const low=C.poseAthlete({action:'dribble',ballY:.24}),high=C.poseAthlete({action:'dribble',ballY:.91});
  assert(low.hipY<high.hipY&&low.hands[1][1]<high.hands[1][1],'body and hand react to real ball height');
  assert(C.poseAthlete({action:'defend'}).knees[1][0]>C.poseAthlete({action:'idle'}).knees[1][0],'defensive stance');
  assert(C.poseAthlete({action:'pass',passSide:1,passProgress:.3}).hands[1][0]>C.poseAthlete({action:'pass',passSide:-1,passProgress:.3}).hands[1][0]);
  assert.deepEqual(C.poseAthlete({noMotion:true,idlePhase:1}),C.poseAthlete({noMotion:true,idlePhase:4}),'reduced motion removes idle animation');
  assert(seen>=3,'live ball rendered on every view');
  if(m.canPass){assert(m.pass());const snapshot=JSON.stringify(m);cam.draw(common,1600,780,1,m,o);assert.equal(JSON.stringify(m),snapshot)}
 }finally{global.document=priorDoc;global.BallZLivingBall=priorBall}
 console.log('Courtside: landscape and portrait projection, visible rim and athlete, live ball height/axis, pass and defense poses, reduced motion, immutable match state passed.');
}

// The premium artwork path is tested separately from the procedural fallback.
// It is lazy, paints original pose textures, and consumes the exact live pose
// while leaving the match state immutable.
{
 const oldImage=global.Image,oldDoc=global.document,oldBall=global.BallZLivingBall;
 const key=require.resolve('../dist/court-games/full-court-camera.js'),prior=require.cache[key];
 const assets=[],draws=[];let balls=0;
 const values=a=>assert(a.every(x=>typeof x!=='number'||Number.isFinite(x)),'invalid artwork projection');
 const grad={addColorStop(...a){values(a)}};
 const ctx=new Proxy({}, {get(o,k){
  if(k==='createLinearGradient'||k==='createRadialGradient')return (...a)=>{values(a);return grad};
  if(k==='getImageData')return()=>({data:new Uint8ClampedArray(16)});
  if(k==='drawImage')return(s,...a)=>{values(a);if(a.length===8)draws.push(a.slice(0,4))};
  return k in o?o[k]:(...a)=>values(a);
 },set(o,k,v){o[k]=v;return true}});
 class FakeImage{set src(v){assets.push(v);this.complete=true;this.naturalWidth=1536;this.naturalHeight=1024}}
 global.Image=FakeImage;global.document={currentScript:{src:'https://example.invalid/court-games/full-court-camera.js'},createElement:()=>({width:1,height:1,getContext:()=>ctx})};
 const axis=[.22,.56,.80];global.BallZLivingBall={draw(c,x,y,r,a){values([x,y,r]);assert.strictEqual(a,axis);balls++}};
 delete require.cache[key];const C=require(key);
 try{
  assert.equal(assets.length,0,'basketball artwork does not load on other routes');
  const m=new M.Match({junior:true,motionPlay:true,skillShots:true,liveCourt:true,teamPlay:true,timedAim:true,dribblesPerDrive:3}),before=JSON.stringify(m);
  const scene=new C.CameraScene(),o={t:0,dt:.016,feedback:0,dribbles:0,pulse:0,axis,physical:true,liveOffset:0,shotStage:'ready',dribbleBounce:0,shotLift:0,noMotion:false};
  scene.draw(ctx,1600,780,1,m,o);assert.equal(JSON.stringify(m),before);
  assert.equal(assets.length,4);assert(draws.some(a=>a[0]===57&&a[2]===286),'back ready sprite drawn');
  assert(draws.some(a=>a[0]===87&&a[2]===231),'second athlete art drawn');
  draws.length=0;scene.draw(ctx,1600,780,1,m,{...o,t:250,liveOffset:-.3,dribbleBounce:1});assert(draws.some(a=>a[0]===414&&a[2]===309),'low live dribble sprite drawn');
  assert.deepEqual(C.selectAthletePose({back:true,action:'dribble',ballY:.25,handSide:-1}),{index:1,mirror:true});
  assert.equal(C.selectAthletePose({back:true,action:'gather',shootProgress:.4}).index,10);
  assert.equal(C.selectAthletePose({back:false,action:'contest'}).index,5);
  const running={back:true,action:'dribble',running:true,ballY:.25,handSide:1,gait:{phase:1.4,effort:.9}};
  const strideA=C.selectAthletePose(running),strideB=C.selectAthletePose({...running,gait:{phase:4.6,effort:.9}});
  assert.equal(strideA.index,9,'running uses real lifted-leg athlete artwork even with a low live ball');
  assert.equal(strideB.index,9);assert.notEqual(strideA.mirror,strideB.mirror,'alternate running legs each stride');
  assert.notEqual(C.selectAthletePose({...running,noMotion:true}).index,9,'reduced motion uses static stance');
  const runner=new M.Match({junior:true,motionPlay:true,skillShots:false,liveCourt:true,teamPlay:true,dribblesPerDrive:3}),runScene=new C.CameraScene();
  runScene.draw(ctx,1600,780,1,runner,o);const startingZ=runScene.uz;
  assert(runner.crossover(-1));runScene.draw(ctx,1600,780,1,runner,{...o,t:150,dt:.08});
  assert.equal(runScene.uz,startingZ,'crossover is lateral only on the actual visual court');
  assert(!runScene.players['you:0'].running);
  runner.dribble();runScene.draw(ctx,1600,780,1,runner,{...o,t:300,dt:.08,dribbles:.60,pulse:1});
  assert(runScene.uz>startingZ);assert(runScene.players['you:0'].running,'forward movement selects run cycle');

  assert.equal(C.selectAthletePose({back:false,number:23,action:'defend'}).index,14);
  assert.equal(C.selectAthletePose({back:true,action:'idle',gait:{effort:1,phase:2},noMotion:true}).index,0);
  assert.equal(JSON.stringify(m),before);assert(balls>=2);
  // The new textured mesh owns the wrist socket, independently of the
  // procedural fallback. A projection/unprojection round-trip must keep it
  // visually attached to the hand through movement, mirroring and resizing.
  const g=C.cameraGeometry(1600,780,0,6.6,{team:true,dolly:.2,zoom:1.02});
  const athlete={x:0,z:6.6,team:'you',number:'2',action:'dribble',back:true,handSide:1,ballY:.35,gait:{phase:1.4,effort:.8,lateral:.45,forward:.2},idlePhase:1.2};
  const right=C.spriteRig(g,athlete,{index:1,mirror:false}),left=C.spriteRig(g,{...athlete,handSide:-1},{index:1,mirror:true});
  assert(right&&left);assert.notEqual(right.material.image,right.atlas,'jersey ink is baked into a pose texture');assert.notEqual(right.material.image,left.material.image,'mirrored lettering has its own texture');assert.equal(right.material.image,C.spriteRig(g,athlete,{index:1,mirror:false}).material.image,'pose texture is cached');const r=right.socket(1),l=left.socket(-1);
  assert(r.x>g.point(0,0,6.6).x&&l.x<g.point(0,0,6.6).x,'hand socket follows mirrored dribble');
  const world=g.atDepth(r.x,r.y,6.74),roundtrip=g.point(world.x,world.y,world.z);
  assert(Math.hypot(roundtrip.x-r.x,roundtrip.y-r.y)<1e-6);
  const high=C.spriteRig(g,{...athlete,ballY:.92},{index:1,mirror:false}).socket(1);
  assert(high.y<r.y,'dribbling wrist rises with the ball');
  const saved=JSON.stringify(m),oldCX=scene.cx;m.steer(.8);scene.draw(ctx,1600,780,1,m,{...o,t:300,dt:.016});assert(Math.abs(scene.cx-oldCX)<.8,'camera eases, not jumps, on active steering');
  assert.equal(m.lane,.8,'visual camera cannot steer the model');
  // A complete demo basket uses the result-driven overlay and no new score
  // or motion mutations. Test the distinct defense and reverse basket paths.
  const demo=new M.Match({junior:true,motionPlay:true,skillShots:false,liveCourt:true,teamPlay:true,timedAim:false,dribblesPerDrive:3});
  while(demo.phase==='drive')demo.dribble();assert(demo.shoot());let snapshot=JSON.stringify(demo);
  scene.reset();for(const feedback of [.12,.5,.79,1.05,1.60])scene.draw(ctx,1600,780,1,demo,{...o,feedback,t:feedback*1000,dribbles:3});
  assert.equal(JSON.stringify(demo),snapshot);
  demo.next();snapshot=JSON.stringify(demo);scene.draw(ctx,375,590,1,demo,{...o,t:1800});assert.equal(JSON.stringify(demo),snapshot);
  console.log('Cinematic rendering: mirrored wrist sockets, exact projection, rising hand, camera easing, shot result and unchanged match verified.');
  console.log('Arena: lazy artwork, distinct original athlete textures, dribble/shot/defense poses, exact physical axis and immutable match passed.')
 }finally{global.Image=oldImage;global.document=oldDoc;global.BallZLivingBall=oldBall;if(prior)require.cache[key]=prior;else delete require.cache[key]}
}

// Presentation acceptance: a measured result can never look like the
// opposite result. The 3.82-spin handoff case is a valid miss at either value.
{
 const origin={x:1.8,y:2.2,z:12};
 for(const round of [0,2]){
  const b=new M.Match({junior:true,motionPlay:true,skillShots:true,liveCourt:true,teamPlay:true,timedAim:true,dribblesPerDrive:3});
  const lock=()=>{const meter=new M.AimMeter();meter.tick(.6,true);assert(meter.lock(.5));assert(b.lockTiming(meter))};
  for(let i=0;i<round;i++){while(b.phase==='drive')b.dribble();lock();assert(b.shoot(3.2));b.next();b.stop('pressure');b.next()}
  b.steer(0);while(b.phase==='drive')b.dribble();lock();
  const score=b.score;assert.equal(b.shotPoints,round===0?2:3);assert(b.shoot(3.82));assert.equal(b.shotResult.kind,'long');assert.equal(b.score,score);
  const before=JSON.stringify(b),result=b.shotResult,lip=C.shotFlightPosition(origin,.78,result),carom=C.shotFlightPosition(origin,1.10,result);
  assert(lip.z>C.RIM_Z+.25,'long shot strikes far lip, outside the hoop center');
  assert(Math.hypot(carom.x,carom.z-C.RIM_Z)>.55,'long shot caroms outside the cylinder');
  assert(carom.z>=lip.z,'long shot must not return through the net');
  assert.equal(JSON.stringify(b),before);
 }
 const short={kind:'short',make:false,depth:-.55,offset:0},wide={kind:'wide',make:false,offset:.6,depth:0},make={kind:'swish',make:true,depth:.03,offset:.03};
 assert(C.shotFlightPosition(origin,.99,short).z<C.RIM_Z-.65);
 assert(C.shotFlightPosition(origin,.99,wide).x>.6);
 const net=C.shotFlightPosition(origin,.99,make);
 assert(Math.abs(net.x)<.02&&Math.abs(net.z-C.RIM_Z)<.02&&net.y<C.RIM_Y-.43,'a real basket drops down center of net');
 assert.notEqual(C.selectAthletePose({action:'shoot',shootProgress:.12,back:true}).index,C.selectAthletePose({action:'shoot',shootProgress:.78,back:true}).index,'shooter returns to grounded pose before rim contact');
 const rival={x:-1,y:1.4,z:11},you={x:.7,y:1.3,z:6};
 assert.deepEqual(C.defensiveBallPosition(rival,you,0,'steal'),rival);
 assert.deepEqual(C.defensiveBallPosition(rival,you,.7,'steal'),you);
 assert.notDeepEqual(C.defensiveBallPosition(rival,you,.3,'block'),you);
 assert.deepEqual(C.defensiveBallPosition(rival,you,.7,'pressure'),rival,'pressure stop does not invent a steal');
 const fakeG={point:()=>({x:160,y:430,s:90})},rect={left:175,right:270,top:370,bottom:455};
 const tag=C.safePassTag(fakeG,{x:0,z:4},390,600,rect);assert(tag);
 assert(tag.x+tag.tw/2<rect.left,'pass badge relocates away from coach');
 console.log('Full Court presentation: 3.82-spin 2PT/3PT long miss, short/wide/swishes, grounded recovery, steal/block/pressure ball and coach-safe badge verified.');
}

// Camera and contact use the same visual result, including on an edge-lane
// attempt. The hoop and ball remain inside the TV-safe and phone-safe frame.
{
 const shooter={x:3.8,z:12.3},origin={...shooter,y:2.2},make={make:true,kind:'swish'};
 const f=C.shotFlightPosition(origin,.48,make),target=C.shotCameraTarget(shooter,f,.48);
 assert(target.x<shooter.x&&target.z>shooter.z&&target.z-shooter.z<=1.55);
 assert.deepEqual(C.shotCameraTarget(shooter,C.shotFlightPosition(origin,1.65,make),1.65),{...shooter,zoom:1});
 for(const [w,h] of [[1600,780],[1024,600],[375,590],[920,460]])for(const x of [-3.8,0,3.8])for(const z of [8,12.3,13.5])for(const t of [0,.15,.38,.58,.78,1,1.45]){
  const shooter={x,z},f=C.shotFlightPosition({...shooter,y:2.2},t,make),a=C.shotCameraTarget(shooter,f,t);
  const g=C.shotFrameGeometry(w,h,a.x,a.z,{team:true,dolly:.20,zoom:a.zoom},f,shooter);
  for(const p of [g.point(f.x,f.y+.165,f.z),g.point(f.x,f.y-.165,f.z),g.point(-1.12,4.17,C.RIM_Z+.42),g.point(1.12,4.17,C.RIM_Z+.42),g.point(x,0,z)]){
   assert(p.x>=w*.039&&p.x<=w*.961);assert(p.y>=h*(w>=1000&&h>=540&&w>=h?.139:.054)&&p.y<=h*.951);
  }
 }
 const impact=C.resultMoment('basket');assert.equal(impact,C.SHOT_CONTACT);
 const net=C.shotFlightPosition(origin,impact+.16,make);assert(net.y<C.RIM_Y);
 let minimum=Infinity,previous=Infinity,rebounded=false;
 for(let t=impact+.01;t<1.65;t+=.005){const y=C.shotFlightPosition(origin,t,make).y;assert(y>=.165);if(y>previous&&previous<.19)rebounded=true;minimum=Math.min(minimum,y);previous=y}
 assert(minimum<.19&&rebounded,'made ball contacts the floor and rebounds rather than hanging in the net');
 const from={x:-.6,y:1.6,z:10},hand={x:0,y:2.5,z:9};
 const stop=C.resultMoment('stop','block');assert.deepEqual(C.defensiveBallPosition(from,hand,stop,'block'),hand);
 assert(C.defensiveBallPosition(from,hand,stop+.15,'block').z<hand.z);
 assert.deepEqual(C.defensiveBallPosition(from,hand,C.resultMoment('stop','steal'),'steal'),hand);
 console.log('Bowling-inspired camera: TV-safe and phone-safe framing, ball-follow target, actual contact beats, floor rebound and quiet coach feedback passed.');
}

// Ball2 color passing uses the actual validated impact classifier, not
// another unqualified threshold or fake tap callback. Pause keeps priority.
{
 const {BluePauseGesture}=require('../dist/console-controls/motion-menu-core.js'),{ImpactDetector}=require('../dist/motion-events.js');
 const p=new BluePauseGesture(ImpactDetector),dt=1/800;
 const events=[];
 function feed(seconds,side=0,allow=true,rotation=0,mag=1){
  for(let i=0;i<Math.round(seconds/dt);i++){
   const e=p.push([mag*9.81,side*9.81,0],[rotation,0,0],dt,null,allow);if(e)events.push(e)
  }
 }
 const reset=()=>{p.reset();events.length=0;feed(.25)};
 reset();feed(.02,2.4);feed(.12);assert.deepEqual(events,[{tap:'red'}]);
 reset();feed(.02,-2.4);feed(.25);assert.equal(events.length,0,'blue waits for pause window');feed(.40);assert.deepEqual(events,[{tap:'blue'}]);
 reset();feed(.02,-2.4);feed(.20);feed(.02,-2.4);feed(.65);assert.deepEqual(events,[{pause:true}],'two blue taps only pause');
 reset();feed(.02,-2.4);feed(.10);feed(.08,0,true,9,.12);feed(.65);assert.deepEqual(events,[],'flight cancels pending blue');
 reset();feed(.02,-2.4);feed(.10);feed(.05,0,false);feed(.65);assert.deepEqual(events,[],'drive handoff or pass cooldown clears deferred blue');
 reset();feed(.02,-2.4,false);feed(.75,0,false);assert.deepEqual(events,[],'single blue stays inert outside team play');
 reset();feed(.02,2.4,false);feed(.75,0,false);assert.deepEqual(events,[],'other games retain red behavior');
 reset();feed(.02,-2.4,false);feed(.20,0,false);feed(.02,-2.4,false);feed(.65,0,false);assert.deepEqual(events,[{pause:true}],'ordinary double-tap pause unchanged');
}
{
 const m=new M.Match({junior:true,motionPlay:true,liveCourt:true,dynamicTeam:true,teamPlay:true,dribblesPerDrive:3});
 const initial=m.passOptions.map(p=>({...p})),ids=initial.map(p=>p.id),marks=m.markDepths.slice();
 let open=false,closed=false;
 for(let i=0;i<220;i++){m.tick(.02);open||=m.passOptions.some(p=>p.open);closed||=m.passOptions.some(p=>!p.open);assert.deepEqual(m.passOptions.map(p=>p.id),ids)}
 assert(m.passOptions.some((p,i)=>Math.abs(p.depth-initial[i].depth)>.06),'independent depth cuts');
 assert(m.markDepths.some((v,i)=>Math.abs(v-marks[i])>.025),'marks react to cuts');
 assert(open&&closed,'open passing windows earned by actual positional separation');
 const to=m.passOptions.find(p=>p.color==='blue'&&p.available),owner=m.activePlayer;
 assert(to);assert(m.pass(to.id));assert.equal(m.passFlight.to,to.id);assert.equal(m.activePlayer,owner,'control changes only on reception');assert.equal(m.score,0);
 const fromDepth=m.playerDepth;m.tick(.16);assert.equal(m.activePlayer,owner);assert.equal(m.playerDepth,fromDepth);
 m.tick(.25);assert.equal(m.activePlayer,to.id);assert(Math.abs(m.playerDepth-to.depth)<1e-8,'control follows real receiving spot');assert.equal(m.passes,1);assert.equal(m.dribbles,0);
 assert(!m.pass(owner),'cooldown prevents instant ping pong');
 for(let i=0;i<60;i++)m.tick(.02);
 assert(m.pass(owner),'give-and-go returns to original teammate');m.tick(.4);
 assert.equal(m.activePlayer,owner);assert(m.giveAndGo);assert.equal(m.assists,0);
 for(let i=0;i<3;i++)assert(m.dribble());assert.equal(m.phase,'shoot');assert(m.shoot());
 assert.equal(m.assists,1);assert.equal(m.giveAndGos,1);assert(m.shotResult.assisted);assert.equal(m.score,m.shotResult.points);
 m.next();assert.equal(m.phase,'defend');m.tick(.96);m.steer(m.attackLane+.40);assert(!m.trySteal(-1),'cannot swipe from across the court');
 m.steer(m.attackLane+.10);assert(!m.trySteal(1),'wrong direction cannot steal');assert(m.trySteal(-1));assert.equal(m.phase,'stop');assert.equal(m.steals,1);
 m.next();assert(m.fastBreak);assert(m.playerDepth<m.driveStart);assert.equal(m.dribbles,0);assert.equal(m.passes,2);
 // A calibrated room remains authoritative; passing isn't a position sample.
 const r=new M.Match({junior:true,motionPlay:true,liveCourt:true,dynamicTeam:true,teamPlay:true,dribblesPerDrive:3});
 assert(r.roomPose(.1,.15));assert(r.pass());r.tick(.4);assert.equal(r.lane,.1);assert.equal(r.roomForward,.15);assert.equal(r.dribbles,0);assert(r.hasRoom);
 // A genuinely open cutter can get an earlier shot after the tutorial.
 const cut=new M.Match({junior:true,motionPlay:true,liveCourt:true,dynamicTeam:true,teamPlay:true,dribblesPerDrive:3});cut.possession=1;cut.initCourt();cut.dribble();cut.teamLanes[1]=-.6;cut.teamDepths[1]=.29;cut.markLanes[1]=-.15;cut.markDepths[1]=.47;assert(cut.passOptions[0].open);assert(cut.pass(1));cut.tick(.4);assert.equal(cut.phase,'shoot');assert.equal(cut.dribbles,1);assert(cut.shotPressure<=.24);assert.equal(cut.score,0,'a smart pass unlocks a real shot, never a free basket');
}
{
 const h=runtime({realPause:true});const q=[Math.SQRT1_2,0,0,Math.SQRT1_2],g=[0,0,0];
 h.api.setRoomSource(({phase,round})=>phase==='defend'?{calibrated:true,valid:true,phase,round,lane:-.66,forward:0,at:h.now()}:null);
 h.api.setReady(true);h.api.enter();h.get('cgFull').click();h.sample(.5);
 const tap=(side)=>{h.sample(.02,1,g,q,side,0,1/800);};
 const still=(s)=>h.sample(s,1,g,q,0,0,1/800);
 tap(2.4);still(.18);assert.equal(h.picture().passes,0,'first drive keeps color passing out of the lesson');
 for(let i=0;i<3;i++){h.sample(.12,.60);h.sample(.07,1.50);h.sample(.25)}
 assert.equal(h.picture().phase,'shoot');h.aim(.5);h.sample(.20);h.sample(.04,1.55);h.sample(.30,.12,[20*Math.PI,0,0]);h.sample(.04,1.55);h.sample(.18);
 assert.equal(h.picture().phase,'basket');h.sample(5.4);assert.equal(h.picture().phase,'drive');assert.equal(h.picture().possession,1);assert(h.picture().showPassHint);
 still(.25);
 let red=h.picture().passOptions.find(p=>p.color==='red');assert(red.available);
 tap(2.4);still(.16);assert.equal(h.picture().phase,'pass','real red tap starts selected pass');assert.equal(h.picture().passFlight.to,red.id);
 still(.60);assert.equal(h.picture().activePlayer,red.id);assert.equal(h.picture().passes,1);assert.equal(h.picture().count,0);
 still(.40);let blue=h.picture().passOptions.find(p=>p.color==='blue');assert(blue.available);
 tap(-2.4);still(.20);assert.equal(h.picture().passes,1,'single blue is deferred');still(.80);assert.equal(h.picture().activePlayer,blue.id);assert.equal(h.picture().passes,2);
 still(.65);tap(-2.4);still(.20);tap(-2.4);still(.25);assert.equal(h.api.state,'pause');assert.equal(h.picture().passes,2,'double blue never moves possession');
}
{
 const m=new M.Match({junior:true,motionPlay:true,liveCourt:true,dynamicTeam:true,teamPlay:true,dribblesPerDrive:3});
 const axis=[.27,.82,.51],priorDoc=global.document,priorBall=global.BallZLivingBall,labels=[];
 const grad={addColorStop(){}},common=new Proxy({fillText(s,...args){assert(args.every(Number.isFinite));if(s==='RED'||s==='BLUE')labels.push(s)}},{get(o,k){return k==='createLinearGradient'||k==='createRadialGradient'?()=>grad:k in o?o[k]:(...a)=>{assert(a.every(x=>typeof x!=='number'||Number.isFinite(x))) }},set(o,k,v){o[k]=v;return true}});
 global.document={createElement:()=>({width:1,height:1,getContext:()=>common})};global.BallZLivingBall={draw(){}};
 try{for(const [w,h] of [[1600,850],[390,620]]){
  const cam=new C.CameraScene();labels.length=0;
  for(let i=0;i<24;i++){m.tick(.18);const snap=JSON.stringify(m);cam.draw(common,w,h,1,m,{t:i*180,dt:.18,feedback:0,dribbles:0,pulse:0,axis,physical:true,liveOffset:0,shotStage:'ready',dribbleBounce:0,shotLift:0,noMotion:false,showPassHint:true,coachBounds:{left:15,right:w*.25,top:90,bottom:240}});assert.equal(JSON.stringify(m),snap)}
  assert(labels.includes('RED')&&labels.includes('BLUE'),'both receiver colors reachable in '+w+'px layout');
 }}finally{global.document=priorDoc;global.BallZLivingBall=priorBall}
}
console.log('Dynamic 3v3: moving cuts and marks, stable receiver colors, real Ball2 red/blue taps and pause priority, give-and-go, assisted basket, swipe steal, fast break, room-preserving pass, and coach-safe TV/phone badges passed.');


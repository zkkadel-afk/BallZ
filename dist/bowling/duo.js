/* 2-Ball Bowling: two lanes side by side, one per ball. Each lane is a whole
   game of its own (pins, physics, controls, score, celebrations) and only
   reacts to its own ball; the lanes share the screen, the alley and the pause
   menu. Ball 1 arrives through the route's input, ball 2 through
   BallZSecondBall. Solo Bowling Club, its saves and its controls are untouched. */
(function(root,factory){
 const api=factory(root);
 if(typeof module==='object'&&module.exports)module.exports=api;
 else{root.BallZBowlingDuoCore=api;api.mount(root);}
})(typeof globalThis!=='undefined'?globalThis:this,function(root){
'use strict';
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const AIM=root.BallZBowlingControls?.SPORT_AIM??.028,POWER=root.BallZBowlingControls?.SHOT_POWER??72,MOVE=.4;
const NAMES=['Player 1','Player 2'];
// The ball's own status lines, in the same words solo Bowling Club uses.
const CUES=[
 [/Hold blue up/,'Blue on top','Hold it in your hands.','blue'],
 [/Slide left or right/,'Move','Blue moves left. Red moves right. Tap green to lock.','tap-sides'],
 [/Swing the arrow/,'Aim','Blue aims left. Red aims right. Tap green to lock.','tap-sides'],
 [/Set the green line down/,'Roll straight!','Green line down, red on your right.','roll'],
 [/Roll straight/,'Roll straight!','Keep it on the green line.','roll'],
 [/Roll a little farther/,'Roll a little farther','Give it one smooth push.','roll'],
 [/^Rolling/,'Rolling!','Stay on the green line.',''],
 [/come to rest/,null,'Let the ball stop.',''],
 [/Pick up Ball2/,null,'Pick up your ball.','pickup'],
 [/Hold Ball2 still|Watch your shot|green groove/,null,'Watch your shot.',''],
 [/Signal paused/,'Hold still','Waiting for ball signal.','hold']
];
function lineTitle(r){
 if(!r)return 'Watch the lane';
 const d=r.degrees;
 return Math.abs(d)<=5?'Super straight!':Math.abs(d)<=10?'Nice and straight!':d<0?'Curved left!':'Curved right!';
}
function frameText(rolls=[]){return rolls.map((n,i)=>{const sameRack=i===1&&rolls[0]!==10||i===2&&rolls[0]===10&&rolls[1]!==10;return sameRack&&rolls[i-1]+n===10?'/':n===10?'X':n===0?'–':String(n)}).join(' ');}
// Keyboard for play without balls: each lane has its own keys.
const KEYS=[{left:['a','A'],right:['d','D'],lock:['s','S','w','W']},{left:['ArrowLeft'],right:['ArrowRight'],lock:['ArrowDown','ArrowUp','Enter']}];
const KEY_HINT=['A  S  D','←  ↓  →'];
function keyFor(key){for(let i=0;i<KEYS.length;i++)for(const [action,list] of Object.entries(KEYS[i]))if(list.includes(key))return {lane:i,action};return null;}

/* One lane: its own rack, match and controller. Presentation and sound go
   out through hooks, so two lanes never share a single piece of state. */
class DuoLane{
 constructor({index=0,Physics=root.BallZBowlingPhysics,controls=null,frames=3,hooks={}}={}){
  this.index=index;this.Physics=Physics;this.controls=controls;this.hooks=hooks;this.bumpers=true;this.physical=false;this.offline=false;this.reset(frames);
 }
 emit(name,...args){const fn=this.hooks[name];if(typeof fn==='function')fn(this,...args);}
 reset(frames=this.frames){
  this.frames=frames;this.lane=new this.Physics.Lane();this.match=new this.Physics.Match([NAMES[this.index]||'Player'],frames);
  this.state='idle';this.streak=0;this.next=null;this.wait=0;this.stage='move';this.aim=0;this.position=0;this.hook=0;this.straight=null;
  this.lineResult=null;this.liveLine=null;this.lost=false;this.party=null;this.bumperHit=null;this.shotStart=10;this.impactAt=0;this.prompt={title:'',detail:'',gesture:''};
  return this;
 }
 get total(){return this.match.players[0].total;}
 get finished(){return this.match.finished;}
 get standing(){return this.lane.pins.filter(p=>p.standing).length;}
 get rolls(){return this.match.players[0].frames;}
 start(physical){this.physical=!!physical;if(this.physical)this.controls?.configure?.('sport');this.beginShot();}
 setPrompt(title,detail='',gesture=''){
  const p=this.prompt;if(p.title===title&&p.detail===detail&&p.gesture===gesture)return;
  this.prompt={title,detail,gesture};this.emit('prompt');
 }
 beginShot(){
  if(this.match.finished){this.state='done';this.controls?.stop?.();this.emit('change');return;}
  this.state='aim';this.stage='move';this.aim=0;this.position=0;this.hook=0;this.straight=null;this.lineResult=null;this.liveLine=null;
  this.lost=false;this.party=null;this.bumperHit=null;this.shotStart=this.standing;
  if(this.physical&&this.controls){
   if(this.offline){this.controls.stop?.();this.emit('change');return;}
   this.setPrompt('Blue on top','Hold it in your hands.','blue');this.controls.startShot(0);
  }else{this.controls?.stop?.();this.demoPrompt();}
  this.emit('change');
 }
 demoPrompt(){
  const k=KEY_HINT[this.index]||'';
  const [title,detail]={move:['Move','Slide, then lock. '+k],aim:['Aim','Aim, then lock. '+k],roll:['Bowl!','Lock to bowl. '+k]}[this.stage];
  this.setPrompt(title,detail);
 }
 status(message){
  if(!this.physical||!['aim','rolling','result'].includes(this.state))return;
  const c=CUES.find(([pattern])=>pattern.test(message));
  if(c)this.setPrompt(c[1]||lineTitle(this.lineResult),c[2],this.state==='aim'?c[3]:'');else this.setPrompt(message,'');
 }
 setStage(stage){if(this.state!=='aim'||!['move','aim','roll'].includes(stage))return;this.stage=stage;this.emit('change');}
 setAim(a){if(this.state==='aim')this.aim=clamp(Number(a)||0,-AIM,AIM);}
 setPosition(x){if(this.state==='aim')this.position=clamp(Number(x)||0,-MOVE,MOVE);}
 nudge(d){
  if(this.state!=='aim'||this.physical)return;
  if(this.stage==='move')this.position=clamp(this.position+d*.04,-MOVE,MOVE);
  else if(this.stage==='aim')this.aim=clamp(this.aim+d*.003,-AIM,AIM);
  else this.hook=clamp(this.hook+d*.1,-1,1);
 }
 lock(){
  if(this.state!=='aim'||this.physical)return;
  if(this.stage==='roll'){this.launch();return;}
  this.emit('sound','lock');this.stage=this.stage==='move'?'aim':'roll';this.demoPrompt();this.emit('change');
 }
 launch(shot={}){
  if(this.state!=='aim'||this.match.finished)return false;
  this.hook=clamp(Number(shot.hook??this.hook)||0,-1,1);this.aim=clamp(Number(shot.angle??this.aim)||0,-AIM,AIM);this.position=clamp(Number(shot.position??this.position)||0,-MOVE,MOVE);
  if(!this.lane.launch({x:this.position,angle:this.aim,power:POWER,hook:this.hook,bumpers:this.bumpers}))return false;
  this.shotStart=this.match.currentMax;this.straight=shot.straight??1-Math.min(1,Math.abs(this.hook)*1.4);this.lineResult=null;this.bumperHit=null;this.party=null;
  this.state='rolling';this.emit('sound','roll');
  if(this.physical)this.status(this.controls?.message||'Rolling');else this.setPrompt('Rolling!','Watch your shot.');
  this.emit('change');return true;
 }
 curve(line){if(this.state!=='rolling'||!line?.result)return;const r=line.result;this.hook=r.hook;this.straight=r.straight;this.lane.steer?.(this.hook);this.liveLine=r;}
 straightened(result){
  if(!['rolling','result'].includes(this.state)||!result)return;
  this.lineResult=result;this.liveLine=null;this.straight=result.straight;
  if(this.state==='rolling'){this.hook=result.hook;this.lane.steer?.(this.hook);}
  this.setPrompt(lineTitle(result),'Watch your shot.');
 }
 toggleBumpers(){
  if(this.state!=='aim')return false;
  this.bumpers=!this.bumpers;this.emit('sound',this.bumpers?'bumpers-up':'bumpers-down');this.emit('toast',this.bumpers?'Bumpers up!':'Bumpers down!');this.emit('change');return true;
 }
 step(dt,t){
  if(this.state==='rolling'){
   const lane=this.lane,pace=lane.ball.z<14&&!lane.gutter?clamp(5.2/Math.max(1,lane.ball.vz),1,1.65):1;
   const before=this.standing;
   lane.step(Math.min(.25,dt*pace));
   let strongest=0,contacts=0;
   for(const e of lane.drainEvents()){
    if(e.type==='impact'){strongest=Math.max(strongest,e.strength||.2);contacts++;}
    else if(e.type==='gutter')this.emit('sound','gutter');
    else if(e.type==='bumper'){this.emit('sound','bumper',e.strength);this.bumperHit={side:e.side,z:e.z,at:t};}
   }
   if(strongest>0&&t-this.impactAt>32){this.emit('sound','impact',Math.min(1,strongest+Math.min(3,contacts-1)*.06));this.impactAt=t;}
   if(this.standing!==before)this.emit('pins');
   if(lane.done)this.finishShot(t);
  }else if(this.state==='result'&&t>this.wait)this.advance();
 }
 finishShot(t){
  if(this.state!=='rolling'||!this.lane.result)return;
  const pins=clamp(Math.round(Number(this.lane.result.knocked)||0),0,this.match.currentMax),out=this.match.record(pins);
  this.streak=out.strike?this.streak+1:0;
  this.next={...out,mask:out.rerack?Array(10).fill(true):this.lane.result.standing.slice()};
  this.state='result';
  const kind=out.strike?'strike':out.spare?'spare':pins>=7?'nice':'',turkey=out.strike&&this.streak===3;
  this.party=kind?{kind,at:t}:null;
  this.wait=t+(out.strike?2100:out.spare?1600:pins?1250:1000);
  if(out.strike||out.spare){
   this.emit('banner',out.strike?'strike':'spare',turkey?'TURKEY!':out.strike?'STRIKE!':'SPARE!',turkey?'Three strikes in a row':out.strike?'All ten down':'Cleaned up the rack');
   this.emit('sound',out.strike?'strike':'spare');this.emit('cheer',out.strike?'Well played.':'Nice shot.');
  }else if(this.lane.result.gutter)this.emit('banner','result','Gutter ball!',this.bumpers?'':'Shake for bumpers');
  else{
   this.emit('banner','result',pins===0?'Just missed!':pins>=9?'Wow! '+pins+' pins!':pins>=7?'Great! '+pins+' pins!':pins+(pins===1?' pin!':' pins!'),this.lane.result.bumped&&pins>=7?'Off the bumper!':'');
   if(pins>=7)this.emit('sound','nice');
  }
  this.emit('change');
 }
 advance(){
  if(!this.next||this.state!=='result')return;
  const next=this.next;this.next=null;
  if(next.finished){this.state='done';this.party=null;this.controls?.stop?.();this.setPrompt('All done!','');this.emit('banner','done','Done!',this.total+' points');this.emit('change');this.emit('done');return;}
  this.lane.rack(next.mask);this.emit('clear');this.beginShot();
 }
 sample(a,g,q,dt){
  if(!this.physical||!this.controls||this.offline||this.state==='idle'||this.state==='done')return;
  // A signal that came back after a long gap starts the aim over cleanly.
  if(this.lost&&this.state==='aim')this.beginShot();
  this.controls.sample(a,g,q,dt);
 }
 health(t){
  if(!this.physical||this.state!=='aim'||this.lost||this.offline)return;
  if(this.controls?.health?.(t)){this.lost=true;this.setPrompt('Hold still','Waiting for ball signal.','hold');}
 }
 setOffline(off){
  off=!!off;if(off===this.offline)return;this.offline=off;
  if(off)this.controls?.connectionInterrupted?.();
  if(off&&this.state==='aim')this.controls?.stop?.();
  else if(!off&&this.state==='aim')this.beginShot();
  this.emit('change');
 }
 // After a menu, play picks up where it was.
 resume(){
  if(this.state==='aim')this.beginShot();
  else if(['rolling','result'].includes(this.state)){if(this.physical&&!this.offline)this.controls?.observeRecovery?.();}
  else this.controls?.stop?.();
 }
}

function winner(lanes){
 const [a,b]=lanes.map(l=>l.total);
 return a===b?-1:a>b?0:1;
}

/* Browser wiring. */
function mount(win){
 const doc=win.document,host=doc?.getElementById?.('bowling-duo');
 if(!host||!win.BallZBowlingPhysics||!win.BallZBowlingScene||!win.BallZBowlingControls)return null;
 const themes={club:'The Club',neon:'After Hours',alpine:'Summit Lodge'};
 const laneHTML=i=>`<section class="bduo-lane" data-lane="${i}" aria-label="${NAMES[i]}">
  <canvas class="bduo-canvas" aria-label="${NAMES[i]} lane"></canvas>
  <header class="bduo-top"><div class="bduo-player"><i aria-hidden="true">${i+1}</i><div><strong>${NAMES[i]}</strong><span data-frame></span></div></div><div class="bduo-score"><small>Score</small><strong data-total>0</strong></div><div class="bduo-pinmap" data-pins aria-label="Standing pins"></div></header>
  <div class="bduo-frames" data-frames></div>
  <div class="bduo-prompt" aria-live="polite"><strong data-title></strong><span data-detail></span></div>
  <div class="bduo-keys" data-keys hidden><button type="button" data-key="left" aria-label="Left">◀</button><button type="button" data-key="lock" class="bduo-lock">Lock</button><button type="button" data-key="right" aria-label="Right">▶</button><small>${KEY_HINT[i]}</small></div>
  <div class="bduo-chip" data-bumpers></div>
  <div class="bduo-banner" data-banner hidden><small></small><strong></strong><span></span></div>
  <div class="bduo-toast" data-toast hidden></div>
  <div class="bduo-offline" data-offline hidden><strong></strong><span></span><div class="bduo-guest" data-guest></div><button type="button" class="bduo-button" data-reconnect hidden>Connect ball 1</button></div>
 </section>`;
 host.innerHTML=`<div class="bduo-stage" data-mode="setup" data-theme="club"><div class="bduo-art" aria-hidden="true"></div><div class="bduo-lanes">${laneHTML(0)}<div class="bduo-divider" aria-hidden="true"></div>${laneHTML(1)}</div>
  <button type="button" class="bduo-button bduo-menu" data-menu hidden>Ⅱ Menu</button>
  <div class="bduo-overlay" data-overlay><div class="bduo-dialog" data-dialog></div></div></div>`;
 const stage=host.querySelector('.bduo-stage'),overlay=host.querySelector('[data-overlay]'),dialog=host.querySelector('[data-dialog]'),menuButton=host.querySelector('[data-menu]');
 const views=[...host.querySelectorAll('.bduo-lane')].map(el=>{const q=s=>el.querySelector(s);return {el,canvas:q('canvas'),frame:q('[data-frame]'),total:q('[data-total]'),pins:q('[data-pins]'),frames:q('[data-frames]'),title:q('[data-title]'),detail:q('[data-detail]'),keys:q('[data-keys]'),bumpers:q('[data-bumpers]'),banner:q('[data-banner]'),toast:q('[data-toast]'),offline:q('[data-offline]'),guest:q('[data-guest]'),reconnect:q('[data-reconnect]'),scene:null,card:null,toastTimer:0,q:null,qAt:0};});
 const second=()=>win.BallZSecondBall;
 let visible=false,ready=false,mode='setup',paused=false,step='alley',config={theme:'club',frames:3},focus=0,loop=0,last=0,finalTimer=0,soundCtx=null;
 const active=new Set();
 const secondReady=()=>!!second()?.ready;
 const dev=()=>win.BallZDevDemo!==false;
 const text=(el,v)=>{if(el&&el.textContent!==v)el.textContent=v;};

 function tone(kind,strength=1,pan=0){
  if(!visible||doc.hidden||win.BallZMasterSound?.muted)return;
  try{
   const C=win.AudioContext||win.webkitAudioContext;if(!C)return;soundCtx ||=new C();
   if(soundCtx.state==='suspended')soundCtx.resume().catch(()=>{});
   const t=soundCtx.currentTime,level=clamp(strength,.1,1),out=soundCtx.createGain();
   out.gain.value=(kind==='impact'?.5+.3*level:['strike','spare','gutter','bumper'].includes(kind)?.55:.16)*(win.BallZVoice?.speaking?.78:1);
   // Each lane sounds from its own side of the room.
   const panner=soundCtx.createStereoPanner?.();
   if(panner){panner.pan.value=pan;out.connect(panner);panner.connect(soundCtx.destination);}else out.connect(soundCtx.destination);
   const keep=node=>{active.add(node);node.addEventListener?.('ended',()=>active.delete(node),{once:true});};
   const voice=(freq,start,duration,amp,shape='sine',drop=1)=>{const o=soundCtx.createOscillator(),g=soundCtx.createGain();o.type=shape;o.frequency.setValueAtTime(freq,start);if(drop!==1)o.frequency.exponentialRampToValueAtTime(freq*drop,start+duration);g.gain.setValueAtTime(.0001,start);g.gain.exponentialRampToValueAtTime(Math.max(.0002,amp),start+.008);g.gain.exponentialRampToValueAtTime(.0001,start+duration);o.connect(g);g.connect(out);keep(o);o.start(start);o.stop(start+duration+.014);};
   const noise=(duration,center,amp)=>{const n=Math.max(1,Math.floor(soundCtx.sampleRate*duration)),buffer=soundCtx.createBuffer(1,n,soundCtx.sampleRate),data=buffer.getChannelData(0);let v=0;for(let i=0;i<n;i++){v=.48*v+Math.random()*1.04-.52;data[i]=v*Math.exp(-i/n*6);}const b=soundCtx.createBufferSource(),f=soundCtx.createBiquadFilter();b.buffer=buffer;f.type='bandpass';f.frequency.value=center;f.Q.value=.68;const g=soundCtx.createGain();g.gain.value=amp;b.connect(f);f.connect(g);g.connect(out);keep(b);b.start(t);};
   const kit=win.BallZSoundKit,family={impact:'pins',gutter:'gutter',strike:'strike',spare:'spare',bumper:'bump'}[kind];
   if(kit&&family){kit.play(soundCtx,out,null,kit.next(family),kind==='impact'?.5+.7*level:1,.96+Math.random()*.08,t,keep);if(kind==='impact')noise(.09+.1*level,900+level*700,.28*level);}
   else if(kind==='roll'){noise(.32,190,.14);voice(83,t,.28,.13,'sine',.9);}
   else if(kind==='lock'){voice(523,t,.1,.16,'triangle');voice(784,t+.07,.16,.16,'triangle');}
   else if(kind==='nice')[523,659,880].forEach((f,i)=>voice(f,t+i*.07,.24,.13,'triangle'));
   else if(kind==='bumpers-up')[262,392,523].forEach((f,i)=>voice(f,t+i*.075,.18,.16,'triangle',1.25));
   else if(kind==='bumpers-down')[523,392,262].forEach((f,i)=>voice(f,t+i*.075,.18,.16,'triangle',.8));
   else if(kind==='win')[523,659,784,1047].forEach((f,i)=>voice(f,t+i*.11,.32,.15,'triangle'));
   else{voice(480,t,.09,.1);voice(660,t+.045,.09,.08);}
   win.setTimeout(()=>{try{out.disconnect();panner?.disconnect();}catch{}},kind==='strike'?1700:kind==='win'?1200:700);
  }catch{}
 }
 function silence(){for(const n of active){try{n.stop();}catch{}}active.clear();}
 win.BallZMasterSound?.subscribe?.(m=>{if(m)silence();});

 const hooks={
  change:lane=>paint(lane.index),
  pins:lane=>paintPins(lane.index),
  prompt:lane=>paintPrompt(lane.index),
  sound:(lane,kind,strength)=>tone(kind,strength,lane.index?.55:-.55),
  toast:(lane,message)=>{const v=views[lane.index];text(v.toast,message);v.toast.hidden=true;void v.toast.offsetWidth;v.toast.hidden=false;win.clearTimeout(v.toastTimer);v.toastTimer=win.setTimeout(()=>{v.toast.hidden=true;},1400);},
  banner:(lane,kind,title,detail)=>{const v=views[lane.index];v.banner.dataset.kind=kind;text(v.banner.querySelector('small'),kind==='done'?NAMES[lane.index]:'');text(v.banner.querySelector('strong'),title);text(v.banner.querySelector('span'),detail||'');v.banner.hidden=false;},
  clear:lane=>{views[lane.index].banner.hidden=true;},
  // One short cheer at a time, so two strikes together never talk over each other.
  cheer:(lane,words)=>{if(lane.physical&&!win.BallZVoice?.speaking)win.BallZVoice?.speak?.(words,{channel:'bowling',priority:2,volume:.6,valid:()=>visible&&!doc.hidden});},
  done:()=>{if(lanes.every(l=>l.state==='done')){win.clearTimeout(finalTimer);finalTimer=win.setTimeout(final,1600);}}
 };
 function makeControls(i){
  const lane=()=>lanes[i];
  return new win.BallZBowlingControls({
   onAim:a=>lane().setAim(a),
   onPosition:x=>lane().setPosition(x),
   onStage:s=>lane().setStage(s),
   onLock:()=>{if(lane().state==='aim')hooks.sound(lane(),'lock');},
   onShake:()=>lane().toggleBumpers(),
   onCurve:line=>lane().curve(line),
   onStraight:r=>lane().straightened(r),
   onLaunch:shot=>{if(mode==='play'&&!paused)lane().launch(shot);},
   onStatus:s=>lane().status(s),
   onMenu:()=>{if(!visible)return;if(mode==='play'&&!paused)pause();},
   onAction:a=>action(a,'ball')
  });
 }
 const lanes=[0,1].map(i=>new DuoLane({index:i,Physics:win.BallZBowlingPhysics,hooks}));
 lanes.forEach((l,i)=>{l.controls=makeControls(i);});

 function ensureScenes(){
  for(const v of views)if(!v.scene){try{v.scene=new win.BallZBowlingScene(v.canvas);v.scene.setTheme(config.theme);}catch(e){console.error('2-Ball Bowling scene',e);}}
  views.forEach((v,i)=>{if(!v.card&&win.BallZMoveCard?.lesson)v.card=win.BallZMoveCard.lesson({host:v.el,grey:v.canvas,place:i?'right':'left'});});
 }
 function paintPins(i){
  const v=views[i],lane=lanes[i];
  if(v.pins.children.length!==10){v.pins.replaceChildren();for(let n=0;n<10;n++){const p=doc.createElement('i');p.dataset.pin=String(n);v.pins.append(p);}}
  let count=0;lane.lane.pins.forEach((p,n)=>{v.pins.children[n].classList.toggle('out',!p.standing);if(p.standing)count++;});
  v.pins.setAttribute('aria-label',count+' standing');
 }
 function paintPrompt(i){
  const v=views[i],lane=lanes[i],p=lane.prompt;text(v.title,p.title);text(v.detail,p.detail);
  const card=v.card;
  if(!card)return;
  if(mode==='play'&&!paused&&lane.physical&&lane.state==='aim'&&!lane.offline&&p.gesture)card.step(p.gesture,{verb:p.title,line:p.detail,gesture:p.gesture,tone:'go',grey:['blue','hold','pickup'].includes(p.gesture),big:p.gesture==='blue'});
  else card.step(null);
 }
 function paint(i){
  const v=views[i],lane=lanes[i],m=lane.match;
  text(v.frame,lane.state==='done'?'Finished':'Frame '+Math.min(m.frameCount,m.frameIndex+1)+' of '+m.frameCount+(lane.state==='aim'||lane.state==='rolling'?' · Ball '+(m.rollIndex+1):''));
  text(v.total,String(lane.total));
  if(v.frames.children.length!==m.frameCount){v.frames.replaceChildren();for(let f=0;f<m.frameCount;f++){const box=doc.createElement('div'),n=doc.createElement('small'),s=doc.createElement('strong');box.className='bduo-frame';n.textContent=String(f+1);box.append(n,s);v.frames.append(box);}}
  [...v.frames.children].forEach((box,f)=>{box.classList.toggle('is-current',f===m.frameIndex&&lane.state!=='done');text(box.lastChild,frameText(lane.rolls[f])||'•');});
  v.el.dataset.state=lane.state;v.el.dataset.stage=lane.stage;v.el.dataset.input=lane.physical?'ball':'keys';
  v.keys.hidden=lane.physical||mode!=='play'||lane.state!=='aim';
  text(v.keys.querySelector('[data-key=lock]'),lane.stage==='roll'?'Bowl':'Lock');
  v.bumpers.dataset.on=String(lane.bumpers);text(v.bumpers,(lane.bumpers?'Bumpers on':'Bumpers off')+(lane.physical?' · Shake':''));
  const off=mode==='play'&&lane.physical&&lane.offline;v.offline.hidden=!off;
  if(off){
   text(v.offline.querySelector('strong'),'Ball '+(i+1)+' disconnected');
   text(v.offline.querySelector('span'),i?'Reconnect ball 2 to keep bowling. Your score is safe.':'Reconnect ball 1 to keep bowling. Your score is safe.');
   v.reconnect.hidden=i!==0;
   if(i===1&&!v.guest.childElementCount)second()?.mountGuest(v.guest);
  }
  paintPins(i);paintPrompt(i);
 }

 // Menus: either ball, the mouse or the keyboard.
 function buttons(){return [...dialog.querySelectorAll('button[data-duo-choice]')].filter(b=>!b.disabled&&!b.hidden&&b.getClientRects().length);}
 function highlight(){const list=buttons();focus=clamp(focus,0,Math.max(0,list.length-1));list.forEach((b,i)=>{b.classList.toggle('bduo-focused',i===focus);b.setAttribute('aria-current',String(i===focus));});}
 function choice(parent,{title,desc='',theme='',icon='',primary=false,click}){
  const b=doc.createElement('button');b.type='button';b.className='bduo-choice'+(theme?' bduo-theme':'')+(primary?' bduo-primary':'');b.dataset.duoChoice='';if(theme)b.dataset.theme=theme;
  if(icon){const n=doc.createElement('i');n.textContent=icon;b.append(n);}
  const s=doc.createElement('strong');s.textContent=title;b.append(s);if(desc){const d=doc.createElement('span');d.textContent=desc;b.append(d);}
  b.addEventListener('click',()=>{if(win.BallZConsoleTone)win.BallZConsoleTone('confirm');else tone('select');click();});parent.append(b);return b;
 }
 function dialogFrame(title,sub=''){
  dialog.replaceChildren();const h=doc.createElement('h1');h.textContent=title;dialog.append(h);
  if(sub){const p=doc.createElement('p');p.className='bduo-sub';p.textContent=sub;dialog.append(p);}
  overlay.hidden=false;stage.dataset.overlay='true';menus();
  views.forEach(v=>v.card?.step(null));
 }
 // While a menu is up, every connected ball works it.
 function menus(){const linked=[ready,secondReady()];lanes.forEach((lane,i)=>{if(linked[i])lane.controls.navigation();else lane.controls.stop();});}
 function closeDialog(){overlay.hidden=true;stage.dataset.overlay='false';}
 function seats(){
  const row=doc.createElement('div');row.className='bduo-seats';
  const s=[ready,secondReady()];
  s.forEach((ok,i)=>{const seat=doc.createElement('div');seat.className='bduo-seat';seat.dataset.lane=String(i);seat.dataset.ready=String(ok);
   const orb=doc.createElement('i');orb.textContent=String(i+1);const label=doc.createElement('strong');label.textContent=NAMES[i];const state=doc.createElement('span');
   state.textContent=ok?'Ball '+(i+1)+' ready':dev()?'Keys '+KEY_HINT[i]:'Connect ball '+(i+1);seat.append(orb,label,state);row.append(seat);});
  return row;
 }
 function canStart(){return dev()||ready&&secondReady();}
 function showSetup(next='alley'){
  win.clearTimeout(finalTimer);mode='setup';paused=false;step=next;stage.dataset.mode='setup';menuButton.hidden=true;
  for(const lane of lanes){lane.controls.stop();lane.reset(config.frames);paint(lane.index);}
  views.forEach(v=>{v.banner.hidden=true;});
  dialogFrame(step==='alley'?'2-Ball Bowling':'Choose your game',step==='alley'?'Two lanes, side by side. Bowl at the same time.':'');
  dialog.append(seats());
  const row=doc.createElement('div');row.className='bduo-choices';row.dataset.step=step;dialog.append(row);
  if(!canStart()){
   const guide=doc.createElement('p');guide.className='bduo-sub';guide.textContent=ready?'Connect ball 2 to start.':'Connect ball 1 first, then ball 2.';row.before(guide);
   const slot=doc.createElement('div');slot.className='bduo-guest';dialog.append(slot);if(ready)second()?.prepare().then(()=>{if(slot.isConnected&&!slot.childElementCount)second()?.mountGuest(slot);});
  }else if(step==='alley'){
   let preferred=0;Object.entries(themes).forEach(([id,name],i)=>{if(id===config.theme)preferred=i;choice(row,{title:name,theme:id,click:()=>{config.theme=id;setTheme();showSetup('frames');}});});focus=preferred;
  }else{
   choice(row,{title:'Quick game',desc:'3 frames',icon:'3',click:()=>{config.frames=3;start();}});
   choice(row,{title:'Full game',desc:'10 frames',icon:'10',click:()=>{config.frames=10;start();}});
   focus=config.frames===10?1:0;
  }
  const foot=doc.createElement('div');foot.className='bduo-actions';dialog.append(foot);
  choice(foot,{title:step==='alley'?'Home':'Back',click:()=>{if(step==='alley')goHome();else showSetup('alley');}});
  ballKeys(step==='alley'?'Home':'Back');
  highlight();
 }
 // With a ball the menu says what each tap and the toss do, like the rest of BallZ.
 function ballKeys(back){if(!(ready||secondReady()))return;const p=doc.createElement('p');p.className='bduo-sub bduo-keys';p.textContent='Tap blue or red to move · Tap green to choose · Toss: '+back;dialog.append(p);}
 function setTheme(){stage.dataset.theme=config.theme;for(const v of views)v.scene?.setTheme(config.theme);}
 function start(){
  if(!canStart()){showSetup('alley');return;}
  win.clearTimeout(finalTimer);ensureScenes();setTheme();closeDialog();mode='play';paused=false;stage.dataset.mode='play';menuButton.hidden=false;
  const physical=[ready,secondReady()];
  menuButton.textContent=physical.some(Boolean)?'Ⅱ Menu · Tap green twice':'Ⅱ Menu · Esc';menuButton.dataset.pause=physical.some(Boolean)?'green':'';
  lanes.forEach((lane,i)=>{lane.reset(config.frames);lane.offline=false;views[i].banner.hidden=true;lane.start(physical[i]);});
  last=0;if(!loop)loop=win.requestAnimationFrame(tick);
 }
 function pause(){
  if(mode!=='play'||paused)return;paused=true;silence();win.BallZVoice?.stop?.('bowling');
  // The site's pause menu, the same one Putt Club and Racing use.
  pauseMenu??=win.BallZPauseMenu?.create({owner:'bowling-duo',game:'2-Ball Bowling',host:stage,ready:()=>ready||secondReady(),onBack:()=>resume()});
  if(pauseMenu){
   closeDialog();menus();
   pauseMenu.show({title:'Paused',actions:[
    {id:'resume',label:'Resume',sub:'Back to the lanes',primary:true,run:resume},
    {id:'restart',label:'Start over',sub:'A new game, same alley',run:()=>{pauseMenu.hide();start();}},
    {id:'home',label:'Home',sub:'Leave 2-Ball Bowling',run:()=>{pauseMenu.hide();goHome();}}
   ]});
   return;
  }
  dialogFrame('Paused');const row=doc.createElement('div');row.className='bduo-actions';dialog.append(row);
  choice(row,{title:'Resume',primary:true,click:resume});
  choice(row,{title:'Start over',click:start});
  choice(row,{title:'Home',click:goHome});
  focus=0;highlight();
 }
 let pauseMenu=null;
 function resume(){if(!paused)return;paused=false;pauseMenu?.hide();closeDialog();last=0;for(const lane of lanes)lane.resume();lanes.forEach((l,i)=>paint(i));hooks.done();}
 function final(){
  if(mode!=='play'||paused||!lanes.every(l=>l.state==='done'))return;
  mode='final';const w=winner(lanes);tone('win');
  dialogFrame(w<0?'It’s a tie!':NAMES[w]+' wins!');
  const cards=doc.createElement('div');cards.className='bduo-results';
  lanes.forEach((lane,i)=>{const c=doc.createElement('div');c.className='bduo-result';c.dataset.lane=String(i);c.dataset.win=String(w===i||w<0);const n=doc.createElement('span');n.textContent=NAMES[i];const s=doc.createElement('strong');s.textContent=String(lane.total);c.append(n,s);cards.append(c);});
  dialog.append(cards);
  const row=doc.createElement('div');row.className='bduo-actions';dialog.append(row);
  choice(row,{title:'Play again',primary:true,click:start});
  choice(row,{title:'New alley',click:()=>showSetup('alley')});
  choice(row,{title:'Home',click:goHome});
  ballKeys('Home');
  focus=0;highlight();
  if(w>=0&&(lanes[0].physical||lanes[1].physical))win.BallZVoice?.speak?.('Well played.',{channel:'bowling',priority:2,volume:.6,valid:()=>visible&&!doc.hidden});
 }
 function goHome(){win.BallZVoice?.stop?.('bowling');if(typeof win.showPage==='function')win.showPage('home');else win.location.hash='#home';}
 function action(a,source='keys'){
  if(!visible)return;
  if(pauseMenu?.open){if(!(a==='menu'&&source==='ball'))pauseMenu.action(a,source==='ball'?'ball':'keys');return;}
  if(!overlay.hidden){
   if(a==='menu'&&source==='ball')return;
   if(a==='back'||a==='menu'){if(paused)resume();else if(mode==='setup'){if(step==='alley')goHome();else showSetup('alley');}else if(mode==='final')goHome();return;}
   const list=buttons();
   if(a==='left'||a==='right'){const old=focus;focus=clamp(focus+(a==='right'?1:-1),0,Math.max(0,list.length-1));highlight();if(old!==focus)win.BallZConsoleTone?.(a);}
   else if(a==='select')list[focus]?.click();
   return;
  }
  if(a==='back'&&mode==='play')pause();
 }

 function tick(t){
  if(!visible){loop=0;return;}
  loop=win.requestAnimationFrame(tick);
  const dt=last?Math.min(.25,(t-last)/1000):.016;last=t;
  if(mode==='setup')return;
  const live=mode==='play'&&!paused,calm=!!win.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  lanes.forEach((lane,i)=>{
   const v=views[i];
   if(live){lane.step(dt,t);lane.health(t);}
   const fresh=lane.physical&&!lane.offline&&lane.state==='aim'&&v.q&&t-v.qAt<700,lb=win.BallZLivingBall;
   const axis=fresh&&lb?.axis&&lb?.normalized?lb.axis(lb.normalized(v.q)||[1,0,0,0]):null;
   try{v.scene?.render({ball:lane.lane.ball,pins:lane.lane.pins,aim:lane.aim,position:lane.position,phase:paused?'paused':lane.state==='done'?'result':lane.state,dt:live?dt:0,cameraTime:0,stage:lane.stage,bumpers:lane.bumpers,straight:lane.straight,
    bumperHit:lane.bumperHit&&{side:lane.bumperHit.side,z:lane.bumperHit.z,age:(t-lane.bumperHit.at)/1000},celebrate:lane.party&&{kind:lane.party.kind,age:Math.max(0,(t-lane.party.at)/1000)},reduced:calm,liveAxis:axis});}
   catch(e){if(!v.el.dataset.renderError){v.el.dataset.renderError='true';console.error('2-Ball Bowling scene',e);}}
  });
 }

 // Input: ball 1 through the route, ball 2 through the shared second-ball feed.
 function route(i,a,g,q,dt){
  if(!visible||doc.hidden)return;
  const v=views[i];v.q=q;v.qAt=win.performance.now();
  const lane=lanes[i];
  if(mode==='play'&&!paused)lane.sample(a,g,q,dt);
  else if(lane.controls.state==='navigation')lane.controls.sample(a,g,q,dt);
 }
 second()?.subscribe((a,g,dt,q)=>{if(secondReady())route(1,a,g,q,dt);});
 function syncSecond(){
  if(!visible)return;
  if(mode==='setup')showSetup(step);
  else if(mode==='play'&&lanes[1].physical)lanes[1].setOffline(!secondReady());
  if(!overlay.hidden)menus();
 }
 doc.addEventListener('ballz:multiplayer',syncSecond);

 host.addEventListener('click',e=>{
  const k=e.target.closest?.('[data-key]');if(k){const i=Number(k.closest('.bduo-lane').dataset.lane),lane=lanes[i];if(k.dataset.key==='lock')lane.lock();else lane.nudge(k.dataset.key==='right'?1:-1);paint(i);return;}
  if(e.target.closest?.('[data-reconnect]')){doc.getElementById('connect')?.click();return;}
  if(e.target.closest?.('[data-bumpers]')){const lane=lanes[Number(e.target.closest('.bduo-lane').dataset.lane)];lane.toggleBumpers();}
 });
 menuButton.addEventListener('click',()=>pause());
 win.addEventListener('keydown',e=>{
  if(!visible||e.repeat||['INPUT','TEXTAREA','SELECT'].includes(e.target?.tagName))return;
  if(pauseMenu?.open){pauseMenu.keydown(e);return;}
  if(e.key==='Escape'){e.preventDefault();if(!overlay.hidden)action('back');else pause();return;}
  if(!overlay.hidden){
   const map={ArrowLeft:'left',ArrowRight:'right',a:'left',A:'left',d:'right',D:'right',Enter:'select',' ':'select',s:'select',S:'select'};
   if(map[e.key]&&!(e.target?.tagName==='BUTTON'&&['Enter',' '].includes(e.key))){e.preventDefault();action(map[e.key]);}
   return;
  }
  if(mode!=='play'||paused)return;
  const k=keyFor(e.key);if(!k)return;
  const lane=lanes[k.lane];if(lane.physical)return;
  e.preventDefault();if(k.action==='lock')lane.lock();else lane.nudge(k.action==='right'?1:-1);paint(k.lane);
 });
 doc.addEventListener('visibilitychange',()=>{if(visible&&doc.hidden&&mode==='play')pause();});

 const api={
  enter(previous){
   visible=true;second()?.prepare();
   if(previous!=='bowling-duo')showSetup('alley');
   if(!loop){last=0;loop=win.requestAnimationFrame(tick);}
  },
  leave(){
   visible=false;paused=false;pauseMenu?.hide();win.clearTimeout(finalTimer);silence();win.BallZVoice?.stop?.('bowling');
   for(const lane of lanes){lane.controls.stop();lane.state='idle';}
   views.forEach(v=>v.card?.step(null));
   if(loop)win.cancelAnimationFrame(loop);loop=0;mode='setup';
  },
  phase(value){
   const was=ready;ready=!!value;if(!visible||was===ready)return;
   if(mode==='setup')showSetup(step);
   else if(mode==='play'&&lanes[0].physical)lanes[0].setOffline(!ready);
   if(!overlay.hidden)menus();
  },
  sample(a,g,dt,q){if(ready)route(0,a,g,q,dt);},
  suspend(){if(mode==='play')pause();},
  action,
  get state(){return {mode,paused,lanes:lanes.map(l=>({state:l.state,total:l.total,physical:l.physical,offline:l.offline,frame:l.match.frameIndex}))};},
  lanes
 };
 win.BallZBowlingDuo=api;
 return api;
}
return {DuoLane,CUES,lineTitle,frameText,keyFor,KEYS,winner,mount};
});

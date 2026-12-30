/* 2-Ball Arcade Basketball: split screen, one shootout cabinet per ball, side
   by side, the same 30-second clock for both. Each half is its own Arcade
   round (the same scoring, flights, fire and showtime as solo Arcade) with
   its own spin-shot detector, so a shot only counts for the ball that made
   it. Ball 1 arrives through the platform route; ball 2 through the shared
   BallZSecondBall feed. Keyboard: player 1 shoots with Enter or the up arrow,
   player 2 with W. Nothing here touches Bluetooth, calibration or solo Arcade. */
(function(root){
 'use strict';
 const doc=root.document;
 const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
 // Winner by points, then baskets, then best streak.
 function winner(rounds){
  const [a,b]=rounds,key=r=>[r.score,r.makes,r.bestStreak];
  const ka=key(a),kb=key(b);
  for(let i=0;i<3;i++){if(ka[i]>kb[i])return 0;if(kb[i]>ka[i])return 1}
  return -1;
 }
 const api={winner};
 if(typeof module==='object'&&module.exports){module.exports=api;return}
 if(!doc)return;
 const M=root.BallZCourtModel,Court=root.BallZArcadeCourt;
 if(!M||!Court)return;
 const LABEL=['Player 1','Player 2'],COLOR=['#e6eced','#ffd23f'];
 const win=M.SPIN_WINDOWS.arcade;
 let page=null,overlay=null,halves=[],active=false,state='lobby',players=[null,null],ready=[false,false],primaryReady=false,raf=0,last=0,countdown=0,unsub=null,pauseMenu=null,audio=null,gain=null,said=new Set();
 const $=id=>doc.getElementById(id);
 const text=(el,t)=>{if(el&&el.textContent!==t)el.textContent=t};
 function deps(){
  const Menu=root.BallZMenuMotion,Internet=root.BallZInternet,Impact=root.ImpactDetector,Shake=root.ShakeDetector;
  return {Menu,Internet,Impact,Shake,ok:!!(Menu?.ButtonNavigation&&Menu?.BluePauseGesture&&Internet?.MotionInput&&Impact&&Shake)};
 }
 function makePlayer(i){
  const d=deps();
  return {
   i,round:null,gate:new M.SpinShot({minTurns:.12}),lift:M.LiveLift?new M.LiveLift():null,liveOffset:0,axis:[1,0,0],scene:null,card:null,
   pause:d.ok?new d.Menu.BluePauseGesture(d.Impact,{maxGap:.68,quiet:.045,quietWindow:.35}):null,
   nav:d.ok?new d.Menu.ButtonNavigation(new d.Internet.MotionInput({Impact:d.Impact,Shake:d.Shake}),d.Shake):null,
   navAge:0,lastShot:0,tip:''
  };
 }
 function build(){
  page=$('arcade-duo');if(!page)return false;if(page.dataset.built)return true;
  page.dataset.built='true';page.classList.add('arcade-duo');
  page.innerHTML='<div class="aduo-split"></div><div class="aduo-overlay" role="dialog" aria-live="polite"><h2></h2><p></p><div class="aduo-lesson"></div><div class="aduo-seats"></div><div class="aduo-actions"></div><p class="aduo-keys" hidden></p></div>';
  const split=page.querySelector('.aduo-split');
  for(let i=0;i<2;i++){
   const half=doc.createElement('div');half.className='aduo-half';half.dataset.player=String(i+1);
   half.innerHTML='<canvas></canvas><div class="aduo-hud"><span class="aduo-tag">P'+(i+1)+'</span><strong class="aduo-score">0</strong></div><div class="aduo-clock">30</div><div class="aduo-toast" hidden></div>';
   split.append(half);
   halves.push({el:half,canvas:half.querySelector('canvas'),score:half.querySelector('.aduo-score'),clock:half.querySelector('.aduo-clock'),toast:half.querySelector('.aduo-toast'),toastUntil:0});
  }
  overlay=page.querySelector('.aduo-overlay');
  return true;
 }
 function multi(){try{return root.BallZMultiplayer?.snapshot?.()||null}catch{return null}}
 function refreshReady(){
  const s=multi();ready=[!!(s?s.primary?.ready:primaryReady),!!s?.secondary?.ready];
  // A ball dropped while the pause menu is up: show the reconnect screen.
  if(active&&state==='paused'&&pauseMenu?.open&&!keyboardOnly()&&(!ready[0]||!ready[1])){pauseMenu.hide();state='play';}
  if(active&&state==='play'&&!keyboardOnly()&&(!ready[0]||!ready[1]))pause(!ready[0]?'Ball 1 needs to reconnect.':'Ball 2 needs to reconnect.');
  if(active&&state==='lobby')paintLobby();
 }
 const keyboardOnly=()=>!ready[0]&&!ready[1];
 // ---------- Sound and voice ----------
 const Hoop=root.BallZHoopSounds,nextSwish=Hoop?.bag(Hoop.SWISH),nextRim=Hoop?.bag(Hoop.RIM),nextBoard=Hoop?.bag(Hoop.BOARD),nextWood=Hoop?.bag(Hoop.WOOD);
 function sound(kind,power=1,pan=0){
  if(!active||doc.hidden||root.BallZMasterSound?.muted||!Hoop)return;
  try{
   const C=root.AudioContext||root.webkitAudioContext;if(!C)return;
   if(!audio){audio=new C();gain=audio.createGain();gain.gain.value=.55;gain.connect(audio.destination)}
   if(audio.state==='suspended')audio.resume().catch(()=>{});
   const out=audio.createGain();out.gain.value=1;const p=audio.createStereoPanner?.();
   if(p){p.pan.value=pan;out.connect(p);p.connect(gain)}else out.connect(gain);
   const hit=kind==='net'||kind==='swish'?nextSwish():kind==='rim'?nextRim():kind==='board'?nextBoard():nextWood();
   Hoop.play(audio,out,null,hit,power,.97+Math.random()*.06,audio.currentTime+.006);
   root.setTimeout(()=>{try{out.disconnect();p?.disconnect()}catch{}},1600);
  }catch{}
 }
 function say(words,key,priority=2){
  if(key&&said.has(key))return;if(key)said.add(key);
  root.BallZVoice?.speak?.(words,{channel:'court-games',priority,replace:true,volume:.62,maxAge:2500,valid:()=>active&&!doc.hidden});
 }
 // ---------- Screens ----------
 function button(parent,label,fn,primary){const b=doc.createElement('button');b.type='button';b.textContent=label;if(primary)b.dataset.primary='true';b.addEventListener('click',fn);parent.append(b);return b}
 // With a ball, red and blue move a ring over the buttons and the line under them says so.
 function keys(back){const k=overlay?.querySelector('.aduo-keys');if(!k)return;k.hidden=!(back&&(ready[0]||ready[1]));k.textContent='Tap red or blue to move · Tap green to choose · Toss: '+back;}
 function show(kind,title,detail){overlay.hidden=false;keys('');if(kind!=='lobby')lesson(null);overlay.dataset.kind=kind;page.dataset.state=state;text(overlay.querySelector('h2'),title);text(overlay.querySelector('p'),detail||'')}
 function card(i,opts){
  const p=players[i];if(!p)return;
  if(!p.card&&root.BallZMoveCard)p.card=root.BallZMoveCard.create({document:doc,host:halves[i].el});
  if(!p.card)return;if(opts)p.card.show(opts);else p.card.hide();
 }
 function paintLobby(){
  pauseMenu?.hide();state='lobby';show('lobby','2-Ball Arcade','Both players shoot at the same time. Most points in 30 seconds wins.');
  const seats=overlay.querySelector('.aduo-seats');seats.replaceChildren();
  for(let i=0;i<2;i++){const s=doc.createElement('div');s.className='aduo-seat';s.dataset.player=String(i+1);s.dataset.ready=String(ready[i]);s.textContent=LABEL[i]+(ready[i]?' · Ball connected':' · Keyboard');seats.append(s)}
  const actions=overlay.querySelector('.aduo-actions');actions.replaceChildren();
  button(actions,'Play',start,true);button(actions,'Back',goHome);keys('Home');
  for(let i=0;i<2;i++)card(i,null);
  lesson({verb:'1 clean spin!',line:'Shoot it up. Too many, or not a full spin, is a miss!',gesture:'shoot',size:'big',tone:'shot',rule:ONE_SPIN});
 }
 // One big Shoot card in the lobby menu, so it never covers the words or buttons.
 var lessonCard=null;
 // Half a spin, one spin, two spins: only the middle one scores (same pictures as Arcade).
 const spinArt=(turns,ok,label)=>{
  const loop=(r,sweep)=>{const a=-Math.PI/2+sweep*Math.PI*2,x=(24+Math.cos(a)*r).toFixed(1),y=(24+Math.sin(a)*r).toFixed(1);return '<path d="M24 '+(24-r)+'A'+r+' '+r+' 0 '+(sweep>.5?1:0)+' 1 '+x+' '+y+'"/><circle cx="'+x+'" cy="'+y+'" r="3.6"/>'};
  return '<span data-ok="'+ok+'"><svg viewBox="0 0 48 48" aria-hidden="true">'+(turns<1?loop(17,.5):turns===1?loop(17,.93):loop(20,.93)+loop(10,.93))+'</svg><b>'+label+'</b><i>'+(ok?'✓ In':'✕ Miss')+'</i></span>';
 };
 const ONE_SPIN=spinArt(.5,false,'Half')+spinArt(1,true,'1 spin')+spinArt(2,false,'2 spins');
 function lesson(opts){
  const host=overlay?.querySelector('.aduo-lesson');if(!host)return;
  if(!lessonCard&&root.BallZMoveCard)lessonCard=root.BallZMoveCard.create({document:doc,host});
  if(!lessonCard)return;if(opts)lessonCard.show(opts);else lessonCard.hide();
 }
 function newRounds(){
  for(let i=0;i<2;i++){
   const p=players[i];p.round=new M.ArcadeRound({challenge:'classic',theme:i});p.gate.reset(true);p.pause?.reset();p.lastShot=0;p.tip='';
   if(!p.scene)p.scene=new Court.Scene(halves[i].canvas);
  }
  said=new Set();
 }
 function start(){
  pauseMenu?.hide();lesson(null);keys('');newRounds();state='count';countdown=3.2;overlay.hidden=false;overlay.dataset.kind='count';page.dataset.state=state;
  overlay.querySelector('.aduo-seats').replaceChildren();overlay.querySelector('.aduo-actions').replaceChildren();text(overlay.querySelector('p'),'');
  for(let i=0;i<2;i++)card(i,{verb:'Shoot',line:'1 clean spin',gesture:'shoot',size:'chip',tone:'shot'});
  say('One clean spin! Too many spins, or not a full spin, is a miss.','teach',3);
 }
 function go(){
  state='play';overlay.hidden=true;page.dataset.state=state;
  // Both clocks start together.
  for(const p of players){p.round.started=true;p.gate.reset(true)}
 }
 function pause(why){
  if(state!=='play'&&state!=='count')return;
  state='paused';
  // Both balls here (or keyboard play): the site's pause menu, the same one
  // Bowling and Racing use. A missing ball keeps the reconnect screen below.
  if(keyboardOnly()||(ready[0]&&ready[1])){
   pauseMenu??=root.BallZPauseMenu?.create({owner:'arcade-duo',game:'2-Ball Arcade',host:page,ready:()=>ready[0]||ready[1],onBack:()=>resume()});
   if(pauseMenu){
    overlay.hidden=true;page.dataset.state=state;lesson(null);for(let i=0;i<2;i++)card(i,null);
    pauseMenu.show({title:'Paused',reason:why&&!/paused/i.test(why)?why:'',actions:[
     {id:'resume',label:'Keep playing',sub:'Back to the hoops',primary:true,run:resume},
     {id:'restart',label:'Start over',sub:'A new 30 seconds',countdown:false,run:()=>{pauseMenu.hide();start();}},
     {id:'quit',label:'Quit',sub:'Back to the 2-Ball Arcade start',run:()=>{pauseMenu.hide();paintLobby();}}
    ]});
    return;
   }
  }
  pauseMenu?.hide();show('paused','Paused',why||'');overlay.querySelector('.aduo-seats').replaceChildren();
  const actions=overlay.querySelector('.aduo-actions');actions.replaceChildren();
  button(actions,'Keep playing',resume,true);button(actions,'Quit',paintLobby);keys('keep playing');
 }
 function resume(){
  if(state!=='paused')return;if(!keyboardOnly()&&(!ready[0]||!ready[1]))return;
  pauseMenu?.hide();state='play';overlay.hidden=true;page.dataset.state=state;for(const p of players){p.gate.reset(true);p.pause?.reset()}
 }
 function finish(){
  state='results';const rounds=players.map(p=>p.round),w=winner(rounds);
  show('results',w<0?'It’s a tie!':LABEL[w]+' wins!','');
  const seats=overlay.querySelector('.aduo-seats');seats.replaceChildren();
  for(let i=0;i<2;i++){const r=rounds[i],s=doc.createElement('div');s.className='aduo-seat aduo-result';s.dataset.player=String(i+1);s.dataset.win=String(w===i);
   s.innerHTML='<b></b><strong></strong><span></span>';s.querySelector('b').textContent=LABEL[i];s.querySelector('strong').textContent=String(r.score);
   s.querySelector('span').textContent=r.makes+' baskets · best streak '+r.bestStreak;seats.append(s)}
  const actions=overlay.querySelector('.aduo-actions');actions.replaceChildren();
  button(actions,'Play again',start,true);button(actions,'Back',paintLobby);keys('back');
  for(let i=0;i<2;i++)card(i,null);
 }
 function goHome(){if(typeof root.showPage==='function')root.showPage('home');else root.location.hash='#home'}
 // ---------- Input ----------
 function action(a,source='ball'){
  if(!active)return;
  if(pauseMenu?.open){if(a!=='menu')pauseMenu.action(a,source);return;}
  if(a==='menu'){if(state==='play'||state==='count')pause('');return}
  if(state==='play'||state==='count')return;
  const primary=overlay.querySelector('.aduo-actions [data-primary]'),list=[...overlay.querySelectorAll('.aduo-actions button')];
  let k=list.findIndex(b=>b.dataset.focus==='true');
  if((a==='left'||a==='right')&&list.length){if(k<0)k=Math.max(0,list.indexOf(primary));k=(k+(a==='right'?1:-1)+list.length)%list.length;list.forEach((b,j)=>b.dataset.focus=String(j===k));return}
  if(a==='select'){(list[k]||primary)?.click();return}
  if(a==='back'){if(state==='paused')resume();else if(state==='lobby')goHome();else paintLobby()}
 }
 function shoot(i,turns){
  const p=players[i],r=p.round;if(!r||state!=='play')return;
  if(r.shoot(turns,0)){sound('wood',.4,i?.5:-.5);p.gate.reset(true)}
 }
 function sample(i,a,g,dt,q){
  const p=players[i];if(!active||!p)return;
  const s=M.sample(a,g,dt,q);if(!s)return;
  const n=Math.hypot(...q),u=q.map(v=>v/n),up=[2*(u[1]*u[2]+u[0]*u[3]),1-2*(u[1]*u[1]+u[3]*u[3]),2*(u[2]*u[3]-u[0]*u[1])];
  if(state!=='play'){
   // Menus: tap red or blue, tap green to choose, shake or toss to go back.
   if(!p.nav)return;p.nav.push(a,g,dt,up);p.navAge+=dt;if(p.navAge<.02)return;p.navAge=0;
   const e=p.nav.frame();if(e?.action==='fault'){p.nav.start();return}
   if(e?.action)action(e.action);return;
  }
  const r=p.round;if(!r||(!r.accepting&&!r.pendingRelease))return;
  const pose=root.BallZLivingBall?.axis?.(u);if(pose)p.axis=pose;if(p.lift)p.liveOffset=p.lift.push(s);
  const flying=['flight','catch'].includes(p.gate.phase);
  if(!flying&&p.pause){const tap=p.pause.push(a,g,dt,up,false,false);if(tap?.pause){pause(LABEL[i]+' paused.');return}}
  const before=p.gate.phase,event=p.gate.push(s);
  if(before!=='flight'&&p.gate.phase==='flight')r.beginRelease();
  if(event==='shot'&&p.gate.phase==='released'&&r.pendingRelease)shoot(i,p.gate.turns);
  else if(event==='retry')r.cancelRelease();
 }
 function onKey(e){
  if(!active||e.repeat||e.type!=='keydown')return;
  if(pauseMenu?.open){pauseMenu.keydown(e);return;}
  const k=e.key;
  if(k==='Escape'){e.preventDefault();if(state==='play'||state==='count')pause('');else action('back');return}
  if(state==='play'){
   if(k==='Enter'||k==='ArrowUp'||k===' '){e.preventDefault();shoot(0,.9+Math.random()*.2)}
   else if(k==='w'||k==='W'){e.preventDefault();shoot(1,.9+Math.random()*.2)}
   return;
  }
  if(k==='Enter'||k===' '){e.preventDefault();action('select')}
 }
 // ---------- Frame ----------
 function toast(i,msg){const h=halves[i];h.toast.textContent=msg;h.toast.hidden=false;h.toastUntil=performance.now()+1100}
 function tick(i,dt){
  const p=players[i],r=p.round,h=halves[i];if(!r)return;
  const moment=r.moment;
  const events=state==='play'?r.tick(dt):[];
  if(r.moment!==moment&&r.moment?.kind==='fire')toast(i,'ON FIRE!');
  for(const shot of events){
   if(shot.make){toast(i,shot.points>1?'+'+shot.points+'!':'NICE!');sound('swish',1,i?.5:-.5)}
   else{const tip=shot.turns>win.max?'Miss! Too many spins':shot.turns<win.min?'Miss! Not a full spin':'';if(tip)toast(i,tip)}
  }
  for(const hit of r.contacts)if(hit.power>.13)sound(hit.kind==='floor'?'wood':hit.kind==='wall'?'board':hit.kind,Math.min(1,.25+hit.power),i?.5:-.5);
  text(h.score,String(r.score));text(h.clock,String(Math.ceil(r.remaining)));
  h.el.dataset.fire=String(r.onFire);h.el.dataset.urgent=String(r.started&&r.remaining<=5);
  try{p.scene?.draw({round:r,gate:p.gate,liveOffset:p.liveOffset,axis:p.axis})}catch{}
  if(h.toastUntil&&performance.now()>h.toastUntil){h.toast.hidden=true;h.toastUntil=0}
 }
 function loop(t){
  if(!active)return;raf=root.requestAnimationFrame(loop);
  const dt=last?clamp((t-last)/1000,0,.1):0;last=t;
  if(state==='count'){countdown-=dt;const n=Math.ceil(countdown-.2);text(overlay.querySelector('h2'),n>0?String(n):'GO!');if(countdown<=.2)go()}
  if(!players[0]?.round)return;
  for(let i=0;i<2;i++)tick(i,state==='play'?dt:0);
  if(state==='play'&&players.every(p=>p.round.done))finish();
 }
 // ---------- Route ----------
 function enter(){
  if(!build())return;
  active=true;last=0;
  for(let i=0;i<2;i++){if(!players[i])players[i]=makePlayer(i);players[i].nav?.start()}
  const second=root.BallZSecondBall;
  if(second&&!unsub)unsub=second.subscribe((a,g,dt,q)=>sample(1,a,g,dt,q));
  second?.prepare?.().then(()=>{if(active)refreshReady()},()=>{});
  refreshReady();paintLobby();
  cancelAnimationFrame(raf);raf=root.requestAnimationFrame(loop);
 }
 function leave(){
  if(!active)return;active=false;pauseMenu?.hide();cancelAnimationFrame(raf);raf=0;unsub?.();unsub=null;
  for(const p of players){p?.nav?.stop?.();p?.card?.hide?.()}
 }
 doc.addEventListener('keydown',onKey);
 doc.addEventListener('ballz:multiplayer',refreshReady);
 doc.addEventListener('visibilitychange',()=>{if(active&&doc.hidden)pause('Paused while away.')});
 if(doc.documentElement.dataset.ballzRoute==='arcade-duo')enter();
 root.BallZArcadeDuo=Object.assign({enter,leave,phase:v=>{primaryReady=!!v;refreshReady()},sample:(a,g,dt,q)=>sample(0,a,g,dt,q),suspend:()=>pause('Paused'),action,get state(){return state},players:()=>players},api);
})(typeof globalThis!=='undefined'?globalThis:this);

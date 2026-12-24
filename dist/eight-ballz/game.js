/* 8 Ballz: ask a question, shake Ball2, and the answer die rises in the
   window. Works with Ball2, a phone's own motion, or a mouse/finger that grabs
   and shakes the ball. Presentation, input and sound only; answers and the
   shake charge live in core.js, drawing in render.js. */
(function(){
 'use strict';
 const Core=window.BallZEightBallzCore,Render=window.BallZEightBallzRender;
 const root=document.getElementById('eight-ballz');
 if(!root||!Core||!Render||root.dataset.ready==='true')return;
 root.dataset.ready='true';
 const {DECKS,DECK_ORDER,MOODS,clamp}=Core;
 // The die waits in the dark (hush), floats up (rise), then the answer lands.
 const TIMING=Render.TIMING||{hush:.55,rise:2.1},LAND=TIMING.hush+TIMING.rise;
 const now=()=>performance.now()/1000;

 root.innerHTML=`<div class="eb-stage" data-phase="idle" data-input="mouse">
  <canvas class="eb-canvas" aria-hidden="true"></canvas>
  <header class="eb-top">
   <button type="button" class="eb-btn eb-home" data-eb="home"><span aria-hidden="true">‹</span> Home</button>
   <h1 class="eb-brand"><span class="eb-brand-8">8</span> Ballz</h1>
   <button type="button" class="eb-btn eb-found" data-eb="book" aria-label="Answer book"><span class="eb-found-count">0</span><small>found</small></button>
  </header>
  <div class="eb-banner" aria-hidden="true"></div>
  <div class="eb-caption" aria-live="polite" hidden><span class="eb-mood"></span><strong class="eb-answer"></strong><span class="eb-new" hidden>New!</span></div>
  <div class="eb-bottom">
   <p class="eb-hint"><b class="eb-hint-main">Ask a question. Then shake!</b><span class="eb-hint-sub"></span></p>
   <div class="eb-decks" role="radiogroup" aria-label="Answer style">${DECK_ORDER.map(id=>`<button type="button" class="eb-deck" role="radio" data-deck="${id}" style="--deck:${DECKS[id].color}"><b>${DECKS[id].name}</b><small>${DECKS[id].tagline}</small></button>`).join('')}<p class="eb-deck-keys" aria-hidden="true"><i class="eb-dot eb-dot-blue"></i><i class="eb-dot eb-dot-red"></i>Tap to change style</p></div>
   <button type="button" class="eb-btn eb-shake" data-eb="shake"><span class="eb-shake-icon" aria-hidden="true"></span>Shake for me</button>
  </div>
  <div class="eb-overlay eb-book" hidden role="dialog" aria-label="Answer book"><div class="eb-card eb-book-card">
   <h2>Answer book</h2><p class="eb-book-total"></p>
   <div class="eb-book-decks"></div>
   <p class="eb-card-hint">Tap red or blue to scroll. Tap green to close.</p>
   <button type="button" class="eb-btn eb-menu-item" data-eb="close-book">Close</button>
  </div></div>
 </div>`;
 const $=sel=>root.querySelector(sel);
 const stage=$('.eb-stage'),canvas=$('.eb-canvas'),ctx=canvas.getContext('2d');
 const renderer=Render.create();
 const charge=new Core.ShakeCharge();

 // Saved progress: style, discovered answers, questions asked.
 const store=window.BallZPlatform?.createStore?.('eight-ballz',{validate:Core.validSave});
 const saved=Core.cleanSave?Core.cleanSave(store?.read?.()):store?.read?.();
 let deck=saved?.deck||'classic',found=new Set(saved?.found||[]),asked=saved?.asked||0,worldsFound=new Set(saved?.worlds||[]);
 const save=()=>{try{store?.write({deck,found:[...found],asked,worlds:[...worldsFound]});}catch{}};
 // backdrop: the fortune teller's stage, or the world the last answer opened
 let world=null,nextWorld=null,sceneMix=0,sceneTarget=0,darkness=0,worldUntil=0;

 let active=false,ballReady=false,raf=0,lastFrame=0,t0=now();
 let phase='idle',answer=null,revealAt=-1,burstId=0,burstPending=0,captionAt=0,newFind=false,recent=[];
 let shakeCommitted=false,lastShakeEnd=-9,lastFizzleVoice=-9,emblem=1,ringAlpha=.55,revealGlow=0,groovePop=0;
 // motion presentation
 const tilt={x:0,y:0,z:0},tiltV={x:0,y:0,z:0},offset={x:0,y:0},offsetV={x:0,y:0},slosh={x:0,y:0},sloshT={x:0,y:0};
 let shakeJit={x:0,y:0},lastBuzz=-9,squash=0,grav=null,impulse={x:0,y:0,z:0},ballLevelAt=-9,motionAt=-9;
 // pointer
 let drag=null,pointerLevel=0,autoUntil=0,autoHeld=false,geometry={cx:0,cy:0,R:100},motionPermission=null,phoneAt=-9;

 // ---------- sound ----------
 const audio={ctx:null};
 function ensureAudio(){
  try{
   if(audio.ctx){if(audio.ctx.state==='suspended')audio.ctx.resume?.().catch(()=>{});return audio.ctx;}
   const AC=window.AudioContext||window.webkitAudioContext;if(!AC)return null;
   const c=new AC();audio.ctx=c;
   audio.master=c.createGain();audio.master.gain.value=0;audio.master.connect(c.destination);
   const len=c.sampleRate*2,buf=c.createBuffer(1,len,c.sampleRate),d=buf.getChannelData(0);
   let b=0;for(let i=0;i<len;i++){b=.97*b+.03*(Math.random()*2-1);d[i]=b*4+(Math.random()*2-1)*.15;}
   audio.noise=buf;
   const src=c.createBufferSource();src.buffer=buf;src.loop=true;
   audio.bp=c.createBiquadFilter();audio.bp.type='bandpass';audio.bp.frequency.value=500;audio.bp.Q.value=1.2;
   audio.slosh=c.createGain();audio.slosh.gain.value=0;src.connect(audio.bp).connect(audio.slosh).connect(audio.master);src.start();
   // deep rumble that grows with the charge
   const rsrc=c.createBufferSource();rsrc.buffer=buf;rsrc.loop=true;const rlp=c.createBiquadFilter();rlp.type='lowpass';rlp.frequency.value=140;
   audio.rumble=c.createGain();audio.rumble.gain.value=0;rsrc.connect(rlp).connect(audio.rumble).connect(audio.master);rsrc.start();
   audio.sub=c.createOscillator();audio.sub.type='sine';audio.sub.frequency.value=42;const sg=c.createGain();sg.gain.value=.6;audio.sub.connect(sg).connect(audio.rumble);audio.sub.start();
   audio.hum=c.createGain();audio.hum.gain.value=0;const lp=c.createBiquadFilter();lp.type='lowpass';lp.frequency.value=900;audio.hum.connect(lp).connect(audio.master);
   audio.o1=c.createOscillator();audio.o1.type='triangle';audio.o1.frequency.value=110;audio.o1.connect(audio.hum);audio.o1.start();
   audio.o2=c.createOscillator();audio.o2.type='sine';audio.o2.frequency.value=165;audio.o2.detune.value=7;audio.o2.connect(audio.hum);audio.o2.start();
   // a soft, mysterious pad under everything
   audio.pad=c.createGain();audio.pad.gain.value=0;const plp=c.createBiquadFilter();plp.type='lowpass';plp.frequency.value=700;plp.Q.value=4;
   const lfo=c.createOscillator(),lfoG=c.createGain();lfo.frequency.value=.08;lfoG.gain.value=380;lfo.connect(lfoG).connect(plp.frequency);lfo.start();
   audio.pad.connect(plp).connect(audio.master);
   for(const [n,det] of [[45,-6],[52,5],[57,-3],[64,7],[69,0]]){const o=c.createOscillator();o.type=n>60?'sine':'triangle';o.frequency.value=440*Math.pow(2,(n-69)/12);o.detune.value=det;const g=c.createGain();g.gain.value=n>60?.5:.8;o.connect(g).connect(audio.pad);o.start();}
   return c;
  }catch{return null;}
 }
 const muted=()=>!!window.BallZMasterSound?.muted;
 function audioFrame(level,chargeLevel,shaking){
  const c=audio.ctx;if(!c)return;const t=c.currentTime;
  audio.master.gain.setTargetAtTime(active&&!muted()&&!document.hidden?.75:0,t,.05);
  audio.slosh.gain.setTargetAtTime(level*.34,t,.04);
  audio.bp.frequency.setTargetAtTime(320+level*1300+Math.sin(t*9)*120*level,t,.05);
  audio.hum.gain.setTargetAtTime(shaking?.035+chargeLevel*.07:0,t,.08);
  audio.rumble.gain.setTargetAtTime(shaking?Math.pow(chargeLevel,1.5)*.55:0,t,shaking?.08:.25);
  audio.sub.frequency.setTargetAtTime(38+chargeLevel*22,t,.1);
  // the room goes quiet while the die rises out of the dark
  const rising=phase==='rising'&&revealAt>=0&&now()-revealAt<LAND;
  audio.pad.gain.setTargetAtTime(rising?.012:.045+level*.03,t,rising?.15:.6);
  audio.o1.frequency.setTargetAtTime(98+chargeLevel*230,t,.08);audio.o2.frequency.setTargetAtTime(147+chargeLevel*345,t,.08);
 }
 function tone(freq,at,dur,{type='sine',gain=.18,slide=0}={}){
  const c=audio.ctx;if(!c||muted())return;
  const o=c.createOscillator(),g=c.createGain();o.type=type;o.frequency.setValueAtTime(freq,at);if(slide)o.frequency.exponentialRampToValueAtTime(Math.max(30,freq*slide),at+dur);
  g.gain.setValueAtTime(0,at);g.gain.linearRampToValueAtTime(gain,at+.012);g.gain.exponentialRampToValueAtTime(.0008,at+dur);
  o.connect(g).connect(audio.master);o.start(at);o.stop(at+dur+.05);
 }
 function whoosh(at,dur=.7,from=280,to=2600,gain=.22){
  const c=audio.ctx;if(!c||muted())return;
  const s=c.createBufferSource();s.buffer=audio.noise;const f=c.createBiquadFilter();f.type='bandpass';f.Q.value=2.2;
  f.frequency.setValueAtTime(from,at);f.frequency.exponentialRampToValueAtTime(to,at+dur);
  const g=c.createGain();g.gain.setValueAtTime(0,at);g.gain.linearRampToValueAtTime(gain,at+dur*.6);g.gain.exponentialRampToValueAtTime(.001,at+dur);
  s.connect(f).connect(g).connect(audio.master);s.start(at,Math.random());s.stop(at+dur+.05);
 }
 const NOTE=n=>440*Math.pow(2,(n-69)/12);
 const CHORDS={yes:[72,76,79,84],maybe:[69,74,76,81],no:[67,63,60],dare:[72,79,76,84,88]};
 function revealSound(a){
  const c=ensureAudio();if(!c)return;const t=c.currentTime;
  if(!muted()){
   // a hush, then an eerie theremin glide and a slow swell as the die floats up
   const up=t+TIMING.hush,R=TIMING.rise;
   tone(55,t,LAND,{type:'sine',gain:.12});
   whoosh(up,R,180,1400,.1);
   const o=c.createOscillator(),g=c.createGain(),v=c.createOscillator(),vg=c.createGain();
   o.type='sine';o.frequency.setValueAtTime(196,up);o.frequency.exponentialRampToValueAtTime(587,up+R);
   v.frequency.value=5.5;vg.gain.value=9;v.connect(vg).connect(o.frequency);
   g.gain.setValueAtTime(0,up);g.gain.linearRampToValueAtTime(.07,up+R*.5);g.gain.exponentialRampToValueAtTime(.001,up+R+.25);
   o.connect(g).connect(audio.master);o.start(up);v.start(up);o.stop(up+R+.3);v.stop(up+R+.3);
  }
  const notes=CHORDS[a.mood]||CHORDS.yes,step=a.mood==='no'?.13:.085,base=t+LAND;
  notes.forEach((n,i)=>{tone(NOTE(n),base+i*step,a.mood==='no'?.5:.9,{type:'triangle',gain:.13});tone(NOTE(n+12),base+i*step,.6,{gain:.05});});
  if(a.mood==='no')tone(NOTE(48),base+.3,.6,{type:'sine',gain:.16,slide:.7});
  if(a.rarity!=='common'){
   const sparkle=a.rarity==='legendary'?18:8;
   for(let i=0;i<sparkle;i++)tone(NOTE(84+Math.floor(Math.random()*16)),base+.25+i*.055,.35,{gain:.05});
  }
  if(a.rarity==='legendary'){tone(NOTE(36),base,1.6,{type:'sine',gain:.3,slide:.5});[60,64,67,72].forEach(n=>tone(NOTE(n),base+.45,1.8,{type:'sawtooth',gain:.035}));}
 }
 function blip(up=true){const c=ensureAudio();if(!c)return;const t=c.currentTime;tone(up?740:587,t,.12,{type:'triangle',gain:.12});tone(up?1109:880,t+.05,.12,{gain:.07});}
 function fizzleSound(){const c=ensureAudio();if(!c)return;const t=c.currentTime;tone(330,t,.25,{type:'triangle',gain:.1,slide:.6});}
 function startSound(){const c=ensureAudio();if(!c)return;const t=c.currentTime;whoosh(t,.35,900,400,.12);}
 function bubbleSound(level){const c=audio.ctx;if(!c||muted()||Math.random()>level*.5)return;tone(600+Math.random()*900,c.currentTime,.07,{gain:.03,slide:1.6});}
 // The 8 Ball's own voice reads every answer (pre-recorded clips; Ryan stays the host).
 const voiceBase=(()=>{try{return new URL('voice/',document.currentScript?.src||location.href).href;}catch{return 'eight-ballz/voice/';}})();
 let answerVoice=null,voiceToken=0;
 function loadAnswerVoice(a){
  const token=++voiceToken;answerVoice=null;
  const c=ensureAudio();if(!c||typeof fetch!=='function')return;
  fetch(voiceBase+a.id+'.mp3').then(r=>r.ok?r.arrayBuffer():Promise.reject()).then(b=>c.decodeAudioData(b)).then(buf=>{if(token===voiceToken)answerVoice={buf,id:a.id};}).catch(()=>{});
 }
 function playAnswerVoice(a){
  const c=audio.ctx;if(!c||muted()||!active||!answerVoice||answerVoice.id!==a.id)return false;
  try{window.BallZVoice?.stop?.('eight-ballz');}catch{}
  const src=c.createBufferSource(),g=c.createGain();src.buffer=answerVoice.buf;g.gain.value=1.1;src.connect(g).connect(audio.master);src.start();audio.voiceSrc=src;return true;
 }
 function stopAnswerVoice(){voiceToken++;try{audio.voiceSrc?.stop();}catch{}audio.voiceSrc=null;}
 function speak(words,priority=2){try{window.BallZVoice?.speak?.(words,{channel:'eight-ballz',priority,replace:true,maxAge:2600,valid:()=>active});}catch{}}

 // ---------- UI ----------
 function paintDecks(){
  for(const b of root.querySelectorAll('.eb-deck')){const on=b.dataset.deck===deck;b.setAttribute('aria-checked',String(on));b.classList.toggle('eb-on',on);}
  stage.style.setProperty('--deck',DECKS[deck].color);
 }
 function paintFound(){const p=Core.progress([...found]);$('.eb-found-count').textContent=p.found+'/'+p.total;}
 function paintHint(){
  const sub=$('.eb-hint-sub');
  const text=ballReady?'Tap red or blue to change style · Tap green for menu':(phoneAt>now()-3?'Shake your phone, or grab the ball':'Grab the ball and shake it, or press Shake for me');
  if(sub.textContent!==text)sub.textContent=text;
  stage.dataset.input=ballReady?'ball':'mouse';
 }
 function setDeck(id,{sound=true}={}){
  if(!DECKS[id]||id===deck&&!sound)return;
  deck=id;paintDecks();save();if(sound)blip(true);
  flashBanner(DECKS[id].name+' answers');
 }
 function cycleDeck(dir){const i=DECK_ORDER.indexOf(deck);setDeck(DECK_ORDER[(i+dir+DECK_ORDER.length)%DECK_ORDER.length]);}
 let bannerTimer=0;
 function flashBanner(text,kind=''){
  const el=$('.eb-banner');el.textContent=text;el.dataset.kind=kind;el.classList.remove('eb-show');void el.offsetWidth;el.classList.add('eb-show');
  clearTimeout(bannerTimer);bannerTimer=setTimeout(()=>el.classList.remove('eb-show'),kind==='legendary'?2600:1500);
 }
 function showCaption(){
  const cap=$('.eb-caption');if(!answer){cap.hidden=true;return;}
  cap.hidden=false;cap.dataset.mood=answer.mood;cap.dataset.rarity=answer.rarity;
  $('.eb-mood').textContent=MOODS[answer.mood].label;
  $('.eb-answer').textContent=answer.text;$('.eb-new').hidden=!newFind;
  cap.classList.remove('eb-in');void cap.offsetWidth;cap.classList.add('eb-in');
 }
 function hideCaption(){$('.eb-caption').hidden=true;}
 // The pause menu is the site's own, the same one Putt Club and Racing use.
 let pauseMenu=null;
 function openOverlay(name){
  if(name==='pause'){
   for(const el of root.querySelectorAll('.eb-overlay'))el.hidden=true;
   pauseMenu??=window.BallZPauseMenu?.create({owner:'eight-ballz',host:root.querySelector('.eb-stage')||root,ready:()=>ballReady&&now()-motionAt<1.5,onBack:()=>{closeOverlays();blip(false);}});
   pauseMenu?.show({title:'Paused',detail:'Ask another question whenever you like.',actions:[
    {id:'resume',label:'Keep playing',sub:'Back to the ball',primary:true,run:()=>{closeOverlays();blip(false);}},
    {id:'book',label:'Answer book',sub:'Every answer you have found',run:()=>openOverlay('book')},
    {id:'home',label:'Home',sub:'Leave 8 Ballz',run:goHome}
   ]});
   return;
  }
  pauseMenu?.hide();
  for(const el of root.querySelectorAll('.eb-overlay'))el.hidden=!el.classList.contains('eb-'+name);
  if(name==='book')paintBook();
  menuFocus=0;focusMenu(0);blip(true);
 }
 function closeOverlays(){pauseMenu?.hide();for(const el of root.querySelectorAll('.eb-overlay'))el.hidden=true;}
 const overlayOpen=()=>(pauseMenu?.open?pauseMenu.el:null)||[...root.querySelectorAll('.eb-overlay')].find(el=>!el.hidden)||null;
 let menuFocus=0;
 function menuItems(){const o=overlayOpen();return o?[...o.querySelectorAll('.eb-menu-item')]:[];}
 function focusMenu(i){const list=menuItems();if(!list.length)return;menuFocus=(i+list.length)%list.length;list.forEach((b,k)=>b.classList.toggle('eb-focus',k===menuFocus));list[menuFocus].focus({preventScroll:true});}
 function paintBook(){
  const p=Core.progress([...found]);
  const ws=Object.entries(Core.WORLDS||{});
  $('.eb-book-total').textContent=p.found+' of '+p.total+' answers found · '+p.legendary+' of '+p.legendaryTotal+' legendary · '+[...worldsFound].filter(w=>Core.WORLDS?.[w]).length+' of '+ws.length+' worlds';
  const worldList=ws.map(([id,w])=>worldsFound.has(id)?`<li data-rarity="${w.superRare?'legendary':'common'}">${escapeHtml(w.name)}${w.superRare?' (super rare)':''}</li>`:`<li class="eb-locked" data-rarity="${w.superRare?'legendary':'common'}">${w.superRare?'Super rare ?':'?'}</li>`).join('');
  $('.eb-book-decks').innerHTML=DECK_ORDER.map(id=>{
   const d=DECKS[id],pd=p.decks[id];
   const chips=d.answers.map(a=>found.has(a.id)?`<li data-mood="${a.mood}" data-rarity="${a.rarity}">${escapeHtml(a.text)}</li>`:`<li class="eb-locked" data-rarity="${a.rarity}">?</li>`).join('');
   return `<section style="--deck:${d.color}"><h3>${d.name} <small>${pd.found}/${pd.total}</small></h3><ul>${chips}</ul></section>`;
  }).join('')+(ws.length?`<section style="--deck:#ffd54a"><h3>Worlds</h3><ul>${worldList}</ul></section>`:'');
 }
 const escapeHtml=s=>String(s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
 function goHome(){closeOverlays();if(typeof window.showPage==='function')window.showPage('home');else location.hash='#home';}
 root.addEventListener('click',e=>{
  const deckBtn=e.target.closest('[data-deck]');if(deckBtn){ensureAudio();setDeck(deckBtn.dataset.deck);return;}
  const b=e.target.closest('[data-eb]');if(!b)return;ensureAudio();
  const act=b.dataset.eb;
  if(act==='home')goHome();
  else if(act==='book')openOverlay('book');
  else if(act==='close-book'||act==='resume'){closeOverlays();blip(false);}
 });
 // Shake for me: a tap shakes for a moment; holding keeps shaking.
 const shakeBtn=$('.eb-shake');
 shakeBtn.addEventListener('pointerdown',e=>{e.preventDefault();ensureAudio();askMotionPermission();autoHeld=true;autoUntil=now()+1.1;});
 const releaseAuto=()=>{if(autoHeld){autoHeld=false;autoUntil=Math.max(autoUntil,now()+.15);}};
 shakeBtn.addEventListener('pointerup',releaseAuto);shakeBtn.addEventListener('pointercancel',releaseAuto);shakeBtn.addEventListener('pointerleave',releaseAuto);
 shakeBtn.addEventListener('keydown',e=>{if(e.key===' '||e.key==='Enter'){e.preventDefault();ensureAudio();autoUntil=now()+1.3;}});
 // Grab the ball and shake it with a mouse or finger.
 canvas.addEventListener('pointerdown',e=>{
  ensureAudio();askMotionPermission();
  const r=canvas.getBoundingClientRect(),x=e.clientX-r.left,y=e.clientY-r.top,g=geometry;
  if(Math.hypot(x-g.cx,y-g.cy)>g.R*1.25)return;
  drag={id:e.pointerId,x0:x-offset.x,y0:y-offset.y,lx:x,ly:y,lt:now()};canvas.setPointerCapture?.(e.pointerId);stage.classList.add('eb-grab');e.preventDefault();
 });
 canvas.addEventListener('pointermove',e=>{
  if(!drag||e.pointerId!==drag.id)return;
  const r=canvas.getBoundingClientRect(),x=e.clientX-r.left,y=e.clientY-r.top,t=now(),dt=Math.max(.004,t-drag.lt);
  const sp=Math.hypot(x-drag.lx,y-drag.ly)/dt;
  pointerLevel=Math.max(pointerLevel,Core.pointerIntensity(sp,geometry.R));
  const tx=clamp(x-drag.x0,-geometry.R*.7,geometry.R*.7),ty=clamp(y-drag.y0,-geometry.R*.5,geometry.R*.5);
  tiltV.y+=(x-drag.lx)/geometry.R*2.2;tiltV.x-=(y-drag.ly)/geometry.R*2.2;
  sloshT.x=clamp(-(x-drag.lx)/dt/geometry.R*.12,-1,1);sloshT.y=clamp(-(y-drag.ly)/dt/geometry.R*.12,-1,1);
  drag.tx=tx;drag.ty=ty;drag.lx=x;drag.ly=y;drag.lt=t;
 });
 const endDrag=e=>{if(drag&&(!e||e.pointerId===drag.id)){drag=null;stage.classList.remove('eb-grab');}};
 canvas.addEventListener('pointerup',endDrag);canvas.addEventListener('pointercancel',endDrag);
 window.addEventListener('keydown',e=>{
  if(!active||e.defaultPrevented||e.altKey||e.ctrlKey||e.metaKey)return;
  const o=overlayOpen();
  if(pauseMenu?.open){pauseMenu.keydown(e);return;}
  if(e.key==='Escape'){e.preventDefault();if(o)closeOverlays();else goHome();return;}
  if(o)return;
  if(e.target?.closest?.('button,input,textarea,select')&&(e.key===' '||e.key==='Enter'))return;
  if(e.key===' '||e.key==='Enter'){e.preventDefault();ensureAudio();autoUntil=now()+1.3;}
  else if(e.key==='ArrowLeft'){e.preventDefault();ensureAudio();cycleDeck(-1);}
  else if(e.key==='ArrowRight'){e.preventDefault();ensureAudio();cycleDeck(1);}
 });

 // Phones: shaking the phone itself works when no ball is connected.
 function askMotionPermission(){
  if(motionPermission!==null||ballReady)return;
  const DME=window.DeviceMotionEvent;
  if(DME&&typeof DME.requestPermission==='function'){motionPermission='asking';DME.requestPermission().then(r=>{motionPermission=r;},()=>{motionPermission='denied';});}
  else motionPermission='granted';
 }
 window.addEventListener('devicemotion',e=>{
  if(!active||ballReady)return;
  const a=e.accelerationIncludingGravity,r=e.rotationRate;if(!a||a.x==null)return;
  const dt=clamp((e.interval||16)/(e.interval>1?1000:1),.004,.05);
  const acc=[a.x,a.y,a.z],gyr=r?[(r.alpha||0)*Math.PI/180,(r.beta||0)*Math.PI/180,(r.gamma||0)*Math.PI/180]:[0,0,0];
  const x=Core.ballIntensity(acc,gyr);if(x>.05)phoneAt=now();motionAt=now();
  motionSample(acc,gyr,dt,x);
 });

 // ---------- move card ----------
 // With Ball2, a big Shake card over a grey ball until the first answer of a
 // visit, like the opening lesson. The first shake brings the colour back.
 let moveCard=null,learnedShake=false;
 function card(){if(!moveCard&&window.BallZMoveCard?.create)moveCard=window.BallZMoveCard.create({host:stage});return moveCard}
 function paintMoveCard(){
  const c=card();if(!c)return;
  const show=active&&ballReady&&!learnedShake&&!overlayOpen()&&phase!=='rising';
  if(!show){c.hide();canvas.dataset.bzLearning='false';return}
  c.show({verb:'Shake',line:'Ask a question first',gesture:'shake',size:'big',tone:'shake'});
  canvas.dataset.bzLearning=String(phase!=='shaking');
 }

 // ---------- game flow ----------
 function onEvents(events){
  // The answer is still rising: let it land before the next question.
  if(phase==='rising'){charge.reset();return;}
  for(const ev of events){
   if(ev==='start')startShake();
   else if(ev==='reveal')reveal(charge.power??.5);
   else if(ev==='fizzle')fizzle();
  }
 }
 function startShake(){
  if(phase==='shaking')return;
  phase='shaking';stage.dataset.phase='shaking';shakeCommitted=false;
 }
 // A real shake (not a bump or a toss) clears the last answer and stirs the liquid.
 function commitShake(){
  if(shakeCommitted||phase!=='shaking'||charge.toss||charge.active<.3)return;
  shakeCommitted=true;stopAnswerVoice();answer=null;revealAt=-1;burstPending=0;captionAt=0;hideCaption();closeOverlays();startSound();
  sceneTarget=0;
 }
 function fizzle(){
  phase=answer?'answer':'idle';stage.dataset.phase=phase;if(shakeCommitted)lastShakeEnd=now();
  if(!shakeCommitted||charge.tossed)return;
  fizzleSound();flashBanner('Shake a little longer!');
  if(now()-lastFizzleVoice>7){lastFizzleVoice=now();speak('Shake');}
 }
 function reveal(power){
  const a=Core.pick(deck,power,{recent});
  recent.push(a.id);if(recent.length>12)recent.shift();
  newFind=!found.has(a.id);found.add(a.id);asked++;save();paintFound();
  learnedShake=true;answer=a;phase='rising';revealAt=now();lastShakeEnd=revealAt;stage.dataset.phase='rising';
  burstPending=revealAt+LAND;captionAt=revealAt+LAND+.3;
  revealSound(a);
  // the room goes dark, then the answer's world appears around the ball
  nextWorld=Core.pickWorld?Core.pickWorld(a,power):null;worldUntil=revealAt+LAND+14;
  const W=nextWorld&&Core.WORLDS?.[nextWorld];
  if(W){const fresh=!worldsFound.has(nextWorld);worldsFound.add(nextWorld);save();
   if(W.superRare)setTimeout(()=>active&&flashBanner('Super rare world: '+W.name+'!','legendary'),(LAND+(a.rarity==='common'?0:1.8))*1000);
   else if(fresh&&a.rarity==='common')setTimeout(()=>active&&flashBanner('New world: '+W.name,'rare'),LAND*1000);}
  if(a.rarity==='legendary')setTimeout(()=>active&&flashBanner('Legendary answer!','legendary'),LAND*1000);
  else if(a.rarity==='rare')setTimeout(()=>active&&flashBanner('Rare answer!','rare'),LAND*1000);
  loadAnswerVoice(a);
  setTimeout(()=>{if(answer!==a)return;if(!playAnswerVoice(a)&&a.mood==='dare')speak('New challenge');},LAND*1000+250);
  const p=Core.progress([...found]).decks[deck];
  if(newFind&&p.found===p.total)setTimeout(()=>{if(!active)return;speak('You did it',3);flashBanner('You found every '+DECKS[deck].name+' answer!','legendary');},2400);
 }

 // Shared motion path for Ball2 and phone motion.
 function motionSample(a,g,dt,x){
  if(overlayOpen()){return;}
  const m=Math.hypot(a[0],a[1],a[2])/9.81;
  onEvents(charge.step(x,dt,m));
  // high-passed acceleration sloshes the liquid; spin wobbles the ball
  if(!grav)grav=[...a];const k=1-Math.exp(-dt/.45);for(let i=0;i<3;i++)grav[i]+=(a[i]-grav[i])*k;
  sloshT.x=clamp((a[0]-grav[0])/9.81*.6,-1,1);sloshT.y=clamp((a[1]-grav[1])/9.81*.6,-1,1);
  impulse.x+=clamp(g[0],-25,25)*dt;impulse.y+=clamp(g[1],-25,25)*dt;impulse.z+=clamp(g[2],-25,25)*dt;
  const jolt=Math.abs(m-1);if(jolt>.6)squash=Math.max(squash,Math.min(.06,(jolt-.6)*.05));
 }

 // Ball2 menu taps use the shared BallZ gesture reader, so red, blue, green
 // and toss mean the same as everywhere else in BallZ.
 const Menu=window.BallZMenuMotion,Net=window.BallZInternet;
 const nav=Menu?.ButtonNavigation&&Net?.MotionInput&&typeof ImpactDetector!=='undefined'&&typeof ShakeDetector!=='undefined'?new Menu.ButtonNavigation(new Net.MotionInput({Impact:ImpactDetector,Shake:ShakeDetector}),ShakeDetector,{tossChoice:true}):null;
 let navBusy=false;
 function navSample(a,g,dt,up){
  if(!nav)return;
  // Only a real (committed) shake, and a moment after it, silences the taps.
  // A tap is a jolt too: gating on the shake meter swallowed every colour tap.
  const quiet=!(phase==='shaking'&&shakeCommitted)&&now()-lastShakeEnd>.7;
  if(!quiet){if(!navBusy){navBusy=true;nav.stop();}return;}
  if(navBusy||!nav.active){navBusy=false;nav.setGameplayPause?.(false);nav.start();}
  nav.push(a,g,dt,up);
  const {action}=nav.frame();if(!action)return;
  if(action==='fault'){nav.start();return;}
  navAction(action);
 }
 function navAction(action){
  if(pauseMenu?.open){pauseMenu.action(action,'ball');return;}
  const o=overlayOpen();
  if(o){
   // The answer book scrolls with red (down) and blue (up); its only button is Close.
   if((action==='left'||action==='right')&&o.classList.contains('eb-book')){const c=o.querySelector('.eb-book-card');if(c)c.scrollBy?.({top:(action==='right'?1:-1)*c.clientHeight*.7,behavior:'smooth'});blip(action==='right');}
   else if(action==='left'||action==='right'){blip(action==='right');focusMenu(menuFocus+(action==='right'?1:-1));}
   else if(action==='select'){menuItems()[menuFocus]?.click();}
   else if(action==='back'){closeOverlays();blip(false);}
   return;
  }
  if(action==='left')cycleDeck(-1);
  else if(action==='right')cycleDeck(1);
  else if(action==='select'||action==='back')openOverlay('pause');
 }

 // ---------- frame loop ----------
 function resize(){
  const dpr=Math.min(2,window.devicePixelRatio||1),w=stage.clientWidth||window.innerWidth,h=stage.clientHeight||window.innerHeight;
  const scale=Math.min(dpr,2560/Math.max(1,w));
  const W=Math.round(w*scale),H=Math.round(h*scale);
  if(canvas.width!==W||canvas.height!==H){canvas.width=W;canvas.height=H;}
  return {w,h,scale};
 }
 function frame(){
  raf=0;if(!active||document.hidden)return;
  const t=now(),dt=clamp(t-(lastFrame||t),0,.05);lastFrame=t;
  // pointer and button shaking feed the same charge
  const auto=t<autoUntil||autoHeld;
  let ptr=pointerLevel;pointerLevel*=Math.exp(-dt/.12);
  if(auto)ptr=Math.max(ptr,.85);
  // Ball and phone samples drive the charge themselves; otherwise the frame does.
  if(ptr>.01||drag||auto||t-motionAt>.12)onEvents(charge.step(ptr,dt));
  if(auto){const j=geometry.R*.18;offset.x+=(Math.sin(t*38)*j-offset.x)*.5;offset.y+=(Math.cos(t*31)*j*.55-offset.y)*.5;tiltV.y+=Math.sin(t*41)*.9;tiltV.x+=Math.cos(t*35)*.6;sloshT.x=Math.sin(t*38);sloshT.y=Math.cos(t*31)*.6;}
  // wobble springs (gyro impulse, drag and auto shake), always settling face-on
  tiltV.x+=impulse.x*.6;tiltV.y+=impulse.y*.6;tiltV.z+=impulse.z*.3;impulse={x:0,y:0,z:0};
  for(const k of ['x','y','z']){const lim=k==='z'?.5:.7;tiltV[k]+=(-tilt[k]*42-tiltV[k]*7.5)*dt;tilt[k]=clamp(tilt[k]+tiltV[k]*dt,-lim,lim);}
  const tx=drag?drag.tx||0:auto?offset.x:0,ty=drag?drag.ty||0:auto?offset.y:0;
  if(!auto){offsetV.x+=((tx-offset.x)*90-offsetV.x*12)*dt;offsetV.y+=((ty-offset.y)*90-offsetV.y*12)*dt;offset.x+=offsetV.x*dt;offset.y+=offsetV.y*dt;}
  slosh.x+=(sloshT.x-slosh.x)*Math.min(1,dt*6);slosh.y+=(sloshT.y-slosh.y)*Math.min(1,dt*6);sloshT.x*=Math.exp(-dt*3);sloshT.y*=Math.exp(-dt*3);
  squash*=Math.exp(-dt*9);if(charge.level>.3)squash=Math.max(squash,Math.sin(t*30)*.012*charge.level);
  // rumble: the longer the shake, the harder the ball trembles
  const rum=phase==='shaking'&&shakeCommitted?Math.pow(charge.charge,1.4)*(.4+.6*Math.min(1,charge.level*2)):0;
  if(rum>.01){const j=geometry.R*.035*rum;shakeJit.x=(Math.random()*2-1)*j;shakeJit.y=(Math.random()*2-1)*j;tilt.z+=(Math.random()*2-1)*.03*rum;
   if(t-lastBuzz>.13&&!ballReady){lastBuzz=t;try{navigator.vibrate?.(Math.round(8+rum*30));}catch{}}}
  else{shakeJit.x*=.5;shakeJit.y*=.5;}
  // state presentation
  commitShake();
  const shaking=phase==='shaking'&&shakeCommitted;
  emblem+=((answer||shaking?0:1)-emblem)*Math.min(1,dt*4);
  ringAlpha+=((shaking||charge.charge>.01?1:.5)-ringAlpha)*Math.min(1,dt*5);
  const rev=revealAt>=0?t-revealAt:-1;
  if(phase==='rising'&&rev>LAND+.4){phase='answer';stage.dataset.phase='answer';}
  revealGlow=answer&&rev>=0?clamp((rev-LAND+.2)/.5,0,1)*(.55+.45*Math.exp(-(rev-LAND-.3)*1.2)):revealGlow*Math.exp(-dt*3);
  groovePop=answer&&rev>LAND-.05&&rev<LAND+.75?Math.sin((rev-LAND+.05)/.8*Math.PI)*.8:0;
  // backdrop: dark during the hush, the answer's world during the rise, back to the stage later
  if(revealAt>=0&&rev>=0&&rev<LAND+1){
   const H=TIMING.hush;
   if(rev<H){darkness=Math.max(darkness,Math.min(1,rev/H*1.1));}
   else{if(nextWorld){world=nextWorld;nextWorld=null;sceneMix=sceneTarget=1;}darkness=Math.max(0,1-(rev-H)/(TIMING.rise*.7));}
  }else darkness=Math.max(0,darkness-dt*2);
  if(world&&worldUntil&&t>worldUntil&&phase!=='shaking'){sceneTarget=0;worldUntil=0;}
  sceneMix+=(sceneTarget-sceneMix)*Math.min(1,dt*2.2);if(sceneMix<.002&&sceneTarget===0){sceneMix=0;if(phase!=='rising')world=null;}
  let burst=burstId;if(burstPending&&t>=burstPending){burstPending=0;burst=++burstId;squash=.05;}
  if(captionAt&&t>=captionAt){captionAt=0;showCaption();}
  if(shaking&&Math.random()<dt*14)bubbleSound(charge.level);
  audioFrame(charge.level,charge.charge,shaking);
  paintHint();paintMoveCard();
  const {w,h,scale}=resize();
  ctx.setTransform(scale,0,0,scale,0,0);
  const portrait=h>w*1.15,wide=w>h*1.15;
  const g=renderer.draw(ctx,{t:t-t0,w,h,scale,cx:.5,cy:portrait?.37:.44,ballScale:portrait?1.15:wide?.93:.85,charge:charge.charge,level:charge.level,tilt,offset:{x:offset.x+shakeJit.x,y:offset.y+shakeJit.y},squash,slosh,glow:DECKS[deck].color,
   world,sceneMix,darkness,answer,revealT:rev,revealGlow,legendary:answer?.rarity==='legendary',burstId:burst,ringAlpha,emblem:!answer&&emblem>.02,emblemAlpha:emblem,groovePop});
  geometry=g;
  stage.style.setProperty('--ball-bottom',Math.round(g.cy+g.R*1.3)+'px');
  raf=requestAnimationFrame(frame);
 }
 function startLoop(){if(!raf&&active&&!document.hidden){lastFrame=0;raf=requestAnimationFrame(frame);}}
 document.addEventListener('visibilitychange',()=>{if(document.hidden){if(raf)cancelAnimationFrame(raf);raf=0;audioFrame(0,0,false);}else startLoop();});
 window.addEventListener('resize',()=>{if(active&&!raf)startLoop();});

 paintDecks();paintFound();paintHint();
 window.BallZEightBallz={
  enter(){
   active=true;learnedShake=!!answer;closeOverlays();charge.reset();phase=answer?'answer':'idle';stage.dataset.phase=phase;
   ensureAudio();startLoop();setTimeout(()=>{if(active&&!answer)speak(ballReady?'Ask a question, then shake.':'Shake');},700);
  },
  leave(){active=false;moveCard?.hide();canvas.dataset.bzLearning='false';stopAnswerVoice();closeOverlays();drag=null;autoUntil=0;autoHeld=false;nav?.stop();if(raf)cancelAnimationFrame(raf);raf=0;audioFrame(0,0,false);save();},
  suspend(){autoUntil=0;autoHeld=false;drag=null;},
  phase(ready){ballReady=!!ready;paintHint();if(!ready)nav?.stop();},
  checkpoint(){save();},
  sample(a,g,dt,q){
   if(!active||!Array.isArray(a)||!Array.isArray(g))return;
   ballReady=true;
   const x=Core.ballIntensity(a,g);if(x>.05)ballLevelAt=now();motionAt=now();
   motionSample(a,g,dt,x);
   // world up in the ball's frame, as the other BallZ games give the gesture reader
   let up=[0,1,0];try{if(typeof invRotate==='function')up=invRotate([0,1,0]);}catch{}
   navSample(a,g,dt,up);
  },
  // for tests and previews
  _debug:{charge,get phase(){return phase;},get answer(){return answer;},reveal,setDeck,cycleDeck,openOverlay,closeOverlays,navAction,get deck(){return deck;},found}
 };
})();

/* Big Catch: flick Ball2 to cast, shake when a fish bites, spin the ball to
   reel it in, and watch your catches pile up in the cooler. Works with Ball2,
   a phone's own motion, a mouse or finger, or the keyboard. Presentation,
   input and sound only; rules live in core.js, drawing in art.js. Nothing is
   saved between visits. */
(function(){
 'use strict';
 const Core=window.BallZBigCatchCore,Art=window.BallZBigCatchArt;
 const root=document.getElementById('big-catch');
 if(!root||!Core||!Art||root.dataset.ready==='true')return;
 root.dataset.ready='true';
 const {SPOTS,RARITY,clamp}=Core;
 const now=()=>performance.now()/1000;

 root.innerHTML=`<div class="bc-stage" data-phase="ready" data-input="mouse">
  <canvas class="bc-canvas" aria-hidden="true"></canvas>
  <header class="bc-top">
   <button type="button" class="bc-btn bc-home" data-bc="home"><span aria-hidden="true">‹</span> Home</button>
   <div class="bc-brand"><span class="bc-logo">Ball<i>Z</i></span><span class="bc-sep" aria-hidden="true"></span><b class="bc-spot-name"></b></div>
   <span class="bc-pill bc-cooler"><b>Cooler</b><small class="bc-cooler-n">0 fish</small></span>
   <span class="bc-pill bc-pause-pill"><b>Pause</b><small>Bounce</small></span>
   <button type="button" class="bc-btn bc-book-btn" data-bc="book" aria-label="Fish book"><span class="bc-book-count">0/${Core.FISH.length}</span><small>kinds</small></button>
  </header>
  <section class="bc-title" aria-label="Pick a fishing spot">
   <div class="bc-title-hero"><h2>Big Catch</h2><p>Flick to cast. Roll back to reel.</p></div>
   <div class="bc-spots" role="radiogroup" aria-label="Fishing spot">${SPOTS.map(s=>`<button type="button" class="bc-spot" role="radio" data-spot="${s.id}" style="--spot:${s.color}"><canvas class="bc-spot-art" width="320" height="180" aria-hidden="true"></canvas><b>${s.name}</b><small class="bc-spot-count"></small></button>`).join('')}</div>
  </section>
  <div class="bc-banner" aria-hidden="true"></div>
  <div class="bc-prompt" aria-live="polite"><span class="bc-prompt-ball" aria-hidden="true"></span><span class="bc-prompt-text"><b class="bc-prompt-main">Flick to cast!</b><span class="bc-prompt-sub"></span></span></div>
  <div class="bc-keys" hidden aria-label="Ball moves"></div>
  <div class="bc-fight" hidden aria-hidden="true">
   <div class="bc-track"><span class="bc-boat-icon"></span><span class="bc-fish-icon"></span></div>
   <div class="bc-away"><span></span></div>
  </div>
  <div class="bc-card" hidden aria-live="polite">
   <span class="bc-new" hidden>New!</span>
   <canvas class="bc-card-fish" width="280" height="130" aria-hidden="true"></canvas>
   <strong class="bc-name"></strong>
   <span class="bc-stars"></span>
   <span class="bc-size"></span>
  </div>
  <div class="bc-bottom"><button type="button" class="bc-btn bc-action" data-bc="action"><span class="bc-action-icon" aria-hidden="true"></span><span class="bc-action-label">Cast</span></button></div>
  <div class="bc-overlay bc-book" hidden role="dialog" aria-label="Fish book"><div class="bc-card-menu bc-book-card">
   <h2>Today's fish</h2><p class="bc-book-total"></p>
   <div class="bc-book-spots"></div>
   <p class="bc-menu-hint">Tap red or blue to scroll. Tap green to close.</p>
   <button type="button" class="bc-btn bc-menu-item" data-bc="close-book">Close</button>
  </div></div>
 </div>`;
 const $=sel=>root.querySelector(sel);
 const stage=$('.bc-stage'),canvas=$('.bc-canvas'),ctx=canvas.getContext('2d');
 const catchCard=$('.bc-card'),cardFishCanvas=$('.bc-card-fish'),cardFishCtx=cardFishCanvas.getContext('2d');

 // ---------- session state (never saved) ----------
 let spot='lake',spotFade=0,catches=[],caughtKinds=new Set(),recent=[],legendsAwake=false;
 let active=false,ballReady=false,raf=0,lastFrame=0,t0=now(),W=0,H=0;
 let phase='ready',phaseAt=now(),castPower=.7,castDist=.7,castAnim=null,bobber=null,waitUntil=0,nibbles=[],biteUntil=0,missed=0;
 let hooked=null,fight=null,caught=null,escaped=null,flying=null,coolerPop=0,reelSpin=0,reelShown=0,tensionShown=0;
 let splashes=[],waterRings=[],sparkles=[],shadow=null,fishTargets=[],activeTarget=null,biteAt=0,pointerSteer=null,leap=null,lastWarnVoice=-9,firstFight=true,firstCast=true,voiceAt={},screenShake=0;
 const flick=new Core.FlickDetector(),hook=new Core.HookDetector(),reel=new Core.ReelMeter(),bounce=new Core.BounceDetector();
 let lastBounceAt=-9,pausedAt=0,pauseTipShown=false,titleOpen=true;
 let holdReel=false,keyReel=false,circle=null,circleReel=0,pointerCast=null,castPending=null,lastNavAt=-9,motionAt=-9,phoneAt=-9,motionPermission=null;
 const setPhase=p=>{phase=p;phaseAt=now();stage.dataset.phase=p;paintAction();paintPrompt();};
 // Fish shadows patrol their own lanes and turn toward a nearby bobber.
 // The Ball2 bobber remains fully player-controlled.
 function addFishTarget(){
  const w=W||innerWidth,h=H||innerHeight,R=Math.min(w,h);
  let p=null;
  for(let tries=0;tries<24;tries++){
   const d=.12+Math.random()*.82,side=(Math.random()-.5)*1.65,q=Art.waterPoint(w,h,d,side);
   if(!fishTargets.some(f=>Math.hypot(f.x-q.x,f.y-q.y)<R*.105)){p=q;break;}
  }
  if(!p)p=Art.waterPoint(w,h,.2+Math.random()*.7,(Math.random()-.5)*1.4);
  const pick=Core.pickFish(spot,{catches:catches.length,power:.55,recent});
  const angle=Math.random()*Math.PI*2,speed=R*(.012+Math.random()*.012);
  fishTargets.push({x:p.x,y:p.y,homeX:p.x,homeY:p.y,scale:p.scale,size:.75+Math.random()*.55,fish:pick.fish,hiddenUntil:0,
   vx:Math.cos(angle)*speed,vy:Math.sin(angle)*speed*.32,phase:Math.random()*Math.PI*2,speed});
 }
 function swimFishTargets(dt,t){
  if(!fishTargets.length)return;
  const bounds=Art.layout(W,H),R=Math.min(W,H),left=W*.08,right=W*.94,top=bounds.horizon+H*.1,bottom=bounds.deckY-H*.1;
  for(const f of fishTargets){
   if(f.hiddenUntil>t)continue;
   const dx=bobber?bobber.x-f.x:0,dy=bobber?bobber.y-f.y:0,d=bobber?Math.hypot(dx,dy):Infinity;
   // Fish patrol naturally; when a bobber lands nearby, curious fish turn
   // toward it and circle before committing to a bite.
   const curiosity=bobber?clamp(1-d/(R*.42),0,1):0;
   const turn=Math.sin(t*.7+f.phase)*.7;
   const tx=Math.cos(f.phase+t*.28)*f.speed+Math.cos(turn)*f.speed*.45;
   const ty=Math.sin(f.phase+t*.24)*f.speed*.28;
   f.vx+=(tx-f.vx)*Math.min(1,dt*1.1);
   f.vy+=(ty-f.vy)*Math.min(1,dt*1.1);
   if(curiosity>0){
    const orbitX=dx/Math.max(1,d),orbitY=dy/Math.max(1,d);
    const swirl=Math.sin(t*1.8+f.phase)*.38;
    f.vx+=(orbitX+swirl)*f.speed*curiosity*1.8*dt;
    f.vy+=(orbitY-swirl)*f.speed*curiosity*1.1*dt;
   }
   f.x=clamp(f.x+f.vx*dt,left,right);
   f.y=clamp(f.y+f.vy*dt,top,bottom);
   if(f.x<=left+1||f.x>=right-1)f.vx*=-.8;
   if(f.y<=top+1||f.y>=bottom-1)f.vy*=-.8;
   f.x+=(f.homeX-f.x)*dt*.006;
   f.y+=(f.homeY-f.y)*dt*.006;
  }
 }
 function ensureFishSchool(){
  if(fishTargets.length)return;
  const count=Core.fishPopulation(new Date().getHours());
  for(let i=0;i<count;i++)addFishTarget();
 }
 function nearestFishTarget(){
  if(!bobber)return null;
  const R=Math.min(W,H),limit=R*.075;
  let best=null,dist=Infinity;
  for(const f of fishTargets){if(f.hiddenUntil>now())continue;const d=Math.hypot(f.x-bobber.x,(f.y-bobber.y)*1.1);if(d<dist){best=f;dist=d;}}
  return dist<limit?best:null;
 }
 function stepBobber(direction){
  if(phase!=='waiting'||!bobber)return false;
  const b=Art.layout(W,H),left=W*.1,right=W*.92,top=b.horizon+H*.12,bottom=b.deckY-H*.12;
  const dx=(right-left)*.1,dy=(bottom-top)*.1;
  if(direction==='left')bobber.x=clamp(bobber.x-dx,left,right);
  else if(direction==='right')bobber.x=clamp(bobber.x+dx,left,right);
  else if(direction==='up')bobber.y=clamp(bobber.y-dy,top,bottom);
  else if(direction==='down')bobber.y=clamp(bobber.y+dy,top,bottom);
  else return false;
  bobber.hopAt=now();sfx.blip(direction==='up'||direction==='right');
  return true;
 }

 // ---------- sound ----------
 const audio={ctx:null};
 const muted=()=>!!window.BallZMasterSound?.muted;
 function ensureAudio(){
  try{
   if(audio.ctx){if(audio.ctx.state==='suspended')audio.ctx.resume?.().catch(()=>{});return audio.ctx;}
   const AC=window.AudioContext||window.webkitAudioContext;if(!AC)return null;
   const c=new AC();audio.ctx=c;
   audio.master=c.createGain();audio.master.gain.value=0;audio.master.connect(c.destination);
   const len=c.sampleRate*2,buf=c.createBuffer(1,len,c.sampleRate),d=buf.getChannelData(0);
   let b=0;for(let i=0;i<len;i++){b=.985*b+.015*(Math.random()*2-1);d[i]=b*6+(Math.random()*2-1)*.08;}
   audio.noise=buf;
   // water lapping at the boat
   const src=c.createBufferSource();src.buffer=buf;src.loop=true;
   audio.waveF=c.createBiquadFilter();audio.waveF.type='lowpass';audio.waveF.frequency.value=520;
   audio.wave=c.createGain();audio.wave.gain.value=0;src.connect(audio.waveF).connect(audio.wave).connect(audio.master);src.start();
   const lfo=c.createOscillator(),lg=c.createGain();lfo.frequency.value=.16;lg.gain.value=.05;lfo.connect(lg).connect(audio.wave.gain);lfo.start();
   // line strain during a fight
   audio.strain=c.createGain();audio.strain.gain.value=0;const sf=c.createBiquadFilter();sf.type='bandpass';sf.frequency.value=1400;sf.Q.value=6;
   audio.strainO=c.createOscillator();audio.strainO.type='sawtooth';audio.strainO.frequency.value=320;audio.strainO.connect(sf).connect(audio.strain).connect(audio.master);audio.strainO.start();
   return c;
  }catch{return null;}
 }
 function tone(freq,at,dur,{type='sine',gain=.16,slide=0,dest=null}={}){
  const c=audio.ctx;if(!c||muted())return;
  const o=c.createOscillator(),g=c.createGain();o.type=type;o.frequency.setValueAtTime(freq,at);if(slide)o.frequency.exponentialRampToValueAtTime(Math.max(30,freq*slide),at+dur);
  g.gain.setValueAtTime(0,at);g.gain.linearRampToValueAtTime(gain,at+.01);g.gain.exponentialRampToValueAtTime(.0008,at+dur);
  o.connect(g).connect(dest||audio.master);o.start(at);o.stop(at+dur+.05);
 }
 function noiseHit(at,dur,{from=1800,to=300,gain=.3,q=.8,type='bandpass'}={}){
  const c=audio.ctx;if(!c||muted())return;
  const s=c.createBufferSource();s.buffer=audio.noise;const f=c.createBiquadFilter();f.type=type;f.Q.value=q;
  f.frequency.setValueAtTime(from,at);f.frequency.exponentialRampToValueAtTime(Math.max(40,to),at+dur);
  const g=c.createGain();g.gain.setValueAtTime(0,at);g.gain.linearRampToValueAtTime(gain,at+.01);g.gain.exponentialRampToValueAtTime(.001,at+dur);
  s.connect(f).connect(g).connect(audio.master);s.start(at,Math.random());s.stop(at+dur+.05);
 }
 const NOTE=n=>440*Math.pow(2,(n-69)/12);
 const sfx={
  cast(){const c=ensureAudio();if(!c)return;const t=c.currentTime;noiseHit(t,.45,{from:600,to:3200,gain:.22,q:2});tone(NOTE(79),t+.05,.5,{type:'sine',gain:.04,slide:1.5});},
  plop(big){const c=ensureAudio();if(!c)return;const t=c.currentTime;tone(big?240:420,t,.18,{type:'sine',gain:.2,slide:.45});noiseHit(t,.3,{from:2400,to:500,gain:big?.3:.16});},
  nibble(){const c=ensureAudio();if(!c)return;const t=c.currentTime;tone(620,t,.09,{gain:.08,slide:.7});},
  bite(){const c=ensureAudio();if(!c)return;const t=c.currentTime;tone(NOTE(76),t,.14,{type:'square',gain:.07});tone(NOTE(83),t+.12,.22,{type:'square',gain:.08});noiseHit(t,.35,{from:2000,to:400,gain:.25});},
  hook(){const c=ensureAudio();if(!c)return;const t=c.currentTime;tone(NOTE(67),t,.12,{type:'triangle',gain:.14});tone(NOTE(74),t+.08,.18,{type:'triangle',gain:.14});noiseHit(t,.4,{from:3000,to:600,gain:.3});},
  click(rate){const c=audio.ctx;if(!c||muted())return;tone(2400+rate*800,c.currentTime,.025,{type:'square',gain:.025});},
  run(){const c=ensureAudio();if(!c)return;const t=c.currentTime;noiseHit(t,.5,{from:2600,to:500,gain:.28});tone(180,t,.3,{type:'triangle',gain:.06,slide:.7});},
  catch(rarity){
   const c=ensureAudio();if(!c)return;const t=c.currentTime;noiseHit(t,.6,{from:3200,to:400,gain:.35});
   const notes=rarity==='super'?[72,76,79,84,88,91]:rarity==='rare'?[72,76,79,84,88]:[72,76,79,84];
   notes.forEach((n,i)=>{tone(NOTE(n),t+.15+i*.09,.55,{type:'triangle',gain:.13});tone(NOTE(n+12),t+.15+i*.09,.35,{gain:.04});});
   if(rarity!=='common')for(let i=0;i<(rarity==='super'?20:10);i++)tone(NOTE(88+Math.floor(Math.random()*14)),t+.6+i*.05,.3,{gain:.04});
   if(rarity==='super'){tone(NOTE(48),t+.15,1.6,{type:'sine',gain:.22,slide:.5});[60,64,67,72].forEach(n=>tone(NOTE(n),t+.5,1.6,{type:'sawtooth',gain:.03}));}
  },
  escape(){const c=ensureAudio();if(!c)return;const t=c.currentTime;[67,63,60].forEach((n,i)=>tone(NOTE(n),t+i*.13,.3,{type:'triangle',gain:.11}));noiseHit(t,.4,{from:1500,to:300,gain:.2});},
  cooler(){const c=ensureAudio();if(!c)return;const t=c.currentTime;tone(110,t,.22,{type:'sine',gain:.3,slide:.6});noiseHit(t,.15,{from:900,to:200,gain:.2,type:'lowpass'});for(let i=0;i<4;i++)tone(NOTE(96+i*2),t+.05+i*.04,.12,{gain:.03});},
  legends(){const c=ensureAudio();if(!c)return;const t=c.currentTime;[72,79,84,88,91,96].forEach((n,i)=>tone(NOTE(n),t+i*.1,.9,{type:'sine',gain:.09}));tone(NOTE(48),t,2,{type:'triangle',gain:.12});},
  blip(up=true){const c=ensureAudio();if(!c)return;const t=c.currentTime;tone(up?740:587,t,.1,{type:'triangle',gain:.1});tone(up?1109:880,t+.04,.1,{gain:.05});}
 };
 let lastClick=0,birdAt=0;
 function audioFrame(dt){
  const c=audio.ctx;if(!c)return;const t=c.currentTime,on=active&&!muted()&&!document.hidden;
  audio.master.gain.setTargetAtTime(on?.8:0,t,.08);
  audio.wave.gain.setTargetAtTime(spot==='reef'?.11:spot==='lagoon'?.06:.07,t,.5);
  audio.waveF.frequency.setTargetAtTime(spot==='reef'?800:480,t,.5);
  const fighting=phase==='fight'&&fight;
  audio.strain.gain.setTargetAtTime(fighting?Math.pow(fight.tension,2)*(fight.running?.05:.012):0,t,.08);
  audio.strainO.frequency.setTargetAtTime(220+(fighting?fight.tension*420:0),t,.1);
  if(fighting&&reelShown>.05){lastClick+=dt*(6+reelShown*26);if(lastClick>=1){lastClick=0;sfx.click(reelShown);}}
  // ambience: birds by day, crickets at night, a gull now and then at the reef
  if(on&&now()>birdAt){birdAt=now()+2+Math.random()*5;const tt=c.currentTime;
   if(spot==='lake'){const f=2200+Math.random()*900;for(let i=0;i<3;i++)tone(f*(1+i*.08),tt+i*.11,.08,{gain:.025,slide:1.3});}
   else if(spot==='lagoon'){for(let i=0;i<6;i++)tone(4200,tt+i*.06,.03,{type:'square',gain:.008});}
   else if(Math.random()<.5){tone(1400,tt,.25,{type:'triangle',gain:.02,slide:.7});tone(1300,tt+.28,.3,{type:'triangle',gain:.018,slide:.7});}}
 }
 function speak(words,priority=2,gap=0){
  const k=words.toLowerCase();if(gap&&now()-(voiceAt[k]||-99)<gap)return;voiceAt[k]=now();
  try{window.BallZVoice?.speak?.(words,{channel:'big-catch',priority,replace:true,maxAge:3000,valid:()=>active});}catch{}
 }

 // ---------- UI ----------
 const ICON={ready:'cast',casting:'cast',waiting:'wait',bite:'hook',fight:'reel',caught:'again',escaped:'again'};
 function paintAction(){
  const b=$('.bc-action');const label={ready:'Cast',casting:'Cast',waiting:'Wait…',bite:'Hook it!',fight:'Hold to reel',caught:'Fish again',escaped:'Fish again'}[phase];
  $('.bc-action-label').textContent=label;b.dataset.icon=ICON[phase];b.classList.toggle('bc-hot',phase==='bite');b.disabled=phase==='waiting'||phase==='casting';
 }
 function paintPrompt(){
  const ball=ballReady,phone=!ball&&now()-phoneAt<4;
  const main={ready:'Flick to cast',casting:'',waiting:ball?'Find a fish':'Wait for a bite…',bite:'Shake!',fight:'Roll back to reel!',caught:ball?'Flick to fish again':'',escaped:ball?'Flick to fish again':''}[phase];
  let sub='';
  if(phase==='ready')sub=ball?'Like a fishing rod':phone?'Flick your phone, or tap Cast':'Swipe up on the water, or tap Cast';
  else if(phase==='bite')sub=ball?'A fish bit!':'Tap anywhere!';
  else if(phase==='fight')sub=ball?'Hold it like a wheel and roll it back':phone?'Spin your phone, or hold the button':'Hold the button, or draw circles';
  else if(phase==='waiting')sub=ball?'Move the bobber to a shadow':'Drag the bobber to a fish shadow';
  const pm=$('.bc-prompt-main'),ps=$('.bc-prompt-sub');
  if(pm.textContent!==main)pm.textContent=main;if(ps.textContent!==sub)ps.textContent=sub;
  $('.bc-prompt').hidden=!main||titleOpen;stage.dataset.input=ball?'ball':phone?'phone':'mouse';
  const pb=$('.bc-prompt-ball'),part={ready:'flick',waiting:'green',bite:'shake',fight:'spin',caught:'flick',escaped:'flick'}[phase]||'';
  if(pb.dataset.part!==part){pb.dataset.part=part;pb.innerHTML=part?ballIcon(part):'';}
  paintKeys();
 }
 // The home page's ball key: what each part of the ball does right now.
 const BALL_PART={blue:'<circle cx="31" cy="50" r="11" fill="#fff"/>',red:'<circle cx="69" cy="50" r="11" fill="#fff"/>',green:'<rect x="43" y="10" width="14" height="80" rx="7" fill="#fff"/>'};
 const BALL_EXTRA={shake:'<path d="M4 30q-4 20 0 40M96 30q4 20 0 40" stroke="#ffd24a" stroke-width="6" fill="none" stroke-linecap="round"/>',toss:'<path d="M88 6v30M78 16l10-10 10 10" stroke="#d6b4ff" stroke-width="6" fill="none" stroke-linecap="round"/>',flick:'<path d="M80 30q10-14 14-26M84 4h10v10" stroke="#fff" stroke-width="6" fill="none" stroke-linecap="round"/>',spin:'<path d="M14 18a46 46 0 0 1 72 0M80 8l6 10-11 2" stroke="#c6ff4a" stroke-width="6" fill="none" stroke-linecap="round"/>',bounce:'<path d="M30 98h40" stroke="#fff" stroke-width="6" stroke-linecap="round"/>'};
 const ballIcon=part=>`<svg viewBox="-6 -6 112 112" aria-hidden="true"><clipPath id="bcb-${part}"><circle cx="50" cy="50" r="40"/></clipPath><g clip-path="url(#bcb-${part})"><rect width="50" height="100" fill="#2f8fff"/><rect x="50" width="50" height="100" fill="#ff4458"/><rect x="45" width="10" height="100" fill="#46f07a"/></g>${BALL_PART[part]||''}<circle cx="50" cy="50" r="40" fill="none" stroke="#0006" stroke-width="3"/>${BALL_EXTRA[part]||''}</svg>`;
 const KEY={left:['blue','Left','Tap blue','b'],right:['red','Right','Tap red','r'],choose:['green','Choose','Tap green','g'],home:['toss','Home','Toss','p'],cast:['flick','Cast','Flick','w'],menu:['toss','Menu','Toss','p'],pause:['bounce','Pause','Bounce','y'],far:['green','Farther','Tap green','g'],near:['toss','Closer','Toss','p'],hook:['shake','Hook it','Shake','y'],reel:['spin','Reel','Roll back','g'],again:['flick','Fish again','Flick','w']};
 let keysShown='';
 function paintKeys(){
  const list=!ballReady||overlayOpen()?[]:titleOpen?['left','right','choose','home']:{ready:['cast','menu'],casting:['cast','pause'],waiting:['left','right','far','near','hook'],bite:['hook'],fight:['reel','pause'],caught:['again'],escaped:['again']}[phase]||[];
  const id=list.join();const el=$('.bc-keys');el.hidden=!list.length;if(id===keysShown)return;keysShown=id;
  el.innerHTML=list.map(k=>{const [part,what,how,c]=KEY[k];return `<div class="bc-key" data-key="${k}">${ballIcon(part)}<span><b>${what}</b><em class="bc-c${c}">${how}</em></span></div>`;}).join('');
 }
 // A title screen like Bowling's: pick a spot, then go fishing.
 function paintTitle(){
  for(const b of root.querySelectorAll('.bc-title .bc-spot')){
   const id=b.dataset.spot,kinds=Core.FISH.filter(f=>f.spot===id),got=kinds.filter(f=>caughtKinds.has(f.id)).length;
   b.querySelector('.bc-spot-count').textContent=got+' of '+kinds.length+' kinds';
   const c=b.querySelector('.bc-spot-art');if(c&&!c.dataset.drawn){try{Art.drawScene(c.getContext('2d'),c.width,c.height,id,2);c.dataset.drawn='1';}catch{}}
  }
 }
 function openTitle(){
  if(phase!=='ready'){bobber=null;shadow=null;castAnim=null;castPending=null;activeTarget=null;nibbles=[];setPhase('ready');}
  titleOpen=true;stage.dataset.title='open';paintTitle();paintPrompt();
  root.querySelector('.bc-title .bc-spot.bc-on')?.focus?.({preventScroll:true});
 }
 function closeTitle(){
  if(!titleOpen)return;titleOpen=false;delete stage.dataset.title;sfx.blip(true);
  lastNavAt=now()+.6;castPending=null;flick.reset();paintPrompt();
  if(!catches.length)speak('Flick the ball to cast!',1,30);
 }
 function paintSpots(){
  for(const b of root.querySelectorAll('.bc-spot')){const on=b.dataset.spot===spot;b.setAttribute('aria-checked',String(on));b.classList.toggle('bc-on',on);}
  const S=SPOTS.find(s=>s.id===spot);stage.style.setProperty('--spot',S.color);stage.dataset.spot=spot;$('.bc-spot-name').textContent=S.name;
 }
 function paintBookCount(){$('.bc-book-count').textContent=caughtKinds.size+'/'+Core.FISH.length;$('.bc-cooler-n').textContent=catches.length+(catches.length===1?' fish':' fish');}
 let bannerTimer=0;
 function banner(text,kind='',ms=1700){
  const el=$('.bc-banner');el.textContent=text;el.dataset.kind=kind;el.classList.remove('bc-show');void el.offsetWidth;el.classList.add('bc-show');
  clearTimeout(bannerTimer);bannerTimer=setTimeout(()=>el.classList.remove('bc-show'),ms);
 }
 function setSpot(id,{sound=true}={}){
  if(!SPOTS.some(s=>s.id===id)||id===spot)return;
  if(phase==='fight'||phase==='caught')return;
  spot=id;spotFade=1;paintSpots();if(sound)sfx.blip(true);
  const S=SPOTS.find(s=>s.id===id);if(!titleOpen)banner(S.name,'spot',1500);speak(S.name,1);
  bobber=null;shadow=null;fishTargets=[];activeTarget=null;biteAt=0;nibbles=[];castAnim=null;castPending=null;flick.reset();if(phase!=='ready')setPhase('ready');
 }
 function cycleSpot(dir){const i=Core.SPOT_IDS.indexOf(spot);setSpot(Core.SPOT_IDS[(i+dir+3)%3]);}
 // The pause menu is the site's own, the same one Putt Club and Racing use.
 let pauseMenu=null;
 function openOverlay(name){
  if(name==='pause'){
   for(const el of root.querySelectorAll('.bc-overlay'))el.hidden=true;holdReel=keyReel=false;
   pauseMenu??=window.BallZPauseMenu?.create({owner:'big-catch',game:'Big Catch',host:root.querySelector('.bc-stage')||root,ready:()=>ballReady,onBack:()=>{closeOverlays();sfx.blip(false);lastNavAt=now()+1.2;castPending=null;}});
   pauseMenu?.show({title:'Paused',actions:[
    {id:'resume',label:'Keep playing',sub:'Back to the water',primary:true,run:()=>{closeOverlays();sfx.blip(false);lastNavAt=now()+.6;castPending=null;}},
    ...(phase==='fight'||phase==='caught'?[]:[{id:'spots',label:'Change spot',sub:'Lake, reef or lagoon',run:()=>{closeOverlays();openTitle();}}]),
    {id:'book',label:'Fish book',sub:'Every kind you found',run:()=>openOverlay('book')},
    {id:'restart',label:'Start over',sub:'A fresh fishing trip',run:restartTrip},
    {id:'home',label:'Leave',sub:'Back to the arcade',run:goHome}
   ]});
   return;
  }
  pauseMenu?.hide();
  for(const el of root.querySelectorAll('.bc-overlay'))el.hidden=!el.classList.contains('bc-'+name);
  if(name==='book')paintBook();menuFocus=0;focusMenu(0);sfx.blip(true);holdReel=keyReel=false;
 }
 function closeOverlays(){pauseMenu?.hide();for(const el of root.querySelectorAll('.bc-overlay'))el.hidden=true;keysShown='?';if(typeof paintKeys==='function')try{paintKeys();}catch{}}
 const overlayOpen=()=>(pauseMenu?.open?pauseMenu.el:null)||[...root.querySelectorAll('.bc-overlay')].find(el=>!el.hidden)||null;
 let menuFocus=0;
 function menuItems(){const o=overlayOpen();return o?[...o.querySelectorAll('.bc-menu-item')]:[];}
 function focusMenu(i){const list=menuItems();if(!list.length)return;menuFocus=(i+list.length)%list.length;list.forEach((b,k)=>b.classList.toggle('bc-focus',k===menuFocus));list[menuFocus].focus({preventScroll:true});}
 function paintBook(){
  const s=Core.summary(catches);
  $('.bc-book-total').textContent=s.count?(s.count+(s.count===1?' fish':' fish')+' caught · '+s.species+' of '+s.total+' kinds'+(s.biggest?' · Biggest: '+s.biggest.fish.name+', '+Core.sizeText(s.biggest.inches):'')):'Catch a fish to fill your book!';
  const box=$('.bc-book-spots');box.innerHTML='';
  for(const S of SPOTS){
   const sec=document.createElement('section');sec.style.setProperty('--spot',S.color);
   const list=Core.fishAt(S.id),got=list.filter(f=>caughtKinds.has(f.id)).length;
   sec.innerHTML=`<h3>${S.name} <small>${got}/${list.length}</small></h3><ul></ul>`;
   const ul=sec.querySelector('ul');
   for(const f of list){
    const li=document.createElement('li'),c=document.createElement('canvas'),has=caughtKinds.has(f.id),locked=f.rarity==='super'&&!legendsAwake&&!has;
    li.dataset.rarity=f.rarity;li.classList.toggle('bc-locked',!has);
    c.width=180;c.height=100;const g=c.getContext('2d');
    Art.drawFish(g,f,90,52,f.shape==='tall'||f.shape==='round'||f.shape==='puffer'||f.shape==='ray'?100:140,{t:1,silhouette:!has,swim:0,sprite:true});
    li.appendChild(c);const name=document.createElement('span');name.textContent=has?f.name:locked?'Wakes after 5 catches':'?';li.appendChild(name);
    ul.appendChild(li);
   }
   box.appendChild(sec);
  }
 }
 function goHome(){closeOverlays();if(typeof window.showPage==='function')window.showPage('home');else location.hash='#home';}
 function restartTrip(){
  catches.length=0;caughtKinds.clear();recent.length=0;legendsAwake=false;missed=0;hooked=null;fight=null;caught=null;escaped=null;bobber=null;castAnim=null;activeTarget=null;fishTargets=[];$('.bc-card').hidden=true;$('.bc-fight').hidden=true;paintBookCount();closeOverlays();setPhase('ready');ensureFishSchool();openTitle();
 }

 // ---------- game flow ----------
 function cast(power){
  if(phase!=='ready'||overlayOpen())return;
  castPower=clamp(power,.35,1);castDist=clamp(.38+castPower*.62,.4,1);ensureFishSchool();activeTarget=null;biteAt=0;
  const w=W||innerWidth,h=H||innerHeight,end=Art.waterPoint(w,h,castDist,(Math.random()-.5)*.5);
  castAnim={start:now(),dur:.85,end};bobber=null;shadow=null;nibbles=[];
  setPhase('casting');sfx.cast();
  if(firstCast){firstCast=false;}
 }
 function landBobber(){
  const end=castAnim.end;castAnim=null;const b=Art.layout(W,H),x=(W*.1+W*.92)/2,y=(b.horizon+H*.12+b.deckY-H*.12)/2;
  bobber={x,y,scale:1,dunk:0,since:now(),twitch:0,hopAt:0};
  addSplash(x,y,14,'#ffffff',10);sfx.plop(false);
  startWaiting(0);
 }
 function startWaiting(){
  ensureFishSchool();setPhase('waiting');waitUntil=Infinity;biteAt=0;activeTarget=null;
  if(ballReady&&!pauseTipShown){pauseTipShown=true;setTimeout(()=>{if(active&&phase==='waiting')banner('Bounce the ball to pause','soft',2400);},1200);}
  nibbles=[];hook.reset();
 }
 function bite(){
  if(!activeTarget||!bobber)return;
  setPhase('bite');biteUntil=now()+2.3;screenShake=Math.max(screenShake,5);bobber.dunk=1;addSplash(bobber.x,bobber.y,16*bobber.scale,'#ffffff',12);sfx.bite();hook.reset();
  speak('A bite! Shake to hook it!',2,missed?0:20);
 }
 function hookFish(){
  if(phase!=='bite'||!activeTarget)return;
  const pick=Core.pickFish(spot,{catches:catches.length,power:castPower,recent});
  pick.fish=activeTarget.fish;
  pick.inches=Math.round(pick.fish.min+(pick.fish.max-pick.fish.min)*(1-Math.pow(Math.random(),1.6)));
  pick.big=pick.inches>=pick.fish.min+(pick.fish.max-pick.fish.min)*.85;
  recent.push(pick.fish.id);if(recent.length>6)recent.shift();
  hooked=pick;fight=new Core.Fight(pick.fish,{start:castDist});missed=0;reel.reset();setPhase('fight');
  const big=pick.fish.rarity==='rare'||pick.fish.rarity==='super'||pick.big;
  if(big){banner('Big fish!','big',1400);speak('Big fish! Hold on tight!',2);}
  else speak('Fish on! Spin the ball to reel it in!',2,firstFight?0:45);
  firstFight=false;$('.bc-fight').hidden=false;
 }
 function missBite(){
  missed++;bobber.dunk=0;if(activeTarget)activeTarget.hiddenUntil=now()+2;
  activeTarget=null;biteAt=0;setPhase('waiting');
  banner('It swam off','soft',1300);speak('It swam off. Wait for the next bite.',1,12);
 }
 function landFish(){
  const f=hooked.fish,fresh=!caughtKinds.has(f.id);screenShake=Math.max(screenShake,f.rarity==='super'?16:10);
  caught={...hooked,fresh,at:now()};caughtKinds.add(f.id);
  if(activeTarget){const i=fishTargets.indexOf(activeTarget);if(i>=0)fishTargets.splice(i,1);activeTarget=null;addFishTarget();}
  $('.bc-fight').hidden=true;setPhase('caught');sfx.catch(f.rarity);
  const p=Art.waterPoint(W,H,0);addSplash(p.x,p.y,40,'#ffffff',26);
  if(f.rarity==='super'){speak('Super rare catch!',3);burstSparkles(W/2,H*.4,60,'#ffd23f');}
  else if(fresh&&catches.length>2)speak('New fish!',2);
  else speak('What a catch!',2);
  showCard();banner(caught.big||caught.fish.rarity!=='common'?'TROPHY CATCH!':'NICE CATCH!','big',1500);bobber=null;fight=null;
 }
 function stowFish(){
  if(!caught)return;
  const c=caught;caught=null;$('.bc-card').hidden=true;
  flying={catch:c,start:now(),dur:.65};
 }
 function landInCooler(c){
  catches.push({fish:c.fish,inches:c.inches,at:now()});coolerPop=1;sfx.cooler();paintBookCount();
  if(catches.length%4===2&&catches.length!==Core.SUPER_RARE_AFTER)speak('Into the cooler!',1);
  if(!legendsAwake&&catches.length>=Core.SUPER_RARE_AFTER){
   legendsAwake=true;setTimeout(()=>{if(!active)return;banner('The legends are awake!','legend',2800);sfx.legends();speak('The legends are awake!',3);burstSparkles(W/2,H*.3,70,'#ff6ad5');},500);
  }
 }
 function fishEscaped(){
  escaped={fish:hooked.fish,at:now(),from:Art.waterPoint(W,H,fight?fight.dist:.5)};
  $('.bc-fight').hidden=true;setPhase('escaped');sfx.escape();banner('It got away!','soft',1800);speak('It got away. Cast again!',2);
  bobber=null;fight=null;hooked=null;
 }
 // the card's fish fills its picture: wide fish longer, round and tall fish shorter so they fit
 const cardFishLength=f=>f.shape==='tall'||f.shape==='round'||f.shape==='puffer'||f.shape==='ray'?150:f.shape==='eel'||f.shape==='long'||f.shape==='sword'?250:205;
 function showCard(){
  const c=caught,f=c.fish,R=RARITY[f.rarity],card=$('.bc-card');
  card.hidden=false;card.dataset.rarity=f.rarity;
  cardFishCtx.clearRect(0,0,cardFishCanvas.width,cardFishCanvas.height);
  Art.drawFish(cardFishCtx,f,140,66,cardFishLength(f),{t:now(),swim:.52,sprite:true});
  $('.bc-name').textContent=f.name;$('.bc-new').hidden=!c.fresh;
  $('.bc-stars').textContent='★'.repeat(R.stars)+' '+R.label;
  const best=catches.every(x=>x.inches<c.inches)&&catches.length>0;
  $('.bc-size').textContent=Core.sizeText(c.inches)+(c.big?' · Whopper!':best?' · Biggest today!':'');
  card.classList.remove('bc-in');void card.offsetWidth;card.classList.add('bc-in');
 }
 function continueFromCatch(){
  if(phase==='caught'&&now()-phaseAt>.9){stowFish();setPhase('ready');return true;}
  if(phase==='escaped'&&now()-phaseAt>.6){escaped=null;setPhase('ready');return true;}
  return false;
 }

 // ---------- effects ----------
 function addSplash(x,y,size,color,n){const drops=[];for(let i=0;i<n;i++){const a=-Math.PI/2+(Math.random()-.5)*2.2,v=size*(4+Math.random()*6);drops.push({x,y,vx:Math.cos(a)*v,vy:Math.sin(a)*v,r:Math.max(1.2,size*(.1+Math.random()*.14)),life:1});}splashes.push({drops,color});waterRings.push({x,y,size:Math.max(9,size*1.8),color,life:1});}
 function burstSparkles(x,y,n,color){for(let i=0;i<n;i++){const a=Math.random()*Math.PI*2,v=120+Math.random()*420;sparkles.push({x,y,vx:Math.cos(a)*v,vy:Math.sin(a)*v-120,life:1,color:Math.random()<.5?color:'#ffffff',r:2+Math.random()*4});}}
 function stepEffects(dt){
  for(const s of splashes)for(const d of s.drops){d.vy+=900*dt;d.x+=d.vx*dt;d.y+=d.vy*dt;d.life-=dt*1.6;}
  splashes=splashes.filter(s=>s.drops.some(d=>d.life>0));
  for(const r of waterRings)r.life-=dt*1.35;
  waterRings=waterRings.filter(r=>r.life>0);
  for(const p of sparkles){p.vy+=260*dt;p.x+=p.vx*dt;p.y+=p.vy*dt;p.vx*=.985;p.life-=dt*.8;}
  sparkles=sparkles.filter(p=>p.life>0);
 }

 // ---------- input: mouse, touch, keyboard ----------
 root.addEventListener('click',e=>{
  const sb=e.target.closest('[data-spot]');if(sb){ensureAudio();setSpot(sb.dataset.spot);paintSpots();closeTitle();return;}
  const b=e.target.closest('[data-bc]');if(!b)return;ensureAudio();
  const act=b.dataset.bc;
  if(act==='home')goHome();else if(act==='book')openOverlay('book');
  else if(act==='close-book'||act==='resume'){closeOverlays();sfx.blip(false);}
 });
 const actionBtn=$('.bc-action');
 actionBtn.addEventListener('pointerdown',e=>{
  e.preventDefault();ensureAudio();askMotionPermission();
  if(phase==='ready')cast(.72+Math.random()*.22);
  else if(phase==='bite')hookFish();
  else if(phase==='fight'){holdReel=true;actionBtn.setPointerCapture?.(e.pointerId);}
  else continueFromCatch();
 });
 const releaseHold=()=>{holdReel=false;};
 actionBtn.addEventListener('pointerup',releaseHold);actionBtn.addEventListener('pointercancel',releaseHold);actionBtn.addEventListener('lostpointercapture',releaseHold);
 actionBtn.addEventListener('keydown',e=>{if(e.key===' '||e.key==='Enter')e.preventDefault();});
 canvas.addEventListener('pointerdown',e=>{
  if(titleOpen)return;
  ensureAudio();askMotionPermission();const r=canvas.getBoundingClientRect(),x=e.clientX-r.left,y=e.clientY-r.top;
  canvas.setPointerCapture?.(e.pointerId);
  if(phase==='waiting'){pointerSteer={id:e.pointerId,x,y};return;}
  if(phase==='bite'){hookFish();}
  if(phase==='fight'){circle={id:e.pointerId,cx:W*.5,cy:H*.55,a:Math.atan2(y-H*.55,x-W*.5),t:now()};holdReel=true;return;}
  if(phase==='caught'||phase==='escaped'){continueFromCatch();return;}
  if(phase==='ready')pointerCast={id:e.pointerId,x,y,t:now(),moved:0};
 });
 canvas.addEventListener('pointermove',e=>{
  const r=canvas.getBoundingClientRect(),x=e.clientX-r.left,y=e.clientY-r.top;
  if(pointerSteer&&e.pointerId===pointerSteer.id&&bobber){bobber.x=clamp(x,W*.1,W*.92);const b=Art.layout(W,H);bobber.y=clamp(y,b.horizon+H*.12,b.deckY-H*.12);}
  if(circle&&e.pointerId===circle.id){const a=Math.atan2(y-circle.cy,x-circle.cx),t=now();let da=a-circle.a;if(da>Math.PI)da-=Math.PI*2;if(da<-Math.PI)da+=Math.PI*2;const dt=Math.max(.008,t-circle.t);circleReel=Math.max(circleReel,Core.reelFromCircle(da/dt));circle.a=a;circle.t=t;}
  if(pointerCast&&e.pointerId===pointerCast.id){const dy=pointerCast.y-y,dt=Math.max(.016,now()-pointerCast.t);pointerCast.moved=Math.max(pointerCast.moved,dy);if(dy>H*.12&&dy/dt>H*.9){cast(clamp(dy/dt/(H*3.2),0,1));pointerCast=null;}}
 });
 const endPointer=e=>{
  if(pointerSteer&&e.pointerId===pointerSteer.id)pointerSteer=null;
  if(circle&&e.pointerId===circle.id){circle=null;holdReel=false;}
  if(pointerCast&&e.pointerId===pointerCast.id){if(pointerCast.moved<H*.03&&phase==='ready')cast(.65+Math.random()*.25);pointerCast=null;}
 };
 canvas.addEventListener('pointerup',endPointer);canvas.addEventListener('pointercancel',endPointer);
 window.addEventListener('keydown',e=>{
  if(!active||e.defaultPrevented||e.altKey||e.ctrlKey||e.metaKey)return;
  const o=overlayOpen();
  if(pauseMenu?.open){pauseMenu.keydown(e);return;}
  if(e.key==='Escape'){e.preventDefault();if(o)closeOverlays();else openOverlay('pause');return;}
  if(o)return;
  if(titleOpen){
   if(e.key==='ArrowLeft'||e.key==='ArrowRight'){e.preventDefault();ensureAudio();cycleSpot(e.key==='ArrowLeft'?-1:1);}
   else if((e.key===' '||e.key==='Enter')&&!e.target?.closest?.('[data-spot]')){e.preventDefault();ensureAudio();closeTitle();}
   return;
  }
  if(e.target?.closest?.('button,input,textarea,select')&&e.target!==actionBtn&&(e.key===' '||e.key==='Enter'))return;
  if(phase==='waiting'&&['ArrowLeft','ArrowRight','ArrowUp','ArrowDown'].includes(e.key)){
    if(e.repeat)return;
    e.preventDefault();ensureAudio();stepBobber(({ArrowLeft:'left',ArrowRight:'right',ArrowUp:'up',ArrowDown:'down'})[e.key]);return;
   }
   if(e.key===' '||e.key==='Enter'){
   e.preventDefault();ensureAudio();if(e.repeat&&phase!=='fight')return;
   if(phase==='ready')cast(.7+Math.random()*.25);else if(phase==='bite')hookFish();else if(phase==='fight')keyReel=true;else continueFromCatch();
  }else if(e.key==='ArrowLeft'){e.preventDefault();ensureAudio();cycleSpot(-1);}
  else if(e.key==='ArrowRight'){e.preventDefault();ensureAudio();cycleSpot(1);}
 });
 window.addEventListener('keyup',e=>{if(e.key===' '||e.key==='Enter')keyReel=false;});

 // ---------- input: phone motion (no ball connected) ----------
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
  if(Core.moveLevel(acc,gyr)>.1)phoneAt=now();
  motionSample(acc,gyr,dt);
 });

 // ---------- input: Ball2 ----------
 // Shared motion path for Ball2 and phone motion. Every kind of motion is
 // welcome: a hard hit or a wild swing just casts, hooks or reels. Nothing
 // a player does by accident costs them a fish.
 // A bounce opens the pause menu at any moment, and a second bounce closes it.
 function onBounce(){
  lastBounceAt=now();castPending=null;flick.reset();
  if(pauseMenu?.open){closeOverlays();sfx.blip(false);lastNavAt=now()+1.2;}
  else{if(overlayOpen())closeOverlays();openOverlay('pause');}
 }
 function motionSample(a,g,dt,q=null){
  if(overlayOpen()||!Array.isArray(a)||!Array.isArray(g))return;
  motionAt=now();
  const x=Core.moveLevel(a,g);
  if(phase==='ready'&&!titleOpen){const f=flick.step(x,dt);if(f&&!castPending)castPending={power:f.power,at:now()};}
  else flick.step(0,dt);
  if(phase==='bite'&&hook.step(x,dt))hookFish();
  if(phase==='fight')reel.step(q?Core.reelFromBackwardSpin(g,q):Core.reelFromGyro(g),dt);
  if((phase==='caught'&&now()-phaseAt>1.3||phase==='escaped'&&now()-phaseAt>.9)&&x>.35){
   // a flick from the catch screen goes straight into the next cast
   continueFromCatch();flick.reset();castPending={power:clamp(.4+x*.6,0,1),at:now()};
  }
 }
 // In the fishing phase, Ball2 directions move the bobber. Outside fishing,
 // the shared navigation actions keep their normal meanings.
 const Menu=window.BallZMenuMotion,Net=window.BallZInternet;
 const nav=Menu?.ButtonNavigation&&Net?.MotionInput&&typeof ImpactDetector!=='undefined'&&typeof ShakeDetector!=='undefined'?new Menu.ButtonNavigation(new Net.MotionInput({Impact:ImpactDetector,Shake:ShakeDetector}),ShakeDetector,{tossChoice:true}):null;
 let navOn=false;
 function navSample(a,g,dt,up){
  if(!nav)return;
  // Listen for directional taps while fishing; toss becomes DOWN in this phase.
  const want=!!overlayOpen()||titleOpen||phase==='ready'||phase==='waiting';
  if(!want){if(navOn){navOn=false;nav.stop();}return;}
  if(!navOn||!nav.active){navOn=true;nav.setGameplayPause?.(false);nav.start();}
  nav.push(a,g,dt,up);
  const {action}=nav.frame();if(!action)return;
  if(action==='fault'){nav.start();return;}
  navAction(action);
 }
 function navAction(action){
  // The bounce's own landing can read as a toss; it already paused the game.
  if(action==='back'&&now()-lastBounceAt<2)return;
  if(pauseMenu?.open){pauseMenu.action(action,'ball');return;}
  const o=overlayOpen();
  if(o){
   // The fish book scrolls with red (down) and blue (up); its only button is Close.
   if((action==='left'||action==='right')&&o.classList.contains('bc-book')){const c=o.querySelector('.bc-book-card');c?.scrollBy?.({top:(action==='right'?1:-1)*c.clientHeight*.7,behavior:'smooth'});sfx.blip(action==='right');}
   else if(action==='left'||action==='right'){sfx.blip(action==='right');focusMenu(menuFocus+(action==='right'?1:-1));}
   else if(action==='select'){menuItems()[menuFocus]?.click();lastNavAt=now()+.6;castPending=null;}
   // The toss that closes the menu is still flying: don't let it cast a line.
   else if(action==='back'){closeOverlays();sfx.blip(false);lastNavAt=now()+1.2;castPending=null;}
   return;
  }
  if(titleOpen){
   lastNavAt=now();castPending=null;
   if(action==='left')cycleSpot(-1);else if(action==='right')cycleSpot(1);
   else if(action==='select')closeTitle();else if(action==='back')goHome();
   return;
  }
  if(phase==='waiting'){
   if(action==='left')stepBobber('left');else if(action==='right')stepBobber('right');
   else if(action==='select')stepBobber('up');else if(action==='back')stepBobber('down');
   return;
  }
  if(phase!=='ready')return;
  lastNavAt=now();castPending=null;
  if(action==='left')cycleSpot(-1);else if(action==='right')cycleSpot(1);
  else if(action==='select')cast(.72);
  else if(action==='back')openOverlay('pause');
 }

 // ---------- frame ----------
 function resize(){
  const dpr=Math.min(2,window.devicePixelRatio||1),w=stage.clientWidth||window.innerWidth,h=stage.clientHeight||window.innerHeight;
  const scale=Math.min(dpr,2400/Math.max(1,w));const cw=Math.round(w*scale),ch=Math.round(h*scale);
  if(canvas.width!==cw||canvas.height!==ch){canvas.width=cw;canvas.height=ch;}
  W=w;H=h;return scale;
 }
 // Pausing freezes the trip: every timer moves on by however long it was paused,
 // so a bite, a fight or a catch picks up exactly where it stopped.
 function shiftTimes(d){
  if(!(d>0))return;
  phaseAt+=d;biteUntil+=d;if(biteAt)biteAt+=d;if(Number.isFinite(waitUntil))waitUntil+=d;nibbles=nibbles.map(x=>x+d);
  if(castAnim)castAnim.start+=d;if(caught)caught.at+=d;if(flying)flying.start+=d;if(escaped)escaped.at+=d;if(leap)leap.at+=d;
  for(const f of fishTargets)if(f.hiddenUntil)f.hiddenUntil+=d;
 }
 function update(t,dt){
  swimFishTargets(dt,t);
  // a flick waits a moment so a red/blue/green tap can win instead
  if(castPending&&t-castPending.at>.14){const p=castPending;castPending=null;if(t-lastNavAt>.45){if(phase==='ready')cast(p.power);}}
  if(phase==='casting'&&castAnim&&t-castAnim.start>=castAnim.dur)landBobber();
  if(phase==='waiting'&&bobber){
   // Nobody steering? After about ten seconds the nearest fish swims over anyway.
   if(!activeTarget&&(t-phaseAt>10||t>=waitUntil)){let lure=null,ld=Infinity;for(const f of fishTargets){if(f.hiddenUntil>t)continue;const d=Math.hypot(f.x-bobber.x,f.y-bobber.y);if(d<ld){ld=d;lure=f;}}
    if(lure){const k=Math.min(1,dt*1.4);lure.x+=(bobber.x-lure.x)*k;lure.y+=(bobber.y-lure.y)*k;lure.homeX=bobber.x;lure.homeY=bobber.y;}}
   const target=nearestFishTarget();
   if(target!==activeTarget){
    activeTarget=target;biteAt=target?t+1.8+Math.random()*2.4:0;nibbles=[];
    if(target){const count=1+Math.floor(Math.random()*3);for(let i=0;i<count;i++)nibbles.push(t+.35+(biteAt-t-.65)*(i+1)/(count+1));}
   }
   while(nibbles.length&&t>=nibbles[0]){
    nibbles.shift();bobber.twitch=1;addSplash(bobber.x,bobber.y,4.5,'#ffffff',3);sfx.nibble();
   }
   if(activeTarget&&biteAt&&t>=biteAt)bite();
  }
  if(phase==='bite'&&t>=biteUntil)missBite();
  if(phase==='fight'&&fight){
   const r=Math.max(reel.value,holdReel?.82:0,keyReel?.85:0,circleReel);
   circleReel*=Math.exp(-dt/.25);
   reelShown=r;
   for(const ev of fight.step(r,dt)){
    if(ev==='run'){screenShake=Math.max(screenShake,3+fight.tension*5);sfx.run();const p=Art.waterPoint(W,H,fight.dist,fight.side||0);addSplash(p.x,p.y,18*p.scale,'#ffffff',12);if(Math.random()<.45&&(!leap||t-leap.at>2)){leap={at:t,dur:.75,dir:Math.random()<.5?-1:1};setTimeout(()=>{if(phase==='fight'&&fight){const q=Art.waterPoint(W,H,fight.dist,fight.side||0);addSplash(q.x,q.y,26*q.scale,'#ffffff',18);sfx.plop(true);}},700);}}
    else if(ev==='landed')landFish();else if(ev==='escaped')fishEscaped();
   }
   if(fight){
    fight.side=Math.sin(t*(fight.running?2.6:1.1))*(fight.running?.7:.3);
    if(fight.escape>.45&&t-lastWarnVoice>7){lastWarnVoice=t;speak('Fish on! spin the ball to reel it in',2);}
    const track=$('.bc-fish-icon');track.style.left=(8+86*clamp(fight.dist,0,1))+'%';
    $('.bc-away span').style.width=(fight.escape*100).toFixed(1)+'%';
    $('.bc-fight').classList.toggle('bc-danger',fight.escape>.45);
    const pm=$('.bc-prompt-main'),want=fight.escape>.45?'Spin! It\u2019s getting away!':'Spin to reel!';if(pm.textContent!==want)pm.textContent=want;
   }
  }else reelShown*=Math.exp(-dt*4);
  if(phase==='caught'&&t-phaseAt>3.6){stowFish();setPhase('ready');}
  if(phase==='escaped'&&t-phaseAt>2){escaped=null;setPhase('ready');}
  if(flying&&t-flying.start>=flying.dur){landInCooler(flying.catch);flying=null;}
  reelSpin+=reelShown*dt*22;
  tensionShown+=((fight?fight.tension:0)-tensionShown)*Math.min(1,dt*8);
  coolerPop=Math.max(0,coolerPop-dt*2.2);spotFade=Math.max(0,spotFade-dt*2.2);
  if(bobber){bobber.dunk*=phase==='bite'?1:Math.exp(-dt*6);bobber.twitch*=Math.exp(-dt*7);}
  screenShake*=Math.exp(-dt*5.5);
  stepEffects(dt);
 }
 function draw(t){
  const w=W,h=H,T=t-t0;
  ctx.save();if(screenShake>.2)ctx.translate(Math.sin(t*53)*screenShake,Math.cos(t*41)*screenShake*.55);
  const th=Art.drawScene(ctx,w,h,spot,T);
  if(phase==='caught'&&caught&&!catchCard.hidden){cardFishCtx.clearRect(0,0,280,130);Art.drawFish(cardFishCtx,caught.fish,140,66,cardFishLength(caught.fish),{t:T,swim:.52,sprite:true});}
  // Fish shadows patrol the water; the bobber is the player's movable target.
  let nearestApproach=Infinity;
  if(phase==='ready'||phase==='waiting'||phase==='bite'){
   ensureFishSchool();
   for(const f of fishTargets){if(f.hiddenUntil>t)continue;const s=Math.min(w,h)*.058*f.size*f.scale,near=bobber?Math.hypot(f.x-bobber.x,(f.y-bobber.y)*1.1):Infinity;nearestApproach=Math.min(nearestApproach,near);ctx.save();ctx.globalAlpha=activeTarget===f?.9:near<Math.min(w,h)*.22?.78:.66;const heading=Math.atan2(f.vy,f.vx),speed=clamp(Math.hypot(f.vx,f.vy)/Math.max(1,f.speed),.25,1.25);ctx.save();ctx.translate(f.x,f.y);ctx.rotate(heading);ctx.globalAlpha*=.42*speed;ctx.strokeStyle=Art.rgba(th.glint,.32);ctx.lineWidth=Math.max(.8,s*.018);for(let wake=0;wake<2;wake++){const side=wake?1:-1;ctx.beginPath();ctx.moveTo(-s*.34,side*s*.12);ctx.quadraticCurveTo(-s*(.72+wake*.08),side*s*.2,-s*(1.02+wake*.12),side*s*(.08+wake*.035));ctx.stroke();}ctx.restore();Art.drawFish(ctx,f.fish,f.x,f.y+Math.sin(T*2+f.phase)*s*.035,s,{angle:heading,t:T,swim:.18+Math.sin(T*2+f.phase)*.16,silhouette:true});if(near<Math.min(w,h)*.22){Art.drawRipple(ctx,f.x,f.y+s*.08,s*.8,T*.55+f.phase,th.glint);}ctx.restore();}
  }
  // fighting fish thrashing at the end of the line
  let lineEnd=null;
  if(phase==='fight'&&fight){
   const p=Art.waterPoint(w,h,fight.dist,fight.side);
   Art.drawRipple(ctx,p.x,p.y,40*p.scale,T*(fight.running?2:1),th.glint);
   const L=Math.min(w,h)*.26*p.scale*(.75+hooked.fish.strength*.5);
   const jump=leap&&t-leap.at<leap.dur?(t-leap.at)/leap.dur:-1;
   if(jump>=0){
    // the fish leaps clear of the water, then dives back in
    const hgt=Math.sin(jump*Math.PI)*L*1.1;
    lineEnd={x:p.x+(jump-.5)*L*.6*leap.dir+leap.dir*L*.4,y:p.y-hgt};
    Art.drawFish(ctx,hooked.fish,p.x+(jump-.5)*L*.6*leap.dir,p.y-hgt,L,{angle:(jump-.5)*1.6*leap.dir-(leap.dir<0?0:0),flip:leap.dir<0,t:T,swim:1.4});
   }else{
    // only the back and fin show above the water while it fights
    ctx.save();ctx.beginPath();ctx.rect(p.x-L*1.2,p.y-L*1.2,L*2.4,L*1.2+L*.02);ctx.clip();
    Art.drawFish(ctx,hooked.fish,p.x,p.y+L*.03,L,{angle:Math.sin(T*9)*.12,flip:fight.side<0,t:T,swim:fight.running?1.6:.8});
    ctx.restore();
    lineEnd={x:p.x+(fight.side<0?-1:1)*L*.42,y:p.y};
    ctx.fillStyle=Art.rgba(th.glint,.28);ctx.beginPath();ctx.ellipse(p.x,p.y+L*.03,L*.5,L*.045,0,0,Math.PI*2);ctx.fill();
   }
   if(fight.running&&Math.random()<.5)addSplash(p.x+(Math.random()-.5)*L*.6,p.y,8*p.scale,'#ffffff',2);
  }
  if(bobber&&phase!=='fight'){
   const s=Math.min(w,h)*.05*bobber.scale,tw=Math.sin(T*40)*bobber.twitch*s*.25,bob=Math.sin(T*2.4)*s*.08;
   Art.drawRipple(ctx,bobber.x,bobber.y+s*.2,s*1.1,T*.8+(phase==='bite'?T:0),th.glint);
   if(phase==='waiting'&&nearestApproach<Math.min(w,h)*.22){const proximity=1-nearestApproach/(Math.min(w,h)*.22),pulse=.5+.5*Math.sin(T*4);ctx.save();ctx.globalAlpha=.08+proximity*.16+ pulse*.035;ctx.strokeStyle=Art.rgba(th.glint,1);ctx.lineWidth=Math.max(1.2,s*.055);ctx.setLineDash([s*.18,s*.14]);ctx.beginPath();ctx.ellipse(bobber.x,bobber.y+s*.35,s*(1.65+proximity*.5+pulse*.08),s*(.42+proximity*.12),0,0,Math.PI*2);ctx.stroke();ctx.setLineDash([]);ctx.restore();}
   Art.drawBobber(ctx,bobber.x+tw,bobber.y+bob,s,{dunk:bobber.dunk*(.8+.2*Math.sin(T*16)),t:T});
   lineEnd={x:bobber.x+tw,y:bobber.y+bob-s*.9};
   if(phase==='bite'){ctx.save();ctx.fillStyle='#ffd23f';ctx.strokeStyle='#5a3a00';ctx.lineWidth=Math.max(2,s*.12);ctx.font='900 '+Math.round(s*2.6)+'px system-ui,sans-serif';ctx.textAlign='center';const by=bobber.y-s*2.2-Math.abs(Math.sin(T*8))*s*.6;ctx.strokeText('!',bobber.x,by);ctx.fillText('!',bobber.x,by);ctx.restore();}
  }
  Art.drawDeck(ctx,w,h,th,T);
  // rod and line
  let castT=0,aim=lineEnd;
  if(castAnim){const u=clamp((t-castAnim.start)/castAnim.dur,0,1);castT=u<.18?u/.18:Math.max(0,1-(u-.18)/.2);}
  const rod=Art.drawRod(ctx,w,h,{tension:tensionShown,cast:castT*.5,aim,reelSpin,t:T});
  if(castAnim){
   const u=clamp((t-castAnim.start)/castAnim.dur,0,1),e=castAnim.end,k=Math.max(0,(u-.15)/.85);
   const x=rod.tip.x+(e.x-rod.tip.x)*k,y=rod.tip.y+(e.y-rod.tip.y)*k-Math.sin(k*Math.PI)*h*.22;
   Art.drawLine(ctx,rod.tip,{x,y},{sag:.05});Art.drawBobber(ctx,x,y,Math.min(w,h)*.05*(1-k*(1-e.scale)),{});
  }else if(lineEnd){
   Art.drawLine(ctx,rod.tip,lineEnd,{sag:phase==='fight'?.02*(1-tensionShown):.16,wiggle:phase==='fight'?(fight?.running?4:1.5):0,t:T,width:Math.max(1.2,Math.min(w,h)*.0022)});
  }else if(phase==='ready'||phase==='caught'||phase==='escaped'){
   // the bobber dangles from the rod tip
   const s=Math.min(w,h)*.045,sw=Math.sin(T*1.6)*s*.4,end={x:rod.tip.x+sw,y:rod.tip.y+s*3.2};
   Art.drawLine(ctx,rod.tip,end,{sag:0});Art.drawBobber(ctx,end.x,end.y+s*.6,s,{});
  }
  // cooler with today's catches
  const box=Art.drawCooler(ctx,w,h,catches,T,{pop:coolerPop});
  // the caught fish leaps up for a look, then flies into the cooler
  if(caught){
   const u=clamp((t-caught.at)/.6,0,1),e=1-Math.pow(1-u,3),f=caught.fish;
   const L=Math.min(w*.46,h*.5)*(f.shape==='tall'||f.shape==='round'||f.shape==='puffer'||f.shape==='ray'?.72:1);
   const from=Art.waterPoint(w,h,0),cx=w/2,cy=h*(h>w?.36:.38);
   const x=from.x+(cx-from.x)*e,y=from.y+(cy-from.y)*e-Math.sin(u*Math.PI)*h*.12;
   Art.drawBurst(ctx,cx,cy,Math.max(w,h)*.5,T,RARITY[f.rarity].color,e*.9);
   Art.drawFish(ctx,f,x,y+Math.sin(T*3)*h*.008,L*(.4+.6*e),{angle:(1-e)*-.8+Math.sin(T*5)*.06,t:T,swim:.7,sprite:true});
  }
  if(flying){
   const u=clamp((t-flying.start)/flying.dur,0,1),f=flying.catch.fish,cx=w/2,cy=h*(h>w?.36:.38),tx=box.x+box.w*.5,ty=box.y;
   const x=cx+(tx-cx)*u,y=cy+(ty-cy)*u-Math.sin(u*Math.PI)*h*.18,L=Math.min(w*.46,h*.5)*(1-u*.72);
   Art.drawFish(ctx,f,x,y,L,{angle:u*2.4,t:T,swim:.5,sprite:true});
  }
  if(escaped){const u=clamp((t-escaped.at)/1.2,0,1),p=escaped.from;ctx.save();ctx.globalAlpha=1-u;Art.drawFish(ctx,escaped.fish,p.x+u*w*.25,p.y-Math.sin(u*Math.PI)*h*.12,Math.min(w,h)*.12*p.scale,{angle:-.6+u*1.6,t:T});ctx.restore();}
  for(const r of waterRings)Art.drawRipple(ctx,r.x,r.y,r.size*(.7+(1-r.life)*2.1),(1-r.life)*.85,r.color);
  for(const s of splashes)Art.drawSplash(ctx,s);
  for(const p of sparkles){ctx.fillStyle=Art.rgba(p.color,clamp(p.life,0,1));ctx.beginPath();ctx.arc(p.x,p.y,p.r,0,Math.PI*2);ctx.fill();}
  if(spotFade>0){ctx.fillStyle='rgba(4,10,30,'+spotFade*.85+')';ctx.fillRect(0,0,w,h);}
  ctx.restore();
 }
 function frame(){
  raf=0;if(!active||document.hidden)return;
  const t=now(),dt=clamp(t-(lastFrame||t),0,.05);lastFrame=t;
  if(pauseMenu?.open){if(!pausedAt)pausedAt=t;}
  else{if(pausedAt){shiftTimes(t-pausedAt);pausedAt=0;}update(t,dt);}
  audioFrame(dt);
  if(t-(paintPrompt.at||0)>.4){paintPrompt.at=t;if(phase!=='fight')paintPrompt();}
  const scale=resize();ctx.setTransform(scale,0,0,scale,0,0);draw(t);
  raf=requestAnimationFrame(frame);
 }
 function startLoop(){if(!raf&&active&&!document.hidden){lastFrame=0;raf=requestAnimationFrame(frame);}}
 document.addEventListener('visibilitychange',()=>{if(document.hidden){if(raf)cancelAnimationFrame(raf);raf=0;holdReel=keyReel=false;}else startLoop();});
 window.addEventListener('resize',()=>{if(active&&!raf)startLoop();});

 stage.dataset.title='open';paintSpots();paintBookCount();paintAction();paintPrompt();
 window.BallZBigCatch={
  enter(){
   active=true;closeOverlays();flick.reset();castPending=null;holdReel=keyReel=false;
   // the Blender fish pictures: one atlas, fetched once; the book repaints if it is open when they arrive
   Art.loadFishSprites?.(()=>{if(!$('.bc-book').hidden)paintBook();});
   if(phase==='casting'||phase==='waiting'||phase==='bite'){bobber=null;castAnim=null;shadow=null;setPhase('ready');}
   if(phase==='ready')openTitle();
   ensureAudio();startLoop();
   setTimeout(()=>{if(active&&!catches.length&&phase==='ready')speak("Welcome to Big Catch! Let's go fishing!",1);},600);
   setTimeout(()=>{if(active&&!catches.length&&phase==='ready'&&!titleOpen)speak('Flick the ball to cast!',1,30);},4200);
  },
  leave(){active=false;closeOverlays();holdReel=keyReel=false;circle=null;pointerCast=null;if(navOn){navOn=false;nav?.stop();}if(raf)cancelAnimationFrame(raf);raf=0;if(audio.master&&audio.ctx)audio.master.gain.setTargetAtTime(0,audio.ctx.currentTime,.05);},
  suspend(){holdReel=keyReel=false;circle=null;},
  phase(ready){ballReady=!!ready;paintPrompt();paintTitle();if(!ready&&navOn){navOn=false;nav?.stop();}},
  checkpoint(){},
  sample(a,g,dt,q){
   if(!active||!Array.isArray(a)||!Array.isArray(g))return;
   if(!ballReady){ballReady=true;paintPrompt();}
   if(bounce.step(a,dt))onBounce();
   motionSample(a,g,dt,q);
   let up=[0,1,0];try{if(typeof invRotate==='function')up=invRotate([0,1,0]);}catch{}
   navSample(a,g,dt,up);
  },
  // for tests and previews
  _debug:{get phase(){return phase;},get spot(){return spot;},get catches(){return catches;},get fight(){return fight;},get legendsAwake(){return legendsAwake;},get titleOpen(){return titleOpen;},openTitle,closeTitle,cast,bite,hookFish,setSpot,navAction,openOverlay,closeOverlays,continueFromCatch,
   land(){if(fight){fight.dist=0;}},
   // Deterministic browser smoke-test setup; normal fishing still uses the live fish approach.
   prepareBiteForTest(){if(!bobber)return false;ensureFishSchool();activeTarget=fishTargets.find(f=>f.hiddenUntil<=now())||fishTargets[0]||null;if(!activeTarget)return false;activeTarget.fish=Core.FISH.find(f=>f.spot===spot&&f.rarity==='common')||activeTarget.fish;activeTarget.x=bobber.x;activeTarget.y=bobber.y;activeTarget.hiddenUntil=0;castPower=.35;castDist=.4;bite();return phase==='bite';},
   sample:(a,g,dt)=>motionSample(a,g,dt),get waitUntil(){return waitUntil;},set waitUntil(v){waitUntil=v;},get paused(){return !!pauseMenu?.open;},bounce:onBounce,get fishTargets(){return fishTargets;},get bobber(){return bobber;}}
 };
})();

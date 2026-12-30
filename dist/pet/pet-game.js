/* Ball Pet: a little creature lives in a cozy room inside Ball2. Pick one of
   five pets, then tilt, shake, toss, rock, hold still, flip, spin or knock on
   the ball and watch it react.
   The screen is a window into the ball: turn the ball and the room turns.
   A mouse, finger or keyboard works too. Ryan narrates. Nothing is saved:
   every visit starts fresh. Physics, motion and moods live in pet-core.js;
   drawing lives in pet-scene.js; this file is screens, input and sound. */
(function(){
 'use strict';
 const C=window.BallZPetCore,S=window.BallZPetScene,root=document.getElementById('pet');
 if(!C||!S||!root||root.dataset.ready==='true')return;
 root.dataset.ready='true';
 const {PETS,PET_ORDER,MOVES}=C;
 const now=()=>performance.now()/1000;
 const MOVE_INFO={
  tilt:{word:'Tilt',gesture:'tilt',cue:'tilt your ball to roll it around',mouse:'Drag the room to tilt it',
   svg:'<circle cx="24" cy="24" r="13" fill="url(#bpBall)" transform="rotate(-24 24 24)"/><path d="M6 36q18 8 36 0" stroke="#fff" stroke-width="3.4" fill="none" stroke-linecap="round"/><path d="M8 14l-4 6 7 1M40 14l4 6-7 1" stroke="#fff" stroke-width="3" fill="none" stroke-linecap="round" stroke-linejoin="round"/>'},
  shake:{word:'Shake',gesture:'shake',cue:'give it a shake',mouse:'Tap Shake',
   svg:'<circle cx="24" cy="24" r="12" fill="url(#bpBall)"/><g stroke="#fff" stroke-width="3.2" fill="none" stroke-linecap="round"><path d="M6 15q-4 9 0 18M42 15q4 9 0 18M11 19q-2 5 0 10M37 19q2 5 0 10"/></g>'},
  toss:{word:'Toss',gesture:'toss',cue:'toss it up',mouse:'Tap Toss',
   svg:'<path d="M8 42Q24 2 40 42" stroke="#fff" stroke-width="3" stroke-dasharray="2 6" fill="none" stroke-linecap="round"/><circle cx="24" cy="15" r="11" fill="url(#bpBall)"/>'},
  rock:{word:'Rock',gesture:'twist',cue:'rock it gently, like a baby',mouse:'Tap Rock',
   svg:'<path d="M8 30q16 14 32 0" stroke="#fff" stroke-width="3.4" fill="none" stroke-linecap="round"/><circle cx="24" cy="22" r="11" fill="url(#bpBall)" transform="rotate(18 24 30)"/><path d="M38 9c3 0 5 2 5 5 0 4-5 7-5 7s-5-3-5-7c0-3 2-5 5-5z" fill="#ff6fb1"/>'},
  still:{word:'Hold still',gesture:'hold',cue:'hold still for a nap',mouse:'Wait a moment',
   svg:'<circle cx="22" cy="26" r="12" fill="url(#bpBall)"/><text x="34" y="18" font-size="13" font-weight="900" fill="#fff" font-family="system-ui,sans-serif">z</text><text x="40" y="10" font-size="9" font-weight="900" fill="#fff" font-family="system-ui,sans-serif">z</text>'},
  flip:{word:'Flip',gesture:'red-floor',cue:'flip it over',mouse:'Tap Flip',
   svg:'<circle cx="24" cy="27" r="11" fill="url(#bpBall)" transform="rotate(180 24 27)"/><path d="M10 14a16 12 0 0 1 28 0" stroke="#fff" stroke-width="3.2" fill="none" stroke-linecap="round"/><path d="M33 8l5 6-7 2" stroke="#fff" stroke-width="3" fill="none" stroke-linecap="round" stroke-linejoin="round"/>'},
  spin:{word:'Spin',gesture:'twist',cue:'spin your ball like a top',mouse:'Tap Spin',
   svg:'<circle cx="24" cy="24" r="10" fill="url(#bpBall)"/><path d="M8 20a17 17 0 0 1 28-10M40 28a17 17 0 0 1-28 10" stroke="#fff" stroke-width="3.2" fill="none" stroke-linecap="round"/><path d="M31 5l5 5-7 2M17 43l-5-5 7-2" stroke="#fff" stroke-width="3" fill="none" stroke-linecap="round" stroke-linejoin="round"/>'},
  knock:{word:'Knock',gesture:'tap-blue',cue:'knock knock',mouse:'Click a wall to knock',
   svg:'<circle cx="28" cy="26" r="13" fill="url(#bpBall)"/><g stroke="#fff" stroke-width="3" fill="none" stroke-linecap="round"><path d="M6 14l5 4M4 24h6M6 34l5-4"/></g>'}
 };
 // Ryan lines that are said from code, not from a literal say() call.
 const RYAN={upside:'whoa, upside down'};
 const WORDS={
  jelly:{bump:['Boing!','Bloop!','Sploosh!'],glass:['Smoosh!','Boop!'],whee:['Wheee!','Weee!'],giggle:['Hee hee!','Tee hee!'],dizzy:['Woozy…'],sneeze:['Achoo!'],glitch:['Bzzt!'],love:['♥'],wake:['Yawn!'],grumble:['Hmph!'],upside:['Whoa!','Bloop?'],home:['Phew!'],hi:['Hi!','Hiya!']},
  dragon:{bump:['Oof!','Rawr!','Bonk!'],glass:['Boop!','Squish!'],whee:['I can fly!','Wheee!'],giggle:['Hee hee!','Rawr!'],dizzy:['Wobbly…'],sneeze:['ACHOO!'],love:['♥'],wake:['Rawr?'],grumble:['Grr…'],upside:['Whoa!','Rawr?!'],home:['Phew!'],hi:['Hi!','Rawr!']},
  hamster:{bump:['Squeak!','Eep!','Oof!'],glass:['Squish!','Boop!'],whee:['Eeeek!','Wheee!'],giggle:['Squee!','Hee!'],dizzy:['Dizzy…'],sneeze:['Achoo!'],love:['♥'],wake:['Five more minutes…','Yawn…'],grumble:['Grumble…','Hmph!'],upside:['Eep!','Whoa!'],home:['Phew…'],hi:['Hi!','Squeak!']},
  robot:{bump:['Clonk!','Beep!','Bonk!'],glass:['Bzzt!','Boop!'],whee:['Wheee! Beep!','Zero gravity!'],giggle:['Beep boop!','Ha ha!'],dizzy:['Error…'],glitch:['Bzzt! Bzzt!','Glitch!'],love:['♥'],wake:['Booting up!'],grumble:['Beep.'],upside:['Does not compute!','Whoa!'],home:['Systems OK!'],hi:['Hello!','Beep!']},
  puppy:{bump:['Arf!','Yip!','Oof!'],glass:['Boop!','Snoot!'],whee:['Woo-hoo!','Wheee!'],giggle:['Hee hee!','Woof!'],dizzy:['Woozy…'],sneeze:['Achoo!'],love:['♥'],wake:['Woof?'],grumble:['Grr…'],upside:['Whoa!','Arf?!'],home:['Phew!'],hi:['Hi!','Woof!']}
 };
 const pick=a=>a[Math.floor(Math.random()*a.length)];

 root.innerHTML=`<svg width="0" height="0" style="position:absolute" aria-hidden="true"><defs><linearGradient id="bpBall" x1="0" x2="1"><stop offset=".44" stop-color="#3f8cff"/><stop offset=".44" stop-color="#bafb45"/><stop offset=".56" stop-color="#bafb45"/><stop offset=".56" stop-color="#ff5a6e"/></linearGradient></defs></svg>
 <div class="bp-app" data-screen="pick" data-input="mouse">
  <canvas class="bp-canvas" aria-label="Your pet's room inside the ball"></canvas>
  <header class="bp-top">
   <button type="button" class="bp-btn bp-home" data-bp="home"><span aria-hidden="true">‹</span> Home<small class="bp-ball-hint bp-ball-only bp-pick-only" aria-hidden="true">Toss: Home</small></button>
   <h1 class="bp-brand"><span class="bp-mark" aria-hidden="true"></span>Ball <b>Pet</b></h1>
   <div class="bp-right"><button type="button" class="bp-btn bp-newpet" data-bp="pets">New pet</button></div>
  </header>
  <div class="bp-tag" aria-live="polite"><img alt=""><span class="bp-tag-name"></span></div>
  <div class="bp-bubble" aria-hidden="true"></div>
  <div class="bp-banner" aria-live="polite"></div>
  <div class="bp-coach" aria-hidden="true"></div>
  <div class="bp-bottom">
   <p class="bp-say bp-pick-only">Pick your pet!</p>
   <div class="bp-pets bp-pick-only" role="radiogroup" aria-label="Pick your pet">${PET_ORDER.map(id=>`<button type="button" class="bp-petcard" role="radio" data-pet="${id}" style="--c:${PETS[id].color}" aria-label="${PETS[id].name}"><img alt=""><b>${PETS[id].name}</b><small>${PETS[id].tag}</small></button>`).join('')}</div>
   <button type="button" class="bp-btn bp-go bp-pick-only bp-mouse-only" data-bp="choose">Play with <span class="bp-go-name"></span></button>
   <div class="bp-legend bp-pick-only bp-ball-only" aria-hidden="true"><span><i style="background:#3975ee"></i>Tap blue</span><span><i style="background:#bafb45"></i>Tap green to choose</span><span><i style="background:#eb5369"></i>Tap red</span></div>
   <p class="bp-hint bp-play-only bp-mouse-only"></p>
   <div class="bp-legend bp-play-only bp-ball-only" aria-hidden="true"><span><i style="background:#3975ee"></i><i style="background:#eb5369"></i>Tap blue or red to knock</span><span><i style="background:#bafb45"></i>Tap green for a new pet or Home</span></div>
   <div class="bp-moves bp-play-only" role="group" aria-label="Things to try">${MOVES.map(m=>`<button type="button" class="bp-move" data-move="${m}" data-state="later" aria-label="${MOVE_INFO[m].word}"><svg viewBox="0 0 48 48" aria-hidden="true">${MOVE_INFO[m].svg}</svg><b>${MOVE_INFO[m].word}</b></button>`).join('')}</div>
  </div>
  <div class="bp-overlay" data-bp-sorry hidden role="dialog" aria-label="Ball Pet can't start"><div class="bp-card bp-sorry">
   <h2>Ball Pet needs 3D</h2><p>This browser can't draw the pet's room. Try Chrome on a computer.</p>
   <button type="button" class="bp-btn bp-menu" data-bp="home">‹ Home</button>
  </div></div>
 </div>`;
 const $=s=>root.querySelector(s),$$=s=>[...root.querySelectorAll(s)];
 const app=$('.bp-app'),canvas=$('.bp-canvas'),bubble=$('.bp-bubble'),banner=$('.bp-banner'),coachHost=$('.bp-coach');

 // ---------- state (this visit only) ----------
 let active=false,ballReady=false,screen='pick',petId='jelly',focus=0,menuFocus=0,scene=null,portraits=null,raf=0,last=0;
 const motion=new C.Motion(),room=new C.Room(PETS.jelly),puppet=new C.Puppet();
 let brain=new C.Brain(PETS.jelly),discovery=new C.Discovery();
 let yawFix=[1,0,0,0],needYaw=true,ballQ=null,sinceBall=9,timers=[],ryanOk=true,celebrated=false;
 let saidDizzy=-99,saidSleep=-99,saidLove=false,promptAt=0,bubbleTimer=0,bubbleUntil=0,clock=0,dragging=null,petAccel=[0,0,0],lastVel=[0,0,0];
 const later=(fn,ms)=>{const t=setTimeout(()=>{timers=timers.filter(x=>x!==t);if(active)fn();},ms);timers.push(t);return t;};
 const clearTimers=()=>{timers.forEach(clearTimeout);timers=[];};

 // ---------- sound: each pet has its own little voice ----------
 const audio={ctx:null};
 const muted=()=>!!window.BallZMasterSound?.muted;
 function ac(){
  try{
   if(audio.ctx){if(audio.ctx.state==='suspended')audio.ctx.resume?.().catch(()=>{});return audio.ctx;}
   const A=window.AudioContext||window.webkitAudioContext;if(!A)return null;
   const c=new A();audio.ctx=c;audio.out=c.createGain();audio.out.gain.value=.75;
   const comp=c.createDynamicsCompressor();comp.threshold.value=-14;comp.ratio.value=4;audio.out.connect(comp).connect(c.destination);
   const len=c.sampleRate,buf=c.createBuffer(1,len,c.sampleRate),d=buf.getChannelData(0);for(let i=0;i<len;i++)d[i]=Math.random()*2-1;audio.noise=buf;
   return c;
  }catch{return null;}
 }
 function tone(f,at,dur,{type='sine',gain=.15,slide=0,vib=0,attack=.008}={}){
  const c=audio.ctx;if(!c||muted())return;
  const o=c.createOscillator(),g=c.createGain();o.type=type;o.frequency.setValueAtTime(f,at);if(slide)o.frequency.exponentialRampToValueAtTime(Math.max(30,f*slide),at+dur);
  if(vib){const l=c.createOscillator(),lg=c.createGain();l.frequency.value=vib;lg.gain.value=f*.06;l.connect(lg).connect(o.frequency);l.start(at);l.stop(at+dur+.05);}
  g.gain.setValueAtTime(0,at);g.gain.linearRampToValueAtTime(gain,at+attack);g.gain.exponentialRampToValueAtTime(.0008,at+dur);o.connect(g).connect(audio.out);o.start(at);o.stop(at+dur+.05);
 }
 function noise(at,dur,{freq=800,q=1,gain=.12,type='bandpass',slide=0}={}){
  const c=audio.ctx;if(!c||muted()||!audio.noise)return;
  const s=c.createBufferSource();s.buffer=audio.noise;const f=c.createBiquadFilter();f.type=type;f.frequency.setValueAtTime(freq,at);if(slide)f.frequency.exponentialRampToValueAtTime(freq*slide,at+dur);f.Q.value=q;
  const g=c.createGain();g.gain.setValueAtTime(gain,at);g.gain.exponentialRampToValueAtTime(.0008,at+dur);s.connect(f).connect(g).connect(audio.out);s.start(at,Math.random()*.5);s.stop(at+dur+.05);
 }
 const N=n=>440*Math.pow(2,(n-69)/12);
 const voice={
  jelly:{chirp(t){tone(520,t,.22,{slide:2.2,gain:.14,vib:18});},bump(t,k){tone(170+k*40,t,.28,{slide:2.6,gain:.16});tone(340,t+.02,.14,{type:'triangle',gain:.05,slide:1.6});},giggle(t){[0,1,2,3].forEach(i=>tone(700+i*90,t+i*.07,.09,{slide:1.4,gain:.09}));},sad(t){tone(420,t,.5,{slide:.5,gain:.1,vib:9});}},
  dragon:{chirp(t){tone(900,t,.12,{type:'triangle',slide:1.6,gain:.12});tone(1250,t+.09,.1,{type:'triangle',slide:1.3,gain:.09});},bump(t,k){tone(320,t,.12,{type:'triangle',slide:.6,gain:.12});},giggle(t){[0,1,2].forEach(i=>tone(1000+i*160,t+i*.08,.08,{type:'triangle',slide:1.5,gain:.1}));},sad(t){tone(700,t,.4,{type:'triangle',slide:.55,gain:.1});}},
  hamster:{chirp(t){tone(2100,t,.07,{slide:1.3,gain:.08});tone(2500,t+.08,.06,{slide:1.2,gain:.07});},bump(t,k){tone(1800,t,.08,{slide:1.5,gain:.09});},giggle(t){[0,1,2,3].forEach(i=>tone(2200+(i%2)*400,t+i*.06,.05,{gain:.07}));},sad(t){tone(1600,t,.3,{slide:.7,gain:.07});}},
  robot:{chirp(t){[0,1,2].forEach(i=>tone(N(84+[0,7,4][i]),t+i*.07,.06,{type:'square',gain:.05}));},bump(t,k){tone(140,t,.18,{type:'square',gain:.06,slide:.7});noise(t,.12,{freq:2400,q:3,gain:.08});},giggle(t){[0,1,2,3,4].forEach(i=>tone(N(76+i*3),t+i*.05,.05,{type:'square',gain:.05}));},sad(t){tone(600,t,.6,{type:'square',slide:.3,gain:.05});}},
  puppy:{chirp(t){tone(1300,t,.12,{type:'sawtooth',slide:.62,gain:.07});tone(1300,t+.15,.1,{type:'sawtooth',slide:.62,gain:.06});},bump(t,k){tone(900,t,.1,{type:'sawtooth',slide:.6,gain:.07});},giggle(t){[0,1,2].forEach(i=>tone(1200,t+i*.1,.08,{type:'sawtooth',slide:.7,gain:.06}));},sad(t){tone(1100,t,.45,{type:'triangle',slide:.6,gain:.08,vib:7});}}
 };
 const sfx={
  tick(up){const c=ac();if(!c)return;tone(up?N(79):N(72),c.currentTime,.08,{type:'triangle',gain:.1});},
  choose(){const c=ac();if(!c)return;const t=c.currentTime;[72,76,79,84].forEach((n,i)=>tone(N(n),t+i*.06,.3,{type:'triangle',gain:.11}));},
  pop(){const c=ac();if(!c)return;const t=c.currentTime;tone(300,t,.18,{slide:3,gain:.14});noise(t,.18,{freq:3000,q:.7,gain:.05});setTimeout(()=>voice[petId].chirp(c.currentTime),160);},
  bump(speed,glass){const c=ac();if(!c)return;const t=c.currentTime,k=Math.min(1,speed/3);noise(t,.1+k*.1,{freq:glass?1500:380,q:glass?4:1.2,gain:.08+k*.12,type:glass?'bandpass':'lowpass'});tone(glass?520:110,t,.14,{slide:glass?1.4:.5,gain:.06+k*.1});if(speed>1)voice[petId].bump(t+.02,k);},
  whoosh(){const c=ac();if(!c)return;noise(c.currentTime,.5,{freq:500,q:.8,gain:.07,slide:4});},
  found(){const c=ac();if(!c)return;const t=c.currentTime;[76,79,84,88].forEach((n,i)=>{tone(N(n),t+i*.08,.45,{type:'triangle',gain:.1});tone(N(n+12),t+i*.08,.25,{gain:.03});});},
  fanfare(){const c=ac();if(!c)return;const t=c.currentTime;[60,64,67,72,76,79,84].forEach((n,i)=>{tone(N(n),t+i*.1,.6,{type:'triangle',gain:.1});tone(N(n+12),t+i*.1,.35,{gain:.035});});[48,55,60,64].forEach(n=>tone(N(n),t+.7,1.6,{type:'sawtooth',gain:.025}));},
  dizzy(){const c=ac();if(!c)return;const t=c.currentTime;for(let i=0;i<5;i++)tone(i%2?620:520,t+i*.16,.18,{type:'triangle',gain:.07,vib:12});},
  yawn(){const c=ac();if(!c)return;const t=c.currentTime;tone(petId==='hamster'?1400:petId==='robot'?500:650,t,1,{slide:.45,gain:.08,vib:5,attack:.2});},
  snore(){const c=ac();if(!c)return;const t=c.currentTime;if(petId==='robot'){tone(90,t,.6,{type:'square',gain:.025});return;}noise(t,.9,{freq:petId==='hamster'?900:300,q:2,gain:.025,type:'bandpass'});},
  sneeze(){const c=ac();if(!c)return;const t=c.currentTime;tone(700,t,.35,{type:'triangle',slide:1.6,gain:.08,attack:.25});noise(t+.34,.3,{freq:2200,q:.8,gain:.22,slide:.4});tone(380,t+.34,.2,{type:'sawtooth',slide:.5,gain:.06});},
  glitch(){const c=ac();if(!c)return;const t=c.currentTime;for(let i=0;i<10;i++)tone(200+Math.random()*1800,t+i*.045,.04,{type:'square',gain:.04});noise(t,.45,{freq:4000,q:6,gain:.05});},
  lullaby(i){const c=ac();if(!c)return;const seq=[76,74,72,74,76,76,76,74,74,74,76,79,79];tone(N(seq[i%seq.length]),c.currentTime,.7,{type:'sine',gain:.07});tone(N(seq[i%seq.length]+12),c.currentTime,.4,{gain:.02});},
  whoa(){const c=ac();if(!c)return;const t=c.currentTime;tone(420,t,.42,{slide:2,gain:.09,type:'triangle'});noise(t,.35,{freq:600,q:.8,gain:.05,slide:3});},
  knock(){const c=ac();if(!c)return;const t=c.currentTime;for(const d of [0,.15]){noise(t+d,.07,{freq:900,q:2,gain:.32});tone(180,t+d,.08,{slide:.6,gain:.1});}},
  appear(){const c=ac();if(!c)return;const t=c.currentTime;[84,88,91].forEach((n,i)=>tone(N(n),t+i*.05,.25,{gain:.06}));}
 };
 // Ryan, from the recorded BallZ phrase bank. Missing lines are skipped.
 function say(words,priority=2){if(!words||!ryanOk)return;try{window.BallZVoice?.speak?.(words,{channel:'pet',priority,replace:true,maxAge:3000,valid:()=>active});}catch{}}

 // ---------- move card (the BallZ lesson card) ----------
 let card=null;
 function coach(move,big){
  if(!card&&window.BallZMoveCard)card=window.BallZMoveCard.create({host:coachHost});
  if(!card)return;
  if(!move||!ballReady){card.hide();return;}
  const m=MOVE_INFO[move];card.show({gesture:m.gesture,verb:m.word+'!',line:'',size:big?'big':'chip'});
 }

 // ---------- the 3D scene ----------
 function ensureScene(){
  if(scene)return true;
  if(!S.supported){$('[data-bp-sorry]').hidden=false;return false;}
  // each pet has its own Blender-rendered room (scripts/blender/ball-pet-room.py) and Blender-lit
  // surfaces (scripts/blender/ball-pet-matcaps.py); the pets, swing, seam ring and lights are drawn live
  const ROOMS={default:'pet/room-blender.jpg?v=1'};for(const id of PET_ORDER)ROOMS[id]='pet/room-'+id+'.jpg?v=1';
  const LOOK={};for(const k of ['clay','fur','gloss','metal','jelly'])LOOK[k]='pet/matcap-'+k+'.jpg?v=1';
  try{scene=S.create(canvas,{roomMap:ROOMS,petLook:LOOK,onLost:()=>{stop();$('[data-bp-sorry]').hidden=false;}});}
  catch(e){scene=null;$('[data-bp-sorry]').hidden=false;return false;}
  resize();
  const paintCards=()=>{try{portraits=scene.portraits(PET_ORDER);
   $$('.bp-petcard').forEach(b=>{const img=b.querySelector('img');img.src=portraits[b.dataset.pet]||'';});
   const tag=$('.bp-tag img');if(tag&&petId)tag.src=portraits[petId]||'';
  }catch{}};
  paintCards();(scene.looksReady||Promise.resolve()).then(()=>{if(scene)paintCards();});
  scene.setPet(petId);
  return true;
 }
 function resize(){
  if(!scene)return;const r=root.getBoundingClientRect(),w=r.width||innerWidth,h=r.height||innerHeight,tall=h>w*1.2;
  // the pet lives at the bottom of the room, so keep the floor clear of the buttons
  const f=screen==='pick'?(tall?{radius:.19,center:.25,maxW:.42}:{radius:.27,center:.33,maxW:.4}):(tall?{radius:.32,center:.42,maxW:.47}:{radius:.45,center:.43,maxW:.46});
  scene.setFrame(f);scene.resize(w,h);
 }
 addEventListener('resize',()=>{if(active)resize();});

 // ---------- screens ----------
 function setPet(id,{announce=true}={}){
  if(!PETS[id])return;
  petId=id;room.setPet(PETS[id]);room.reset();brain=new C.Brain(PETS[id]);
  root.style.setProperty('--pet',PETS[id].color);
  if(scene){scene.setPet(id);scene.fx('pop');}
  sfx.pop();
  $$('.bp-petcard').forEach(b=>{const on=b.dataset.pet===id;b.classList.toggle('bp-on',on);b.setAttribute('aria-checked',on?'true':'false');});
  $('.bp-go-name').textContent=PETS[id].name;
  $('.bp-tag-name').textContent=PETS[id].name;$('.bp-tag img').src=portraits?.[id]||'';
  if(announce)say(PETS[id].cue,2);
 }
 function showPick(){
  clearTimers();screen='pick';app.dataset.screen='pick';closeMenu();coach(null);hideBubble();resetPuppet();
  focus=Math.max(0,PET_ORDER.indexOf(petId));paintFocus();resize();
  setPet(PET_ORDER[focus],{announce:false});
  say('welcome to ball pet',3);later(()=>say('pick your pet',2),1700);
 }
 function startPlay(){
  clearTimers();screen='play';app.dataset.screen='play';closeMenu();resize();resetPuppet();
  discovery=new C.Discovery();celebrated=false;saidLove=false;saidDizzy=-99;saidSleep=-99;
  brain=new C.Brain(PETS[petId]);needYaw=true;
  const tag=$('.bp-tag');tag.classList.remove('bp-in');void tag.offsetWidth;tag.classList.add('bp-in');
  sfx.choose();scene?.fx('pop');
  paintMoves();
  say('your pet lives inside your ball',3);
  later(()=>prompt(),3000);
 }
 function prompt(){
  const next=discovery.next;paintMoves();
  if(!next){coach(null);paintHint();return;}
  promptAt=clock;coach(next,true);later(()=>{if(discovery.next===next)coach(next,false);},6500);
  say(MOVE_INFO[next].cue,2);paintHint();
 }
 function paintHint(){
  const next=discovery.next,h=$('.bp-hint');
  h.textContent=next?MOVE_INFO[next].mouse:'Drag the room, or tap a move';
 }
 function paintMoves(fresh){
  const next=discovery.next;
  $$('.bp-move').forEach(b=>{const m=b.dataset.move;b.dataset.state=discovery.found.has(m)?'found':m===next?'next':'later';if(m===fresh){b.classList.remove('bp-just');void b.offsetWidth;b.classList.add('bp-just');}});
 }
 function found(move){
  if(screen!=='play'||!discovery.mark(move))return;
  sfx.found();paintMoves(move);
  if(discovery.done){celebrate();return;}
  // let the moment play before asking for the next move
  clearTimers();later(()=>prompt(),3200);
 }
 function celebrate(){
  if(celebrated)return;celebrated=true;coach(null);
  later(()=>{sfx.fanfare();scene?.fx('pop');scene?.fx('love');showBanner('You found every move!');say('you found every move',3);},900);
  later(()=>{say('your pet loves you',2);saidLove=true;scene?.fx('love');},4200);
  later(()=>{hideBanner();paintHint();},5200);
 }
 let bannerT=0;
 function showBanner(text){banner.textContent=text;banner.classList.add('bp-show');clearTimeout(bannerT);bannerT=setTimeout(hideBanner,3600);}
 function hideBanner(){banner.classList.remove('bp-show');}
 function showBubble(text,kind='',ms=1100){
  if(!text)return;bubble.textContent=text;bubble.dataset.kind=kind;bubble.classList.add('bp-show');bubbleUntil=clock+ms/1000;
 }
 function hideBubble(){bubble.classList.remove('bp-show');}

 // ---------- menu and focus ----------
 // The site's pause menu, the same one Putt Club and Racing use.
 let pauseMenu=null;
 const menuOpen=()=>!!pauseMenu?.open;
 function openMenu(){
  if(menuOpen())return;
  pauseMenu??=window.BallZPauseMenu?.create({owner:'pet',game:'Ball Pet',host:app,ready:()=>ballReady,onBack:()=>closeMenu()});
  pauseMenu?.show({title:'Paused',actions:[
   {id:'resume',label:'Keep playing',sub:'Back to your pet',primary:true,run:()=>act('resume')},
   {id:'pets',label:'Pick a new pet',sub:'Meet the other pets',run:()=>act('pets')},
   {id:'home',label:'Home',sub:'Leave Ball Pet',run:()=>act('home')}
  ]});
  paintFocus();sfx.tick(true);
 }
 function closeMenu(){pauseMenu?.hide();paintFocus();}
 function paintFocus(){
  $$('.bp-focus').forEach(el=>el.classList.remove('bp-focus'));
  if(menuOpen())return;
  if(screen==='pick'&&ballReady)$$('.bp-petcard')[focus]?.classList.add('bp-focus');
 }
 function goHome(){closeMenu();if(typeof window.showPage==='function')window.showPage('home');else location.hash='#home';}
 function act(name){
  ac();
  if(name==='home')return goHome();
  if(name==='resume')return closeMenu();
  if(name==='pets'){say('pick a new pet',2);return showPick();}
  if(name==='choose')return startPlay();
 }
 root.addEventListener('click',ev=>{
  const b=ev.target.closest('button');if(!b||!root.contains(b))return;ac();
  if(b.dataset.bp)return act(b.dataset.bp);
  if(b.dataset.pet){focus=PET_ORDER.indexOf(b.dataset.pet);if(b.dataset.pet===petId&&!ballReady)return startPlay();setPet(b.dataset.pet);paintFocus();return;}
  if(b.dataset.move&&screen==='play')return mouseMove(b.dataset.move);
 });
 // red = right, blue = left, green = choose, the BallZ way
 function nav(action){
  ac();
  if(menuOpen()){pauseMenu.action(action,'ball');return;}
  if(!$('[data-bp-sorry]').hidden){if(action==='select'||action==='back')goHome();return;}
  if(screen==='pick'){
   if(action==='left'||action==='right'){focus=(focus+(action==='right'?1:-1)+PET_ORDER.length)%PET_ORDER.length;setPet(PET_ORDER[focus]);paintFocus();sfx.tick(action==='right');}
   else if(action==='select')startPlay();
   else if(action==='menu')openMenu();
   else if(action==='back')goHome();
   return;
  }
  if(action==='select'||action==='menu')openMenu();
 }
 document.addEventListener('keydown',ev=>{
  if(!active||ev.defaultPrevented||ev.target?.matches?.('input,textarea'))return;
  const k=ev.key;let used=true;
  if(menuOpen()){if(pauseMenu.keydown(ev))ev.stopPropagation();return;}
  if(k==='Escape'){menuOpen()?closeMenu():screen==='play'?openMenu():goHome();}
  else if(menuOpen()||screen==='pick'){
   if(k==='ArrowRight'||k==='ArrowDown')nav('right');
   else if(k==='ArrowLeft'||k==='ArrowUp')nav('left');
   else if(k==='Enter'||k===' '){if(document.activeElement?.closest?.('#pet button')&&!menuOpen())used=false;else nav('select');}
   else used=false;
  }else{
   const turn=.22;
   if(k==='ArrowLeft')tiltBy(0,0,turn);
   else if(k==='ArrowRight')tiltBy(0,0,-turn);
   else if(k==='ArrowUp')tiltBy(-turn,0,0);
   else if(k==='ArrowDown')tiltBy(turn,0,0);
   else if(k==='s'||k==='S')mouseMove('shake');
   else if(k==='t'||k==='T'||k===' ')mouseMove('toss');
   else if(k==='r'||k==='R')mouseMove('rock');
   else if(k==='d'||k==='D')puppetAct('drop');
   else if(k==='f'||k==='F')puppetAct('flip');
   else if(k==='p'||k==='P')puppetAct('spin');
   else if(k==='k'||k==='K')knock(Math.random()<.5?'blue':'red');
   else if(k==='Enter')openMenu();
   else used=false;
  }
  if(used){ev.preventDefault();ev.stopPropagation();}
 },true);

 // ---------- mouse, finger and keyboard play ----------
 function tiltBy(x,y,z){if(ballReady)return;puppet.turn(x,y,z);}
 function puppetAct(kind){if(ballReady)return;puppet.act(kind);}
 function resetPuppet(){if(ballReady)return;puppet.q=[1,0,0,0];puppet.acts=[];puppet.pending=[0,0,0];motion.reset();room.reset();needYaw=true;}
 function mouseMove(move){
  if(ballReady)return;
  if(move==='tilt'){tiltBy(0,0,.9);later(()=>tiltBy(0,0,-.9),900);return;}
  if(move==='still'){showBubble('Shh…','sleep',900);return;}
  if(move==='knock'){knock(Math.random()<.5?'blue':'red');return;}
  puppet.act(move==='rock'?'rock':move);
 }
 canvas.addEventListener('pointerdown',ev=>{
  ac();if(ballReady||screen!=='play'&&screen!=='pick')return;
  dragging={x:ev.clientX,y:ev.clientY,id:ev.pointerId,x0:ev.clientX,y0:ev.clientY};app.classList.add('bp-grab');canvas.setPointerCapture?.(ev.pointerId);
 });
 canvas.addEventListener('pointermove',ev=>{
  if(!dragging||ev.pointerId!==dragging.id)return;
  const dx=ev.clientX-dragging.x,dy=ev.clientY-dragging.y;dragging.x=ev.clientX;dragging.y=ev.clientY;
  const h=canvas.clientHeight||600,k=3.2/h;
  // dragging the room sideways rolls the ball around the view axis; up/down tips it toward you
  tiltBy(dy*k,0,-dx*k);
 });
 const endDrag=ev=>{if(!dragging)return;const d=dragging;dragging=null;app.classList.remove('bp-grab');
  // a click that didn't drag knocks on the wall it landed on
  if(ev.type==='pointerup'&&screen==='play'&&Math.hypot(ev.clientX-d.x0,ev.clientY-d.y0)<6){const r=canvas.getBoundingClientRect(),side=scene?.wallSide?.(ev.clientX-r.left,ev.clientY-r.top);if(side)knock(side);}
 };
 canvas.addEventListener('pointerup',endDrag);canvas.addEventListener('pointercancel',endDrag);

 // ---------- Ball2 taps (menus) ----------
 const Menu=window.BallZMenuMotion,Net=window.BallZInternet;
 const tapNav=Menu?.ButtonNavigation&&Net?.MotionInput&&typeof ImpactDetector!=='undefined'&&typeof ShakeDetector!=='undefined'?new Menu.ButtonNavigation(new Net.MotionInput({Impact:ImpactDetector,Shake:ShakeDetector}),ShakeDetector,{tossChoice:true}):null;
 let navOn=false;const calmHist=[];
 function ballTaps(a,g,dt,up){
  if(!tapNav)return;
  // In play, the ball's big moves belong to the pet; a green tap only opens
  // the menu. A tap is itself a sharp jolt, so judge calm from just before it
  // (not from the tap's own spike), or the tap that opens the menu is lost.
  const calm=motion.clock-motion.lastStrong>1&&!motion.rockingNow;
  calmHist.push([motion.clock,calm]);while(calmHist.length&&motion.clock-calmHist[0][0]>.4)calmHist.shift();
  const calmBefore=calmHist.length&&calmHist[0][1];
  if(!navOn){navOn=true;tapNav.setGameplayPause?.(false);tapNav.start();}
  tapNav.push(a,g,dt,up);
  const {action}=tapNav.frame();if(!action)return;
  if(action==='fault'){tapNav.start();return;}
  if(screen==='play'&&!menuOpen()&&(action==='left'||action==='right')){if(calmBefore)knock(action==='left'?'blue':'red');return;}
  if(screen==='play'&&!menuOpen()&&(action!=='select'||!calmBefore))return;
  nav(action);
 }

 // ---------- the frame loop ----------
 function frame(t){
  raf=requestAnimationFrame(frame);
  const tt=t/1000;let dt=last?tt-last:1/60;last=tt;dt=Math.min(.05,Math.max(0,dt));clock+=dt;
  sinceBall+=dt;
  if(ballReady&&sinceBall>1.5){ballReady=false;paintInput();}
  if(!ballReady){
   // the mouse/keyboard puppet sends the same samples a ball would
   const n=Math.max(1,Math.round(dt*240));for(let i=0;i<n;i++){const s=puppet.sample(dt/n);motion.push(s.a,s.g,dt/n,s.q);}
  }
  if(needYaw&&motion.q){yawFix=headingFix(motion.q);needYaw=false;}
  step(dt);
 }
 function headingFix(q){
  // Turn the room so the ball's side faces the window the same way each time.
  let z=C.qRotate(q,[0,0,1]);if(Math.hypot(z[0],z[2])<.3)z=C.qRotate(q,[1,0,0]);
  const ang=Math.atan2(z[0],z[2]);return C.qFromAxisAngle([0,1,0],-ang);
 }
 let snoreAt=0,lullabyN=0,lastState='idle',bumpSoundAt=0;
 function step(dt){
  const {events}=motion.take();
  const bumps=room.step(motion.felt,motion.omega,dt).filter(b=>b.type==='bump');
  const v=room.v;petAccel=[(v[0]-lastVel[0])/Math.max(dt,1e-3),(v[1]-lastVel[1])/Math.max(dt,1e-3),(v[2]-lastVel[2])/Math.max(dt,1e-3)];lastVel=[...v];
  const out=brain.update({dt,speed:room.speed,contact:room.contact,airborne:motion.airborne,stillTime:motion.stillTime,rocking:motion.rockingNow,motionLevel:motion.shakeLevel,events,bumps});
  for(const e of events){
   if(e.type==='swing'&&(brain.state==='love'||brain.state==='yawn'||brain.state==='asleep'||motion.rockingNow))sfx.lullaby(lullabyN++);
   if(e.type==='float')sfx.whoosh();
   const move=C.MOVE_OF[e.type];if(move&&move!=='still')found(move);
  }
  for(const o of out)react(o);
  if(brain.state!==lastState){
   if(lastState==='yawn'&&brain.state==='asleep'&&!motion.rockingNow)found('still');
   if(brain.state==='asleep'&&(lastState==='love'||lastState==='yawn')&&motion.rockingNow)found('rock');
   lastState=brain.state;
  }
  if(brain.state==='asleep'){snoreAt-=dt;if(snoreAt<=0){snoreAt=2.2;sfx.snore();}}
  // draw
  if(!scene)return;
  const roomQ=C.qMul(yawFix,motion.q||[1,0,0,0]);
  scene.update(dt,{roomQ,pos:room.p,vel:room.v,felt:motion.felt,contact:room.contact,state:brain.state,since:brain.since,face:brain.face,airborne:motion.airborne,rocking:motion.rockingNow,rollStyle:PETS[petId].roll,petAccel,asleepStill:false});
  scene.render();
  if(bubble.classList.contains('bp-show')){
   if(clock>bubbleUntil&&brain.state!=='asleep')hideBubble();
   const p=scene.headOnScreen(.4);bubble.style.left=p.x+'px';bubble.style.top=p.y+'px';
  }
 }
 // Knock: a tap on the blue or red side of the ball (or a click on a wall).
 function knock(side){
  if(screen!=='play'||menuOpen())return;
  for(const o of brain.update({dt:0,speed:room.speed,contact:room.contact,events:[],bumps:[]}))react(o);
  for(const o of brain.knock(side))react(o);
  found('knock');
 }
 function react(o){
  const W=WORDS[petId];
  if(o.type==='bump'){
   const t=clock;
   if(t-bumpSoundAt>.07){bumpSoundAt=t;sfx.bump(o.speed,o.glass);}
   scene?.bump(o.normal,o.speed,o.glass);
   if(o.speed>1.1&&brain.state!=='asleep'&&brain.state!=='dizzy')showBubble(pick(o.glass?W.glass:W.bump),'',700);
   return;
  }
  if(o.type==='state'){
   const s=o.state;
   if(s==='dizzy'){sfx.dizzy();voice[petId].sad(audio.ctx?.currentTime||0);showBubble(pick(W.dizzy),'',1800);if(clock-saidDizzy>20){saidDizzy=clock;say("uh oh! somebody's dizzy",2);}}
   if(s==='yawn'){sfx.yawn();showBubble('Yawn…','sleep',1300);}
   if(s==='asleep'){showBubble('Zzz','sleep',99999);if(clock-saidSleep>25&&screen==='play'){saidSleep=clock;later(()=>{if(brain.state==='asleep')say("shh. it's sleeping",1);},700);}}
   if(s==='wake'){showBubble(pick(W.wake),'',1200);scene?.fx('wake');if(audio.ctx)voice[petId].chirp(audio.ctx.currentTime);}
   if(s==='love'){showBubble('♥','love',1800);if(!saidLove&&screen==='play'&&celebrated){saidLove=true;say('your pet loves you',2);}}
   if(s==='idle'&&bubble.dataset.kind==='sleep')hideBubble();
   return;
  }
  const t=audio.ctx?.currentTime||0;
  if(o.type==='giggle'||o.type==='whee'){voice[petId].giggle(t);scene?.fx('giggle');showBubble(pick(o.type==='whee'?W.whee:W.giggle),'',1000);}
  if(o.type==='sneeze'){sfx.sneeze();setTimeout(()=>scene?.fx('sneeze'),340);showBubble(pick(W.sneeze),'',1000);}
  if(o.type==='glitch'){sfx.glitch();scene?.fx('glitch');showBubble(pick(W.glitch||['Bzzt!']),'',1000);}
  if(o.type==='heart'){scene?.fx('heart');}
  if(o.type==='love'){scene?.fx('love');}
  if(o.type==='upside'){sfx.whoa();scene?.fx('whoa');showBubble(pick(W.upside),'',1300);if(!o.quiet&&screen==='play')say(RYAN.upside,2);}
  if(o.type==='home'){voice[petId].giggle(t);scene?.fx('giggle');showBubble(pick(W.home),'',1100);}
  if(o.type==='knock'){sfx.knock();scene?.knock(o.side);showBubble(pick(W.hi),'',1200);setTimeout(()=>{if(audio.ctx)voice[petId].chirp(audio.ctx.currentTime);},260);}
  if(o.type==='grumble'){scene?.fx('grumble');voice[petId].sad(t);showBubble(pick(W.grumble),'',1200);}
 }
 function start(){if(!raf){last=0;raf=requestAnimationFrame(frame);}}
 function stop(){if(raf){cancelAnimationFrame(raf);raf=0;}}

 // ---------- BallZ lifecycle ----------
 function paintInput(){app.dataset.input=ballReady?'ball':'mouse';paintFocus();if(screen==='play'){const n=discovery.next;coach(n,false);}}
 window.BallZPet={
  enter(){
   active=true;closeMenu();ac();
   if(!ensureScene())return;
   motion.reset();puppet.q=[1,0,0,0];needYaw=true;
   showPick();start();
  },
  leave(){active=false;stop();clearTimers();closeMenu();coach(null);hideBubble();hideBanner();tapNav?.stop();navOn=false;try{window.BallZVoice?.stop?.('pet');}catch{}},
  suspend(){if(screen==='play')openMenu();},
  phase(ready){const was=ballReady;ballReady=!!ready;if(ready){sinceBall=0;}if(was!==ballReady){motion.reset();needYaw=true;paintInput();}if(!ready){tapNav?.stop();navOn=false;}},
  checkpoint(){},
  // read-only peek for tests and the visual preview
  get state(){return {screen,pet:petId,mood:brain.state,found:[...discovery.found],ready:!!scene};},
  sample(a,g,dt,q){
   if(!active||!Array.isArray(a)||!Array.isArray(g))return;
   sinceBall=0;if(!ballReady){ballReady=true;motion.reset();needYaw=true;paintInput();}
   dt=dt||1/800;
   const qq=Array.isArray(q)&&q.length===4?q:null;
   motion.push(a,g,dt,qq);
   const up=motion.q?C.qRotate(C.qConj(motion.q),[0,1,0]):[0,1,0];
   ballTaps(a,g,dt,up);
  },
  // for tests and previews
  _debug:{get screen(){return screen;},get pet(){return petId;},get state(){return brain.state;},get brain(){return brain;},get scene(){return scene;},get found(){return [...discovery.found];},get room(){return room;},get motion(){return motion;},
   setPet,startPlay,showPick,nav,act,found,mouseMove,puppetAct,mute(on){ryanOk=!on;}}
 };
 // Opening #pet directly runs before the router knows this route.
 if(!root.hidden)window.BallZPet.enter();
})();

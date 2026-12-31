/* Pass Party: screens, input, sound, Ryan and the ball buddy for the high
   score party game. Rules and ball readers live in core.js.
   One player at a time: two initials, then quick ball challenges back to
   back, faster and faster, until three misses. The score goes on the board
   and the ball goes to the next person to beat it.
   Input: Ball2 motion (spin, toss, shake, slap, still, colour taps), or
   keys and on-screen buttons without a ball. */
(function(){
 'use strict';
 const Core=window.BallZPassPartyCore,Scenes=window.BallZPassPartyScenes;
 const root=document.getElementById('pass-party');
 if(!root||!Core||root.dataset.ready==='true')return;
 root.dataset.ready='true';
 const now=()=>performance.now()/1000;
 const esc=s=>String(s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
 const heartsHTML=n=>'<span class="pp-hearts" aria-label="'+n+' hearts">'+Array.from({length:Core.HEARTS},(_,i)=>`<i class="${i<n?'pp-on':''}"></i>`).join('')+'</span>';
 // Each challenge gets its own colour.
 const LOOK={spin:'#ffcf3a',toss:'#6fb6ff',shake:'#ff8a3d',slap:'#ff4f7a',freeze:'#8fe3ff',soft:'#d9a7ff',blue:'#2f7bff',red:'#ff3d55',green:'#3fdc6c'};
 const SPEED_EVERY=5;
 const KEYDOT=c=>`<i class="pp-keyball" data-c="${c}"></i>`;

 // The ball buddy: Ball2's colours with a face. Props around it change
 // with each challenge; CSS animates everything from data attributes.
 const HERO=`<svg class="pp-hero" viewBox="-80 -80 160 160" aria-hidden="true">
  <defs><clipPath id="ppBall"><circle r="44"/></clipPath>
   <radialGradient id="ppShine" cx="35%" cy="25%" r="55%"><stop offset="0" stop-color="#fff" stop-opacity=".85"/><stop offset=".45" stop-color="#fff" stop-opacity="0"/></radialGradient>
   <radialGradient id="ppShade" cx="40%" cy="35%" r="70%"><stop offset=".55" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".55"/></radialGradient>
   <linearGradient id="ppRed" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ff7183"/><stop offset="1" stop-color="#e32540"/></linearGradient>
   <linearGradient id="ppBlue" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#3d8bff"/><stop offset="1" stop-color="#1647b8"/></linearGradient>
   <linearGradient id="ppPillow" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff"/><stop offset="1" stop-color="#d7c8ff"/></linearGradient></defs>
  <ellipse class="pp-h-shadow" cx="0" cy="64" rx="34" ry="7"/>
  <g class="pp-h-pillow"><path d="M-56 54 q56 -16 112 0 q8 12 0 18 q-56 12 -112 0 q-8 -6 0 -18z" fill="url(#ppPillow)"/><path class="pp-h-pillow-line" d="M-40 62 q40 -8 80 0"/></g>
  <g class="pp-h-pow"><path d="M0 -78 L15 -42 L52 -58 L38 -20 L76 -12 L42 8 L62 42 L22 31 L13 72 L-6 37 L-42 62 L-31 22 L-74 16 L-40 -4 L-64 -42 L-23 -31z"/></g>
  <g class="pp-h-lines"><path d="M-70 -22 q-14 22 0 44"/><path d="M70 -22 q14 22 0 44"/><path d="M-60 -46 q-9 7 -12 16"/><path d="M60 -46 q9 7 12 16"/><path d="M-62 34 q-8 -4 -12 -12"/><path d="M62 34 q8 -4 12 -12"/></g>
  <g class="pp-h-trail"><path d="M-16 52 L-24 92"/><path d="M0 54 L0 100"/><path d="M16 52 L24 92"/></g>
  <g class="pp-h-ring"><circle r="60"/><circle r="70" class="pp-h-ring2"/></g>
  <g class="pp-h-spinfx"><path d="M-58 -10 a58 58 0 0 1 40 -46"/><path d="M58 10 a58 58 0 0 1 -40 46"/></g>
  <g class="pp-h-body"><g class="pp-h-squish">
   <g clip-path="url(#ppBall)"><rect x="-50" y="-50" width="100" height="44" fill="url(#ppRed)"/><rect x="-50" y="-7" width="100" height="14" fill="#c8f544"/><rect x="-50" y="7" width="100" height="44" fill="url(#ppBlue)"/></g>
   <circle r="44" fill="url(#ppShade)"/><circle r="44" fill="url(#ppShine)"/><circle r="44" class="pp-h-edge"/>
   <g class="pp-h-face">
    <g class="pp-eyes pp-eyes-open"><ellipse cx="-15" cy="-18" rx="7.5" ry="9.5" fill="#fff"/><ellipse cx="15" cy="-18" rx="7.5" ry="9.5" fill="#fff"/><g class="pp-pupils"><circle cx="-14" cy="-16" r="4.6"/><circle cx="16" cy="-16" r="4.6"/><circle cx="-12.5" cy="-18" r="1.5" fill="#fff"/><circle cx="17.5" cy="-18" r="1.5" fill="#fff"/></g></g>
    <g class="pp-eyes pp-eyes-happy"><path d="M-22 -15 q7 -11 14 0"/><path d="M8 -15 q7 -11 14 0"/></g>
    <g class="pp-eyes pp-eyes-x"><path d="M-21 -24 l12 12 M-9 -24 l-12 12"/><path d="M9 -24 l12 12 M21 -24 l-12 12"/></g>
    <circle class="pp-cheek" cx="-27" cy="-3" r="5.5"/><circle class="pp-cheek" cx="27" cy="-3" r="5.5"/>
    <path class="pp-mouth pp-mouth-o" d="M-6 19 q6 -10 12 0 q-6 10 -12 0z"/>
    <path class="pp-mouth pp-mouth-grin" d="M-15 13 q15 18 30 0z"/>
    <path class="pp-mouth pp-mouth-wobble" d="M-15 21 q4 -5 7.5 0 q4 5 7.5 0 q4 -5 7.5 0 q4 5 7.5 0"/>
   </g>
  </g></g>
  <g class="pp-h-ice"><circle r="52"/><path d="M-40 -50 l6 14 l-14 -4z M46 -32 l-14 6 l4 -14z M-52 22 l14 -2 l-6 12z M40 42 l-10 -10 l14 -2z"/></g>
  <g class="pp-h-sweat"><path d="M40 -38 q7 11 0 15 q-7 -4 0 -15z"/><path d="M-44 -30 q5 8 0 11 q-5 -3 0 -11z"/></g>
  <g class="pp-h-stars"><path d="M-62 -52 l4 9 l10 1 l-8 6 l3 10 l-9 -6 l-9 6 l3 -10 l-8 -6 l10 -1z"/><path d="M60 -58 l3 7 l8 1 l-6 5 l2 8 l-7 -5 l-7 5 l2 -8 l-6 -5 l8 -1z"/><path d="M62 30 l3 6 l7 1 l-5 4 l2 7 l-7 -4 l-6 4 l2 -7 l-5 -4 l7 -1z"/></g>
 </svg>`;

 root.innerHTML=`<div class="pp-stage" data-screen="front" data-input="mouse" data-anim="idle" data-mood="play">
  <div class="pp-bg" aria-hidden="true"></div>
  <div class="pp-rays" aria-hidden="true"></div>
  <div class="pp-confetti" aria-hidden="true">${Array.from({length:24},(_,i)=>`<i style="--x:${(i*37)%100};--d:${(i*7)%10};--c:${['#ffcf3a','#ff5a8a','#5fd6c8','#c8f544','#6fb6ff','#fff'][i%6]}"></i>`).join('')}</div>
  <header class="pp-top">
   <div class="pp-logo">Pass Party</div>
   <div class="pp-hud" hidden><span class="pp-hud-name"></span><span class="pp-hud-hearts"></span><span class="pp-hud-score"><small>Score</small><b>0</b></span><span class="pp-hud-best"><small>Best</small><b>0</b></span></div>
   <div class="pp-top-right"><button type="button" class="pp-btn pp-pill pp-home" data-pp="home"><span aria-hidden="true">‹</span> Home</button><button type="button" class="pp-btn pp-pill pp-pause-btn" data-pp="pause" aria-label="Menu">II</button></div>
  </header>
  <div class="pp-hero-wrap">${HERO}<div class="pp-plus" aria-hidden="true"></div></div>
  <section class="pp-panel pp-front" data-for="front">
   <h1 class="pp-title">Pass Party</h1>
   <p class="pp-sub">Quick ball challenges, faster and faster. Beat the high score, then pass the ball!</p>
   <button type="button" class="pp-btn pp-pill pp-big pp-go" data-pp="start"><span class="pp-play-ic" aria-hidden="true">▶</span> Play</button>
  </section>
  <aside class="pp-scores" data-for="front"><h3>High scores</h3><ol class="pp-board pp-board-front"></ol></aside>
  <section class="pp-panel pp-initials" data-for="initials" hidden>
   <p class="pp-kicker">Who's up?</p>
   <div class="pp-letters"><b data-slot="0">A</b><b data-slot="1">A</b></div>
   <p class="pp-sub pp-initials-tip"></p>
   <button type="button" class="pp-btn pp-pill pp-big pp-go" data-pp="ready">Let's go!</button>
  </section>
  <div class="pp-scene" aria-hidden="true"></div>
  <section class="pp-panel pp-play" data-for="play" hidden>
   <div class="pp-word"></div>
   <div class="pp-pad" hidden></div>
   <button type="button" class="pp-btn pp-pill pp-do" data-pp="do" hidden></button>
   <div class="pp-timer"><i></i><b class="pp-fuse-spark"></b></div>
   <p class="pp-result" aria-live="assertive"></p>
  </section>
  <div class="pp-speed" aria-hidden="true"><b>Speed up!</b><span></span></div>
  <section class="pp-panel pp-over" data-for="over" hidden>
   <p class="pp-kicker pp-over-kicker">Game over</p>
   <h2 class="pp-over-score"></h2>
   <p class="pp-sub pp-over-stats"></p>
   <ol class="pp-board pp-board-over"></ol>
   <div class="pp-over-actions"><button type="button" class="pp-btn pp-pill pp-big pp-go pp-menu-item" data-pp="next">Next player</button><button type="button" class="pp-btn pp-pill pp-big pp-menu-item" data-pp="home">Home</button></div>
  </section>
  <div class="pp-wipe" aria-hidden="true"><i></i><i></i><i></i><i></i><i></i></div>
  <nav class="pp-keys" aria-label="Ball controls"></nav>
  <div class="pp-flash" aria-hidden="true"></div>
 </div>`;
 const $=s=>root.querySelector(s);
 const stage=$('.pp-stage');

 // ---------- high scores, kept on this device ----------
 const KEY='ballz-pass-party-v2';
 let board=[],lastInitials='AA';
 try{const v=JSON.parse(localStorage.getItem(KEY)||'{}');board=Core.cleanBoard(v.board);lastInitials=Core.cleanInitials(v.last)||'AA';}catch{}
 const save=()=>{try{localStorage.setItem(KEY,JSON.stringify({board,last:lastInitials}));}catch{}};

 // ---------- state ----------
 let active=false,ballReady=false,raf=0,paused=false,timers=[];
 let screen='front',screenAt=now(),player=null,letters=lastInitials.padEnd(Core.INITIALS,'A').split(''),slot=0,lastPlace=0;
 let ch=null,chId='',chEnds=0,chTotal=1,chOver=false,lastChallenge='',live=false,menuFocus=0,blueTaps=[];
 const later=(fn,ms)=>{const id=setTimeout(()=>{timers=timers.filter(x=>x!==id);if(active&&!paused)fn();},ms);timers.push(id);return id;};
 const clearTimers=()=>{for(const id of timers)clearTimeout(id);timers=[];};
 const level=()=>player?Math.floor(player.score/SPEED_EVERY):0;

 // ---------- sound ----------
 const audio={ctx:null};
 function ensureAudio(){
  try{if(audio.ctx){if(audio.ctx.state==='suspended')audio.ctx.resume?.().catch(()=>{});return audio.ctx;}
   const AC=window.AudioContext||window.webkitAudioContext;if(!AC)return null;
   const c=new AC();audio.ctx=c;audio.master=c.createGain();audio.master.gain.value=.8;audio.master.connect(c.destination);
   const len=c.sampleRate,buf=c.createBuffer(1,len,c.sampleRate),d=buf.getChannelData(0);for(let i=0;i<len;i++)d[i]=Math.random()*2-1;audio.noise=buf;return c;}catch{return null;}
 }
 const muted=()=>!!window.BallZMasterSound?.muted;
 function tone(f,at,dur,{type='sine',gain=.15,slide=0}={}){const c=audio.ctx;if(!c||muted())return;const o=c.createOscillator(),g=c.createGain();o.type=type;o.frequency.setValueAtTime(f,at);if(slide)o.frequency.exponentialRampToValueAtTime(Math.max(20,f*slide),at+dur);g.gain.setValueAtTime(0,at);g.gain.linearRampToValueAtTime(gain,at+.005);g.gain.exponentialRampToValueAtTime(.0005,at+dur);o.connect(g).connect(audio.master);o.start(at);o.stop(at+dur+.05);}
 function noise(at,dur,{freq=800,gain=.3,slide=.2}={}){const c=audio.ctx;if(!c||muted())return;const s=c.createBufferSource();s.buffer=audio.noise;const f=c.createBiquadFilter();f.type='lowpass';f.frequency.setValueAtTime(freq,at);f.frequency.exponentialRampToValueAtTime(Math.max(40,freq*slide),at+dur);const g=c.createGain();g.gain.setValueAtTime(gain,at);g.gain.exponentialRampToValueAtTime(.0005,at+dur);s.connect(f).connect(g).connect(audio.master);s.start(at);s.stop(at+dur+.05);}
 const n2f=n=>440*2**((n-69)/12);
 const SFX={
  blip(up=true){const t=audio.ctx.currentTime;tone(up?740:587,t,.1,{type:'triangle',gain:.12});},
  wipe(){const t=audio.ctx.currentTime;noise(t,.35,{freq:3000,gain:.12,slide:.15});tone(400,t,.3,{type:'triangle',gain:.06,slide:2.5});},
  win(){const t=audio.ctx.currentTime;[72,76,79,84].forEach((n,i)=>tone(n2f(n),t+i*.055,.22,{type:'square',gain:.06}));},
  miss(){const t=audio.ctx.currentTime;[67,66,65,62].forEach((n,i)=>tone(n2f(n),t+i*.16,i===3?.6:.18,{type:'sawtooth',gain:.06,slide:i===3?.8:1}));},
  speed(){const t=audio.ctx.currentTime;[60,64,67,72,76,79,84,88].forEach((n,i)=>tone(n2f(n),t+i*.045,.15,{type:'square',gain:.05}));},
  over(){const t=audio.ctx.currentTime;[72,67,64,60].forEach((n,i)=>tone(n2f(n),t+i*.22,.4,{type:'triangle',gain:.1}));},
  fanfare(){const t=audio.ctx.currentTime;[60,64,67,72,76,79,84].forEach((n,i)=>{tone(n2f(n),t+i*.09,.6,{type:'triangle',gain:.1});});},
  beat(k){const t=audio.ctx.currentTime;if(k%2===0){tone(120,t,.12,{type:'sine',gain:.22,slide:.4});}else noise(t,.05,{freq:6000,gain:.05,slide:.9});}
 };
 const sfx=(n,...a)=>{if(!ensureAudio()||muted())return;try{SFX[n]?.(...a);}catch{}};
 // A little beat under each challenge, quicker at every speed level.
 let beatAt=0,beatK=0;
 const bpm=()=>Math.min(200,108+level()*14);

 // ---------- Ryan ----------
 const normalize=w=>String(w||'').trim().replace(/\s+/g,' ').replace(/[.!?]+$/,'').toLowerCase().replace(/[’‘]/g,"'");
 const recorded=w=>!!window.BallZVoicePack?.[normalize(w)];
 let voiceOn=true;
 function say(words,priority=2){if(!voiceOn||!active||!recorded(words))return false;try{return !!window.BallZVoice?.speak?.(words,{channel:'pass-party',priority,replace:true,maxAge:2200,valid:()=>active});}catch{return false;}}

 // ---------- the buddy ----------
 function buddy(anim,mood='play'){stage.dataset.anim=anim;stage.dataset.mood=mood;const h=$('.pp-hero-wrap');h.classList.remove('pp-kick');void h.offsetWidth;h.classList.add('pp-kick');}
 function plus(text,kind='win'){const el=$('.pp-plus');el.textContent=text;el.dataset.kind=kind;el.classList.remove('pp-plus-on');void el.offsetWidth;el.classList.add('pp-plus-on');}
 // Each challenge plays on its own little stage; the buddy hosts the rest.
 function setScene(id,target=''){const el=$('.pp-scene');stage.dataset.scene=id||'';el.dataset.target=target;el.innerHTML=id&&Scenes?Scenes.scene(id):'';}
 function wipe(){const w=$('.pp-wipe');w.classList.remove('pp-wipe-on');void w.offsetWidth;w.classList.add('pp-wipe-on');sfx('wipe');}

 // ---------- screens ----------
 function show(next){
  screen=next;screenAt=now();stage.dataset.screen=next;
  for(const el of root.querySelectorAll('[data-for]'))el.hidden=el.dataset.for!==next;
  if(next==='over'){menuFocus=0;focusMenu(0);}
  paintHud();paintKeys();
 }
 // The home page's ball key: what each tap, toss and shake does right now.
 function paintKeys(){
  stage.dataset.input=ballReady?'ball':'mouse';
  const k=(c,label,how)=>`<span>${KEYDOT(c)}<b>${label}</b><em data-c="${c}">${how}</em></span>`;
  let rows=[];
  if(ballReady){
   if(screen==='front')rows=[k('green','Play','Tap green'),k('toss','Home','Toss')];
   else if(screen==='initials')rows=[k('blue','Letter back','Tap blue'),k('red','Letter on','Tap red'),k('green','Next letter','Tap green'),k('toss','Back','Toss')];
   else if(screen==='play')rows=live?[]:[k('blue','Menu','Tap blue twice')];
   else if(screen==='over')rows=[k('blue','Left','Tap blue'),k('red','Right','Tap red'),k('green','Choose','Tap green'),k('toss','Back','Toss')];
  }else{
   if(screen==='front')rows=[k('key','Play','Enter')];
   else if(screen==='initials')rows=[k('key','Initials','Type'),k('key','Go','Enter')];
   else if(screen==='play')rows=[k('key','Menu','Esc')];
   else if(screen==='over')rows=[k('key','Move','Arrows'),k('key','Choose','Enter')];
  }
  const el=$('.pp-keys');el.innerHTML=rows.join('');el.hidden=!rows.length||!!overlayOpen();
 }
 function paintHud(){
  const on=screen==='play'&&!!player;$('.pp-hud').hidden=!on;$('.pp-logo').hidden=on;if(!on)return;
  $('.pp-hud-name').textContent=player.initials;$('.pp-hud-hearts').innerHTML=heartsHTML(player.hearts);
  $('.pp-hud-score b').textContent=String(player.score);$('.pp-hud-best b').textContent=String(Math.max(Core.top(board),player.score));
 }
 function boardHTML(highlight=0){
  if(!board.length)return '<li class="pp-empty">No scores yet. Be the first!</li>';
  return board.map((e,i)=>`<li class="${i+1===highlight?'pp-new':''}" data-place="${i+1}"><span>${i+1}</span><b>${esc(e.initials)}</b><em>${e.score}</em></li>`).join('');
 }
 function paintLetters(){root.querySelectorAll('.pp-letters b').forEach((b,i)=>{b.textContent=letters[i];b.classList.toggle('pp-focus',i===slot);});
  $('.pp-initials-tip').textContent=ballReady?'Pick your two letters':'Type your two letters';}

 // ---------- flow ----------
 function goFront(){setScene('');paused=false;closeOverlays();clearTimers();ch=null;live=false;player=null;$('.pp-board-front').innerHTML=boardHTML();stage.style.setProperty('--accent','#c8f544');buddy('idle');show('front');}
 function toInitials(){clearTimers();slot=0;letters=lastInitials.padEnd(Core.INITIALS,'A').split('');paintLetters();stage.style.setProperty('--accent','#c8f544');buddy('wave');show('initials');}
 function stepLetter(dir){letters[slot]=Core.stepLetter(letters[slot],dir);paintLetters();sfx('blip',dir>0);}
 function typeLetter(c){letters[slot]=c;if(slot<Core.INITIALS-1)slot++;paintLetters();sfx('blip',true);}
 function nextSlot(){if(slot<Core.INITIALS-1){slot++;paintLetters();sfx('blip',true);}else startRun();}
 function startRun(){
  if(screen!=='initials')return;
  lastInitials=letters.join('');save();
  player=Core.makePlayer(lastInitials);lastChallenge='';sfx('fanfare');
  show('play');$('.pp-word').textContent='Get ready!';$('.pp-word').dataset.color='';$('.pp-timer i').style.transform='scaleX(1)';$('.pp-pad').hidden=true;$('.pp-do').hidden=true;$('.pp-result').textContent='';
  setScene('');buddy('ready');say('Get ready',2);live=false;paintKeys();
  later(nextChallenge,1600);
 }
 function nextChallenge(){
  if(!player||screen!=='play')return;
  chId=Core.pick(lastChallenge);lastChallenge=chId;
  const g=Core.game(chId);ch=Core.reader(chId);chOver=false;live=true;
  chTotal=Core.timeFor(chId,player.score);chEnds=now()+chTotal+.55;
  stage.style.setProperty('--accent',LOOK[chId]);stage.dataset.color=g.color||'';
  wipe();
  const word=$('.pp-word');word.textContent=g.word;word.dataset.color=g.color||'';word.classList.remove('pp-pop');void word.offsetWidth;word.classList.add('pp-pop');
  $('.pp-result').textContent='';$('.pp-result').dataset.kind='';
  const pad=$('.pp-pad');pad.hidden=!g.color;
  if(g.color)pad.innerHTML=['blue','green','red'].map(c=>`<button type="button" class="pp-btn pp-color" data-color="${c}" aria-label="${c}"></button>`).join('');
  const doBtn=$('.pp-do');doBtn.hidden=ballReady||!!g.color||chId==='freeze';doBtn.textContent=g.word.replace('!','')+(g.keys&&g.keys!=='wait'?' · '+g.keys:'');
  setScene(g.color?'color':chId,g.color||'');buddy(g.color?'color':chId,'play');
  paintHud();paintKeys();beatAt=now();beatK=0;
  say(g.voice,3);
 }
 function settle(){
  if(!ch||chOver)return;chOver=true;live=false;
  const p=player,res=$('.pp-result');
  if(ch.ok){
   const before=level();Core.record(p,ch);
   res.textContent=Core.statOf(ch)||'Nice!';res.dataset.kind='win';
   buddy(stage.dataset.anim,'win');plus('+1');flash('win');sfx('win');paintHud();
   if(level()>before){later(speedUp,700);return;}
   say('Nice!',1);
   later(()=>{if(screen==='play')nextChallenge();},Math.max(550,950-level()*70));
  }else{
   res.textContent=ch.reason==='hard'?'Too hard! '+ch.peakG.toFixed(1)+' g':ch.reason==='moved'?'You moved!':'Too slow!';res.dataset.kind='miss';
   buddy(stage.dataset.anim,'fail');plus('−1 ♥','miss');flash('miss');sfx('miss');say('Oh no!',3);
   const out=Core.hurt(p);paintHud();
   later(()=>{if(out)gameOver();else if(screen==='play')nextChallenge();},1700);
  }
  paintKeys();
 }
 function speedUp(){
  if(screen!=='play')return;
  const el=$('.pp-speed');el.querySelector('span').textContent='';$('.pp-do').hidden=true;$('.pp-pad').hidden=true;const w=$('.pp-word');w.textContent='Level '+(level()+1);w.dataset.color='';$('.pp-result').textContent='';el.classList.remove('pp-speed-on');void el.offsetWidth;el.classList.add('pp-speed-on');
  stage.style.setProperty('--accent','#c8f544');setScene('');buddy('run');sfx('speed');say('Faster',3);
  later(()=>{if(screen==='play')nextChallenge();},1600);
 }
 function gameOver(){
  live=false;ch=null;clearTimers();setScene('');
  const p=player;lastPlace=p.score>0?Core.addScore(board,p.initials,p.score):0;save();
  $('.pp-over-kicker').textContent=lastPlace===1?'New high score!':lastPlace?'You made the board!':'Game over';
  $('.pp-over-score').innerHTML=`<span>${esc(p.initials)}</span> ${p.score}`;
  const bits=[];if(p.bestAir)bits.push('Best toss '+p.bestAir.toFixed(2)+' s');if(p.bestRPM)bits.push('Best spin '+Math.round(p.bestRPM)+' RPM');
  $('.pp-over-stats').textContent=bits.join(' · ');
  $('.pp-board-over').innerHTML=boardHTML(lastPlace);
  stage.style.setProperty('--accent','#c8f544');
  if(lastPlace===1){buddy('party','win');sfx('fanfare');say('We have a Pass Party champion!',3);}
  else{buddy('idle',lastPlace?'win':'fail');sfx('over');say("You're out!",3);}
  show('over');
  later(()=>{if(screen==='over')say('Pass the ball',2);},2600);
 }

 // ---------- feedback ----------
 function flash(kind){const f=$('.pp-flash');f.dataset.kind=kind;f.classList.remove('pp-flash-on');void f.offsetWidth;f.classList.add('pp-flash-on');}

 // ---------- menus ----------
 function menuItems(){const o=overlayOpen();if(o)return [...o.querySelectorAll('.pp-menu-item')];if(screen==='over')return [...$('.pp-over').querySelectorAll('.pp-menu-item')];return [];}
 function focusMenu(i){const list=menuItems();if(!list.length)return;menuFocus=(i+list.length)%list.length;list.forEach((b,k)=>b.classList.toggle('pp-focus',k===menuFocus));}
 let pauseMenu=null;
 const overlayOpen=()=>pauseMenu?.open?pauseMenu.el:null;
 function openPause(){
  if(overlayOpen()||screen!=='play')return;
  paused=true;
  pauseMenu??=window.BallZPauseMenu?.create({owner:'pass-party',game:'Pass Party',host:stage,ready:()=>ballReady,onBack:()=>resume()});
  pauseMenu?.show({title:'Paused',actions:[
   {id:'resume',label:'Keep playing',sub:'Back to the challenges',primary:true,run:()=>resume()},
   {id:'end',label:'End this game',sub:'Save the score',run:()=>{closeOverlays();paused=false;gameOver();}},
   {id:'home',label:'Leave',sub:'Back to BallZ',run:goHome}
  ]});
  sfx('blip',false);paintKeys();
 }
 function resume(){
  closeOverlays();paused=false;paintKeys();
  if(screen!=='play'||!player)return;
  // a paused challenge starts over fresh; anything that was waiting moves on
  if(ch&&!chOver){chEnds=now()+chTotal+.3;ch=Core.reader(chId);live=true;}
  else if(player.out)gameOver();else later(nextChallenge,700);
 }
 function closeOverlays(){pauseMenu?.hide();}
 function goHome(){closeOverlays();paused=false;clearTimers();if(typeof window.showPage==='function')window.showPage('home');else location.hash='#home';}

 // ---------- mouse and keys ----------
 root.addEventListener('click',e=>{
  ensureAudio();
  const col=e.target.closest('[data-color]');if(col){colorTap({blue:'left',red:'right',green:'select'}[col.dataset.color]);return;}
  const box=e.target.closest('[data-slot]');if(box&&screen==='initials'){slot=Number(box.dataset.slot);stepLetter(1);return;}
  const b=e.target.closest('[data-pp]');if(!b)return;const a=b.dataset.pp;
  if(a==='home')goHome();else if(a==='pause')openPause();else if(a==='start'||a==='next')toInitials();else if(a==='ready')startRun();else if(a==='do')keyMove();
 });
 // Without a ball, a key or button stands in for the move.
 function keyMove(){if(screen!=='play'||!ch||ch.done||!live||Core.game(chId).color||chId==='freeze')return;ch.done=true;ch.ok=true;settle();}
 function colorTap(action){if(screen!=='play'||!ch||ch.done||!live)return;if(Core.tap(ch,action))settle();}
 const KEYMOVE={s:'spin',' ':'toss',k:'shake',enter:'slap'};
 window.addEventListener('keydown',e=>{
  if(!active||e.defaultPrevented||e.altKey||e.ctrlKey||e.metaKey)return;
  if(overlayOpen()){pauseMenu.keydown(e);return;}
  const k=e.key.toLowerCase();ensureAudio();
  if(k==='escape'){e.preventDefault();if(screen==='play')openPause();else if(screen==='front')goHome();else goFront();return;}
  const arrow={arrowleft:'left',arrowright:'right',arrowdown:'select',arrowup:'select'}[k];
  if(screen==='initials'){
   if(/^[a-z]$/.test(k)){e.preventDefault();typeLetter(k.toUpperCase());return;}
   if(k==='backspace'){e.preventDefault();slot=Math.max(0,slot-1);paintLetters();return;}
   if(k==='arrowleft'||k==='arrowright'){e.preventDefault();slot=Math.max(0,Math.min(Core.INITIALS-1,slot+(k==='arrowright'?1:-1)));paintLetters();return;}
   if(k==='arrowup'||k==='arrowdown'){e.preventDefault();stepLetter(k==='arrowup'?1:-1);return;}
   if(k==='enter'||k===' '){e.preventDefault();startRun();}
   return;
  }
  if(screen==='play'){
   if(arrow){e.preventDefault();colorTap(arrow);return;}
   const id=KEYMOVE[k];if(id){e.preventDefault();if(e.repeat)return;if(id===chId||(id==='toss'&&chId==='soft'))keyMove();}
   return;
  }
  if(screen==='over'){if(arrow==='left'||arrow==='right'){e.preventDefault();focusMenu(menuFocus+(arrow==='right'?1:-1));}else if(k==='enter'||k===' '){if(e.target?.closest?.('button'))return;e.preventDefault();menuItems()[menuFocus]?.click();}return;}
  if(screen==='front'&&(k==='enter'||k===' ')){if(e.target?.closest?.('button'))return;e.preventDefault();toInitials();}
 });

 // ---------- Ball2 ----------
 const Menu=window.BallZMenuMotion,Net=window.BallZInternet;
 const nav=Menu?.ButtonNavigation&&Net?.MotionInput&&typeof ImpactDetector!=='undefined'&&typeof ShakeDetector!=='undefined'?new Menu.ButtonNavigation(new Net.MotionInput({Impact:ImpactDetector,Shake:ShakeDetector}),ShakeDetector,{tossChoice:true}):null;
 let navOn=false,navQuietUntil=0;
 function navSample(a,g,dt,up){
  if(!nav)return;
  if(!navOn){navOn=true;nav.setGameplayPause?.(false);nav.start();}
  nav.push(a,g,dt,up);
  const {action}=nav.frame();if(!action)return;
  if(action==='fault'){nav.start();return;}
  if(now()<navQuietUntil)return;
  navAction(action);
 }
 function navAction(action){
  if(pauseMenu?.open){pauseMenu.action(action,'ball');return;}
  if(screen==='play'){if(live){if(action!=='back')colorTap(action);}else if(action==='left')doubleBlue();return;}
  if(screen==='front'){if(action==='select')toInitials();else if(action==='back')goHome();navQuietUntil=now()+.35;return;}
  if(screen==='initials'){if(action==='right')stepLetter(1);else if(action==='left')stepLetter(-1);else if(action==='select')nextSlot();else if(action==='back')goFront();navQuietUntil=now()+.3;return;}
  if(screen==='over'){if(action==='left'||action==='right'){sfx('blip',action==='right');focusMenu(menuFocus+(action==='right'?1:-1));}else if(action==='select')menuItems()[menuFocus]?.click();else if(action==='back')goFront();navQuietUntil=now()+.35;}
 }
 // Two blue taps close together open the menu between challenges.
 function doubleBlue(){const t=now();blueTaps=blueTaps.filter(x=>t-x<.9);blueTaps.push(t);if(blueTaps.length>=2){blueTaps=[];openPause();}}

 // ---------- frame loop ----------
 function frame(){
  raf=0;if(!active||document.hidden)return;
  const t=now();
  if(!paused&&screen==='play'&&ch&&!chOver){
   const left=Math.max(0,chEnds-t),k=Math.min(1,left/chTotal);
   $('.pp-timer i').style.transform='scaleX('+k.toFixed(3)+')';$('.pp-fuse-spark').style.left=(k*100).toFixed(2)+'%';
   stage.classList.toggle('pp-hurry',left<1.1);
   if(ch.done)settle();else if(left<=0){Core.timeout(ch);settle();}
   if(t-beatAt>=60/bpm()){beatAt=t;sfx('beat',beatK++);}
  }else stage.classList.remove('pp-hurry');
  raf=requestAnimationFrame(frame);
 }
 function startLoop(){if(!raf&&active&&!document.hidden)raf=requestAnimationFrame(frame);}
 document.addEventListener('visibilitychange',()=>{if(document.hidden){if(raf)cancelAnimationFrame(raf);raf=0;if(active&&screen==='play')openPause();}else startLoop();});

 $('.pp-board-front').innerHTML=boardHTML();
 window.BallZPassParty={
  enter(){active=true;paused=false;closeOverlays();clearTimers();ensureAudio();goFront();startLoop();setTimeout(()=>{if(active&&screen==='front')say('Welcome to Pass Party!',2);},600);},
  leave(){active=false;paused=false;clearTimers();closeOverlays();nav?.stop();navOn=false;if(raf)cancelAnimationFrame(raf);raf=0;try{window.BallZVoice?.stop?.('pass-party');}catch{}},
  suspend(){if(screen==='play')openPause();},
  phase(ready){ballReady=!!ready;paintKeys();if(!ready){nav?.stop();navOn=false;}},
  checkpoint(){save();},
  sample(a,g,dt,q){
   if(!active||!Array.isArray(a)||!Array.isArray(g))return;
   if(!ballReady){ballReady=true;paintKeys();paintLetters();}
   if(!paused&&screen==='play'&&ch&&!ch.done&&live&&!Core.game(chId).color)Core.push(ch,a,g,dt);
   let up=[0,1,0];try{if(typeof invRotate==='function')up=invRotate([0,1,0]);}catch{}
   navSample(a,g,dt,up);
  },
  mute(on){voiceOn=!on;},
  _debug:{get screen(){return screen;},get player(){return player;},get board(){return board;},get ch(){return ch;},get chId(){return chId;},get letters(){return letters.join('');},
   toInitials,typeLetter,stepLetter,nextSlot,startRun,nextChallenge,keyMove,colorTap,settle,gameOver,speedUp,navAction,buddy,
   force(id){if(screen!=='play')return;const orig=Core.pick;Core.pick=()=>{Core.pick=orig;return id;};clearTimers();nextChallenge();}}
 };
})();

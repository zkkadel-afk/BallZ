/* Music Lab: Rhythm Rescue. Notes fly down three colored lanes; tap the
   matching part of the ball (blue side, green stripe, red side) when a
   note reaches the line to rescue the song. Tip Ball2 like a steering
   wheel to spin the jukebox, shake to choose. Mouse, finger and keyboard
   work too. Only the right color on time is scored: a wrong or extra hit
   never costs anything.
   Songs and timing live in rhythm-songs.js and rhythm-core.js, the synth
   band in rhythm-audio.js; this file is screens, input and drawing. */
(function(){
 'use strict';
 const Songs=window.BallZRhythmSongs,Core=window.BallZRhythmCore,AudioKit=window.BallZRhythmAudio;
 const root=document.getElementById('music');
 if(!root||!Songs||!Core||!AudioKit||root.dataset.ready==='true')return;
 root.dataset.ready='true';
 const {LEVELS,LEVEL_ORDER,clamp}=Core,SONGS=Songs.SONGS;
 const now=()=>performance.now()/1000;
 const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 const GROUP={kids:"Kids' song",holiday:'Holiday',everyone:'Everyone knows it'};
 const ICON={
  star:'<path d="M50 6l12.6 27.4 29.9 3.3-22.3 20.2 6.3 29.5L50 71.5 23.5 86.4l6.3-29.5L7.5 36.7l29.9-3.3z" fill="#fff6c8" stroke="#7a5200" stroke-width="5" stroke-linejoin="round"/>',
  heart:'<path d="M50 88S10 62 10 36c0-14 10-24 22-24 9 0 15 5 18 12 3-7 9-12 18-12 12 0 22 10 22 24 0 26-40 52-40 52z" fill="#fff0f6" stroke="#8a1d55" stroke-width="5" stroke-linejoin="round"/>',
  wave:'<path d="M8 62q10-14 21 0t21 0 21 0 21 0" fill="none" stroke="#fff" stroke-width="8" stroke-linecap="round"/><path d="M26 50h48l-8 12H34z" fill="#fff" stroke="#0b3c5a" stroke-width="4" stroke-linejoin="round"/><path d="M50 18v30M50 18l18 24H50" fill="#fff" stroke="#0b3c5a" stroke-width="4" stroke-linejoin="round"/>',
  barn:'<path d="M14 46L50 16l36 30v40H14z" fill="#fff" stroke="#3c2a0a" stroke-width="5" stroke-linejoin="round"/><path d="M38 86V60h24v26M38 60l24 26M62 60L38 86" fill="none" stroke="#3c2a0a" stroke-width="4"/>',
  bridge:'<path d="M6 70h88M14 70V48M86 70V48M6 48q44-34 88 0" fill="none" stroke="#fff" stroke-width="8" stroke-linecap="round"/><path d="M30 70V40M50 70V32M70 70V40" stroke="#fff" stroke-width="5"/>',
  bun:'<ellipse cx="50" cy="56" rx="38" ry="28" fill="#fff3e0" stroke="#6b3a10" stroke-width="5"/><path d="M50 30v52M14 56h72" stroke="#6b3a10" stroke-width="7" stroke-linecap="round"/>',
  bell:'<path d="M50 12c-16 0-26 14-26 32v18l-10 12h72L76 62V44c0-18-10-32-26-32z" fill="#fff" stroke="#4a3500" stroke-width="5" stroke-linejoin="round"/><circle cx="50" cy="82" r="8" fill="#fff" stroke="#4a3500" stroke-width="5"/>',
  tree:'<path d="M50 8L24 42h12L18 64h16L14 84h72L66 64h16L64 42h12z" fill="#fff" stroke="#0e4a24" stroke-width="5" stroke-linejoin="round"/><circle cx="50" cy="8" r="6" fill="#ffd24a"/>',
  sun:'<circle cx="50" cy="50" r="20" fill="#fff" stroke="#7a5200" stroke-width="5"/><path d="M50 8v14M50 78v14M8 50h14M78 50h14M20 20l10 10M70 70l10 10M80 20L70 30M30 70L20 80" stroke="#fff" stroke-width="7" stroke-linecap="round"/>',
  piano:'<rect x="10" y="24" width="80" height="54" rx="6" fill="#fff" stroke="#1a2350" stroke-width="5"/><path d="M26 24v54M42 24v54M58 24v54M74 24v54" stroke="#1a2350" stroke-width="3"/><path d="M21 24h10v32H21zM37 24h10v32H37zM53 24h10v32H53zM69 24h10v32H69z" fill="#1a2350"/>',
  skirt:'<path d="M36 18h28l4 18 20 46H12l20-46z" fill="#fff" stroke="#7a1446" stroke-width="5" stroke-linejoin="round"/><path d="M24 64q6 10 13 0t13 0 13 0 13 0" fill="none" stroke="#7a1446" stroke-width="4"/>',
  mountain:'<path d="M6 84L36 30l14 20 12-18 32 52z" fill="#fff" stroke="#3a1a6b" stroke-width="5" stroke-linejoin="round"/><path d="M36 30l-8 16 8-4 6 6z" fill="#3a1a6b"/>',
  trumpet:'<path d="M10 44h42l30-20v52L52 56H10z" fill="#fff" stroke="#6b4300" stroke-width="5" stroke-linejoin="round"/><path d="M24 44v-10M34 44v-10M44 44v-10" stroke="#6b4300" stroke-width="5" stroke-linecap="round"/>',
  arrow:'<circle cx="62" cy="40" r="24" fill="#fff" stroke="#0b4a5a" stroke-width="5"/><circle cx="62" cy="40" r="12" fill="none" stroke="#0b4a5a" stroke-width="5"/><path d="M12 88L60 42M12 88l4-16M12 88l16-4" stroke="#0b4a5a" stroke-width="6" stroke-linecap="round"/>',
  hat:'<path d="M30 70V28h40v42" fill="#fff" stroke="#3a2a00" stroke-width="5"/><path d="M14 72h72" stroke="#3a2a00" stroke-width="9" stroke-linecap="round"/><path d="M30 58h40" stroke="#ff6fb5" stroke-width="8"/>'
 };
 const svg=k=>'<svg viewBox="0 0 100 100" aria-hidden="true">'+(ICON[k]||ICON.star)+'</svg>';
 const STAR_SVG='<svg viewBox="0 0 100 100"><path d="M50 6l12.6 27.4 29.9 3.3-22.3 20.2 6.3 29.5L50 71.5 23.5 86.4l6.3-29.5L7.5 36.7l29.9-3.3z" fill="#ffd24a" stroke="#8a5a00" stroke-width="5" stroke-linejoin="round"/></svg>';
 // The three moves, left to right, the same taps as every BallZ menu.
 const PADS=[
  {color:'blue',keys:'← or A',say:'Blue: tap the blue side of the ball'},
  {color:'green',keys:'↓ or Space',say:'Green: tap the green stripe'},
  {color:'red',keys:'→ or D',say:'Red: tap the red side of the ball'}
 ];
 const LANE={blue:-1,green:0,red:1},HUE={blue:'#3fa9ff',green:'#3dfc84',red:'#ff4d5e'};
 const KEYS={ArrowLeft:'blue',a:'blue',j:'blue',ArrowDown:'green',ArrowUp:'green',s:'green',k:'green',' ':'green',Enter:'green',ArrowRight:'red',d:'red',l:'red'};
 const LEVEL_LOOK={easy:{color:'#ffd24a',pips:1,speed:'1.6s',gap:'.8s',note:'Slow and steady'},medium:{color:'#ffd24a',pips:2,speed:'1.1s',gap:'.45s',note:'More notes'},hard:{color:'#ffd24a',pips:3,speed:'.7s',gap:'.2s',note:'Fast and full'}};

 // Band Rescue: each song starts broken. Right moves fill the next band
 // member's meter; when it fills, that part plays again for the rest of the
 // song. A big slap on the right color fills twice as much. Wrong moves
 // play nothing and cost nothing, and nobody ever leaves the band.
 const BIG_SLAP=4.5;
 const BAND=[
  {id:'drums',name:'Drums',say:'The drums are back!',icon:'<svg viewBox="0 0 48 48"><ellipse cx="24" cy="18" rx="16" ry="6" fill="#ffd24a"/><path d="M8 18v14c0 3.3 7.2 6 16 6s16-2.7 16-6V18c0 3.3-7.2 6-16 6S8 21.3 8 18z" fill="#ff4d5e"/><path d="M6 6l14 10M42 6L28 16" stroke="#fff" stroke-width="3" stroke-linecap="round"/></svg>'},
  {id:'bass',name:'Bass',say:'The bass is back!',icon:'<svg viewBox="0 0 48 48"><path d="M30 6l8 8-12 12" stroke="#fff" stroke-width="3" stroke-linecap="round" fill="none"/><path d="M26 22c-6-3-14 1-16 8s3 13 10 11 9-8 6-14" fill="#3fa9ff"/><circle cx="19" cy="31" r="3" fill="#0b0a18"/></svg>'},
  {id:'keys',name:'Keys',say:'The keys are back!',icon:'<svg viewBox="0 0 48 48"><rect x="5" y="14" width="38" height="22" rx="3" fill="#fff"/><path d="M13 14v22M21 14v22M29 14v22M37 14v22" stroke="#0b0a18" stroke-width="1.5"/><path d="M10 14h5v12h-5zM18 14h5v12h-5zM26 14h5v12h-5zM34 14h5v12h-5z" fill="#c792ff"/></svg>'}];
 root.innerHTML=`<div class="rr-stage" data-screen="pick">
  <canvas class="rr-canvas" aria-hidden="true"></canvas>
  <header class="rr-top">
   <button type="button" class="rr-btn" data-rr="home"><span aria-hidden="true">‹</span> Home</button>
   <h1 class="rr-brand"><span class="rr-logo" aria-hidden="true">Ball<i>Z</i></span><span class="rr-sep" aria-hidden="true"></span><small>Music Lab</small><b>Rhythm Rescue</b></h1>
   <div class="rr-top-right"></div>
  </header>
  <section class="rr-screen rr-pick" aria-label="Pick a song">
   <div class="rr-wheel" role="listbox" aria-label="Songs"></div>
   <div class="rr-song" aria-live="polite"><h2 class="rr-song-title"></h2><span class="rr-tag"></span><div class="rr-best"></div></div>
   <button type="button" class="rr-arrow rr-left" data-rr="prev" aria-label="Previous song">Previous</button>
   <button type="button" class="rr-arrow rr-right" data-rr="next" aria-label="Next song">Next</button>
  </section>
  <section class="rr-screen rr-level-screen" aria-label="Pick how hard" hidden>
   <h2 class="rr-heading"><span class="rr-heading-disc"></span><span class="rr-level-song"></span></h2>
   <div class="rr-levels" role="radiogroup" aria-label="How hard">${LEVEL_ORDER.map(id=>{const L=LEVEL_LOOK[id];return `<button type="button" class="rr-level" role="radio" data-level="${id}" style="--lv:${L.color}"><span class="rr-pips" aria-hidden="true">${Array.from({length:L.pips},(_,i)=>`<span style="--i:${i};--speed:${L.speed};--gap:${L.gap}"></span>`).join('')}</span><b>${LEVELS[id].name}</b><small>${L.note}</small><span class="rr-mini-stars" data-best="${id}"></span></button>`;}).join('')}</div>
   <button type="button" class="rr-btn rr-back" data-rr="songs"><span aria-hidden="true">‹</span> Songs</button>
  </section>
  <section class="rr-hud" aria-label="Song" hidden>
   <div class="rr-score"><small>Score</small><span class="rr-score-n">0</span></div>
   <div class="rr-progress" aria-hidden="true"><i></i></div>
   <div class="rr-combo"><small>Combo</small><span class="rr-combo-n">0</span></div>
   <div class="rr-count" hidden></div>
   <div class="rr-band" aria-label="Band">${BAND.map(b=>`<span class="rr-member" data-part="${b.id}"><i aria-hidden="true">${b.icon}</i><b>${b.name}</b><span class="rr-fill"><span></span></span></span>`).join('')}</div>
   <div class="rr-joined" aria-live="polite" hidden></div>
   <div class="rr-gold" aria-hidden="true"><span class="rr-move" data-move="shake"><i><span class="rr-ball rr-ball-gold"></span></i>Gold trail? Shake!</span></div>
   <div class="rr-pads" role="group" aria-label="Your three moves">${PADS.map(p=>`<button type="button" class="rr-pad" data-pad="${p.color}" aria-label="${p.say}"><span class="rr-pad-ball" aria-hidden="true"><i class="rr-part-red"></i><i class="rr-part-green"></i><i class="rr-part-blue"></i><i class="rr-tapper"></i></span><b>Tap ${p.color}</b><kbd>${p.keys}</kbd></button>`).join('')}</div>
  </section>
  <section class="rr-screen rr-done" aria-label="Song rescued" hidden>
   <div class="rr-results">
    <h2>Song rescued!</h2><span class="rr-res-song"></span>
    <div class="rr-stars" aria-label="Stars">${STAR_SVG}${STAR_SVG}${STAR_SVG}</div>
    <span class="rr-new-best" hidden>New best!</span>
    <div class="rr-tally"></div>
    <div class="rr-res-actions"><button type="button" class="rr-btn rr-choose" data-rr="again">Play again</button><button type="button" class="rr-btn" data-rr="songs">New song</button></div>
   </div>
  </section>
  <div class="rr-guide">
   <span class="rr-key" data-guide="left"></span>
   <span class="rr-key" data-guide="right"></span>
   <span class="rr-key" data-guide="shake"></span>
   <span class="rr-key" data-guide="toss"></span>
   <button type="button" class="rr-btn rr-choose" data-rr="choose">Choose</button>
  </div>
  <button type="button" class="rr-btn rr-pause" data-rr="pause" aria-label="Pause" hidden>Ⅱ Pause <small>Esc</small></button>
 </div>`;
 const $=s=>root.querySelector(s),$$=s=>[...root.querySelectorAll(s)];
 const stage=$('.rr-stage'),canvas=$('.rr-canvas'),ctx=canvas.getContext('2d'),wheel=$('.rr-wheel');
 const audio=AudioKit.create();
 // The site's pause menu, the same one Putt Club and Racing use.
 const pauseMenu=window.BallZPauseMenu?.create({owner:'music',game:'Rhythm Rescue',host:stage,voice:false,ready:()=>now()-ballAt<1.5,onBack:()=>resume()});

 // ---------- saved best stars ----------
 const store=window.BallZPlatform?.createStore?.('music',{validate:Core.validSave});
 const saved=store?.read?.();
 const best=Object.assign({},saved?.best||{});
 let lastSong=typeof saved?.song==='string'&&Songs.byId[saved.song]?saved.song:SONGS[0].id;
 let lastLevel=LEVELS[saved?.level]?saved.level:'easy';
 const save=()=>{try{store?.write({best,song:lastSong,level:lastLevel});}catch{}};

 // ---------- state ----------
 let active=false,raf=0,lastFrame=0,screen='pick',focus=Math.max(0,SONGS.findIndex(s=>s.id===lastSong)),levelFocus=LEVEL_ORDER.indexOf(lastLevel);
 let preview=null,previewTimer=0,game=null,paused=false,toldHowTo=false,toldGold=false,lastAccuracy=1,acceptAt=0,coachColors=false;
 const shake=new Core.ShakeMeter({need:.5}),tilt=new Core.SteerTilt(),hits=new Core.BallHits(typeof ImpactDetector!=='undefined'?ImpactDetector:null),lag=new Core.LagTracker();
 let pointerShake=0,pointerHeld=false,lastPointer=null,keyHeld=false,ballAt=-9;
 const fx={bursts:[],pops:[],ballSquash:0,glow:0,lights:0,pad:{blue:0,green:0,red:0},want:{blue:0,green:0,red:0}};

 // Ryan stays quiet in Rhythm Rescue: songs and sound effects only. The cues
 // stay in place so his lines can come back by restoring the call below.
 function speak(words,priority=2){}

 // ---------- jukebox ----------
 SONGS.forEach((s,i)=>{
  const b=document.createElement('button');b.type='button';b.className='rr-disc';b.setAttribute('role','option');b.dataset.index=i;b.style.setProperty('--song',s.color);
  b.setAttribute('aria-label',s.title);b.innerHTML=`<span class="rr-vinyl"><span class="rr-label">${svg(s.icon)}</span><span class="rr-hole"></span></span>`;
  b.addEventListener('click',()=>{if(screen!=='pick')return;if(i===focus)choose();else setFocus(i,true);});
  wheel.append(b);
 });
 const discs=$$('.rr-disc');
 function starsText(n){return '<b>'+'★'.repeat(n)+'</b>'+'★'.repeat(3-n);}
 function paintWheel(){
  const n=SONGS.length;
  discs.forEach((d,i)=>{
   let off=i-focus;if(off>n/2)off-=n;if(off<-n/2)off+=n;
   const a=Math.abs(off);
   d.style.setProperty('--off',off);d.style.setProperty('--lift',Math.round(a*a*14));d.style.setProperty('--scale',a===0?1.18:Math.max(.45,.86-a*.11));
   d.style.setProperty('--alpha',a>3?0:a===0?1:1-a*.2);d.style.setProperty('--z',20-a);d.dataset.focus=String(a===0);d.setAttribute('aria-selected',String(a===0));
   d.tabIndex=a===0?0:-1;
  });
  const s=SONGS[focus];
  $('.rr-song-title').textContent=s.title;$('.rr-tag').textContent=GROUP[s.group]||'';
  $('.rr-best').innerHTML=LEVEL_ORDER.map(l=>`<span>${LEVELS[l].name} <span class="rr-mini-stars">${starsText(best[Core.bestKey(s.id,l)]||0)}</span></span>`).join('');
  stage.style.setProperty('--song',s.color);
 }
 function setFocus(i,byUser){
  const n=SONGS.length;focus=((i%n)+n)%n;paintWheel();audio.blip(true);
  stopPreview();clearTimeout(previewTimer);
  previewTimer=setTimeout(()=>{if(active&&screen==='pick')startPreview();},byUser?420:250);
 }
 const BALL_PART={blue:'<circle cx="31" cy="50" r="11" fill="#fff"/>',red:'<circle cx="69" cy="50" r="11" fill="#fff"/>',green:'<rect x="43" y="10" width="14" height="80" rx="7" fill="#fff"/>',toss:'<path d="M88 6v30M78 16l10-10 10 10" stroke="#d6b4ff" stroke-width="6" fill="none" stroke-linecap="round"/>'};
 const keyItem=(part,what,how,c)=>`<svg viewBox="-6 -6 112 112" aria-hidden="true"><clipPath id="rrb-${part}"><circle cx="50" cy="50" r="40"/></clipPath><g clip-path="url(#rrb-${part})"><rect width="50" height="100" fill="#2f8fff"/><rect x="50" width="50" height="100" fill="#ff4458"/><rect x="45" width="10" height="100" fill="#46f07a"/></g>${BALL_PART[part]}<circle cx="50" cy="50" r="40" fill="none" stroke="#0006" stroke-width="3"/></svg><span><b>${what}</b><em class="rr-c${c}">${how}</em></span>`;
 function step(dir){
  if(screen==='pick'){setFocus(focus+dir,true);const a=$(dir<0?'.rr-left':'.rr-right');a.classList.remove('rr-nudge');void a.offsetWidth;a.classList.add('rr-nudge');}
  else if(screen==='level'){levelFocus=clamp(levelFocus+dir,0,LEVEL_ORDER.length-1);paintLevels();audio.blip(dir>0);speak(LEVELS[LEVEL_ORDER[levelFocus]].name,2);}
 }
 function startPreview(){
  const s=SONGS[focus],at=focus;speak(s.voice,2);
  // A short taste of the song: its first few seconds, fading out, just
  // after Ryan says its name.
  clearTimeout(previewTimer);
  previewTimer=setTimeout(()=>{if(!active||screen!=='pick'||focus!==at)return;stopPreview();preview=audio.player(s,{tempo:1,to:Math.min(9,Songs.timeMap(s).total),volume:.6,mode:'all'});},900);
 }
 function stopPreview(){preview?.stop(.2);preview=null;}

 // ---------- difficulty ----------
 function paintLevels(){
  $$('.rr-level').forEach((b,i)=>{b.dataset.focus=String(i===levelFocus);b.setAttribute('aria-checked',String(i===levelFocus));});
  const s=SONGS[focus];$('.rr-level-song').textContent=s.title;
  $$('[data-best]').forEach(el=>{el.innerHTML=starsText(best[Core.bestKey(s.id,el.dataset.best)]||0);});
 }
 $$('.rr-level').forEach((b,i)=>b.addEventListener('click',()=>{if(screen!=='level')return;if(i===levelFocus)choose();else{levelFocus=i;paintLevels();audio.blip(true);}}));

 // ---------- screens ----------
 function show(next){
  screen=next;stage.dataset.screen=next;
  $('.rr-pick').hidden=next!=='pick';$('.rr-level-screen').hidden=next!=='level';$('.rr-hud').hidden=next!=='play';$('.rr-done').hidden=next!=='done';
  $('.rr-guide').hidden=next==='play';$('.rr-pause').hidden=next!=='play';
  // the pause button names the move that does it: a toss with the ball, Esc on a keyboard
  $('.rr-pause small').textContent=now()-ballAt<3?'Toss':'Esc';
  const chooseBtn=$('.rr-guide .rr-choose');chooseBtn.hidden=next==='done';
  // The home page's ball key: blue left, red right, green choose, toss back.
  const done=next==='done';
  $('[data-guide=left]').innerHTML=keyItem('blue',done?'New song':'Left','Tap blue','b');
  $('[data-guide=right]').innerHTML=keyItem('red','Right','Tap red','r');$('[data-guide=right]').hidden=done;
  $('[data-guide=shake]').innerHTML=keyItem('green',done?'Play again':'Choose','Tap green','g');
  $('[data-guide=toss]').innerHTML=keyItem('toss',next==='pick'?'Home':'Back','Toss','p');
  shake.reset();tilt.reset();acceptAt=now()+(next==='done'?1.4:.5);
  if(next==='pick'){paintWheel();}
  if(next==='level'){paintLevels();}
 }
 function choose(){
  if(now()<acceptAt)return;
  if(screen==='pick'){stopPreview();clearTimeout(previewTimer);audio.whoosh();show('level');speak('Pick easy, medium, or hard.',2);}
  else if(screen==='level'){lastSong=SONGS[focus].id;lastLevel=LEVEL_ORDER[levelFocus];save();startSong();}
  else if(screen==='done'){startSong();}
 }
 function backToSongs(){endSong(false);closePause();show('pick');setFocus(focus,false);}
 function goHome(){endSong(false);closePause();stopPreview();if(typeof window.showPage==='function')window.showPage('home');else location.hash='#home';}

 // ---------- the song ----------
 function startSong(){
  stopPreview();clearTimeout(previewTimer);endSong(false);closePause();
  const song=SONGS[focus],level=LEVEL_ORDER[levelFocus],chart=Core.buildChart(Songs,song,level);
  const judge=new Core.Judge(chart),L=LEVELS[level];
  const range=chart.notes.reduce((r,n)=>[Math.min(r[0],n.midi),Math.max(r[1],n.midi)],[127,0]);
  game={song,level,chart,judge,player:null,range,started:false,finished:false,countBeats:song.beats===3?3:song.beats===2?4:4,lastBeat:-1,startedAt:now(),rescued:0,pausedAt:0,wrongRun:0,toldWrong:false,told:{},band:{charge:0,joined:0,need:Math.max(4,Math.round(chart.notes.length*.16))}};
  hits.reset();shake.reset();fx.bursts=[];fx.pops=[];fx.lights=0;
  show('play');updateHud();paintBand();$('.rr-progress i').style.width='0%';
  // Easy has no green notes, so its green pad steps back.
  for(const b of $$('.rr-pad'))b.dataset.used=String(chart.notes.some(n=>n.color===b.dataset.pad));
  $('.rr-gold').hidden=!chart.notes.some(n=>n.gold);
  const go=()=>{if(!game||game.song!==song)return;
   game.player=audio.player(song,{tempo:L.tempo,chart,mode:'chart',countIn:game.countBeats,volume:1,band:true});
   game.started=true;
  };
  // The first song of a visit: Ryan says how, then names each color as
  // its first note rolls in.
  if(!toldHowTo){toldHowTo=true;coachColors=true;speak('Tap the color that matches each note.',3);setTimeout(go,2600);}
  else{coachColors=false;if(lastAccuracy<.5)speak('Listen for the beat.',2);go();}
 }
 function endSong(keep){
  if(!game)return;game.player?.stop(keep?.6:.15);if(!keep)game=null;
 }
 function songTime(perf){return game?.player?game.player.songTime(perf):-9;}
 // A hit from any input. `age` is how long ago the hit really happened;
 // color is the move: 'blue', 'green' or 'red'.
 function onHit(source,age=0,force=1,color='green'){
  if(!active)return;
  if(screen!=='play'||!game?.player||paused){return;}
  if(!HUE[color])color='green';
  fx.ballSquash=1;fx.pad[color]=1;padFlash(color,'rr-hit');
  const perf=performance.now(),t=songTime(perf)-age-lag.get(source);
  const r=game.judge.hit(t,color);
  if(!r){audio.tap(force);return;} // no note here: a soft tap, never a penalty
  if(r.wrong){
   // The wrong color near a note: no points lost, the note stays live, and
   // its own lane lights up to show which move it wants.
   audio.tap(force*.6);fx.want[r.want]=1;padFlash(r.want,'rr-want');
   if(++game.wrongRun>=3&&!game.toldWrong){game.toldWrong=true;speak('Same color, right on the line!',2);}
   return;
  }
  game.wrongRun=0;
  lag.learn(source,r.delta);
  game.player.rescue(r.note,r.grade);game.rescued++;
  const big=source==='ball'&&force>=BIG_SLAP;if(big)game.player.crash(r.note);
  bandCharge(big?2:1);
  const pos=notePos(r.note,0);
  burst(pos.x,pos.y,r.grade,r.note);
  // One word at a time above the line, so quick notes never pile up text.
  fx.pops=[{text:r.grade==='perfect'?'Perfect!':r.grade==='great'?'Great!':'Good!',grade:r.grade,at:now(),x:geometry().cx,y:geometry().hitY-90}];
  updateHud();
 }
 function bandCharge(n){
  const b=game.band;if(b.joined>=BAND.length)return;
  b.charge+=n;
  if(b.charge>=b.need){b.charge=0;const m=BAND[b.joined++];game.player.join(m.id);
   const j=$('.rr-joined');j.hidden=false;j.textContent=m.say;j.classList.remove('rr-pop');void j.offsetWidth;j.classList.add('rr-pop');
   clearTimeout(bandCharge.t);bandCharge.t=setTimeout(()=>{j.hidden=true;},2200);
   speak(b.joined>=BAND.length?'The whole band is back!':m.say,3);audio.fanfare?.(1);
  }
  paintBand();
 }
 function paintBand(){
  const b=game?.band;if(!b)return;
  $$('.rr-member').forEach((el,i)=>{el.dataset.on=String(i<b.joined);el.dataset.next=String(i===b.joined);el.querySelector('.rr-fill span').style.width=(i<b.joined?100:i===b.joined?Math.round(b.charge/b.need*100):0)+'%';});
 }
 function finishSong(){
  if(!game||game.finished)return;game.finished=true;
  const j=game.judge,stars=j.stars(),key=Core.bestKey(game.song.id,game.level),prev=best[key]||0;
  if(stars>prev){best[key]=stars;save();}
  $('.rr-res-song').textContent=game.song.title+' · '+LEVELS[game.level].name;
  $('.rr-new-best').hidden=!(stars>prev&&prev>0);
  const tally=[['perfect','Perfect'],['great','Great'],['good','Good'],['miss','Missed']];
  const back=game.band.joined;
  $('.rr-tally').innerHTML=`<span class="rr-chip rr-band-chip" data-k="band">${back}/${BAND.length}<small>Band back</small></span>`+tally.map(([k,label])=>`<span class="rr-chip" data-k="${k}">${j.counts[k]}<small>${label}</small></span>`).join('')+`<span class="rr-chip" data-k="combo">${j.bestCombo}<small>Best combo</small></span>`;
  const starEls=$$('.rr-stars svg');starEls.forEach(s=>s.classList.remove('rr-on'));
  show('done');
  starEls.forEach((s,i)=>{if(i<stars)setTimeout(()=>{s.classList.add('rr-on');audio.blip(true);},500+i*380);});
  audio.fanfare(stars);
  lastAccuracy=j.accuracy();
  speak(stars>=3?'Amazing rhythm!':stars===2?'Nice rhythm!':'You saved the song!',3);
  setTimeout(()=>{if(active&&screen==='done')speak('Shake to play again!',1);},2600);
  endSong(true);
 }
 function updateHud(){
  if(!game)return;const j=game.judge;
  $('.rr-score-n').textContent=j.score.toLocaleString();
  const m=j.multiplier();$('.rr-combo-n').innerHTML=j.combo+(m>1?`<em>x${m}</em>`:'');
 }

 // ---------- pause ----------
 function openPause(detail){
  if(screen!=='play'||!game||paused)return;
  paused=true;game.pausedAt=songTime();game.player?.stop(.1);game.player=null;hits.reset();
  pauseMenu?.show({title:'Paused',reason:typeof detail==='string'?detail:'',actions:[
   {id:'resume',label:'Keep playing',sub:'Back into the song',primary:true,run:resume},
   {id:'restart',label:'Start over',sub:'This song from the top',run:()=>{closePause();startSong();}},
   {id:'songs',label:'New song',sub:'Back to the jukebox',run:backToSongs},
   {id:'home',label:'Home',sub:'Leave Music Lab',run:goHome}
  ]});
 }
 function closePause(){paused=false;pauseMenu?.hide();}
 function resume(){
  if(!game||!paused)return;closePause();
  const L=LEVELS[game.level],from=Math.max(0,game.pausedAt-1.2);
  game.player=audio.player(game.song,{tempo:L.tempo,chart:game.chart,mode:'chart',countIn:game.countBeats,from,volume:1});
 }

 // ---------- drawing ----------
 const PITCH_COLORS=['#ff5a6e','#ff8a3d','#ffc23d','#e8f04a','#8be36a','#3fdca0','#3fd6ff','#3fa9ff','#6a7dff','#a466ff','#e04fd8','#ff5aa8'];
 let W=0,H=0,DPR=1;
 function resize(){
  DPR=Math.min(2,window.devicePixelRatio||1);const w=stage.clientWidth||innerWidth,h=stage.clientHeight||innerHeight;
  if(canvas.width!==Math.round(w*DPR)||canvas.height!==Math.round(h*DPR)){canvas.width=Math.round(w*DPR);canvas.height=Math.round(h*DPR);}
  W=w;H=h;
 }
 function geometry(){
  const hitY=H*.8,horizonY=H*.2,half=Math.min(W*.36,H*.62);
  return {hitY,horizonY,half,cx:W/2};
 }
 // Where a note is drawn when it is `ahead` seconds away from the line.
 function notePos(note,ahead){
  const g=geometry(),travel=game?.chart.travel||2,z=clamp(ahead/travel,-.25,1.05);
  const p=1/(1+3*Math.max(0,z)),k=(p-.25)/.75;
  const y=z<0?g.hitY-z*(H-g.hitY)*2.2:g.horizonY+(g.hitY-g.horizonY)*k;
  // Each color has its own lane: blue left, green middle, red right.
  const top=g.half*.25,w=z<0?g.half:top+(g.half-top)*k;
  return {x:g.cx+(LANE[note.color]||0)*w*2/3,y,scale:Math.max(.25,p),z};
 }
 function burst(x,y,grade,note){
  const color=HUE[note.color]||'#ffd24a',count=grade==='perfect'?26:grade==='great'?18:12;
  for(let i=0;i<count;i++){const a=Math.random()*Math.PI*2,v=120+Math.random()*(grade==='perfect'?420:260);fx.bursts.push({x,y,vx:Math.cos(a)*v,vy:Math.sin(a)*v-120,life:1,color,size:3+Math.random()*5});}
  if(fx.bursts.length>400)fx.bursts.splice(0,fx.bursts.length-400);
  fx.glow=Math.min(1,fx.glow+(grade==='perfect'?.8:.5));
 }
 function drawBackdrop(t,energy){
  // The rendered stage (CSS, behind the canvas) shows dimly through.
  ctx.clearRect(0,0,W,H);
  const g=ctx.createLinearGradient(0,0,0,H);g.addColorStop(0,'#0a0626e0');g.addColorStop(.6,'#1a0c3ab8');g.addColorStop(1,'#07031af0');
  ctx.fillStyle=g;ctx.fillRect(0,0,W,H);
  // Stage lights wake up as more of the song is rescued.
  const lights=4;
  for(let i=0;i<lights;i++){
   const ang=Math.sin(t*.5+i*1.7)*.5,x=W*(i+.5)/lights,c=PITCH_COLORS[(i*3+Math.floor(t*.2))%12];
   ctx.save();ctx.translate(x,-20);ctx.rotate(ang);
   const lg=ctx.createLinearGradient(0,0,0,H*.9);lg.addColorStop(0,c+'55');lg.addColorStop(1,c+'00');
   ctx.globalAlpha=.25+energy*.55;ctx.fillStyle=lg;ctx.beginPath();ctx.moveTo(-14,0);ctx.lineTo(14,0);ctx.lineTo(W*.12,H*.9);ctx.lineTo(-W*.12,H*.9);ctx.closePath();ctx.fill();ctx.restore();
  }
  ctx.globalAlpha=1;
  // Twinkling dust
  for(let i=0;i<40;i++){const x=((i*0.618)%1)*W,y=((i*0.377+t*.01*(1+i%3))%1)*H;ctx.globalAlpha=.15+.35*Math.abs(Math.sin(t*1.3+i));ctx.fillStyle='#fff';ctx.fillRect(x,y,2,2);}
  ctx.globalAlpha=1;
 }
 function drawHighway(t,st){
  const g=geometry(),{hitY,horizonY,half,cx}=g,top=half*.25;
  // Road
  ctx.save();
  const road=ctx.createLinearGradient(0,horizonY,0,hitY);road.addColorStop(0,'#1d1342');road.addColorStop(1,'#2c1a5e');
  ctx.fillStyle=road;ctx.beginPath();ctx.moveTo(cx-top,horizonY);ctx.lineTo(cx+top,horizonY);ctx.lineTo(cx+half,hitY);ctx.lineTo(cx+half*1.25,H);ctx.lineTo(cx-half*1.25,H);ctx.lineTo(cx-half,hitY);ctx.closePath();ctx.fill();
  // Three lanes, tinted in their color, brighter as they near the line.
  for(const c of ['blue','green','red']){
   const used=game.chart.notes.some(n=>n.color===c);if(!used)continue;
   const l=LANE[c],a0=(l*2-1)/3,a1=(l*2+1)/3,lg=ctx.createLinearGradient(0,horizonY,0,hitY);
   lg.addColorStop(0,HUE[c]+'00');lg.addColorStop(1,HUE[c]+(fx.pad[c]>.05?'55':'26'));
   ctx.fillStyle=lg;ctx.beginPath();ctx.moveTo(cx+top*a0,horizonY);ctx.lineTo(cx+top*a1,horizonY);ctx.lineTo(cx+half*a1,hitY);ctx.lineTo(cx+half*a0,hitY);ctx.closePath();ctx.fill();
  }
  ctx.strokeStyle='#ffffff1c';ctx.lineWidth=2;ctx.beginPath();for(const a of [-1/3,1/3]){ctx.moveTo(cx+top*a,horizonY);ctx.lineTo(cx+half*a,hitY);}ctx.stroke();
  // Edge rails glow in the song's color
  const col=game.song.color;ctx.strokeStyle=col;ctx.lineWidth=4;ctx.shadowColor=col;ctx.shadowBlur=16;
  ctx.beginPath();ctx.moveTo(cx-top,horizonY);ctx.lineTo(cx-half,hitY);ctx.moveTo(cx+top,horizonY);ctx.lineTo(cx+half,hitY);ctx.stroke();ctx.shadowBlur=0;
  // Beat lines rolling toward you: every beat a line, every bar a bright one.
  const map=game.chart.map,arr=map.arrangement,beatNow=beatAt(st);
  for(let k=-1;k<14;k++){
   const b=Math.ceil(beatNow)+k;if(b<0||b>arr.length)continue;
   const tt=map.at(b),ahead=tt-st;if(ahead<-.2||ahead>game.chart.travel)continue;
   const z=clamp(ahead/game.chart.travel,0,1),p=1/(1+3*z),kk=(p-.25)/.75,y=horizonY+(hitY-horizonY)*kk,w=top+(half-top)*kk;
   const pos=((b-arr.lead)%game.song.beats+game.song.beats)%game.song.beats,bar=pos===0;
   if(game.song.beats===6&&pos%3)continue; // 6/8 songs pulse in dotted quarters
   ctx.strokeStyle=bar?'#ffffff55':'#ffffff1f';ctx.lineWidth=bar?3:1.5;ctx.beginPath();ctx.moveTo(cx-w,y);ctx.lineTo(cx+w,y);ctx.stroke();
  }
  // Hit line pulses on every beat.
  const unit=game.song.beats===6?3:1,phase=(((beatNow/unit)%1)+1)%1,pulse=st>=0?Math.max(0,1-phase*3):0;
  ctx.shadowColor='#fff';ctx.shadowBlur=18+pulse*20;ctx.strokeStyle=`rgba(255,255,255,${.55+pulse*.45})`;ctx.lineWidth=6+pulse*4;
  ctx.beginPath();ctx.moveTo(cx-half,hitY);ctx.lineTo(cx+half,hitY);ctx.stroke();ctx.shadowBlur=0;
  // A target ring per lane on the line: the note lands in it.
  for(const c of ['blue','green','red']){
   if(!game.chart.notes.some(n=>n.color===c))continue;
   const x=cx+LANE[c]*half*2/3,r=Math.max(22,half*.13)*(1+fx.pad[c]*.18),want=fx.want[c];
   ctx.shadowColor=HUE[c];ctx.shadowBlur=14+fx.pad[c]*30+want*30;ctx.strokeStyle=HUE[c];ctx.lineWidth=5+want*4;
   ctx.fillStyle=HUE[c]+(fx.pad[c]>.05?'66':'22');ctx.beginPath();ctx.arc(x,hitY,r,0,Math.PI*2);ctx.fill();ctx.stroke();
  }
  ctx.shadowBlur=0;
  ctx.restore();
 }
 function beatAt(st){
  const map=game.chart.map;let lo=0,hi=map.arrangement.length+8;
  if(st<=0)return st/map.secondsPerBeat(0);
  for(let i=0;i<30;i++){const m=(lo+hi)/2;if(map.at(m)<st)lo=m;else hi=m;}
  return lo;
 }
 function drawNotes(st){
  const notes=game.chart.notes,travel=game.chart.travel,j=game.judge;
  for(let i=notes.length-1;i>=0;i--){
   const n=notes[i],ahead=n.t-st;if(ahead>travel*1.02||ahead<-(n.gold?n.dur:0)-.5)continue;
   const r=j.results.get(n.id),done=r&&r.grade!=='miss',missed=r&&r.grade==='miss';
   if(done&&!n.gold)continue;
   const pos=notePos(n,ahead),rad=Math.max(5,34*pos.scale);
   // Gold shake note: a wiggly tail to shake along.
   if(n.gold){
    const endAhead=ahead+n.dur,steps=18;ctx.save();ctx.strokeStyle=missed?'#6a6290':'#ffd24a';ctx.lineWidth=Math.max(3,14*pos.scale);ctx.lineCap='round';ctx.shadowColor='#ffb300';ctx.shadowBlur=missed?0:18;
    ctx.beginPath();for(let s=0;s<=steps;s++){const a=Math.max(-.05,ahead+(endAhead-ahead)*s/steps),p=notePos(n,Math.min(a,travel)),wig=Math.sin(s*1.4+performance.now()/90)*10*p.scale;if(s===0)ctx.moveTo(p.x+wig,p.y);else ctx.lineTo(p.x+wig,p.y);}ctx.stroke();ctx.restore();
    if(done&&ahead<0)continue;
   }
   if(ahead<-.25&&!missed)continue;
   const color=missed?'#5a527a':HUE[n.color]||'#ffd24a';
   ctx.save();ctx.globalAlpha=missed?.55:1;
   ctx.shadowColor=color;ctx.shadowBlur=missed?0:20*pos.scale+6;
   const gr=ctx.createRadialGradient(pos.x-rad*.35,pos.y-rad*.4,rad*.1,pos.x,pos.y,rad);gr.addColorStop(0,'#ffffff');gr.addColorStop(.35,color);gr.addColorStop(1,shade(color));
   ctx.fillStyle=gr;
   if(n.gold){starPath(pos.x,pos.y,rad*1.25,rad*.6);ctx.fill();ctx.shadowBlur=0;ctx.strokeStyle=missed?'#8a82a8':'#ffd24a';ctx.lineWidth=Math.max(2,5*pos.scale);ctx.stroke();}
   else{ctx.beginPath();ctx.arc(pos.x,pos.y,rad,0,Math.PI*2);ctx.fill();ctx.shadowBlur=0;ctx.strokeStyle='#ffffffcc';ctx.lineWidth=Math.max(1.5,3.5*pos.scale);ctx.stroke();}
   // The move, drawn on the note: which part of the ball to tap.
   if(!missed&&rad>9)partMark(pos.x,pos.y,rad*.5,n.color);
   ctx.restore();
  }
 }
 // A tiny ball on each note, with only the part to tap lit up.
 function partMark(x,y,r,color){
  ctx.save();ctx.beginPath();ctx.arc(x,y,r,0,Math.PI*2);ctx.clip();
  ctx.fillStyle='#ffffff40';ctx.fillRect(x-r,y-r,r*2,r*2);ctx.fillStyle='#fff';
  if(color==='red')ctx.fillRect(x-r,y-r,r*2,r*.9);else if(color==='blue')ctx.fillRect(x-r,y+r*.1,r*2,r*.9);else ctx.fillRect(x-r,y-r*.26,r*2,r*.52);
  ctx.restore();ctx.strokeStyle='#ffffffdd';ctx.lineWidth=Math.max(1,r*.16);ctx.beginPath();ctx.arc(x,y,r,0,Math.PI*2);ctx.stroke();
 }
 function shade(hex){const n=parseInt(hex.slice(1),16),r=(n>>16)*.45,g=((n>>8)&255)*.45,b=(n&255)*.45;return `rgb(${r|0},${g|0},${b|0})`;}
 function starPath(x,y,R,r){ctx.beginPath();for(let i=0;i<10;i++){const a=-Math.PI/2+i*Math.PI/5,rr=i%2?r:R;ctx.lineTo(x+Math.cos(a)*rr,y+Math.sin(a)*rr);}ctx.closePath();}
 function drawFx(dt){
  for(const p of fx.bursts){p.x+=p.vx*dt;p.y+=p.vy*dt;p.vy+=520*dt;p.life-=dt*1.4;}
  fx.bursts=fx.bursts.filter(p=>p.life>0);
  for(const p of fx.bursts){ctx.globalAlpha=Math.max(0,p.life);ctx.fillStyle=p.color;ctx.beginPath();ctx.arc(p.x,p.y,p.size*p.life+1,0,Math.PI*2);ctx.fill();}
  ctx.globalAlpha=1;const t=now();
  for(const p of fx.pops){const age=t-p.at;if(age>.9)continue;const s=age<.12?.6+age/.12*.6:1.2-Math.min(.2,(age-.12));
   ctx.save();ctx.globalAlpha=Math.max(0,1-Math.max(0,age-.5)/.4);ctx.translate(p.x,p.y-age*50);ctx.scale(s,s);ctx.font='900 34px system-ui,sans-serif';ctx.textAlign='center';ctx.lineWidth=6;ctx.strokeStyle='#120a2a';
   ctx.fillStyle=p.grade==='perfect'?'#ffe27a':p.grade==='great'?'#7cf6ff':'#b6ff7a';ctx.strokeText(p.text,0,0);ctx.fillText(p.text,0,0);ctx.restore();}
  fx.pops=fx.pops.filter(p=>t-p.at<.9);
  fx.ballSquash*=Math.exp(-dt*14);fx.glow*=Math.exp(-dt*3);
  for(const c in fx.pad){fx.pad[c]*=Math.exp(-dt*9);fx.want[c]*=Math.exp(-dt*3.5);}
 }
 function drawIdle(t){
  // Behind the jukebox and results: a quiet spinning stage in the song's color.
  const g=ctx.createRadialGradient(W/2,H*.45,10,W/2,H*.45,Math.max(W,H)*.7);
  const c=SONGS[focus]?.color||'#a466ff';g.addColorStop(0,c+'40');g.addColorStop(.45,'#160a3533');g.addColorStop(1,'#060316d9');
  ctx.clearRect(0,0,W,H);ctx.fillStyle=g;ctx.fillRect(0,0,W,H);
  for(let i=0;i<14;i++){const a=t*.15+i/14*Math.PI*2,r=Math.min(W,H)*(.36+.04*Math.sin(t+i));ctx.globalAlpha=.18;ctx.fillStyle=PITCH_COLORS[i%12];ctx.beginPath();ctx.arc(W/2+Math.cos(a)*r*1.3,H*.45+Math.sin(a)*r*.5,6+3*Math.sin(t*2+i),0,Math.PI*2);ctx.fill();}
  ctx.globalAlpha=1;
 }
 function countDown(st){
  const el=$('.rr-count');if(!game?.player||st>=0||paused){if(!el.hidden)el.hidden=true;return;}
  const spb=game.chart.map.secondsPerBeat(0),left=Math.ceil(-st/spb);
  if(left>game.countBeats||left<1){el.hidden=true;return;}
  const label=left===1?'Go!':String(left-1);
  if(el.textContent!==label||el.hidden){el.hidden=false;el.textContent=label;el.classList.remove('rr-beat');void el.offsetWidth;el.classList.add('rr-beat');}
 }
 function frame(){
  raf=0;if(!active||document.hidden)return;
  const t=now(),dt=clamp(t-(lastFrame||t),0,.05);lastFrame=t;
  resize();ctx.setTransform(DPR,0,0,DPR,0,0);
  // Pointer and keyboard "shaking" for the gold notes and the choose ring.
  pointerShake*=Math.exp(-dt*5);
  const heldLevel=screen==='play'&&(pointerHeld||keyHeld)?.75:0,manual=Math.max(pointerShake,heldLevel);
  if(t-ballAt>.3&&manual>.05){if(shake.feed(manual,dt))onShake();}
  else if(t-ballAt>.3)shake.feed(0,dt);
  paintCharge();
  if(screen==='play'&&game){
   const st=game.player?songTime():game.pausedAt||-1;
   if(game.player&&!paused){
    game.judge.update(st);
    const lvl=Math.max(shake.level,manual);const add=game.judge.shakeBonus(st,lvl,dt);
    if(add&&Math.random()<dt*14){const g=geometry();burst(g.cx+(Math.random()-.5)*80,g.hitY,'good',{gold:true,midi:0});}
    if(add)updateHud();
    // The first gold note of the visit gets a word from Ryan as it rolls in.
    if(!toldGold){const gold=game.chart.notes.find(n=>n.gold&&n.t-st<game.chart.travel+.6&&n.t>st);if(gold&&gold!==game.chart.notes[game.chart.notes.length-1]){toldGold=true;speak('Shake the gold notes for bonus stars!',2);}}
    if(game.judge.done(st))finishSong();
   }
   const total=game.chart.length;$('.rr-progress i').style.width=clamp(st/total*100,0,100)+'%';
   const energy=game.chart.notes.length?game.rescued/game.chart.notes.length:0;
   drawBackdrop(t,energy);drawHighway(t,st);drawNotes(st);drawFx(dt);countDown(st);placePads();
   if(coachColors&&game.player&&!paused)coachNext(st);
   updateHud();
  }else{drawIdle(t);drawFx(dt);}
  raf=requestAnimationFrame(frame);
 }
 // The pads sit under the line, one under each lane.
 let padKey='';
 function placePads(){
  const g=geometry(),key=[W,H].join(':');if(key===padKey)return;padKey=key;
  const pads=$('.rr-pads');pads.style.setProperty('--lane',(g.half*2/3).toFixed(1)+'px');
  const h=pads.offsetHeight||130;pads.style.top=Math.max(g.hitY+8,Math.min(g.hitY+Math.max(22,g.half*.13)+10,H-h-10)).toFixed(1)+'px';
 }
 function padFlash(color,cls){const b=$(`.rr-pad[data-pad=${color}]`);if(!b)return;b.classList.remove(cls);void b.offsetWidth;b.classList.add(cls);}
 // First song of a visit: as each color's first note rolls in, Ryan names it.
 function coachNext(st){
  for(const n of game.chart.notes){
   if(n.t-st>game.chart.travel*.75)break;if(n.t<st||game.told[n.color])continue;
   game.told[n.color]=true;speak('Tap '+n.color,2);fx.want[n.color]=1;padFlash(n.color,'rr-want');break;
  }
 }
 function paintCharge(){
  const p=shake.progress();for(const b of $$('.rr-choose'))b.style.setProperty('--charge',p.toFixed(3));
 }
 function startLoop(){if(!raf&&active&&!document.hidden){lastFrame=0;raf=requestAnimationFrame(frame);}}
 function onShake(){
  if(now()<acceptAt)return;
  if(screen==='pick'||screen==='level'||screen==='done'){for(const b of $$('.rr-choose'))b.dataset.charge='full';setTimeout(()=>{for(const b of $$('.rr-choose'))delete b.dataset.charge;},400);choose();}
 }

 // ---------- input ----------
 root.addEventListener('click',e=>{
  const b=e.target.closest('[data-rr]');if(!b)return;const a=b.dataset.rr;audio.ensure();
  if(a==='home')goHome();else if(a==='prev')step(-1);else if(a==='next')step(1);else if(a==='choose'){acceptAt=0;choose();}
  else if(a==='songs')backToSongs();else if(a==='again'){acceptAt=0;choose();}else if(a==='pause')openPause();else if(a==='resume')resume();else if(a==='restart'){closePause();startSong();}
 });
 // Mouse or finger: tap a pad, or tap a lane on the highway.
 function laneAt(x){const g=geometry(),r=stage.getBoundingClientRect(),dx=x-r.left-g.cx;return dx<-g.half/3?'blue':dx>g.half/3?'red':'green';}
 canvas.addEventListener('pointerdown',e=>{
  audio.ensure();pointerHeld=true;lastPointer={x:e.clientX,y:e.clientY};
  if(screen==='play')onHit('pointer',0,1,laneAt(e.clientX));
 });
 for(const b of $$('.rr-pad'))b.addEventListener('pointerdown',e=>{e.preventDefault();audio.ensure();pointerHeld=true;lastPointer={x:e.clientX,y:e.clientY};onHit('pointer',0,1,b.dataset.pad);});
 window.addEventListener('pointermove',e=>{if(!active||!pointerHeld||!lastPointer)return;const d=Math.hypot(e.clientX-lastPointer.x,e.clientY-lastPointer.y);lastPointer={x:e.clientX,y:e.clientY};pointerShake=Math.min(1,pointerShake+d/260);});
 window.addEventListener('pointerup',()=>{pointerHeld=false;lastPointer=null;});
 // Swipe the jukebox with a finger or the mouse wheel.
 let swipe=null;
 wheel.addEventListener('pointerdown',e=>{swipe={x:e.clientX,moved:false};});
 wheel.addEventListener('pointermove',e=>{if(!swipe)return;const dx=e.clientX-swipe.x;if(Math.abs(dx)>60){swipe.x=e.clientX;swipe.moved=true;step(dx<0?1:-1);}});
 wheel.addEventListener('pointerup',()=>{swipe=null;});
 wheel.addEventListener('wheel',e=>{if(screen!=='pick')return;e.preventDefault();if(Math.abs(e.deltaX)+Math.abs(e.deltaY)>12)step((e.deltaY||e.deltaX)>0?1:-1);},{passive:false});
 document.addEventListener('keydown',e=>{
  if(!active||e.ctrlKey||e.metaKey||e.altKey)return;
  const k=e.key;
  if(paused&&pauseMenu?.open){pauseMenu.keydown(e);return;}
  if(screen==='play'){
   if(k==='Escape'){e.preventDefault();openPause();return;}
   if(e.repeat){keyHeld=true;return;}
   const color=KEYS[k]||KEYS[k.toLowerCase?.()];
   if(color){e.preventDefault();keyHeld=true;audio.ensure();onHit('key',0,1,color);}
   return;
  }
  if(k==='Escape'){e.preventDefault();if(screen==='level'||screen==='done')backToSongs();else goHome();return;}
  if(k==='ArrowLeft'||k==='ArrowUp'){e.preventDefault();audio.ensure();step(-1);}
  else if(k==='ArrowRight'||k==='ArrowDown'){e.preventDefault();audio.ensure();step(1);}
  else if(k==='Enter'||k===' '){if(e.target.closest?.('button')&&e.target.closest('#music .rr-top,#music .rr-back,#music .rr-res-actions'))return;e.preventDefault();audio.ensure();acceptAt=0;choose();}
 });
 document.addEventListener('keyup',()=>{keyHeld=false;});
 document.addEventListener('visibilitychange',()=>{if(document.hidden){if(screen==='play')openPause();stopPreview();if(raf)cancelAnimationFrame(raf);raf=0;}else startLoop();});
 window.addEventListener('resize',()=>{if(active&&!raf)startLoop();});

 // ---------- Ball2 ----------
 // A toss always steps back: song → pause menu → keep playing; level or results → songs; songs → Home.
 const MM=window.BallZMenuMotion,MI=window.BallZInternet;
 const backNav=MM?.ButtonNavigation&&MI?.MotionInput&&typeof ImpactDetector!=='undefined'&&typeof ShakeDetector!=='undefined'?new MM.ButtonNavigation(new MI.MotionInput({Impact:ImpactDetector,Shake:ShakeDetector}),ShakeDetector,{tossChoice:true}):null;
 let backAt=0;
 function tossBack(){
  if(now()<acceptAt||now()-backAt<.8)return;
  backAt=now();audio.blip(false);
  if(screen==='play'){if(paused)resume();else openPause();}
  else if(screen==='level'||screen==='done')backToSongs();
  else goHome();
 }
 function ballSample(a,g,dt){
  ballAt=now();
  if(backNav){
   let up=[0,1,0];try{if(typeof invRotate==='function')up=invRotate([0,1,0]);}catch{}
   if(!backNav.active){backNav.setGameplayPause?.(false);backNav.start();}
   backNav.push(a,g,dt,up);
   const {action}=backNav.frame();
   if(action==='fault')backNav.start();
   else if(action==='back'){shake.reset();tilt.reset();hits.reset();tossBack();return;}
  }
  if(screen==='play'){
   if(paused){
    // Paused: the ball picks the menu's colored buttons, like every game.
    const tap=hits.push(a,g);if(tap&&pauseMenu)pauseMenu.action(tap.color==='blue'?'left':tap.color==='red'?'right':'select','ball');
    return;
   }
   const hit=hits.push(a,g);if(hit)onHit('ball',hit.age,hit.force,hit.color);
   shake.push(a,dt);
   return;
  }
  // Menus: tap blue/red to move and green to choose, like the lobby. Tipping and shaking still work.
  if(stage.dataset.input!=='ball')stage.dataset.input='ball';
  const tap=hits.push(a,g);
  if(tap&&shake.level<.15&&now()>=acceptAt){
   if(tap.color==='green')choose();
   else if(screen==='done'){if(tap.color==='blue')backToSongs();}
   else step(tap.color==='blue'?-1:1);
   shake.reset();tilt.reset();return;
  }
  if(shake.push(a,dt))onShake();
  if(shake.level<.15&&!(shake.charge>.1)){const dir=tilt.push(a,dt);if(dir&&now()>=acceptAt-.3&&screen!=='done')step(dir);}
  else tilt.push(a,dt);
 }

 paintWheel();paintLevels();show('pick');
 window.BallZMusicLab=window.BallZRhythmRescue={
  enter(){
   active=true;audio.ensure();closePause();
   if(screen==='play'&&!game)show('pick');
   if(screen==='pick'){paintWheel();clearTimeout(previewTimer);previewTimer=setTimeout(()=>{if(active&&screen==='pick')startPreview();},4600);setTimeout(()=>{if(active)speak('Welcome to Rhythm Rescue!',3);},400);}
   startLoop();
  },
  leave(){active=false;backNav?.stop();clearTimeout(previewTimer);stopPreview();if(game&&!game.finished){endSong(false);}closePause();if(screen==='play')show('pick');if(raf)cancelAnimationFrame(raf);raf=0;save();},
  suspend(why){if(screen==='play')openPause(why==='hidden'?'Paused while you were away.':undefined);stopPreview();pointerHeld=false;keyHeld=false;},
  phase(){},
  checkpoint(){save();},
  sample(a,g,dt){if(!active||!Array.isArray(a)||!Array.isArray(g))return;ballSample(a,g,dt||1/800);},
  // for tests and previews
  _debug:{get screen(){return screen;},get focus(){return focus;},get levelFocus(){return levelFocus;},get game(){return game;},step,choose,onHit,onShake,startSong,finishSong,best,songTime,lag,
   setLevel(i){levelFocus=i;paintLevels();},setFocus(i){setFocus(i,false);}}
 };
})();

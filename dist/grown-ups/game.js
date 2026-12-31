/* Grown-ups: a section for adults, locked behind a secret 4-tap colour pattern
   on the ball, with one game so far: Spin or Bust, a wheel game show for 2 to 7
   players and one ball. Screens, wheel, sound and Ryan live here; rules live in core.js.
   Input: Ball2 taps (blue = left/lower, red = right/higher, green = choose,
   toss = back) through the shared tap reader, plus mouse, touch and keys
   (← or B blue, → or R red, ↓, G, Enter or Space green, Esc back). */
(function(){
 'use strict';
 const Core=window.BallZGrownUpsCore;
 const root=document.getElementById('grown-ups');
 if(!root||!Core||root.dataset.ready==='true')return;
 root.dataset.ready='true';
 const KEY='ballz-grown-ups-v1';
 const now=()=>performance.now()/1000;
 const esc=s=>String(s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
 const fmt=n=>Math.round(n).toLocaleString('en-US');
 const COLOR_NAME={b:'blue',r:'red',g:'green'};

 // ---------- saved: the pattern's hash and the last player names ----------
 function readSave(){try{const s=JSON.parse(localStorage.getItem(KEY)||'{}');return {hash:typeof s.hash==='string'?s.hash:null,names:Array.isArray(s.names)?s.names.filter(n=>typeof n==='string').slice(0,Core.MAX_PLAYERS):[]};}catch{return {hash:null,names:[]};}}
 let saved=readSave();
 function writeSave(){try{localStorage.setItem(KEY,JSON.stringify(saved));}catch{}}

 const pad=c=>`<button type="button" class="gu-pad" data-color="${c}" aria-label="${COLOR_NAME[c]}"><span></span></button>`;
 root.innerHTML=`<div class="gu-stage" data-screen="lock">
  <div class="gu-art" aria-hidden="true"></div>
  <header class="gu-top">
   <button type="button" class="gu-btn gu-home" data-gu="home"><span aria-hidden="true">‹</span> Home</button>
   <span class="gu-brand"><b>Spin</b> or <b>Bust</b></span>
   <button type="button" class="gu-btn gu-pause-btn" data-gu="pause" aria-label="Menu">II</button>
  </header>
  <section class="gu-panel gu-lock" data-for="lock">
   <p class="gu-kicker">Grown-ups only</p>
   <h1 class="gu-lock-title">Tap the secret pattern</h1>
   <div class="gu-dots" aria-live="polite"><i></i><i></i><i></i><i></i></div>
   <p class="gu-sub gu-lock-sub"></p>
   <div class="gu-pads">${pad('b')}${pad('g')}${pad('r')}</div>
  </section>
  <section class="gu-panel gu-check" data-for="check" hidden>
   <p class="gu-kicker">Grown-up check</p>
   <h1>What is <span class="gu-q"></span>?</h1>
   <div class="gu-choices"></div>
   <p class="gu-sub gu-check-sub">Tap the colour with the answer.</p>
  </section>
  <section class="gu-panel gu-menu" data-for="menu" hidden>
   <p class="gu-kicker">After hours</p>
   <h1>Grown-ups</h1>
   <div class="gu-menu-list">
    <button type="button" class="gu-tile gu-item" data-gu="spin-or-bust"><b>Spin or Bust</b><span>A wheel game show for 2 to 7. Spin the ball, bank it or risk it.</span><small>One ball · pass it on</small></button>
    <button type="button" class="gu-btn gu-item gu-quiet" data-gu="repattern">Change the pattern</button>
    <button type="button" class="gu-btn gu-item gu-quiet" data-gu="home">Lock and leave</button>
   </div>
  </section>
  <section class="gu-panel sb-players" data-for="players" hidden>
   <h1 class="sb-title">Who's playing?</h1>
   <p class="gu-sub sb-players-sub">Pass the ball. Each player picks two initials.</p>
   <div class="sb-entry">
    <div class="sb-letter" data-slot="0"><small></small><b></b></div>
    <div class="sb-letter" data-slot="1"><small></small><b></b></div>
    <ul class="sb-keys"><li><i class="gu-kb"></i>back a letter</li><li><i class="gu-kr"></i>next letter</li><li><i class="gu-kg"></i>lock it in</li><li class="sb-done-hint">Toss: that's everyone</li></ul>
   </div>
   <div class="sb-seats"></div>
   <div class="sb-row"><button type="button" class="gu-btn gu-quiet" data-gu="undo-seat">Remove last</button><button type="button" class="gu-btn gu-go" data-gu="seats-done">That's everyone</button></div>
  </section>
  <section class="gu-panel sb-version" data-for="version" hidden>
   <h1 class="sb-title">Which version tonight?</h1>
   <div class="sb-versions">
    <button type="button" class="sb-vcard" data-gu="dry" data-color="b"><span class="sb-tap"><i class="gu-kb"></i>Tap blue</span><b>No drinking</b><span>Points only. Same wheel, same steals and swaps. Most points wins.</span></button>
    <button type="button" class="sb-vcard sb-wet" data-gu="wet" data-color="r"><span class="sb-tap"><i class="gu-kr"></i>Tap red</span><b>Drinking</b><span>Points still win. Some slices add sips, and sips you win go out right away.</span></button>
   </div>
   <p class="gu-sub">Green locks it in. Anyone can pass on a drink, any time. Water counts.</p>
  </section>
  <section class="gu-panel sb-rules" data-for="rules" hidden>
   <h1 class="sb-title">How it works</h1>
   <div class="sb-rule-cols">
    <ol class="sb-rule-list">
     <li>Pass the ball. On your turn, <b>spin it like a top</b>. Spin harder and the wheel runs longer.</li>
     <li>Points go into your turn. <b class="c-b">Blue</b> banks them. <b class="c-r">Red</b> spins again.</li>
     <li>A <b class="c-r">Whammy</b> wipes the points you haven't banked.</li>
     <li><b class="c-g">Double</b> doubles your turn. <b class="c-p">Steal</b> takes points from anyone. <b class="c-c">Swap</b> trades whole scores.</li>
     <li>Robbed? Call a <b class="c-p">Showdown</b>: one toss each, higher hang time keeps the points.</li>
     <li><b class="c-o">Room vote</b>: everyone points, the winner gets the points. <b class="c-y">Mystery box</b>: keep it or hand it off.</li>
     <li>3 rounds, bigger each time, then a final all-in spin. Most points wins.</li>
    </ol>
    <div class="sb-rule-drink">
     <span class="gu-kicker">Drinking version adds</span>
     <span>Whammy: you drink 2 sips.</span>
     <span>Steal or win a Room vote: give out 2 sips.</span>
     <span>Bank 1,000 or more in one turn: give out 1 sip.</span>
     <span>Sips you win go out <b>right away</b>: pick who, then pass the ball.</span>
     <span class="sb-soft">Anyone can pass on a drink, no questions. Water counts.</span>
    </div>
   </div>
   <button type="button" class="gu-btn gu-go" data-gu="start-show">Start the show</button>
  </section>
  <section class="gu-panel sb-round" data-for="round" hidden>
   <p class="gu-kicker sb-round-k"></p>
   <h1 class="sb-round-title"></h1>
   <p class="gu-sub sb-round-line"></p>
   <div class="sb-tags"></div>
  </section>
  <section class="sb-play" data-for="play" hidden>
   <div class="sb-side">
    <p class="gu-kicker sb-turn-k">Your turn</p>
    <div class="sb-who"><span class="sb-badge"></span><div><b class="sb-who-name"></b><span class="sb-pot"></span></div></div>
    <p class="sb-prompt"></p>
    <div class="sb-power" aria-hidden="true"><span>Spin power</span><i><em></em></i></div>
    <button type="button" class="gu-btn gu-go sb-spin-btn" data-gu="spin">Hold to spin</button>
    <p class="sb-ryan" aria-live="polite"></p>
   </div>
   <div class="sb-wheel-wrap"><div class="sb-rim-glow" aria-hidden="true"></div><canvas class="sb-wheel" aria-label="Game show wheel" role="img"></canvas><div class="sb-pointer" aria-hidden="true"></div></div>
   <div class="sb-overlay" hidden><div class="sb-card"></div></div>
  </section>
  <section class="gu-panel sb-standings" data-for="standings" hidden>
   <p class="gu-kicker sb-st-k"></p>
   <h1 class="sb-st-title">Scores so far</h1>
   <ol class="sb-st-rows"></ol>
   <button type="button" class="gu-btn gu-go" data-gu="next-round">Next round</button>
  </section>
  <section class="gu-panel sb-winner" data-for="winner" hidden>
   <p class="gu-kicker">Tonight's champion</p>
   <h1 class="sb-win-title"></h1>
   <div class="sb-podium"></div>
   <div class="sb-row"><button type="button" class="gu-btn gu-go gu-item" data-gu="again">Play again, same players</button><button type="button" class="gu-btn gu-quiet gu-item" data-gu="menu">Grown-ups menu</button></div>
  </section>
  <div class="sb-board" hidden></div>
  <div class="gu-countdown" hidden aria-live="assertive"></div>
 </div>`;
 const $=s=>root.querySelector(s),$$=s=>[...root.querySelectorAll(s)];
 const stage=$('.gu-stage');

 // ---------- state ----------
 let active=false,ballReady=false,screen='lock',focus=0,timers=[];
 let lockMode='enter',entry='',firstPattern='',lockBusy=false,check=null;
 let seats=saved.names.filter(Core.validInitials).slice(0,Core.MAX_PLAYERS),editing=null,letterIdx=0;
 let drinking=false,show=null,raf=0,overlay=null,pick=0,picks=[];
 const later=(fn,ms)=>{const t=setTimeout(()=>{timers=timers.filter(x=>x!==t);fn();},ms);timers.push(t);return t;};
 const clearTimers=()=>{for(const t of timers)clearTimeout(t);timers=[];};
 const COLORS=['#ff7a59','#4fd8ff','#c77dff','#3ddc84','#ff5fa2','#ffc94a','#7aa2ff'];
 const QUESTIONS=["Who'd survive a zombie movie?","Who'd win a dance-off?","Worst driver here?","Who'd go viral first?","Who's the last one to leave a party?",
  "Who'd get lost in their own neighborhood?","Who has the most chaotic phone?","Who's secretly the most competitive?","Who would you call to bail you out?",
  "Who'd cry at a commercial?","Best cook here?","Who'd last a week without their phone?","Who gives the best advice?","Who'd be first out on a survival show?",
  "Who'd win on a real game show?","Who'd start a band?","Who'd get famous first?","Who'd lose their keys tonight?"];
 let questionDeck=[];

 // ---------- sound ----------
 const audio={ctx:null};
 function ensureAudio(){
  try{if(audio.ctx){if(audio.ctx.state==='suspended')audio.ctx.resume?.().catch(()=>{});return;}
   const AC=window.AudioContext||window.webkitAudioContext;if(!AC)return;audio.ctx=new AC();audio.master=audio.ctx.createGain();audio.master.gain.value=.6;audio.master.connect(audio.ctx.destination);}catch{}
 }
 const muted=()=>!!window.BallZMasterSound?.muted;
 function tone(f,dt,dur,{type='sine',gain=.12,slide=0}={}){
  const c=audio.ctx;if(!c||muted())return;const t=c.currentTime+dt,o=c.createOscillator(),g=c.createGain();
  o.type=type;o.frequency.setValueAtTime(f,t);if(slide)o.frequency.exponentialRampToValueAtTime(Math.max(30,f*slide),t+dur);
  g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(gain,t+.01);g.gain.exponentialRampToValueAtTime(.0005,t+dur);o.connect(g).connect(audio.master);o.start(t);o.stop(t+dur+.05);
 }
 const SFX={
  tap:c=>tone({b:392,g:523,r:659}[c]||523,0,.16,{type:'triangle'}),
  move:up=>tone(up?660:550,0,.09,{type:'triangle',gain:.08}),
  lock:()=>{tone(523,0,.12);tone(784,.08,.18);},
  open:()=>{tone(392,0,.3);tone(523,.1,.3);tone(784,.2,.5);},
  tick:()=>tone(1800,0,.03,{type:'square',gain:.035}),
  win:()=>{[523,659,784,1046,1318].forEach((f,i)=>tone(f,i*.08,.6,{gain:.1}));},
  whammy:()=>{tone(220,0,.7,{type:'sawtooth',gain:.08,slide:.4});tone(110,.05,.8,{type:'square',gain:.05,slide:.5});},
  steal:()=>{tone(880,0,.12,{type:'square',gain:.05});tone(660,.1,.12,{type:'square',gain:.05});tone(440,.2,.25,{type:'square',gain:.05});},
  bank:()=>{for(let i=0;i<6;i++)tone(1400+i*120,i*.05,.12,{type:'triangle',gain:.06});},
  drum:()=>{for(let i=0;i<14;i++)tone(90,i*.07,.06,{type:'square',gain:.05});}
 };
 const sfx=(n,...a)=>{try{ensureAudio();SFX[n]?.(...a);}catch{}};

 // ---------- Ryan ----------
 // Recorded clips only, one after another. Names are read as two letter clips.
 const voiceQueue=[];let voicePlaying=null;
 // Ryan says each initial as its own recorded letter name.
 const LETTER_NAMES='Ay Bee See Dee Ee Eff Jee Aitch Eye Jay Kay Ell Em En Oh Pee Cue Are Ess Tee You Vee Double-you Ex Why Zee'.split(' ');
 const clipFor=text=>{const k=String(text).trim().toLowerCase().replace(/[.!?]+$/,'');return window.BallZVoicePack?.[k]||null;};
 function playNext(){
  if(voicePlaying||!voiceQueue.length)return;
  const item=voiceQueue.shift();if(!item?.src||muted()){playNext();return;}
  try{
   const a=new Audio(item.src);a.volume=.75;voicePlaying=a;let ended=false;
   const done=()=>{if(ended)return;ended=true;if(voicePlaying===a)voicePlaying=null;later(playNext,60);};
   a.onended=done;a.onerror=done;
   // Letter clips end in a second of quiet; the next one starts as the letter finishes.
   if(item.letter)a.ontimeupdate=()=>{if(a.duration&&a.currentTime>=a.duration-.95)done();};
   Promise.resolve(a.play()).catch(done);
  }catch{voicePlaying=null;}
 }
 function say(...parts){
  const text=parts.map((p,i)=>/^[A-Z]{2}$/.test(p)&&i<parts.length-1?p+',':i>0&&/^[A-Z]{2}$/.test(parts[i-1])?p[0].toLowerCase()+p.slice(1):p).join(' ');$('.sb-ryan').textContent=text?'Ryan: “'+text+'”':'';
  voiceQueue.length=0;try{voicePlaying?.pause();}catch{}voicePlaying=null;
  for(const p of parts){if(/^[A-Z]{2}$/.test(p)){voiceQueue.push({src:clipFor(LETTER_NAMES[p.charCodeAt(0)-65]),letter:true},{src:clipFor(LETTER_NAMES[p.charCodeAt(1)-65]),letter:true});}else voiceQueue.push({src:clipFor(p)});}
  playNext();
 }

 // ---------- screens ----------
 function showScreen(id){
  screen=id;stage.dataset.screen=id;
  for(const s of $$('[data-for]'))s.hidden=s.dataset.for!==id;
  $('.sb-board').hidden=!show||!['play','round','standings'].includes(id);
  focus=0;paintFocus();navQuietUntil=now()+.35;
 }
 const items=()=>$$(`[data-for="${screen}"] .gu-item`);
 function paintFocus(){items().forEach((b,i)=>b.classList.toggle('gu-focus',i===focus));}
 function moveFocus(d){const list=items();if(!list.length)return;focus=Math.max(0,Math.min(list.length-1,focus+d));paintFocus();sfx('move',d>0);}

 // ---------- the lock ----------
 function openLock(){
  saved=readSave();entry='';lockBusy=false;
  if(!saved.hash){openCheck();return;}
  lockMode='enter';paintLock();showScreen('lock');
 }
 function paintLock(note=''){
  $('.gu-lock-title').textContent=lockMode==='enter'?'Tap the secret pattern':lockMode==='set'?'Make a secret pattern':'Tap it once more';
  $('.gu-lock-sub').textContent=note||(lockMode==='enter'?'Four taps on the ball.':lockMode==='set'?'Pick any 4 taps: blue, green or red. Kids should not see this.':'The same 4 taps, to be sure.');
  $$('.gu-dots i').forEach((d,i)=>{d.dataset.c=entry[i]||'';});
 }
 function lockTap(c){
  if(lockBusy||entry.length>=Core.PATTERN_LENGTH)return;
  entry+=c;sfx('tap',c);paintLock();
  if(entry.length<Core.PATTERN_LENGTH)return;
  lockBusy=true;const done=entry;
  later(()=>{
   lockBusy=false;entry='';
   if(lockMode==='enter'){if(Core.matches(done,saved.hash))unlock();else paintLock();}
   else if(lockMode==='set'){firstPattern=done;lockMode='confirm';paintLock();}
   else if(done===firstPattern){saved.hash=Core.hashPattern(done);writeSave();firstPattern='';unlock();}
   else{firstPattern='';lockMode='set';paintLock("Those didn't match. Make it again.");}
  },320);
 }
 function startSetPattern(){lockMode='set';entry='';firstPattern='';paintLock();showScreen('lock');}
 function unlock(){sfx('open');showScreen('menu');}
 function openCheck(){
  check=Core.grownUpCheck();
  $('.gu-q').textContent=check.question;$('.gu-check-sub').textContent='Tap the colour with the answer.';
  const order=['b','g','r'];
  $('.gu-choices').innerHTML=check.choices.map((n,i)=>`<button type="button" class="gu-choice" data-color="${order[i]}" data-n="${n}"><span class="gu-k gu-k${order[i]}">${COLOR_NAME[order[i]]}</span><b>${n}</b></button>`).join('');
  showScreen('check');
 }
 function checkPick(c){
  if(!check)return;const b=$(`.gu-choice[data-color="${c}"]`);if(!b)return;
  const right=Number(b.dataset.n)===check.answer;check=null;
  if(right){sfx('lock');startSetPattern();}
  else{$('.gu-check-sub').textContent='Not quite. Ask a grown-up.';later(goHome,1600);}
 }

 // ---------- players: two initials each, arcade style ----------
 function openPlayers(){
  editing=seats.length<Core.MAX_PLAYERS?['A','A']:null;letterIdx=0;
  if(editing&&seats.length)editing=[seats[seats.length-1][0],'A'];
  paintSeats();showScreen('players');say('Welcome to Spin or Bust!');
 }
 function paintSeats(){
  const L=Core.LETTERS;
  $$('.sb-letter').forEach((el,i)=>{
   const ch=editing?editing[i]:'';el.dataset.state=!editing?'off':i<letterIdx?'locked':i===letterIdx?'picking':'waiting';
   el.querySelector('b').textContent=ch||'';
   const k=L.indexOf(ch);el.querySelector('small').textContent=editing&&i===letterIdx?L[(k+25)%26]+'   '+L[(k+1)%26]:i<letterIdx?'locked':'';
  });
  $('.sb-players-sub').textContent=editing?`Player ${seats.length+1}: pick two initials.`:'Seven players. That is the most the show takes.';
  $('.sb-seats').innerHTML=[...Array(Core.MAX_PLAYERS)].map((_,i)=>{const s=seats[i];const now=i===seats.length&&editing;
   return `<div class="sb-seat" data-state="${s?'ready':now?'now':'empty'}" style="--c:${COLORS[i]}"><b>${s?esc(s):now?esc(editing.join('').slice(0,letterIdx)||'_'):'+'}</b><small>${s?'Ready':now?'Picking':'Player '+(i+1)}</small></div>`;}).join('');
  $('.sb-done-hint').hidden=seats.length<2;
  $('[data-gu="seats-done"]').disabled=seats.length<2;
 }
 function letterStep(d){if(!editing)return;const L=Core.LETTERS,k=L.indexOf(editing[letterIdx]);editing[letterIdx]=L[(k+d+26)%26];sfx('move',d>0);paintSeats();}
 function letterSet(ch){if(!editing)return;editing[letterIdx]=ch;letterLock();}
 function letterLock(){
  if(!editing)return;sfx('lock');
  if(letterIdx===0){letterIdx=1;paintSeats();return;}
  seats.push(editing.join(''));letterIdx=0;
  editing=seats.length<Core.MAX_PLAYERS?['A','A']:null;paintSeats();
  if(!editing)later(seatsDone,700);
 }
 function undoSeat(){if(letterIdx===1){letterIdx=0;}else if(seats.length){seats.pop();if(!editing)editing=['A','A'];}paintSeats();}
 function seatsDone(){if(seats.length<2)return;saved.names=seats.slice();writeSave();paintVersion();showScreen('version');}

 // ---------- version and rules ----------
 function paintVersion(){$$('.sb-vcard').forEach(b=>b.classList.toggle('sb-picked',(b.dataset.gu==='wet')===drinking));}
 function setVersion(wet){drinking=wet;sfx('move',wet);paintVersion();}
 function openRules(){stage.dataset.drinking=String(drinking);showScreen('rules');say('Spin the ball to spin the wheel. Then bank it, or spin again!');}
 function startShow(){
  show=Core.createShow(seats,{drinking});stage.dataset.drinking=String(drinking);questionDeck=[];
  nextRound();
 }

 // ---------- rounds ----------
 function nextRound(){
  const w=Core.startRound(show),fin=Core.isFinal(show);
  $('.sb-round-k').textContent=fin?'The last spin':'Round '+show.round+' of 3';
  $('.sb-round-title').textContent=w.name;$('.sb-round-line').textContent=w.line;
  $('.sb-tags').innerHTML=w.tags.map(t=>`<span>${esc(t)}</span>`).join('');
  paintBoard();showScreen('round');sfx('drum');
  say(fin?"Final spin! Who's going all in?":['Round one. Warm up!','Round two. The stakes go up!','Round three. High rollers!'][show.round-1]);
  later(()=>{if(screen==='round')beginTurn();},3600);
 }
 function beginTurn(){
  Core.startTurn(show);wheelState.slices=Core.wheelFor(show).wheel;
  showScreen('play');closeOverlay();if(!raf)loop();
  const p=show.players[show.cur];
  if(show.phase==='allin'){openAllIn();return;}
  readyToSpin();
  const lead=Core.leader(show)===show.cur&&show.spins===0&&show.round>1;
  say(p.ini,lead?"You're in the lead!":"You're up!");
 }
 function readyToSpin(){
  spinning=false;spinTrigger.reset();holdAt=0;paintSide();
 }
 function paintSide(){
  const p=show.players[show.cur],fin=Core.isFinal(show);
  $('.sb-turn-k').textContent=fin?(p.allIn?'Final spin · all in':'Final spin · playing safe'):'Your turn · round '+show.round;
  const badge=$('.sb-badge');badge.textContent=p.ini;badge.style.setProperty('--c',COLORS[show.cur]);
  $('.sb-who-name').textContent=p.ini+', spin it!';
  $('.sb-pot').textContent=fin?'Score: '+fmt(p.score):show.pot?'This turn: '+fmt(show.pot)+' · not banked':'Banked: '+fmt(p.score);
  $('.sb-prompt').textContent=ballReady?'Spin the ball in your hands like a top. Spin harder and the wheel runs longer.':'Hold Space or the button, then let go. Longer hold, longer spin.';
  $('.sb-spin-btn').hidden=false;
  paintBoard();
 }
 function paintBoard(){
  if(!show)return;
  const lead=Core.leader(show);
  $('.sb-board').innerHTML=show.players.map((p,i)=>`<div class="sb-chip${i===show.cur&&screen==='play'?' sb-cur':''}${i===lead?' sb-lead':''}" style="--c:${COLORS[i]}"><b>${esc(p.ini)}</b><span>${fmt(p.score)}</span>${show.drinking&&p.sips?`<em>${p.sips} sip${p.sips>1?'s':''}</em>`:''}</div>`).join('');
 }

 // ---------- the wheel ----------
 const canvas=$('.sb-wheel'),wctx=canvas.getContext?.('2d')||null;
 const wheelState={angle:0,from:0,to:0,start:0,ms:0,slices:Core.ROUNDS[0].wheel,lastPeg:0,flap:0,target:0};
 let spinning=false,holdAt=0;
 const spinTrigger=Core.createSpinTrigger();
 const SLICE={points:['#2a1748','#3b2163'],double:'#16a35a',whammy:'#d8263a',steal:'#7a3fd0',swap:'#1690c4',vote:'#e0761c',mystery:'#c8962a'};
 function startSpin(power){
  if(spinning||screen!=='play'||overlay||!show)return;
  spinning=true;ensureAudio();$('.sb-spin-btn').hidden=true;
  const k=Core.pickSlice(show),plan=Core.spinPlan(power),n=wheelState.slices.length,step=360/n;
  const reduce=window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  const cur=((wheelState.angle%360)+360)%360,want=((360-k*step)%360+360)%360;
  wheelState.from=wheelState.angle;wheelState.to=wheelState.angle+plan.turns*360+((want-cur+360)%360);
  wheelState.start=performance.now();wheelState.ms=reduce?400:plan.ms;wheelState.target=k;
  $('.sb-power em').style.width=Math.round(30+power*70)+'%';
  say(power>.6?'Give it a big spin!':'Spin it!');
  loop();
 }
 function loop(){
  raf=0;if(!active)return;
  const t=performance.now();
  if(spinning){
   const u=Math.min(1,(t-wheelState.start)/wheelState.ms),e=1-Math.pow(1-u,3.4);
   wheelState.angle=wheelState.from+(wheelState.to-wheelState.from)*e;
   const peg=Math.floor(wheelState.angle/(360/wheelState.slices.length));
   if(peg!==wheelState.lastPeg){wheelState.lastPeg=peg;wheelState.flap=1;sfx('tick');}
   if(u>=1){spinning=false;later(()=>landed(wheelState.target),450);}
  }
  wheelState.flap*=.82;
  drawWheel(t/1000);
  if(screen==='play')raf=requestAnimationFrame(loop);
 }
 function drawWheel(time){
  if(!wctx)return;
  const css=canvas.clientWidth||600,dpr=Math.min(2,window.devicePixelRatio||1),W=Math.round(css*dpr);
  if(canvas.width!==W){canvas.width=W;canvas.height=W;}
  const c=wctx,R=W/2,n=wheelState.slices.length,step=Math.PI*2/n,rot=wheelState.angle*Math.PI/180;
  c.setTransform(1,0,0,1,0,0);c.clearRect(0,0,W,W);c.translate(R,R);
  // gold rim with chasing bulbs
  const rim=R*.985,inner=R*.86;
  let g=c.createRadialGradient(0,0,inner,0,0,rim);g.addColorStop(0,'#7a5310');g.addColorStop(.35,'#f9e19a');g.addColorStop(.6,'#d9a531');g.addColorStop(1,'#6b4609');
  c.beginPath();c.arc(0,0,rim,0,Math.PI*2);c.fillStyle=g;c.fill();
  c.save();c.rotate(rot);
  for(let i=0;i<n;i++){
   const s=wheelState.slices[i],a0=-Math.PI/2+i*step-step/2,a1=a0+step;
   c.beginPath();c.moveTo(0,0);c.arc(0,0,inner,a0,a1);c.closePath();
   const base=s.kind==='points'?SLICE.points[i%2]:SLICE[s.kind];
   const sg=c.createRadialGradient(0,0,inner*.15,0,0,inner);sg.addColorStop(0,shade(base,.55));sg.addColorStop(.75,base);sg.addColorStop(1,shade(base,-.35));
   c.fillStyle=sg;c.fill();c.lineWidth=W*.006;c.strokeStyle='#f2d27a';c.stroke();
   c.save();c.rotate(a0+step/2+Math.PI/2);
   const big=s.kind==='points'||s.kind==='mystery',size=(s.kind==='mystery'?.2:big?.105:s.label.length>5?.066:.08)*R;
   c.font=`950 ${size}px system-ui, -apple-system, 'Segoe UI', sans-serif`;c.textAlign='center';c.textBaseline='middle';
   c.fillStyle=s.kind==='mystery'?'#2a1a05':big?'#ffd970':'#ffffff';c.shadowColor='#000a';c.shadowBlur=s.kind==='mystery'?0:W*.01;
   // Keep every label upright as the wheel turns.
   const mid=((a0+step/2+rot)%(Math.PI*2)+Math.PI*2)%(Math.PI*2),down=mid>0&&mid<Math.PI;
   if(big){c.save();c.translate(0,-inner*.72);if(down)c.rotate(Math.PI);c.fillText(s.label,0,0);c.restore();}
   else{c.save();c.translate(0,-inner*.6);const left=mid>Math.PI/2&&mid<Math.PI*1.5;c.rotate(left?Math.PI/2:-Math.PI/2);c.fillText(s.label,0,0);c.restore();}
   c.shadowBlur=0;c.restore();
  }
  // pegs
  for(let i=0;i<n;i++){const a=-Math.PI/2+i*step-step/2;c.beginPath();c.arc(Math.cos(a)*inner*.965,Math.sin(a)*inner*.965,W*.011,0,Math.PI*2);c.fillStyle='#fff6d6';c.fill();}
  c.restore();
  const bulbs=28;
  for(let i=0;i<bulbs;i++){
   const a=i/bulbs*Math.PI*2,on=(Math.floor(time*6)+i)%2===0||spinning&&(Math.floor(time*14)+i)%3===0;
   const x=Math.cos(a)*(inner+rim)/2,y=Math.sin(a)*(inner+rim)/2,r=W*.012;
   const bg=c.createRadialGradient(x,y,0,x,y,r*2.4);bg.addColorStop(0,on?'#fffbe6':'#8a6a2a');bg.addColorStop(.4,on?'#ffd66b':'#5a4214');bg.addColorStop(1,'#0000');
   c.fillStyle=bg;c.beginPath();c.arc(x,y,r*2.4,0,Math.PI*2);c.fill();
  }
  // glass sheen
  g=c.createLinearGradient(-R,-R,R,R);g.addColorStop(0,'#ffffff22');g.addColorStop(.45,'#ffffff05');g.addColorStop(1,'#00000030');
  c.beginPath();c.arc(0,0,inner,0,Math.PI*2);c.fillStyle=g;c.fill();
  // hub: a Ball2 (red top, blue bottom, green seam)
  const h=R*.2;c.save();c.beginPath();c.arc(0,0,h,0,Math.PI*2);c.clip();
  let hg=c.createLinearGradient(0,-h,0,h);hg.addColorStop(0,'#ff6a78');hg.addColorStop(.47,'#d82a3c');hg.addColorStop(.47,'#3ddc84');hg.addColorStop(.53,'#3ddc84');hg.addColorStop(.53,'#2f6fe0');hg.addColorStop(1,'#163d96');
  c.fillStyle=hg;c.fillRect(-h,-h,h*2,h*2);
  hg=c.createRadialGradient(-h*.35,-h*.45,0,0,0,h*1.1);hg.addColorStop(0,'#ffffffaa');hg.addColorStop(.35,'#ffffff10');hg.addColorStop(1,'#00000066');c.fillStyle=hg;c.fillRect(-h,-h,h*2,h*2);c.restore();
  c.beginPath();c.arc(0,0,h,0,Math.PI*2);c.lineWidth=W*.012;c.strokeStyle='#f2d27a';c.stroke();
  $('.sb-pointer').style.transform=`translateX(-50%) rotate(${-wheelState.flap*22}deg)`;
 }
 function shade(hex,amt){const n=parseInt(hex.slice(1),16);let r=n>>16,g=n>>8&255,b=n&255;const f=x=>Math.round(amt>0?x+(255-x)*amt:x*(1+amt));return `rgb(${f(r)},${f(g)},${f(b)})`;}

 // ---------- results ----------
 function landed(index){
  const r=Core.land(show,index),s=r.slice,p=show.players[show.cur];paintSide();paintBoard();
  if(r.next==='final-result'){
   if(s.kind==='whammy'&&p.allIn){sfx('whammy');say(p.ini,'Lost it all!');}else if(s.kind==='double'){sfx('win');say('Double! Your turn just doubled!');}else{sfx('bank');say('Big money!');}
   const what=s.kind==='points'?'+'+fmt(s.value):s.kind==='double'?(p.allIn?'Score doubled':'+1,000'):p.allIn?'Lost it all':'Safe. No change';
   openOverlay({kind:s.kind==='whammy'?'whammy':s.kind==='double'?'double':'points',head:s.kind==='points'?'+'+fmt(s.value):s.kind.toUpperCase()+'!',line:`${p.ini}: ${what}. Score now ${fmt(p.score)}.`,
    drink:r.sips?`${p.ini}, ${r.sips} sips. Or pass.`:'',actions:[{c:'g',label:'Next player',run:()=>afterTurn()}]});
   return;
  }
  if(s.kind==='points'){sfx('bank');say(s.value>=1000?'Big money!':'Nice!');choice('+'+fmt(s.value),'points');}
  else if(s.kind==='double'){sfx('win');say('Double! Your turn just doubled!');choice('DOUBLE!','double');}
  else if(s.kind==='whammy'){sfx('whammy');say(r.lost?"Whammy! It's all gone!":'Ouch. Whammy!');
   openOverlay({kind:'whammy',head:'WHAMMY!',line:r.lost?`${p.ini} loses this turn's ${fmt(r.lost)}. Banked points are safe.`:`Nothing to lose this time, ${p.ini}. Turn over.`,
    drink:r.sips?`${p.ini}, ${r.sips} sips. Or pass, no questions.`:'',actions:[{c:'g',label:'Pass the ball',run:()=>afterTurn()}]});}
  else if(s.kind==='steal'){sfx('steal');say('Steal! Pick who to rob.');openPicker('steal');}
  else if(s.kind==='swap'){say('Swap! Trade scores with anyone.');openPicker('swap');}
  else if(s.kind==='vote'){say('Room vote! On three, everybody point!');if(!questionDeck.length)questionDeck=QUESTIONS.slice().sort(()=>Math.random()-.5);overlayQuestion=questionDeck.shift();openPicker('vote');}
  else if(s.kind==='mystery'){say('Mystery box! Keep it, or give it away.');openPicker('mystery');}
 }
 let overlayQuestion='';
 function choice(head,kind){
  const p=show.players[show.cur];
  openOverlay({kind,head,line:`This turn: ${fmt(show.pot)}. Not banked yet. Room, tell ${p.ini} what to do.`,
   actions:[{c:'b',label:'Bank it',sub:'+'+fmt(show.pot)+' to '+p.ini,run:doBank},{c:'r',label:'Spin again',sub:'Risk it',run:spinAgain}]});
  if(kind==='points')later(()=>{if(overlay&&overlay.kind===kind)say('Bank it, or spin again?');},1300);
 }
 function doBank(){
  const p=show.players[show.cur],r=Core.bank(show);sfx('bank');paintBoard();say('Banked!');
  if(r.give){openGive(show.cur,r.give,()=>afterTurn());return;}
  openOverlay({kind:'banked',head:'BANKED',line:`${p.ini} banks ${fmt(r.amount)}. Score: ${fmt(p.score)}.`,actions:[{c:'g',label:'Next player',run:()=>afterTurn()}]});
  later(()=>{if(overlay?.kind==='banked')afterTurn();},2600);
 }
 function spinAgain(){closeOverlay();readyToSpin();if(show.spins>=3)say(show.players[show.cur].ini,"You're on a hot streak. Somebody stop them!");}
 function afterTurn(){
  closeOverlay();const r=Core.endTurn(show);
  if(r==='turn'){beginTurn();return;}
  if(r==='winner'){showWinner();return;}
  showStandings();
 }
 function afterSpecial(){paintBoard();const ph=Core.afterSpecial(show);if(ph==='choice')choice('Your turn goes on','points');else{closeOverlay();readyToSpin();}}

 // Player pickers: steal, swap, vote, mystery and giving out sips.
 function openPicker(kind){
  const cur=show.cur,p=show.players[cur];
  picks=kind==='vote'?show.players.map((_,i)=>i):kind==='mystery'?show.players.map((_,i)=>i):kind==='swap'?[-1,...Core.others(show)]:Core.others(show);
  if(kind==='steal'){const rich=picks.filter(i=>show.players[i].score>0);if(!rich.length){openOverlay({kind:'steal',head:'STEAL',line:'Nobody has banked points yet. Nothing to take.',actions:[{c:'g',label:'Keep going',run:afterSpecial}]});return;}picks=rich;}
  pick=kind==='swap'?Math.max(0,picks.indexOf(Core.leader(show))):kind==='mystery'?picks.indexOf(cur):0;if(pick<0)pick=0;
  const v=show.last.slice.value;
  const head={steal:'STEAL '+fmt(v),swap:'SWAP!',vote:'ROOM VOTE · '+fmt(v),mystery:'MYSTERY BOX'}[kind];
  const line={steal:`${p.ini}, pick who to rob.`,swap:`${p.ini} trades whole scores with anyone. Or keeps their own.`,vote:overlayQuestion,mystery:`${p.ini}, open it yourself or hand it to anyone. Could be a jackpot. Could be a Whammy.`}[kind];
  const sub={steal:'On three, everyone looks at the victim.',swap:'',vote:`Count of three, everyone points. ${p.ini} picks who the room chose.`,mystery:''}[kind];
  overlay={kind,head,line,sub,picker:true,drink:kind==='steal'&&show.drinking?'Then give out 2 sips':kind==='vote'&&show.drinking?'The winner gives out 2 sips':''};
  paintOverlay();
 }
 function pickerChoose(){
  const kind=overlay.kind,who=picks[pick],p=show.players[show.cur];
  if(kind==='steal'){const r=Core.steal(show,who);sfx('steal');paintBoard();
   const victim=show.players[who];
   const next=()=>r.give?openGive(show.cur,r.give,afterSpecial):afterSpecial();
   if(ballReady&&r.amount>0)openOverlay({kind:'steal',head:`${p.ini} STOLE ${fmt(r.amount)}`,line:`${victim.ini}, let it go, or call a Showdown? One toss each. Higher hang time keeps the ${fmt(r.amount)}.`,
     actions:[{c:'b',label:'Let it go',run:next},{c:'r',label:'Showdown!',run:()=>startShowdown(next)}]});
   else openOverlay({kind:'steal',head:`${p.ini} STOLE ${fmt(r.amount)}`,line:`From ${victim.ini}. Score now ${fmt(p.score)}.`,actions:[{c:'g',label:'Keep going',run:next}]});
  }else if(kind==='swap'){if(who>=0){Core.swap(show,who);sfx('steal');}paintBoard();
   openOverlay({kind:'swap',head:who>=0?'SWAPPED':'KEPT',line:who>=0?`${p.ini} and ${show.players[who].ini} traded scores.`:`${p.ini} keeps their own score.`,actions:[{c:'g',label:'Keep going',run:afterSpecial}]});}
  else if(kind==='vote'){const r=Core.vote(show,who);sfx('win');paintBoard();
   const w=show.players[who];const next=()=>r.give?openGive(who,r.give,afterSpecial):afterSpecial();
   openOverlay({kind:'vote',head:`${w.ini} WINS THE VOTE`,line:`+${fmt(r.amount)} to ${w.ini}.`,actions:[{c:'g',label:'Keep going',run:next}]});}
  else if(kind==='mystery'){
   openOverlay({kind:'mystery',head:'OPENING…',line:`${show.players[who].ini} gets the box.`,actions:[]});sfx('drum');
   later(()=>{const r=Core.mystery(show,who),t=show.players[who];paintBoard();
    if(r.kind==='whammy'){sfx('whammy');say("Oh no. It's a Whammy!");}else{sfx('win');say('Jackpot!');}
    openOverlay({kind:r.kind==='whammy'?'whammy':'mystery',head:r.kind==='jackpot'?'JACKPOT!':r.kind==='points'?'+'+fmt(r.amount):'WHAMMY!',
     line:r.kind==='whammy'?`${t.ini} loses ${fmt(-r.amount)} banked points.`:`+${fmt(r.amount)} to ${t.ini}.`,drink:r.sips?`${t.ini}, ${r.sips} sips. Or pass.`:'',actions:[{c:'g',label:'Keep going',run:afterSpecial}]});},1300);}
  else if(kind==='give')giveOne(who);
 }
 // Showdown: thief tosses, then the victim. Exact hang time from the ball.
 let showdownState=null;
 function startShowdown(next){
  showdownState={next,turn:'thief',hang:{},measure:null};
  say('Showdown! Highest toss keeps the points!');tossPrompt();
 }
 function tossPrompt(){
  const s=show.lastSteal,who=showdownState.turn==='thief'?s.thief:s.victim,p=show.players[who];
  showdownState.measure=Core.createMeasure('hang');
  openOverlay({kind:'showdown',head:'SHOWDOWN',line:`${p.ini}, toss it straight up and catch it.`,sub:showdownState.hang.thief!=null?`${show.players[s.thief].ini} got ${showdownState.hang.thief.toFixed(2)} s`:'Higher hang time keeps the points.',actions:[]});
  later(()=>say('Toss it high!'),600);
 }
 function showdownSample(a,g,dt){
  const m=showdownState?.measure;if(!m||m.done)return;m.push(a,g,dt);
  if(!m.done)return;
  const s=show.lastSteal;showdownState.hang[showdownState.turn]=m.value;showdownState.measure=null;
  if(showdownState.turn==='thief'){showdownState.turn='victim';later(tossPrompt,900);return;}
  const showdownState0=showdownState.hang,r=Core.showdown(show,showdownState0.thief,showdownState0.victim),next=showdownState.next;showdownState=null;paintBoard();
  const v=show.players[s.victim],t=show.players[s.thief],h=showdownState0;sfx(r.victimWins?'win':'steal');
  openOverlay({kind:'showdown',head:r.victimWins?`${v.ini} TAKES IT BACK`:`${t.ini} KEEPS IT`,line:`${t.ini} ${h.thief.toFixed(2)} s vs ${v.ini} ${h.victim.toFixed(2)} s.`,actions:[{c:'g',label:'Keep going',run:next}]});
 }
 // Giving out sips: one sip at a time, right away.
 let giveState=null;
 function openGive(giver,n,done){
  giveState={giver,left:n,done,given:{}};picks=show.players.map((_,i)=>i).filter(i=>i!==giver);pick=0;
  say('Give out your sips!');
  overlay={kind:'give',head:`${show.players[giver].ini}: give out ${n} sip${n>1?'s':''}`,line:'Right now, then pass the ball. One each, or all to one person.',picker:true,drink:'Drinking version'};paintOverlay();
 }
 function giveOne(who){
  giveState.given[who]=(giveState.given[who]||0)+1;show.players[who].sips++;giveState.left--;sfx('tap','r');paintBoard();
  if(giveState.left>0){overlay.head=`${show.players[giveState.giver].ini}: ${giveState.left} more sip${giveState.left>1?'s':''}`;paintOverlay();return;}
  const done=giveState.done;giveState=null;later(done,500);
 }
 // Final round: all in or play it safe.
 function openAllIn(){
  const p=show.players[show.cur];paintSide();
  openOverlay({kind:'final',head:`${p.ini}, all in?`,line:`All in: a Double doubles your ${fmt(p.score)}, a Whammy takes it all. Safe: a Double is +1,000, a Whammy costs nothing.`,
   actions:[{c:'b',label:'Play it safe',sub:'Just this spin',run:()=>{Core.setAllIn(show,false);say('Playing it safe.');closeOverlay();readyToSpin();}},
    {c:'r',label:'All in',sub:fmt(p.score)+' on the line',run:()=>{Core.setAllIn(show,true);say(p.ini,'All in! Here we go!');closeOverlay();readyToSpin();}}]});
 }
 function showStandings(){
  $('.sb-st-k').textContent='After round '+show.round;
  $('.sb-st-rows').innerHTML=Core.standings(show).map((p,n)=>`<li style="--c:${COLORS[p.i]}"><span>${n+1}</span><b>${esc(p.ini)}</b><em>${fmt(p.score)}</em>${show.drinking&&p.sips?`<small>${p.sips} sips</small>`:''}</li>`).join('');
  $('[data-gu="next-round"]').textContent=show.round>=3?'Final spin':'Next round';
  showScreen('standings');
 }
 function showWinner(){
  const s=Core.standings(show),top=s[0],tie=s[1]&&s[1].score===top.score;
  $('.sb-win-title').textContent=tie?"It's a tie!":top.ini+' wins!';
  const order=[s[1],s[0],s[2]].filter(Boolean),H={0:'2',1:'1',2:'3'};
  $('.sb-podium').innerHTML=order.map((p,k)=>`<div class="sb-step" data-place="${s.indexOf(p)+1}" style="--c:${COLORS[p.i]}"><b>${esc(p.ini)}</b><div><strong>${s.indexOf(p)+1}</strong><span>${fmt(p.score)}</span></div></div>`).join('');
  void H;showScreen('winner');sfx('win');if(!tie)say(top.ini,'Wins Spin or Bust!');else say("That's the game!");
 }

 // ---------- overlay cards ----------
 function openOverlay(o){overlay=o;paintOverlay();}
 function closeOverlay(){overlay=null;$('.sb-overlay').hidden=true;}
 function paintOverlay(){
  const o=overlay,box=$('.sb-overlay'),card=$('.sb-card');if(!o){box.hidden=true;return;}
  box.hidden=false;box.dataset.kind=o.kind;
  let html=`<h2 class="sb-head">${esc(o.head)}</h2>${o.line?`<p class="sb-line">${esc(o.line)}</p>`:''}${o.sub?`<p class="sb-sub">${esc(o.sub)}</p>`:''}`;
  if(o.picker){
   html+=`<div class="sb-picks">${picks.map((i,k)=>{const p=i>=0?show.players[i]:null;const tag=o.kind==='mystery'&&i===show.cur?'Keep it':o.kind==='give'&&giveState?.given[i]?'+'+giveState.given[i]+' sip':'';
    return `<button type="button" class="sb-pick${k===pick?' sb-on':''}" data-pick="${k}" style="--c:${p?COLORS[i]:'#ffffff'}"><b>${p?esc(p.ini):'—'}</b><span>${p?fmt(p.score):'Keep mine'}</span>${tag?`<em>${tag}</em>`:''}</button>`;}).join('')}</div>`;
   const verb={steal:'take it',swap:'swap',vote:'award it',mystery:'hand it over',give:'give a sip'}[o.kind];
   html+=`<p class="sb-keyline"><i class="gu-kb"></i><i class="gu-kr"></i> move <i class="gu-kg"></i> ${verb}</p>`;
  }
  if(o.drink)html+=`<p class="sb-drink">${esc(o.drink)}</p>`;
  if(o.actions?.length)html+=`<div class="sb-acts">${o.actions.map((a,k)=>`<button type="button" class="sb-act" data-act="${k}" data-color="${a.c}"><span class="sb-tap"><i class="gu-k${a.c}"></i>Tap ${COLOR_NAME[a.c]}</span><b>${esc(a.label)}</b>${a.sub?`<small>${esc(a.sub)}</small>`:''}</button>`).join('')}</div>`;
  card.innerHTML=html;
 }
 function overlayAct(color){
  const o=overlay;if(!o)return;
  if(o.picker){if(color==='b'){pick=(pick-1+picks.length)%picks.length;sfx('move',false);paintOverlay();}else if(color==='r'){pick=(pick+1)%picks.length;sfx('move',true);paintOverlay();}else pickerChoose();return;}
  const a=o.actions?.find(x=>x.c===color)||(color==='g'&&o.actions?.length===1?o.actions[0]:null);
  if(a){sfx('lock');a.run();}
 }

 // ---------- navigation ----------
 function goHome(){closePause();clearTimers();if(typeof window.showPage==='function')window.showPage('home');else location.hash='#home';}
 function back(){
  if(screen==='lock'&&lockMode!=='enter'&&saved.hash){showScreen('menu');return;}
  if(['lock','check','menu'].includes(screen))goHome();
  else if(screen==='players')showScreen('menu');
  else if(screen==='version')openPlayers();
  else if(screen==='rules')showScreen('version');
  else if(screen==='winner')showScreen('menu');
  else openPause();
 }
 let pauseMenu=null;
 const pauseOpen=()=>!!pauseMenu?.open;
 function openPause(){
  if(pauseOpen()||spinning)return;
  pauseMenu??=window.BallZPauseMenu?.create({owner:'grown-ups',game:'Spin or Bust',host:stage,ready:()=>ballReady,onBack:()=>closePause()});
  if(!pauseMenu){showScreen('menu');return;}
  const inTurn=show&&screen==='play';
  pauseMenu.show({title:'Paused',actions:[
   {id:'resume',label:'Keep playing',sub:'Back to the wheel',primary:true,run:()=>closePause()},
   inTurn?{id:'skip',label:'Skip this turn',sub:'Unbanked points are lost',countdown:false,run:()=>{closePause();show.pot=0;afterTurn();}}:null,
   {id:'quit',label:'End game',sub:'See the final scores',run:()=>{closePause();if(show)showWinner();else showScreen('menu');}}
  ].filter(Boolean)});
 }
 function closePause(){pauseMenu?.hide();navQuietUntil=now()+.6;}

 // One action handler for ball taps and keys: left (blue), right (red), select (green), back (toss).
 function act(a,source='keys'){
  if(pauseOpen()){pauseMenu.action(a,'ball');return;}
  // A toss on the players screen means "That's everyone", as the screen says.
  if(a==='back'&&source==='ball'&&screen==='players'){if(seats.length>=2)seatsDone();return;}
  if(a==='back'){back();return;}
  const color=Core.ACTION_COLOR[a];
  if(screen==='lock'){if(color)lockTap(color);}
  else if(screen==='check'){if(color)checkPick(color);}
  else if(screen==='menu'||screen==='winner'){if(a==='select')items()[focus]?.click();else moveFocus(a==='right'?1:-1);}
  else if(screen==='players'){if(!editing){if(a==='select')seatsDone();}else if(a==='left')letterStep(-1);else if(a==='right')letterStep(1);else letterLock();}
  else if(screen==='version'){if(a==='left')setVersion(false);else if(a==='right')setVersion(true);else openRules();}
  else if(screen==='rules'){if(a==='select')startShow();}
  else if(screen==='round'){if(a==='select'){clearTimers();beginTurn();}}
  else if(screen==='standings'){if(a==='select')nextRound();}
  else if(screen==='play'){if(overlay)overlayAct(color);}
 }

 root.addEventListener('click',e=>{
  ensureAudio();
  const p=e.target.closest('.gu-pad');if(p){lockTap(p.dataset.color);return;}
  const ch=e.target.closest('.gu-choice');if(ch){checkPick(ch.dataset.color);return;}
  const pk=e.target.closest('[data-pick]');if(pk&&overlay?.picker){pick=+pk.dataset.pick;pickerChoose();return;}
  const ac=e.target.closest('[data-act]');if(ac&&overlay){overlayAct(ac.dataset.color);return;}
  const b=e.target.closest('[data-gu]');if(!b)return;
  const x=b.dataset.gu;
  if(x==='home')goHome();
  else if(x==='pause')(['lock','check','menu','players','version','rules','winner'].includes(screen)?back():openPause());
  else if(x==='spin-or-bust')openPlayers();
  else if(x==='repattern')startSetPattern();
  else if(x==='undo-seat')undoSeat();
  else if(x==='seats-done')seatsDone();
  else if(x==='dry'){setVersion(false);openRules();}
  else if(x==='wet'){setVersion(true);openRules();}
  else if(x==='start-show')startShow();
  else if(x==='next-round')nextRound();
  else if(x==='again'){startShow();}
  else if(x==='menu')showScreen('menu');
 });
 // Hold to spin with a mouse, finger or Space: the longer the hold, the harder the spin.
 const spinBtn=$('.sb-spin-btn');
 const holdStart=()=>{if(screen==='play'&&!overlay&&!spinning&&!holdAt){holdAt=now();}};
 const holdEnd=()=>{if(!holdAt)return;const held=now()-holdAt;holdAt=0;startSpin(Core.clamp(held/1.5,.15,1));};
 spinBtn.addEventListener('pointerdown',e=>{e.preventDefault();holdStart();});
 spinBtn.addEventListener('pointerup',holdEnd);spinBtn.addEventListener('pointerleave',holdEnd);
 window.addEventListener('keydown',e=>{
  if(!active||e.defaultPrevented||e.altKey||e.ctrlKey||e.metaKey)return;
  if(pauseOpen()){pauseMenu.keydown(e);return;}
  const k=e.key.length===1?e.key.toLowerCase():e.key;
  if(screen==='players'&&editing&&/^[a-z]$/.test(k)){e.preventDefault();letterSet(k.toUpperCase());return;}
  if(screen==='play'&&!overlay&&(k===' '||k==='Enter')){e.preventDefault();if(!e.repeat)holdStart();return;}
  const a=k==='Escape'?'back':(k==='ArrowLeft'||k==='b')?'left':(k==='ArrowRight'||k==='r')?'right':(k==='ArrowDown'||k==='g'||k==='Enter'||k===' ')?'select':k==='ArrowUp'?'left':null;
  if(!a)return;
  e.preventDefault();if(e.repeat&&a!=='left'&&a!=='right')return;ensureAudio();act(a);
 });
 window.addEventListener('keyup',e=>{if(active&&screen==='play'&&(e.key===' '||e.key==='Enter')){e.preventDefault();holdEnd();}});

 // ---------- Ball2 ----------
 const Menu=window.BallZMenuMotion,Net=window.BallZInternet;
 const nav=Menu?.ButtonNavigation&&Net?.MotionInput&&typeof ImpactDetector!=='undefined'&&typeof ShakeDetector!=='undefined'?new Menu.ButtonNavigation(new Net.MotionInput({Impact:ImpactDetector,Shake:ShakeDetector}),ShakeDetector,{tossChoice:true}):null;
 let navOn=false,navQuietUntil=0;
 // While the wheel waits for a spin, spins, or a Showdown toss is measured, taps don't count.
 const ballBusy=()=>!pauseOpen()&&screen==='play'&&(spinning||!!showdownState||!overlay);
 function navSample(a,g,dt,up){
  if(!nav)return;
  if(now()<navQuietUntil||spinning||showdownState){if(navOn){navOn=false;nav.stop();}return;}
  if(!navOn){navOn=true;nav.setGameplayPause?.(false);nav.start();}
  nav.push(a,g,dt,up);
  const {action}=nav.frame();if(!action)return;
  if(action==='fault'){nav.start();return;}
  // Waiting for a spin, only a toss counts (pause).
  if(screen==='play'&&!overlay&&!pauseOpen()&&action!=='back')return;
  act(action,'ball');
  // After a toss, let the catch settle so it can't count as a second toss on the next screen.
  if(!pauseOpen())navQuietUntil=Math.max(navQuietUntil,now()+(action==='back'?.9:.25));
 }

 window.BallZGrownUps={
  enter(){active=true;clearTimers();closePause();show=null;closeOverlay();openLock();},
  leave(){active=false;clearTimers();closePause();nav?.stop();navOn=false;if(raf)cancelAnimationFrame(raf);raf=0;spinning=false;showdownState=null;voiceQueue.length=0;try{voicePlaying?.pause();}catch{}
   entry='';screen='lock';},
  suspend(){if(screen==='play'&&!spinning)openPause();},
  phase(ready){ballReady=!!ready;if(!ready){nav?.stop();navOn=false;}if(screen==='play'&&!overlay&&show)paintSide();},
  checkpoint(){},
  sample(a,g,dt){
   if(!active||!Array.isArray(a)||!Array.isArray(g))return;
   if(!ballReady){ballReady=true;if(screen==='play'&&show&&!overlay)paintSide();}
   const step=Number.isFinite(dt)&&dt>0&&dt<.05?dt:1/800;
   if(showdownState&&!pauseOpen())showdownSample(a,g,step);
   else if(screen==='play'&&!overlay&&!spinning&&!pauseOpen()&&show){const f=spinTrigger.push(g,step);if(f)startSpin(f.power);}
   let up=[0,1,0];try{if(typeof invRotate==='function')up=invRotate([0,1,0]);}catch{}
   navSample(a,g,step,up);
  },
  _debug:{get screen(){return screen;},get lockMode(){return lockMode;},get entry(){return entry;},get show(){return show;},get overlay(){return overlay;},get seats(){return seats;},get editing(){return editing;},get spinning(){return spinning;},
   act,lockTap,checkPick,openPlayers,letterStep,letterLock,seatsDone,setVersion,openRules,startShow,beginTurn,startSpin,landed,overlayAct,openPause,showWinner,showStandings,
   finishSpin(){wheelState.start=-1e9;},drawWheel,get check(){return check;}}
 };
 void ballBusy;
})();

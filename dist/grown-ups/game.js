/* Grown-ups: a section for adults, locked behind a secret 4-tap colour pattern
   on the ball, with one game so far: Prove It. Screens and input live here;
   rules and measurements live in core.js.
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
   <span class="gu-brand">Grown-ups</span>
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
    <button type="button" class="gu-tile gu-item" data-gu="prove-it"><b>Prove It</b><span>Bid on what you can do with the ball. Then back it up.</span><small>2 or more players</small></button>
    <button type="button" class="gu-btn gu-item gu-quiet" data-gu="repattern">Change the pattern</button>
    <button type="button" class="gu-btn gu-item gu-quiet" data-gu="home">Lock and leave</button>
   </div>
  </section>
  <section class="gu-panel gu-players" data-for="players" hidden>
   <p class="gu-kicker">Prove It</p>
   <h1>Who's playing?</h1>
   <div class="gu-count"><button type="button" class="gu-btn gu-step" data-gu="fewer" aria-label="Fewer players">−</button><output class="gu-count-n">2</output><button type="button" class="gu-btn gu-step" data-gu="more" aria-label="More players">+</button></div>
   <div class="gu-names"></div>
   <button type="button" class="gu-btn gu-go" data-gu="players-ok">Deal me in</button>
  </section>
  <section class="gu-panel gu-bid" data-for="bid" hidden>
   <div class="gu-card"><p class="gu-kicker gu-c-kind"></p><h2 class="gu-c-title"></h2><p class="gu-c-line"></p></div>
   <div class="gu-table"><span class="gu-pot"><small>Pot</small><b></b></span><span class="gu-high"><small>Bid to beat</small><b></b></span></div>
   <p class="gu-turn"></p>
   <div class="gu-picker">
    <button type="button" class="gu-btn gu-step gu-lower" data-gu="lower" aria-label="Lower">−</button>
    <div class="gu-pick"><b class="gu-pick-n"></b><span class="gu-pick-u"></span></div>
    <button type="button" class="gu-btn gu-step gu-higher" data-gu="higher" aria-label="Higher">+</button>
   </div>
   <div class="gu-bid-actions"><button type="button" class="gu-btn gu-go" data-gu="lock-bid">Lock bid</button><button type="button" class="gu-btn gu-call" data-gu="call">Prove it!</button></div>
   <p class="gu-legend"><span class="gu-k gu-kb">Blue</span> lower <span class="gu-k gu-kr">Red</span> higher <span class="gu-k gu-kg">Green</span> lock. Go below the bid to call it.</p>
  </section>
  <section class="gu-panel gu-prove" data-for="prove" hidden>
   <p class="gu-kicker gu-p-title"></p>
   <h1 class="gu-p-who"></h1>
   <p class="gu-p-line"></p>
   <div class="gu-live"><b class="gu-live-n"></b><span class="gu-live-u"></span></div>
   <p class="gu-p-status"></p>
   <button type="button" class="gu-btn gu-go gu-p-ready" data-gu="ready">Ready</button>
  </section>
  <section class="gu-panel gu-vote" data-for="vote" hidden>
   <p class="gu-kicker gu-v-title"></p>
   <h1 class="gu-v-who"></h1>
   <p class="gu-v-line"></p>
   <p class="gu-sub gu-v-note"></p>
   <div class="gu-vote-row"><button type="button" class="gu-btn gu-no" data-gu="missed"><span class="gu-k gu-kb">Blue</span> Missed it</button><button type="button" class="gu-btn gu-yes" data-gu="made"><span class="gu-k gu-kr">Red</span> Made it</button></div>
  </section>
  <section class="gu-panel gu-result" data-for="result" hidden>
   <p class="gu-kicker gu-r-kind"></p>
   <h1 class="gu-r-head"></h1>
   <p class="gu-r-line"></p>
   <p class="gu-r-pot"></p>
   <ol class="gu-rows"></ol>
   <button type="button" class="gu-btn gu-go" data-gu="next">Next challenge</button>
  </section>
  <section class="gu-panel gu-final" data-for="final" hidden>
   <p class="gu-kicker">Final scores</p>
   <h1 class="gu-f-head"></h1>
   <ol class="gu-rows gu-f-rows"></ol>
   <div class="gu-final-actions"><button type="button" class="gu-btn gu-go gu-item" data-gu="again">Play again</button><button type="button" class="gu-btn gu-item gu-quiet" data-gu="menu">Grown-ups menu</button></div>
  </section>
  <div class="gu-countdown" hidden aria-live="assertive"></div>
 </div>`;
 const $=s=>root.querySelector(s),$$=s=>[...root.querySelectorAll(s)];
 const stage=$('.gu-stage');

 // ---------- state ----------
 let active=false,ballReady=false,screen='lock',focus=0,timers=[];
 let lockMode='enter',entry='',firstPattern='',lockBusy=false,check=null;
 let names=saved.names.length?saved.names.slice():['',''],game=null;
 let pickVal=0,pickCall=false,measure=null,proving='ready',raf=0;
 const later=(fn,ms)=>{const t=setTimeout(()=>{timers=timers.filter(x=>x!==t);fn();},ms);timers.push(t);return t;};
 const clearTimers=()=>{for(const t of timers)clearTimeout(t);timers=[];};

 // ---------- sound ----------
 const audio={ctx:null};
 function ensureAudio(){
  try{if(audio.ctx){if(audio.ctx.state==='suspended')audio.ctx.resume?.().catch(()=>{});return;}
   const AC=window.AudioContext||window.webkitAudioContext;if(!AC)return;audio.ctx=new AC();audio.master=audio.ctx.createGain();audio.master.gain.value=.6;audio.master.connect(audio.ctx.destination);}catch{}
 }
 function tone(f,dt,dur,{type='sine',gain=.12}={}){
  const c=audio.ctx;if(!c||window.BallZMasterSound?.muted)return;const t=c.currentTime+dt,o=c.createOscillator(),g=c.createGain();
  o.type=type;o.frequency.value=f;g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(gain,t+.01);g.gain.exponentialRampToValueAtTime(.0005,t+dur);o.connect(g).connect(audio.master);o.start(t);o.stop(t+dur+.05);
 }
 const SFX={
  tap:c=>tone({b:392,g:523,r:659}[c]||523,0,.16,{type:'triangle'}),
  move:up=>tone(up?660:550,0,.1,{type:'triangle',gain:.09}),
  lock:()=>{tone(523,0,.12);tone(784,.08,.18);},
  open:()=>{tone(392,0,.3);tone(523,.1,.3);tone(784,.2,.5);},
  count:go=>tone(go?988:660,0,go?.45:.18,{type:'square',gain:.06}),
  win:()=>{[523,659,784,1046].forEach((f,i)=>tone(f,i*.09,.5,{gain:.1}));},
  lose:()=>{tone(311,0,.35,{type:'sawtooth',gain:.05});tone(233,.18,.5,{type:'sawtooth',gain:.05});}
 };
 const sfx=(n,...a)=>{try{ensureAudio();SFX[n]?.(...a);}catch{}};

 // ---------- screens ----------
 function show(id){
  screen=id;stage.dataset.screen=id;
  for(const s of $$('[data-for]'))s.hidden=s.dataset.for!==id;
  focus=0;paintFocus();
  navQuietUntil=now()+.35;
 }
 const items=()=>$$(`[data-for="${screen}"] .gu-item`);
 function paintFocus(){const list=items();list.forEach((b,i)=>b.classList.toggle('gu-focus',i===focus));}
 function moveFocus(d){const list=items();if(!list.length)return;focus=Math.max(0,Math.min(list.length-1,focus+d));paintFocus();sfx('move',d>0);}

 // ---------- the lock ----------
 function openLock(){
  saved=readSave();entry='';lockBusy=false;
  if(!saved.hash){openCheck();return;}
  lockMode='enter';paintLock();show('lock');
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
   if(lockMode==='enter'){
    // Wrong pattern: the dots just clear. No hint, no count.
    if(Core.matches(done,saved.hash))unlock();else paintLock();
   }else if(lockMode==='set'){firstPattern=done;lockMode='confirm';paintLock();}
   else if(done===firstPattern){saved.hash=Core.hashPattern(done);writeSave();firstPattern='';unlock();}
   else{firstPattern='';lockMode='set';paintLock("Those didn't match. Make it again.");}
  },320);
 }
 function startSetPattern(){lockMode='set';entry='';firstPattern='';paintLock();show('lock');}
 function unlock(){sfx('open');show('menu');}

 // One sum before the first pattern is made, so a curious kid can't set it.
 function openCheck(){
  check=Core.grownUpCheck();
  $('.gu-q').textContent=check.question;$('.gu-check-sub').textContent='Tap the colour with the answer.';
  const order=['b','g','r'];
  $('.gu-choices').innerHTML=check.choices.map((n,i)=>`<button type="button" class="gu-choice" data-color="${order[i]}" data-n="${n}"><span class="gu-k gu-k${order[i]}">${COLOR_NAME[order[i]]}</span><b>${n}</b></button>`).join('');
  show('check');
 }
 function checkPick(c){
  if(!check)return;const b=$(`.gu-choice[data-color="${c}"]`);if(!b)return;
  const right=Number(b.dataset.n)===check.answer;check=null;
  if(right){sfx('lock');startSetPattern();}
  else{sfx('lose');$('.gu-check-sub').textContent='Not quite. Ask a grown-up.';later(goHome,1600);}
 }

 // ---------- players ----------
 function paintPlayers(){
  $('.gu-count-n').textContent=names.length;
  const box=$('.gu-names'),have=$$('.gu-name');
  if(have.length!==names.length){
   box.innerHTML=names.map((n,i)=>`<label class="gu-name-row"><span>${i+1}</span><input class="gu-name" type="text" maxlength="16" autocomplete="off" spellcheck="false" data-i="${i}" placeholder="Player ${i+1}" value="${esc(n)}"></label>`).join('');
  }
 }
 function setCount(n){
  n=Math.max(1,Math.min(Core.MAX_PLAYERS,n));if(n===names.length)return;
  syncNames();while(names.length<n)names.push('');names.length=n;paintPlayers();sfx('move',true);
 }
 function syncNames(){for(const el of $$('.gu-name'))names[+el.dataset.i]=el.value.trim();}
 function playersOk(){
  syncNames();saved.names=names.slice();writeSave();
  game=Core.createGame(names);newRound();
 }

 // ---------- bidding ----------
 function newRound(){
  Core.nextRound(game,{ballReady});pickCall=false;pickVal=game.challenge.open;
  paintBid();show('bid');
 }
 const nameOf=i=>game.players[i].name;
 const amount=(c,v)=>Core.fmtValue(c,v)+' '+Core.unitFor(c,v);
 function paintBid(){
  const c=game.challenge,h=Core.high(game),min=Core.minBid(game);
  if(!pickCall)pickVal=Math.max(min,Math.min(c.max,pickVal));
  $('.gu-c-kind').textContent=c.vote?(c.noBall?'No ball connected · the room decides':'The room decides'):'The ball decides';
  $('.gu-c-title').textContent=c.title;$('.gu-c-line').textContent=c.line;
  $('.gu-pot b').textContent=fmt(game.pot);
  $('.gu-high b').textContent=h?nameOf(h.p)+' · '+amount(c,h.value):'Open the bidding';
  $('.gu-turn').innerHTML=`<b>${esc(nameOf(game.turn))}</b>, ${h?'raise it or call it.':'open the bidding.'}`;
  stage.dataset.call=String(pickCall);
  $('.gu-pick-n').textContent=pickCall?'Prove it!':Core.fmtValue(c,pickVal);
  $('.gu-pick-u').textContent=pickCall?nameOf(h.p)+' has to back it up':Core.unitFor(c,pickVal);
  $('.gu-call').hidden=!Core.canCall(game);
  $('.gu-legend').lastChild.textContent=Core.canCall(game)?' lock. Go below the bid to call it.':' lock.';
 }
 function lower(){
  if(pickCall)return;const c=game.challenge,min=Core.minBid(game);
  if(pickVal-c.step<min-1e-9){if(Core.canCall(game)){pickCall=true;sfx('move',false);paintBid();}return;}
  pickVal=Core.roundTo(pickVal-c.step,2);sfx('move',false);paintBid();
 }
 function higher(){
  const c=game.challenge;
  if(pickCall){pickCall=false;pickVal=Core.minBid(game);}else pickVal=Math.min(c.max,Core.roundTo(pickVal+c.step,2));
  sfx('move',true);paintBid();
 }
 function lockBid(){
  if(pickCall){callIt();return;}
  if(!Core.bid(game,pickVal))return;sfx('lock');
  if(game.phase==='prove'){startProve();return;}
  pickVal=Core.minBid(game);paintBid();navQuietUntil=now()+.35;
 }
 function callIt(){if(!Core.call(game))return;sfx('lose');startProve();}

 // ---------- backing it up ----------
 function startProve(){
  const c=game.challenge,h=Core.high(game),who=nameOf(game.bidder);
  if(c.vote){
   $('.gu-v-title').textContent=c.title;
   $('.gu-v-who').innerHTML=`${esc(who)}: ${esc(amount(c,h.value))}`;
   $('.gu-v-line').textContent=c.line;
   $('.gu-v-note').textContent=(c.noBall?'No ball connected, so the room decides. ':'')+'Go! Then everyone else votes.';
   show('vote');return;
  }
  proving='ready';measure=null;
  $('.gu-p-title').textContent=c.title;
  $('.gu-p-who').innerHTML=`${esc(who)}: ${esc(amount(c,h.value))}`;
  $('.gu-p-line').textContent=c.line;
  $('.gu-live-n').textContent='';$('.gu-live-u').textContent='';
  $('.gu-p-status').textContent='Tap green when you are ready.';
  $('.gu-p-ready').hidden=false;
  show('prove');
 }
 function readyGo(){
  if(screen!=='prove'||proving!=='ready')return;
  proving='count';$('.gu-p-ready').hidden=true;$('.gu-p-status').textContent='Get set…';
  const cd=$('.gu-countdown');let n=3;
  const tick=()=>{
   if(screen!=='prove'||proving!=='count'){cd.hidden=true;return;}
   if(n>0){cd.hidden=false;cd.textContent=n;sfx('count',false);n--;later(tick,800);return;}
   cd.textContent='Go!';sfx('count',true);later(()=>{cd.hidden=true;},600);
   const c=game.challenge;
   measure=Core.createMeasure(c.measure,{Impact:typeof ImpactDetector!=='undefined'?ImpactDetector:null,seconds:c.seconds||5});
   proving='live';measure.at=now();
   $('.gu-p-status').textContent={spin:'Spin it!',hang:'Toss it when you like.',taps:'Tap tap tap!',tosses:'Toss and catch!',still:'Hold still…'}[c.measure];
   paintLive();loop();
  };
  tick();
 }
 function paintLive(){
  if(!measure)return;const c=game.challenge,m=measure,left=Math.max(0,(c.seconds||0)-m.clock);
  let n=m.value,dp=c.dp;
  if(c.measure==='hang'&&!m.done){$('.gu-live-n').textContent=m.started?'In the air':'…';$('.gu-live-u').textContent='';return;}
  $('.gu-live-n').textContent=Number(n).toFixed(dp);
  $('.gu-live-u').textContent=Core.unitFor(c,n)+(c.seconds&&!m.done?' · '+left.toFixed(1)+' s left':'');
 }
 function loop(){
  raf=0;if(!active||screen!=='prove'||proving!=='live')return;
  paintLive();
  if(measure?.done){finishMeasure();return;}
  raf=requestAnimationFrame(loop);
 }
 function finishMeasure(){
  proving='done';const c=game.challenge,h=Core.high(game),v=measure.value;
  paintLive();
  settle(Core.hit(c,v,h.value),v);
 }
 function vote(made){if(screen!=='vote')return;settle(made,null);}
 function settle(made,measured){
  const r=Core.settle(game,made,measured);if(!r)return;
  made?sfx('win'):sfx('lose');
  later(()=>paintResult(),measured==null?0:900);
 }
 function paintResult(){
  const c=game.challenge,r=game.last,who=nameOf(r.bidder),n=game.players.length;
  $('.gu-r-kind').textContent=c.title;
  stage.dataset.made=String(r.made);
  $('.gu-r-head').textContent=r.made?`${who} proved it!`:`${who} came up short`;
  $('.gu-r-line').textContent=r.measured==null?`Bid ${amount(c,r.bid)}. The room says ${r.made?'yes':'no'}.`:`Bid ${amount(c,r.bid)}. The ball measured ${Core.fmtMeasured(c,r.measured)} ${Core.unitFor(c,r.measured)}.`;
  const share=n>1?Math.floor(r.pot/(n-1)):0;
  $('.gu-r-pot').textContent=r.made?`${who} takes the pot: +${fmt(r.pot)}`:n>1?`Everyone else splits the pot: +${fmt(share)} each`:'The pot goes nowhere.';
  paintRows($('.gu-result .gu-rows'));
  show('result');
 }
 function paintRows(ol){
  const lead=Core.standings(game)[0]?.score||0;
  ol.innerHTML=Core.standings(game).map(p=>`<li${p.score===lead&&lead>0?' class="gu-lead"':''}><span>${esc(p.name)}</span><b>${fmt(p.score)}</b></li>`).join('');
 }
 function showFinal(){
  if(!game){show('menu');return;}
  const s=Core.standings(game),top=s[0];
  $('.gu-f-head').textContent=top&&top.score>0?(s[1]&&s[1].score===top.score?"It's a tie":`${top.name} wins`):'Nobody scored';
  paintRows($('.gu-f-rows'));show('final');
 }

 // ---------- navigation ----------
 function goHome(){closePause();clearTimers();if(typeof window.showPage==='function')window.showPage('home');else location.hash='#home';}
 function back(){
  if(screen==='lock'&&lockMode!=='enter'&&saved.hash){show('menu');return;}
  if(['lock','check','menu'].includes(screen))goHome();
  else if(screen==='players')show('menu');
  else if(screen==='final')show('menu');
  else openPause();
 }
 let pauseMenu=null;
 const pauseOpen=()=>!!pauseMenu?.open;
 function openPause(){
  if(pauseOpen())return;
  if(screen==='prove'&&proving!=='ready'){proving='ready';measure=null;$('.gu-countdown').hidden=true;startProve();}
  pauseMenu??=window.BallZPauseMenu?.create({owner:'grown-ups',game:'Prove It',host:stage,ready:()=>ballReady,onBack:()=>closePause()});
  if(!pauseMenu){show('menu');return;}
  const inRound=game&&['bid','prove','vote'].includes(screen);
  pauseMenu.show({title:'Paused',actions:[
   {id:'resume',label:'Keep playing',sub:'Back to the table',primary:true,run:()=>closePause()},
   inRound?{id:'skip',label:'Skip this one',sub:'New challenge, no points',countdown:false,run:()=>{closePause();newRound();}}:null,
   {id:'quit',label:'End game',sub:'See the final scores',run:()=>{closePause();showFinal();}}
  ].filter(Boolean)});
 }
 function closePause(){pauseMenu?.hide();navQuietUntil=now()+.6;}

 // One action handler for ball taps and keys: left (blue), right (red), select (green), back.
 function act(a){
  if(pauseOpen()){pauseMenu.action(a,'ball');return;}
  if(a==='back'){back();return;}
  const color=Core.ACTION_COLOR[a];
  if(screen==='lock'){if(color)lockTap(color);}
  else if(screen==='check'){if(color)checkPick(color);}
  else if(screen==='menu'||screen==='final'){if(a==='select')items()[focus]?.click();else moveFocus(a==='right'?1:-1);}
  else if(screen==='players'){if(a==='left')setCount(names.length-1);else if(a==='right')setCount(names.length+1);else playersOk();}
  else if(screen==='bid'){if(a==='left')lower();else if(a==='right')higher();else lockBid();}
  else if(screen==='prove'){if(a==='select')readyGo();}
  else if(screen==='vote'){if(a==='left')vote(false);else if(a==='right')vote(true);}
  else if(screen==='result'){if(a==='select')newRound();}
 }

 root.addEventListener('click',e=>{
  ensureAudio();
  const p=e.target.closest('.gu-pad');if(p){lockTap(p.dataset.color);return;}
  const ch=e.target.closest('.gu-choice');if(ch){checkPick(ch.dataset.color);return;}
  const b=e.target.closest('[data-gu]');if(!b)return;
  const x=b.dataset.gu;
  if(x==='home')goHome();
  else if(x==='pause')(['lock','check','menu','players','final'].includes(screen)?back():openPause());
  else if(x==='prove-it'){paintPlayers();show('players');}
  else if(x==='repattern')startSetPattern();
  else if(x==='fewer')setCount(names.length-1);
  else if(x==='more')setCount(names.length+1);
  else if(x==='players-ok')playersOk();
  else if(x==='lower')lower();
  else if(x==='higher')higher();
  else if(x==='lock-bid')lockBid();
  else if(x==='call')callIt();
  else if(x==='ready')readyGo();
  else if(x==='made')vote(true);
  else if(x==='missed')vote(false);
  else if(x==='next')newRound();
  else if(x==='again'){game=Core.createGame(game?game.players.map(p=>p.name):names);newRound();}
  else if(x==='menu')show('menu');
 });
 window.addEventListener('keydown',e=>{
  if(!active||e.defaultPrevented||e.altKey||e.ctrlKey||e.metaKey)return;
  if(pauseOpen()){pauseMenu.keydown(e);return;}
  const typing=e.target?.classList?.contains('gu-name');
  if(typing&&e.key!=='Enter'&&e.key!=='Escape')return;
  if(typing&&e.key==='Enter'){e.preventDefault();playersOk();return;}
  const k=e.key.length===1?e.key.toLowerCase():e.key;
  const a=k==='Escape'?'back':(k==='ArrowLeft'||k==='b')?'left':(k==='ArrowRight'||k==='r')?'right':(k==='ArrowDown'||k==='g'||k==='Enter'||k===' ')?'select':k==='ArrowUp'&&(screen==='menu'||screen==='final')?'left':null;
  if(k==='p'&&screen==='bid'){e.preventDefault();callIt();return;}
  if(!a)return;
  e.preventDefault();if(e.repeat&&a!=='left'&&a!=='right')return;ensureAudio();act(a);
 });

 // ---------- Ball2 ----------
 // Taps go through the shared BallZ tap reader, so they mean the same as everywhere else.
 // While a challenge is being measured, the reader is off and the raw samples go to the measure.
 const Menu=window.BallZMenuMotion,Net=window.BallZInternet;
 const nav=Menu?.ButtonNavigation&&Net?.MotionInput&&typeof ImpactDetector!=='undefined'&&typeof ShakeDetector!=='undefined'?new Menu.ButtonNavigation(new Net.MotionInput({Impact:ImpactDetector,Shake:ShakeDetector}),ShakeDetector,{tossChoice:true}):null;
 let navOn=false,navQuietUntil=0;
 const measuring=()=>screen==='prove'&&(proving==='count'||proving==='live'||proving==='done')&&!pauseOpen();
 function navSample(a,g,dt,up){
  if(!nav)return;
  if(measuring()||now()<navQuietUntil){if(navOn){navOn=false;nav.stop();}return;}
  if(!navOn){navOn=true;nav.setGameplayPause?.(false);nav.start();}
  nav.push(a,g,dt,up);
  const {action}=nav.frame();if(!action)return;
  if(action==='fault'){nav.start();return;}
  act(action);
  if(!pauseOpen())navQuietUntil=Math.max(navQuietUntil,now()+.25);
 }

 window.BallZGrownUps={
  enter(){active=true;clearTimers();closePause();game=null;openLock();},
  leave(){active=false;clearTimers();closePause();nav?.stop();navOn=false;if(raf)cancelAnimationFrame(raf);raf=0;measure=null;proving='ready';
   // Leaving locks the section again.
   entry='';screen='lock';},
  suspend(){if(screen==='prove'&&proving!=='ready')openPause();},
  phase(ready){ballReady=!!ready;if(!ready){nav?.stop();navOn=false;}},
  checkpoint(){},
  sample(a,g,dt,q){
   if(!active||!Array.isArray(a)||!Array.isArray(g))return;
   if(!ballReady)ballReady=true;
   const step=Number.isFinite(dt)&&dt>0&&dt<.05?dt:1/800;
   if(measuring()&&proving==='live'&&measure&&!measure.done)measure.push(a,g,step);
   let up=[0,1,0];try{if(typeof invRotate==='function')up=invRotate([0,1,0]);}catch{}
   navSample(a,g,step,up);
  },
  _debug:{get screen(){return screen;},get game(){return game;},get lockMode(){return lockMode;},get entry(){return entry;},get pick(){return {value:pickVal,call:pickCall};},get measure(){return measure;},get proving(){return proving;},act,lockTap,checkPick,playersOk,setCount,newRound,lower,higher,lockBid,callIt,readyGo,vote,finishMeasure,showFinal,get check(){return check;}}
 };
})();

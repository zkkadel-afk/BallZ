/* Pass Party: screens, input, sound and Ryan for the pass-the-ball party
   game. Rules and ball readers live in core.js.
   One player or a whole room: each player does quick ball challenges until
   one is missed, loses a heart and passes the ball on. Every few turns a
   Hot Potato Bomb round sends one ticking ball around the room.
   Input: Ball2 motion (spin, toss, shake, slap, still, colour taps), or
   keys and on-screen buttons without a ball. */
(function(){
 'use strict';
 const Core=window.BallZPassPartyCore;
 const root=document.getElementById('pass-party');
 if(!root||!Core||root.dataset.ready==='true')return;
 root.dataset.ready='true';
 const now=()=>performance.now()/1000;
 const esc=s=>String(s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
 const hearts=p=>'<span class="pp-hearts" aria-label="'+p.hearts+' hearts">'+Array.from({length:Core.HEARTS},(_,i)=>`<i class="${i<p.hearts?'pp-on':''}"></i>`).join('')+'</span>';
 const COLOR_NAME={blue:'Blue',red:'Red',green:'Green'};

 root.innerHTML=`<div class="pp-stage" data-screen="front" data-input="mouse">
  <div class="pp-bg" aria-hidden="true"><i></i><i></i><i></i></div>
  <header class="pp-top">
   <button type="button" class="pp-btn pp-home" data-pp="home"><span aria-hidden="true">‹</span> Home</button>
   <div class="pp-brand">Pass Party</div>
   <button type="button" class="pp-btn pp-pause-btn" data-pp="pause" aria-label="Menu">II</button>
  </header>
  <section class="pp-panel pp-front" data-for="front">
   <p class="pp-kicker">One ball · Any number of players</p>
   <h1 class="pp-title">Pass Party</h1>
   <p class="pp-sub">Quick ball challenges. Miss one, pass the ball.</p>
   <button type="button" class="pp-btn pp-big pp-go pp-menu-item" data-pp="start">Start</button>
   <p class="pp-best" hidden></p>
  </section>
  <section class="pp-panel pp-players" data-for="players" hidden>
   <h2>Who's playing?</h2>
   <form class="pp-add" autocomplete="off"><input class="pp-name-in" maxlength="18" placeholder="Type a name" aria-label="Player name"><button type="submit" class="pp-btn">Add</button></form>
   <ol class="pp-roster"></ol>
   <p class="pp-sub pp-roster-tip"></p>
   <button type="button" class="pp-btn pp-big pp-go" data-pp="play">Play</button>
  </section>
  <section class="pp-panel pp-up" data-for="up" hidden>
   <p class="pp-kicker pp-up-kicker">Your turn</p>
   <h2 class="pp-up-name"></h2>
   <div class="pp-up-hearts"></div>
   <p class="pp-sub pp-up-tip">Get the ball, then tap green</p>
   <button type="button" class="pp-btn pp-big pp-go" data-pp="go">Go</button>
  </section>
  <section class="pp-panel pp-play" data-for="play" hidden>
   <div class="pp-word"></div>
   <div class="pp-move-host"></div>
   <div class="pp-pad" hidden></div>
   <button type="button" class="pp-btn pp-big pp-do" data-pp="do" hidden></button>
   <div class="pp-timer"><i></i></div>
   <p class="pp-result" aria-live="assertive"></p>
  </section>
  <section class="pp-panel pp-bomb" data-for="bomb" hidden>
   <p class="pp-kicker">Bomb round</p>
   <div class="pp-bomb-art" aria-hidden="true"><span class="pp-fuse"><i></i></span><b class="pp-bomb-ball"></b></div>
   <h2 class="pp-bomb-word">Hot Potato Bomb</h2>
   <p class="pp-sub pp-bomb-tip"></p>
   <div class="pp-lock" hidden><b></b><span></span></div>
   <button type="button" class="pp-btn pp-big pp-go" data-pp="light">Light the fuse</button>
   <button type="button" class="pp-btn pp-big pp-pass" data-pp="pass" hidden>Pass</button>
  </section>
  <section class="pp-panel pp-pick" data-for="pick" hidden>
   <div class="pp-boom" aria-hidden="true">BOOM!</div>
   <h2>Who had the bomb?</h2>
   <div class="pp-pick-list" role="listbox" aria-label="Players"></div>
  </section>
  <section class="pp-panel pp-final" data-for="final" hidden>
   <p class="pp-kicker pp-final-kicker">Game over</p>
   <h2 class="pp-final-title"></h2>
   <table class="pp-table"><thead><tr><th>Player</th><th>Hearts</th><th>Wins</th><th>Best toss</th><th>Best spin</th></tr></thead><tbody></tbody></table>
   <div class="pp-final-actions"><button type="button" class="pp-btn pp-big pp-go pp-menu-item" data-pp="again">Play again</button><button type="button" class="pp-btn pp-big pp-menu-item" data-pp="players">Change players</button><button type="button" class="pp-btn pp-big pp-menu-item" data-pp="home">Home</button></div>
  </section>
  <aside class="pp-side" hidden><ol></ol></aside>
  <p class="pp-nav-hint" hidden></p>
  <div class="pp-flash" aria-hidden="true"></div>
 </div>`;
 const $=s=>root.querySelector(s);
 const stage=$('.pp-stage');

 // ---------- names and best streak, kept on this device ----------
 const KEY='ballz-pass-party-v1';
 let saved={names:[],best:0};
 try{const v=JSON.parse(localStorage.getItem(KEY)||'{}');saved={names:Core.cleanNames(v.names),best:Number.isFinite(v.best)&&v.best>0?Math.floor(v.best):0};}catch{}
 const save=()=>{try{localStorage.setItem(KEY,JSON.stringify(saved));}catch{}};
 let names=saved.names.length?[...saved.names]:['Player 1','Player 2'];

 // ---------- state ----------
 let active=false,ballReady=false,raf=0,lastFrame=0,paused=false,timers=[];
 let screen='front',screenAt=now(),players=[],turn=0,turnsDone=0,streak=0,soloRun=0;
 let ch=null,chId='',chEnds=0,chTotal=1,chOver=false,lastChallenge='';
 let bomb=null,lastTick=0,panicSaid=0,catchAt=-9,pickFocus=0,menuFocus=0,blueTaps=[];
 const later=(fn,ms)=>{const id=setTimeout(()=>{timers=timers.filter(x=>x!==id);if(active&&!paused)fn();},ms);timers.push(id);return id;};
 const clearTimers=()=>{for(const id of timers)clearTimeout(id);timers=[];};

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
 function noise(at,dur,{freq=800,gain=.4,slide=.2}={}){const c=audio.ctx;if(!c||muted())return;const s=c.createBufferSource();s.buffer=audio.noise;const f=c.createBiquadFilter();f.type='lowpass';f.frequency.setValueAtTime(freq,at);f.frequency.exponentialRampToValueAtTime(Math.max(40,freq*slide),at+dur);const g=c.createGain();g.gain.setValueAtTime(gain,at);g.gain.exponentialRampToValueAtTime(.0005,at+dur);s.connect(f).connect(g).connect(audio.master);s.start(at);s.stop(at+dur+.05);}
 const SFX={
  blip(up=true){const t=audio.ctx.currentTime;tone(up?740:587,t,.1,{type:'triangle',gain:.12});},
  go(){const t=audio.ctx.currentTime;tone(880,t,.12,{type:'square',gain:.06});tone(1320,t+.08,.18,{type:'square',gain:.06});},
  win(){const t=audio.ctx.currentTime;[72,76,79,84].forEach((n,i)=>tone(440*2**((n-69)/12),t+i*.06,.25,{type:'triangle',gain:.1}));},
  miss(){const t=audio.ctx.currentTime;tone(330,t,.35,{type:'sawtooth',gain:.06,slide:.5});tone(220,t+.15,.4,{type:'sawtooth',gain:.05,slide:.5});},
  tick(hot){const t=audio.ctx.currentTime;tone(hot?1700:1300,t,.05,{type:'square',gain:.05});},
  boom(){const t=audio.ctx.currentTime;noise(t,1.6,{freq:1200,gain:.9,slide:.05});tone(90,t,1.2,{type:'triangle',gain:.5,slide:.3});},
  buzz(){const t=audio.ctx.currentTime;tone(150,t,.3,{type:'square',gain:.07});},
  fanfare(){const t=audio.ctx.currentTime;[60,64,67,72,76,79,84].forEach((n,i)=>{const f=440*2**((n-69)/12);tone(f,t+i*.09,.6,{type:'triangle',gain:.1});});}
 };
 const sfx=(n,...a)=>{if(!ensureAudio()||muted())return;try{SFX[n]?.(...a);}catch{}};

 // ---------- Ryan ----------
 const normalize=w=>String(w||'').trim().replace(/\s+/g,' ').replace(/[.!?]+$/,'').toLowerCase().replace(/[’‘]/g,"'");
 const recorded=w=>!!window.BallZVoicePack?.[normalize(w)];
 let voiceOn=true;
 function say(words,priority=2){if(!voiceOn||!active||!recorded(words))return false;try{return !!window.BallZVoice?.speak?.(words,{channel:'pass-party',priority,replace:true,maxAge:2200,valid:()=>active});}catch{return false;}}

 // ---------- screens ----------
 function show(next){
  screen=next;screenAt=now();stage.dataset.screen=next;
  for(const el of root.querySelectorAll('[data-for]'))el.hidden=el.dataset.for!==next;
  $('.pp-side').hidden=!(players.length>1&&['up','play','bomb'].includes(next));
  if(next!=='play')moveCard?.hide();
  if(next==='final'){menuFocus=0;focusMenu(0);}
  if(next==='front'){menuFocus=0;}
  paintSide();paintHint();
 }
 function paintHint(){
  const el=$('.pp-nav-hint');stage.dataset.input=ballReady?'ball':'mouse';
  const text=!ballReady?({front:'Enter to start',players:'Type names, then Play',up:'Space or Enter to go',bomb:bomb?.lit?'Space to pass · arrows for colours':'Enter to light',pick:'Arrows, then Enter',final:'Arrows, then Enter'}[screen]||''):
   ({front:'Tap green to start · Toss for Home',players:'Red adds a player · Blue removes one · Green to play · Toss to go back',up:'Tap green to go · Tap blue twice for the menu',bomb:bomb?.lit?'Toss it to a friend!':'Tap green to light the fuse · Tap blue twice for the menu',pick:'Red or blue to move · Green to choose',final:'Red or blue to move · Green to choose · Toss to go back'}[screen]||'');
  el.hidden=!text||!!overlayOpen();el.textContent=text;
 }
 function paintSide(){
  if(players.length<2)return;
  $('.pp-side ol').innerHTML=players.map((p,i)=>`<li class="${p.out?'pp-out':''} ${i===turn&&screen!=='bomb'?'pp-now':''}" style="--c:${p.color}"><b>${esc(p.name)}</b>${hearts(p)}<em>${p.points}</em></li>`).join('');
 }
 function paintBest(){const el=$('.pp-best');el.hidden=!saved.best;el.textContent=saved.best?'Best solo score: '+saved.best:'';}
 function paintRoster(){
  $('.pp-roster').innerHTML=names.map((n,i)=>`<li style="--c:${Core.COLORS[i%Core.COLORS.length]}"><i></i><span>${esc(n)}</span><button type="button" class="pp-x" data-remove="${i}" aria-label="Remove ${esc(n)}">✕</button></li>`).join('');
  $('.pp-roster-tip').textContent=names.length===1?'Just you? Go for your best run!':names.length+' players. Pass the ball after each miss.';
 }

 // ---------- flow ----------
 function goFront(){paused=false;closeOverlays();clearTimers();bomb=null;ch=null;paintBest();show('front');}
 function toPlayers(){if(!names.length)names=['Player 1'];paintRoster();show('players');setTimeout(()=>{if(!ballReady&&screen==='players')$('.pp-name-in')?.focus({preventScroll:true});},60);}
 function addName(n){n=String(n||'').trim().slice(0,18)||'Player '+(names.length+1);if(names.length>=40)return;names.push(n);paintRoster();sfx('blip',true);}
 function removeName(i){if(names.length<=1)return;names.splice(i,1);paintRoster();sfx('blip',false);}
 function startGame(){
  if(!names.length)names=['Player 1'];
  saved.names=[...names];save();
  players=Core.makePlayers(names);turn=0;turnsDone=0;streak=0;soloRun=0;lastChallenge='';
  sfx('fanfare');toUp();
 }
 function toUp(){
  clearTimers();ch=null;bomb=null;
  const p=players[turn];streak=0;
  $('.pp-up-kicker').textContent=players.length>1?'Pass the ball to':'Ready?';
  $('.pp-up-name').textContent=p.name;$('.pp-up-name').style.setProperty('--c',p.color);
  $('.pp-up-hearts').innerHTML=hearts(p);
  $('.pp-up-tip').textContent=ballReady?'Got the ball? Tap green':'Ready? Press Go';
  show('up');
  later(()=>say(players.length>1?'Your turn':'Get ready',2),300);
 }
 function go(){if(screen!=='up'||now()-screenAt<.5)return;sfx('go');nextChallenge();}
 function nextChallenge(){
  chId=Core.pick(lastChallenge);lastChallenge=chId;
  const g=Core.game(chId);ch=Core.reader(chId);chOver=false;
  chTotal=Core.timeFor(chId,streak);chEnds=now()+chTotal+.5;
  const word=$('.pp-word');word.textContent=g.word;word.dataset.color=g.color||'';word.classList.remove('pp-pop');void word.offsetWidth;word.classList.add('pp-pop');
  $('.pp-result').textContent='';$('.pp-result').dataset.kind='';
  const pad=$('.pp-pad');pad.hidden=!g.color;
  if(g.color)pad.innerHTML=['blue','green','red'].map(c=>`<button type="button" class="pp-btn pp-color" data-color="${c}" aria-label="${COLOR_NAME[c]}"></button>`).join('');
  const doBtn=$('.pp-do');doBtn.hidden=ballReady||!!g.color||chId==='freeze';doBtn.textContent=g.word.replace('!','')+(g.keys&&g.keys!=='wait'?' ('+g.keys+')':'');
  show('play');
  if(g.gesture&&moveCard){moveCard.show({verb:'',gesture:g.gesture,line:g.line,size:'big'});}
  stage.style.setProperty('--accent',players[turn].color);
  say(g.voice,3);
 }
 function settle(){
  if(!ch||chOver)return;chOver=true;
  const p=players[turn],ok=ch.ok,res=$('.pp-result');
  moveCard?.hide();
  if(ok){
   Core.record(p,ch);streak++;soloRun++;
   res.textContent=Core.statOf(ch)||'Nice!';res.dataset.kind='win';
   flash('win');sfx('win');
   if(streak%4===0)setTimeout(()=>active&&say('Faster',2),250);else say('Nice!',1);
   paintSide();
   later(()=>{if(screen==='play')nextChallenge();},950);
  }else{
   res.textContent=ch.reason==='hard'?'Too hard! '+ch.peakG.toFixed(1)+' g':ch.reason==='moved'?'You moved!':'Too slow!';res.dataset.kind='miss';
   flash('miss');sfx('miss');say('Oh no!',3);
   p.bestStreak=Math.max(p.bestStreak,streak);
   if(players.length===1&&soloRun>saved.best){saved.best=soloRun;save();}
   const out=Core.hurt(p);turnsDone++;paintSide();
   later(()=>endTurn(out),1600);
  }
 }
 function endTurn(out){
  const p=players[turn];
  if(out){showOut(p);return;}
  afterTurn();
 }
 function showOut(p){
  $('.pp-result').textContent=p.name+' is out!';$('.pp-result').dataset.kind='miss';
  say("You're out!",3);later(afterTurn,1800);
 }
 function afterTurn(){
  if(Core.over(players)){showFinal();return;}
  if(players.length>1){const n=Core.nextIndex(players,turn);if(n>=0)turn=n;}
  if(Core.bombDue(players,turnsDone)){toBomb();return;}
  toUp();
  if(players.length>1)later(()=>say('Pass the ball',2),900);
 }

 // ---------- Hot Potato Bomb ----------
 function toBomb(){
  clearTimers();bomb=Core.bomb();panicSaid=0;lastTick=0;
  $('.pp-bomb-word').textContent='Hot Potato Bomb';
  $('.pp-bomb-tip').textContent='Everyone plays! Toss the bomb to a friend. Don\'t be holding it!';
  $('.pp-lock').hidden=true;$('[data-pp="light"]').hidden=false;$('[data-pp="pass"]').hidden=true;
  stage.dataset.heat='0';show('bomb');
  say('Bomb round!',3);later(()=>say('Tap green to light the fuse!',2),1400);
 }
 function light(){
  if(screen!=='bomb'||!bomb||bomb.lit||now()-screenAt<.6)return;
  bomb.lit=true;sfx('go');
  $('.pp-bomb-word').textContent='Pass it!';$('.pp-bomb-tip').textContent='';
  $('[data-pp="light"]').hidden=true;$('[data-pp="pass"]').hidden=ballReady;
  say('Hot potato! Pass it!',3);paintHint();
 }
 function paintLock(){
  const el=$('.pp-lock');el.hidden=!bomb?.lock;if(!bomb?.lock)return;
  el.dataset.color=bomb.lock;el.querySelector('b').textContent='Tap '+COLOR_NAME[bomb.lock].toLowerCase()+'!';
  el.querySelector('span').textContent='then toss';
  $('[data-pp="pass"]').hidden=true;
  if(!ballReady){el.querySelector('span').textContent='←blue ↓green →red';}
 }
 function bombEvent(ev){
  if(ev==='catch'){catchAt=now();sfx('blip',true);paintLock();if(bomb.lock)say('Tap '+bomb.lock,3);else{$('.pp-bomb-word').textContent=['Pass it!','Again!','Keep going!'][bomb.passes%3];}}
  else if(ev==='land'){catchAt=now();}
  else if(ev==='release'){$('.pp-bomb-word').textContent='Flying!';}
  else if(ev==='blocked'){sfx('buzz');paintLock();$('.pp-bomb-word').textContent='Not yet!';say('Not yet! Tap the color first!',3);flash('miss');}
  if(!ballReady)$('[data-pp="pass"]').hidden=!!bomb.lock;
 }
 function bombColor(action){
  if(!bomb?.lit||!bomb.lock||now()-catchAt<.35)return;
  if(Core.bombTap(bomb,action)){sfx('win');$('.pp-bomb-word').textContent='Toss it!';paintLock();if(!ballReady)$('[data-pp="pass"]').hidden=false;}
 }
 function keyPass(){if(!bomb?.lit)return;const r=Core.bombPass(bomb);if(r==='catch')bombEvent('catch');else if(r==='blocked')bombEvent('blocked');}
 function bombFrame(dt){
  if(!bomb?.lit||bomb.blown)return;
  if(Core.bombStep(bomb,dt)){blowUp();return;}
  const h=Core.heat(bomb),t=now();
  stage.dataset.heat=String(Math.min(3,Math.floor(h*4)));
  $('.pp-fuse i').style.transform='scaleX('+(1-h*.92).toFixed(3)+')';
  if(t-lastTick>=Core.tickGap(bomb)){lastTick=t;sfx('tick',h>.7);const b=$('.pp-bomb-ball');b.classList.remove('pp-thump');void b.offsetWidth;b.classList.add('pp-thump');}
  const lines=[[.35,'Keep it moving!'],[.55,"It's getting hot!"],[.72,'Hurry! Throw it!'],[.84,"Uh oh, it's gonna blow!"],[.93,'Throw it, throw it, throw it!']];
  while(panicSaid<lines.length&&h>=lines[panicSaid][0]){if(!bomb.lock)say(lines[panicSaid][1],3);panicSaid++;}
 }
 function blowUp(){
  sfx('boom');say('Boom!',4);flash('boom');stage.dataset.heat='0';
  later(()=>{pickFocus=Math.max(0,players.findIndex(p=>!p.out));paintPick();show('pick');later(()=>say('Who had the bomb?',3),500);},1300);
 }
 function paintPick(){
  $('.pp-pick-list').innerHTML=players.map((p,i)=>p.out?'':`<button type="button" class="pp-btn pp-pick-card" role="option" data-pick="${i}" style="--c:${p.color}"><b>${esc(p.name)}</b>${hearts(p)}</button>`).join('');
  focusPick(pickFocus,0);
 }
 function focusPick(i,dir=1){
  const list=[...root.querySelectorAll('.pp-pick-card')];if(!list.length)return;
  const idx=list.findIndex(b=>Number(b.dataset.pick)===i);let k=idx<0?0:idx;if(dir)k=(k+dir+list.length)%list.length;
  pickFocus=Number(list[k].dataset.pick);list.forEach((b,j)=>{b.classList.toggle('pp-focus',j===k);b.setAttribute('aria-selected',String(j===k));});list[k].scrollIntoView?.({block:'nearest'});
 }
 function choose(i){
  if(screen!=='pick'||now()-screenAt<.5)return;
  const p=players[i];if(!p||p.out)return;
  const out=Core.hurt(p);sfx('miss');turnsDone++;
  // the bomb's victim goes next if still in
  if(!out)turn=i;else if(players[turn].out){const n=Core.nextIndex(players,turn);if(n>=0)turn=n;}
  paintPick();const card=root.querySelector(`[data-pick="${i}"]`);
  $('.pp-pick h2').textContent=out?p.name+' is out!':p.name+' loses a heart';
  if(out)say("You're out!",3);
  card?.classList.add('pp-hit');
  later(()=>{$('.pp-pick h2').textContent='Who had the bomb?';bomb=null;
   if(Core.over(players)){showFinal();return;}
   // a bomb never comes right after a bomb
   if(Core.bombDue(players,turnsDone))turnsDone++;
   toUp();},1900);
 }

 // ---------- the end ----------
 function showFinal(){
  clearTimers();bomb=null;ch=null;
  const rows=Core.standings(players),top=rows[0];
  if(players.length>1){$('.pp-final-kicker').textContent='Winner';$('.pp-final-title').textContent=top.name+' wins!';say('We have a Pass Party champion!',3);}
  else{$('.pp-final-kicker').textContent='Game over';$('.pp-final-title').textContent=top.points+' wins'+(top.points>=saved.best&&top.points>0?' · Your best!':'');say('You win',2);}
  $('.pp-table tbody').innerHTML=rows.map(p=>`<tr style="--c:${p.color}"><td><i></i>${esc(p.name)}</td><td>${hearts(p)}</td><td>${p.points}</td><td>${p.bestAir?p.bestAir.toFixed(2)+' s':'–'}</td><td>${p.bestRPM?Math.round(p.bestRPM)+' RPM':'–'}</td></tr>`).join('');
  show('final');sfx('fanfare');flash('win');
 }

 // ---------- feedback ----------
 function flash(kind){const f=$('.pp-flash');f.dataset.kind=kind;f.classList.remove('pp-flash-on');void f.offsetWidth;f.classList.add('pp-flash-on');}

 // ---------- menus ----------
 function menuItems(){const o=overlayOpen();if(o)return [...o.querySelectorAll('.pp-menu-item')];if(screen==='final')return [...$('.pp-final').querySelectorAll('.pp-menu-item')];return [];}
 function focusMenu(i){const list=menuItems();if(!list.length)return;menuFocus=(i+list.length)%list.length;list.forEach((b,k)=>b.classList.toggle('pp-focus',k===menuFocus));}
 let pauseMenu=null;
 const overlayOpen=()=>pauseMenu?.open?pauseMenu.el:null;
 function openPause(){
  if(overlayOpen()||!['up','play','bomb','pick'].includes(screen))return;
  paused=true;
  pauseMenu??=window.BallZPauseMenu?.create({owner:'pass-party',game:'Pass Party',host:stage,ready:()=>ballReady,onBack:()=>resume()});
  pauseMenu?.show({title:'Paused',actions:[
   {id:'resume',label:'Keep playing',sub:'Back to the party',primary:true,run:()=>resume()},
   {id:'end',label:'End game',sub:'See the scores',run:()=>{closeOverlays();paused=false;showFinal();}},
   {id:'home',label:'Leave',sub:'Back to BallZ',run:goHome}
  ]});
  sfx('blip',false);paintHint();
 }
 function resume(){
  closeOverlays();paused=false;lastFrame=0;paintHint();
  if(screen==='play'&&ch&&!chOver){chEnds=now()+chTotal;ch=Core.reader(chId);}
  if(screen==='play'&&chOver)later(()=>{if(screen==='play')ch?.ok?nextChallenge():endTurn(players[turn].out);},600);
  if(screen==='pick'&&bomb===null){Core.over(players)?showFinal():toUp();}
  if(screen==='bomb'&&bomb?.blown){pickFocus=Math.max(0,players.findIndex(p=>!p.out));paintPick();show('pick');}
 }
 function closeOverlays(){pauseMenu?.hide();}
 function goHome(){closeOverlays();paused=false;clearTimers();if(typeof window.showPage==='function')window.showPage('home');else location.hash='#home';}
 function goBack(){if(screen==='players')goFront();else if(screen==='final')goFront();else if(screen==='front')goHome();}

 // ---------- mouse and keys ----------
 root.addEventListener('submit',e=>{e.preventDefault();const inp=$('.pp-name-in');addName(inp.value);inp.value='';inp.focus();});
 root.addEventListener('click',e=>{
  ensureAudio();
  const rm=e.target.closest('[data-remove]');if(rm){removeName(Number(rm.dataset.remove));return;}
  const pk=e.target.closest('[data-pick]');if(pk){choose(Number(pk.dataset.pick));return;}
  const col=e.target.closest('[data-color]');if(col){const act={blue:'left',red:'right',green:'select'}[col.dataset.color];if(screen==='play')colorTap(act);else if(screen==='bomb')bombColor(act);return;}
  const b=e.target.closest('[data-pp]');if(!b)return;const a=b.dataset.pp;
  if(a==='home')goHome();else if(a==='pause')openPause();else if(a==='start')toPlayers();else if(a==='play')startGame();
  else if(a==='go')go();else if(a==='do')keyMove(chId);else if(a==='light')light();else if(a==='pass')keyPass();
  else if(a==='again'){players.forEach((p,i)=>players[i]=Core.makePlayer(p.name,i));startGame();}
  else if(a==='players')toPlayers();
 });
 // Without a ball, a key or button stands in for the move.
 function keyMove(id){
  if(screen!=='play'||!ch||ch.done)return;
  if(id==='toss'||id==='soft'){ch.air=0;}
  ch.done=true;ch.ok=true;settle();
 }
 function colorTap(action){if(screen!=='play'||!ch||ch.done)return;if(Core.tap(ch,action))settle();}
 const KEYMOVE={s:'spin',' ':'toss',k:'shake',enter:'slap'};
 window.addEventListener('keydown',e=>{
  if(!active||e.defaultPrevented||e.altKey||e.ctrlKey||e.metaKey)return;
  if(e.target?.closest?.('input'))return;
  if(overlayOpen()){pauseMenu.keydown(e);return;}
  const k=e.key.toLowerCase();ensureAudio();
  if(k==='escape'){e.preventDefault();if(['up','play','bomb','pick'].includes(screen))openPause();else goBack();return;}
  const arrow={arrowleft:'left',arrowright:'right',arrowdown:'select',arrowup:'select'}[k];
  if(screen==='play'){
   if(arrow){e.preventDefault();colorTap(arrow);return;}
   const id=KEYMOVE[k];if(id){e.preventDefault();if(e.repeat)return;if(id===chId||(id==='toss'&&chId==='soft'))keyMove(chId);}
   return;
  }
  if(screen==='bomb'){if(arrow){e.preventDefault();bombColor(arrow);}else if(k===' '||k==='enter'){e.preventDefault();if(e.repeat)return;bomb?.lit?keyPass():light();}return;}
  if(screen==='pick'){if(arrow==='left'||arrow==='right'){e.preventDefault();focusPick(pickFocus,arrow==='right'?1:-1);}else if(k==='enter'||k===' '){e.preventDefault();choose(pickFocus);}return;}
  if(screen==='final'){if(arrow==='left'||arrow==='right'){e.preventDefault();focusMenu(menuFocus+(arrow==='right'?1:-1));}else if(k==='enter'||k===' '){if(e.target?.closest?.('button'))return;e.preventDefault();menuItems()[menuFocus]?.click();}return;}
  if(k==='enter'||k===' '){if(e.target?.closest?.('button'))return;e.preventDefault();if(screen==='front')toPlayers();else if(screen==='up')go();}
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
  if(screen==='play'){if(action!=='back')colorTap(action);return;}
  if(screen==='bomb'){
   if(bomb?.lit){if(action!=='back')bombColor(action);return;}
   if(action==='select')light();else if(action==='left')doubleBlue();
   return;
  }
  if(screen==='up'){if(action==='select')go();else if(action==='left')doubleBlue();return;}
  if(screen==='pick'){if(action==='left'||action==='right'){focusPick(pickFocus,action==='right'?1:-1);sfx('blip',action==='right');}else if(action==='select')choose(pickFocus);navQuietUntil=now()+.3;return;}
  if(screen==='front'){if(action==='select')toPlayers();else if(action==='back')goHome();navQuietUntil=now()+.35;return;}
  if(screen==='players'){if(action==='right')addName('');else if(action==='left')removeName(names.length-1);else if(action==='select')startGame();else if(action==='back')goFront();navQuietUntil=now()+.35;return;}
  if(screen==='final'){if(action==='left'||action==='right'){sfx('blip',action==='right');focusMenu(menuFocus+(action==='right'?1:-1));}else if(action==='select')menuItems()[menuFocus]?.click();else if(action==='back')goFront();navQuietUntil=now()+.35;}
 }
 // Two blue taps close together open the menu between turns.
 function doubleBlue(){const t=now();blueTaps=blueTaps.filter(x=>t-x<.9);blueTaps.push(t);if(blueTaps.length>=2){blueTaps=[];openPause();}}

 // ---------- frame loop ----------
 function frame(){
  raf=0;if(!active||document.hidden)return;
  const t=now(),dt=Math.min(.05,Math.max(0,t-(lastFrame||t)));lastFrame=t;
  if(!paused){
   if(screen==='play'&&ch&&!chOver){
    const left=Math.max(0,chEnds-t);$('.pp-timer i').style.transform='scaleX('+Math.min(1,left/chTotal).toFixed(3)+')';
    if(ch.done)settle();else if(left<=0){Core.timeout(ch);settle();}
   }
   if(screen==='bomb')bombFrame(dt);
  }
  raf=requestAnimationFrame(frame);
 }
 function startLoop(){if(!raf&&active&&!document.hidden){lastFrame=0;raf=requestAnimationFrame(frame);}}
 document.addEventListener('visibilitychange',()=>{if(document.hidden){if(raf)cancelAnimationFrame(raf);raf=0;if(active&&(screen==='play'||screen==='bomb'))openPause();}else startLoop();});

 const moveCard=window.BallZMoveCard?.create?.({host:$('.pp-move-host')})||null;

 paintBest();
 window.BallZPassParty={
  enter(){active=true;paused=false;closeOverlays();clearTimers();ensureAudio();goFront();startLoop();setTimeout(()=>{if(active&&screen==='front')say('Welcome to Pass Party!',2);},600);},
  leave(){active=false;paused=false;clearTimers();closeOverlays();nav?.stop();navOn=false;moveCard?.hide();if(raf)cancelAnimationFrame(raf);raf=0;try{window.BallZVoice?.stop?.('pass-party');}catch{}},
  suspend(){if(screen==='play'||screen==='bomb')openPause();},
  phase(ready){ballReady=!!ready;paintHint();if(!ready){nav?.stop();navOn=false;}},
  checkpoint(){save();},
  sample(a,g,dt,q){
   if(!active||!Array.isArray(a)||!Array.isArray(g))return;
   if(!ballReady){ballReady=true;paintHint();}
   if(!paused){
    if(screen==='play'&&ch&&!ch.done&&!Core.game(chId).color)Core.push(ch,a,g,dt);
    if(screen==='bomb'&&bomb?.lit){const ev=Core.bombPush(bomb,a,dt);if(ev)bombEvent(ev);}
   }
   let up=[0,1,0];try{if(typeof invRotate==='function')up=invRotate([0,1,0]);}catch{}
   navSample(a,g,dt,up);
  },
  mute(on){voiceOn=!on;},
  _debug:{get screen(){return screen;},get players(){return players;},get names(){return names;},get ch(){return ch;},get chId(){return chId;},get bomb(){return bomb;},get turn(){return turn;},get turnsDone(){return turnsDone;},
   toPlayers,addName,removeName,startGame,go,nextChallenge,keyMove,colorTap,settle,toBomb,light,keyPass,blowUp,choose,showFinal,navAction,
   force(id){if(screen!=='play')return;lastChallenge=id;Core.pick=(orig=>()=>{Core.pick=orig;return id;})(Core.pick);nextChallenge();}}
 };
})();

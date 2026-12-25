/* Smash Shop: a family party game where the ball is the hammer. Clock in,
   pick a shift, and take turns at seven smash stations. Screens, input,
   sound and Ryan; rules live in core.js, drawing in render.js.
   Input: Ball2 smashes (slap or bounce, read by the shared impact detector),
   Ball2 taps for menus, or hold-and-release with a mouse, finger or Space. */
(function(){
 'use strict';
 const Core=window.BallZSmashShopCore,Render=window.BallZSmashShopRender;
 const root=document.getElementById('smash-shop');
 if(!root||!Core||!Render||root.dataset.ready==='true')return;
 root.dataset.ready='true';
 const {STATIONS,SIMS,clamp}=Core;
 const now=()=>performance.now()/1000;
 const esc=s=>String(s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
 const fmt=n=>Math.round(n).toLocaleString('en-US');

 root.innerHTML=`<div class="ss-stage" data-screen="front" data-input="mouse">
  <canvas class="ss-canvas" aria-hidden="true"></canvas>
  <header class="ss-top">
   <button type="button" class="ss-btn ss-home" data-ss="home"><span aria-hidden="true">‹</span> Home</button>
   <div class="ss-hud" hidden><span class="ss-player"><i></i><b></b></span><span class="ss-station"></span><span class="ss-score"><small>Score</small><b>0</b></span></div>
   <button type="button" class="ss-btn ss-pause-btn" data-ss="pause" aria-label="Menu">II</button>
  </header>
  <section class="ss-panel ss-front" data-for="front">
   <p class="ss-kicker">A party game where your ball is the hammer</p>
   <button type="button" class="ss-btn ss-big ss-go" data-ss="clock-in">Clock in</button>
   <p class="ss-sub ss-ball-only">Smash the ball to clock in</p>
   <div class="ss-records"></div>
  </section>
  <section class="ss-panel ss-players" data-for="players" hidden>
   <h2>How many smashers?</h2>
   <div class="ss-count"><button type="button" class="ss-btn ss-step" data-ss="fewer" aria-label="Fewer players">−</button><output class="ss-count-n">1</output><button type="button" class="ss-btn ss-step" data-ss="more" aria-label="More players">+</button></div>
   <div class="ss-hats"></div>
   <p class="ss-sub">One ball. Take turns and pass it on.</p>
   <button type="button" class="ss-btn ss-big ss-go" data-ss="players-ok">That's us</button>
  </section>
  <section class="ss-panel ss-jobs" data-for="jobs" hidden>
   <h2>Pick a job!</h2>
   <div class="ss-job-list" role="listbox" aria-label="Jobs"></div>
  </section>
  <section class="ss-panel ss-card ss-intro" data-for="intro" hidden>
   <p class="ss-kicker ss-job-no"></p>
   <h2 class="ss-intro-name"></h2>
   <div class="ss-move-host"></div>
   <p class="ss-intro-line"></p>
  </section>
  <section class="ss-panel ss-card ss-ready" data-for="ready" hidden>
   <p class="ss-kicker ss-ready-job"></p>
   <h2 class="ss-ready-player"></h2>
   <p class="ss-ready-line"></p>
   <button type="button" class="ss-btn ss-big ss-go" data-ss="start">Smash to start</button>
   <p class="ss-sub ss-ready-tip"></p>
  </section>
  <div class="ss-count-down" data-for="count" hidden aria-live="assertive"></div>
  <section class="ss-panel ss-card ss-result" data-for="result" hidden>
   <p class="ss-kicker ss-result-player"></p>
   <div class="ss-stars" aria-hidden="true"><span>★</span><span>★</span><span>★</span></div>
   <h2 class="ss-result-score"></h2>
   <p class="ss-result-title"></p>
   <p class="ss-result-stat"></p>
   <p class="ss-record" hidden>New shop record!</p>
   <button type="button" class="ss-btn ss-big ss-go" data-ss="next">Next</button>
  </section>
  <section class="ss-panel ss-card ss-board" data-for="board" hidden>
   <h2 class="ss-board-title"></h2>
   <ol class="ss-rows"></ol>
   <button type="button" class="ss-btn ss-big ss-go" data-ss="next">Next</button>
  </section>
  <section class="ss-panel ss-card ss-final" data-for="final" hidden>
   <p class="ss-kicker">Shift over</p>
   <h2 class="ss-final-title"></h2>
   <ol class="ss-rows ss-final-rows"></ol>
   <div class="ss-final-actions"><button type="button" class="ss-btn ss-big ss-go ss-menu-item" data-ss="again">Play again</button><button type="button" class="ss-btn ss-big ss-menu-item" data-ss="jobs">Pick a job</button><button type="button" class="ss-btn ss-big ss-menu-item" data-ss="home">Home</button></div>
  </section>
  <footer class="ss-bottom" hidden>
   <p class="ss-hint"></p>
   <div class="ss-progress"></div>
  </footer>
  <div class="ss-meter" hidden aria-hidden="true"><div class="ss-meter-fill"></div><b class="ss-meter-label"></b></div>
  <p class="ss-nav-hint" hidden></p>
 </div>`;
 const $=sel=>root.querySelector(sel);
 const stage=$('.ss-stage'),canvas=$('.ss-canvas'),ctx=canvas.getContext('2d');
 const renderer=Render.create();
 const reader=new Core.SmashReader(typeof ImpactDetector!=='undefined'?ImpactDetector:null);

 // ---------- saved shop records ----------
 const store=window.BallZPlatform?.createStore?.('smash-shop',{validate:Core.validSave});
 let saved=Core.cleanSave(store?.read?.());
 const save=()=>{try{store?.write(saved);}catch{}};

 // ---------- game state ----------
 let active=false,ballReady=false,raf=0,lastFrame=0,t0=now();
 let screen='front',screenAt=now(),playerCount=saved.players||1,players=Core.makePlayers(playerCount);
 let shift=[],stationIdx=0,playerIdx=0,results=[],kind='full',jobFocus=0,menuFocus=0;
 let sim=null,simId=null,view={},lastResult=null,finishedAt=0,turnRecord=false;
 let windup=null,meter={level:0,label:'',at:-9},paused=false,countTimer=[];
 const TOSS_SCREENS=['front','intro','ready','count','play','result','board'];let smashQuietUntil=0;
 const jobOptions=[{id:'full',name:'Full shift',tag:'All 7 jobs',icon:'full'},{id:'quick',name:'Quick shift',tag:'3 surprise jobs',icon:'quick'},...STATIONS.map(s=>({id:s.id,name:s.name,tag:s.tag,icon:s.icon,color:s.color}))];

 // ---------- sound ----------
 const audio={ctx:null};
 function ensureAudio(){
  try{
   if(audio.ctx){if(audio.ctx.state==='suspended')audio.ctx.resume?.().catch(()=>{});return audio.ctx;}
   const AC=window.AudioContext||window.webkitAudioContext;if(!AC)return null;
   const c=new AC();audio.ctx=c;audio.master=c.createGain();audio.master.gain.value=.8;
   const comp=c.createDynamicsCompressor();comp.threshold.value=-14;comp.ratio.value=4;audio.master.connect(comp).connect(c.destination);
   const len=c.sampleRate*1.5,buf=c.createBuffer(1,len,c.sampleRate),d=buf.getChannelData(0);for(let i=0;i<len;i++)d[i]=Math.random()*2-1;audio.noise=buf;
   return c;
  }catch{return null;}
 }
 const muted=()=>!!window.BallZMasterSound?.muted;
 function tone(freq,at,dur,{type='sine',gain=.2,slide=0,attack=.004}={}){
  const c=audio.ctx;if(!c||muted())return;const o=c.createOscillator(),g=c.createGain();o.type=type;o.frequency.setValueAtTime(freq,at);
  if(slide)o.frequency.exponentialRampToValueAtTime(Math.max(20,freq*slide),at+dur);
  g.gain.setValueAtTime(0,at);g.gain.linearRampToValueAtTime(gain,at+attack);g.gain.exponentialRampToValueAtTime(.0005,at+dur);o.connect(g).connect(audio.master);o.start(at);o.stop(at+dur+.05);
 }
 function noise(at,dur,{freq=1200,q=1,gain=.3,type='bandpass',slide=0}={}){
  const c=audio.ctx;if(!c||muted())return;const s=c.createBufferSource();s.buffer=audio.noise;const f=c.createBiquadFilter();f.type=type;f.frequency.setValueAtTime(freq,at);f.Q.value=q;
  if(slide)f.frequency.exponentialRampToValueAtTime(Math.max(40,freq*slide),at+dur);
  const g=c.createGain();g.gain.setValueAtTime(gain,at);g.gain.exponentialRampToValueAtTime(.0005,at+dur);s.connect(f).connect(g).connect(audio.master);s.start(at,Math.random()*.5);s.stop(at+dur+.05);
 }
 const SFX={
  thunk(p=.5){const t=audio.ctx.currentTime;tone(120+60*p,t,.18,{type:'triangle',gain:.35+.25*p,slide:.5});noise(t,.12,{freq:500,q:.8,gain:.35*p+.1,type:'lowpass'});},
  nail(p){const t=audio.ctx.currentTime;SFX.thunk(p);tone(1850,t,.3,{gain:.08+.08*p});tone(2770,t,.22,{gain:.05});},
  chop(p){const t=audio.ctx.currentTime;noise(t,.25,{freq:900,q:.6,gain:.45*p+.2});tone(90,t,.25,{type:'triangle',gain:.4,slide:.6});tone(220,t+.02,.15,{type:'square',gain:.04,slide:.5});},
  boing(){const t=audio.ctx.currentTime;tone(300,t,.35,{type:'triangle',gain:.15,slide:2.2});},
  bonk(p){const t=audio.ctx.currentTime;tone(520,t,.12,{type:'square',gain:.08,slide:.6});tone(140,t,.15,{type:'triangle',gain:.3*p+.15,slide:.5});},
  squeak(){const t=audio.ctx.currentTime;tone(1200,t,.15,{type:'triangle',gain:.1,slide:1.6});tone(1600,t+.12,.12,{type:'triangle',gain:.08,slide:.8});},
  ding(){const t=audio.ctx.currentTime;for(const [f,g,d] of [[1046,.2,2.2],[2093,.08,1.6],[3136,.05,1.2],[1318,.06,1.8]])tone(f,t,d,{gain:g});for(let i=1;i<3;i++)for(const f of [1046,1318])tone(f,t+i*.25,1.2,{gain:.08});},
  puck(p){const t=audio.ctx.currentTime;tone(180,t,.5,{type:'sawtooth',gain:.05,slide:1+p*3});noise(t,.3,{freq:2000,q:2,gain:.06,slide:2});},
  clang(p){const t=audio.ctx.currentTime;for(const [f,g] of [[523,.18],[1390,.1],[2210,.07],[3480,.05]])tone(f*(1+Math.random()*.01),t,.9,{type:'sine',gain:g*(.6+.4*p)});noise(t,.08,{freq:3000,q:.5,gain:.3});},
  hiss(){const t=audio.ctx.currentTime;noise(t,.9,{freq:5000,q:.4,gain:.07,type:'highpass'});},
  crack(p){const t=audio.ctx.currentTime;noise(t,.08,{freq:1800,q:1,gain:.5});tone(160,t,.2,{type:'triangle',gain:.3*p+.1,slide:.5});},
  splash(){const t=audio.ctx.currentTime;noise(t,.6,{freq:1500,q:.4,gain:.25,slide:.4});tone(400,t+.05,.3,{gain:.05,slide:1.8});},
  shatter(p){const t=audio.ctx.currentTime;noise(t,.4,{freq:4500,q:.5,gain:.35+.15*p,type:'highpass'});for(let i=0;i<7;i++)tone(2500+Math.random()*3500,t+.02+i*.035,.18,{gain:.05});tone(200,t,.12,{type:'triangle',gain:.2,slide:.5});},
  whiff(){const t=audio.ctx.currentTime;noise(t,.18,{freq:700,q:.7,gain:.12,slide:2.5});},
  blip(up=true){const t=audio.ctx.currentTime;tone(up?740:587,t,.11,{type:'triangle',gain:.12});tone(up?1109:880,t+.05,.11,{gain:.06});},
  count(go=false){const t=audio.ctx.currentTime;tone(go?1046:660,t,go?.5:.2,{type:'square',gain:.07});tone(go?1568:990,t,go?.5:.2,{gain:.05});},
  fanfare(big=false){const t=audio.ctx.currentTime;const notes=big?[60,64,67,72,76,79,84]:[67,72,76];notes.forEach((n,i)=>{const f=440*Math.pow(2,(n-69)/12);tone(f,t+i*.09,.6,{type:'triangle',gain:.1});tone(f*2,t+i*.09,.4,{gain:.03});});},
  tick(){const t=audio.ctx.currentTime;tone(1500,t,.04,{type:'square',gain:.03});},
  pop(){const t=audio.ctx.currentTime;tone(500,t,.08,{type:'sine',gain:.08,slide:1.8});}
 };
 function sfx(name,...a){if(!ensureAudio()||muted())return;try{SFX[name]?.(...a);}catch{}}

 // ---------- Ryan ----------
 const normalize=w=>String(w||'').trim().replace(/\s+/g,' ').replace(/[.!?]+$/,'').toLowerCase().replace(/[’‘]/g,"'");
 const recorded=w=>!!window.BallZVoicePack?.[normalize(w)];
 let voiceOn=true;
 function say(words,priority=2){
  if(!voiceOn||!active||!recorded(words))return false;
  try{return !!window.BallZVoice?.speak?.(words,{channel:'smash-shop',priority,replace:true,maxAge:2600,valid:()=>active});}catch{return false;}
 }
 const REACT={perfect:'Bullseye!',great:'Great hit!',good:'Good hit!',miss:'Missed it!'};
 let lastReactAt=-9;
 function react(r){
  if(!r)return;const t=now(),e=r.event;
  // One short reaction at a time; the special moments win.
  let line=null,prio=2;
  if(e==='ding'){line='Ding ding ding!';prio=3;}
  else if(e==='thumb')line='Ouch! Watch the thumb!';
  else if(e==='bunny')line='Hey, not the bunny!';
  else if(e==='cold')line='Too cold! Wait for the glow.';
  else if(e==='split'&&r.grade==='perfect')line='Clean split!';
  else if(e==='stuck')line='Stuck! Swing bigger!';
  else if(e==='open')line='Cracked it open!';
  else if(e==='almost')line='Almost rang the bell!';
  else if(r.power>=.9&&r.grade!=='miss')line='Monster smash!';
  else if(r.grade==='perfect')line='Bullseye!';
  else if(r.grade==='great'&&t-lastReactAt>2.5)line='Great hit!';
  else if(r.grade==='good'&&t-lastReactAt>4)line='Good hit!';
  else if(e==='puck'&&r.height<.35)line='Bigger smash!';
  else if(r.grade==='miss'&&e!=='gone'&&t-lastReactAt>6)line='Missed it!';
  if(!line||t-lastReactAt<.9&&prio<3)return;
  if(say(line,prio))lastReactAt=t;
 }

 // ---------- screens ----------
 function show(next){
  screen=next;screenAt=now();stage.dataset.screen=next;
  for(const el of root.querySelectorAll('[data-for]'))el.hidden=el.dataset.for!==next;
  const playing=next==='play'||next==='count';
  $('.ss-hud').hidden=!(playing||next==='ready'||next==='result');
  $('.ss-bottom').hidden=!playing;
  $('.ss-meter').hidden=!playing;
  if(next!=='play')windup=null;
  if(next==='intro')moveCard?.show({verb:'Smash!',gesture:'smash',line:'Slap it or bounce it. Hard!',size:'big'});
  else if(next==='play'||next==='count')moveCard?.show({verb:'Smash!',gesture:'smash',line:'',size:'chip'});
  else moveCard?.hide();
  paintNavHint();
  focusFor(next);
 }
 function station(){return Core.station(shift[stationIdx]);}
 function player(){return players[playerIdx];}
 function paintRecords(){
  const rec=saved.records||{},rows=STATIONS.filter(s=>rec[s.id]>0);
  $('.ss-records').innerHTML=rows.length?'<h3>Shop records</h3><ul>'+rows.map(s=>`<li style="--c:${s.color}"><span>${esc(s.name)}</span><b>${fmt(rec[s.id])}</b></li>`).join('')+'</ul>':'';
 }
 function paintPlayers(){
  $('.ss-count-n').textContent=String(playerCount);
  $('.ss-hats').innerHTML=Core.makePlayers(playerCount).map(p=>`<span class="ss-hat" style="--c:${p.color}"><i></i>${esc(p.name)}</span>`).join('');
 }
 function paintJobs(){
  const rec=saved.records||{};
  $('.ss-job-list').innerHTML=jobOptions.map((j,i)=>{const r=rec[j.id];return `<button type="button" class="ss-btn ss-job ss-menu-item" role="option" data-job="${j.id}" style="--c:${j.color||'#ffb43c'}"><canvas class="ss-job-icon" width="120" height="120" data-icon="${j.icon}" aria-hidden="true"></canvas><b>${esc(j.name)}</b><small>${esc(j.tag)}</small>${r?`<em>Record ${fmt(r)}</em>`:''}</button>`;}).join('');
  for(const cv of root.querySelectorAll('.ss-job-icon')){const c=cv.getContext('2d'),j=jobOptions.find(o=>o.icon===cv.dataset.icon);if(c)Render.icon(c,cv.dataset.icon,120,120,j?.color||'#ffb43c');}
  focusJobs(jobFocus);
 }
 function focusJobs(i){const list=[...root.querySelectorAll('.ss-job')];if(!list.length)return;jobFocus=(i+list.length)%list.length;list.forEach((b,k)=>{b.classList.toggle('ss-focus',k===jobFocus);b.setAttribute('aria-selected',String(k===jobFocus));});list[jobFocus].scrollIntoView?.({block:'nearest',inline:'nearest'});}
 function focusFor(next){
  if(next==='final'){menuFocus=0;focusMenu(0);}
 }
 function menuItems(){const o=overlayOpen();if(o)return [...o.querySelectorAll('.ss-menu-item')];if(screen==='final')return [...$('.ss-final').querySelectorAll('.ss-menu-item')];return [];}
 function focusMenu(i){const list=menuItems();if(!list.length)return;menuFocus=(i+list.length)%list.length;list.forEach((b,k)=>b.classList.toggle('ss-focus',k===menuFocus));}
 function paintNavHint(){
  const el=$('.ss-nav-hint');
  const navScreens=['players','jobs','final'];
  if(ballReady&&(navScreens.includes(screen)||overlayOpen())){el.hidden=false;el.textContent=(screen==='players'&&!overlayOpen()?'Tap red or blue to change · Tap green to choose':'Tap red or blue to move · Tap green to choose')+(!overlayOpen()&&(screen==='players'||screen==='jobs')?' · Toss to go back':'');}
  else if(ballReady&&TOSS_SCREENS.includes(screen)){el.hidden=false;el.textContent=screen==='front'?'Toss for Home':screen==='result'||screen==='board'?'Smash for next · Toss for the menu':'Toss for the menu';}
  else el.hidden=true;
  stage.dataset.input=ballReady?'ball':'mouse';
 }

 // ---------- flow ----------
 function goFront(){paused=false;closeOverlays();sim=null;simId='front';paintRecords();show('front');}
 function clockIn(){sfx('fanfare');paintPlayers();show('players');say('How many smashers?');}
 function setCount(n){const v=clamp(n,1,Core.MAX_PLAYERS);if(v===playerCount)return;playerCount=v;paintPlayers();sfx('blip',true);}
 function playersOk(){players=Core.makePlayers(playerCount);saved.players=playerCount;save();paintJobs();show('jobs');say('Pick a job!');}
 function chooseJob(id){
  kind=id;shift=Core.pickShift(id);stationIdx=0;results=[];sfx('fanfare');startStation();
 }
 function startStation(){
  playerIdx=0;const st=station();simId=st.id;sim=Core.create(st.id);
  $('.ss-job-no').textContent=shift.length>1?(stationIdx===shift.length-1?'Last job':'Job '+(stationIdx+1)+' of '+shift.length):'Your job';
  $('.ss-intro-name').textContent=st.name;$('.ss-intro-line').textContent=st.line;
  stage.style.setProperty('--accent',st.color);
  show('intro');
  if(shift.length>1&&stationIdx>0)say(stationIdx===shift.length-1?'Last job of the day!':'Next job!',2);
  setTimeout(()=>{if(active&&screen==='intro')say(st.voice,2);},shift.length>1&&stationIdx>0?1200:150);
  later(()=>{if(screen==='intro')toReady();},4200);
 }
 function toReady(){
  const st=station(),p=player();
  sim=Core.create(st.id);view={done:[]};lastResult=null;
  $('.ss-ready-job').textContent=st.name;
  $('.ss-ready-player').textContent=players.length>1?p.name+', you\'re up!':'Ready?';
  $('.ss-ready-player').style.setProperty('--c',p.color);
  $('.ss-ready-line').textContent=st.line;
  $('.ss-ready-tip').textContent=ballReady?'Smash the ball to start':'Hold the button, then let go to smash';
  $('.ss-go[data-ss="start"]').textContent=ballReady?'Smash to start':'Start';
  paintHud();show('ready');
  if(players.length>1)say(playerIdx===0?'Your turn':'Your turn',2);
 }
 function startCount(){
  if(screen!=='ready')return;show('count');
  const el=$('.ss-count-down');const steps=[['3','three'],['2','two'],['1','one'],['SMASH!','go']];
  steps.forEach(([txt,word],i)=>later(()=>{if(screen!=='count')return;el.textContent=txt;el.dataset.go=String(i===3);el.classList.remove('ss-pop');void el.offsetWidth;el.classList.add('ss-pop');sfx('count',i===3);say(word==='go'?'Smash it!':word,2);
   if(i===3)later(()=>{if(screen==='count'){el.textContent='';beginPlay();}},450);},i*700));
 }
 function beginPlay(){sim=Core.create(station().id);reader.reset();view={done:[],lastSmash:-9};show('play');paintHud();}
 function finishTurn(){
  if(screen!=='play')return;
  const st=station(),p=player(),score=sim.score;
  results.push({station:st.id,player:p.id,score});
  const old=saved.records[st.id]||0;turnRecord=score>old&&score>0;if(turnRecord){saved.records[st.id]=score;save();}
  const starsN=Core.stars(st.id,score);
  $('.ss-result-player').textContent=players.length>1?p.name:st.name;
  $('.ss-result-score').textContent=fmt(score);
  $('.ss-result-title').textContent=Core.titleFor(st.id,sim);
  $('.ss-result-stat').textContent=Core.statLine(st.id,sim);
  $('.ss-record').hidden=!turnRecord;
  root.querySelectorAll('.ss-stars span').forEach((s,i)=>{s.classList.toggle('ss-on',i<starsN);s.style.animationDelay=(i*.18+.2)+'s';});
  const more=playerIdx<players.length-1;
  $('.ss-result .ss-go').textContent=more?'Next smasher':stationIdx<shift.length-1||players.length>1?'Next':'See results';
  show('result');sfx('fanfare',starsN===3);
  if(turnRecord)setTimeout(()=>active&&say('New high score',3),600);
  else if(more)setTimeout(()=>active&&say('Pass the ball to the next smasher!',2),900);
  later(()=>{if(screen==='result')next();},more?6000:5000);
 }
 function next(){
  if(screen==='result'){
   if(playerIdx<players.length-1){playerIdx++;toReady();return;}
   if(players.length>1){showBoard();return;}
   advanceStation();return;
  }
  if(screen==='board'){advanceStation();return;}
  if(screen==='intro'){toReady();return;}
 }
 function advanceStation(){if(stationIdx<shift.length-1){stationIdx++;startStation();}else showFinal();}
 function rowsHTML(rows,field){return rows.map(r=>`<li style="--c:${r.color}" data-place="${r.place}"><span class="ss-place">${r.place}</span><span class="ss-name">${esc(r.name)}</span><b>${fmt(field(r))}</b></li>`).join('');}
 function showBoard(){
  const st=station(),stationRows=Core.standings(players,results.filter(r=>r.station===st.id));
  $('.ss-board-title').textContent=st.name+' results';
  $('.ss-board .ss-rows').innerHTML=rowsHTML(stationRows,r=>r.total);
  $('.ss-board .ss-go').textContent=stationIdx<shift.length-1?'Next job':'Final board';
  show('board');sfx('fanfare');
  later(()=>{if(screen==='board')next();},8000);
 }
 function showFinal(){
  const rows=Core.standings(players,results);
  const top=rows.filter(r=>r.place===1);
  $('.ss-final-title').textContent=players.length>1?(top.length>1?'It\'s a tie at the top!':top[0].name+' is the Smash Shop champion!'):'Shift total: '+fmt(rows[0].total);
  $('.ss-final-rows').innerHTML=players.length>1?rowsHTML(rows,r=>r.total):shift.map(id=>{const st=Core.station(id),sc=results.find(r=>r.station===id)?.score||0;return `<li style="--c:${st.color}"><span class="ss-place">★${Core.stars(id,sc)}</span><span class="ss-name">${esc(st.name)}</span><b>${fmt(sc)}</b></li>`;}).join('');
  show('final');sfx('fanfare',true);
  renderer.burst?.(innerWidth/2,innerHeight*.3,60,{colors:['#ffcf3a','#ff5a8a','#5fd6c8','#6fb6ff','#8fd16a'],speed:900,size:9,kind:'chip',life:2});
  say(players.length>1?'Smash Shop champion!':'Shift over! Here\'s the board.',3);
 }
 function later(fn,ms){const id=setTimeout(()=>{countTimer=countTimer.filter(x=>x!==id);if(active&&!paused)fn();},ms);countTimer.push(id);}
 function clearTimers(){for(const id of countTimer)clearTimeout(id);countTimer=[];}

 // ---------- HUD ----------
 function paintHud(){
  const p=player(),st=station();if(!p||!st)return;
  $('.ss-player i').style.background=p.color;$('.ss-player b').textContent=players.length>1?p.name:'Solo';
  $('.ss-station').textContent=st.name;$('.ss-score b').textContent=fmt(sim?.score||0);
  $('.ss-hint').textContent=st.line;
 }
 let lastProgress='';
 function paintProgress(){
  if(!sim)return;const id=sim.id,S=SIMS[id];let html='',key='';
  const pips=(n,used,cls=i=>'')=>{let h='';for(let i=0;i<n;i++)h+=`<i class="${i<used?'ss-used':''} ${cls(i)}"></i>`;return h;};
  if(id==='nail'){key='n'+sim.swings+'/'+sim.flush;html=`<span class="ss-pips">${pips(S.SWINGS,sim.swings)}</span><span class="ss-tally">${sim.flush}/${S.NAILS} nails</span>`;}
  else if(id==='wood'){key='w'+sim.logNo+'/'+sim.split;html=`<span class="ss-pips">${pips(S.LOGS,sim.logNo)}</span><span class="ss-tally">${sim.split} split</span>`;}
  else if(id==='bell'){key='b'+sim.swings;html=`<span class="ss-pips ss-pips-big">${pips(S.SWINGS,sim.swings)}</span><span class="ss-tally">${sim.rung} rung</span>`;}
  else if(id==='smith'){key='s'+sim.heatNo+'/'+Math.round(sim.shape*20);html=`<span class="ss-pips">${pips(S.HEATS,Math.max(0,sim.heatNo-(sim.hot?1:0)))}</span><span class="ss-tally">Sword ${Math.round(sim.shape*100)}%</span>`;}
  else{const left=Math.max(0,S.TIME-sim.t);key='t'+Math.ceil(left)+'/'+(sim.whacked??sim.opened??sim.broken);
   const count=id==='moles'?sim.whacked+' moles':id==='coconut'?sim.opened+' cracked':sim.broken+' plates';
   html=`<span class="ss-timer" style="--k:${(left/S.TIME).toFixed(3)}"><i></i><b>${Math.ceil(left)}</b></span><span class="ss-tally">${count}</span>`;}
  if(key!==lastProgress){lastProgress=key;$('.ss-progress').innerHTML=html;}
 }
 function paintMeter(t){
  const fill=$('.ss-meter-fill'),label=$('.ss-meter-label');
  let level=meter.level,txt=meter.label;
  if(windup){level=Core.windupPower(t-windup.at);txt='HOLD…';}
  else{const age=t-meter.at;if(age>1.2){level=Math.max(0,meter.level*(1-(age-1.2)*2));if(level<=0)txt='';}}
  fill.style.transform='scaleY('+level.toFixed(3)+')';fill.dataset.tier=Core.tierOf(level);
  if(label.textContent!==txt)label.textContent=txt;
 }

 // ---------- the smash ----------
 const TIER_LABEL={tap:'TAP',solid:'SOLID',big:'BIG!',monster:'MONSTER!'};
 function onSmash(power,source='ball'){
  if(paused||overlayOpen()||source==='ball'&&now()<smashQuietUntil)return;
  const t=now();
  if(screen==='front'){if(t-screenAt>.6)clockIn();return;}
  if(screen==='ready'){if(t-screenAt>.8)startCount();return;}
  if((screen==='result'||screen==='board')&&t-screenAt>1.6){next();return;}
  if(screen==='intro'&&t-screenAt>1.4){toReady();return;}
  if(screen!=='play'||!sim)return;
  const before=sim.ready||0;
  const r=Core.smash(sim,power);
  meter={level:power,label:TIER_LABEL[Core.tierOf(power)],at:t};
  if(!r){if(sim.t<before)sfx('whiff');return;}
  view.lastSmash=sim.t;view.lastMiss=r.grade==='miss';view.last=r;
  if(sim.id==='nail'&&(r.event==='flush'||r.event==='flush-one'))view.done.push(r.x??sim.nx);
  if(sim.id==='wood'&&r.event==='split')view.splitAt=.5;
  if(sim.id==='nail'&&r.event==='thumb')view.ouch=.8;
  if(sim.id==='bell')view.pendingBell=r;
  renderer.fx(lastField||renderer.field(innerWidth,innerHeight),sim.id,r,sim);
  playSound(sim.id,r);
  if(sim.id!=='bell')react(r);
  if(ballReady)try{navigator.vibrate?.(0);}catch{}
  $('.ss-score b').textContent=fmt(sim.score);
  const el=$('.ss-score');el.classList.remove('ss-bump');void el.offsetWidth;if(r.points>0)el.classList.add('ss-bump');
 }
 function playSound(id,r){
  const p=r.power,e=r.event;
  if(id==='nail')e==='thumb'?sfx('squeak'):e==='wood'?sfx('thunk',p):sfx('nail',p);
  else if(id==='wood')e==='split'?sfx('chop',p):e==='stuck'?(sfx('thunk',p),sfx('boing')):sfx('thunk',p*.6);
  else if(id==='moles')e==='bunny'?sfx('squeak'):e==='dirt'?sfx('thunk',p*.5):sfx('bonk',p);
  else if(id==='bell'){sfx('thunk',p);sfx('puck',r.height||0);}
  else if(id==='smith')e==='cold'?sfx('thunk',p):(sfx('clang',p),setTimeout(()=>sfx('hiss'),120));
  else if(id==='coconut')e==='open'?(sfx('crack',1),sfx('splash')):e==='bonk'?sfx('thunk',p*.6):sfx('crack',p);
  else if(id==='plates')e==='air'?sfx('whiff'):sfx('shatter',p);
 }
 // Station events that are not smashes: heats, logs that rode past, the bell landing.
 function stationEvents(events){
  for(const e of events){
   if(e.type==='heat')sfx('whiff');
   if(e.type==='bonus'&&lastField){renderer.bonusPop(lastField,'+'+e.points+' swing bonus');sfx('fanfare');}
   if(e.type==='smash'&&(e.event==='gone'||e.event==='cooled')&&lastField){renderer.bonusPop(lastField,e.event==='gone'?'Too slow!':'It cooled off');sfx('whiff');}
  }
 }

 // ---------- mouse, finger and keyboard ----------
 function pressStart(){
  ensureAudio();
  if(screen==='play'&&!paused){if(!windup)windup={at:now()};return true;}
  return false;
 }
 function pressEnd(){
  if(screen!=='play'||!windup)return;const held=now()-windup.at;windup=null;onSmash(Core.windupPower(held),'mouse');
 }
 canvas.addEventListener('pointerdown',e=>{if(pressStart()){canvas.setPointerCapture?.(e.pointerId);e.preventDefault();}else if(['front','ready','result','board','intro'].includes(screen)){ensureAudio();}});
 canvas.addEventListener('pointerup',pressEnd);canvas.addEventListener('pointercancel',()=>{windup=null;});
 window.addEventListener('keydown',e=>{
  if(!active||e.defaultPrevented||e.altKey||e.ctrlKey||e.metaKey)return;
  const o=overlayOpen();
  if(o){pauseMenu.keydown(e);return;}
  if(e.key==='Escape'){e.preventDefault();if(o)resume();else if(['play','count','ready','intro','result','board'].includes(screen))openPause();else if(screen==='front')goHome();else goBack();return;}
  if(o){if(e.key==='ArrowDown'||e.key==='ArrowRight'){e.preventDefault();focusMenu(menuFocus+1);}else if(e.key==='ArrowUp'||e.key==='ArrowLeft'){e.preventDefault();focusMenu(menuFocus-1);}else if(e.key==='Enter'||e.key===' '){e.preventDefault();menuItems()[menuFocus]?.click();}return;}
  if(e.key===' '||e.key==='Enter'){
   if(e.target?.closest?.('button')&&screen!=='play')return;
   e.preventDefault();if(e.repeat)return;ensureAudio();
   if(screen==='play'){pressStart();return;}
   if(screen==='players'){playersOk();return;}
   if(screen==='jobs'){root.querySelectorAll('.ss-job')[jobFocus]?.click();return;}
   if(screen==='final'){menuItems()[menuFocus]?.click();return;}
   onSmash(.6,'key');return;
  }
  if(screen==='players'&&(e.key==='ArrowLeft'||e.key==='ArrowDown')){e.preventDefault();setCount(playerCount-1);}
  else if(screen==='players'&&(e.key==='ArrowRight'||e.key==='ArrowUp')){e.preventDefault();setCount(playerCount+1);}
  else if(screen==='jobs'&&/^Arrow/.test(e.key)){e.preventDefault();focusJobs(jobFocus+(e.key==='ArrowLeft'||e.key==='ArrowUp'?-1:1));sfx('blip',true);}
  else if(screen==='final'&&/^Arrow/.test(e.key)){e.preventDefault();focusMenu(menuFocus+(e.key==='ArrowLeft'||e.key==='ArrowUp'?-1:1));sfx('blip',true);}
 });
 window.addEventListener('keyup',e=>{if(!active)return;if((e.key===' '||e.key==='Enter')&&screen==='play'&&windup){e.preventDefault();pressEnd();}});
 root.addEventListener('click',e=>{
  const job=e.target.closest('[data-job]');if(job){ensureAudio();chooseJob(job.dataset.job);return;}
  const b=e.target.closest('[data-ss]');if(!b)return;ensureAudio();
  const act=b.dataset.ss;
  if(act==='home')goHome();
  else if(act==='pause')openPause();
  else if(act==='resume')resume();
  else if(act==='quit-shift')quitShift();
  else if(act==='clock-in')clockIn();
  else if(act==='fewer')setCount(playerCount-1);
  else if(act==='more')setCount(playerCount+1);
  else if(act==='players-ok')playersOk();
  else if(act==='start')startCount();
  else if(act==='next')next();
  else if(act==='again')chooseJob(kind);
  else if(act==='jobs'){paintJobs();show('jobs');}
 });
 // On-screen smash button for touch and mouse players during play.
 function goHome(){closeOverlays();paused=false;clearTimers();if(typeof window.showPage==='function')window.showPage('home');else location.hash='#home';}
 function goBack(){if(screen==='jobs'){paintPlayers();show('players');}else if(screen==='players')goFront();else if(screen==='final')goFront();}

 // ---------- pause ----------
 // The site's pause menu, the same one Putt Club and Racing use.
 let pauseMenu=null;
 const overlayOpen=()=>pauseMenu?.open?pauseMenu.el:null;
 function quitShift(){closeOverlays();paused=false;clearTimers();players.length>1||results.length?showFinal():goFront();}
 function openPause(){
  if(overlayOpen())return;paused=true;windup=null;
  pauseMenu??=window.BallZPauseMenu?.create({owner:'smash-shop',game:'Smash Shop',host:stage,ready:()=>ballReady,onBack:()=>resume()});
  pauseMenu?.show({title:'Paused',actions:[
   {id:'resume',label:'Keep playing',sub:'Back to smashing',primary:true,run:()=>resume()},
   {id:'quit',label:'End this shift',sub:'See the scores so far',run:quitShift},
   {id:'home',label:'Home',sub:'Leave Smash Shop',run:goHome}
  ]});
  sfx('blip',false);paintNavHint();
 }
 function resume(){closeOverlays();paused=false;lastFrame=0;sfx('blip',true);paintNavHint();
  smashQuietUntil=now()+1; // the catch of the toss that closed the menu is not a smash
  // timers that waited while paused move the flow on now
  if(screen==='intro')later(()=>{if(screen==='intro')toReady();},1500);
  if(screen==='result'||screen==='board')later(()=>{if(screen==='result'||screen==='board')next();},2500);
  if(screen==='count'){show('ready');}
 }
 function closeOverlays(){pauseMenu?.hide();}

 // ---------- Ball2 ----------
 // Menus use the shared BallZ tap reader (red, blue, green, toss), so taps
 // mean the same here as everywhere else. Smash screens read big hits.
 const Menu=window.BallZMenuMotion,Net=window.BallZInternet;
 const nav=Menu?.ButtonNavigation&&Net?.MotionInput&&typeof ImpactDetector!=='undefined'&&typeof ShakeDetector!=='undefined'?new Menu.ButtonNavigation(new Net.MotionInput({Impact:ImpactDetector,Shake:ShakeDetector}),ShakeDetector,{tossChoice:true}):null;
 let navOn=false,navQuietUntil=0;
 const navWanted=()=>!!overlayOpen()||['players','jobs','final'].includes(screen);
 function navSample(a,g,dt,up){
  if(!nav)return;
  // On smash screens the reader only listens for a toss (menu, or Home from the
  // front door); slaps there are smashes.
  if(!(navWanted()||TOSS_SCREENS.includes(screen))||now()<navQuietUntil){if(navOn){navOn=false;nav.stop();}return;}
  if(!navOn){navOn=true;nav.setGameplayPause?.(false);nav.start();}
  nav.push(a,g,dt,up);
  const {action}=nav.frame();if(!action)return;
  if(action==='fault'){nav.start();return;}
  navAction(action);
 }
 function navAction(action){
  if(pauseMenu?.open){pauseMenu.action(action,'ball');return;}
  const o=overlayOpen();
  if(!o&&TOSS_SCREENS.includes(screen)){
   if(action!=='back')return;
   if(screen==='front')goHome();else openPause();
   navQuietUntil=now()+.35;return;
  }
  if(o||screen==='final'){
   if(action==='left'||action==='right'){sfx('blip',action==='right');focusMenu(menuFocus+(action==='right'?1:-1));}
   else if(action==='select')menuItems()[menuFocus]?.click();
   else if(action==='back'){if(o)resume();}
   return;
  }
  if(screen==='players'){
   if(action==='left')setCount(playerCount-1);else if(action==='right')setCount(playerCount+1);
   else if(action==='select')playersOk();else if(action==='back')goFront();
  }else if(screen==='jobs'){
   if(action==='left'||action==='right'){focusJobs(jobFocus+(action==='right'?1:-1));sfx('blip',action==='right');}
   else if(action==='select')root.querySelectorAll('.ss-job')[jobFocus]?.click();
   else if(action==='back'){paintPlayers();show('players');}
  }
  // after a choice the screen changes; let the tap settle before the next one counts
  navQuietUntil=now()+.35;
 }

 // ---------- frame loop ----------
 let lastField=null;
 function resize(){
  const dpr=Math.min(2,window.devicePixelRatio||1),w=stage.clientWidth||window.innerWidth,h=stage.clientHeight||window.innerHeight;
  const scale=Math.min(dpr,2560/Math.max(1,w)),W=Math.round(w*scale),H=Math.round(h*scale);
  if(canvas.width!==W||canvas.height!==H){canvas.width=W;canvas.height=H;}
  return {w,h,scale};
 }
 function frame(){
  raf=0;if(!active||document.hidden)return;
  const t=now(),dt=clamp(t-(lastFrame||t),0,.05);lastFrame=t;
  if(screen==='play'&&sim&&!paused){
   Core.step(sim,dt);stationEvents(Core.drain(sim).filter(e=>e.type!=='smash'||e.event==='gone'||e.event==='cooled'));
   if(view.ouch)view.ouch=Math.max(0,view.ouch-dt);
   if(sim.id==='bell'&&view.pendingBell&&sim.flight<.85){const r=view.pendingBell;view.pendingBell=null;if(r.event==='ding'){view.ringAt=sim.t;sfx('ding');renderer.fx(lastField,'bell',{...r,grade:'perfect',event:'ding',points:0,power:0},sim);}react(r);}
   view.ringAge=view.ringAt!=null?sim.t-view.ringAt:null;
   // aim glow: how close the moment is (for the target's shine)
   view.aim=aimLevel(sim);
   if(sim.id==='nail')view.hammerX=SIMS.nail.hammer(sim);
   if(sim.id==='moles')view.hammerX=SIMS.moles.hammer(sim);
   if(sim.done&&!finishedAt)finishedAt=t;
   if(finishedAt&&t-finishedAt>(sim.id==='bell'?.4:.9)){finishedAt=0;finishTurn();}
   paintProgress();
  }
  if(screen!=='play')finishedAt=0;
  renderer.update(paused?0:dt);
  paintMeter(t);
  const {w,h,scale}=resize();
  ctx.setTransform(scale,0,0,scale,0,0);
  const id=screen==='front'||screen==='players'||screen==='jobs'?null:simId;
  const st=sim&&['intro','ready','count','play','result'].includes(screen)?sim:null;
  if(st&&!view.hammerX&&st.id==='nail')view.hammerX=SIMS.nail.hammer(st);
  if(st&&st.id==='moles'&&view.hammerX==null)view.hammerX=SIMS.moles.hammer(st);
  // On screens before play, let the station idle in the background.
  if(st&&screen!=='play'&&screen!=='result'&&!paused){idleStep(st,dt);}
  const F=renderer.draw(ctx,{w,h,t:(st?st.t:t-t0),id:id&&st?id:null,state:st,view,Sims:SIMS,front:st?false:screen==='front'?true:'room'});
  if(F)lastField=F;
  raf=requestAnimationFrame(frame);
 }
 // The station moves gently behind the intro and ready cards.
 function idleStep(st,dt){
  if(st.id==='nail'){st.t+=dt;st.phase+=dt*SIMS.nail.speed(st)*.7;view.hammerX=SIMS.nail.hammer(st);}
  else if(st.id==='moles'){st.t+=dt;st.phase+=dt*.3;view.hammerX=SIMS.moles.hammer(st);}
  else if(st.id==='coconut'){st.t+=dt;st.angle+=dt*1.2;}
  else st.t+=dt;
 }
 function aimLevel(s){
  const S=SIMS[s.id];
  if(s.id==='nail')return clamp(1-Math.abs(S.hammer(s)-s.nx)/(s.w*1.4));
  if(s.id==='coconut')return clamp(1-Math.abs(S.offset(s))/.6);
  return 0;
 }
 function startLoop(){if(!raf&&active&&!document.hidden){lastFrame=0;raf=requestAnimationFrame(frame);}}
 document.addEventListener('visibilitychange',()=>{if(document.hidden){if(raf)cancelAnimationFrame(raf);raf=0;windup=null;if(screen==='play'&&active)openPause();}else startLoop();});
 window.addEventListener('resize',()=>{if(active&&!raf)startLoop();});

 // ---------- move card ----------
 const moveCard=window.BallZMoveCard?.create?.({host:$('.ss-move-host')})||null;
 // Move the same card element to the play corner during play.
 function placeMoveCard(){if(!moveCard)return;const host=screen==='intro'?$('.ss-move-host'):stage;if(moveCard.el.parentNode!==host)host.append(moveCard.el);moveCard.el.classList.toggle('ss-mc-corner',host===stage);}
 const observer=new MutationObserver(()=>placeMoveCard());observer.observe(stage,{attributes:true,attributeFilter:['data-screen']});

 paintRecords();paintPlayers();
 window.BallZSmashShop={
  enter(){
   active=true;paused=false;closeOverlays();clearTimers();ensureAudio();
   saved=Core.cleanSave(store?.read?.());playerCount=saved.players||playerCount;
   goFront();startLoop();
   setTimeout(()=>{if(active&&screen==='front')say('Welcome to the Smash Shop!',2);},600);
  },
  leave(){active=false;paused=false;clearTimers();closeOverlays();windup=null;nav?.stop();navOn=false;if(raf)cancelAnimationFrame(raf);raf=0;try{window.BallZVoice?.stop?.('smash-shop');}catch{}save();},
  suspend(){windup=null;if(screen==='play')openPause();},
  phase(ready){ballReady=!!ready;paintNavHint();if(!ready){nav?.stop();navOn=false;}},
  checkpoint(){save();},
  sample(a,g,dt,q){
   if(!active||!Array.isArray(a)||!Array.isArray(g))return;
   if(!ballReady){ballReady=true;paintNavHint();}
   const hit=reader.push(a,g);
   const smashScreen=!navWanted();
   if(hit&&smashScreen)onSmash(hit.power,'ball');
   let up=[0,1,0];try{if(typeof invRotate==='function')up=invRotate([0,1,0]);}catch{}
   navSample(a,g,dt,up);
  },
  mute(on){voiceOn=!on;},
  // for tests and previews
  _debug:{get screen(){return screen;},get sim(){return sim;},get players(){return players;},get results(){return results;},onSmash,clockIn,setCount,playersOk,chooseJob,startCount,beginPlay,finishTurn,next,navAction,showFinal,showBoard,get shift(){return shift;},get stationIdx(){return stationIdx;},get playerIdx(){return playerIdx;},reader}
 };
})();

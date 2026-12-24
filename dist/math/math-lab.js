/* BallZ Math Lab: one ball, five math games for ages 4 to 12+.
   Shake to count, toss to skip count, hop along a number line, spin to roll
   dice, and a quick quiz. Tap red for up or right, blue for down or left and
   green to lock in, the same as everywhere in BallZ. A mouse, finger or
   keyboard works too. Ryan narrates. Nothing is saved between visits. The
   math lives in math-core.js; this file is screens, input and sound only. */
(function(){
 'use strict';
 const C=window.BallZMathCore,root=document.getElementById('math');
 if(!C||!root||root.dataset.ready==='true')return;
 root.dataset.ready='true';
 const now=()=>performance.now()/1000;
 const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 const AGE_COLORS=['#ff6fa5','#ff9b42','#ffcf3a','#7bd64a','#3fc9a8','#3fa9ff','#6a7dff','#a466ff','#e04fd8'];
 const ICON={
  star:'<path d="M50 6l12.6 27.4 29.9 3.3-22.3 20.2 6.3 29.5L50 71.5 23.5 86.4l6.3-29.5L7.5 36.7l29.9-3.3z" fill="#ffd24a" stroke="#b37a00" stroke-width="5" stroke-linejoin="round"/><circle cx="40" cy="44" r="4" fill="#5a3a00"/><circle cx="60" cy="44" r="4" fill="#5a3a00"/><path d="M42 56q8 7 16 0" stroke="#5a3a00" stroke-width="4" fill="none" stroke-linecap="round"/>',
  apple:'<path d="M50 30c-10-8-34-6-34 22 0 22 16 40 26 40 4 0 6-2 8-2s4 2 8 2c10 0 26-18 26-40 0-28-24-30-34-22z" fill="#ff4d5e" stroke="#9e1626" stroke-width="5"/><path d="M50 30c0-8 2-14 8-20" stroke="#6b3b10" stroke-width="5" stroke-linecap="round"/><path d="M56 16c10-6 20-2 22 4-8 6-18 4-22-4z" fill="#5ccf3a"/><ellipse cx="34" cy="46" rx="6" ry="10" fill="#fff8"/>',
  fish:'<path d="M14 50c14-26 50-30 64 0-14 30-50 26-64 0z" fill="#3fb6ff" stroke="#14598f" stroke-width="5"/><path d="M76 50l18-16v32z" fill="#ff9b42" stroke="#9a4d10" stroke-width="5" stroke-linejoin="round"/><circle cx="34" cy="45" r="6" fill="#fff"/><circle cx="35" cy="45" r="3" fill="#0b2a44"/>',
  heart:'<path d="M50 88S10 62 10 36c0-14 10-24 22-24 9 0 15 5 18 12 3-7 9-12 18-12 12 0 22 10 22 24 0 26-40 52-40 52z" fill="#ff5aa8" stroke="#a11e63" stroke-width="5" stroke-linejoin="round"/><ellipse cx="30" cy="34" rx="6" ry="9" fill="#fff8"/>',
  rocket:'<path d="M50 6c18 14 22 40 14 62H36C28 46 32 20 50 6z" fill="#eef1ff" stroke="#4a4f8a" stroke-width="5"/><circle cx="50" cy="38" r="8" fill="#3fb6ff" stroke="#4a4f8a" stroke-width="4"/><path d="M36 58l-14 14v12l16-8zM64 58l14 14v12l-16-8z" fill="#ff5a6e" stroke="#4a4f8a" stroke-width="4" stroke-linejoin="round"/><path d="M42 70l8 22 8-22z" fill="#ffb22e"/>',
  cookie:'<circle cx="50" cy="50" r="40" fill="#e0a25a" stroke="#8a5420" stroke-width="5"/><circle cx="36" cy="36" r="6" fill="#4a2a10"/><circle cx="60" cy="32" r="5" fill="#4a2a10"/><circle cx="62" cy="58" r="6" fill="#4a2a10"/><circle cx="38" cy="62" r="5" fill="#4a2a10"/><circle cx="50" cy="48" r="4" fill="#4a2a10"/>'
 };
 const icon=(name,tint)=>'<span class="ml-item"'+(tint?' data-tint="'+tint+'"':'')+'><svg viewBox="0 0 100 100" aria-hidden="true">'+(ICON[name]||ICON.star)+'</svg></span>';
 const STAR_SVG='<svg viewBox="0 0 100 100" aria-hidden="true">'+ICON.star.replace(/<circle[^>]*>|<path d="M42 56[^>]*>/g,'')+'</svg>';
 const GAME_ART={
  shake:'<svg viewBox="0 0 120 120"><g stroke="#fff" stroke-width="6" stroke-linecap="round" fill="none"><path d="M14 40q-8 20 0 40"/><path d="M106 40q8 20 0 40"/><path d="M24 48q-4 12 0 24"/><path d="M96 48q4 12 0 24"/></g><circle cx="60" cy="60" r="32" fill="url(#mlb)"/><text x="60" y="114" text-anchor="middle" font-size="26" font-weight="900" fill="#fff">1 2 3</text></svg>',
  toss:'<svg viewBox="0 0 120 120"><path d="M18 100Q60 0 102 100" stroke="#fff" stroke-width="5" stroke-dasharray="4 10" stroke-linecap="round" fill="none"/><circle cx="60" cy="34" r="22" fill="url(#mlb)"/><g font-size="22" font-weight="900" fill="#fff"><text x="8" y="116">2</text><text x="52" y="78">4</text><text x="98" y="116">6</text></g></svg>',
  hop:'<svg viewBox="0 0 120 120"><path d="M8 92h104" stroke="#fff" stroke-width="6" stroke-linecap="round"/><g stroke="#fff" stroke-width="5">'+[16,38,60,82,104].map(x=>'<path d="M'+x+' 84v16"/>').join('')+'</g><path d="M38 60q22-36 44 0" stroke="#fff" stroke-width="4" stroke-dasharray="3 7" fill="none"/><circle cx="82" cy="62" r="18" fill="url(#mlb)"/><g font-size="18" font-weight="900" fill="#fff" text-anchor="middle"><text x="16" y="118">0</text><text x="60" y="118">2</text><text x="104" y="118">4</text></g></svg>',
  dice:'<svg viewBox="0 0 120 120"><g transform="rotate(-12 44 62)"><rect x="12" y="30" width="62" height="62" rx="14" fill="#fff" stroke="#2a1a6b" stroke-width="4"/><g fill="#2a1a6b"><circle cx="28" cy="46" r="6"/><circle cx="43" cy="61" r="6"/><circle cx="58" cy="76" r="6"/></g></g><g transform="rotate(14 86 74)"><rect x="60" y="48" width="50" height="50" rx="12" fill="#fff" stroke="#2a1a6b" stroke-width="4"/><g fill="#2a1a6b"><circle cx="73" cy="61" r="5"/><circle cx="97" cy="61" r="5"/><circle cx="73" cy="85" r="5"/><circle cx="97" cy="85" r="5"/></g></g><path d="M20 18q40-22 80 0" stroke="#fff" stroke-width="5" fill="none" stroke-linecap="round"/><path d="M92 8l8 10-12 4" stroke="#fff" stroke-width="5" fill="none" stroke-linecap="round" stroke-linejoin="round"/></svg>',
  quiz:'<svg viewBox="0 0 120 120"><rect x="10" y="14" width="100" height="70" rx="18" fill="#fff"/><text x="60" y="62" text-anchor="middle" font-size="38" font-weight="900" fill="#2a1a6b">3+4</text><path d="M40 84l-6 18 22-18" fill="#fff"/><circle cx="92" cy="98" r="16" fill="#bafb45" stroke="#fff" stroke-width="4"/><path d="M84 98l6 6 10-12" stroke="#1c3300" stroke-width="5" fill="none" stroke-linecap="round" stroke-linejoin="round"/></svg>'
 };
 const BALL_DEFS='<svg width="0" height="0" style="position:absolute" aria-hidden="true"><defs><radialGradient id="mlbh" cx=".35" cy=".28" r=".5"><stop offset="0" stop-color="#fff" stop-opacity=".85"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></radialGradient><linearGradient id="mlb" x1="0" x2="1"><stop offset=".44" stop-color="#3f8cff"/><stop offset=".44" stop-color="#bafb45"/><stop offset=".56" stop-color="#bafb45"/><stop offset=".56" stop-color="#ff5a6e"/></linearGradient><radialGradient id="mldf" cx=".34" cy=".28" r=".9"><stop offset="0" stop-color="#ffffff"/><stop offset=".55" stop-color="#f4f2f8"/><stop offset="1" stop-color="#d9d4e6"/></radialGradient><linearGradient id="mlds" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#cfc9de"/><stop offset="1" stop-color="#9a93b4"/></linearGradient><radialGradient id="mldp" cx=".38" cy=".32" r=".75"><stop offset="0" stop-color="#0c0818"/><stop offset=".7" stop-color="#1d1630"/><stop offset="1" stop-color="#3b3352"/></radialGradient></defs></svg>';
 const SYMBOLS=['+','−','×','÷','=','7','3','½','π','9','%','4'];

 root.innerHTML=BALL_DEFS+`<div class="ml-app" data-screen="age" data-input="mouse">
  <div class="ml-sky" aria-hidden="true">${SYMBOLS.map((s,i)=>`<span style="--x:${(i*8.3+3)%96}%;--s:${40+(i*17)%60}px;--d:${18+(i*7)%16}s;--dl:-${(i*3.7)%20}s;--r:${(i%2?-1:1)*(20+i*9)}deg">${s}</span>`).join('')}</div>
  <header class="ml-top">
   <button type="button" class="ml-btn ml-home" data-ml="home"><span aria-hidden="true">‹</span> Home<small class="ml-home-hint ml-ball-only" aria-hidden="true"></small></button>
   <h1 class="ml-brand"><span class="ml-ball" aria-hidden="true"></span>Math <b>Lab</b></h1>
   <div class="ml-chips"><button type="button" class="ml-chip" data-ml="age" aria-label="Change age" hidden></button><span class="ml-chip" data-ml-stars aria-label="Stars"><svg class="ml-star" viewBox="0 0 100 100">${ICON.star}</svg><b>0</b></span></div>
  </header>
  <main class="ml-main"></main>
  <canvas class="ml-confetti" aria-hidden="true"></canvas>
  <div class="ml-coach" aria-hidden="true"></div>
  <div class="ml-overlay" data-ml-pause hidden role="dialog" aria-label="Math Lab menu"><div class="ml-card">
   <h2>Paused</h2>
   <button type="button" class="ml-btn ml-go ml-menu" data-ml="resume">▶ Keep playing</button>
   <button type="button" class="ml-btn ml-menu" data-ml="games">Pick a game</button>
   <button type="button" class="ml-btn ml-menu" data-ml="home">‹ Home</button>
  </div></div>
 </div>`;
 const $=s=>root.querySelector(s),$$=s=>[...root.querySelectorAll(s)];
 const app=$('.ml-app'),main=$('.ml-main'),coachHost=$('.ml-coach'),confetti=$('.ml-confetti');

 // ---------- state (this visit only) ----------
 let active=false,ballReady=false,screen='age',age=null,game=null,round=null,problem=null,phase='idle',value=0,focus=0,lock=false,stars=0;
 let shakesDone=0,tossesDone=0,diceRolled=false,dice=null,demoSeen=new Set(),timers=[],ryanOk=true;
 const later=(fn,ms)=>{const t=setTimeout(()=>{timers=timers.filter(x=>x!==t);if(active)fn();},ms);timers.push(t);return t;};
 const clearTimers=()=>{timers.forEach(clearTimeout);timers=[];};

 // ---------- sound ----------
 const audio={ctx:null};
 const muted=()=>!!window.BallZMasterSound?.muted;
 function ac(){
  try{
   if(audio.ctx){if(audio.ctx.state==='suspended')audio.ctx.resume?.().catch(()=>{});return audio.ctx;}
   const A=window.AudioContext||window.webkitAudioContext;if(!A)return null;
   const c=new A();audio.ctx=c;audio.out=c.createGain();audio.out.gain.value=.7;audio.out.connect(c.destination);return c;
  }catch{return null;}
 }
 function tone(f,at,dur,{type='sine',gain=.15,slide=0}={}){
  const c=audio.ctx;if(!c||muted())return;
  const o=c.createOscillator(),g=c.createGain();o.type=type;o.frequency.setValueAtTime(f,at);if(slide)o.frequency.exponentialRampToValueAtTime(Math.max(30,f*slide),at+dur);
  g.gain.setValueAtTime(0,at);g.gain.linearRampToValueAtTime(gain,at+.01);g.gain.exponentialRampToValueAtTime(.0008,at+dur);o.connect(g).connect(audio.out);o.start(at);o.stop(at+dur+.05);
 }
 const N=n=>440*Math.pow(2,(n-69)/12);
 const sfx={
  tick(up){const c=ac();if(!c)return;tone(up?N(79):N(72),c.currentTime,.09,{type:'triangle',gain:.12});},
  pop(i=0){const c=ac();if(!c)return;const t=c.currentTime;tone(N(72+(i%8)*2),t,.16,{type:'triangle',gain:.16});tone(N(84+(i%8)*2),t+.03,.12,{gain:.06});},
  whoosh(){const c=ac();if(!c)return;tone(300,c.currentTime,.4,{type:'sawtooth',gain:.04,slide:4});},
  rattle(){const c=ac();if(!c)return;const t=c.currentTime;for(let i=0;i<9;i++)tone(900+Math.random()*900,t+i*.07,.05,{type:'square',gain:.04});},
  ok(){const c=ac();if(!c)return;const t=c.currentTime;[72,76,79,84].forEach((n,i)=>tone(N(n),t+i*.07,.4,{type:'triangle',gain:.13}));},
  no(){const c=ac();if(!c)return;const t=c.currentTime;tone(N(64),t,.18,{type:'triangle',gain:.12});tone(N(60),t+.14,.3,{type:'triangle',gain:.12});},
  choose(){const c=ac();if(!c)return;const t=c.currentTime;tone(N(76),t,.1,{type:'triangle',gain:.12});tone(N(83),t+.06,.14,{gain:.08});},
  fanfare(tier){const c=ac();if(!c)return;const t=c.currentTime;const seq=tier==='perfect'?[60,64,67,72,76,79,84,88]:tier==='great'?[60,64,67,72,76,84]:[60,64,67,72];
   seq.forEach((n,i)=>{tone(N(n),t+i*.11,.6,{type:'triangle',gain:.12});tone(N(n+12),t+i*.11,.4,{gain:.04});});
   [48,55,60,64].forEach(n=>tone(N(n),t+seq.length*.11,1.6,{type:'sawtooth',gain:.03}));}
 };
 // Ryan, from the recorded BallZ phrase bank. Missing lines are skipped.
 function say(words,priority=2){if(!words||!ryanOk)return;try{window.BallZVoice?.speak?.(words,{channel:'math',priority,replace:true,maxAge:2600,valid:()=>active});}catch{}}
 function sayNumber(v){const w=C.numberCue(v);if(w)say(w,1);}

 // ---------- coach card (the BallZ lesson card) ----------
 let card=null;
 function coach(gesture,verb,line){
  if(!card&&window.BallZMoveCard)card=window.BallZMoveCard.create({host:coachHost});
  if(!card)return;
  if(!gesture){card.hide();return;}
  card.show({gesture,verb,line:line||'',size:'chip'});
 }

 // ---------- helpers ----------
 function paintStars(){$('[data-ml-stars] b').textContent=String(stars);}
 function paintAgeChip(){const b=$('[data-ml="age"]');b.hidden=age===null||screen==='age';if(age!==null)b.innerHTML='Age <b>'+C.ageLabel(age)+'</b>';}
 // The ball's way out, shown under Home: shake (or toss while shaking is the move) opens the menu.
 function escapeMoves(){return game==='shake'?['back']:game==='toss'?['menu']:['back'];}
 function paintHomeHint(){
  const h=$('.ml-home-hint');if(!h)return;
  const t=screen!=='play'?'Shake: Home':phase==='move'?(escapeMoves()[0]==='menu'?'Shake: menu':'Toss: menu'):'Shake: menu';
  if(h.textContent!==t)h.textContent=t;
 }
 function setScreen(name,html){
  screen=name;app.dataset.screen=name;main.innerHTML='<section class="ml-screen ml-s-'+name+'">'+html+'</section>';paintHomeHint();
  focus=0;paintAgeChip();coach(null);
 }
 const focusables=()=>{
  if(!$('[data-ml-pause]').hidden)return $$('[data-ml-pause] .ml-menu');
  if(screen==='age')return $$('.ml-age');
  if(screen==='games')return $$('.ml-game');
  if(screen==='end')return $$('.ml-end-btns .ml-btn');
  if(screen==='play'&&problem?.mode==='choice'&&phase==='answer')return $$('.ml-choice');
  return [];
 };
 function paintFocus(){
  const list=focusables();list.forEach((el,i)=>el.classList.toggle('ml-focus',i===focus));
 }
 function moveFocus(d){const list=focusables();if(!list.length)return;focus=(focus+d+list.length)%list.length;paintFocus();sfx.tick(d>0);if(screen==='end')list[focus]?.scrollIntoView?.({block:'nearest',behavior:'smooth'});}
 function legend(kind){
  // kind: 'pick' (red/blue move, green choose), 'dial' (+/-), 'side' (left/right)
  const lr=kind==='dial'?['−','+']:['←','→'];
  return '<div class="ml-legend ml-ball-only" aria-hidden="true"><span class="ml-key" data-k="blue"><span class="ml-dot">'+lr[0]+'</span>Tap blue</span><span class="ml-key" data-k="green"><span class="ml-dot">✓</span>Tap green</span><span class="ml-key" data-k="red"><span class="ml-dot">'+lr[1]+'</span>Tap red</span></div>';
 }
 function burst(kind,text){const b=document.createElement('div');b.className='ml-burst';b.dataset.k=kind;b.textContent=text;main.querySelector('.ml-screen')?.append(b);setTimeout(()=>b.remove(),1000);}

 // ---------- screens ----------
 function showAge(){
  clearTimers();round=null;problem=null;phase='idle';
  setScreen('age',`<span class="ml-ball ml-hero-ball" aria-hidden="true"></span><p class="ml-say"><span class="ml-speaker" aria-hidden="true">🔊</span>How old are you?</p>
   <div class="ml-ages" role="group" aria-label="Your age">${C.AGES.map((a,i)=>`<button type="button" class="ml-age" data-age="${a}" style="--c:${AGE_COLORS[i]}" aria-label="${a>=12?'12 or older':a+' years old'}">${a>=12?'12<small>+</small>':a}</button>`).join('')}</div>
   ${legend('pick')}`);
  if(age!==null)focus=C.AGES.indexOf(age);
  paintFocus();
  coach(ballReady?'tap-red':null,'Tap red','Next');
  say('welcome to math lab',3);later(()=>say('how old are you',2),1700);
 }
 function showGames(){
  clearTimers();round=null;problem=null;phase='idle';
  setScreen('games',`<p class="ml-say"><span class="ml-speaker" aria-hidden="true">🔊</span>Pick a game!</p>
   <div class="ml-games">${C.GAMES.map(g=>`<button type="button" class="ml-game" data-game="${g.id}" style="--c:${g.color}" aria-label="${g.name}">${GAME_ART[g.id]}<b>${g.name}</b></button>`).join('')}</div>
   ${legend('pick')}`);
  if(game)focus=Math.max(0,C.GAMES.findIndex(g=>g.id===game));
  paintFocus();say('pick a game',2);
 }
 const MOVE={shake:['shake','Shake!'],toss:['toss','Toss!'],dice:['twist','Spin!']};
 function startGame(id){
  game=id;round=new C.Round(id,age);stars=0;paintStars();
  setScreen('play',`<div class="ml-pips" aria-label="Progress">${Array.from({length:round.total},(_,i)=>`<span class="ml-pip" data-i="${i}"></span>`).join('')}<span class="ml-streak" aria-live="polite"></span></div>
   <div class="ml-stage" aria-live="polite"></div>
   <div class="ml-controls"></div>`);
  sfx.choose();
  if(!demoSeen.has(id)){
   demoSeen.add(id);
   const move=MOVE[id];
   if(ballReady)coach(move?move[0]:'tap-red',move?move[1]:'Tap red',move?'':'Tap green to lock it in');
   later(nextProblem,id==='quiz'||id==='hop'?400:900);
  }else nextProblem();
 }
 function paintPips(){
  const res=round.results;
  $$('.ml-pip').forEach((p,i)=>p.dataset.s=i<res.length?(res[i].ok?'ok':'miss'):i===res.length?'now':'');
  const s=$('.ml-streak');if(s)s.textContent=round.streak>=2?'🔥 '+round.streak:'';
 }
 function nextProblem(){
  if(!round)return;
  if(round.done){showEnd();return;}
  lock=false;shakesDone=0;tossesDone=0;diceRolled=false;value=0;focus=0;
  if(game==='dice'){dice=C.rollDice(age,round.random);problem=round.next(dice);}
  else problem=round.next();
  readers.reset();
  phase=game==='shake'||game==='toss'||game==='dice'?'move':'answer';
  if(problem.mode==='dial')value=problem.start;
  if(problem.mode==='hop')value=problem.start;
  if(problem.mode==='choice')focus=problem.layout==='side'?-1:0;
  paintPips();renderStage(true);
  if(phase==='move'){
   const cue=game==='shake'?problem.phases[0].cue:problem.cue;say(cue,2);
  }else if(problem.cue)say(problem.cue,2);
 }

 // ---------- the play stage ----------
 function visualHTML(p){
  const v=p.visual||{};
  if(v.type==='count')return '<div class="ml-items">'+Array.from({length:v.n},()=>icon(v.icon)).join('')+'</div>';
  if(v.type==='add')return '<div class="ml-items">'+Array.from({length:v.a},()=>icon(v.icon)).join('')+'</div><span class="ml-die-op">+</span><div class="ml-items">'+Array.from({length:v.b},()=>icon(v.icon,1)).join('')+'</div>';
  if(v.type==='clock')return clockSVG(v.h,v.m);
  return '';
 }
 function clockSVG(h,m){
  const ma=m*6,ha=(h%12)*30+m*.5;
  return '<svg class="ml-clock" viewBox="0 0 200 200" role="img" aria-label="Clock"><circle cx="100" cy="100" r="92" fill="#fff" stroke="#2a1a6b" stroke-width="8"/>'+
   Array.from({length:12},(_,i)=>{const a=(i+1)*30*Math.PI/180;return '<text x="'+(100+70*Math.sin(a)).toFixed(1)+'" y="'+(100-70*Math.cos(a)+9).toFixed(1)+'" text-anchor="middle" font-size="24" font-weight="900" fill="#2a1a6b">'+(i+1)+'</text>';}).join('')+
   '<line x1="100" y1="100" x2="100" y2="54" stroke="#ff5a6e" stroke-width="10" stroke-linecap="round" transform="rotate('+ha+' 100 100)"/>'+
   '<line x1="100" y1="100" x2="100" y2="26" stroke="#3f8cff" stroke-width="7" stroke-linecap="round" transform="rotate('+ma+' 100 100)"/><circle cx="100" cy="100" r="8" fill="#2a1a6b"/></svg>';
 }
 function pizzaSVG(n,d){
  let s='<svg class="ml-pizza" viewBox="0 0 200 200" role="img" aria-label="'+n+' of '+d+' slices"><circle cx="100" cy="100" r="92" fill="#f6d28b" stroke="#b9772f" stroke-width="8"/>';
  for(let i=0;i<d;i++){const a0=i/d*2*Math.PI-Math.PI/2,a1=(i+1)/d*2*Math.PI-Math.PI/2,big=a1-a0>Math.PI?1:0;
   const p='M100 100L'+(100+84*Math.cos(a0)).toFixed(1)+' '+(100+84*Math.sin(a0)).toFixed(1)+'A84 84 0 '+big+' 1 '+(100+84*Math.cos(a1)).toFixed(1)+' '+(100+84*Math.sin(a1)).toFixed(1)+'Z';
   s+='<path d="'+p+'" fill="'+(i<n?'#ff6b4a':'#fff3d6')+'" stroke="#b9772f" stroke-width="4"/>';
   if(i<n){const am=(a0+a1)/2;s+='<circle cx="'+(100+52*Math.cos(am)).toFixed(1)+'" cy="'+(100+52*Math.sin(am)).toFixed(1)+'" r="8" fill="#b3261e"/>';}
  }
  return s+'</svg>';
 }
 // a real six-sided die: rounded ivory cube with a visible lower edge, soft shine and carved dark pips
 const DIE_FACES={1:[4],2:[2,6],3:[2,4,6],4:[0,2,6,8],5:[0,2,4,6,8],6:[0,2,3,5,6,8]};
 function dieSVG(n){
  const on=DIE_FACES[n]||[];
  const pips=on.map(i=>{const x=27+(i%3)*23,y=26+(i/3|0)*23,r=n===1?11.5:9;
   return '<circle cx="'+x+'" cy="'+y+'" r="'+r+'" fill="url(#mldp)"/><path d="M'+(x+r*.94).toFixed(1)+' '+(y+r*.34).toFixed(1)+'A'+(r*.98).toFixed(1)+' '+(r*.98).toFixed(1)+' 0 0 1 '+(x-r*.34).toFixed(1)+' '+(y+r*.94).toFixed(1)+'" stroke="#fff" stroke-opacity=".75" stroke-width="1.6" fill="none" stroke-linecap="round"/>';}).join('');
  return '<svg viewBox="0 0 100 106" aria-hidden="true"><rect x="2" y="9" width="96" height="95" rx="21" fill="url(#mlds)"/><rect x="2" y="2" width="96" height="94" rx="21" fill="url(#mldf)"/><rect x="3.5" y="3.5" width="93" height="91" rx="19.5" fill="none" stroke="#fff" stroke-width="2"/><path d="M16 12h40q-30 4-40 30z" fill="#fff" opacity=".7"/>'+pips+'</svg>';
 }
 function dieHTML(n,extra='',k=0){
  return '<span class="ml-die" '+extra+' style="--tilt:'+[-5,4,-2,6][k%4]+'deg" role="img" aria-label="'+n+'">'+dieSVG(n)+'</span>';
 }
 function shakeHTML(p){
  const ph=p.phases,eff=ph[0].effect;
  if(eff==='one'){
   let html='<div class="ml-items">',k=0;
   ph.forEach((x,pi)=>{for(let i=0;i<x.shakes;i++){html+=icon(p.icon,pi?1:0).replace('class="ml-item"','class="ml-item" data-on="'+(k<shakesDone)+'" data-k="'+k+'"');k++;}});
   return html+'</div>';
  }
  if(eff==='group'){
   const s=ph[0].size;return '<div class="ml-groups">'+Array.from({length:ph[0].shakes},(_,i)=>'<span class="ml-group" data-on="'+(i<shakesDone)+'" style="grid-template-columns:repeat('+Math.min(5,s)+',clamp(14px,2.2vw,22px))">'+'<i></i>'.repeat(s)+'</span>').join('')+'</div>';
  }
  if(eff==='take'){
   const s=ph[0].size,T=p.start;return '<div class="ml-items">'+Array.from({length:T},(_,i)=>icon(p.icon).replace('class="ml-item"','class="ml-item" data-gone="'+(i>=T-shakesDone*s)+'"')).join('')+'</div>';
  }
  return '<div class="ml-big" aria-live="polite">'+C.shakeValue(p,shakesDone)+'</div>';
 }
 function renderStage(fresh=false){
  const stage=$('.ml-stage'),ctl=$('.ml-controls');if(!stage||!problem)return;
  const p=problem;let top='',mid='',ans='';
  const prompt=p.prompt?'<div class="ml-prompt">'+p.prompt+'</div>':'';
  const sub=p.sub?'<div class="ml-sub">'+esc(p.sub)+'</div>':'';
  if(game==='shake'){
   mid=shakeHTML(p);
   if(phase==='move'){const ph=phaseOf(p);top=(p.phases.length>1||C.band(age)!=='little'?prompt:'')+sub;
    ans='<div class="ml-move" data-move="shake"><span class="ml-ball"></span>Shake!</div>';
    void ph;}
   else{top=prompt||'<div class="ml-prompt" style="font-size:clamp(36px,6vw,70px)">How many?</div>';}
  }else if(game==='toss'){
   const shown=phase==='move'?tossesDone:p.terms.length;
   mid='<div class="ml-trail">'+p.terms.map((t,i)=>'<span class="ml-bubble" data-on="'+(i<shown)+'" data-i="'+i+'">'+esc(p.fmt(t))+'</span>').join('')+'<span class="ml-bubble" data-q="'+(phase!=='move')+'" data-on="'+(phase!=='move')+'">?</span></div>';
   if(phase==='move')ans='<div class="ml-move" data-move="toss"><span class="ml-ball"></span>Toss!</div>';
   else top='<div class="ml-sub">What comes next?</div>';
  }else if(game==='hop'){
   top=prompt;mid=lineHTML(p);
  }else if(game==='dice'){
   const d=p.dice;
   const face=n=>phase==='move'?((Math.random()*6|0)+1):n,dieAttr=phase==='move'?'data-wait="true"':'data-roll="'+fresh+'"';
   if(p.fractions)mid='<div class="ml-dice">'+[0,1].map(k=>'<div class="ml-frac">'+dieHTML(face(d[2*k]),dieAttr,2*k)+'<hr>'+dieHTML(face(d[2*k+1]),dieAttr,2*k+1)+'</div>').join('<span class="ml-die-op">or</span>')+'</div>';
   else mid='<div class="ml-dice">'+d.map((n,k)=>dieHTML(face(n),dieAttr,k)).join('')+'</div>';
   if(phase==='move'){ans='<div class="ml-move" data-move="spin"><span class="ml-ball"></span>Spin!</div><div class="ml-meter ml-ball-only"><i></i></div>';}
   else top=(p.prompt&&age!==4?'<div class="ml-prompt">'+p.prompt+'</div>':age===4?'<div class="ml-prompt" style="font-size:clamp(36px,6vw,70px)">How many?</div>':'')+sub;
  }else{
   top=prompt+sub+(p.kind==='count'?'<div class="ml-prompt" style="font-size:clamp(36px,6vw,70px)">How many?</div>':'')+(p.layout==='side'&&!p.prompt&&p.cue?'<div class="ml-prompt" style="font-size:clamp(32px,5vw,60px)">'+(p.cue==='which one is smaller'?'Which is smaller?':'Which is bigger?')+'</div>':'');
   if(p.visual?.type==='pizza')mid='';
   else mid='<div class="ml-visual">'+visualHTML(p)+'</div>';
   if(p.mode==='dial'&&!p.prompt&&!p.visual)top='';
  }
  if(phase==='answer')ans=answerHTML(p);
  stage.innerHTML=top+mid+'<div class="ml-answer">'+ans+'</div>';
  // bottom controls: the move button for mouse players, or the tap legend
  if(phase==='move'){
   const label={shake:'Shake',toss:'Toss',dice:'Spin'}[game];
   ctl.innerHTML='<button type="button" class="ml-action ml-mouse-only" data-ml="move"><span class="ml-ball"></span>'+label+'</button><span class="ml-key ml-ball-only" data-k="move"><span class="ml-dot">!</span>'+label+' your ball</span>';
  }else ctl.innerHTML=p.mode==='dial'||p.mode==='hop'?legend('dial'):legend(p.layout==='side'?'side':'pick');
  paintFocus();paintHomeHint();
  if(game==='hop')placeBuddy(false);
 }
 const phaseOf=p=>{let left=shakesDone;for(const ph of p.phases){if(left<ph.shakes)return ph;left-=ph.shakes;}return p.phases[p.phases.length-1];};
 function answerHTML(p){
  if(p.mode==='dial')return '<div class="ml-dial"><button type="button" class="ml-arrow" data-k="blue" data-ml="down" aria-label="Less">−</button><span class="ml-dial-num" aria-live="polite">'+esc(p.label(value))+'</span><button type="button" class="ml-arrow" data-k="red" data-ml="up" aria-label="More">+</button><button type="button" class="ml-arrow" data-k="green" data-ml="ok" aria-label="Lock it in">✓</button></div>';
  if(p.mode==='hop')return '<div class="ml-dial"><button type="button" class="ml-arrow" data-k="blue" data-ml="down" aria-label="Hop back">←</button><button type="button" class="ml-arrow" data-k="green" data-ml="ok" aria-label="Land here">✓</button><button type="button" class="ml-arrow" data-k="red" data-ml="up" aria-label="Hop forward">→</button></div>';
  const v=p.visual||{};
  const inner=(c,i)=>{
   if(v.type==='groups')return '<div class="ml-items">'+Array.from({length:i?v.right:v.left},()=>icon(v.icon,i)).join('')+'</div>';
   if(v.type==='pizza')return pizzaSVG(...(i?v.right:v.left));
   return esc(c.label);
  };
  return '<div class="ml-choices" data-layout="'+(p.layout||'row')+'">'+p.choices.map((c,i)=>'<button type="button" class="ml-choice" data-choice="'+i+'" aria-label="'+esc(c.label)+'">'+inner(c,i)+'</button>').join('')+'</div>';
 }
 function lineHTML(p){
  const n=p.hi-p.lo,every=n<=12?1:n<=20?(p.unit===C.tenths?5:2):5;
  let ticks='',labels='';
  for(let k=p.lo;k<=p.hi;k++){
   const x=((k-p.lo)/n*94+3).toFixed(2),major=(k-p.lo)%every===0;
   ticks+='<line x1="'+x+'%" x2="'+x+'%" y1="62%" y2="'+(major?'82%':'74%')+'" stroke="#fff" stroke-width="'+(major?4:3)+'" stroke-linecap="round"/>';
   if(major)labels+='<text x="'+x+'%" y="97%" text-anchor="middle" fill="#fff" font-size="clamp(14px,2.2vw,24px)" font-weight="900">'+esc(p.unit(k))+'</text>';
  }
  const target=age===4?'<div class="ml-sub">Hop to the number!</div>':'';
  return target+'<div class="ml-line"><svg aria-hidden="true"><line x1="1%" x2="99%" y1="68%" y2="68%" stroke="#fff" stroke-width="6" stroke-linecap="round"/>'+ticks+labels+'</svg><div class="ml-buddy"><div class="ml-here"></div><span class="ml-ball"></span></div></div>';
 }
 function placeBuddy(hop){
  const p=problem,b=$('.ml-buddy');if(!b||!p)return;
  b.style.left=((value-p.lo)/(p.hi-p.lo)*94+3)+'%';
  b.querySelector('.ml-here').textContent=p.unit(value);
  if(hop){b.dataset.hop='false';void b.offsetWidth;b.dataset.hop='true';}
 }

 // ---------- moves: shake, toss, spin ----------
 function shake(){
  if(phase!=='move'||game!=='shake'||lock)return;
  const need=C.shakesNeeded(problem);if(shakesDone>=need)return;
  const before=phaseOf(problem);shakesDone++;
  const eff=problem.phases[0].effect;
  sfx.pop(shakesDone);
  if(eff==='one'){const el=$('.ml-item[data-k="'+(shakesDone-1)+'"]');if(el){el.dataset.on='true';el.dataset.pop='true';}sayNumber(shakesDone);}
  else if(eff==='group'){const el=$$('.ml-group')[shakesDone-1];if(el)el.dataset.on='true';sayNumber(shakesDone);}
  else if(eff==='take'){const s=problem.phases[0].size,T=problem.start;$$('.ml-item').forEach((el,i)=>{if(i>=T-shakesDone*s)el.dataset.gone='true';});sayNumber(shakesDone);}
  else{const b=$('.ml-big');if(b){b.textContent=String(C.shakeValue(problem,shakesDone));b.dataset.pop='false';void b.offsetWidth;b.dataset.pop='true';}sayNumber(C.shakeValue(problem,shakesDone));}
  if(shakesDone>=need){lock=true;later(()=>{lock=false;toAnswer();},900);}
  else if(phaseOf(problem)!==before){lock=true;later(()=>{lock=false;say(phaseOf(problem).cue,2);},700);}
 }
 function toss(){
  if(phase!=='move'||game!=='toss'||lock)return;
  if(tossesDone>=problem.terms.length)return;
  const i=tossesDone++;sfx.whoosh();
  const el=$('.ml-bubble[data-i="'+i+'"]');if(el){el.dataset.on='true';el.dataset.pop='true';}
  const t=problem.terms[i];if(problem.fmt===String)sayNumber(t);
  if(tossesDone>=problem.terms.length){lock=true;later(()=>{lock=false;toAnswer();},900);}
 }
 function roll(){
  if(phase!=='move'||game!=='dice'||lock)return;
  lock=true;sfx.rattle();
  // tumble the dice faces, then land on the rolled numbers
  let n=0;const spin=setInterval(()=>{
   if(!active){clearInterval(spin);return;}
   $$('.ml-die').forEach(d=>{d.innerHTML=dieSVG((Math.random()*6|0)+1);d.dataset.wait='false';d.dataset.tumble='true';});
   if(++n>7){clearInterval(spin);lock=false;toAnswer(true);}
  },80);
 }
 function toAnswer(fresh=false){
  phase='answer';readers.reset();renderStage(fresh);
  coach(null);
  const p=problem;
  if(p.cue&&game==='dice')say(p.cue==='spin the ball to roll the dice'?null:p.cue,2);
  else if(game==='shake'||game==='toss')say(game==='toss'?null:p.cue,2);
  if(game==='toss')say(null);
 }

 // ---------- answering ----------
 function adjust(d){
  if(phase!=='answer'||lock||!problem)return;
  const p=problem;
  if(p.mode==='dial'){const v=C.clamp(value+d,p.min,p.max);if(v===value){sfx.no();return;}value=v;const el=$('.ml-dial-num');if(el){el.textContent=p.label(value);el.dataset.pop='false';void el.offsetWidth;el.dataset.pop='true';}sfx.tick(d>0);sayNumber(value);return;}
  if(p.mode==='hop'){const v=C.clamp(value+d,p.lo,p.hi);if(v===value){sfx.no();return;}value=v;placeBuddy(true);sfx.tick(d>0);if(p.unit===String||p.unit===C.neg)sayNumber(value);else if(p.step&&p.step>1)sayNumber(value*p.step);return;}
  if(p.mode==='choice'){
   if(p.layout==='side'){focus=d<0?0:1;}else{focus=focus<0?0:(focus+d+p.choices.length)%p.choices.length;}
   paintFocus();sfx.tick(d>0);
  }
 }
 function submit(){
  if(phase!=='answer'||lock||!problem||!round)return;
  const p=problem;let v;
  if(p.mode==='dial'||p.mode==='hop')v=value;
  else{if(focus<0){sfx.no();return;}v=focus;}
  const res=round.submit(v);if(!res)return;
  const mark=p.mode==='choice'?$('.ml-choice[data-choice="'+v+'"]'):$('.ml-dial-num')||$('.ml-buddy .ml-here');
  if(res.ok){
   lock=true;sfx.ok();stars++;paintStars();if(mark)mark.dataset.mark='ok';burst('ok','✓');
   const streak=res.streak;
   say(streak>=3&&streak%3===0?'super streak':game==='shake'||game==='toss'?pick(['great counting','correct','you got it']):pick(['correct','you got it','awesome']),2);
   confettiBurst(28);paintPips();later(nextProblem,1500);
  }else if(!res.final){
   sfx.no();if(mark){mark.dataset.mark='no';setTimeout(()=>{if(mark)delete mark.dataset.mark;},450);}burst('no','Try again!');say('so close! try again',2);
  }else{
   lock=true;sfx.no();say('good try! here\'s the answer',2);
   // show the right answer
   if(p.mode==='choice'){const right=$('.ml-choice[data-choice="'+p.answer+'"]');focus=p.answer;paintFocus();if(right)right.dataset.mark='ok';}
   else if(p.mode==='dial'){value=p.answer;const el=$('.ml-dial-num');if(el){el.textContent=p.label(value);el.dataset.mark='ok';}}
   else{value=p.answer;placeBuddy(true);}
   paintPips();later(nextProblem,2600);
  }
 }
 const pick=list=>list[Math.floor(Math.random()*list.length)];

 // ---------- end of round ----------
 function heroSVG(band,tier){
  if(band==='little')return '<svg class="ml-cele-hero" viewBox="0 0 100 100" aria-hidden="true">'+ICON.star+'<circle cx="28" cy="54" r="5" fill="#ff8ab3" opacity=".8"/><circle cx="72" cy="54" r="5" fill="#ff8ab3" opacity=".8"/></svg>';
  const cup={perfect:'#ffd24a',great:'#ffd24a',good:'#d7dde8',finish:'#e0965a'}[tier];
  if(band==='middle')return '<svg class="ml-cele-hero" viewBox="0 0 100 100" aria-hidden="true"><path d="M30 14h40v18c0 16-9 26-20 26S30 48 30 32z" fill="'+cup+'" stroke="#6b4500" stroke-width="3"/><path d="M30 20H16c0 14 8 20 16 20M70 20h14c0 14-8 20-16 20" stroke="'+cup+'" stroke-width="6" fill="none"/><rect x="44" y="58" width="12" height="14" fill="'+cup+'"/><rect x="30" y="72" width="40" height="12" rx="3" fill="#5b3b9a" stroke="#fff" stroke-width="2"/><text x="50" y="40" text-anchor="middle" font-size="18" font-weight="900" fill="#6b4500">1</text></svg>';
  return '<svg class="ml-cele-hero" viewBox="0 0 100 100" aria-hidden="true"><circle cx="50" cy="50" r="44" fill="none" stroke="#ffffff22" stroke-width="8"/><circle cx="50" cy="50" r="44" fill="none" stroke="#bafb45" stroke-width="8" stroke-linecap="round" stroke-dasharray="'+(276*(round.correct/round.total)).toFixed(1)+' 400" transform="rotate(-90 50 50)"/><text x="50" y="58" text-anchor="middle" font-size="24" font-weight="900" fill="#fff">'+Math.round(round.correct/round.total*100)+'%</text></svg>';
 }
 function showEnd(){
  clearTimers();phase='end';
  const c=C.celebration(age,round.correct,round.total);
  const balloons=c.band==='little'?Array.from({length:9},(_,i)=>'<span class="ml-balloon" style="left:'+(5+i*11)+'%;--c:'+AGE_COLORS[i]+';--d:'+(5+i%4)+'s;--dl:'+(i*.45)+'s;--sw:'+(i%2?-40:40)+'px"></span>').join(''):'';
  const starsHTML='<div class="ml-cele-stars">'+[1,2,3].map(i=>STAR_SVG.replace('<svg','<svg data-dim="'+(i>c.stars)+'"')).join('')+'</div>';
  const rank=c.band==='big'?'<div class="ml-rank">Rank unlocked</div>':'';
  const stats=c.band==='little'?'':'<div class="ml-stats"><span class="ml-stat"><b>'+round.correct+'/'+round.total+'</b>right</span><span class="ml-stat"><b>'+round.best+'</b>best streak</span><span class="ml-stat"><b>'+round.results.filter(r=>r.ok&&r.tries===1).length+'</b>first try</span></div>';
  const rows=round.results.map(r=>'<div class="ml-row" data-ok="'+r.ok+'"><span class="n">'+r.n+'.</span><span class="q">'+esc(r.q)+'</span><span class="a">'+(r.ok&&r.tries===1?esc(r.answer):(r.given!==r.answer?'<s>'+esc(r.given)+'</s>':'')+'<em>'+esc(r.answer)+'</em>')+'</span><span class="m">'+(r.ok?'✓':'✗')+'</span></div>').join('');
  setScreen('end',`<div class="ml-cele" data-band="${c.band}" data-tier="${c.tier}">${balloons}${rank}${heroSVG(c.band,c.tier)}<h2 class="ml-cele-title">${esc(c.title)}</h2>
    <div class="ml-cele-score">${round.correct}<small>/ ${round.total} right</small></div>${c.band==='big'?stats:starsHTML+stats}</div>
   <div class="ml-sheet" role="table" aria-label="Scorecard"><h3>${esc(C.GAMES.find(g=>g.id===game).name)} · Age ${C.ageLabel(age)}<span>${round.correct}/${round.total}</span></h3><div class="ml-rows">${rows}</div><p class="ml-note">Crossed out: first answer. Green: the right answer.</p></div>
   <div class="ml-end-btns"><button type="button" class="ml-btn ml-go" data-ml="again">↻ Play again</button><button type="button" class="ml-btn" data-ml="games">Pick a game</button><button type="button" class="ml-btn" data-ml="home">‹ Home</button></div>`);
  paintFocus();sfx.fanfare(c.tier);
  confettiBurst(c.tier==='perfect'?260:c.tier==='great'?200:150,true);
  later(()=>confettiBurst(120,true),1400);
  later(()=>say(c.cheer,3),600);
  later(()=>say('let\'s play another round',2),4200);
 }

 // ---------- confetti ----------
 let parts=[],craf=0;
 function confettiBurst(n,wide=false){
  const w=confetti.clientWidth||innerWidth,h=confetti.clientHeight||innerHeight;
  const cols=['#bafb45','#ff5a6e','#3f8cff','#ffd24a','#ff8ad1','#7be0ff','#fff'];
  for(let i=0;i<n;i++)parts.push({x:wide?Math.random()*w:w/2+(Math.random()-.5)*120,y:wide?-20-Math.random()*h*.4:h*.45,vx:(Math.random()-.5)*(wide?120:520),vy:wide?60+Math.random()*120:-260-Math.random()*360,
   r:Math.random()*6.28,vr:(Math.random()-.5)*12,s:5+Math.random()*7,c:cols[i%cols.length],life:wide?5:2.2});
  if(!craf)craf=requestAnimationFrame(drawConfetti);
 }
 let clast=0;
 function drawConfetti(t){
  craf=0;const dpr=Math.min(2,devicePixelRatio||1),w=confetti.clientWidth,h=confetti.clientHeight;
  if(confetti.width!==Math.round(w*dpr)){confetti.width=Math.round(w*dpr);confetti.height=Math.round(h*dpr);}
  const ctx=confetti.getContext('2d');ctx.setTransform(dpr,0,0,dpr,0,0);ctx.clearRect(0,0,w,h);
  const dt=Math.min(.05,(t-(clast||t))/1000);clast=t;
  parts=parts.filter(p=>(p.life-=dt)>0&&p.y<h+40);
  for(const p of parts){p.vy+=420*dt;p.vx*=.99;p.x+=p.vx*dt;p.y+=p.vy*dt;p.r+=p.vr*dt;ctx.save();ctx.translate(p.x,p.y);ctx.rotate(p.r);ctx.fillStyle=p.c;ctx.globalAlpha=Math.min(1,p.life);ctx.fillRect(-p.s/2,-p.s/4,p.s,p.s/2);ctx.restore();}
  if(parts.length&&active)craf=requestAnimationFrame(drawConfetti);else{clast=0;ctx.clearRect(0,0,w,h);}
 }

 // ---------- input: buttons, keys, Ball2 ----------
 function goHome(){closePause();if(typeof window.showPage==='function')window.showPage('home');else location.hash='#home';}
 function openPause(){const o=$('[data-ml-pause]');if(!o.hidden)return;o.hidden=false;focus=0;paintFocus();sfx.choose();}
 function closePause(){const o=$('[data-ml-pause]');if(o.hidden)return;o.hidden=true;focus=screen==='play'&&problem?.mode==='choice'?(problem.layout==='side'?-1:0):0;paintFocus();}
 function act(name){
  ac();
  if(name==='home')return goHome();
  if(name==='resume')return closePause();
  if(name==='games'){closePause();return showGames();}
  if(name==='age'){return showAge();}
  if(name==='again'){return startGame(game);}
  if(name==='up')return adjust(1);
  if(name==='down')return adjust(-1);
  if(name==='ok')return submit();
  if(name==='move'){if(game==='shake')shake();else if(game==='toss')toss();else if(game==='dice')roll();}
 }
 root.addEventListener('click',ev=>{
  const b=ev.target.closest('button');if(!b||!root.contains(b))return;
  ac();
  if(b.dataset.ml)return act(b.dataset.ml);
  if(b.dataset.age){age=C.normAge(+b.dataset.age);sfx.choose();showGames();return;}
  if(b.dataset.game){startGame(b.dataset.game);return;}
  if(b.dataset.choice!=null&&phase==='answer'&&!lock){focus=+b.dataset.choice;paintFocus();submit();}
 });
 // red = right/up, blue = left/down, green = choose, the BallZ way
 function nav(action){
  ac();
  const pauseOpen=!$('[data-ml-pause]').hidden;
  if(pauseOpen){
   if(action==='left'||action==='right')moveFocus(action==='right'?1:-1);
   else if(action==='select')focusables()[focus]?.click();
   else if(action==='back'||action==='menu')closePause();
   return;
  }
  if(screen==='play'){
   if(action==='menu'||action==='back'){openPause();return;}
   if(phase!=='answer')return;
   if(action==='left'){hitBall('blue');adjust(-1);}else if(action==='right'){hitBall('red');adjust(1);}else if(action==='select'){hitBall('green');submit();}
   return;
  }
  if(action==='left')moveFocus(-1);else if(action==='right')moveFocus(1);
  else if(action==='select')focusables()[focus]?.click();
  // shake always goes Home from the lab's own menus; toss steps back one screen
  else if(action==='menu')goHome();
  else if(action==='back'){if(screen==='games')showAge();else if(screen==='end')showGames();else goHome();}
 }
 function hitBall(k){const b=$('.ml-brand .ml-ball');if(b){b.dataset.hit='';void b.offsetWidth;b.dataset.hit=k;}}
 document.addEventListener('keydown',ev=>{
  if(!active||ev.defaultPrevented||ev.target?.matches?.('input,textarea'))return;
  const k=ev.key;let used=true;
  if(k==='Escape'){$('[data-ml-pause]').hidden?(screen==='play'?openPause():goHome()):closePause();}
  else if(k==='ArrowRight'||k==='ArrowUp')nav('right');
  else if(k==='ArrowLeft'||k==='ArrowDown')nav('left');
  else if(k==='Enter'){if(document.activeElement?.closest?.('#math button')&&screen!=='play')used=false;else nav('select');}
  else if(k===' '&&screen==='play'&&phase==='move')act('move');
  else used=false;
  if(used){ev.preventDefault();ev.stopPropagation();}
 },true);

 // Ball2: shake strokes, tosses and spins come from math-core; taps come from
 // the shared BallZ gesture reader so the colors mean what they mean in every game.
 const readers={shake:new C.ShakeCounter(),toss:new C.TossCatcher(),spin:new C.SpinRoller(),
  reset(){this.shake.reset();this.toss.reset();this.spin.reset();}};
 const Menu=window.BallZMenuMotion,Net=window.BallZInternet;
 const tapNav=Menu?.ButtonNavigation&&Net?.MotionInput&&typeof ImpactDetector!=='undefined'&&typeof ShakeDetector!=='undefined'?new Menu.ButtonNavigation(new Net.MotionInput({Impact:ImpactDetector,Shake:ShakeDetector}),ShakeDetector,{tossChoice:true}):null;
 const escNav=tapNav?new Menu.ButtonNavigation(new Net.MotionInput({Impact:ImpactDetector,Shake:ShakeDetector}),ShakeDetector,{tossChoice:true}):null;
 let navOn=false,quietAt=0,escOn=false;
 function ballSample(a,g,dt,up){
  const t=now();
  if(screen==='play'&&phase==='move'&&$('[data-ml-pause]').hidden){
   if(navOn){navOn=false;tapNav?.stop();}
   quietAt=t;
   // The move is the game, but the other big gesture still opens the menu.
   if(escNav){
    if(!escOn){escOn=true;escNav.setGameplayPause?.(false);escNav.start();}
    escNav.push(a,g,dt,up);
    const {action}=escNav.frame();
    if(action==='fault')escNav.start();
    else if(action&&escapeMoves().includes(action)&&!lock){escOn=false;escNav.stop();readers.reset();openPause();return;}
   }
   if(game==='shake'&&readers.shake.push(a,dt))shake();
   if(game==='toss'&&readers.toss.push(a,dt))toss();
   if(game==='dice'){const rolled=readers.spin.push(g,dt);const m=$('.ml-meter i');if(m)m.style.width=Math.round(readers.spin.progress*100)+'%';if(rolled)roll();}
   return;
  }
  if(escOn){escOn=false;escNav.stop();}
  if(!tapNav)return;
  // let a big move settle before taps count again
  if(t-quietAt<.6)return;
  if(!navOn){navOn=true;tapNav.setGameplayPause?.(false);tapNav.start();}
  tapNav.push(a,g,dt,up);
  const {action}=tapNav.frame();if(!action)return;
  if(action==='fault'){tapNav.start();return;}
  nav(action);
 }

 // ---------- BallZ lifecycle ----------
 function paintInput(){app.dataset.input=ballReady?'ball':'mouse';}
 window.BallZMathLab={
  enter(){active=true;closePause();paintInput();ac();if(age===null)showAge();else showGames();},
  leave(){active=false;clearTimers();closePause();coach(null);tapNav?.stop();navOn=false;escNav?.stop();escOn=false;try{window.BallZVoice?.stop?.('math');}catch{}parts=[];},
  suspend(){if(screen==='play')openPause();},
  phase(ready){ballReady=!!ready;paintInput();if(!ready){tapNav?.stop();navOn=false;escNav?.stop();escOn=false;}},
  checkpoint(){},
  sample(a,g,dt,q){
   if(!active||!Array.isArray(a)||!Array.isArray(g))return;
   if(!ballReady){ballReady=true;paintInput();}
   let up=[0,1,0];try{if(typeof invRotate==='function')up=invRotate([0,1,0]);}catch{}
   ballSample(a,g,dt||1/800,up);
  },
  // for tests and previews
  _debug:{get screen(){return screen;},get phase(){return phase;},get problem(){return problem;},get round(){return round;},get value(){return value;},get focus(){return focus;},
   setAge(a){age=C.normAge(a);},startGame,nav,act,shake,toss,roll,submit,adjust,showEnd,showAge,showGames,
   mute(on){ryanOk=!on;}}
 };
 // Opening #math directly runs before the router knows this route.
 if(!root.hidden)window.BallZMathLab.enter();
})();

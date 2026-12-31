/* Spin & Sing: the karaoke wheel. Screens, wheel, sing-along words, sound
   and Ryan live here; the song list and rules live in core.js.
   Spin the ball like a top and the wheel spins. Where it stops is the song.
   Sing-alongs (public domain) show their words line by line over the synth
   tune; party hits open a karaoke video search on YouTube in a new tab.
   Input: Ball2 (spin, colour taps, toss) or mouse and keys without a ball. */
(function(){
 'use strict';
 const Core=window.BallZSpinSingCore,Songs=window.BallZRhythmSongs;
 const root=document.getElementById('spin-sing');
 if(!root||!Core||root.dataset.ready==='true')return;
 root.dataset.ready='true';
 const now=()=>performance.now()/1000;
 const esc=s=>String(s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
 const KEYDOT=c=>`<i class="ks-keyball" data-c="${c}"></i>`;

 root.innerHTML=`<div class="ks-stage" data-screen="wheel" data-input="mouse">
  <div class="ks-bg" aria-hidden="true"><i></i><i></i><i></i></div>
  <header class="ks-top">
   <div class="ks-logo"><span class="ks-mic" aria-hidden="true"></span>Spin &amp; Sing</div>
   <div class="ks-mixes" role="group" aria-label="Songs on the wheel">${Object.entries(Core.MIXES).map(([id,label])=>`<button type="button" class="ks-btn ks-pill ks-mix" data-mix="${id}">${label}</button>`).join('')}</div>
   <div class="ks-top-right"><button type="button" class="ks-btn ks-pill" data-ks="home"><span aria-hidden="true">‹</span> Home</button><button type="button" class="ks-btn ks-pill" data-ks="pause" aria-label="Menu">II</button></div>
  </header>
  <section class="ks-wheel-area" data-for="wheel result">
   <div class="ks-wheel-wrap"><canvas class="ks-wheel" role="img" aria-label="Song wheel"></canvas><div class="ks-pointer" aria-hidden="true"></div></div>
   <div class="ks-side">
    <p class="ks-prompt"></p>
    <button type="button" class="ks-btn ks-pill ks-big ks-go ks-spin-btn" data-ks="spin"><span aria-hidden="true">↻</span> Spin</button>
    <p class="ks-legend"><span><b class="ks-tag ks-tag-sing">Words</b> Sing-along: words on screen</span><span><b class="ks-tag ks-tag-hit">Video</b> Party hit: karaoke video</span></p>
   </div>
  </section>
  <section class="ks-card ks-result" data-for="result" hidden aria-live="polite">
   <p class="ks-kicker"></p><h2 class="ks-title"></h2><p class="ks-by"></p>
   <div class="ks-actions"></div>
   <p class="ks-note"></p>
  </section>
  <section class="ks-sing" data-for="sing" hidden>
   <p class="ks-sing-title"></p>
   <div class="ks-count" aria-hidden="true"></div>
   <div class="ks-lyrics" aria-live="polite">
    <p class="ks-line ks-prev"></p>
    <div class="ks-now-wrap"><span class="ks-bob" aria-hidden="true"></span><p class="ks-line ks-now"></p></div>
    <p class="ks-line ks-next"></p>
   </div>
   <div class="ks-songbar"><i></i></div>
  </section>
  <section class="ks-card ks-done" data-for="done" hidden>
   <p class="ks-kicker">Encore!</p><h2 class="ks-title">Nice singing!</h2><p class="ks-by">Pass the ball to the next singer.</p>
   <div class="ks-actions"><button type="button" class="ks-btn ks-pill ks-big ks-go ks-item" data-ks="wheel"><span aria-hidden="true">↻</span> Spin again</button><button type="button" class="ks-btn ks-pill ks-big ks-item" data-ks="again">Sing it again</button></div>
  </section>
  <nav class="ks-keys" aria-label="Ball controls"></nav>
 </div>`;
 const $=s=>root.querySelector(s);
 const stage=$('.ks-stage');

 // ---------- state ----------
 const KEY='ballz-spin-sing-v1';
 let mix='all';try{const v=JSON.parse(localStorage.getItem(KEY)||'{}');if(Core.MIXES[v.mix])mix=v.mix;}catch{}
 const save=()=>{try{localStorage.setItem(KEY,JSON.stringify({mix}));}catch{}};
 let wheel=Core.makeWheel(mix),landedAt=-1,current=null;
 let active=false,ballReady=false,raf=0,screen='wheel',focus=0,timers=[];
 let sing=null; // {entry,tune,player,map,line,pausedAt}
 const later=(fn,ms)=>{const id=setTimeout(()=>{timers=timers.filter(x=>x!==id);if(active)fn();},ms);timers.push(id);return id;};
 const clearTimers=()=>{for(const id of timers)clearTimeout(id);timers=[];};

 // ---------- sound and Ryan ----------
 let audio=null;
 const sound=()=>{if(!audio&&window.BallZRhythmAudio)audio=window.BallZRhythmAudio.create();return audio;};
 const sfx=(name,...a)=>{try{const s=sound();s?.ensure?.();s?.[name]?.(...a);}catch{}};
 const normalize=w=>String(w||'').trim().replace(/\s+/g,' ').replace(/[.!?]+$/,'').toLowerCase().replace(/[’‘]/g,"'");
 const recorded=w=>!!window.BallZVoicePack?.[normalize(w)];
 let voiceOn=true;
 function say(words,priority=2){if(!voiceOn||!active||!recorded(words))return false;try{return !!window.BallZVoice?.speak?.(words,{channel:'spin-sing',priority,replace:true,maxAge:2200,valid:()=>active});}catch{return false;}}

 // ---------- screens ----------
 function show(next){
  screen=next;stage.dataset.screen=next;
  for(const el of root.querySelectorAll('[data-for]'))el.hidden=!el.dataset.for.split(' ').includes(next);
  focus=0;paintFocus();paintKeys();paintMix();
  startLoop();
 }
 function paintMix(){for(const b of root.querySelectorAll('.ks-mix'))b.classList.toggle('ks-on',b.dataset.mix===mix);}
 function paintPrompt(){
  $('.ks-prompt').textContent=spinning?'Spinning…':ballReady?'Spin your ball like a top. Spin harder and the wheel runs longer.':'Press Spin, or hold Space and let go. Longer hold, longer spin.';
  $('.ks-spin-btn').hidden=spinning;
 }
 function paintKeys(){
  stage.dataset.input=ballReady?'ball':'mouse';
  const k=(c,label,how)=>`<span>${KEYDOT(c)}<b>${label}</b><em data-c="${c}">${how}</em></span>`;
  let rows=[];
  if(ballReady){
   if(screen==='wheel')rows=[k('spin','Spin the wheel','Spin the ball'),k('toss','Menu','Toss')];
   else if(screen==='result')rows=[k('blue','Left','Tap blue'),k('red','Right','Tap red'),k('green','Choose','Tap green'),k('spin','Spin again','Spin the ball')];
   else if(screen==='sing')rows=[k('blue','Menu','Tap blue twice')];
   else if(screen==='done')rows=[k('blue','Left','Tap blue'),k('red','Right','Tap red'),k('green','Choose','Tap green'),k('spin','Spin again','Spin the ball')];
  }else{
   if(screen==='wheel')rows=[k('key','Spin','Hold Space'),k('key','Menu','Esc')];
   else if(screen==='result'||screen==='done')rows=[k('key','Left / right','← →'),k('key','Choose','Enter'),k('key','Wheel','Esc')];
   else if(screen==='sing')rows=[k('key','Menu','Esc')];
  }
  $('.ks-keys').innerHTML=rows.join('');
  if(screen==='wheel'||screen==='result')paintPrompt();
 }
 const items=()=>{const p=screen==='result'?$('.ks-result'):screen==='done'?$('.ks-done'):null;return p?[...p.querySelectorAll('.ks-item')]:[];};
 function paintFocus(){const list=items();list.forEach((b,i)=>b.classList.toggle('ks-focus',i===focus));}
 function moveFocus(d){const list=items();if(!list.length)return;focus=(focus+d+list.length)%list.length;paintFocus();sfx('blip',d>0);}
 function choose(){const el=items()[focus];if(!el)return;if(el.tagName==='A')openVideo(el);else el.click();}

 // ---------- the wheel ----------
 const canvas=$('.ks-wheel'),wctx=canvas.getContext?.('2d')||null;
 const W={angle:0,from:0,to:0,start:0,ms:0,target:0,lastPeg:0,flap:0};
 let spinning=false,holdAt=0;
 const trigger=Core.createSpinTrigger();
 const COLORS=['#ff4f7a','#ffb02e','#3fd07a','#2f8bff','#a259ff','#ff7a3d','#19c3c9','#ff5bd1','#c8e63c','#5b6cff'];
 function startSpin(power=.5){
  if(spinning||!active||pauseOpen())return;
  if(screen==='result'||screen==='done'){stopSong();if(landedAt>=0){Core.replace(wheel,landedAt);landedAt=-1;}show('wheel');}
  if(screen!=='wheel')return;
  spinning=true;sfx('whoosh');
  const k=Core.pick(wheel),plan=Core.spinPlan(power),step=360/wheel.slices.length;
  const reduce=window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  const cur=((W.angle%360)+360)%360,want=((360-k*step)%360+360)%360;
  W.from=W.angle;W.to=W.angle+plan.turns*360+((want-cur+360)%360);W.start=performance.now();W.ms=reduce?400:plan.ms;W.target=k;
  say(power>.6?'Give it a big spin!':'Spin it!');
  paintPrompt();paintKeys();startLoop();
 }
 function stepWheel(t){
  if(!spinning)return;
  const u=Math.min(1,(t-W.start)/W.ms),e=1-Math.pow(1-u,3.2);
  W.angle=W.from+(W.to-W.from)*e;
  const peg=Math.floor(W.angle/(360/wheel.slices.length));
  if(peg!==W.lastPeg){W.lastPeg=peg;W.flap=1;sfx('tap',.5);}
  if(u>=1){spinning=false;later(()=>landed(W.target),350);}
 }
 function drawWheel(time){
  if(!wctx)return;
  const css=canvas.clientWidth||520,dpr=Math.min(2,window.devicePixelRatio||1),S=Math.round(css*dpr);
  if(canvas.width!==S){canvas.width=S;canvas.height=S;}
  const c=wctx,R=S/2,n=wheel.slices.length,step=Math.PI*2/n,rot=W.angle*Math.PI/180;
  c.setTransform(1,0,0,1,0,0);c.clearRect(0,0,S,S);c.translate(R,R);
  const rim=R*.98,inner=R*.88;
  let g=c.createRadialGradient(0,0,inner,0,0,rim);g.addColorStop(0,'#2a0f4a');g.addColorStop(.5,'#f4d77e');g.addColorStop(1,'#7a4f0e');
  c.beginPath();c.arc(0,0,rim,0,Math.PI*2);c.fillStyle=g;c.fill();
  c.save();c.rotate(rot);
  for(let i=0;i<n;i++){
   const s=wheel.slices[i],a0=-Math.PI/2+i*step-step/2,a1=a0+step,base=COLORS[i%COLORS.length],won=!spinning&&i===landedAt&&screen!=='wheel';
   c.beginPath();c.moveTo(0,0);c.arc(0,0,inner,a0,a1);c.closePath();
   const sg=c.createRadialGradient(0,0,inner*.2,0,0,inner);sg.addColorStop(0,shade(base,.35));sg.addColorStop(1,shade(base,-.25));
   c.fillStyle=sg;c.fill();if(won){c.fillStyle='rgba(255,255,255,'+(.18+.12*Math.sin(time*8))+')';c.fill();}
   c.lineWidth=S*.005;c.strokeStyle='#fff6d6';c.stroke();
   // Title along the slice, kept right way up.
   const mid=a0+step/2,abs=((mid+rot)%(Math.PI*2)+Math.PI*2)%(Math.PI*2),flip=abs>Math.PI/2&&abs<Math.PI*1.5;
   c.save();c.rotate(mid);if(flip)c.rotate(Math.PI);
   const label=s.title.length>21?s.title.slice(0,20).trim()+'…':s.title,size=R*.052;
   c.font=`800 ${size}px system-ui, -apple-system, 'Segoe UI', sans-serif`;c.textBaseline='middle';c.fillStyle='#fff';c.shadowColor='#0009';c.shadowBlur=S*.008;
   c.textAlign=flip?'left':'right';c.fillText(label,flip?-inner*.92:inner*.92,0);
   c.font=`900 ${size*.8}px system-ui, sans-serif`;c.textAlign=flip?'right':'left';c.fillText(s.kind==='sing'?'♪':'▶',flip?-inner*.28:inner*.28,0);
   c.shadowBlur=0;c.restore();
  }
  for(let i=0;i<n;i++){const a=-Math.PI/2+i*step-step/2;c.beginPath();c.arc(Math.cos(a)*inner*.965,Math.sin(a)*inner*.965,S*.01,0,Math.PI*2);c.fillStyle='#fff6d6';c.fill();}
  c.restore();
  const bulbs=24;
  for(let i=0;i<bulbs;i++){const a=i/bulbs*Math.PI*2,on=(Math.floor(time*(spinning?12:4))+i)%2===0,x=Math.cos(a)*(inner+rim)/2,y=Math.sin(a)*(inner+rim)/2;
   c.beginPath();c.arc(x,y,S*.011,0,Math.PI*2);c.fillStyle=on?'#fff3b0':'#6b4a12';c.fill();}
  // hub: a microphone on a Ball2
  const h=R*.17;c.save();c.beginPath();c.arc(0,0,h,0,Math.PI*2);c.clip();
  let hg=c.createLinearGradient(0,-h,0,h);hg.addColorStop(0,'#ff6a78');hg.addColorStop(.46,'#d82a3c');hg.addColorStop(.46,'#c8f544');hg.addColorStop(.54,'#c8f544');hg.addColorStop(.54,'#2f6fe0');hg.addColorStop(1,'#163d96');
  c.fillStyle=hg;c.fillRect(-h,-h,h*2,h*2);hg=c.createRadialGradient(-h*.35,-h*.45,0,0,0,h*1.1);hg.addColorStop(0,'#ffffffaa');hg.addColorStop(.4,'#ffffff10');hg.addColorStop(1,'#00000066');c.fillStyle=hg;c.fillRect(-h,-h,h*2,h*2);c.restore();
  c.beginPath();c.arc(0,0,h,0,Math.PI*2);c.lineWidth=S*.01;c.strokeStyle='#f4d77e';c.stroke();
  $('.ks-pointer').style.transform=`translateX(-50%) rotate(${-W.flap*24}deg)`;W.flap*=.82;
 }
 function shade(hex,amt){const v=parseInt(hex.slice(1),16),f=x=>Math.round(amt>0?x+(255-x)*amt:x*(1+amt));return `rgb(${f(v>>16)},${f(v>>8&255)},${f(v&255)})`;}

 // ---------- the song it lands on ----------
 function landed(index){
  landedAt=index;current=wheel.slices[index];
  sfx('fanfare',2);
  const e=current,hit=e.kind==='hit';
  $('.ks-result .ks-kicker').textContent=hit?'Party hit':'Sing-along';
  $('.ks-result .ks-title').textContent=e.title;
  $('.ks-result .ks-by').textContent=e.by;
  $('.ks-result .ks-actions').innerHTML=(hit
   ?`<a class="ks-btn ks-pill ks-big ks-go ks-item" href="${esc(Core.videoURL(e.hit))}" target="_blank" rel="noopener noreferrer">Open karaoke video <span aria-hidden="true">↗</span></a>`
   :`<button type="button" class="ks-btn ks-pill ks-big ks-go ks-item" data-ks="sing"><span aria-hidden="true">▶</span> Sing it</button>`)
   +`<button type="button" class="ks-btn ks-pill ks-big ks-item" data-ks="wheel"><span aria-hidden="true">↻</span> Spin again</button>`;
  $('.ks-result .ks-note').textContent=hit?'Opens a YouTube search for karaoke versions in a new tab.':'Words on screen, music by BallZ.';
  show('result');
  if(!(e.kind==='sing'&&say(e.song.title)))say('Awesome!');
 }
 // A tab can only open from a click; a ball tap tries, and says so if the browser stops it.
 function openVideo(a){
  let w=null;try{w=window.open(a.href,'_blank','noopener,noreferrer');}catch{}
  if(!w)$('.ks-result .ks-note').textContent='Your browser blocked the new tab. Click "Open karaoke video" instead.';
 }
 function toWheel(){stopSong();closePause();if(landedAt>=0){Core.replace(wheel,landedAt);landedAt=-1;}show('wheel');}

 // ---------- sing-along ----------
 function startSong(entry,from=0){
  stopSong();
  const tune=Core.tuneFor(entry,Songs),s=sound();
  if(!tune||!s){$('.ks-result .ks-note').textContent='The music could not load. Try again in a moment.';return;}
  const player=s.player(tune,{countIn:tune.beats,from,volume:.9,mode:'all'});
  if(!player)return;
  sing={entry,tune,player,map:player.map,line:-2,pausedAt:0};
  $('.ks-sing-title').textContent=entry.title;
  show('sing');
 }
 function stopSong(){if(sing?.player&&!sing.player.stopped)sing.player.stop();}
 function paintLine(k){
  const L=sing.entry.lines,txt=i=>i>=0&&i<L.length?L[i][1]:'';
  $('.ks-prev').textContent=txt(k-1);$('.ks-now').textContent=k<0?'Get ready…':txt(k);$('.ks-next').textContent=k<0?txt(0):txt(k+1);
  $('.ks-now').classList.toggle('ks-ready',k<0);
 }
 function stepSong(){
  if(!sing||screen!=='sing'||pauseOpen())return;
  const t=sing.player.songTime(),map=sing.map,total=map.arrangement.length;
  const spb=map.secondsPerBeat(0),count=$('.ks-count');
  if(t<0){const n=Math.ceil(-t/spb);count.textContent=n>0&&n<=sing.tune.beats?String(n):'';count.hidden=false;}else count.hidden=true;
  const beat=Core.beatAt(map,Math.max(0,t)),k=t<0?-1:Core.lineAt(sing.entry,sing.tune,beat);
  if(k!==sing.line){sing.line=k;paintLine(k);}
  const p=Core.lineProgress(sing.entry,sing.tune,beat,k,total);
  const now=$('.ks-now');now.style.setProperty('--p',(p*100).toFixed(1)+'%');
  const bob=$('.ks-bob'),wrap=now.getBoundingClientRect(),w=Math.min(wrap.width,now.scrollWidth||wrap.width);
  bob.style.transform=`translate(${(k<0?0:p*w).toFixed(1)}px,${(-Math.abs(Math.sin(beat*Math.PI))*26).toFixed(1)}px)`;
  $('.ks-songbar i').style.transform='scaleX('+Math.min(1,Math.max(0,t/map.total)).toFixed(3)+')';
  if(t>map.total+.8)finishSong();
 }
 function finishSong(){stopSong();sfx('fanfare',3);show('done');say('Pass the ball!');}

 // ---------- pause menu ----------
 let pauseMenu=null;
 const pauseOpen=()=>!!pauseMenu?.open;
 function openPause(){
  if(pauseOpen()||spinning)return;
  pauseMenu??=window.BallZPauseMenu?.create({owner:'spin-sing',game:'Spin & Sing',host:stage,ready:()=>ballReady,onBack:()=>resume()});
  if(!pauseMenu)return;
  if(screen==='sing'&&sing){
   sing.pausedAt=Math.max(0,sing.player.songTime());stopSong();
   pauseMenu.show({title:'Paused',actions:[
    {id:'resume',label:'Keep singing',sub:'Pick up where you stopped',primary:true,countdown:false,run:()=>resume()},
    {id:'wheel',label:'Back to the wheel',sub:'Pick another song',run:()=>toWheel()},
    {id:'home',label:'Leave',sub:'Back to BallZ',run:goHome}
   ]});
  }else{
   const others=Object.keys(Core.MIXES).filter(m=>m!==mix).map(m=>({id:m,label:m==='all'?'Every song':Core.MIXES[m]+' only',sub:m==='hits'?'Karaoke videos':m==='sing'?'Words on screen':'Hits and sing-alongs',countdown:false,run:()=>{closePause();setMix(m);}}));
   pauseMenu.show({title:'Paused',actions:[
    {id:'resume',label:'Keep spinning',sub:'Back to the wheel',primary:true,countdown:false,run:()=>closePause()},
    ...others,
    {id:'home',label:'Leave',sub:'Back to BallZ',run:goHome}
   ]});
  }
  sfx('blip',false);paintKeys();
 }
 function closePause(){pauseMenu?.hide();paintKeys();}
 function resume(){closePause();if(screen==='sing'&&sing)startSong(sing.entry,Math.max(0,sing.pausedAt-1));}
 function goHome(){closePause();stopSong();clearTimers();if(typeof window.showPage==='function')window.showPage('home');else location.hash='#home';}
 function setMix(m){if(!Core.MIXES[m]||spinning)return;mix=m;save();wheel=Core.makeWheel(mix);landedAt=-1;current=null;if(screen!=='wheel')show('wheel');else paintMix();sfx('blip',true);}

 // ---------- mouse and keys ----------
 root.addEventListener('click',e=>{
  sound()?.ensure?.();
  const m=e.target.closest('[data-mix]');if(m){setMix(m.dataset.mix);return;}
  const b=e.target.closest('[data-ks]');if(!b)return;const a=b.dataset.ks;
  if(a==='home')goHome();else if(a==='pause')openPause();else if(a==='spin')startSpin(.55);
  else if(a==='wheel')toWheel();else if(a==='sing'&&current?.kind==='sing')startSong(current.song);else if(a==='again'&&current?.kind==='sing')startSong(current.song);
 });
 window.addEventListener('keydown',e=>{
  if(!active||e.defaultPrevented||e.altKey||e.ctrlKey||e.metaKey)return;
  if(pauseOpen()){pauseMenu.keydown(e);return;}
  const k=e.key.toLowerCase();
  if(k==='escape'){e.preventDefault();if(screen==='wheel'||screen==='sing')openPause();else toWheel();return;}
  if(screen==='wheel'){if((k===' '||k==='enter')&&!e.repeat){if(e.target?.closest?.('button,a'))return;e.preventDefault();sound()?.ensure?.();holdAt=now();}return;}
  if(screen==='result'||screen==='done'){
   if(k==='arrowleft'||k==='arrowright'){e.preventDefault();moveFocus(k==='arrowright'?1:-1);}
   else if((k==='enter'||k===' ')&&!e.target?.closest?.('button,a')){e.preventDefault();choose();}
  }
 });
 window.addEventListener('keyup',e=>{
  if(!active||screen!=='wheel'||pauseOpen()||!holdAt||(e.key!==' '&&e.key!=='Enter'))return;
  e.preventDefault();const held=now()-holdAt;holdAt=0;startSpin(Math.min(1,.2+held/1.5));
 });

 // ---------- Ball2 ----------
 const Menu=window.BallZMenuMotion,Net=window.BallZInternet;
 const nav=Menu?.ButtonNavigation&&Net?.MotionInput&&typeof ImpactDetector!=='undefined'&&typeof ShakeDetector!=='undefined'?new Menu.ButtonNavigation(new Net.MotionInput({Impact:ImpactDetector,Shake:ShakeDetector}),ShakeDetector,{tossChoice:true}):null;
 let navOn=false,navQuietUntil=0,blueTaps=[];
 function navSample(a,g,dt,up){
  if(!nav)return;
  if(spinning){if(navOn){navOn=false;nav.stop();}return;}
  if(!navOn){navOn=true;nav.setGameplayPause?.(false);nav.start();}
  nav.push(a,g,dt,up);
  const {action}=nav.frame();if(!action)return;
  if(action==='fault'){nav.start();return;}
  if(now()<navQuietUntil)return;
  navAction(action);
 }
 function navAction(action){
  if(pauseOpen()){pauseMenu.action(action,'ball');return;}
  if(screen==='wheel'){if(action==='back'){openPause();navQuietUntil=now()+.9;}return;}
  // Singers wave the ball like a microphone, so only two quick blue taps count here.
  if(screen==='sing'){if(action==='left'){const t=now();blueTaps=blueTaps.filter(x=>t-x<.9);blueTaps.push(t);if(blueTaps.length>=2){blueTaps=[];openPause();}}return;}
  if(screen==='result'||screen==='done'){
   if(action==='left'||action==='right')moveFocus(action==='right'?1:-1);else if(action==='select')choose();else if(action==='back')toWheel();
   navQuietUntil=now()+.35;
  }
 }

 // ---------- frame loop ----------
 function frame(){
  raf=0;if(!active||document.hidden)return;
  const t=performance.now();
  if(screen==='wheel'||screen==='result'||screen==='done'){stepWheel(t);drawWheel(t/1000);}
  else if(screen==='sing')stepSong();
  raf=requestAnimationFrame(frame);
 }
 function startLoop(){if(!raf&&active&&!document.hidden)raf=requestAnimationFrame(frame);}
 document.addEventListener('visibilitychange',()=>{if(document.hidden){if(raf)cancelAnimationFrame(raf);raf=0;if(active&&screen==='sing')openPause();}else startLoop();});

 window.BallZSpinSing={
  enter(){active=true;clearTimers();closePause();spinning=false;landedAt=-1;show('wheel');setTimeout(()=>{if(active&&screen==='wheel')say('Spin your ball like a top',2);},600);},
  leave(){active=false;clearTimers();closePause();stopSong();nav?.stop();navOn=false;spinning=false;if(raf)cancelAnimationFrame(raf);raf=0;try{window.BallZVoice?.stop?.('spin-sing');}catch{}},
  suspend(){if(screen==='sing')openPause();},
  phase(ready){ballReady=!!ready;paintKeys();if(!ready){nav?.stop();navOn=false;}},
  checkpoint(){save();},
  sample(a,g,dt){
   if(!active||!Array.isArray(a)||!Array.isArray(g))return;
   if(!ballReady){ballReady=true;paintKeys();}
   const step=Number.isFinite(dt)&&dt>0&&dt<.05?dt:1/800;
   // A spin of the ball spins the wheel, also straight from a result card.
   if((screen==='wheel'||screen==='result'||screen==='done')&&!spinning&&!pauseOpen()){const f=trigger.push(g,step);if(f){startSpin(f.power);return;}}
   let up=[0,1,0];try{if(typeof invRotate==='function')up=invRotate([0,1,0]);}catch{}
   navSample(a,g,step,up);
  },
  mute(on){voiceOn=!on;},
  _debug:{get screen(){return screen;},get wheel(){return wheel;},get current(){return current;},get sing(){return sing;},get mix(){return mix;},get spinning(){return spinning;},
   startSpin,landed,startSong,finishSong,toWheel,setMix,openPause,navAction,moveFocus,choose,finishSpin(){W.start=-1e9;}}
 };
})();

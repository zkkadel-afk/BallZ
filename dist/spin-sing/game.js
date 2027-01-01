/* Spin & Sing: the karaoke wheel. Screens, wheel, sound and Ryan live here;
   the song list and rules live in core.js.
   The wheel is the game: spin the ball like a top and a giant 12-song wheel
   spins under the lights, crawls past the last pegs and lands on a party
   song for whoever holds the ball to sing.
   Input: Ball2 (spin, colour taps, toss) or mouse and keys without a ball. */
(function(){
 'use strict';
 const Core=window.BallZSpinSingCore;
 const root=document.getElementById('spin-sing');
 if(!root||!Core||root.dataset.ready==='true')return;
 root.dataset.ready='true';
 const now=()=>performance.now()/1000;
 const KEYDOT=c=>`<i class="ks-keyball" data-c="${c}"></i>`;
 const CONFETTI=['#ffcf3a','#ff5a8a','#5fd6c8','#c8f544','#6fb6ff','#ffffff','#ff8a3d','#b57bff'];

 root.innerHTML=`<div class="ks-stage" data-screen="wheel" data-input="mouse" data-spin="idle">
  <div class="ks-bg" aria-hidden="true"><i></i><i></i><i></i><i></i></div>
  <div class="ks-flash" aria-hidden="true"></div>
  <header class="ks-top">
   <div class="ks-logo"><span class="ks-mic" aria-hidden="true"></span>Spin &amp; Sing</div>
   <div class="ks-count" aria-live="polite"></div>
   <div class="ks-top-right"><button type="button" class="ks-btn ks-pill" data-ks="home"><span aria-hidden="true">‹</span> Home</button><button type="button" class="ks-btn ks-pill" data-ks="pause" aria-label="Menu">II</button></div>
  </header>
  <section class="ks-wheel-area">
   <div class="ks-wheel-wrap"><div class="ks-halo" aria-hidden="true"></div><canvas class="ks-wheel" role="img" aria-label="Song wheel"></canvas><div class="ks-pointer" aria-hidden="true"><i></i></div></div>
  </section>
  <p class="ks-prompt"></p>
  <button type="button" class="ks-btn ks-pill ks-big ks-go ks-spin-btn" data-ks="spin"><span aria-hidden="true">↻</span> Spin</button>
  <section class="ks-card" data-for="result" hidden aria-live="assertive">
   <p class="ks-kicker">Grab the mic!</p><h2 class="ks-title"></h2><p class="ks-by"><span class="ks-artist"></span><b class="ks-decade"></b></p>
   <div class="ks-actions"><button type="button" class="ks-btn ks-pill ks-big ks-go ks-item" data-ks="again"><span aria-hidden="true">↻</span> Spin again</button></div>
  </section>
  <div class="ks-confetti" aria-hidden="true"></div>
  <nav class="ks-keys" aria-label="Ball controls"></nav>
 </div>`;
 const $=s=>root.querySelector(s);
 const stage=$('.ks-stage');

 // ---------- state ----------
 let wheel=Core.makeWheel(),landedAt=-1,current=null,sung=0;
 let active=false,ballReady=false,raf=0,screen='wheel',focus=0,timers=[];
 const later=(fn,ms)=>{const id=setTimeout(()=>{timers=timers.filter(x=>x!==id);if(active)fn();},ms);timers.push(id);return id;};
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
 function tone(f,at,dur,{type='sine',gain=.15,slide=0}={}){const c=audio.ctx;const o=c.createOscillator(),g=c.createGain();o.type=type;o.frequency.setValueAtTime(f,at);if(slide)o.frequency.exponentialRampToValueAtTime(Math.max(20,f*slide),at+dur);g.gain.setValueAtTime(0,at);g.gain.linearRampToValueAtTime(gain,at+.008);g.gain.exponentialRampToValueAtTime(.0001,at+dur);o.connect(g);g.connect(audio.master);o.start(at);o.stop(at+dur+.05);}
 function noise(at,dur,{freq=1200,gain=.2,q=.7,type='bandpass'}={}){const c=audio.ctx;const s=c.createBufferSource(),f=c.createBiquadFilter(),g=c.createGain();s.buffer=audio.noise;f.type=type;f.frequency.value=freq;f.Q.value=q;g.gain.setValueAtTime(gain,at);g.gain.exponentialRampToValueAtTime(.0001,at+dur);s.connect(f);f.connect(g);g.connect(audio.master);s.start(at,Math.random()*.5);s.stop(at+dur+.05);}
 const n2f=n=>440*2**((n-69)/12);
 const SFX={
  tick(speed=1){const t=audio.ctx.currentTime;noise(t,.03,{freq:3200,gain:.22,q:2});tone(1400+speed*500,t,.03,{type:'square',gain:.025});},
  whoosh(){const t=audio.ctx.currentTime;noise(t,.6,{freq:900,gain:.25,q:.5,type:'lowpass'});tone(180,t,.5,{type:'triangle',gain:.08,slide:3});},
  roll(){const t=audio.ctx.currentTime;for(let i=0;i<22;i++)noise(t+i*.045,.05,{freq:260,gain:.05+.0045*i,q:1});},
  land(){const t=audio.ctx.currentTime;tone(n2f(43),t,.5,{type:'sine',gain:.35,slide:.5});noise(t,.35,{freq:5000,gain:.18,q:.6,type:'highpass'});
   [72,76,79,84,88].forEach((n,i)=>{tone(n2f(n),t+.05+i*.07,.5,{type:'square',gain:.05});tone(n2f(n-12),t+.05+i*.07,.5,{type:'triangle',gain:.07});});},
  blip(up=true){const t=audio.ctx.currentTime;tone(up?740:587,t,.1,{type:'triangle',gain:.12});}
 };
 const sfx=(n,...a)=>{if(!ensureAudio()||muted())return;try{SFX[n]?.(...a);}catch{}};

 // ---------- Ryan ----------
 const normalize=w=>String(w||'').trim().replace(/\s+/g,' ').replace(/[.!?]+$/,'').toLowerCase().replace(/[’‘]/g,"'");
 const recorded=w=>!!window.BallZVoicePack?.[normalize(w)];
 let voiceOn=true;
 function say(words,priority=2){if(!voiceOn||!active||!recorded(words))return false;try{return !!window.BallZVoice?.speak?.(words,{channel:'spin-sing',priority,replace:true,maxAge:2200,valid:()=>active});}catch{return false;}}

 // ---------- screens ----------
 function show(next){
  screen=next;stage.dataset.screen=next;
  for(const el of root.querySelectorAll('[data-for]'))el.hidden=el.dataset.for!==next;
  focus=0;paintFocus();paintKeys();startLoop();
 }
 function paint(){
  $('.ks-prompt').textContent=spinning?'':ballReady?'Spin your ball like a top. Harder spin, longer ride.':'Press Spin, or hold Space and let go. Longer hold, longer ride.';
  $('.ks-spin-btn').hidden=spinning||screen!=='wheel';
  $('.ks-count').textContent=sung?`${sung} song${sung===1?'':'s'} picked`:'';
 }
 function paintKeys(){
  stage.dataset.input=ballReady?'ball':'mouse';
  const k=(c,label,how)=>`<span>${KEYDOT(c)}<b>${label}</b><em data-c="${c}">${how}</em></span>`;
  let rows=[];
  if(spinning)rows=[];
  else if(ballReady)rows=screen==='result'?[k('spin','Spin again','Spin the ball'),k('green','Spin again','Tap green'),k('toss','Menu','Toss')]:[k('spin','Spin the wheel','Spin the ball'),k('toss','Menu','Toss')];
  else rows=screen==='result'?[k('key','Spin again','Enter'),k('key','Menu','Esc')]:[k('key','Spin','Hold Space'),k('key','Menu','Esc')];
  $('.ks-keys').innerHTML=rows.join('');
  paint();
 }
 const items=()=>screen==='result'?[...$('.ks-card').querySelectorAll('.ks-item')]:[];
 function paintFocus(){items().forEach((b,i)=>b.classList.toggle('ks-focus',i===focus));}

 // ---------- the wheel ----------
 const canvas=$('.ks-wheel'),wctx=canvas.getContext?.('2d')||null;
 const W={angle:0,from:0,to:0,start:0,ms:0,target:0,lastPeg:0,flap:0,speed:0,rolled:false,landTime:-9};
 let spinning=false,holdAt=0,lastT=0;
 const trigger=Core.createSpinTrigger();
 const COLORS=['#ff3d6e','#ffb21e','#2fd07a','#2a86ff','#9d4dff','#ff6a2b','#11c4c9','#ff4fd0','#b8e21f','#4f5dff','#ff8f1f','#1fb6ff'];
 function startSpin(power=.5){
  if(spinning||!active||pauseOpen())return;
  if(screen==='result'){if(landedAt>=0){Core.replace(wheel,landedAt);landedAt=-1;}show('wheel');}
  spinning=true;stage.dataset.spin='go';ensureAudio();sfx('whoosh');
  const k=Core.pick(wheel),plan=Core.spinPlan(power),step=360/wheel.slices.length;
  const reduce=window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  const cur=((W.angle%360)+360)%360,want=((360-k*step)%360+360)%360;
  // land somewhere inside the slice, not always dead centre
  const jitter=(Math.random()-.5)*step*.6;
  W.from=W.angle;W.to=W.angle+plan.turns*360+((want-cur+360)%360)+jitter;W.start=performance.now();W.ms=reduce?500:plan.ms;W.target=k;W.rolled=false;
  say(power>.6?'Give it a big spin!':'Spin it!');
  paintKeys();startLoop();
 }
 function stepWheel(t){
  const dt=Math.min(.05,(t-lastT)/1000||0);lastT=t;
  if(!spinning){
   // a slow idle drift keeps the wheel alive while it waits
   if(screen==='wheel'&&!pauseOpen()){W.angle+=dt*7;W.speed=7;}else W.speed=0;
   return;
  }
  const u=Math.min(1,(t-W.start)/W.ms),prev=W.angle;
  W.angle=W.from+(W.to-W.from)*Core.ease(u);
  W.speed=dt>0?(W.angle-prev)/dt:0;
  const peg=Math.floor(W.angle/(360/wheel.slices.length)+.5);
  if(peg!==W.lastPeg){W.lastPeg=peg;W.flap=1;if(Math.abs(W.speed)<1400)sfx('tick',Math.min(1,Math.abs(W.speed)/900));}
  if(!W.rolled&&u>.6){W.rolled=true;sfx('roll');stage.dataset.spin='slow';}
  if(u>=1){spinning=false;stage.dataset.spin='idle';W.speed=0;landed(W.target);}
 }
 function drawWheel(time){
  if(!wctx)return;
  const css=canvas.clientWidth||600,dpr=Math.min(2,window.devicePixelRatio||1),S=Math.round(css*dpr);
  if(canvas.width!==S){canvas.width=S;canvas.height=S;}
  const c=wctx,R=S/2,n=wheel.slices.length,step=Math.PI*2/n,rot=W.angle*Math.PI/180;
  const fast=Math.min(1,Math.abs(W.speed)/1500),since=time-W.landTime,glow=screen==='result'?Math.max(0,1-since/.6)*.6+.25+.15*Math.sin(time*7):0;
  c.setTransform(1,0,0,1,0,0);c.clearRect(0,0,S,S);c.translate(R,R);
  const rim=R*.985,inner=R*.87;
  // gold rim
  let g=c.createRadialGradient(0,0,inner*.98,0,0,rim);g.addColorStop(0,'#5a3608');g.addColorStop(.35,'#ffe9a3');g.addColorStop(.6,'#e0a936');g.addColorStop(1,'#6e4708');
  c.beginPath();c.arc(0,0,rim,0,Math.PI*2);c.fillStyle=g;c.fill();
  // slices, with a motion-blur ghost while fast
  const drawSlices=(r,alpha)=>{
   c.save();c.rotate(r);c.globalAlpha=alpha;
   for(let i=0;i<n;i++){
    const s=wheel.slices[i],a0=-Math.PI/2+i*step-step/2,a1=a0+step,base=COLORS[i%COLORS.length],won=i===landedAt&&screen==='result';
    c.beginPath();c.moveTo(0,0);c.arc(0,0,inner,a0,a1);c.closePath();
    const sg=c.createRadialGradient(0,0,inner*.18,0,0,inner);sg.addColorStop(0,shade(base,.42));sg.addColorStop(.7,base);sg.addColorStop(1,shade(base,-.3));
    c.fillStyle=sg;c.fill();
    if(won){c.fillStyle=`rgba(255,255,255,${glow.toFixed(3)})`;c.fill();}
    else if(screen==='result'){c.fillStyle='rgba(10,4,24,.45)';c.fill();}
    c.lineWidth=S*.006;c.strokeStyle='#fff3cf';c.stroke();
    if(alpha<1)continue;
    // title and artist along the slice, right way up
    const mid=a0+step/2,abs=((mid+r)%(Math.PI*2)+Math.PI*2)%(Math.PI*2),flip=abs>Math.PI/2&&abs<Math.PI*1.5;
    c.save();c.rotate(mid);if(flip)c.rotate(Math.PI);
    const x=flip?-inner*.93:inner*.93,align=flip?'left':'right',ts=R*.05,as=R*.034;
    const cut=(t,m)=>t.length>m?t.slice(0,m-1).trim()+'…':t;
    c.textAlign=align;c.textBaseline='middle';c.fillStyle='#fff';c.shadowColor='#000a';c.shadowBlur=S*.008;
    c.font=`900 ${ts}px system-ui, -apple-system, 'Segoe UI', sans-serif`;c.fillText(cut(s.title,22),x,-ts*.38);
    c.font=`700 ${as}px system-ui, -apple-system, 'Segoe UI', sans-serif`;c.globalAlpha=.85;c.fillText(cut(s.artist,26),x,ts*.62);c.globalAlpha=1;
    c.shadowBlur=0;c.restore();
   }
   c.restore();
  };
  if(fast>.15){const back=-Math.sign(W.speed)*Math.min(.25,fast*.2);drawSlices(rot+back*1.6,.18*fast);drawSlices(rot+back*.8,.28*fast);}
  drawSlices(rot,1);
  // pegs
  c.save();c.rotate(rot);for(let i=0;i<n;i++){const a=-Math.PI/2+i*step-step/2,x=Math.cos(a)*inner*.965,y=Math.sin(a)*inner*.965;c.beginPath();c.arc(x,y,S*.012,0,Math.PI*2);c.fillStyle='#fff8dc';c.fill();c.lineWidth=S*.003;c.strokeStyle='#9a6a14';c.stroke();}c.restore();
  // chasing bulbs: fast while spinning, all flashing on a landing
  const bulbs=36,chase=spinning?22:3;
  for(let i=0;i<bulbs;i++){
   const a=i/bulbs*Math.PI*2,x=Math.cos(a)*(inner+rim)/2,y=Math.sin(a)*(inner+rim)/2,r=S*.0115;
   const on=screen==='result'&&since<2.4?Math.floor(time*8)%2===0:(Math.floor(time*chase)+i)%3===0;
   const bg=c.createRadialGradient(x,y,0,x,y,r*2.6);bg.addColorStop(0,on?'#fffdf0':'#9a7a32');bg.addColorStop(.38,on?'#ffd45e':'#5a4214');bg.addColorStop(1,'#0000');
   c.fillStyle=bg;c.beginPath();c.arc(x,y,r*2.6,0,Math.PI*2);c.fill();
  }
  // glass sheen
  g=c.createLinearGradient(-R,-R,R,R);g.addColorStop(0,'#ffffff2a');g.addColorStop(.45,'#ffffff06');g.addColorStop(1,'#00000038');
  c.beginPath();c.arc(0,0,inner,0,Math.PI*2);c.fillStyle=g;c.fill();
  // hub: Ball2 with a mic badge
  const h=R*.16;c.save();c.rotate(rot*.5);c.beginPath();c.arc(0,0,h,0,Math.PI*2);c.clip();
  let hg=c.createLinearGradient(0,-h,0,h);hg.addColorStop(0,'#ff6a78');hg.addColorStop(.46,'#d82a3c');hg.addColorStop(.46,'#c8f544');hg.addColorStop(.54,'#c8f544');hg.addColorStop(.54,'#2f6fe0');hg.addColorStop(1,'#163d96');
  c.fillStyle=hg;c.fillRect(-h,-h,h*2,h*2);c.restore();
  hg=c.createRadialGradient(-h*.35,-h*.45,0,0,0,h*1.1);hg.addColorStop(0,'#ffffffaa');hg.addColorStop(.4,'#ffffff10');hg.addColorStop(1,'#00000066');c.fillStyle=hg;c.beginPath();c.arc(0,0,h,0,Math.PI*2);c.fill();
  c.beginPath();c.arc(0,0,h,0,Math.PI*2);c.lineWidth=S*.012;c.strokeStyle='#ffe29a';c.stroke();
  $('.ks-pointer').style.transform=`translateX(-50%) rotate(${(-W.flap*28).toFixed(1)}deg)`;W.flap*=.8;
 }
 function shade(hex,amt){const v=parseInt(hex.slice(1),16),f=x=>Math.round(amt>0?x+(255-x)*amt:x*(1+amt));return `rgb(${f(v>>16)},${f(v>>8&255)},${f(v&255)})`;}

 // ---------- landing ----------
 function landed(index){
  landedAt=index;current=wheel.slices[index];sung++;W.landTime=performance.now()/1000;
  sfx('land');burst();
  const f=$('.ks-flash');f.classList.remove('ks-on');void f.offsetWidth;f.classList.add('ks-on');
  $('.ks-card .ks-title').textContent=current.title;
  $('.ks-card .ks-artist').textContent=current.artist;
  $('.ks-card .ks-decade').textContent=current.decade;
  show('result');
  later(()=>say('Awesome!'),250);
 }
 function burst(){
  const box=$('.ks-confetti');box.innerHTML='';
  const reduce=window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;if(reduce)return;
  for(let i=0;i<70;i++){const el=document.createElement('i');const a=Math.random()*Math.PI*2,d=30+Math.random()*60;
   el.style.cssText=`--dx:${(Math.cos(a)*d).toFixed(1)}vmin;--dy:${(Math.sin(a)*d-20).toFixed(1)}vmin;--r:${Math.round(Math.random()*900-450)}deg;--t:${(1.2+Math.random()*1.1).toFixed(2)}s;background:${CONFETTI[i%CONFETTI.length]}`;box.appendChild(el);}
  later(()=>{box.innerHTML='';},2600);
 }

 // ---------- pause menu ----------
 let pauseMenu=null;
 const pauseOpen=()=>!!pauseMenu?.open;
 function openPause(){
  if(pauseOpen()||spinning)return;
  pauseMenu??=window.BallZPauseMenu?.create({owner:'spin-sing',game:'Spin & Sing',host:stage,ready:()=>ballReady,onBack:()=>closePause()});
  if(!pauseMenu)return;
  pauseMenu.show({title:'Paused',actions:[
   {id:'resume',label:'Keep spinning',sub:'Back to the wheel',primary:true,countdown:false,run:()=>closePause()},
   {id:'fresh',label:'New songs',sub:'Fill the wheel with 12 fresh songs',countdown:false,run:()=>{closePause();freshWheel();}},
   {id:'home',label:'Leave',sub:'Back to BallZ',run:goHome}
  ]});
  sfx('blip',false);
 }
 function closePause(){pauseMenu?.hide();paintKeys();}
 function goHome(){closePause();clearTimers();if(typeof window.showPage==='function')window.showPage('home');else location.hash='#home';}
 function freshWheel(){if(spinning)return;wheel=Core.makeWheel();landedAt=-1;current=null;show('wheel');sfx('whoosh');}

 // ---------- mouse and keys ----------
 root.addEventListener('click',e=>{
  ensureAudio();
  const b=e.target.closest('[data-ks]');if(!b)return;const a=b.dataset.ks;
  if(a==='home')goHome();else if(a==='pause')openPause();else if(a==='spin'||a==='again')startSpin(.55+Math.random()*.3);
 });
 // Clicking the wheel itself spins it too.
 canvas.addEventListener('click',()=>{if(!spinning)startSpin(.55+Math.random()*.3);});
 window.addEventListener('keydown',e=>{
  if(!active||e.defaultPrevented||e.altKey||e.ctrlKey||e.metaKey)return;
  if(pauseOpen()){pauseMenu.keydown(e);return;}
  const k=e.key.toLowerCase();
  if(k==='escape'){e.preventDefault();openPause();return;}
  if((k===' '||k==='enter')&&!e.repeat&&!spinning){if(e.target?.closest?.('button'))return;e.preventDefault();ensureAudio();holdAt=now();}
 });
 window.addEventListener('keyup',e=>{
  if(!active||pauseOpen()||!holdAt||(e.key!==' '&&e.key!=='Enter'))return;
  e.preventDefault();const held=now()-holdAt;holdAt=0;startSpin(Math.min(1,.25+held/1.5));
 });

 // ---------- Ball2 ----------
 const Menu=window.BallZMenuMotion,Net=window.BallZInternet;
 const nav=Menu?.ButtonNavigation&&Net?.MotionInput&&typeof ImpactDetector!=='undefined'&&typeof ShakeDetector!=='undefined'?new Menu.ButtonNavigation(new Net.MotionInput({Impact:ImpactDetector,Shake:ShakeDetector}),ShakeDetector,{tossChoice:true}):null;
 let navOn=false,navQuietUntil=0;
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
  if(action==='back'){openPause();navQuietUntil=now()+.9;return;}
  if(screen==='result'&&action==='select'){startSpin(.6+Math.random()*.3);navQuietUntil=now()+.35;}
 }

 // ---------- frame loop ----------
 function frame(){
  raf=0;if(!active||document.hidden)return;
  const t=performance.now();
  stepWheel(t);drawWheel(t/1000);
  raf=requestAnimationFrame(frame);
 }
 function startLoop(){if(!raf&&active&&!document.hidden){lastT=performance.now();raf=requestAnimationFrame(frame);}}
 document.addEventListener('visibilitychange',()=>{if(document.hidden){if(raf)cancelAnimationFrame(raf);raf=0;}else startLoop();});

 window.BallZSpinSing={
  enter(){active=true;clearTimers();closePause();spinning=false;stage.dataset.spin='idle';if(landedAt>=0){Core.replace(wheel,landedAt);landedAt=-1;}show('wheel');setTimeout(()=>{if(active&&screen==='wheel'&&!spinning)say('Spin your ball like a top',2);},600);},
  leave(){active=false;clearTimers();closePause();nav?.stop();navOn=false;if(spinning){spinning=false;W.angle=W.to;}if(raf)cancelAnimationFrame(raf);raf=0;try{window.BallZVoice?.stop?.('spin-sing');}catch{}},
  suspend(){},
  phase(ready){ballReady=!!ready;paintKeys();if(!ready){nav?.stop();navOn=false;}},
  checkpoint(){},
  sample(a,g,dt){
   if(!active||!Array.isArray(a)||!Array.isArray(g))return;
   if(!ballReady){ballReady=true;paintKeys();}
   const step=Number.isFinite(dt)&&dt>0&&dt<.05?dt:1/800;
   // A spin of the ball spins the wheel, also straight from the song card.
   if(!spinning&&!pauseOpen()){const f=trigger.push(g,step);if(f){startSpin(f.power);return;}}
   let up=[0,1,0];try{if(typeof invRotate==='function')up=invRotate([0,1,0]);}catch{}
   navSample(a,g,step,up);
  },
  mute(on){voiceOn=!on;},
  _debug:{get screen(){return screen;},get wheel(){return wheel;},get current(){return current;},get spinning(){return spinning;},get angle(){return W.angle;},
   startSpin,landed,freshWheel,openPause,navAction,finishSpin(){W.start=-1e9;}}
 };
})();

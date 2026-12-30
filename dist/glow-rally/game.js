/* Glow Rally: a two-ball paddle duel for the 2-Ball lobby. Each player holds
   their own Ball2 like a steering wheel and tilts it to slide a paddle; the
   glowing ball gets faster with every hit and calms down after each point.
   Ball 1 arrives through the route, ball 2 through BallZSecondBall. Keys
   without balls: player 1 W and S, player 2 the up and down arrows. */
(function(root,factory){
 const api=factory(root);
 if(typeof module==='object'&&module.exports)module.exports=api;
 else api.mount(root);
})(typeof globalThis!=='undefined'?globalThis:this,function(root){
'use strict';
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const NAMES=['Player 1','Player 2'];
const SEAT=['#ffc94a','#5fd3ff'];
const HEAT_COLOR=['#cafa59','#ffe15c','#ff9a3c','#ff4fa0'];
const KEY_HINT=['W  S','↑  ↓'];
const SAY={
 welcome:'Welcome to Glow Rally!',grip:'Hold your ball like a steering wheel.',
 up:'Tilt the ball forward, away from you, to go up.',down:'Tilt the ball backward, toward you, to go down.',
 point:['Point for player one!','Point for player two!'],wins:['Player one wins!','Player two wins!'],
 faster:'Faster!',top:'Super speed!',rally:'What a rally!',helper:'Big paddle!'
};
// The opening lesson, one move at a time, per player.
const LESSON={
 grip:{verb:'Steering wheel',line:'Hold your ball like a wheel.',gesture:'drive-hold',tone:'go'},
 up:{verb:'Tilt forward',line:'Your paddle goes up.',gesture:'drive-forward',tone:'go'},
 down:{verb:'Tilt back',line:'Your paddle goes down.',gesture:'drive-back',tone:'go'}
};

function mount(win){
 const C=win.BallZGlowRallyCore,doc=win.document,host=doc?.getElementById?.('glow-rally');
 if(!C||!host)return null;
 const side=i=>`<div class="grly-side" data-p="${i}"><i aria-hidden="true">${i+1}</i><div><strong>${NAMES[i]}</strong><span data-input></span></div><b data-score aria-label="${NAMES[i]} score">0</b></div>`;
 const coach=i=>`<div class="grly-coach" data-p="${i}" aria-live="polite"><strong data-title></strong><span data-detail></span></div>`;
 host.innerHTML=`<div class="grly-stage" data-mode="setup"><div class="grly-art" aria-hidden="true"></div>
  <canvas class="grly-court" aria-label="Glow Rally court"></canvas>
  <header class="grly-hud">${side(0)}<div class="grly-mid"><div class="grly-rally"><small>Rally</small><strong data-rally>0</strong></div><div class="grly-speed" data-heat="0" aria-label="Ball speed"><small>Speed</small><span><i></i><i></i><i></i><i></i></span></div><small class="grly-goal" data-goal></small></div>${side(1)}</header>
  ${coach(0)}${coach(1)}
  <div class="grly-big" data-big hidden><small></small><strong></strong><span></span></div>
  <div class="grly-toast" data-toast="0" hidden></div><div class="grly-toast" data-toast="1" hidden></div>
  <button type="button" class="grly-button grly-menu" data-menu hidden>Ⅱ Menu</button>
  <div class="grly-overlay" data-overlay><div class="grly-dialog" data-dialog></div></div></div>`;
 const q=s=>host.querySelector(s);
 const stage=q('.grly-stage'),canvas=q('.grly-court'),overlay=q('[data-overlay]'),dialog=q('[data-dialog]'),menuButton=q('[data-menu]'),big=q('[data-big]');
 const sides=[0,1].map(i=>{const el=host.querySelector(`.grly-side[data-p="${i}"]`),c=host.querySelector(`.grly-coach[data-p="${i}"]`);return {el,score:el.querySelector('[data-score]'),input:el.querySelector('[data-input]'),coach:c,title:c.querySelector('[data-title]'),detail:c.querySelector('[data-detail]'),toast:host.querySelector(`.grly-toast[data-toast="${i}"]`),toastTimer:0,card:null};});
 const rallyEl=q('[data-rally]'),speedEl=q('.grly-speed'),goalEl=q('[data-goal]');
 const ctx=canvas.getContext?.('2d')||null;
 const second=()=>win.BallZSecondBall;
 const secondReady=()=>!!second()?.ready;
 const dev=()=>win.BallZDevDemo!==false;
 const text=(el,v)=>{if(el&&el.textContent!==v)el.textContent=v;};
 const reduced=()=>!!win.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
 const now=()=>win.performance?.now?.()??Date.now();

 let visible=false,ready=false,mode='setup',paused=false,focus=0,loop=0,last=0,finalTimer=0,soundCtx=null,taught=false,learnAt=0,countAt=0,countStep=-1,shake=0,pauseNote='',pauseMenu=null;
 let target=5;
 const rally=new C.Rally({target});
 const physical=[false,false],keys=new Set(),active=new Set(),said=new Set();
 const fx={trail:[],sparks:[],rings:[],walls:[],motes:[]};
 const learn=[{step:'done',t:0,hold:0},{step:'done',t:0,hold:0}];
 const tiltSeen=[0,0],wrongGrip=[0,0];

 /* Sound: small synthesized blips, each from its player's side. */
 function tone(kind,{strength=1,pan=0,pitch=1}={}){
  if(!visible||doc.hidden||win.BallZMasterSound?.muted)return;
  try{
   const AC=win.AudioContext||win.webkitAudioContext;if(!AC)return;soundCtx ||=new AC();
   if(soundCtx.state==='suspended')soundCtx.resume().catch(()=>{});
   const t=soundCtx.currentTime,out=soundCtx.createGain();
   out.gain.value=(['point','win','heat','rally'].includes(kind)?.34:.24)*clamp(strength,.2,1)*(win.BallZVoice?.speaking?.72:1);
   const panner=soundCtx.createStereoPanner?.();
   if(panner){panner.pan.value=clamp(pan,-1,1);out.connect(panner);panner.connect(soundCtx.destination);}else out.connect(soundCtx.destination);
   const keep=n=>{active.add(n);n.addEventListener?.('ended',()=>active.delete(n),{once:true});};
   const voice=(freq,start,dur,amp,shape='triangle',bend=1)=>{const o=soundCtx.createOscillator(),g=soundCtx.createGain();o.type=shape;o.frequency.setValueAtTime(freq,start);if(bend!==1)o.frequency.exponentialRampToValueAtTime(freq*bend,start+dur);g.gain.setValueAtTime(.0001,start);g.gain.exponentialRampToValueAtTime(Math.max(.0002,amp),start+.006);g.gain.exponentialRampToValueAtTime(.0001,start+dur);o.connect(g);g.connect(out);keep(o);o.start(start);o.stop(start+dur+.02);};
   const hiss=(dur,center,amp)=>{const n=Math.max(1,Math.floor(soundCtx.sampleRate*dur)),buf=soundCtx.createBuffer(1,n,soundCtx.sampleRate),d=buf.getChannelData(0);for(let i=0;i<n;i++)d[i]=(Math.random()*2-1)*Math.pow(1-i/n,2);const s=soundCtx.createBufferSource(),f=soundCtx.createBiquadFilter(),g=soundCtx.createGain();s.buffer=buf;f.type='bandpass';f.frequency.value=center;f.Q.value=.9;g.gain.value=amp;s.connect(f);f.connect(g);g.connect(out);keep(s);s.start(t);};
   if(kind==='hit'){const f=330*pitch;voice(f,t,.13,.5,'square',1.02);voice(f*2,t,.09,.22,'sine');hiss(.05,2600,.25);}
   else if(kind==='wall'){voice(880*pitch,t,.06,.16,'sine',.9);}
   else if(kind==='serve'){hiss(.28,900,.35);voice(440,t,.22,.14,'sine',1.6);}
   else if(kind==='point'){hiss(.4,500,.4);[784,988,1319].forEach((f,i)=>voice(f,t+.06+i*.08,.26,.3));}
   else if(kind==='heat'){[523,659,784,1047].forEach((f,i)=>voice(f*pitch,t+i*.05,.16,.22,'square'));}
   else if(kind==='rally'){[659,784,988,1319,1568].forEach((f,i)=>voice(f,t+i*.06,.2,.22));}
   else if(kind==='helper'){[392,523,659].forEach((f,i)=>voice(f,t+i*.07,.2,.25,'triangle',1.2));}
   else if(kind==='count'){voice(pitch>1?880:587,t,pitch>1?.36:.16,.32,'triangle');}
   else if(kind==='win'){[523,659,784,1047,784,1047].forEach((f,i)=>voice(f,t+i*.12,.32,.28));}
   else if(kind==='learn'){voice(784,t,.1,.22);voice(1175,t+.07,.18,.22);}
   else{voice(520,t,.08,.16);}
   win.setTimeout(()=>{try{out.disconnect();panner?.disconnect();}catch{}},kind==='win'?1400:900);
  }catch{}
 }
 function silence(){for(const n of active){try{n.stop();}catch{}}active.clear();}
 win.BallZMasterSound?.subscribe?.(m=>{if(m)silence();});
 // Ryan, one line at a time; a busy moment just skips the small lines.
 function say(words,priority=2,{once=false,force=false}={}){
  if(!words||once&&said.has(words))return;
  if(!force&&priority<3&&win.BallZVoice?.speaking)return;
  said.add(words);
  try{win.BallZVoice?.speak?.(words,{channel:'rally',priority,replace:priority>=3,maxAge:2500,valid:()=>visible&&!doc.hidden&&!paused});}catch{}
 }

 /* Controls: one per ball. */
 function makeControls(i){
  return new C.PaddleControls({
   onTilt:value=>{tiltSeen[i]=now();if(mode==='learn'||mode==='count'||mode==='play')rally.setTarget(i,value);},
   onMenu:()=>{if(visible&&!paused&&['learn','count','play'].includes(mode))pause();},
   onAction:a=>action(a,'ball')
  });
 }
 const controls=[0,1].map(makeControls);

 /* Drawing. */
 let W=0,H=0,dpr=1,court={x:0,y:0,s:1};
 function resize(){
  const w=canvas.clientWidth||win.innerWidth||1280,h=canvas.clientHeight||win.innerHeight||720;dpr=Math.min(2,win.devicePixelRatio||1);
  if(Math.round(w*dpr)!==canvas.width||Math.round(h*dpr)!==canvas.height){canvas.width=Math.round(w*dpr);canvas.height=Math.round(h*dpr);}
  W=w;H=h;
  const R=rally.rules,top=Math.max(92,h*.19),pad=Math.max(12,w*.025),bottom=Math.max(70,h*.12);
  const s=Math.min((w-2*pad)/R.width,(h-top-bottom)/R.height);
  court={s,x:(w-s*R.width)/2,y:top+(h-top-bottom-s*R.height)/2};
 }
 const X=v=>court.x+v*court.s,Y=v=>court.y+v*court.s;
 function rounded(c,x,y,w,h,r){c.beginPath();c.moveTo(x+r,y);c.arcTo(x+w,y,x+w,y+h,r);c.arcTo(x+w,y+h,x,y+h,r);c.arcTo(x,y+h,x,y,r);c.arcTo(x,y,x+w,y,r);c.closePath();}
 function hexA(hex,a){const n=parseInt(hex.slice(1),16);return `rgba(${n>>16&255},${n>>8&255},${n&255},${a})`;}
 function burst(x,y,color,count,speed=5,size=.09){
  if(reduced())count=Math.ceil(count/3);
  for(let i=0;i<count;i++){const a=Math.random()*Math.PI*2,v=speed*(.35+Math.random()*.9);fx.sparks.push({x,y,vx:Math.cos(a)*v,vy:Math.sin(a)*v,life:1,decay:1.6+Math.random()*1.4,color,size:size*(.6+Math.random())});}
  if(fx.sparks.length>420)fx.sparks.splice(0,fx.sparks.length-420);
 }
 function seedMotes(){fx.motes=Array.from({length:34},()=>({x:Math.random()*16,y:Math.random()*9,v:.08+Math.random()*.2,r:.02+Math.random()*.05,p:Math.random()*6}));}
 seedMotes();
 function draw(t,dt){
  if(!ctx)return;
  resize();
  const c=ctx,R=rally.rules,s=court.s,calm=reduced(),heat=rally.heat,hot=HEAT_COLOR[heat];
  c.setTransform(dpr,0,0,dpr,0,0);
  const bg=c.createRadialGradient(W/2,H*.55,0,W/2,H*.55,Math.max(W,H)*.75);bg.addColorStop(0,'#1a1446');bg.addColorStop(.55,'#0c0f2a');bg.addColorStop(1,'#04060f');
  c.fillStyle=bg;c.fillRect(0,0,W,H);
  let ox=0,oy=0;if(shake>0&&!calm){ox=(Math.random()*2-1)*shake*s*.06;oy=(Math.random()*2-1)*shake*s*.06;}shake=Math.max(0,shake-dt*3);
  c.save();c.translate(ox,oy);
  // Floor.
  const fx0=X(0),fy0=Y(0),fw=R.width*s,fh=R.height*s,corner=s*.55;
  c.save();c.shadowColor='#000';c.shadowBlur=s*1.2;rounded(c,fx0-s*.18,fy0-s*.18,fw+s*.36,fh+s*.36,corner);c.fillStyle='#090c1e';c.fill();c.restore();
  c.save();rounded(c,fx0,fy0,fw,fh,corner*.8);c.clip();
  const floor=c.createLinearGradient(0,fy0,0,fy0+fh);floor.addColorStop(0,'#121a3d');floor.addColorStop(.5,'#0d1431');floor.addColorStop(1,'#111a3a');c.fillStyle=floor;c.fillRect(fx0,fy0,fw,fh);
  [0,1].forEach(i=>{const gx=i?fx0+fw:fx0,g=c.createLinearGradient(gx,0,gx+(i?-1:1)*fw*.38,0);g.addColorStop(0,hexA(SEAT[i],.26));g.addColorStop(1,hexA(SEAT[i],0));c.fillStyle=g;c.fillRect(fx0,fy0,fw,fh);});
  c.strokeStyle='rgba(160,180,255,.055)';c.lineWidth=1;
  for(let gx=1;gx<R.width;gx++){c.beginPath();c.moveTo(X(gx),fy0);c.lineTo(X(gx),fy0+fh);c.stroke();}
  for(let gy=1;gy<R.height;gy++){c.beginPath();c.moveTo(fx0,Y(gy));c.lineTo(fx0+fw,Y(gy));c.stroke();}
  // Big faint scores behind play.
  c.font=`900 ${Math.round(s*4.6)}px system-ui,sans-serif`;c.textAlign='center';c.textBaseline='middle';
  [0,1].forEach(i=>{c.fillStyle=hexA(SEAT[i],.085);c.fillText(String(rally.score[i]),X(i?R.width*.75:R.width*.25),Y(R.height/2)+s*.2);});
  // Centre line and circle.
  c.fillStyle='rgba(220,230,255,.32)';for(let y=.35;y<R.height;y+=.62){c.beginPath();c.arc(X(R.width/2),Y(y),s*.07,0,Math.PI*2);c.fill();}
  c.strokeStyle='rgba(220,230,255,.14)';c.lineWidth=Math.max(1.5,s*.05);c.beginPath();c.arc(X(R.width/2),Y(R.height/2),s*1.4,0,Math.PI*2);c.stroke();
  // Drifting light motes.
  if(!calm)for(const m of fx.motes){m.x+=m.v*dt;if(m.x>R.width)m.x-=R.width;const a=.12+.1*Math.sin(t/900+m.p);c.fillStyle=`rgba(200,210,255,${a})`;c.beginPath();c.arc(X(m.x),Y(m.y+Math.sin(t/1400+m.p)*.15),Math.max(1,m.r*s),0,Math.PI*2);c.fill();}
  // Lesson targets at the top and bottom of each player's lane.
  if(mode==='learn')[0,1].forEach(i=>{const st=learn[i].step;if(st!=='up'&&st!=='down')return;const p=rally.paddles[i],y=st==='up'?p.half:R.height-p.half,pulse=calm?.6:.5+.5*Math.sin(t/180);
   c.save();c.strokeStyle=hexA(SEAT[i],.5+.4*pulse);c.lineWidth=s*.08;c.setLineDash([s*.25,s*.18]);rounded(c,X(p.x)-s*.5,Y(y-p.half),s,p.half*2*s,s*.4);c.stroke();c.restore();
   c.fillStyle=hexA(SEAT[i],.85);c.font=`900 ${Math.round(s*.55)}px system-ui,sans-serif`;c.fillText(st==='up'?'▲':'▼',X(p.x+(i?-1.25:1.25)),Y(y));});
  c.restore();
  // Rails top and bottom, lit where the ball touched.
  for(const edge of [0,R.height]){
   const y=Y(edge)+(edge?s*.09:-s*.09);c.save();c.lineCap='round';
   c.shadowColor='#a98bff';c.shadowBlur=s*.6;c.strokeStyle='#bba4ff';c.lineWidth=s*.1;c.beginPath();c.moveTo(fx0+corner*.6,y);c.lineTo(fx0+fw-corner*.6,y);c.stroke();
   c.shadowBlur=0;c.strokeStyle='rgba(255,255,255,.75)';c.lineWidth=s*.03;c.stroke();
   for(const w of fx.walls)if(w.y===edge){const g=c.createRadialGradient(X(w.x),y,0,X(w.x),y,s*1.6);g.addColorStop(0,`rgba(255,255,255,${.85*w.life})`);g.addColorStop(1,'rgba(255,255,255,0)');c.fillStyle=g;c.fillRect(X(w.x)-s*1.6,y-s*1.6,s*3.2,s*3.2);}
   c.restore();
  }
  fx.walls=fx.walls.filter(w=>(w.life-=dt*2.4)>0);
  // Rings from points and hits.
  c.save();c.globalCompositeOperation='lighter';
  for(const r of fx.rings){r.life-=dt*r.decay;if(r.life<=0)continue;const rad=(1-r.life)*r.size*s;c.strokeStyle=hexA(r.color,.7*r.life);c.lineWidth=s*.12*r.life;c.beginPath();c.arc(X(r.x),Y(r.y),rad,0,Math.PI*2);c.stroke();}
  fx.rings=fx.rings.filter(r=>r.life>0);
  c.restore();
  // Paddles.
  rally.paddles.forEach((p,i)=>{
   const squash=p.flash>0?Math.sin(p.flash/.22*Math.PI)*.35:0,w=R.paddleWidth*s*(1+squash),h=p.half*2*s*(1-squash*.25),x=X(p.x)-w/2+(i?1:-1)*squash*s*.12,y=Y(p.y)-h/2;
   c.save();c.shadowColor=SEAT[i];c.shadowBlur=s*(p.flash>0?1.4:.75);
   const g=c.createLinearGradient(x,0,x+w,0);g.addColorStop(0,hexA(SEAT[i],.85));g.addColorStop(.5,'#ffffff');g.addColorStop(1,hexA(SEAT[i],.85));
   rounded(c,x,y,w,h,w/2);c.fillStyle=g;c.fill();c.restore();
   c.save();rounded(c,x,y,w,h,w/2);c.strokeStyle=hexA(SEAT[i],1);c.lineWidth=Math.max(1.5,s*.045);c.stroke();c.restore();
   if(p.helper){c.save();c.strokeStyle=hexA(SEAT[i],.45+.35*(calm?1:Math.sin(t/160)*.5+.5));c.lineWidth=s*.05;c.setLineDash([s*.12,s*.12]);rounded(c,x-s*.16,y-s*.16,w+s*.32,h+s*.32,w);c.stroke();c.restore();}
  });
  // Ball, its glow and its trail.
  const b=rally.ball,showBall=['serve','play','point'].includes(rally.state)&&!(rally.state==='point'&&(b.x<0||b.x>R.width));
  if(rally.state==='play'){fx.trail.push({x:b.x,y:b.y});if(fx.trail.length>(calm?4:18))fx.trail.shift();}else fx.trail.length=0;
  if(showBall){
   c.save();c.globalCompositeOperation='lighter';
   fx.trail.forEach((p,k)=>{const f=(k+1)/fx.trail.length;c.fillStyle=hexA(hot,.22*f);c.beginPath();c.arc(X(p.x),Y(p.y),R.ballRadius*s*(.4+.6*f),0,Math.PI*2);c.fill();});
   const serving=rally.state==='serve',pulse=serving&&!calm?1+.18*Math.sin(t/90):1,r=R.ballRadius*s*pulse;
   const glow=c.createRadialGradient(X(b.x),Y(b.y),0,X(b.x),Y(b.y),r*(3.2+heat*.5));glow.addColorStop(0,hexA(hot,.55));glow.addColorStop(1,hexA(hot,0));
   c.fillStyle=glow;c.beginPath();c.arc(X(b.x),Y(b.y),r*(3.2+heat*.5),0,Math.PI*2);c.fill();c.restore();
   const core=c.createRadialGradient(X(b.x)-r*.3,Y(b.y)-r*.35,r*.1,X(b.x),Y(b.y),r);core.addColorStop(0,'#ffffff');core.addColorStop(.55,hexA(hot,1));core.addColorStop(1,hexA(hot,.9));
   c.fillStyle=core;c.beginPath();c.arc(X(b.x),Y(b.y),r,0,Math.PI*2);c.fill();
  }
  // Sparks.
  c.save();c.globalCompositeOperation='lighter';
  for(const p of fx.sparks){p.life-=dt*p.decay;if(p.life<=0)continue;p.x+=p.vx*dt;p.y+=p.vy*dt;p.vx*=1-dt*2.2;p.vy*=1-dt*2.2;c.fillStyle=hexA(p.color,Math.min(1,p.life));c.beginPath();c.arc(X(p.x),Y(p.y),Math.max(1,p.size*s*p.life),0,Math.PI*2);c.fill();}
  fx.sparks=fx.sparks.filter(p=>p.life>0);
  c.restore();
  c.restore();
  // Soft vignette.
  const v=c.createRadialGradient(W/2,H/2,Math.min(W,H)*.35,W/2,H/2,Math.max(W,H)*.75);v.addColorStop(0,'rgba(0,0,0,0)');v.addColorStop(1,'rgba(0,0,0,.45)');c.fillStyle=v;c.fillRect(0,0,W,H);
 }

 /* Page text. */
 function toast(i,words){const s=sides[i];text(s.toast,words);s.toast.hidden=true;void s.toast.offsetWidth;s.toast.hidden=false;win.clearTimeout(s.toastTimer);s.toastTimer=win.setTimeout(()=>{s.toast.hidden=true;},1300);}
 function banner(kind,title,detail='',who=-1){big.dataset.kind=kind;big.dataset.p=String(who);text(big.querySelector('small'),who>=0&&kind!=='count'?NAMES[who]:'');text(big.querySelector('strong'),title);text(big.querySelector('span'),detail);big.hidden=false;}
 function coachLine(i,title,detail=''){text(sides[i].title,title);text(sides[i].detail,detail);sides[i].coach.hidden=!title;}
 function paint(){
  rally.score.forEach((n,i)=>text(sides[i].score,String(n)));
  sides.forEach((s,i)=>{s.el.dataset.helper=String(rally.paddles[i].helper);text(s.input,physical[i]?'Ball '+(i+1):'Keys '+KEY_HINT[i]);});
  text(rallyEl,String(rally.hits));speedEl.dataset.heat=String(rally.state==='play'||rally.state==='point'?rally.heat:0);
  text(goalEl,'First to '+rally.target);
 }
 function cards(){
  sides.forEach((s,i)=>{if(!s.card&&win.BallZMoveCard?.lesson)s.card=win.BallZMoveCard.lesson({host:stage,grey:null,place:i?'right':'left',idleMs:6000});});
 }
 function showCard(i,key,o){const card=sides[i].card;if(!card)return;if(!key||paused||mode==='setup'||mode==='final'){card.step(null);return;}card.step(key,o);}

 /* Menus: either ball, the mouse or the keyboard. */
 function buttons(){return [...dialog.querySelectorAll('button[data-grly-choice]')].filter(b=>!b.disabled&&!b.hidden);}
 function highlight(){const list=buttons();focus=clamp(focus,0,Math.max(0,list.length-1));list.forEach((b,i)=>{b.classList.toggle('grly-focused',i===focus);b.setAttribute('aria-current',String(i===focus));});}
 function choice(parent,{title,desc='',icon='',primary=false,click}){
  const b=doc.createElement('button');b.type='button';b.className='grly-choice'+(primary?' grly-primary':'');b.dataset.grlyChoice='';
  if(icon){const n=doc.createElement('i');n.textContent=icon;b.append(n);}
  const st=doc.createElement('strong');st.textContent=title;b.append(st);if(desc){const d=doc.createElement('span');d.textContent=desc;b.append(d);}
  b.addEventListener('click',()=>{if(win.BallZConsoleTone)win.BallZConsoleTone('confirm');else tone('select');click();});parent.append(b);return b;
 }
 function dialogFrame(title,sub=''){
  dialog.replaceChildren();const h=doc.createElement('h1');h.textContent=title;dialog.append(h);
  if(sub){const p=doc.createElement('p');p.className='grly-sub';p.textContent=sub;dialog.append(p);}
  overlay.hidden=false;stage.dataset.overlay='true';menus();sides.forEach((s,i)=>showCard(i,null));
 }
 // With a ball the menu says what each tap and the toss do, like the rest of BallZ.
 function ballKeys(back){if(!(ready||secondReady()))return;const p=doc.createElement('p');p.className='grly-sub grly-keys';p.textContent='Tap blue or red to move · Tap green to choose'+(back?' · Toss: '+back:'');dialog.append(p);}
 function menus(){const linked=[ready,secondReady()];controls.forEach((c,i)=>{if(linked[i])c.navigation();else c.stop();});}
 function closeDialog(){overlay.hidden=true;stage.dataset.overlay='false';}
 function seats(){
  const row=doc.createElement('div');row.className='grly-seats';
  [ready,secondReady()].forEach((ok,i)=>{const seat=doc.createElement('div');seat.className='grly-seat';seat.dataset.p=String(i);seat.dataset.ready=String(ok);
   const orb=doc.createElement('i');orb.textContent=String(i+1);const label=doc.createElement('strong');label.textContent=NAMES[i];const st=doc.createElement('span');
   st.textContent=ok?'Ball '+(i+1)+' ready':dev()?'Keys '+KEY_HINT[i]:'Connect ball '+(i+1);seat.append(orb,label,st);row.append(seat);});
  return row;
 }
 // The ball 2 pairing card; the link loads first if it is not here yet.
 function guest(slot){const s=second();if(!s)return;const put=()=>{if(slot.isConnected&&!slot.childElementCount)s.mountGuest(slot);};if(win.BallZMultiplayer)put();else s.prepare?.().then(put);}
 function canStart(){return dev()||ready&&secondReady();}
 function showSetup(){
  win.clearTimeout(finalTimer);pauseMenu?.hide();mode='setup';paused=false;stage.dataset.mode='setup';menuButton.hidden=true;big.hidden=true;
  controls.forEach(c=>c.stop());rally.newMatch(target);paint();sides.forEach((s,i)=>{coachLine(i,'');showCard(i,null);});
  dialogFrame('Glow Rally','Tilt your ball to move your paddle. Every hit makes the ball faster!');
  dialog.append(seats());
  const row=doc.createElement('div');row.className='grly-choices';dialog.append(row);
  if(!canStart()){
   const guide=doc.createElement('p');guide.className='grly-sub';guide.textContent=ready?'Connect ball 2 to start.':'Connect ball 1 first, then ball 2.';row.before(guide);
   const slot=doc.createElement('div');slot.className='grly-guest';dialog.append(slot);
   if(ready)guest(slot);
  }else{
   choice(row,{title:'Short game',desc:'First to 3',icon:'3',click:()=>{target=3;start();}});
   choice(row,{title:'Long game',desc:'First to 5',icon:'5',click:()=>{target=5;start();}});
   focus=target===5?1:0;
  }
  const foot=doc.createElement('div');foot.className='grly-actions';dialog.append(foot);
  choice(foot,{title:'Home',click:goHome});
  ballKeys('Home');
  highlight();
  say(SAY.welcome,2,{once:true});
 }
 function start(){
  if(!canStart()){showSetup();return;}
  win.clearTimeout(finalTimer);cards();pauseMenu?.hide();closeDialog();paused=false;stage.dataset.mode='play';menuButton.hidden=false;big.hidden=true;
  physical[0]=ready;physical[1]=secondReady();
  menuButton.textContent=physical.some(Boolean)?'Ⅱ Menu · Tap blue twice':'Ⅱ Menu · Esc';
  rally.newMatch(target);fx.sparks.length=fx.rings.length=fx.trail.length=0;keys.clear();
  controls.forEach((c,i)=>{if(physical[i])c.play();else c.stop();});
  const lesson=!taught&&physical.some(Boolean);
  if(lesson){
   mode='learn';learnAt=now();
   learn.forEach((l,i)=>{l.step=physical[i]?'grip':'done';l.t=learnAt;l.hold=0;if(physical[i])controls[i].tilt.startNeutral();});
   say(SAY.grip,3,{force:true});
  }else{
   beginCount();
  }
  paint();paintCoach();
  last=0;if(!loop)loop=win.requestAnimationFrame(tick);
 }
 function beginCount(){
  mode='count';countAt=now();countStep=-1;
  learn.forEach(l=>{l.step='done';});
 }
 function pause(note=''){
  if(!['learn','count','play'].includes(mode)||paused)return;
  paused=true;pauseNote=note;silence();win.BallZVoice?.stop?.('rally');keys.clear();
  renderPause();
 }
 function missing(){return [0,1].filter(i=>physical[i]&&!(i?secondReady():ready));}
 function renderPause(){
  const gone=missing();
  // Both balls here: the site's pause menu, the same one Bowling and Racing use.
  // A missing ball keeps the reconnect screen below.
  if(!gone.length){
   pauseMenu??=win.BallZPauseMenu?.create({owner:'glow-rally',game:'Glow Rally',host:stage,ready:()=>ready||secondReady(),onBack:()=>resume()});
   if(pauseMenu){
    closeDialog();menus();sides.forEach((s,i)=>showCard(i,null));
    pauseMenu.show({title:'Paused',reason:pauseNote,actions:[
     {id:'resume',label:'Keep playing',sub:'Back to the rally',primary:true,run:resume},
     {id:'restart',label:'Start over',sub:'A new match, same score to win',countdown:false,run:()=>{pauseMenu.hide();start();}},
     {id:'home',label:'Home',sub:'Leave Glow Rally',run:()=>{pauseMenu.hide();goHome();}}
    ]});
    return;
   }
  }
  pauseMenu?.hide();
  dialogFrame('Paused',gone.length?'Ball '+(gone[0]+1)+' disconnected. Reconnect it to keep playing. Your score is safe.':pauseNote);
  if(gone.includes(1)){const slot=doc.createElement('div');slot.className='grly-guest';dialog.append(slot);guest(slot);}
  if(gone.includes(0)){const row=doc.createElement('div');row.className='grly-actions';dialog.append(row);choice(row,{title:'Connect ball 1',click:()=>doc.getElementById('connect')?.click()});}
  const row=doc.createElement('div');row.className='grly-actions';dialog.append(row);
  if(!gone.length)choice(row,{title:'Resume',primary:true,click:resume});
  choice(row,{title:'Start over',click:start});
  choice(row,{title:'Home',click:goHome});
  ballKeys(gone.length?'':'Resume');
  focus=0;highlight();
 }
 function resume(){
  if(!paused||missing().length)return;
  paused=false;pauseNote='';pauseMenu?.hide();closeDialog();last=0;
  controls.forEach((c,i)=>{if(physical[i]){c.stop();c.play();}});
  paintCoach();
 }
 function final(){
  if(mode!=='play'||paused||rally.state!=='done')return;
  mode='final';stage.dataset.mode='final';const w=rally.winner;tone('win');big.hidden=true;
  controls.forEach(c=>c.stop());
  dialogFrame(NAMES[w]+' wins!');
  const res=doc.createElement('div');res.className='grly-results';
  rally.score.forEach((n,i)=>{const card=doc.createElement('div');card.className='grly-result';card.dataset.p=String(i);card.dataset.win=String(i===w);const nm=doc.createElement('span');nm.textContent=NAMES[i];const st=doc.createElement('strong');st.textContent=String(n);card.append(nm,st);res.append(card);});
  dialog.append(res);
  const stats=doc.createElement('p');stats.className='grly-sub grly-stats';stats.textContent='Longest rally: '+rally.longest+' hits';dialog.append(stats);
  const row=doc.createElement('div');row.className='grly-actions';dialog.append(row);
  choice(row,{title:'Play again',primary:true,click:start});
  choice(row,{title:'Change game',click:showSetup});
  choice(row,{title:'Home',click:goHome});
  ballKeys('Change game');
  focus=0;highlight();
  say(SAY.wins[w],3,{force:true});
 }
 function goHome(){win.BallZVoice?.stop?.('rally');if(typeof win.showPage==='function')win.showPage('home');else win.location.hash='#home';}
 function action(a,source='keys'){
  if(!visible)return;
  if(pauseMenu?.open){if(!(a==='menu'&&source==='ball'))pauseMenu.action(a,source==='ball'?'ball':'keys');return;}
  if(!overlay.hidden){
   if(a==='menu'&&source==='ball')return;
   if(a==='back'||a==='menu'){if(paused)resume();else if(mode==='setup')goHome();else if(mode==='final')showSetup();return;}
   const list=buttons();
   if(a==='left'||a==='right'){const old=focus;focus=clamp(focus+(a==='right'?1:-1),0,Math.max(0,list.length-1));highlight();if(old!==focus)win.BallZConsoleTone?.(a);}
   else if(a==='select')list[focus]?.click();
   return;
  }
  if(a==='back'&&['learn','count','play'].includes(mode))pause();
 }

 /* The lesson: each ball learns on its own; both must finish to start. */
 function paintCoach(){
  [0,1].forEach(i=>{
   const l=learn[i];
   if(mode==='learn'&&physical[i]&&l.step!=='done'){const m=LESSON[l.step];showCard(i,l.step,{verb:m.verb,line:m.line,gesture:m.gesture,tone:m.tone,grey:false});coachLine(i,'');return;}
   if(mode==='learn'){showCard(i,null);coachLine(i,'Ready!',physical[i]?'Waiting for the other player':'Keys '+KEY_HINT[i]);return;}
   if(mode==='play'||mode==='count'){
    if(physical[i]&&wrongGrip[i]>1){const m=LESSON.grip;showCard(i,'grip',{verb:m.verb,line:m.line,gesture:m.gesture,tone:m.tone,grey:false});coachLine(i,'');return;}
    showCard(i,null);
    if(physical[i]&&mode==='play'&&now()-tiltSeen[i]>700){coachLine(i,'Hold still','Waiting for ball signal.');return;}
    coachLine(i,mode==='count'&&!physical[i]?'Keys '+KEY_HINT[i]:'');
    return;
   }
   showCard(i,null);coachLine(i,'');
  });
 }
 function stepLearn(dt){
  const t=now();let changed=false;
  learn.forEach((l,i)=>{
   if(l.step==='done')return;
   const tilt=controls[i].tilt,v=tilt.value,fresh=tilt.fresh();
   if(l.step==='grip'){
    const ok=fresh&&tilt.grip==='ok';l.hold=ok?l.hold+dt:0;
    if(l.hold>=1.3||t-l.t>4500&&fresh){if(l.hold>=1.3)tilt.finishNeutral();else tilt.calm=null;l.step='up';l.t=t;l.hold=0;changed=true;tone('learn',{pan:i?.5:-.5});say(SAY.up,3,{once:true,force:true});}
   }else if(l.step==='up'){
    l.hold=v>.62?l.hold+dt:0;
    if(l.hold>=.2){l.step='down';l.t=t;l.hold=0;changed=true;tone('learn',{pan:i?.5:-.5});sides[i].card?.card?.success?.();say(SAY.down,3,{once:true,force:true});}
   }else if(l.step==='down'){
    l.hold=v<-.62?l.hold+dt:0;
    if(l.hold>=.2){l.step='done';changed=true;tone('learn',{pan:i?.5:-.5});toast(i,'Ready!');}
   }
  });
  if(changed)paintCoach();
  if(learn.every(l=>l.step==='done')||t-learnAt>30000){taught=true;controls.forEach(c=>{c.tilt.calm=null;});beginCount();paintCoach();}
 }
 function stepCount(){
  const k=Math.floor((now()-countAt)/800);
  if(k===countStep)return;countStep=k;
  const words=['3','2','1','Go!'],voice=['Three.','Two.','One.','Go!'];
  if(k<4){banner('count',words[k]);tone('count',{pitch:k===3?2:1});say(voice[k],3,{force:true});}
  else{big.hidden=true;mode='play';rally.begin();paintCoach();}
 }

 /* Rally events become light, sound and words. */
 function handle(e){
  const R=rally.rules,pan=x=>clamp((x/R.width)*2-1,-1,1)*.8;
  if(e.type==='hit'){const col=SEAT[e.player];tone('hit',{pan:pan(e.x),pitch:1+(rally.heat*.18)+Math.abs(e.offset)*.1});burst(e.x,e.y,col,10+rally.heat*4,4+rally.heat*1.5);burst(e.x,e.y,HEAT_COLOR[rally.heat],6,3);fx.rings.push({x:e.x,y:e.y,life:1,decay:3.2,size:1.6,color:col});shake=Math.max(shake,.25+rally.heat*.12);}
  else if(e.type==='wall'){tone('wall',{pan:pan(e.x),pitch:1+rally.heat*.1});fx.walls.push({x:e.x,y:e.y,life:1});burst(e.x,e.y?e.y-.1:.1,'#c9b8ff',4,2.5,.06);}
  else if(e.type==='serve'){tone('serve',{pan:e.to?.4:-.4});}
  else if(e.type==='heat'){tone('heat',{pitch:1+e.heat*.12});[0,1].forEach(i=>toast(i,e.heat>=3?'Super speed!':'Faster!'));if(e.heat===1)say(SAY.faster,2);else if(e.heat===3)say(SAY.top,2);}
  else if(e.type==='rally'){tone('rally');[0,1].forEach(i=>toast(i,e.hits+' hits!'));if(e.hits===10)say(SAY.rally,2);}
  else if(e.type==='point'){
   const i=e.player,gx=i?0:R.width;
   tone('point',{pan:i?.6:-.6});burst(gx,clamp(e.y,.5,R.height-.5),SEAT[i],reduced()?10:46,9,.12);fx.rings.push({x:gx,y:clamp(e.y,.5,R.height-.5),life:1,decay:1.3,size:5,color:SEAT[i]});shake=Math.max(shake,.9);
   if(!e.win){banner('point','Point!',e.score[0]+' – '+e.score[1],i);say(SAY.point[i],3,{force:true});win.setTimeout(()=>{if(big.dataset.kind==='point')big.hidden=true;},1150);}
   else{banner('win',NAMES[i]+' wins!',e.score[0]+' – '+e.score[1],i);}
  }
  else if(e.type==='helper'&&e.on){tone('helper',{pan:e.player?.6:-.6});toast(e.player,'Big paddle!');say(SAY.helper,2);}
  else if(e.type==='win'){win.clearTimeout(finalTimer);finalTimer=win.setTimeout(final,700);}
 }

 function tick(t){
  if(!visible){loop=0;return;}
  loop=win.requestAnimationFrame(tick);
  const dt=last?Math.min(.1,(t-last)/1000):.016;last=t;
  const live=!paused&&['learn','count','play'].includes(mode);
  if(live){
   // Keys move only the players without a ball.
   for(let i=0;i<2;i++){if(physical[i])continue;const k=C.KEYS[i];const up=k.up.some(x=>keys.has(x)),down=k.down.some(x=>keys.has(x));if(up!==down)rally.nudge(i,up?1:-1,dt);}
   for(let i=0;i<2;i++){const tilt=controls[i].tilt;wrongGrip[i]=physical[i]&&tilt.fresh()&&tilt.grip==='wrong'?wrongGrip[i]+dt:0;}
   if(mode==='learn')stepLearn(dt);
   else if(mode==='count')stepCount();
   rally.step(dt);
   const events=rally.drain();for(const e of events)handle(e);
   if(events.length)paint();
   if(mode==='play'&&Math.floor(t/250)!==Math.floor((t-dt*1000)/250))paintCoach();
  }
  try{draw(t,live?dt:0);}catch(e){if(!stage.dataset.renderError){stage.dataset.renderError='true';console.error('Glow Rally court',e);}}
 }

 // Input: ball 1 through the route, ball 2 through the shared feed.
 function route(i,a,g,q,dt){
  if(!visible||doc.hidden)return;
  const c=controls[i];
  if(!overlay.hidden||pauseMenu?.open){if(c.state==='navigation')c.sample(a,g,q,dt);return;}
  if(!paused&&physical[i]&&['learn','count','play'].includes(mode))c.sample(a,g,q,dt);
 }
 second()?.subscribe?.((a,g,dt,q)=>{if(secondReady())route(1,a,g,q,dt);});
 function syncSecond(){
  if(!visible)return;
  if(mode==='setup')showSetup();
  else if(paused)renderPause();
  else if(physical[1]&&!secondReady()&&['learn','count','play'].includes(mode))pause();
  if(!overlay.hidden)menus();
 }
 doc.addEventListener('ballz:multiplayer',syncSecond);
 menuButton.addEventListener('click',()=>pause());
 win.addEventListener('keydown',e=>{
  if(!visible||['INPUT','TEXTAREA','SELECT'].includes(e.target?.tagName))return;
  if(pauseMenu?.open){pauseMenu.keydown(e);return;}
  if(e.key==='Escape'){e.preventDefault();if(!overlay.hidden)action('back');else pause();return;}
  if(!overlay.hidden){
   if(e.repeat)return;
   const map={ArrowLeft:'left',ArrowRight:'right',a:'left',A:'left',d:'right',D:'right',Enter:'select',' ':'select'};
   if(map[e.key]&&!(e.target?.tagName==='BUTTON'&&['Enter',' '].includes(e.key))){e.preventDefault();action(map[e.key]);}
   return;
  }
  const k=C.keyFor(e.key);
  if(k&&!physical[k.player]){e.preventDefault();keys.add(e.key);}
 });
 win.addEventListener('keyup',e=>{keys.delete(e.key);});
 win.addEventListener('blur',()=>keys.clear());
 doc.addEventListener('visibilitychange',()=>{if(visible&&doc.hidden)pause();});
 win.addEventListener('resize',()=>{if(visible)resize();});

 const api={
  enter(previous){
   visible=true;second()?.prepare?.();resize();
   if(previous!=='glow-rally')showSetup();
   if(!loop){last=0;loop=win.requestAnimationFrame(tick);}
  },
  leave(){
   visible=false;paused=false;pauseMenu?.hide();win.clearTimeout(finalTimer);silence();win.BallZVoice?.stop?.('rally');keys.clear();
   controls.forEach(c=>c.stop());sides.forEach((s,i)=>showCard(i,null));
   if(loop)win.cancelAnimationFrame(loop);loop=0;mode='setup';
  },
  phase(value){
   const was=ready;ready=!!value;if(!visible||was===ready)return;
   if(mode==='setup')showSetup();
   else if(paused)renderPause();
   else if(physical[0]&&!ready&&['learn','count','play'].includes(mode))pause();
   if(!overlay.hidden)menus();
  },
  sample(a,g,dt,q){if(ready)route(0,a,g,q,dt);},
  suspend(){pause();},
  action,
  get state(){return {mode,paused,target,score:rally.score.slice(),rally:rally.state,heat:rally.heat,physical:physical.slice(),learn:learn.map(l=>l.step),hits:rally.hits};},
  rally,controls
 };
 win.BallZGlowRally=api;
 return api;
}
return {mount,SAY,LESSON,NAMES};
});

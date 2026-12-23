/* Read-free motion coaching. Presentation only: the game's existing accepted
   motion events decide progression. Demonstrations never emit input. All
   speech uses the existing local Ryan phrase bank and master audio policy. */
(function(root,factory){
 const api=factory(root);
 if(typeof module==='object'&&module.exports)module.exports=api;else root.BallZLiveCoach=api.create();
})(typeof globalThis!=='undefined'?globalThis:this,function(root){
 'use strict';
 const gestures=new Set(['hold','shake','dribble','up','left','right','cross-left','cross-right','pass','raise','tap-blue','tap-red','tap-side-blue','tap-green','tap-green-up','toss','toss-plain','toss-three','blue','red-floor','twist','twist-only','power','floor','tilt','roll','steer','pickup','success','drive-left','drive-right','drive-forward','drive-back','drive-hold']);
 const TAU=Math.PI*2;
 const colors={red:'#eb5369',blue:'#3975ee',green:'#bafb45',skin:'#e8b98d',edge:'#a46c49',sleeve:'#426f96',arrow:'#d9ff93',shake:'#ffd166',toss:'#d6aaff'};
 function line(c,pts,color,width=4){c.strokeStyle=color;c.lineWidth=width;c.lineCap='round';c.lineJoin='round';c.beginPath();pts.forEach(([x,y],i)=>i?c.lineTo(x,y):c.moveTo(x,y));c.stroke()}
 function disk(c,x,y,r,fill){c.beginPath();c.arc(x,y,r,0,TAU);c.fillStyle=fill;c.fill()}
 function rr(c,x,y,w,h,r,fill,stroke){c.beginPath();c.roundRect(x,y,w,h,r);c.fillStyle=fill;c.fill();if(stroke){c.strokeStyle=stroke;c.lineWidth=1.5;c.stroke()}}
 function arrow(c,x,y,dx,dy,color=colors.arrow,alpha=1){c.save();c.globalAlpha=alpha;c.translate(x,y);c.rotate(Math.atan2(dy,dx));line(c,[[-15,0],[12,0]],'#081421',8);line(c,[[-15,0],[12,0]],color,4.5);line(c,[[3,-9],[14,0],[3,9]],'#081421',8);line(c,[[3,-9],[14,0],[3,9]],color,4.5);c.restore()}
 function spin(c,x,y,phase,color=colors.arrow){const a=-2.8+phase*.7,r=42,b=a+Math.PI*1.1;c.save();c.strokeStyle='#091725';c.lineWidth=7;c.beginPath();c.arc(x,y,r,a,b);c.stroke();c.strokeStyle=color;c.lineWidth=3.5;c.beginPath();c.arc(x,y,r,a,b);c.stroke();c.restore();arrow(c,x+Math.cos(b)*r,y+Math.sin(b)*r,-Math.sin(b),Math.cos(b),color)}
 // Distinct wrists, palms and fingers cradle the actual illustrated ball.
 function hand(c,x,y,side,angle=0){
  c.save();c.translate(x,y);c.rotate(angle);c.scale(side,1);
  rr(c,-48,14,31,26,7,colors.sleeve,'#29485f');
  rr(c,-30,-4,29,32,11,colors.skin,colors.edge);
  for(let i=0;i<3;i++)rr(c,-14,-10+i*8,24,10,5,colors.skin,colors.edge);
  rr(c,-23,-18,12,24,6,colors.skin,colors.edge);
  c.restore();
 }
 function ball(c,x,y,angle=0,blueUp=false,r=30){
  c.save();c.translate(x,y);c.rotate(angle+(blueUp?Math.PI/2:0));c.beginPath();c.arc(0,0,r,0,TAU);c.clip();
  c.fillStyle=colors.blue;c.fillRect(-r,-r,r,r*2);c.fillStyle=colors.red;c.fillRect(0,-r,r,r*2);
  c.fillStyle=colors.green;c.fillRect(-r*.12,-r,r*.24,r*2);
  const shade=c.createRadialGradient(-r*.36,-r*.48,1,0,0,r*1.18);shade.addColorStop(0,'#ffffff63');shade.addColorStop(.48,'#ffffff00');shade.addColorStop(1,'#07132999');c.fillStyle=shade;c.fillRect(-r,-r,r*2,r*2);
  c.restore();c.strokeStyle='#e3edfb9e';c.lineWidth=1.4;c.beginPath();c.arc(x,y,r,0,TAU);c.stroke();
 }
 // Racing's wheel grip is red toward the driver. Steering is shown head-on;
 // pitch is shown in profile, with the driver on the right of the ball.
 function drive(c,gesture,p){
  const pitch=gesture==='drive-forward'||gesture==='drive-back';
  const sign=gesture==='drive-left'||gesture==='drive-forward'?-1:gesture==='drive-right'||gesture==='drive-back'?1:0;
  const angle=sign*(.08+.62*p);
  const x=pitch?91:120,y=77,r=38;
  if(pitch){
   // Profile of the driver makes away/toward unambiguous.
   rr(c,178,86,29,48,12,'#426f96','#29485f');
   disk(c,188,60,18,colors.skin);disk(c,192,53,16,'#6e4b38');disk(c,181,62,12,colors.skin);
   disk(c,174,60,2,'#263241');line(c,[[188,96],[159,109],[116,86]],'#29485f',17);line(c,[[188,96],[159,109],[116,86]],colors.sleeve,12);
  }
  c.save();c.translate(x,y);c.rotate(angle);
  if(pitch){
   ball(c,0,0,0,false,r);
   hand(c,29,9,-1,.14);
   // The hand behind the wheel is offset so the pitch motion can be seen.
   hand(c,-26,12,1,-.12);
  }else{
   c.save();c.beginPath();c.arc(0,0,r,0,TAU);c.clip();
   c.fillStyle=colors.red;c.fillRect(-r,-r,r*2,r*2);
   c.fillStyle=colors.blue;c.beginPath();c.ellipse(0,0,r,r,0,-Math.PI/2,Math.PI/2);c.ellipse(0,0,r*.63,r,0,Math.PI/2,-Math.PI/2,true);c.fill();
   c.strokeStyle=colors.green;c.lineWidth=5;c.beginPath();c.ellipse(0,0,r*.63,r,0,-Math.PI/2,Math.PI/2);c.stroke();
   const shade=c.createRadialGradient(-r*.36,-r*.48,1,0,0,r*1.18);shade.addColorStop(0,'#ffffff63');shade.addColorStop(.48,'#ffffff00');shade.addColorStop(1,'#07132999');c.fillStyle=shade;c.fillRect(-r,-r,r*2,r*2);c.restore();
   hand(c,-36,10,1,-.12);hand(c,36,10,-1,.12);
  }
  c.restore();
  if(pitch){
   // A little car reinforces the effect without a written second instruction.
   const fast=gesture==='drive-forward',carX=fast?65-25*p:40-5*p;
   if(fast){for(let i=0;i<3;i++)line(c,[[carX+22+i*8,131+i*4],[carX+36+i*8,131+i*4]],'#c4ff79',2)}
   rr(c,carX-19,130,38,11,4,'#b5f14b','#213c29');rr(c,carX-9,122,19,10,4,'#739ba9','#254859');
   disk(c,carX-11,141,5,'#121e2a');disk(c,carX+11,141,5,'#121e2a');
   if(!fast){disk(c,carX+19,134,5,'#ff6871');line(c,[[carX+27,130],[carX+32,127]],'#ff9299',2);line(c,[[carX+28,137],[carX+34,139]],'#ff9299',2)}
  }
  if(sign){
   const start=sign<0?-Math.PI*.2:-Math.PI*.8,end=sign<0?-Math.PI*.87:-Math.PI*.13,arcRadius=54;
   c.save();c.strokeStyle='#081421';c.lineWidth=8;c.beginPath();c.arc(x,y,arcRadius,start,end,sign<0);c.stroke();c.strokeStyle=colors.arrow;c.lineWidth=4;c.beginPath();c.arc(x,y,arcRadius,start,end,sign<0);c.stroke();c.restore();
   arrow(c,x+Math.cos(end)*arcRadius,y+Math.sin(end)*arcRadius,-Math.sin(end)*sign,Math.cos(end)*sign);
  }
 }
 // Fixed logical canvas coordinates make the same demonstration readable on
 // TV and phone. Reduced motion retains the static pose plus explicit arrows.
 function draw(c,gesture,time=0,reduced=false,success=false){
  if(!gestures.has(gesture))return;
  c.clearRect(0,0,240,150);
  const cycle=reduced?.25:((time%2200)+2200)%2200/2200,p=(1-Math.cos(cycle*TAU))/2;
  if(gesture.startsWith('drive-')){drive(c,gesture,p);return}
  let x=120,y=74,a=0,radius=30,blueUp=false,holding=true,floor=false,roll=false,toss=false,tap=false,turn=false;
  if(gesture==='shake'){x=120+Math.sin(cycle*TAU*3)*20;a=Math.sin(cycle*TAU*3)*.14;}
  else if(gesture==='dribble'||gesture==='up'){y=gesture==='up'?91-34*p:53+44*p}
  else if(gesture==='raise'||gesture==='pickup')y=92-39*p;
  else if(gesture==='left'||gesture==='right'){a=(gesture==='left'?1:-1)*(.12+p*.48);turn=true}
  else if(gesture==='pass'){x=78+84*p;}
  else if(gesture==='cross-left'||gesture==='cross-right')x=120+(gesture.endsWith('left')?-1:1)*33*p;
  else if(gesture==='tap-red'||gesture==='tap-side-blue')tap=true;
  else if(gesture==='blue'||gesture==='twist'||gesture==='twist-only'||gesture==='power'||gesture==='tap-blue'||gesture==='tap-green'||gesture==='tap-green-up'){blueUp=true;a=gesture==='twist'||gesture==='twist-only'||gesture==='power'?Math.sin(cycle*TAU)*.12:0;tap=gesture.startsWith('tap')||gesture==='twist'||gesture==='power';if(gesture==='tap-green')blueUp=false;}
  else if(gesture==='red-floor'){floor=true;y=61+28*p;a=Math.PI/2;}
  else if(gesture==='tilt'){floor=true;y=87;a=Math.sin(cycle*TAU)*.42;turn=true;}
  else if(gesture==='floor'||gesture==='roll'||gesture==='steer'){
   floor=true;roll=gesture==='roll'||gesture==='steer';const aiming=gesture==='steer'&&cycle<.5,q=aiming?0:gesture==='steer'?(cycle-.5)*2:p;
   holding=gesture==='floor'||aiming||q<.16;y=gesture==='floor'?61+28*p:97-43*q;radius=roll?30-10*q:30;a=gesture==='floor'?0:aiming?Math.sin(cycle*TAU*2)*.38:q*TAU;
  }else if(gesture==='toss'||gesture==='toss-plain'||gesture==='toss-three'){
   toss=true;y=99-51*p;a=Math.max(0,Math.min(1,(cycle-.12)/.76))*TAU*(gesture==='toss-three'?3:gesture==='toss-plain'?0:1);holding=cycle<.12||cycle>.88;
  }
  if(roll){line(c,[[40,140],[84,29]],'#b3d5ae',3);line(c,[[200,140],[156,29]],'#b3d5ae',3);line(c,[[40,140],[200,140]],'#b3d5ae',3)}else if(floor)line(c,[[30,119],[210,119]],'#b3d5ae',5);
  // A narrow shadow makes the release or height change apparent.
  c.fillStyle='#07111b4f';c.beginPath();c.ellipse(x,roll?y+radius:128,roll?radius:36-p*10,5,0,0,TAU);c.fill();
  if(gesture==='pass'){hand(c,40,91,1,-.1);hand(c,200,91,-1,.1);}
  else if(holding){c.save();c.translate(x,y);c.rotate(turn?a*.7:0);hand(c,-29,9,1,-.12);hand(c,29,9,-1,.12);c.restore()}
  else if(toss){hand(c,91,107,1,.12);hand(c,149,107,-1,-.12)}
  else if(roll){hand(c,91,107,1,.12);hand(c,149,107,-1,-.12)}
  ball(c,x,y,a,blueUp,radius);
  if(gesture==='shake'){arrow(c,47,74,-1,0,colors.shake);arrow(c,193,74,1,0,colors.shake)}
  else if(gesture==='dribble'){arrow(c,190,104,0,1,colors.arrow,reduced||cycle<.5?1:.25);arrow(c,190,44,0,-1,colors.arrow,reduced||cycle>=.5?1:.25)}
  else if(['up','raise','pickup','floor'].includes(gesture))arrow(c,190,gesture==='floor'?100:46,0,gesture==='floor'?1:-1);
  else if(gesture==='tilt'){arrow(c,48,75,-1,0);arrow(c,192,75,1,0)}
  else if(gesture==='red-floor'){arrow(c,190,100,0,1)}
  else if(turn){const s=gesture==='left'?1:-1;arrow(c,120+s*71,90,0,1,s>0?'#ff8b9b':'#8fcaff')}
  else if(gesture==='pass')arrow(c,120,28,1,0);
  else if(gesture.startsWith('cross-'))arrow(c,gesture.endsWith('left')?43:197,73,gesture.endsWith('left')?-1:1,0);
  else if(roll){if(gesture==='steer'&&(reduced||cycle<.5)){arrow(c,52,36,-1,0);arrow(c,188,36,1,0)}else arrow(c,190,57,0,-1)}
  else if(toss){arrow(c,192,47,0,-1,colors.toss);if(gesture!=='toss-plain')spin(c,x,y,cycle,colors.toss)}
  else if(gesture==='twist'||gesture==='twist-only'||gesture==='power'){
   c.beginPath();c.ellipse(x,y,50,15,0,.08,Math.PI-.08);c.strokeStyle='#071421';c.lineWidth=7;c.stroke();c.strokeStyle=colors.arrow;c.lineWidth=3.5;c.stroke();
   arrow(c,73,79,-1,-.5);
  }
  if(tap&&(!['twist','power'].includes(gesture)||reduced||cycle>.68)){
   const target=gesture==='tap-blue'?[120,42]:gesture==='tap-red'?[137,58]:gesture==='tap-side-blue'?[103,58]:[120,74],tapColor=gesture==='tap-red'?colors.red:['tap-blue','tap-side-blue'].includes(gesture)?'#79bdff':colors.green;
   c.save();c.globalAlpha=reduced?1:.75+.25*p;disk(c,...target,9,tapColor);c.strokeStyle='#fff';c.lineWidth=3;c.beginPath();c.arc(...target,12+p*5,0,TAU);c.stroke();c.restore();
   arrow(c,target[0]-31,target[1]-20,.8,.6,tapColor);rr(c,target[0]-5,target[1]-30+p*12,10,23,5,colors.skin,colors.edge);
  }
  if(success||gesture==='success'){disk(c,192,35,18,'#bdf552');line(c,[[182,35],[190,43],[202,27]],'#163b24',4)}
 }
 function create(env=root){
  const states=new WeakMap(),active=new Set();let frame=0;
  const now=()=>env.performance?.now?.()??Date.now();
  const shown=s=>s.host.isConnected!==false&&!s.host.closest?.('[hidden]')&&!env.document?.hidden&&(!s.valid||s.valid());
  function paint(s,t){draw(s.ctx,s.gesture,t,!!env.matchMedia?.('(prefers-reduced-motion: reduce)').matches||!!env.document?.querySelector?.('#bzConsole')?.classList.contains('bz-reduce'),s.successUntil>now())}
  function tick(t){frame=0;for(const s of active){if(!shown(s)){active.delete(s);continue}if(t-s.lastPaint>=32){paint(s,t);s.lastPaint=t}}if(active.size)frame=env.requestAnimationFrame?.(tick)||0}
  function hide(host){if(!host)return;const s=states.get(host);if(!s)return;s.canvas.hidden=true;s.wasSuccess=false;delete host.dataset.bzCoaching;active.delete(s);if(!active.size&&frame){env.cancelAnimationFrame?.(frame);frame=0}}
  function show(host,gesture,opts={}){
   if(!host||!gestures.has(gesture)){hide(host);return}
   let s=states.get(host);
   if(!s){
    const canvas=env.document.createElement('canvas');canvas.className='bz-live-motion';canvas.width=480;canvas.height=300;canvas.setAttribute('aria-hidden','true');canvas.setAttribute('role','presentation');
    const ctx=canvas.getContext('2d');if(!ctx)return;ctx.scale(2,2);host.append(canvas);s={host,canvas,ctx,gesture,session:null,spoken:new Set(),lastPaint:-Infinity,successUntil:0};states.set(host,s)
   }
   const changed=s.gesture!==gesture||s.canvas.hidden||s.session!==opts.session;
   if(s.session!==opts.session){s.session=opts.session;s.spoken.clear();s.successUntil=0;s.wasSuccess=false}
   s.gesture=gesture;s.valid=opts.valid;s.canvas.hidden=false;host.dataset.bzCoaching=gesture;
   const reward=!!opts.success&&!s.wasSuccess;s.wasSuccess=!!opts.success;
   if(reward)s.successUntil=now()+650;
   if(changed||reward)paint(s,now());
   active.add(s);if(!frame)frame=env.requestAnimationFrame?.(tick)||0;
   const key=opts.voiceKey||gesture;
   if(opts.words&&!s.spoken.has(key)&&shown(s)){
    s.spoken.add(key);
    // Only recorded phrases are requested. Never replace an active game
    // result, and never queue a cue that is stale when the pose changes.
    const session=s.session;
    env.BallZVoice?.speak?.(opts.words,{channel:opts.channel,priority:opts.priority||2,replace:true,volume:.62,maxAge:2500,valid:()=>shown(s)&&s.session===session&&s.gesture===gesture&&!s.canvas.hidden});
   }
  }
  return {show,hide}
 }
 return {create,draw,gestures};
});

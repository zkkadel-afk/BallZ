/* Read-free motion coaching. Presentation only: the game's existing accepted
   motion events decide progression. Demonstrations never emit input. All
   speech uses the existing local Ryan phrase bank and master audio policy. */
(function(root,factory){
 const api=factory(root);
 if(typeof module==='object'&&module.exports)module.exports=api;else root.BallZLiveCoach=api.create();
})(typeof globalThis!=='undefined'?globalThis:this,function(root){
 'use strict';
 const gestures=new Set(['hold','shake','dribble','up','left','right','cross-left','cross-right','pass','raise','tap-blue','tap-red','tap-side-blue','tap-sides','tap-green','tap-green-up','toss','toss-plain','toss-three','blue','red-floor','twist','twist-only','power','floor','tilt','roll','steer','pickup','success','drive-left','drive-right','drive-forward','drive-back','drive-hold','shoot','shoot-three','drop','bounce','smash']);
 const TAU=Math.PI*2;
 // Move cards: one Ball2, one target and one motion cue on a bright card,
 // matching the opening lesson. No hands are drawn anywhere.
 const colors={red:'#eb5369',blue:'#3975ee',green:'#bafb45',ink:'#152e31',go:'#258234',left:'#bb233a',right:'#185cd4',shake:'#c27c0e',toss:'#7c4dcc',rim:'#e2611e',soft:'#15373533'};
 function line(c,pts,color,width=4){c.strokeStyle=color;c.lineWidth=width;c.lineCap='round';c.lineJoin='round';c.beginPath();pts.forEach(([x,y],i)=>i?c.lineTo(x,y):c.moveTo(x,y));c.stroke()}
 function disk(c,x,y,r,fill){c.beginPath();c.arc(x,y,r,0,TAU);c.fillStyle=fill;c.fill()}
 // A chunky arrow with a white halo so it reads on the light card.
 function arrow(c,x,y,dx,dy,color=colors.go,alpha=1){c.save();c.globalAlpha=alpha;c.translate(x,y);c.rotate(Math.atan2(dy,dx));
  for(const [col,w] of [['#ffffff',9],[color,5]]){line(c,[[-14,0],[10,0]],col,w);line(c,[[2,-8],[12,0],[2,8]],col,w)}c.restore()}
 function curved(c,x,y,r,a,b,ccw,color){c.save();for(const [col,w] of [['#ffffff',9],[color,5]]){c.strokeStyle=col;c.lineWidth=w;c.lineCap='round';c.beginPath();c.arc(x,y,r,a,b,ccw);c.stroke()}c.restore();
  const tx=-Math.sin(b)*(ccw?-1:1),ty=Math.cos(b)*(ccw?-1:1);arrow(c,x+Math.cos(b)*r-tx*6,y+Math.sin(b)*r-ty*6,tx,ty,color)}
 function shadow(c,x,y,w,alpha=.2){c.save();c.fillStyle='rgba(21,55,53,'+alpha+')';c.beginPath();c.ellipse(x,y,Math.max(4,w),Math.max(2,w*.16),0,0,TAU);c.fill();c.restore()}
 function floorLine(c,y=122){line(c,[[34,y],[206,y]],'#9fb8b6',4)}
 // Tap target: white ring with an accent outline and a soft ripple.
 function ring(c,x,y,p,color,reduced){const k=reduced?.3:p;c.save();
  c.globalAlpha=reduced?.6:1-k;c.strokeStyle=color;c.lineWidth=3;c.beginPath();c.arc(x,y,11+k*13,0,TAU);c.stroke();c.globalAlpha=1;
  c.fillStyle='#ffffff55';c.strokeStyle='#fff';c.lineWidth=4;c.beginPath();c.arc(x,y,10,0,TAU);c.fill();c.stroke();
  c.strokeStyle=color;c.lineWidth=2.5;c.beginPath();c.arc(x,y,13,0,TAU);c.stroke();c.restore()}
 function ball(c,x,y,angle=0,blueUp=false,r=30,alpha=1){
  c.save();c.globalAlpha*=alpha;c.translate(x,y);c.rotate(angle+(blueUp?Math.PI/2:0));c.beginPath();c.arc(0,0,r,0,TAU);c.save();c.clip();
  c.fillStyle=colors.blue;c.fillRect(-r,-r,r,r*2);c.fillStyle=colors.red;c.fillRect(0,-r,r,r*2);
  c.fillStyle=colors.green;c.fillRect(-r*.125,-r,r*.25,r*2);
  const shade=c.createRadialGradient(-r*.42,-r*.55,1,-r*.1,-r*.1,r*1.25);shade.addColorStop(0,'#ffffff8c');shade.addColorStop(.35,'#ffffff10');shade.addColorStop(.75,'#0816290d');shade.addColorStop(1,'#08162980');
  c.fillStyle=shade;c.fillRect(-r,-r,r*2,r*2);c.restore();
  c.strokeStyle='#162237';c.lineWidth=Math.max(1.2,r*.06);c.beginPath();c.arc(0,0,r,0,TAU);c.stroke();c.restore();
 }
 // Twist like a lid: blue stays on top while the grip marks on the green band
 // travel around the ball. The arrow under it points both ways and the side
 // being turned to is bold. turn runs from -1 (left) to 1 (right).
 function twistCue(c,x,y,r,turn){
  c.save();c.lineCap='round';c.strokeStyle='#26651f';c.lineWidth=2.6;
  for(let i=0;i<14;i++){const t=i*TAU/14+turn*1.1;if(Math.cos(t)<.12)continue;const gx=x+Math.sin(t)*r*.97;c.beginPath();c.moveTo(gx,y-r*.1);c.lineTo(gx,y+r*.1);c.stroke()}
  const cy=y+r*.62,rx=r+19,ry=r*.72,a=.16*Math.PI,at=t=>[x+rx*Math.cos(t),cy+ry*Math.sin(t)];
  // One smooth swoosh below the ball, tapering behind solid arrowheads.
  for(const [col,w,grow] of [['#ffffff',12,4],[colors.go,6.5,0]]){
   c.strokeStyle=col;c.fillStyle=col;c.lineWidth=w;c.lineJoin='round';c.globalAlpha=1;
   c.beginPath();c.ellipse(x,cy,rx,ry,0,a,Math.PI-a);c.stroke();
   for(const s of [1,-1]){
    const t=s>0?a:Math.PI-a,[hx,hy]=at(t),dx=s*rx*Math.sin(a),dy=-ry*Math.cos(a),big=1+Math.max(0,s*turn)*.35;
    c.save();c.translate(hx,hy);c.rotate(Math.atan2(dy,dx));c.scale(big,big);c.lineWidth=2+grow;
    c.beginPath();c.moveTo(-1,-9);c.lineTo(15,0);c.lineTo(-1,9);c.closePath();c.fill();c.stroke();c.restore();
   }
  }
  c.restore();
 }
 function check(c,x,y,r=18){disk(c,x,y,r+3,'#ffffff');disk(c,x,y,r,'#c8ff51');line(c,[[x-r*.5,y],[x-r*.1,y+r*.42],[x+r*.55,y-r*.42]],'#153618',4)}
 function label(c,text,x,y,color=colors.ink,size=13){c.save();c.font='900 '+size+'px system-ui,sans-serif';c.textAlign='center';c.textBaseline='middle';c.lineWidth=4;c.strokeStyle='#ffffff';c.strokeText(text,x,y);c.fillStyle=color;c.fillText(text,x,y);c.restore()}
 // Basketball shot, seen from behind the shooter as in the games: gather,
 // then the ball rises on a high arc with backspin and drops through the rim.
 function shot(c,cycle,turns,reduced){
  const hx=120,hy=36;
  c.save();c.fillStyle='#ffffffb0';c.strokeStyle='#9fb8b6';c.lineWidth=2.5;c.beginPath();c.roundRect(hx-27,hy-30,54,34,4);c.fill();c.stroke();
  c.strokeStyle='#c4d4d3';c.strokeRect(hx-10,hy-17,20,14);c.restore();
  const through=!reduced&&cycle>.6&&cycle<.8,sway=through?Math.sin((cycle-.6)*60)*(1-(cycle-.6)*5)*3:0;
  c.save();c.strokeStyle='#b8c8c7';c.lineWidth=1.4;for(let i=0;i<=6;i++){const a=i/6;line(c,[[hx-16+32*a,hy],[hx-10+20*a+sway,hy+17]],'#b8c8c7',1.4)}c.restore();
  c.save();c.strokeStyle=colors.rim;c.lineWidth=3.5;c.beginPath();c.ellipse(hx,hy,17,4.5,0,Math.PI,TAU);c.stroke();c.restore();
  // Release from the shooter's hands below and to the right, peak above
  // the rim, then drop in. The guide and the ball share one curve.
  const P0=[150,112],P1=[98,-34],P2=[hx,hy-3],bez=k=>[(1-k)**2*P0[0]+2*(1-k)*k*P1[0]+k*k*P2[0],(1-k)**2*P0[1]+2*(1-k)*k*P1[1]+k*k*P2[1]];
  let [x,y]=P0,r=24,a=0,alpha=1,front=false,k=0;
  const k0=.12,k1=.62;
  if(reduced){k=.5;[x,y]=bez(k);r=15;a=-.6;}
  else if(cycle<k0){y=P0[1]+Math.sin(cycle/k0*Math.PI)*6;}
  else if(cycle<k1){k=(cycle-k0)/(k1-k0);const e=k<.5?2*k*k:1-(-2*k+2)**2/2;k=.15*k+.85*e;[x,y]=bez(k);r=24-15*k;a=-turns*TAU*k;}
  else if(cycle<.8){const q=(cycle-k1)/.18;x=hx;y=hy-3+q*26;r=9;a=-turns*TAU;front=q<.75;}
  else{alpha=Math.min(1,(cycle-.8)/.04);}
  c.save();c.setLineDash([2,9]);c.lineCap='round';c.strokeStyle=colors.soft;c.lineWidth=3;c.beginPath();c.moveTo(...P0);c.quadraticCurveTo(...P1,...P2);c.stroke();c.restore();
  // motion streaks behind a ball in flight
  if(!reduced&&cycle>=k0&&cycle<k1){c.save();for(let i=1;i<=3;i++){const [sx,sy]=bez(Math.max(0,k-i*.05));c.globalAlpha=.18/i;ball(c,sx,sy,a,false,r+i)}c.restore()}
  if(reduced||cycle<k0+.03||cycle>=.8)shadow(c,P0[0],136,22,.18*alpha);
  ball(c,x,y,a,false,r,alpha);
  if(front){c.save();c.strokeStyle=colors.rim;c.lineWidth=3.5;c.beginPath();c.ellipse(hx,hy,17,4.5,0,0,Math.PI);c.stroke();c.restore();}
  if(!reduced&&(cycle>=.8||cycle<k0))curved(c,P0[0],P0[1],35,-.2*Math.PI,-.8*Math.PI,true,colors.go);
  if(reduced||cycle>.62&&cycle<.95)label(c,turns===3?'3 spins':'1 spin',hx+64,hy+6,colors.go,14);
 }
 // Racing uses the approved three-dimensional BallZ sphere. Roll is head-on;
 // pitch is an explicit side view.
 function drive(c,gesture,p){
  const pitch=gesture==='drive-forward'||gesture==='drive-back';
  const sign=gesture==='drive-left'||gesture==='drive-forward'?-1:gesture==='drive-right'||gesture==='drive-back'?1:0;
  const angle=sign*(.06+.69*p),x=120,y=74,r=50;
  const a=pitch?[-Math.cos(angle),Math.sin(angle),0]:[Math.sqrt(.75)*Math.cos(angle),-Math.sqrt(.75)*Math.sin(angle),-.5];
  shadow(c,x,y+r+8,r*.75,.22);
  let rendered=false;try{rendered=!!root.BallZLivingBall?.draw?.(c,x,y,r,a)}catch{}
  if(!rendered){
   if(pitch)ball(c,x,y,angle,false,r);
   else{
    c.save();c.translate(x,y);c.rotate(angle);c.beginPath();c.arc(0,0,r,0,TAU);c.clip();
    c.fillStyle=colors.red;c.fillRect(-r,-r,2*r,2*r);
    c.fillStyle=colors.blue;c.beginPath();c.ellipse(0,0,r,r,0,-Math.PI/2,Math.PI/2);c.ellipse(0,0,r*.63,r,0,Math.PI/2,-Math.PI/2,true);c.fill();
    c.strokeStyle=colors.green;c.lineWidth=5;c.beginPath();c.ellipse(0,0,r*.63,r,0,-Math.PI/2,Math.PI/2);c.stroke();
    const shade=c.createRadialGradient(-r*.36,-r*.48,1,0,0,r*1.18);shade.addColorStop(0,'#ffffff63');shade.addColorStop(.48,'#ffffff00');shade.addColorStop(1,'#07132999');c.fillStyle=shade;c.fillRect(-r,-r,r*2,r*2);c.restore();
    c.strokeStyle='#162237';c.lineWidth=2.5;c.beginPath();c.arc(x,y,r,0,TAU);c.stroke();
   }
  }
  if(sign){
   const start=sign<0?-Math.PI*.18:-Math.PI*.82,end=sign<0?-Math.PI*.85:-Math.PI*.15,col=pitch?colors.go:sign<0?colors.left:colors.right;
   curved(c,x,y,r+13,start,end,sign<0,col);
  }
  if(pitch){label(c,'FRONT',32,80,colors.ink,11);label(c,'YOU',208,80,colors.ink,11)}
 }
 // Fixed logical canvas coordinates make the same card readable on TV and
 // phone. Reduced motion keeps a clear static pose plus the arrows.
 function draw(c,gesture,time=0,reduced=false,success=false){
  if(!gestures.has(gesture))return;
  c.clearRect(0,0,240,150);
  const cycle=reduced?.25:((time%2200)+2200)%2200/2200,p=(1-Math.cos(cycle*TAU))/2;
  if(gesture.startsWith('drive-')){drive(c,gesture,p);return}
  if(gesture==='shoot'||gesture==='shoot-three'||gesture==='toss-three'){const slow=reduced?.25:((time%2600)+2600)%2600/2600;shot(c,slow,gesture==='shoot'?1:3,reduced);if(success)check(c,206,118);return}
  let x=120,y=72,a=0,r=30,blueUp=false,floorY=0,lane=false,alpha=1;
  if(gesture==='hold'){y=72+Math.sin(cycle*TAU)*1.5;}
  else if(gesture==='shake'){x=120+Math.sin(cycle*TAU*3)*22;a=Math.sin(cycle*TAU*3)*.16;}
  else if(gesture==='dribble'){floorY=124;y=50+(124-30-50)*p;}
  else if(gesture==='up'||gesture==='raise'||gesture==='pickup'){y=98-44*p;}
  else if(gesture==='left'||gesture==='right'){a=(gesture==='left'?1:-1)*(.12+p*.48);}
  else if(gesture==='pass'){x=70+100*p;}
  else if(gesture==='cross-left'||gesture==='cross-right')x=120+(gesture.endsWith('left')?-1:1)*38*p;
  else if(gesture==='blue'){const k=reduced?1:cycle<.35?cycle/.35:cycle>.93?(1-cycle)/.07:1;a=-Math.PI/2*(1-k*k*(3-2*k));blueUp=true;} // turn up, then stay blue on top
  else if(gesture==='twist'||gesture==='twist-only'||gesture==='power'){blueUp=true;}
  else if(gesture==='tap-blue'||gesture==='tap-green-up')blueUp=true;
  else if(gesture==='red-floor'){floorY=124;y=60+34*p;a=-Math.PI/2;} // red side up, set on the floor
  else if(gesture==='floor'){floorY=124;y=60+34*p;}
  else if(gesture==='smash'){y=76+(cycle>.42&&cycle<.56?3:0);} // a big hit from above
  else if(gesture==='tilt'){floorY=124;y=94;a=Math.sin(cycle*TAU)*.42;}
  else if(gesture==='roll'||gesture==='steer'){
   lane=true;const aiming=gesture==='steer'&&cycle<.5,q=aiming?0:gesture==='steer'?(cycle-.5)*2:p;
   y=106-58*q;r=28-14*q;a=aiming?Math.sin(cycle*TAU*2)*.38:q*TAU;
  }else if(gesture==='drop'||gesture==='bounce'){
   // Hold still up high, let go, then land on a cushion (drop) or bounce on the floor.
   const rest=gesture==='drop'?88:94,hold=cycle<.34;floorY=gesture==='bounce'?124:0;
   if(hold)y=44;else{const k=(cycle-.34)/.66;
    if(gesture==='drop'){const f=Math.min(1,k/.32);y=44+(rest-44)*f*f;}
    else{const f=Math.min(1,k/.3);if(k<.3)y=44+(rest-44)*f*f;else{const q=(k-.3)/.7,seg=q<.55?[0,.55,26]:q<.85?[.55,.85,11]:[.85,1,4],t=(q-seg[0])/(seg[1]-seg[0]);y=rest-seg[2]*Math.sin(t*Math.PI);}}}
  }else if(gesture==='toss'||gesture==='toss-plain'){
   const k=Math.max(0,Math.min(1,(cycle-.12)/.76));y=98-56*Math.sin(k*Math.PI);a=gesture==='toss-plain'?0:-k*TAU;
  }
  if(lane){line(c,[[46,142],[92,30]],'#b3c9c7',3);line(c,[[194,142],[148,30]],'#b3c9c7',3)}
  if(floorY)floorLine(c,floorY);
  if(gesture==='drop'){c.save();c.fillStyle='#f1d7a8';c.strokeStyle='#c9a46a';c.lineWidth=3;c.beginPath();c.roundRect(64,116,112,20,10);c.fill();c.stroke();c.restore()}
  // contact shadow: a narrow shadow shows lift and release
  const ground=gesture==='drop'?117:floorY||lane?(lane?y+r*.95:floorY+2):126,lift=gesture==='drop'?Math.max(0,(88-y)/60):floorY?Math.max(0,(floorY-r-y)/60):Math.max(0,(98-y)/60);
  shadow(c,x,ground,r*(1-.35*Math.min(1,lift)),.2-.08*Math.min(1,lift));
  if((gesture==='drop'||gesture==='bounce')&&(reduced||cycle<.34)){c.save();c.globalAlpha=.6;c.strokeStyle=colors.go;c.lineWidth=3;c.beginPath();c.arc(x,y,r+9,0,TAU);c.stroke();c.restore()}
  if(gesture==='hold'){c.save();c.globalAlpha=reduced?.7:.35+.35*p;c.strokeStyle=colors.go;c.lineWidth=3;c.beginPath();c.arc(x,y,r+9+(reduced?0:p*3),0,TAU);c.stroke();c.restore()}
  if(gesture==='pass'||gesture.startsWith('cross-')){c.save();for(let i=1;i<4;i++){const gx=x-(gesture==='cross-left'?-1:1)*i*9;c.globalAlpha=.1/i;ball(c,gx,y,a,false,r)}c.restore()}
  ball(c,x,y,a,blueUp,r,alpha);
  if(gesture==='shake'){arrow(c,52,72,-1,0,colors.shake);arrow(c,188,72,1,0,colors.shake);for(const s of [-1,1])line(c,[[120+s*44,58],[120+s*50,58]],colors.shake,3),line(c,[[120+s*46,86],[120+s*52,86]],colors.shake,3)}
  else if(gesture==='dribble'){arrow(c,192,98,0,1,colors.go,reduced||cycle<.5?1:.25);arrow(c,192,46,0,-1,colors.go,reduced||cycle>=.5?1:.25)}
  else if(['up','raise','pickup'].includes(gesture))arrow(c,190,48,0,-1,colors.go);
  else if(gesture==='drop'||gesture==='bounce')arrow(c,190,reduced||cycle<.34?56:80,0,1,colors.go,reduced||cycle<.6?1:.35);
  else if(gesture==='floor'||gesture==='red-floor')arrow(c,190,96,0,1,colors.go);
  else if(gesture==='tilt'){arrow(c,50,94,-1,0,colors.go);arrow(c,190,94,1,0,colors.go)}
  else if(gesture==='left'||gesture==='right'){const s=gesture==='left'?1:-1,col=s>0?colors.left:colors.right;curved(c,x,y,r+12,s>0?-Math.PI*.82:-Math.PI*.18,s>0?-Math.PI*.15:-Math.PI*.85,s<0,col)}
  else if(gesture==='pass')arrow(c,120,26,1,0,colors.go);
  else if(gesture.startsWith('cross-'))arrow(c,gesture.endsWith('left')?40:200,72,gesture.endsWith('left')?-1:1,0,colors.go);
  else if(gesture==='blue')arrow(c,120,24,0,-1,colors.right);
  else if(gesture==='smash'){
   // the hit comes down, then the impact bursts out
   const fall=Math.min(1,cycle/.42),hit=cycle>=.42&&cycle<.8,k=hit?(cycle-.42)/.38:0;
   if(!hit||reduced)arrow(c,120,reduced?20:14+fall*14,0,1,colors.go,reduced?1:.35+.65*fall);
   if(hit||reduced){const kk=reduced?.5:k;c.save();c.globalAlpha=reduced?1:1-kk*.8;c.strokeStyle=colors.go;c.lineCap='round';c.lineWidth=5;
    for(let i=0;i<8;i++){const a=-Math.PI/2+(i-3.5)*.42,r0=r+8+kk*10,r1=r+20+kk*16;c.beginPath();c.moveTo(x+Math.cos(a)*r0,y+Math.sin(a)*r0);c.lineTo(x+Math.cos(a)*r1,y+Math.sin(a)*r1);c.stroke()}
    c.restore()}
  }
  else if(gesture==='roll'||gesture==='steer'){if(gesture==='steer'&&(reduced||cycle<.5)){arrow(c,56,40,-1,0,colors.go);arrow(c,184,40,1,0,colors.go)}else arrow(c,192,56,0,-1,colors.go)}
  else if(gesture==='toss'||gesture==='toss-plain'){arrow(c,192,48,0,-1,colors.toss);if(gesture==='toss')curved(c,x,y,r+11,-.2*Math.PI,-.8*Math.PI,true,colors.toss)}
  else if(gesture==='twist'||gesture==='twist-only'||gesture==='power'){
   twistCue(c,x,y,r,reduced?0:Math.sin(cycle*TAU));
  }
  // Blue side steps left, red side steps right: tap one side, then the other.
  if(gesture==='tap-sides'){const left=reduced||cycle<.5;arrow(c,left?52:188,72,left?-1:1,0,left?colors.right:colors.left);ring(c,x+(left?-1:1)*r*.55,y,cycle*2%1,left?colors.right:colors.left,reduced)}
  const tap={'tap-blue':[x,y-r*.55,colors.right],'tap-red':[x+r*.55,y,colors.left],'tap-side-blue':[x-r*.55,y,colors.right],'tap-green':[x,y,colors.go],'tap-green-up':[x,y,colors.go],twist:[x,y,colors.go],power:[x,y,colors.go]}[gesture];
  if(tap&&(!['twist','power'].includes(gesture)||reduced||cycle>.68))ring(c,tap[0],tap[1],cycle*1.5%1,tap[2],reduced);
  if(success||gesture==='success')check(c,200,36);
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
  // draw is shared so other cards (the move card) paint the same art.
  return {show,hide,draw,gestures}
 }
 return {create,draw,gestures};
});

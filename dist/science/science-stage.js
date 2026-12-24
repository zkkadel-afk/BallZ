/* Science Lab stage: an animated picture of each experiment. A finished trial
   replays in slow motion with a strobe trail (one ghost ball every 1/20 s),
   the way physics photos show a ball speeding up. Paths come from the trial's
   own timing; the lab labels which numbers are calculated. Pure canvas, no
   assets. */
(function(root,factory){
 const api=factory();
 if(typeof module==='object'&&module.exports)module.exports=api;
 else root.BallZScienceStage=api;
})(typeof globalThis!=='undefined'?globalThis:this,function(){
 'use strict';
 const G=9.81,TAU=Math.PI*2,STROBE=.05;
 const font='system-ui, -apple-system, Segoe UI, sans-serif';
 const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
 // Sample a (time, value) trace at time t by linear interpolation.
 function at(time,values,t){
  if(!time?.length)return 0;
  if(t<=time[0])return values[0]??0;
  const n=time.length-1;if(t>=time[n])return values[n]??0;
  let lo=0,hi=n;while(hi-lo>1){const m=(lo+hi)>>1;if(time[m]<=t)lo=m;else hi=m;}
  const a=values[lo]??0,b=values[hi]??a,k=(t-time[lo])/((time[hi]-time[lo])||1);return a+(b-a)*k;
 }
 // Ball2: red and blue halves with the green band, lit from the top left.
 function ball(ctx,x,y,r,spin=0,alpha=1){
  ctx.save();ctx.globalAlpha=alpha;ctx.translate(x,y);
  ctx.beginPath();ctx.arc(0,0,r,0,TAU);ctx.clip();
  ctx.rotate(spin);
  ctx.fillStyle='#e8404f';ctx.fillRect(-r,-r,2*r,r);
  ctx.fillStyle='#3f6cff';ctx.fillRect(-r,0,2*r,r);
  ctx.fillStyle='#b9fa66';ctx.fillRect(-r,-r*.13,2*r,r*.26);
  ctx.rotate(-spin);
  const g=ctx.createRadialGradient(-r*.4,-r*.45,r*.1,0,0,r*1.05);
  g.addColorStop(0,'rgba(255,255,255,.55)');g.addColorStop(.35,'rgba(255,255,255,.08)');g.addColorStop(1,'rgba(0,0,0,.45)');
  ctx.fillStyle=g;ctx.fillRect(-r,-r,2*r,2*r);
  ctx.restore();
  if(alpha>=.99){ctx.save();ctx.strokeStyle='rgba(0,0,0,.35)';ctx.lineWidth=1;ctx.beginPath();ctx.arc(x,y,r,0,TAU);ctx.stroke();ctx.restore();}
 }
 function backdrop(ctx,w,h){
  const g=ctx.createLinearGradient(0,0,0,h);g.addColorStop(0,'#0d1a1f');g.addColorStop(1,'#07100f');
  ctx.fillStyle=g;ctx.fillRect(0,0,w,h);
  const glow=ctx.createRadialGradient(w*.5,h*.95,10,w*.5,h*.95,w*.6);glow.addColorStop(0,'rgba(185,250,102,.12)');glow.addColorStop(1,'rgba(185,250,102,0)');
  ctx.fillStyle=glow;ctx.fillRect(0,0,w,h);
 }
 function floor(ctx,w,y){
  ctx.strokeStyle='rgba(185,250,102,.7)';ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(18,y+.5);ctx.lineTo(w-18,y+.5);ctx.stroke();
  ctx.fillStyle='rgba(185,250,102,.06)';ctx.fillRect(18,y+1,w-36,10);
 }
 function tag(ctx,x,y,text,{color='#eef5ef',bg='rgba(10,20,22,.78)',align='left',size=12}={}){
  ctx.font='800 '+size+'px '+font;const w=ctx.measureText(text).width+14,h=size+10;
  const x0=align==='center'?x-w/2:align==='right'?x-w:x;
  ctx.fillStyle=bg;ctx.beginPath();if(ctx.roundRect)ctx.roundRect(x0,y-h/2,w,h,8);else ctx.rect(x0,y-h/2,w,h);ctx.fill();
  ctx.fillStyle=color;ctx.textAlign='left';ctx.textBaseline='middle';ctx.fillText(text,x0+7,y+.5);
 }
 // A height ruler down the left side, in centimetres.
 function ruler(ctx,x,top,bottom,metres){
  const steps=metres>1.5?50:metres>.6?20:metres>.25?10:5,cm=metres*100;
  ctx.strokeStyle='rgba(255,255,255,.28)';ctx.lineWidth=1;ctx.beginPath();ctx.moveTo(x+.5,top);ctx.lineTo(x+.5,bottom);ctx.stroke();
  ctx.font='700 10px '+font;ctx.fillStyle='rgba(220,235,226,.7)';ctx.textAlign='right';ctx.textBaseline='middle';
  for(let c=0;c<=cm+.01;c+=steps){const y=bottom-(c/cm)*(bottom-top);ctx.beginPath();ctx.moveTo(x-6,y+.5);ctx.lineTo(x+.5,y+.5);ctx.stroke();ctx.fillText(c+' cm',x-9,y);}
 }

 function create(canvas){
  let scene={kind:'idle'},playAt=0,slow=.5,live=null,spinAngle=0,swingAngle=0,lastNow=0,ticks=new Set();
  const out={
   // kind: drop | bounce | throw | spin | swing; trial: a finished result or null.
   show(kind,trial=null,{replay=true}={}){scene={kind,trial};playAt=replay?performance.now():-1e9;ticks=new Set();swingAngle=0;},
   replay(){playAt=performance.now();ticks=new Set();},
   setLive(fn){live=fn;},
   set slow(v){slow=v;},get slow(){return slow;},
   onTick:null,
   get playing(){const d=duration();return d>0&&(performance.now()-playAt)/1000*slow<d+.6;}
  };
  function duration(){
   const t=scene.trial;if(!t)return 0;
   if(scene.kind==='drop')return t.fallTime;
   if(scene.kind==='throw')return t.hangtime;
   if(scene.kind==='bounce'){const b=t.bounces?.at(-1);return b?b.start+b.airtime:t.fallTime;}
   if(scene.kind==='spin'||scene.kind==='swing')return t.trace?.time?.at(-1)||0;
   return 0;
  }
  function size(){
   const dpr=Math.min(2,(typeof devicePixelRatio==='number'&&devicePixelRatio)||1);
   const w=Math.max(200,canvas.clientWidth||600),h=Math.max(160,canvas.clientHeight||260);
   if(canvas.width!==Math.round(w*dpr)||canvas.height!==Math.round(h*dpr)){canvas.width=Math.round(w*dpr);canvas.height=Math.round(h*dpr);}
   const ctx=canvas.getContext('2d');ctx.setTransform(dpr,0,0,dpr,0,0);return {ctx,w,h};
  }
  function tick(key){if(ticks.has(key))return;ticks.add(key);try{out.onTick?.(key);}catch{}}
  function draw(now=performance.now()){
   if(!canvas.isConnected||!canvas.clientWidth)return;
   const {ctx,w,h}=size(),dt=Math.min(.1,(now-(lastNow||now))/1000);lastNow=now;
   backdrop(ctx,w,h);
   const L=live?.()||{},trial=scene.trial,elapsed=(now-playAt)/1000*slow;
   const kind=scene.kind;
   if(kind==='drop'||kind==='bounce'||kind==='throw')drawVertical(ctx,w,h,kind,trial,elapsed,L);
   else if(kind==='spin')drawSpin(ctx,w,h,trial,elapsed,L,dt);
   else if(kind==='swing')drawSwing(ctx,w,h,trial,elapsed,L,dt);
  }
  out.draw=draw;

  function drawVertical(ctx,w,h,kind,trial,elapsed,L){
   // Keep the floor above the Replay buttons that sit on the stage's bottom edge.
  const top=34,bottom=h-62,r=clamp(h*.055,9,18);
   const dropH=trial?(trial.dropHeight??trial.height):0;
   const maxH=trial?Math.max(.2,kind==='throw'?trial.height:dropH||1)*1.12:(kind==='throw'?.8:1);
   const yOf=m=>bottom-r-(m/maxH)*(bottom-top-r);
   floor(ctx,w,bottom);ruler(ctx,62,yOf(maxH),bottom-r,maxH);
   const bx=kind==='bounce'?null:w*.55;
   if(!trial){
    // Waiting: the ball rests at the start, ready for a real or sample run.
    const bob=Math.sin(performance.now()/500)*3,startM=kind==='throw'?0:maxH*.88;
    const falling=L.falling,fy=falling?yOf(Math.max(0,startM-.5*G*(L.fallFor||0)**2)):yOf(startM)+(kind==='throw'?0:bob);
    if(kind==='throw'&&!falling){ctx.fillStyle='rgba(255,255,255,.16)';ctx.beginPath();ctx.ellipse(w*.55,yOf(0)+r*1.1,r*1.8,r*.6,0,0,TAU);ctx.fill();}
    ball(ctx,w*.55,fy,r,0);
    tag(ctx,w-20,24,L.label||'Ready',{align:'right',color:L.falling?'#ffd166':'#b9fa66'});
    return;
   }
   const T=duration(),t=clamp(elapsed,0,T),done=elapsed>=T;
   const pos=s=>{
    if(kind==='drop')return {x:bx,m:Math.max(0,dropH-.5*G*s*s)};
    if(kind==='throw'){const v0=trial.launchSpeed;return {x:bx,m:Math.max(0,v0*s-.5*G*s*s)};}
    // Bounce drifts right a little each hop so the trail reads like a photo.
    const span=(w-150)/Math.max(.5,T);return {x:100+s*span,m:Math.max(0,at(trial.trace.time,trial.trace.height,s))};
   };
   // Strobe trail
   for(let s=0;s<=t+1e-9;s+=STROBE){const p=pos(s);ball(ctx,p.x,yOf(p.m),r*.92,0,.18+.12*(s/T));}
   // Markers
   if(kind==='drop'){
    tag(ctx,bx+r+12,yOf(dropH),fmtCm(dropH)+' drop',{color:'#ffd166'});
    if(done)tag(ctx,bx+r+12,yOf(0)-r,'landed at '+trial.landingSpeed.toFixed(2)+' m/s',{color:'#67d9ff'});
   }else if(kind==='throw'){
    const pk=yOf(trial.height);ctx.setLineDash([4,5]);ctx.strokeStyle='rgba(255,209,102,.6)';ctx.beginPath();ctx.moveTo(80,pk);ctx.lineTo(w-20,pk);ctx.stroke();ctx.setLineDash([]);
    if(t>=T/2)tag(ctx,bx+r+12,pk,'top: '+fmtCm(trial.height),{color:'#ffd166'});
    tag(ctx,bx+r+12,yOf(0)-r,'left your hand at '+trial.launchSpeed.toFixed(2)+' m/s',{color:'#67d9ff'});
   }else{
    trial.bounces.forEach((b,i)=>{
     if(t<b.start)return;
     const p=pos(b.start+b.airtime/2);if(t>=b.start+b.airtime/2&&i<5)tag(ctx,p.x,yOf(b.height)-r-14,fmtCm(b.height)+' · kept '+Math.round(b.kept*100)+'%',{align:'center',size:11,color:'#ffd166'});
     tick('b'+i);
    });
    if(t>=trial.fallTime)tick('land');
   }
   if(kind==='drop'&&done)tick('land');
   if(kind==='throw'&&done)tick('catch');
   const p=pos(t);ball(ctx,p.x,yOf(p.m),r,elapsed*3);
   tag(ctx,w-20,24,(done?'':'slow motion · ')+'t = '+t.toFixed(2)+' s',{align:'right',color:done?'#b9fa66':'#eef5ef'});
   if(kind==='bounce')energyBars(ctx,w,h,trial,t);
  }
  function energyBars(ctx,w,h,trial,t){
   const list=[{kept:1,label:'drop'},...trial.bounces.slice(0,8).map((b,i)=>({kept:b.height/trial.dropHeight,label:String(i+1),start:b.start}))];
   const bw=16,gap=6,x0=w-20-list.length*(bw+gap),y0=48,bh=56;
   ctx.font='700 9px '+font;ctx.textAlign='center';ctx.textBaseline='top';
   list.forEach((e,i)=>{const x=x0+i*(bw+gap),filled=e.start===undefined||t>=e.start;ctx.fillStyle='rgba(255,255,255,.07)';ctx.fillRect(x,y0,bw,bh);
    if(filled){ctx.fillStyle=i?'#ffd166':'#b9fa66';const hh=bh*clamp(e.kept,0,1);ctx.fillRect(x,y0+bh-hh,bw,hh);}
    ctx.fillStyle='rgba(220,235,226,.7)';ctx.fillText(e.label,x+bw/2,y0+bh+3);});
   ctx.textAlign='right';ctx.fillStyle='rgba(220,235,226,.8)';ctx.font='800 10px '+font;ctx.fillText('ENERGY LEFT',w-20,y0-12);
  }
  function drawSpin(ctx,w,h,trial,elapsed,L,dt){
   const rpm=trial?(elapsed<=duration()?at(trial.trace.time,trial.trace.rpm,elapsed):0):(L.rpm||0);
   // Shown up to 240 RPM so the band stays readable; faster spins blur.
   const visual=Math.min(rpm,240);spinAngle+=visual/60*TAU*dt*(trial?slow:1);
   const r=Math.min(h*.34,w*.18),cx=w*.34,cy=h*.52;
   ctx.fillStyle='rgba(255,255,255,.1)';ctx.beginPath();ctx.ellipse(cx,cy+r*1.12,r*1.1,r*.18,0,0,TAU);ctx.fill();
   ball(ctx,cx,cy,r,spinAngle);
   if(rpm>240){ctx.strokeStyle='rgba(199,146,255,.35)';ctx.lineWidth=6;ctx.beginPath();ctx.arc(cx,cy,r+8,0,TAU);ctx.stroke();}
   // Dial
   const dx=w*.74,dy=h*.6,dr=Math.min(h*.36,w*.2),max=800,a0=Math.PI*.8,a1=Math.PI*2.2,frac=clamp(rpm/max,0,1);
   ctx.lineCap='round';ctx.lineWidth=12;ctx.strokeStyle='rgba(255,255,255,.08)';ctx.beginPath();ctx.arc(dx,dy,dr,a0,a1);ctx.stroke();
   const grad=ctx.createLinearGradient(dx-dr,dy,dx+dr,dy);grad.addColorStop(0,'#67d9ff');grad.addColorStop(.6,'#c792ff');grad.addColorStop(1,'#ff6fae');
   ctx.strokeStyle=grad;ctx.beginPath();ctx.arc(dx,dy,dr,a0,a0+(a1-a0)*frac);ctx.stroke();ctx.lineCap='butt';
   ctx.fillStyle='#eef5ef';ctx.font='900 '+Math.round(dr*.42)+'px '+font;ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillText(String(Math.round(rpm)),dx,dy-4);
   ctx.fillStyle='rgba(220,235,226,.75)';ctx.font='800 12px '+font;ctx.fillText('RPM',dx,dy+dr*.32);
   ctx.font='700 10px '+font;ctx.fillText('0',dx+Math.cos(a0)*dr,dy+Math.sin(a0)*dr+16);ctx.fillText(String(max),dx+Math.cos(a1)*dr,dy+Math.sin(a1)*dr+16);
   tag(ctx,w-20,24,trial?(elapsed<=duration()?'replay · t = '+elapsed.toFixed(1)+' s':'Trial '+trial.n):(L.label||'Ready'),{align:'right',color:'#b9fa66'});
  }
  function drawSwing(ctx,w,h,trial,elapsed,L,dt){
   let omega;
   if(trial){omega=elapsed<=duration()?at(trial.trace.time,trial.trace.omega||[],elapsed):0;swingAngle+=omega*dt*slow;}
   else{omega=L.omega||0;swingAngle+=omega*dt;}
   // A gentle pull back to centre keeps gyro drift from tilting the picture.
   swingAngle*=1-Math.min(1,dt*.35);
   const length=(trial?.length||L.length||.6),px=w*.5,py=26,len=Math.min(h-70,w*.6)*clamp(length/1.2,.45,1),r=clamp(h*.06,10,18);
   const bx=px+Math.sin(swingAngle)*len,by=py+Math.cos(swingAngle)*len;
   ctx.strokeStyle='rgba(255,255,255,.12)';ctx.lineWidth=1.5;ctx.setLineDash([3,6]);ctx.beginPath();ctx.arc(px,py,len,Math.PI*.25,Math.PI*.75);ctx.stroke();ctx.setLineDash([]);
   ctx.fillStyle='rgba(255,255,255,.4)';ctx.fillRect(px-40,py-6,80,4);
   ctx.strokeStyle='rgba(238,245,239,.85)';ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(px,py-2);ctx.lineTo(bx,by);ctx.stroke();
   ball(ctx,bx,by,r,swingAngle);
   const speed=Math.abs(omega)*length;
   tag(ctx,20,24,(length*100).toFixed(0)+' cm string',{color:'#a9b8b0'});
   tag(ctx,w-20,24,speed.toFixed(2)+' m/s',{align:'right',color:'#5ef2c2'});
  }
  function fmtCm(m){return Math.round(m*100)+' cm';}
  return out;
 }
 return {create,at};
});

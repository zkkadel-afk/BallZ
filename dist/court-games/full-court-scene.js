/* Original, non-interactive presentation for Full Court. The rules and input
   stay in the match model; the coach draws the real Ball2 pose, not a fake
   sensor orientation. No external media or network resources. */
(function(root,factory){const api=factory(root);if(typeof module==='object'&&module.exports)module.exports=api;else root.BallZFullCourtScene=api})(globalThis,function(root){
'use strict';
const Perfect=root.BallZPerfectBasket||(typeof require==='function'?require('./perfect-feedback.js'):null);
const Camera=root.BallZFullCourtCamera||(typeof require==='function'?require('./full-court-camera.js'):null);
const TAU=Math.PI*2,clamp=(v,a,b)=>Math.max(a,Math.min(b,v)),mix=(a,b,t)=>a+(b-a)*t;
const ease=t=>1-(1-clamp(t,0,1))**3;
function disk(c,x,y,r,color){if(r<=0)return;c.beginPath();c.arc(x,y,r,0,TAU);c.fillStyle=color;c.fill()}
function ellipse(c,x,y,rx,ry,color){c.beginPath();c.ellipse(x,y,Math.max(.1,rx),Math.max(.1,ry),0,0,TAU);c.fillStyle=color;c.fill()}
function line(c,x,y,x1,y1,color,width=2){c.strokeStyle=color;c.lineWidth=width;c.lineCap='round';c.beginPath();c.moveTo(x,y);c.lineTo(x1,y1);c.stroke()}
function round(c,x,y,w,h,r,fill,stroke){c.beginPath();c.roundRect(x,y,w,h,r);c.fillStyle=fill;c.fill();if(stroke){c.strokeStyle=stroke;c.lineWidth=1.5;c.stroke()}}
function glow(c,x,y,r,color){const g=c.createRadialGradient(x,y,0,x,y,r);g.addColorStop(0,color);g.addColorStop(1,'transparent');c.fillStyle=g;c.fillRect(x-r,y-r,2*r,2*r)}
function arrow(c,x,y,dx,dy,size,color,alpha=1){let ang=Math.atan2(dy,dx);c.save();c.translate(x,y);c.rotate(ang);c.globalAlpha=alpha;line(c,-size*.65,0,size*.48,0,color,size*.23);c.beginPath();c.moveTo(size*.03,-size*.43);c.lineTo(size*.55,0);c.lineTo(size*.03,size*.43);c.strokeStyle=color;c.lineWidth=size*.2;c.lineJoin='round';c.lineCap='round';c.stroke();c.restore()}
function star(c,x,y,r,color){c.beginPath();for(let i=0;i<10;i++){const a=-Math.PI/2+i*Math.PI/5,rr=i%2?r*.46:r;const px=x+Math.cos(a)*rr,py=y+Math.sin(a)*rr;i?c.lineTo(px,py):c.moveTo(px,py)}c.closePath();c.fillStyle=color;c.fill()}
function fit(canvas){const w=Math.max(1,canvas.clientWidth),h=Math.max(1,canvas.clientHeight),dp=Math.min(1.6,Math.max(1,root.devicePixelRatio||1));if(canvas.width!==Math.round(w*dp)||canvas.height!==Math.round(h*dp)){canvas.width=Math.round(w*dp);canvas.height=Math.round(h*dp)}const c=canvas.getContext('2d');c.setTransform(dp,0,0,dp,0,0);return {c,w,h,dp}}
function courtGeometry(w,h){
 // Court retains its portrait basketball orientation without swallowing a TV
 // screen. Near side slightly wider for depth; margins reserve both hoops.
 const ch=Math.min(h*.86,w*1.27),cw=Math.min(w*.79,ch*.99),x=w/2,y=(h-ch)/2+ch*.025;
 const point=(u,v)=>[x+u*cw*.40*(.82+.24*v),y+v*ch];
 return {w,h,ch,cw,x,y,point};
}
function drawBackground(c,g){
 const {w,h,cw,ch,x,y,point}=g;const bg=c.createLinearGradient(0,0,0,h);bg.addColorStop(0,'#10293e');bg.addColorStop(.5,'#091d2d');bg.addColorStop(1,'#07141f');c.fillStyle=bg;c.fillRect(0,0,w,h);
 glow(c,x,h*.35,w*.52,'#4c82be33');
 // Stands and arena lights. Deterministic, cached, no per-frame clutter.
 for(let side of [-1,1]){
  const margin=Math.max(10,(w-cw)/2),stand=Math.max(12,margin*.75),start=x+side*cw*.51,head=Math.max(2,Math.min(5.5,stand*.065));
  round(c,side<0?start-stand:start,y+ch*.045,stand,ch*.87,7,'#142b3e','#35536a');
  for(let row=0;row<4;row++){const xx=start+side*(stand*(row+.52)/4);line(c,xx,y+ch*.08,xx,y+ch*.88,'#45627b55',2);
   for(let k=0;k<19;k++){const yy=y+ch*.105+k*ch*.041+(row%2)*ch*.015;if(yy>y+ch*.89)continue;const hue=['#356b96','#bc7953','#7c9fbb','#5471a0','#b1c5cd','#9b5359'][(k*7+row*3)%6];ellipse(c,xx,yy+head*.9,head*1.13,head*1.05,hue);disk(c,xx,yy-head*.45,head*.68,['#ad7e60','#eac39d','#715245','#b58b79'][(k+row)%4]);}
  }
  line(c,start,y+ch*.055,start,y+ch*.89,'#a3bcd278',2);

 }
 const corners=[point(-1.23,0),point(1.23,0),point(1.23,1),point(-1.23,1)];
 c.save();c.beginPath();corners.forEach(([xx,yy],i)=>i?c.lineTo(xx,yy):c.moveTo(xx,yy));c.closePath();c.shadowColor='#000b';c.shadowBlur=28;c.fillStyle='#bb824a';c.fill();c.shadowBlur=0;c.clip();
 const wood=c.createLinearGradient(0,y,0,y+ch);wood.addColorStop(0,'#b97c3e');wood.addColorStop(.45,'#dfb37c');wood.addColorStop(1,'#c38b52');c.fillStyle=wood;c.fillRect(x-cw,y,cw*2,ch);
 for(let row=0;row<34;row++){const vv=row/34,pp=point(-1.3,vv);for(let col=0;col<12;col++){const v0=-1.32+col*.24+(row%2?.12:0),a=point(v0,vv),b=point(v0+.24,vv);c.fillStyle=['#ffffff11','#6b331715','#ffe3ba16','#623a1310'][(row*17+col*7)%4];c.fillRect(a[0],a[1],b[0]-a[0]+1,ch/34+.6);line(c,a[0],a[1],b[0],b[1],'#72501f13',.7);line(c,a[0],a[1],a[0],a[1]+ch/34,'#73451c18',.8)}}
 for(const end of [0,1]){
  const sg=end===0?1:-1,a=point(-.40,end),b=point(.40,end+sg*.20);c.fillStyle='#327ea24a';c.fillRect(a[0],Math.min(a[1],b[1]),b[0]-a[0],Math.abs(b[1]-a[1]));
  const p=point(0,end+sg*.20);c.strokeStyle='#fff0d4bd';c.lineWidth=2;c.beginPath();c.ellipse(p[0],p[1],cw*.15,ch*.075,0,0,TAU);c.stroke();const base=point(0,end);c.beginPath();c.ellipse(base[0],base[1],cw*.34,ch*.24,0,end===0?0:Math.PI,end===0?Math.PI:TAU);c.stroke();line(c,...point(-.4,end+sg*.20),...point(.4,end+sg*.20),'#fff0d4bd',2);
 }
 line(c,...point(-1.23,.5),...point(1.23,.5),'#fff5dfd4',2);const center=point(0,.5);c.strokeStyle='#fff5dfd4';c.lineWidth=2;c.beginPath();c.ellipse(center[0],center[1],cw*.16,ch*.08,0,0,TAU);c.stroke();
 c.save();c.translate(center[0],center[1]);c.globalAlpha=.13;c.fillStyle='#1c4660';c.font='900 '+Math.max(24,cw*.12)+'px system-ui';c.textAlign='center';c.textBaseline='middle';c.fillText('Z',0,0);c.restore();
 c.restore();c.strokeStyle='#fff3d9e6';c.lineWidth=2.2;c.beginPath();corners.forEach(([xx,yy],i)=>i?c.lineTo(xx,yy):c.moveTo(xx,yy));c.closePath();c.stroke();
 // Both baskets are visible, including the backboard and a short net.
 for(const end of [0,1])hoop(c,g,end,false);
}
function hoop(c,g,end,lit,perfect=false){const {cw,ch,point}=g,sign=end===0?1:-1,[x,y]=point(0,end),r=Math.max(9,cw*.039),hy=y+sign*ch*.043; if(lit)glow(c,x,hy,r*4,'#c9ff7590');
 line(c,x-cw*.10,y-sign*6,x+cw*.10,y-sign*6,'#162e46',8);line(c,x-cw*.10,y-sign*8,x+cw*.10,y-sign*8,'#e5f3fb',3.5);
 c.strokeStyle='#ffd3a8';c.lineWidth=1;for(let k=0;k<6;k++){const a=k*Math.PI/3,x0=x+Math.cos(a)*r,yy=hy+Math.sin(a)*r*.48;line(c,x0,yy,x+Math.cos(a)*r*.52,hy+sign*r*.95,perfect?'#b4ff9a':'#ffffffb8',1)}
 c.beginPath();c.ellipse(x,hy,r,r*.49,0,0,TAU);c.fillStyle='#21192a69';c.fill();c.strokeStyle=lit?'#edff9c':'#ff7640';c.lineWidth=Math.max(2,r*.22);c.stroke();
 return [x,hy];
}
function target(c,g,lane,v,tol,lit,defense,t){
 const {point,cw,ch}=g,[x,y]=point(lane,v);const rx=cw*.40*tol*(.82+.24*v),ry=ch*.075;
 c.save();c.shadowColor=lit?'#c5ff70':'#4cd2a9';c.shadowBlur=lit?20:11;const grad=c.createLinearGradient(x,y-ry,x,y+ry);grad.addColorStop(0,lit?'#d4ff9168':'#4adfaf3d');grad.addColorStop(1,'#2fb68c38');round(c,x-rx,y-ry,rx*2,ry*2,Math.min(14,ry),grad,lit?'#f0ffb0':'#90fbd2');c.restore();
 if(defense){const r=Math.min(ry*.58,rx*.4);c.beginPath();c.moveTo(x,y-r);c.lineTo(x+r*.80,y-r*.45);c.lineTo(x+r*.65,y+r*.42);c.quadraticCurveTo(x,y+r*.96,x-r*.65,y+r*.42);c.lineTo(x-r*.8,y-r*.45);c.closePath();c.fillStyle='#103c43ba';c.fill();c.strokeStyle='#d6ffbe';c.lineWidth=2;c.stroke()}
 else if(!lit)arrow(c,x,y,0,-1,Math.min(ry*.8,rx*.7),'#d9ffb0',.95);
 return [x,y];
}
function player(c,x,y,r,team,step,celebrate,action='idle',bounce=0){
 // Hand-drawn friendly original character: not a ball-shaped marker.
 const blue=team==='you',shirt=blue?'#1a96e2':'#f24a61',trim=blue?'#c7f5ff':'#ffd7c3',skin=blue?'#a97753':'#e1ac7d',hair=blue?'#2b2422':'#634027';
 const hop=celebrate?Math.max(0,Math.sin(step*TAU))*r*.35:action==='shoot'?r*.20:0,yy=y-hop;
 ellipse(c,x,y+r*.33,r*.90,r*.30,'#07141f65');
 c.save();c.translate(x,yy);
 const stride=celebrate?0:Math.sin(step*TAU)*r*.13;
 line(c,-r*.25,r*.16,-r*.31,r*.63+stride,'#23384d',r*.25);line(c,r*.25,r*.16,r*.31,r*.63-stride,'#23384d',r*.25);
 ellipse(c,-r*.31,r*.69+stride,r*.24,r*.13,'#eaf5ff');ellipse(c,r*.31,r*.69-stride,r*.24,r*.13,'#eaf5ff');
 const arm=celebrate?-r*.57:action==='shoot'?-r*.98:action==='defend'?-r*.22:r*.06;
 const drib=action==='dribble'?bounce*r*.48:0;
 line(c,-r*.48,-r*.14,-r*.79,arm,skin,r*.21);line(c,r*.48,-r*.14,action==='shoot'?r*.34:r*.78,arm+drib,skin,r*.21);
 if(action==='shoot'){disk(c,r*.34,arm,r*.12,skin);line(c,r*.34,arm,r*.51,arm-r*.18,skin,r*.14)}

 const j=c.createLinearGradient(0,-r*.4,0,r*.36);j.addColorStop(0,shirt);j.addColorStop(1,blue?'#0865a9':'#ae2648');round(c,-r*.51,-r*.34,r*1.02,r*.76,r*.18,j,trim);
 c.font='900 '+r*.46+'px system-ui';c.textAlign='center';c.textBaseline='middle';c.fillStyle='#fff';c.fillText(blue?'Z':'R',0,.06*r);
 disk(c,0,-r*.62,r*.47,skin);c.beginPath();c.arc(0,-r*.68,r*.47,Math.PI,TAU);c.fillStyle=hair;c.fill();disk(c,-r*.145,-r*.60,r*.047,'#152333');disk(c,r*.145,-r*.60,r*.047,'#152333');
 c.strokeStyle='#522f29';c.lineWidth=Math.max(1,r*.035);c.beginPath();c.arc(0,-r*.50,r*.12,0,Math.PI);c.stroke();
 c.restore();
 if(blue){c.beginPath();c.moveTo(x,y+r*1.05);c.lineTo(x-r*.16,y+r*.88);c.lineTo(x+r*.16,y+r*.88);c.closePath();c.fillStyle='#d2f6ff';c.fill()}
}
function drawBall(c,x,y,r,axis,ground=y+r*.65){const height=Math.abs(ground-y);ellipse(c,x+2,ground,r*.85*(1+Math.min(.5,height/(r*5))),r*.25,'#0005');if(!root.BallZBallSkins?.drawAxis?.(c,x,y,r,axis,'hoop','full-court-scene'))root.BallZLivingBall?.draw?.(c,x,y,r,axis)}
class Scene{
 constructor(canvas,coach){this.canvas=canvas;this.coach=coach;this.camera=Camera?new Camera.CameraScene():null;this.cache=null;this.origin=null;this.last=null;this.lastV=null;this.lastRival=null;this.lastRivalV=null;this.media=root.matchMedia?.('(prefers-reduced-motion: reduce)')}
 reset(){this.camera?.reset();this.last=this.lastV=this.lastRival=this.lastRivalV=this.origin=null}
 background(c,g,dp){
  const {w,h}=g,key=w+':'+h+':'+dp;if(this.cache?.key!==key){const off=root.document.createElement('canvas');off.width=Math.round(w*dp);off.height=Math.round(h*dp);const cx=off.getContext('2d');cx.setTransform(dp,0,0,dp,0,0);drawBackground(cx,g);this.cache={key,off}}c.drawImage(this.cache.off,0,0,w,h)
 }
 draw(m,{t=0,dt=0,feedback=0,dribbles=0,pulse=0,axis=[1,0,0],physical=false,settling=false,gesture='dribble',dribbleStage='ready',liveOffset=0,shotStage='ready',dribbleBounce,shotLift=0,showPassHint=true,reducedMotion=false}={}){
  const noMotion=reducedMotion||this.media?.matches||root.document?.querySelector?.('#bzConsole')?.classList.contains('bz-reduce'),{c,w,h,dp}=fit(this.canvas);if(w<4||h<4)return;
  if(this.camera){
   const bounds=this.canvas.getBoundingClientRect?.(),panel=this.coach?.parentElement?.getBoundingClientRect?.(),coachBounds=bounds&&panel?{left:panel.left-bounds.left,top:panel.top-bounds.top,right:panel.right-bounds.left,bottom:panel.bottom-bounds.top}:null;
   this.camera.draw(c,w,h,dp,m,{t,dt,feedback,dribbles,pulse,axis,physical,liveOffset,shotStage,dribbleBounce,shotLift,noMotion,coachBounds,showPassHint});
   if(this.coach&&!this.coach.parentElement?.dataset.bzCoaching)this.drawCoach(gesture,axis,{t,physical,settling:settling&&gesture==='hold',noMotion,pulse,feedback,dribbleStage,liveOffset,shotStage});
   return
  }
  // The previous bird's-eye renderer remains an offline fallback if the
  // perspective asset fails to load; it never changes the match model.
  const g=courtGeometry(w,h);const {cw,ch}=g;this.background(c,g,dp);const end=m.attackEnd||0,dir=end===0?-1:1,point=(lane,v)=>g.point(lane,end===0?v:1-v),playG={...g,point};
  const defense=['defend','stop','opponent'].includes(m.phase),progress=m.hasRoom&&m.phase==='drive'?m.driveFraction:clamp(dribbles/m.driveGoal,0,1),driveV=m.dynamicTeam?m.playerDepth:mix(m.driveStart,m.driveEnd,progress);
  const fdef=m.defenseLimit===Infinity?clamp(m.elapsed/4.0,0,1):clamp(m.elapsed/Math.min(m.defenseLimit,4.6),0,1);
  const retreat=m.motionPlay?ease(m.elapsed/.95):1;
  let youV=defense?mix(m.driveEnd,.73,retreat):driveV,rivalV=defense?(m.liveCourt?m.rivalDepth:mix(.17,.61,ease(fdef))):m.liveCourt?Math.max(.10,driveV-.14):.24;
  if(m.phase==='stop')youV=.73;
  const rivalLane=m.liveCourt?m.rivalLane:defense?m.target:Math.abs(m.target)>.20?-m.target:.66;
  const smoothing=noMotion?1:1-Math.exp(-dt/.10),lane=this.last===null?m.lane:mix(this.last,m.lane,smoothing);this.last=lane;
  this.lastV=this.lastV===null?youV:mix(this.lastV,youV,smoothing);this.lastRival=this.lastRival===null?rivalLane:mix(this.lastRival,rivalLane,smoothing);this.lastRivalV=this.lastRivalV===null?rivalV:mix(this.lastRivalV,rivalV,smoothing);
  const [ux,uy]=point(lane,this.lastV),[rx,ry]=point(this.lastRival,this.lastRivalV);
  const r=Math.max(11,Math.min(cw*.068,ch*.078));const aim=m.canShoot()&&(!m.skillShots||m.aimOnTarget);
  if(m.phase==='drive'){
   // Light the basket we are attacking, including the second-half reversal.
   const goal=point(0,.045);glow(c,goal[0],goal[1],r*1.7,'#c2ff6088');
   const from=point(lane,youV-r/ch*.75),to=point(lane,Math.max(.20,youV-.18));line(c,...from,...to,'#efffc78c',r*.15);arrow(c,to[0],to[1],0,dir,r*.63,'#d8ff9c');
  }else if(m.phase==='shoot'){target(c,playG,m.target,m.dynamicTeam?m.playerDepth:m.driveEnd,m.shootTolerance,aim,false,t);if(!aim){arrow(c,ux,uy-r*1.4,m.target>lane?1:-1,0,r*.83,'#f0ffcb')}}
  else if(m.phase==='defend'){target(c,playG,m.target,.73,m.defenseTolerance,m.inDefenseLane&&!m.retreating,true,t);if(m.retreating){arrow(c,ux,uy-dir*r*1.5,0,-dir,r*.72,'#e3f6ff')}else if(!m.inDefenseLane){arrow(c,ux,uy-r*1.45,m.target>lane?1:-1,0,r*.8,'#d7ffb0')}}
  const wonBasket=m.phase==='basket'&&feedback>=.78,stopped=m.phase==='stop';
  if(wonBasket||stopped)glow(c,ux,uy,r*3,'#bff85256');
  const dribbling=m.phase==='drive'||m.phase==='shoot'&&pulse>0,bodyMotion=physical?-liveOffset:Math.sin(pulse*Math.PI),shot=m.phase==='basket'||m.phase==='miss'||m.phase==='opponent';
  const step=noMotion?0:t/260*Math.min(.9,Math.max(Math.abs(youV-this.lastV)*9,Math.abs(m.lane-lane)*3,pulse*.43));
  if(m.teamPlay){for(const id of m.teamWingIds){const [tx,ty]=point(m.wingLane(id),m.dynamicTeam?m.wingDepth(id):defense?.72:youV),[ox,oy]=point(m.markLane(id),m.dynamicTeam?m.markDepth(id):defense?Math.max(.1,rivalV-.065):Math.max(.12,youV-.105));player(c,ox,oy,r*.88,'rival',0,false,'idle',0);player(c,tx,ty,r*.88,'you',0,false,'idle',0);if(m.dynamicTeam&&m.phase==='drive'&&showPassHint&&m.canPass){const p=m.passOptions.find(v=>v.id===id&&v.available);if(p){c.save();c.font='bold '+Math.max(13,r*.45)+'px system-ui';c.textAlign='center';c.fillStyle=p.color==='red'?'#ff8290':'#87c6ff';c.fillText(p.color.toUpperCase(),tx,ty-r*1.35);c.restore()}}}}
  player(c,rx,ry,r,'rival',noMotion?0:t/300*(defense?.72:.08),false,defense?(m.phase==='opponent'?'shoot':'dribble'):'idle',Math.sin(t/120)*.6);
  player(c,ux,uy,r,'you',step,!noMotion&&(wonBasket||stopped),(m.phase==='basket'||m.phase==='miss')&&feedback<.78||m.phase==='shoot'&&['flight','catch'].includes(shotStage)?'shoot':dribbling?'dribble':defense?'defend':'idle',bodyMotion);
  let bx=defense?rx+r*.82:ux+r*.82,by=defense?ry+r*.18:uy+r*.10,ground=defense?ry+r*.85:uy+r*.85,br=Math.max(7,r*.42);
  if(!shot)this.origin=null;
  if(dribbling){const bounce=noMotion?0:physical?(Number.isFinite(dribbleBounce)?dribbleBounce*r*.87:clamp(-liveOffset,-.75,1)*r*.85):Math.sin(pulse*Math.PI)*r*.68;by+=bounce}
  else if(m.phase==='shoot'){by-=noMotion?0:physical?liveOffset*r*.95:0;glow(c,bx,by,r*1.2,'#beff6438')}
  else if(m.phase==='defend'){by+=noMotion?0:(1-Math.cos(t/100))*r*.27}
  if(m.phase==='pass'&&m.passFlight){const f=m.passFlight,u=clamp(f.time/f.duration,0,1),[tx,ty]=point(f.toLane,m.dynamicTeam?f.toDepth:youV);bx=mix(ux,tx,u);by=mix(uy,ty,u)-Math.sin(Math.PI*u)*r;ground=mix(uy,ty,u)+r*.85}
  if(shot){
   const playerShot=m.phase==='basket'||m.phase==='miss',end=playerShot?m.attackEnd:1-m.attackEnd,offset=playerShot?(m.shotResult?.offset||0)/4.05:0,depth=playerShot?clamp(m.shotResult?.depth||0,-1.12,.32)/17.4:0,[hx,hy]=g.point(offset,end===0?.043-depth:.957+depth),z=clamp(feedback/.78,0,1);
   if(!this.origin||this.origin.end!==end)this.origin={end,x:bx-r*.22,y:by-r*.52,ground};
   const o=this.origin,arc=u=>[mix(o.x,hx,u),mix(o.y,hy,u)-(noMotion?0:Math.sin(Math.PI*u)*Math.min(r*2.6,ch*.17))];
   [bx,by]=arc(z);ground=mix(o.ground,hy+r*.8,z);br*=mix(1,.81,z);
   if(!noMotion&&z>0&&z<1){for(let i=3;i>=1;i--){const a=arc(Math.max(0,z-i*.055));disk(c,a[0],a[1],br*(1-i*.15),'rgba(238,248,255,'+(.19-i*.04)+')')}}
   if(z>=1){by+=Math.min(.32,feedback-.78)*r*2.3*(end===0?1:-1);if(m.phase==='miss')bx+=Math.sign(offset)*Math.min(.8,feedback-.78)*r*1.6}
  }
  if(m.phase==='stop'){bx=ux+r*.72;by=uy+r*.05;ground=uy+r*.78}
  drawBall(c,bx,by,br,axis,ground);
  // Rim foreground masks the flight naturally. Show two separate hoop states.
  if(m.phase==='shoot'&&m.skillShots&&['settle','ready'].includes(shotStage)){const [x,y]=point(m.shotOffset/4.05,.043);c.strokeStyle=aim?'#d9ff91':'#ffdf9f';c.lineWidth=2;c.beginPath();c.arc(x,y,Math.max(4,r*.20),0,TAU);c.stroke()}
  const rivalBasket=m.phase==='opponent'&&feedback>=.78,perfect=wonBasket&&Perfect?.active(m.shotResult,feedback-.78);
  if(perfect){const [x,y]=g.point(0,end),rr=Math.max(9,cw*.039);Perfect.draw(c,x,y+(end===0?1:-1)*ch*.043,rr,rr*.49,feedback-.78,m.shotResult.perfectStreak,noMotion)}
  hoop(c,g,0,end===0?perfect:rivalBasket,end===0&&perfect);hoop(c,g,1,end===1?perfect:rivalBasket,end===1&&perfect);
  if(stopped){
   const phase=clamp(feedback/.90,0,1),[sx,sy]=[ux,uy-r*.5];
   c.save();c.globalAlpha=1-phase*.45;for(let i=0;i<7;i++){const a=i*TAU/7,dist=r*(noMotion?1.45:.7+phase*1.8);star(c,sx+Math.cos(a)*dist,sy+Math.sin(a)*dist,r*(i%2?.18:.25),i%2?'#fff2b1':'#c6ff70')}c.restore()
  }
  if(m.phase==='defend'&&m.inDefenseLane&&!m.retreating){c.strokeStyle='#e0ff9b';c.lineWidth=Math.max(3,r*.13);c.beginPath();c.arc(ux,uy,r*1.20,-Math.PI/2,-Math.PI/2+TAU*m.defenseProgress);c.stroke()}
  if(this.coach&&!this.coach.parentElement?.dataset.bzCoaching)this.drawCoach(gesture,axis,{t,physical,settling:settling&&gesture==='hold',noMotion,pulse,feedback,dribbleStage,liveOffset,shotStage});
 }
 drawCoach(gesture,axis,{t,physical,settling,noMotion,pulse,feedback,dribbleStage,liveOffset=0,shotStage='ready'}){
  const {c,w,h}=fit(this.coach);c.clearRect(0,0,w,h);if(w<4||h<4)return;
  const x=w/2,y=h*.50,r=Math.min(w*.26,h*.30),p=noMotion?.5:(Math.sin(t/260)+1)/2;
  glow(c,x,y,r*2.3,'#63b4ef26');
  if(gesture==='hold'||settling){c.strokeStyle='#e5f4ffb0';c.lineWidth=2.8;for(const s of [-1,1]){c.beginPath();c.arc(x+s*r*.04,y,r*1.25,s<0?Math.PI*.7:-Math.PI*.3,s<0?Math.PI*1.3:Math.PI*.3);c.stroke()}}
  if(gesture==='dribble'){
   const upNow=physical&&dribbleStage==='down'||!physical&&p>.5,axx=x+r*1.56;line(c,axx,y-r*.72,axx,y+r*.72,'#a1d4ee50',r*.06);arrow(c,axx,y+r*.51,0,1,r*.62,'#ddf4ff',noMotion||!upNow?1:.22);arrow(c,axx,y-r*.51,0,-1,r*.62,'#caff85',noMotion||upNow?1:.22);
   if(pulse>0)glow(c,x,y,r*1.9,'#bfff7670')
  }
  if(gesture==='left'||gesture==='right'){const left=gesture==='left',side=left?-1:1,color=left?'#ff7285':'#67adff';arrow(c,x+side*r*1.53,y-r*.13+p*r*.4,0,1,r*.65,color);glow(c,x+side*r*.7,y+r*.20,r*.8,left?'#ff547966':'#448dff77')}
  if(gesture==='cross-left'||gesture==='cross-right'){
   const dir=gesture==='cross-left'?-1:1;arrow(c,x+dir*r*1.60,y,dir,0,r*.70,'#ceff85');
  }
  if(gesture==='raise'){const ax=x+r*1.55;line(c,ax,y+r*.65,ax,y-r*.68,'#cbff8354',r*.06);arrow(c,ax,y-r*.50,0,-1,r*.70,'#ceff85')}
  if(gesture==='toss'){
   // The coach illustrates a small upward release and rotation while the
   // actual Ball2 changes orientation AND height from the live sample.
   const ax=x+r*1.58;line(c,ax,y+r*.65,ax,y-r*.68,'#cbff8354',r*.06);arrow(c,ax,y-r*.48,0,-1,r*.65,'#ceff85');
   const rr=r*1.35;const a=-.65-Math.PI*p*.25;c.strokeStyle='#caff85';c.lineWidth=Math.max(2,r*.075);c.beginPath();c.arc(x,y,rr,a,a+Math.PI*.98);c.stroke();
   arrow(c,x+Math.cos(a+Math.PI*.98)*rr,y+Math.sin(a+Math.PI*.98)*rr,-Math.sin(a+Math.PI*.98),Math.cos(a+Math.PI*.98),r*.43,'#caff85');
   if(shotStage==='flight')glow(c,x,y,r*2.1,'#caff8875')
  }
  if(gesture==='tap'){const px=x,py=y-r*1.36;arrow(c,px,py,0,1,r*.54,'#81c8ff');}
  if(gesture==='success'){glow(c,x,y,r*2,'#aaff5b70');for(let i=0;i<5;i++){const a=i*TAU/5;star(c,x+Math.cos(a)*r*1.5,y+Math.sin(a)*r*1.35,r*.19,'#eaff9b')}}
  const lift=physical&&!noMotion&&['dribble','toss','raise'].includes(gesture)?liveOffset*r*.65:!physical&&!noMotion&&gesture==='toss'?p*r*.38:0;// The coach illustrates the requested grip, not a second copy of the
  // live controller. The gameplay ball still reflects actual orientation.
  const grip=physical&&gesture==='tap'?[0,1,0]:physical&&['dribble','cross-left','cross-right','left','right','raise'].includes(gesture)?(gesture==='left'?[.83,.55,0]:gesture==='right'?[.83,-.55,0]:[1,0,0]):axis;
  drawBall(c,x,y-lift,r,grip,y+r*.69);
 }
}
return {Scene,courtGeometry};
});

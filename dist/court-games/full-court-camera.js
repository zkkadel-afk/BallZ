/* BallZ Arena: original textured sports presentation with an independent 3D perspective renderer.
   It consumes only the match's visual state and never writes motion/game
   inputs. Camera + players use meters in an arcade-scale court. */
(function(root,factory){const api=factory(root);if(typeof module==='object'&&module.exports)module.exports=api;else root.BallZFullCourtCamera=api})(globalThis,function(root){
'use strict';
const Perfect=root.BallZPerfectBasket||(typeof require==='function'?require('./perfect-feedback.js'):null);
const TAU=Math.PI*2,clamp=(v,a,b)=>Math.max(a,Math.min(b,v)),mix=(a,b,t)=>a+(b-a)*t;
const smooth=t=>1-(1-clamp(t,0,1))**3, L=17.4, HALF=5.25, LX=4.05, RIM_Z=L-1.02, RIM_Y=3.05, RIM_R=.34, BALL_R=.165;
// Shared presentation beats; scoring and physical gates still belong to the model.
const SHOT_CONTACT=.78, STEAL_RECEIVE=.62, BLOCK_CONTACT=.22;
const resultMoment=(phase,kind)=>phase==='stop'?(kind==='steal'?STEAL_RECEIVE:kind==='block'?BLOCK_CONTACT:.30):SHOT_CONTACT;
const assetBase=root.document?.currentScript?.src||root.location?.href;
function imageAsset(name){if(typeof root.Image!=='function'||!assetBase)return null;const image=new root.Image();image.decoding='async';image.src=new URL(name,assetBase).href;return image}
// Load court-only art on first entry into the basketball hub, not when a
// player opens racing, golf, or the console startup.
let arenaPhoto=null,legacyPhoto=null,athletePhoto=null,athletePhotoB=null,artRequested=false;
function requestArenaArt(){if(artRequested)return;artRequested=true;arenaPhoto=imageAsset('arena-night.webp');legacyPhoto=imageAsset('arena-crowd.webp');athletePhoto=imageAsset('athletes-arena.webp');athletePhotoB=imageAsset('athletes-arena-b.webp')}
const loaded=im=>Boolean(im?.complete&&im.naturalWidth);
const photoReady=()=>loaded(arenaPhoto)?2:loaded(legacyPhoto)?1:0;

const rndSeed=seed=>()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296};
function cameraGeometry(w,h,x,z,{closer=false,guideX=null,team=false,dolly=0,zoom=1}={}){
 // Lower camera just over the athlete's shoulder. On portrait phones the
 // camera follows lateral position a little more, preserving steering room.
 const portrait=w/h<.83,follow=portrait?.78:.57,dist=(closer?5.95:6.5)+dolly,eye=3.12,pitch=.19,cz=z-dist,cy=eye;
 const cp=Math.cos(pitch),sp=Math.sin(pitch);
 // On defense, widen just enough to see both the player and the lane.
 // Upright phones zoom out a little so both team wings stay on screen.
 // Zoom is stable throughout the possession; the camera only pans gently.
 const guarding=Number.isFinite(guideX),f=(team?Math.min(h*1.12,w*(portrait?.61:.73)):Math.min(h*1.09,w*(guarding?.79:1.21)))*zoom;
 let cx=x*(team?.28:follow);if(guarding&&!team){const span=w*.42*(dist*cp+eye*sp)/f,lo=Math.max(x,guideX)-span,hi=Math.min(x,guideX)+span;cx=lo<=hi?clamp(cx,lo,hi):(x+guideX)*.5}
 function point(x,y,z){const dz=z-cz,dy=y-cy,depth=dz*cp-dy*sp,up=dy*cp+dz*sp,s=f/Math.max(.65,depth);return {x:w*.5+(x-cx)*s,y:h*.455-up*s,s,depth}}
 function atDepth(px,py,z){const dz=z-cz,v=(h*.455-py)/f,dy=dz*(v*cp-sp)/(cp+v*sp),depth=dz*cp-dy*sp;return {x:cx+(px-w*.5)*depth/f,y:cy+dy,z}}
 return {w,h,cx,cz,cy,f,point,atDepth,portrait,dist,pitch}
}
function path(c,p,closed=false){if(!p.length)return;c.beginPath();c.moveTo(p[0].x,p[0].y);for(let i=1;i<p.length;i++)c.lineTo(p[i].x,p[i].y);if(closed)c.closePath()}
function poly(c,p,fill,stroke,width=1){path(c,p,true);c.fillStyle=fill;c.fill();if(stroke){c.strokeStyle=stroke;c.lineWidth=width;c.stroke()}}
function stroke(c,p,color,width=1){if(p.length<2)return;path(c,p);c.strokeStyle=color;c.lineWidth=width;c.lineCap='round';c.lineJoin='round';c.stroke()}
function circle(c,x,y,r,color){if(r<=0)return;c.beginPath();c.arc(x,y,r,0,TAU);c.fillStyle=color;c.fill()}
function ellipse(c,x,y,rx,ry,color){if(rx<=0||ry<=0)return;c.beginPath();c.ellipse(x,y,rx,ry,0,0,TAU);c.fillStyle=color;c.fill()}
function gradient(c,x0,y0,x1,y1,stops){const g=c.createLinearGradient(x0,y0,x1,y1);for(const [p,v]of stops)g.addColorStop(p,v);return g}
function glow(c,x,y,r,color){if(r<=0)return;const g=c.createRadialGradient(x,y,0,x,y,r);g.addColorStop(0,color);g.addColorStop(1,'transparent');c.fillStyle=g;c.fillRect(x-r,y-r,r*2,r*2)}
function ground(c,g,coords,fill,outline,width){poly(c,coords.map(([x,z])=>g.point(x,.002,z)),fill,outline,width)}
function groundLine(c,g,coords,col,width=1.8){stroke(c,coords.map(([x,z])=>g.point(x,.006,z)),col,width)}
function markArc(c,g,x,z,r,from,to,col,width){let pts=[],near=g.cz+.05;for(let i=0;i<=36;i++){const a=mix(from,to,i/36),xx=x+Math.cos(a)*r,zz=z+Math.sin(a)*r;if(zz<near){groundLine(c,g,pts,col,width);pts=[]}else pts.push([xx,zz])}groundLine(c,g,pts,col,width)}
function box(c,g,x0,z0,x1,z1,fill,outline,width){const near=g.cz+.05;if(z1<near)return;ground(c,g,[[x0,Math.max(z0,near)],[x1,Math.max(z0,near)],[x1,z1],[x0,z1]],fill,outline,width)}
function arena(c,w,h,side){
 const random=rndSeed(863+side);c.fillStyle=gradient(c,0,0,0,h,[[0,'#040710'],[.24,'#102339'],[.48,'#111828'],[1,'#040b12']]);c.fillRect(0,0,w,h);
 const state=photoReady();
 if(state){
  const im=state===2?arenaPhoto:legacyPhoto,aw=im.naturalWidth,ah=im.naturalHeight,dh=h*.64;
  // Preserve the arena photograph's proportions; crop panoramic or portrait
  // views instead of stretching spectators. The projected court covers its base.
  if(w/dh>2.4){
   // Panoramic cut: compress the ceiling's empty architecture more than
   // the lower stands, keeping the overhead stadium lights visible.
   const split=ah*.42,sky=dh*.27;
   c.drawImage(im,0,0,aw,split,0,0,w,sky);
   c.drawImage(im,0,split,aw,ah-split,0,sky,w,dh-sky)
  }else{
   const ratio=w/dh,sw=Math.min(aw,ah*ratio),sh=Math.min(ah,aw/ratio);c.drawImage(im,(aw-sw)/2,Math.max(0,(ah-sh)*.62),sw,sh,0,0,w,dh)
  }
  c.fillStyle=gradient(c,0,0,0,dh,[[0,'#02061075'],[.34,'#0b172e08'],[.72,'#04122120'],[1,'#040a14a8']]);c.fillRect(0,0,w,dh);
  return;
 }
 glow(c,w*.50,h*.04,w*.44,'#456d9e45');glow(c,w*.19,h*.12,w*.18,'#78cafa25');glow(c,w*.81,h*.12,w*.18,'#78cafa25');
 // Steel roof trusses, overhead light banks, two tiers of packed seats.
 for(let i=0;i<12;i++){const x=i*w/11;stroke(c,[{x:x+(x-w*.5)*.20,y:0},{x:x,y:h*.115}], '#060f1dbb',Math.max(2,w*.005))}
 for(const sideSign of [-1,1])for(let i=0;i<6;i++){const x=w*.5+sideSign*w*(.095+i*.063),y=h*(.055+i*.004);glow(c,x,y,h*.064,'#e2f1ff40');c.fillStyle='#e9f7ff';c.fillRect(x-h*.011,y-h*.003,h*.022,h*.006)}
 for(let tier=0;tier<3;tier++){
  const top=h*(.102+tier*.095),height=h*.098,curve=x=>top+Math.sin(x/w*Math.PI)*h*.021;
  let up=[],down=[];for(let i=0;i<=24;i++){const x=i*w/24;up.push({x,y:curve(x)});down.unshift({x,y:curve(x)+height})}
  poly(c,[...up,...down],tier%2?'#172739':'#0d1c2c');
  for(let row=0;row<4;row++){const n=Math.max(30,Math.round(w/8.6));for(let i=0;i<n;i++){
   if(i%23===0||i%23===1)continue;
   const x=(i+.16+random()*.64)*w/n,y=curve(x)+height*(.19+row*.19)+(random()-.5)*h*.007;
   const r=clamp(h*.0045,1.6,3.8),jersey=['#416887','#678ca5','#bf855e','#355275','#9b9d9e','#456c86','#a14b59'][Math.floor(random()*7)];
   ellipse(c,x,y+r*.72,r*1.12,r*1.15,jersey);circle(c,x,y-r*.43,r*.61,['#ac8065','#d3ab8b','#765849','#b49180'][Math.floor(random()*4)]);
  }}
  stroke(c,up.map(p=>({x:p.x,y:p.y+height})),tier===1?'#e5ab5c':'#4887ba',Math.max(2,h*.004));
  stroke(c,up.map(p=>({x:p.x,y:p.y+height+4})),tier===1?'#865b3555':'#469ed344',Math.max(4,h*.009));
 }
 // A neutral concourse behind the playable floor. It stays cached while the
 // actual floor, hoop and athletes move at the frame rate.
 c.fillStyle=gradient(c,0,h*.39,0,h*.64,[[0,'#192c42'],[1,'#0a1422']]);c.fillRect(0,h*.39,w,h*.27);
 for(let i=0;i<15;i++){const x=w*i/15+3;c.fillStyle=i%2?'#1c3b52':'#173249';c.fillRect(x,h*.415,w/15-6,h*.055);c.fillStyle='#58788d';c.fillRect(x+5,h*.42,Math.max(2,w/15-16),h*.004)}
}
// Original procedural hardwood material. Each board has a wood-grain pattern,
// end joins and a separate satin varnish. Generate it once, then perspective-map
// the rectangular texture with clipped strips as the camera moves.
let timberTexture=null;
function hardwood(){
 if(timberTexture)return timberTexture;
 const cv=root.document.createElement('canvas');cv.width=1024;cv.height=2048;const c=cv.getContext('2d'),rand=rndSeed(22807),bw=25;
 c.fillStyle='#c39964';c.fillRect(0,0,cv.width,cv.height);
 for(let x=0;x<cv.width;x+=bw){
  let y=-Math.floor(rand()*270);
  while(y<cv.height){
   const bh=185+Math.floor(rand()*250),tone=rand(),col=clamp(Math.round(181+tone*26+rand()*5),0,255);
   const base=gradient(c,x,y,x+bw,y,[[0,`rgb(${col-6},${col-49},${col-87})`],[.12,`rgb(${col},${col-39},${col-72})`],[1,`rgb(${col+3},${col-36},${col-70})`]]);
   c.fillStyle=base;c.fillRect(x,y,bw,bh);
   for(let j=0;j<36;j++){
    const k=x+rand()*bw,sy=y+rand()*bh,len=30+rand()*205,alpha=.025+rand()*.055;
    c.strokeStyle='rgba(74,40,20,'+alpha+')';c.lineWidth=.28+rand()*.46;c.beginPath();c.moveTo(k,sy);c.bezierCurveTo(k-.8,sy+len*.32,k+1.0,sy+len*.75,k+.35,Math.min(y+bh,sy+len));c.stroke()
   }
   c.strokeStyle='#7050334c';c.lineWidth=.55;c.strokeRect(x+.3,y+.3,bw-.6,bh-.6);
   y+=bh
  }
 }
 timberTexture=cv;return cv;
}
function texturedWood(c,g,near){
 const t=hardwood(),start=Math.max(0,near),a=g.point(-HALF,.001,start),b=g.point(HALF,.001,start),d=g.point(-HALF,.001,L),e=g.point(HALF,.001,L);
 // Perspective-correct screen-space scan strips: adjacent strips sample the
 // exact same projected plank edges, rather than shearing the grain.
 const cp=Math.cos(g.pitch),sp=Math.sin(g.pitch),cy=g.cy-.001,zAt=y=>{const u=(g.h*.455-y)/g.f;return clamp(g.cz+cy*(cp+u*sp)/(sp-u*cp),start,L)};
 const top=Math.max(0,d.y),bottom=Math.min(g.h,a.y);if(bottom<=top)return;
 c.save();path(c,[a,b,e,d],true);c.clip();
 const step=g.h>800?3.2:2.6;
 for(let y=top;y<bottom;y+=step){
  const y1=Math.min(bottom,y+step),z0=zAt(y),z1=zAt(y1),zm=zAt((y+y1)*.5),p=g.point(-HALF,.001,zm),q=g.point(HALF,.001,zm),sy=(1-z0/L)*t.height,sh=(z0-z1)/L*t.height;
  if(sh>0.001&&q.x>p.x)c.drawImage(t,0,sy,t.width,sh,p.x-.2,y,q.x-p.x+.4,y1-y+.16)
 }
 c.restore();
}
function court(c,g,side){
 const near=Math.max(g.cz+.05,-3.0),end=L+2.1,w=g.w,h=g.h;
 // Far-side LED barrier has real height and parallax, and masks the static
 // crowds precisely at the end of the moving court.
 const wallZ=L+1.65,p=g.point(0,0,wallZ);
 // A real dark synthetic courtside floor with a separate hardwood court.
 // All marks are painted scenery; no playable boundary is changed.
 const surround=gradient(c,0,p.y,0,h,[[0,'#111e30'],[.38,'#101a2b'],[1,'#070c16']]);
 ground(c,g,[[-15,near],[15,near],[15,end],[-15,end]],surround);
 const timber=gradient(c,0,p.y,0,h,[[0,'#ad7b4b'],[.43,'#d8a15e'],[1,'#c58b4d']]);
 box(c,g,-9.10,near,9.10,L+1.65,timber);
 texturedWood(c,g,near);
 // Dark out-of-bounds apron and accurately projected paint.
 const lineCol='#fff1d7ee',key=side?'#123755':'#163452',keyAlt=side?'#163452':'#123755';
 box(c,g,-9,0,-HALF,L,'#101c30f0');box(c,g,HALF,0,9,L,'#101c30f0');
 // Subtle sideline strips, courtside runner and bench markings in perspective.
 for(const sideSign of [-1,1]){
  const inner=sideSign*(HALF+.16),outer=sideSign*8.82;
  groundLine(c,g,[[inner,Math.max(0,near)],[inner,L]],'#c49c61a0',1.35);
  groundLine(c,g,[[outer,Math.max(0,near)],[outer,L]],'#7db2c350',1.6);
  for(let z=1.4;z<L-1;z+=1.9){
   if(z+.6<near)continue;
   box(c,g,Math.min(sideSign*7.8,sideSign*8.65),z,Math.max(sideSign*7.8,sideSign*8.65),z+.58,'#748ea618','#a8c1d136',.8);
  }
  for(const x of [sideSign*9.3,sideSign*10.5]){
   groundLine(c,g,[[x,Math.max(0,near)],[x,L+.8]],'#91abc52a',1);
  }
 }
 box(c,g,-HALF,L,HALF,L+1.6,'#081929f8');
 if(near<0)box(c,g,-HALF,near,HALF,0,'#081929f8');
 for(const [z0,z1,col] of [[0,3.7,keyAlt],[L-3.7,L,key]]){box(c,g,-1.70,z0,1.70,z1,col+'ef',lineCol,1.65)}
 groundLine(c,g,[[-HALF,Math.max(0,near)],[-HALF,L],[HALF,L],[HALF,Math.max(0,near)]],lineCol,2.5);
 if(near<0)groundLine(c,g,[[-HALF,0],[HALF,0]],lineCol,2.4);
 if(near<L/2){groundLine(c,g,[[-HALF,L/2],[HALF,L/2]],lineCol,2.35);markArc(c,g,0,L/2,1.55,0,TAU,lineCol,2)}
 if(near<L-3.7)markArc(c,g,0,L-3.7,1.70,0,TAU,lineCol,2);
 markArc(c,g,0,3.7,1.70,0,TAU,lineCol,2);
 markArc(c,g,0,RIM_Z,4.48,Math.PI,TAU,lineCol,2.2);
 markArc(c,g,0,1.02,4.48,0,Math.PI,lineCol,2.2);
 for(let side of [-1,1])for(let i=0;i<4;i++){const z=L-3.4+i*.71;if(z>=near)groundLine(c,g,[[side*1.7,z],[side*1.95,z]],lineCol,1.8)}
 // A real-court center mark, baseline stenciling and a single restrained
 // accent color integrate the hardwood and midnight-painted team areas.
 if(L/2>near+.3){
  const mid=g.point(0,.013,L/2),right=g.point(1,.013,L/2),far=g.point(0,.013,L/2+1);
  if(mid.depth>.8){c.save();c.translate(mid.x,mid.y);c.transform(right.x-mid.x,right.y-mid.y,mid.x-far.x,mid.y-far.y,0,0);
   c.globalAlpha=.83;ellipse(c,0,0,1.49,1.49,'#142b42');c.strokeStyle='#e9bf79';c.lineWidth=.045;c.beginPath();c.arc(0,0,1.39,0,TAU);c.stroke();
   c.fillStyle='#f8e3b5';c.textAlign='center';c.textBaseline='middle';c.font='italic 900 .77px system-ui';c.fillText('BallZ',0,-.06);
   c.font='700 .15px system-ui';c.fillText('FULL COURT',0,.52);c.restore()}
 }
 const bp=g.point(0,.014,L+.82),br=g.point(1,.014,L+.82),bf=g.point(0,.014,L+1.82);
 c.save();c.translate(bp.x,bp.y);c.transform(br.x-bp.x,br.y-bp.y,bp.x-bf.x,bp.y-bf.y,0,0);
 c.fillStyle='#e7c496';c.font='italic 900 .69px system-ui';c.textAlign='center';c.textBaseline='middle';c.fillText('B A L L Z',0,0);c.restore();
 // Broad light pools and narrow varnish streaks are perspective-locked.
 c.save();c.globalCompositeOperation='screen';
 for(const x of [-3.4,-1.4,1.4,3.4]){
  const q=g.point(x,.008,L-2.4),rx=q.s*.63,ry=q.s*.21;
  if(q.depth>0){c.save();c.translate(q.x,q.y);c.scale(rx,ry);const gl=c.createRadialGradient(0,0,0,0,0,1);gl.addColorStop(0,'#fff2d17c');gl.addColorStop(.28,'#ffe9c53d');gl.addColorStop(1,'#ffe9c500');ellipse(c,0,0,1,1,gl);c.restore()}
 }
 c.restore();
 // The arena spotlights draw attention to the playing lane.
 const v=c.createRadialGradient(w*.5,h*.63,h*.12,w*.5,h*.63,w*.64);v.addColorStop(0,'#07101f00');v.addColorStop(.58,'#0612230d');v.addColorStop(1,'#02050c80');
 ground(c,g,[[-15,near],[15,near],[15,end],[-15,end]],v);
 // Far apron walls on top of floor.
 const back=[[-12,0,wallZ],[12,0,wallZ],[12,1.12,wallZ],[-12,1.12,wallZ]].map(v=>g.point(...v));poly(c,back,'#071521','#33526a',2);
 for(let x=-10;x<10;x+=2){const a=g.point(x,.18,wallZ-.01),b=g.point(x+1.86,.84,wallZ-.01);
  const screen=gradient(c,a.x,a.y,b.x,b.y,[[0,'#0c172b'],[.55,'#0d2a40'],[1,'#091523']]);
  poly(c,[a,g.point(x+1.86,.18,wallZ-.01),b,g.point(x,.84,wallZ-.01)],screen,'#526d8266',1);
  stroke(c,[g.point(x+.13,.28,wallZ-.022),g.point(x+1.74,.28,wallZ-.022)],'#5cd5ff80',1.3);
  const logo=g.point(x+.93,.53,wallZ-.025);
  if(logo.depth>0){c.save();c.translate(logo.x,logo.y);c.font='italic 900 '+Math.max(7,logo.s*.23)+'px system-ui';c.textAlign='center';c.textBaseline='middle';c.fillStyle=x%4===0?'#d5f5ffb3':'#8fc8e175';c.fillText(x%4===0?'BallZ':'• • •',0,0);c.restore()}
 }
 stroke(c,[g.point(-12,1.09,wallZ-.01),g.point(12,1.09,wallZ-.01)],'#5ed5f7',1.7);
}
function hoopBack(c,g,lit,perfect=false){
 const supportZ=RIM_Z+.94,boardZ=RIM_Z+.42,p=g.point(0,RIM_Y,RIM_Z);
 stroke(c,[[.76,0,supportZ],[.76,3.94,supportZ],[.76,3.94,boardZ]].map(v=>g.point(...v)),'#081928',Math.max(4,p.s*.18));
 stroke(c,[[.76,0,supportZ],[.76,3.94,supportZ],[.76,3.94,boardZ]].map(v=>g.point(...v)),'#5a7589',Math.max(1.2,p.s*.036));
 const pad=[ [.58,0,supportZ-.12],[.94,0,supportZ-.12],[.94,1.72,supportZ-.12],[.58,1.72,supportZ-.12] ].map(v=>g.point(...v));
 poly(c,pad,gradient(c,pad[0].x,pad[0].y,pad[2].x,pad[2].y,[[0,'#112943'],[.6,'#315b79'],[1,'#1c3a55']]),'#7c9eb466',1);
 const bw=1.12,bottom=2.94,top=4.17,board=[[-bw,bottom,boardZ],[bw,bottom,boardZ],[bw,top,boardZ],[-bw,top,boardZ]].map(v=>g.point(...v));
 poly(c,board,gradient(c,board[3].x,board[3].y,board[1].x,board[1].y,[[0,'#bad8ee72'],[.55,'#4b83aa55'],[1,'#cce6ef86']]),'#a6cbe3',Math.max(1.5,p.s*.035));
 stroke(c,[[-.35,3.06,boardZ-.005],[.35,3.06,boardZ-.005],[.35,3.58,boardZ-.005],[-.35,3.58,boardZ-.005],[-.35,3.06,boardZ-.005]].map(v=>g.point(...v)),'#f4fcff',Math.max(1.3,p.s*.023));
 if(lit)glow(c,p.x,p.y,Math.max(24,p.s*.86),'#c6ff6d64');
 hoopNet(c,g,false,lit,0,perfect)
}
function hoopNet(c,g,front,lit,sway,perfect=false){
 const center=g.point(0,RIM_Y,RIM_Z),r=RIM_R;
 for(let row=0;row<3;row++){
  const ar=mix(r,.22,row/3),br=mix(r,.22,(row+1)/3);
  for(let i=0;i<12;i++){
   const a=TAU*i/12+(row%2)*TAU/24,near=Math.sin(a)<0;if(near!==front)continue;
   const p=g.point(Math.cos(a)*ar+sway,RIM_Y-row*.145,RIM_Z+Math.sin(a)*ar);
   for(const s of [-1,1]){const n=a+s*TAU/24;stroke(c,[p,g.point(Math.cos(n)*br+sway,RIM_Y-(row+1)*.145,RIM_Z+Math.sin(n)*br)],perfect?(front?'#b9ff9f':'#87ff8ebe'):front?'#fcffffe0':'#e1e4eaa8',Math.max(.65,center.s*.015))}
  }
 }
 const pts=[];for(let i=0;i<=28;i++){const a=(front?Math.PI:0)+Math.PI*i/28;pts.push(g.point(Math.cos(a)*r,RIM_Y,RIM_Z+Math.sin(a)*r))}
 stroke(c,pts,'#672a25',Math.max(2.4,center.s*.071));stroke(c,pts,lit?'#d1ff79':'#ef682c',Math.max(1.8,center.s*.05));stroke(c,pts,perfect?'#e5ffd2':'#ffe2ac',Math.max(.8,center.s*.015));
}
function marker(c,g,x,z,tol,lit,defend){
 const r=Math.max(.38,tol*LX),depth=defend?.68:.78,near=g.cz+.08;if(z+depth<near)return;
 const l=x-r,h=x+r,lo=Math.max(z-depth,near),hi=z+depth,ink=lit?'#d9ff91':'#80dfef';
 if(hi<=lo)return;
 const pts=[[l,lo],[h,lo],[h,hi],[l,hi]].map(([xx,zz])=>g.point(xx,.014,zz));
 poly(c,pts,lit?'#cbff6b0d':'#67dbed0a');
 const corner=Math.min(.30,r*.34),end=Math.min(.27,(hi-lo)*.35);
 c.save();c.shadowColor=ink;c.shadowBlur=lit?8:3;
 for(const [xx,zz,sx,sz] of [[l,lo,1,1],[h,lo,-1,1],[h,hi,-1,-1],[l,hi,1,-1]]){
  stroke(c,[[xx+sx*corner,zz],[xx,zz],[xx,zz+sz*end]].map(([a,b])=>g.point(a,.022,b)),ink,Math.max(1.6,g.point(xx,0,zz).s*.029))
 }
 c.restore();
 const spot=g.point(x,.02,z),rx=Math.min(r*.78,.48),rz=.27;
 markArc(c,g,x,z,rx,0,TAU,lit?'#d8ff918c':'#a1e9f284',1.6);
 if(defend){const q=g.point(x,.025,z+rz),sz=clamp(q.s*.14,5,15);poly(c,[{x:q.x,y:q.y-sz*.6},{x:q.x+sz,y:q.y-sz*.2},{x:q.x+sz*.6,y:q.y+sz*.55},{x:q.x,y:q.y+sz*.8},{x:q.x-sz*.6,y:q.y+sz*.55},{x:q.x-sz,y:q.y-sz*.2}],'#0b2638',ink,1.4)}
 else{const sz=clamp(spot.s*.095,3,9);stroke(c,[{x:spot.x-sz,y:spot.y},{x:spot.x,y:spot.y-sz*.55},{x:spot.x+sz,y:spot.y}],ink,2)}
}
function floorArrow(c,g,x,z,direction=1){
 for(let i=0;i<2;i++){
  const zz=z+direction*(.65+i*.40),tip=g.point(x,.04,zz+direction*.28),left=g.point(x-.20,.04,zz),right=g.point(x+.20,.04,zz);
  stroke(c,[left,tip,right],i?'#d9ff9d':'#b1ec7b99',Math.max(2.1,tip.s*.055))
 }
}
function sideArrow(c,x,y,sign,size){stroke(c,[{x:x-sign*size*.57,y},{x:x+sign*size*.5,y}],'#caff80',Math.max(2.8,size*.19));stroke(c,[{x:x+sign*size*.10,y:y-size*.32},{x:x+sign*size*.53,y},{x:x+sign*size*.10,y:y+size*.32}],'#caff80',Math.max(2.8,size*.17))}
function projectShadow(c,g,x,z,r=.38){const p=g.point(x,0,z);if(p.depth<.67)return;
 const rx=r*p.s*1.38,ry=r*p.s*.36;if(rx<=0||ry<=0)return;
 c.save();c.translate(p.x,p.y);c.scale(rx,ry);const soft=c.createRadialGradient(0,0,0,0,0,1);soft.addColorStop(0,'#050a1290');soft.addColorStop(.42,'#0a14245c');soft.addColorStop(1,'#101c2e00');ellipse(c,0,0,1,1,soft);c.restore()
}
// Skeleton is purely visual: gesture events and match movement remain untouched.
// Walking/shuffling is driven by distance actually covered, not wall clock time.
function advanceGait(previous,x,z,dt,defend=false,noMotion=false){
 const p=previous||{x,z,phase:0,effort:0,lateral:0,forward:0};
 const dx=x-p.x,dz=z-p.z,distance=Math.hypot(dx,dz),seconds=clamp(dt||.016,.001,.1),speed=distance/seconds;
 const a=1-Math.exp(-seconds/.10),effort=noMotion?0:mix(p.effort,clamp(speed/2.2,0,1),a);
 return {x,z,phase:noMotion?0:p.phase+distance*TAU/(defend?.90:1.48),effort,lateral:mix(p.lateral,clamp(dx/seconds/3,-1,1),a),forward:mix(p.forward,clamp(dz/seconds/4,-1,1),a)};
}
function poseAthlete({gait,back=true,action='idle',ballY=.85,shootProgress=0,noMotion=false,handSide=1,handX=.48,passSide=1,passProgress=0,idlePhase=0}){
 const q=gait||{phase:0,effort:0,lateral:0,forward:0},face=back?1:-1,contest=action==='contest',guard=action==='defend'||contest,dribble=action==='dribble',shoot=action==='shoot',gather=action==='gather',pass=action==='pass',receive=action==='receive',celebrate=action==='celebrate';
 const effort=noMotion?0:q.effort,phase=q.phase,sideMove=guard?Math.abs(q.lateral):0;
 const lift=shoot&&!noMotion&&shootProgress<.45?Math.sin(Math.PI*clamp(shootProgress/.45,0,1))*.22:0;
 const load=shoot?Math.max(0,1-shootProgress/.14)*.14:0;
 const follow=shoot?clamp(1-(shootProgress-.55)/.43,0,1):0;
 const breath=noMotion?0:Math.sin(idlePhase)*.012;
 const crouch=(guard?.18:dribble?.08+.12*(1-clamp((ballY-.21)/.70,0,1)):gather?.055:.025)+load+Math.sin(phase*2)**2*.035*effort;
 const lean=face*(guard?.12:dribble?.14:.045)+face*effort*.105,hipY=.96-crouch+lift,shoulderY=1.57-crouch+lift+breath;
 const hips=[],knees=[],ankles=[],toes=[],shoulders=[],elbows=[],hands=[];
 for(const side of [-1,1]){
  const s=Math.sin(phase+(side===1?Math.PI:0)),stride=effort*s*.29*(guard?.35:1),swing=effort*Math.max(0,Math.cos(phase+(side===1?Math.PI:0)))*.16;
  const stance=guard?.32:dribble?.21:.17, lateral=guard?effort*s*.16*sideMove:0;
  hips.push([side*.13+q.lateral*.035,hipY,0]);
  knees.push([side*(stance*.77+.055)+lateral*.48,.49-crouch*.38+lift+swing*.37,stride*.58+(.10+crouch*.62)*face]);
  ankles.push([side*stance+lateral,.10+lift+swing,stride]);toes.push([side*stance+lateral,.065+lift+swing,stride+face*.22]);
  const shoulder=[side*.222+q.lateral*.028,shoulderY,lean];shoulders.push(shoulder);
  let hand,elbow;
  if(shoot){const reach=follow,settle=clamp((shootProgress-.75)/.32,0,1);hand=[side*mix(side===1?.11:.18,.29,settle),mix(mix(shoulderY+.04,2.08+lift,reach),.93+lift,settle),lean+face*mix(mix(.37,.22,reach),.08,settle)];elbow=[side*mix(.25,.33,settle),mix(mix(shoulderY-.20,1.74+lift,reach),1.18+lift,settle),lean+face*mix(.29,.03,settle)]}
  else if(gather){const lift=clamp(shootProgress,0,1);hand=[side*.15,mix(1.12,1.88,lift),face*.36];elbow=[side*.32,mix(1.04,1.52,lift),face*.15]}
  else if(pass||receive){const u=pass?Math.sin(Math.PI*clamp(passProgress+.18,0,1)):clamp(passProgress*1.6,0,1);const reach=passSide*.30*u;hand=[side*.13+reach,1.30+u*.12,face*(.34+.19*u)];elbow=[side*.29+reach*.40,1.20+u*.15,face*.18]}
  else if(celebrate){hand=[side*.46,shoulderY+.42,face*.08];elbow=[side*.43,shoulderY+.02,face*.04]}
  else if(guard){hand=contest?[side*.39,2.04,face*.19]:[side*.59,1.10-crouch*.20,face*.31];elbow=contest?[side*.44,1.63,face*.12]:[side*.41,1.20-crouch*.30,face*.17]}
  else if(dribble&&side===handSide){hand=[handX,clamp(ballY+.16,.46,1.66),face*.19];elbow=[side*.34,clamp((shoulderY+hand[1])*.5,1.02,1.57),face*.055]}
  else{hand=[side*(dribble?.40:.26),1.00-crouch+lift,lean-face*stride*.72+(dribble?.08*face:0)];elbow=[side*(dribble?.37:.29),1.23-crouch+lift,lean-face*stride*.31]}
  elbows.push(elbow);hands.push(hand)
 }
 return {hips,knees,ankles,toes,shoulders,elbows,hands,hipY,shoulderY,crouch,lift,lean,head:[q.lateral*.025,1.805-crouch+lift+breath,lean+.035*face],face};
}
// The same projected skeleton, drawn with smooth material volumes rather
// than a faceted low-poly mesh. One gradient per component keeps the cost
// bounded even with six players. Depth sorting preserves natural overlap.
// Photographic athlete poses, original art rendered into a small transparent
// texture atlas. Coordinates are only visual anchors (never collision data).
// x,y,w,h, planted-feet anchor X, top/feet Y, jersey label X/Y, angle, height
const ATHLETES=[
 {box:[57,41,286,423],foot:[199,456],top:48,tag:[201,151],angle:0,height:1.90}, // ready, back
 {box:[414,70,309,389],foot:[563,451],top:77,tag:[569,168],angle:-.18,height:1.63}, // dribble, back
 {box:[900,0,121,465],foot:[956,458],top:5,tag:[953,158],angle:0,height:2.31}, // shot, back
 {box:[1220,43,234,426],foot:[1330,462],top:50,tag:[1319,155],angle:.10,height:1.93}, // pass, back
 {box:[4,615,397,382],foot:[201,990],top:622,tag:[200,733],angle:0,height:1.56}, // guard, front
 {box:[492,470,183,515],foot:[573,979],top:475,tag:[575,655],angle:0,height:2.36}, // contest, front
 {box:[793,619,330,383],foot:[951,994],top:627,tag:[949,726],angle:-.03,height:1.57}, // dribble, front
 {box:[1214,573,269,425],foot:[1346,991],top:581,tag:[1347,695],angle:0,height:1.84}, // ready, front
 {box:[87,4,231,486],foot:[194,484],top:10,tag:[193,116],angle:0,height:1.97}, // off-ball ready, back
 {box:[470,6,198,489],foot:[571,488],top:12,tag:[575,113],angle:.05,height:1.96}, // run, back
 {box:[852,38,204,439],foot:[954,470],top:44,tag:[927,150],angle:-.13,height:1.83}, // gather, back
 {box:[1160,74,356,399],foot:[1336,467],top:80,tag:[1340,183],angle:0,height:1.63}, // guard, back
 {box:[96,515,209,502],foot:[201,1011],top:521,tag:[193,649],angle:0,height:1.99}, // off-ball ready, front
 {box:[482,512,180,489],foot:[574,995],top:518,tag:[568,643],angle:0,height:1.94}, // run, front
 {box:[744,564,410,436],foot:[950,993],top:570,tag:[925,677],angle:-.09,height:1.73}, // shuffle, front
 {box:[1216,524,269,486],foot:[1350,1003],top:530,tag:[1344,668],angle:0,height:1.94} // catch, front
];
const atlasVariants=new Map();
function athleteAtlas(team,number,second){
 const photo=second?athletePhotoB:athletePhoto;if(!loaded(photo))return null;
 const dark=[5,12,23].includes(Number(number)),skin=dark?0:1,key=team+skin+Number(second);if(atlasVariants.has(key))return atlasVariants.get(key);
 try{
  const off=root.document.createElement('canvas');off.width=photo.naturalWidth;off.height=photo.naturalHeight;const c=off.getContext('2d',{willReadFrequently:true});
  c.drawImage(photo,0,0);
  const img=c.getImageData(0,0,off.width,off.height),d=img.data;
  // Material recolors preserve the painted lighting, specularity and wrinkles.
  // The atlas is decoded/recolored once per distinct uniform/skin variation.
  const rival=team!=='you',skinShade=second?(dark?1:1.25):(dark?.71:1.02);
  for(let i=0;i<d.length;i+=4){
   if(d[i+3]<8)continue;const r=d[i],g=d[i+1],b=d[i+2];
   const blue=clamp((b-r-13)/43,0,1)*clamp((b-g-5)/22,0,1);
   if(rival&&blue>.02){
    d[i]=mix(r,clamp(b*.99+g*.30,0,255),blue);d[i+1]=mix(g,Math.max(5,r*.75+g*.28),blue);d[i+2]=mix(b,Math.max(13,r*.85+g*.36),blue)
   }else if(r>g*1.12&&g>b*1.09&&r>46){
    const amount=clamp((r-b-12)/60,0,1);d[i]=mix(r,r*skinShade,amount);d[i+1]=mix(g,g*skinShade,amount);d[i+2]=mix(b,b*skinShade,amount)
   }
  }
  c.putImageData(img,0,0);atlasVariants.set(key,off);return off
 }catch{return photo}
}
// Print jersey identity into a pose-local texture before the athlete mesh is
// deformed. Original blue material acts as a cloth mask; ink cannot float
// over skin, other athletes or the transparent edges of an animated pose.
const jerseyTextures=new Map();
function jerseyTexture(atlas,p,index,mirror){
 const a=ATHLETES[index],[bx,by,w,h]=a.box,number=Number(p.number);
 const fallback={image:atlas,ox:0,oy:0};
 if(!number)return fallback;
 const key=[p.team,number,index,Number(mirror)].join(':');
 if(jerseyTextures.has(key))return jerseyTextures.get(key);
 try{
  const make=()=>{const v=root.document.createElement('canvas');v.width=w;v.height=h;return v};
  const cloth=make(),c=cloth.getContext('2d',{willReadFrequently:true}),mark=make(),m=mark.getContext('2d',{willReadFrequently:true});
  c.drawImage(atlas,bx,by,w,h,0,0,w,h);
  const img=c.getImageData(0,0,w,h),d=img.data;
  m.drawImage(index>=8?athletePhotoB:athletePhoto,bx,by,w,h,0,0,w,h);
  const source=m.getImageData(0,0,w,h).data;
  m.clearRect(0,0,w,h);
  m.save();m.translate(a.tag[0]-bx,a.tag[1]-by);m.rotate(a.angle);m.scale(mirror?-1:1,1);
  m.textAlign='center';m.textBaseline='middle';m.fillStyle='#fff';
  m.font='bold 13px Arial, sans-serif';m.fillText(p.team==='you'?'BALLZ':'RIVALS',0,-29);
  m.font='bold 43px Arial, sans-serif';m.fillText(String(number),0,4);m.restore();
  const ink=m.getImageData(0,0,w,h).data;
  for(let i=0;i<d.length;i+=4){
   if(!ink[i+3]||!d[i+3])continue;
   const mask=clamp((source[i+2]-source[i]-8)/24,0,1)*clamp((source[i+2]-source[i+1]-3)/14,0,1);
   const alpha=ink[i+3]/255*mask,shade=clamp(.73+(d[i]*.21+d[i+1]*.72+d[i+2]*.07)/255*.44,.73,1);
   d[i]=mix(d[i],248*shade,alpha);d[i+1]=mix(d[i+1],249*shade,alpha);d[i+2]=mix(d[i+2],243*shade,alpha);
  }
  c.putImageData(img,0,0);
  const texture={image:cloth,ox:bx,oy:by};
  if(jerseyTextures.size>=48)jerseyTextures.delete(jerseyTextures.keys().next().value);
  jerseyTextures.set(key,texture);return texture;
 }catch{return fallback}
}
function selectAthletePose(p){
 const action=p.action,q=p.gait||{},progress=p.shootProgress||0,ballY=p.ballY??.91,id=Number(p.number),dark=[5,12,23].includes(id),second=loaded(athletePhotoB),run=second&&!p.noMotion&&q.effort>.38,step=!p.noMotion&&Math.sin(q.phase||0)<0;
 let pick;
 if(p.running&&second&&!p.noMotion)return {index:p.back===false?13:9,mirror:step};
 if(p.back!==false){
  if(action==='shoot'&&progress>=.62)pick={index:second?8:0,mirror:false};
  else if(action==='shoot'||action==='contest'||action==='celebrate')pick={index:2,mirror:false};
  else if(action==='pass')pick={index:3,mirror:(p.passSide||1)<0};
  else if(action==='receive'||action==='gather'&&progress<.70)pick={index:second?10:3,mirror:(p.passSide||1)<0};
  else if(action==='gather')pick={index:2,mirror:false};
  else if(action==='defend')pick={index:second?11:0,mirror:false};
  else if(action==='dribble')pick={index:ballY<.70?1:run?9:0,mirror:p.handSide<0};
  else pick={index:run?9:second&&(dark||id===11)?8:0,mirror:run?step:id===11}
 }else{
  if(action==='shoot'&&progress>=.62)pick={index:second?12:7,mirror:false};
  else if(['contest','shoot','celebrate'].includes(action)||action==='gather'&&progress>=.65)pick={index:5,mirror:false};
  else if(action==='gather'||action==='receive'||action==='pass')pick={index:second?15:4,mirror:false};
  else if(action==='dribble')pick={index:ballY<.75?6:run?13:7,mirror:p.handSide===1};
  else if(action==='defend')pick={index:second&&(Math.abs(q.lateral||0)>.18||id===23)?14:4,mirror:(q.lateral||0)<0||id===23};
  else pick={index:run?13:second&&dark?12:7,mirror:run&&step}
 }
 return pick
}
// The photo poses have their own anatomical attachment points. Deform the
// actual texture, not the old fallback skeleton. Hand and shoe sockets use
// the same mapping as the textured athlete and remain valid across mirroring.
const SOCKETS=[
 [[84,249],[305,245],[81,435],[313,435]], [[428,238],[696,345],[469,421],[650,432]],
 [[943,18],[993,20],[932,436],[978,436]], [[1350,161],[1430,132],[1245,438],[1394,441]],
 [[33,769],[365,766],[59,954],[353,955]], [[516,489],[648,488],[546,951],[605,951]],
 [[811,840],[1102,897],[852,963],[1085,953]], [[1244,810],[1456,814],[1238,960],[1441,959]],
 [[105,273],[289,115],[136,456],[260,456]], [[489,212],[647,164],[563,463],[539,394]],
 [[981,153],[1021,124],[880,443],[997,452]], [[1179,278],[1505,284],[1200,442],[1455,442]],
 [[115,777],[289,775],[154,980],[231,955]], [[520,679],[624,738],[580,964],[546,885]],
 [[780,797],[1124,775],[816,962],[1094,955]], [[1300,655],[1377,656],[1251,978],[1430,972]]
];
function spriteRig(g,p,pick=selectAthletePose(p)){
 const {index,mirror}=pick,a=ATHLETES[index],atlas=athleteAtlas(p.team,p.number,index>=8);if(!atlas)return null;
 const q=p.gait||{effort:0,phase:0,lateral:0,forward:0},motion=!p.noMotion,effort=motion?q.effort||0:0,cycle=(q.phase||0),step=Math.sin(cycle)*effort,beat=p.idlePhase||0,action=p.action;
 const groundPoint=g.point(p.x,0,p.z),number=Number(p.number),isTall=number===11||number===23,pose=poseAthlete(p);
 const jump=motion?(action==='shoot'?pose.lift:action==='celebrate'?0:action==='contest'?Math.max(0,Math.sin(beat*2.6))*.07:0):0;
 const height=a.height*(isTall?1.055:number===5||number===12?.975:1)+(motion?Math.sin(beat)*.009:0);
 const foot=g.point(p.x,jump,p.z),head=g.point(p.x,height+jump,p.z),sy=(foot.y-head.y)/(a.foot[1]-a.top),sx=sy*(isTall?.94:1),sign=mirror?-1:1;
 if(!Number.isFinite(sy)||sy<=0)return null;
 const total=a.foot[1]-a.top,mid=a.foot[0],anchors=SOCKETS[index],lean=motion?clamp((q.lateral||0)*.052+step*.023,-.075,.075)*groundPoint.s:0;
 const dribble=action==='dribble',guard=action==='defend'||action==='contest',run=!!p.running||action==='idle'&&effort>.12,activeWrist=(p.handSide||1)*sign>0?1:0;
 // Each arm and each leg receives a distinct weighted local displacement.
 // These small joint excursions preserve fabric/anatomy and eliminate the
 // "whole cutout sliding" effect. Feet alternate stance instead of bouncing
 // the entire torso; arms counter-swing and react to the ball independently.
 const d=anchors.map(([x,y],i)=>{
  const side=i%2?1:-1,wave=Math.sin(cycle+(i%2?Math.PI:0));
  let dx=0,dy=0;
  if(motion&&i>=2){dx=side*total*.014*effort+wave*total*(run?.052:.028)*effort;dy=-Math.max(0,Math.cos(cycle+(i%2?Math.PI:0)))*effort*total*(run?.108:guard?.025:.058)}
  if(motion&&i<2){
   dx=side*total*(guard?.014:.006)*Math.sin(beat*2.1+i*2.7);
   dy=(run?wave*.045*effort:Math.sin(beat*1.8+i)*.012)*total;
   if(guard){dx+=side*total*.024*Math.sin(beat*1.45+i);dy-=total*.043*Math.max(0,Math.sin(beat*1.9+i*2.7))}
  }
  // Move the dribbling hand to the real rendered ball height. Front poses
  // have their right hand on the other side of the texture.
  if(dribble&&i===activeWrist){
   const rest=(a.foot[1]-y)/total*height,target=clamp((p.ballY??.91)+.15,.40,1.10);
   dy=clamp((rest-target)/height,-.31,.16)*total;
   dx+=total*.025*(1-clamp((p.ballY??.91)/.91,0,1));
  }
  if(action==='shoot'&&i<2&&motion&&[2,5].includes(index)){const recovery=smooth(clamp(((p.shootProgress||0)-.38)/.64,0,1));dy=total*(.025*Math.sin(beat*2+i)+recovery*.22);dx+=side*total*recovery*.085;}
  return {x,y,dx,dy,r:i<2?total*.23:total*.28}
 });
 function map(x,y){
  const r=clamp((a.foot[1]-y)/total,0,1);
  let ox=lean*sign*r*r/sx+step*total*.012*Math.sin(r*Math.PI),oy=0;
  for(const j of d){const dist=Math.hypot((x-j.x)/j.r,(y-j.y)/j.r),weight=Math.max(0,1-dist);ox+=j.dx*weight*weight;oy+=j.dy*weight*weight}
  return {x:foot.x+sign*((x-mid+ox)*sx),y:foot.y+(y-a.foot[1]+oy)*sy};
 }
 const [bx,by,bw,bh]=a.box;
 const xs=[bx,bx+bw/3,bx+bw*2/3,bx+bw],ys=Array.from({length:6},(_,i)=>by+bh*i/5);
 // Put a mesh vertex exactly on the dribble wrist so the ball and hand
 // stay attached even at the top of a bounce, rather than approximating
 // a joint from tiny screen-space offsets.
 if(dribble){
  const [hx,hy]=anchors[activeWrist];
  const pin=(v,q)=>{let index=1;for(let i=2;i<v.length-1;i++)if(Math.abs(v[i]-q)<Math.abs(v[index]-q))index=i;if(q>v[0]+2&&q<v.at(-1)-2)v[index]=q;v.sort((a,b)=>a-b)};
  pin(xs,hx);pin(ys,hy);
 }
 function mapped(x,y){
  const idx=(v,q)=>Math.max(0,v.findIndex((x,i)=>i>0&&q<=x)-1),ix=x>=xs.at(-1)?xs.length-2:idx(xs,x),iy=y>=ys.at(-1)?ys.length-2:idx(ys,y);
  const x0=xs[ix],x1=xs[ix+1],y0=ys[iy],y1=ys[iy+1],fx=clamp((x-x0)/(x1-x0),0,1),fy=clamp((y-y0)/(y1-y0),0,1),A=map(x0,y0),D=map(x1,y1),B=fy<=fx?map(x1,y0):map(x0,y1),a0=1-Math.max(fx,fy),a1=Math.abs(fx-fy),a2=Math.min(fx,fy);
  return {x:A.x*a0+B.x*a1+D.x*a2,y:A.y*a0+B.y*a1+D.y*a2};
 }
 const [left,right]=anchors.slice(0,2).map(v=>mapped(...v)),hands=left.x<right.x?[left,right]:[right,left];
 function socket(which=p.handSide||1,held=false){
  // Gather/pass/shot hands converge around the actual pictured wrists.
  if(held){if(index===2||index===5)return {x:(left.x+right.x)/2,y:Math.min(left.y,right.y)-groundPoint.s*.07};
   if(index===10||index===3)return {x:(left.x+right.x)/2,y:(left.y+right.y)/2-groundPoint.s*.025};
   if(index===15)return {x:(left.x+right.x)/2,y:(left.y+right.y)/2+groundPoint.s*.04}}
  const v=hands[which<0?0:1];return {x:v.x,y:v.y+groundPoint.s*.115}
 }
 return {index,mirror,atlas,material:jerseyTexture(atlas,p,index,mirror),a,map,mapped,xs,ys,socket,groundPoint,foot,sx,sy,sign,effort,step,anchors};
}
// Piecewise-affine textured mesh; shared vertices keep limbs attached. The
// narrow seam overlap is below a screen pixel and avoids cracks in motion.
function textureTriangle(c,atlas,src,dst,ox=0,oy=0){
 const [a,b,d]=src,[A,B,D]=dst,ux=b.x-a.x,uy=b.y-a.y,vx=d.x-a.x,vy=d.y-a.y,det=ux*vy-uy*vx;
 if(Math.abs(det)<1e-6)return;
 const ax=((B.x-A.x)*vy-(D.x-A.x)*uy)/det,bx=((B.y-A.y)*vy-(D.y-A.y)*uy)/det,
  cx=((D.x-A.x)*ux-(B.x-A.x)*vx)/det,dx=((D.y-A.y)*ux-(B.y-A.y)*vx)/det;
 const tx=A.x-ax*a.x-cx*a.y,ty=A.y-bx*a.x-dx*a.y;
 const mid={x:(A.x+B.x+D.x)/3,y:(A.y+B.y+D.y)/3};
 c.save();path(c,dst.map(p=>({x:p.x+(p.x-mid.x)*.012,y:p.y+(p.y-mid.y)*.012})),true);c.clip();
 c.transform(ax,bx,cx,dx,tx,ty);
 const x=Math.min(a.x,b.x,d.x),y=Math.min(a.y,b.y,d.y),w=Math.max(a.x,b.x,d.x)-x,h=Math.max(a.y,b.y,d.y)-y;
 c.drawImage(atlas,x-ox,y-oy,w,h,x,y,w,h);c.restore()
}
function spriteAthlete(c,g,p){
 const rig=p.rig||spriteRig(g,p);if(!rig)return false;
 const {material,a,map,groundPoint,foot,sx,sy,sign}=rig,{x,z,team,controlled}=p;
 const {image,ox,oy}=material;
 if(groundPoint.depth<.72||groundPoint.x<-g.w*.3||groundPoint.x>g.w*1.3)return true;
 const [bx,by,bw,bh]=a.box,dx=(bx-a.foot[0])*sx,dy=(by-a.foot[1])*sy,dw=bw*sx,dh=bh*sy;
 projectShadow(c,g,x,z,.48);
 c.save();c.translate(groundPoint.x,groundPoint.y+1);c.scale(sign,-.18);c.globalAlpha=.05;c.drawImage(image,bx-ox,by-oy,bw,bh,dx,dy,dw,dh);c.restore();
 for(const j of rig.anchors.slice(2)){const f=rig.mapped(...j);const v=g.atDepth(f.x,groundPoint.y,z);projectShadow(c,g,v.x,z,.14)}
 if(team==='you'&&controlled){
  const rr=clamp(groundPoint.s*.39,10,53);c.save();c.globalAlpha=.95;ellipse(c,groundPoint.x,groundPoint.y+groundPoint.s*.06,rr,rr*.25,'#57dcff15');
  c.strokeStyle='#8be9ff';c.lineWidth=Math.max(1.5,groundPoint.s*.021);c.beginPath();c.ellipse(groundPoint.x,groundPoint.y+groundPoint.s*.06,rr,rr*.25,0,0,TAU);c.stroke();
  // Two bright markers indicate the selected athlete, even over hardwood.
  for(const xx of [-1,1])circle(c,groundPoint.x+rr*xx,groundPoint.y+groundPoint.s*.06,2.2,'#f5fcff');c.restore()
 }
 // Smaller sprites need less tessellation. Fine mesh nearby; coarse mesh
 // at the far basket. This avoids a heavyweight graphics engine.
 const {xs,ys}=rig,nx=xs.length-1,ny=ys.length-1,grid=[];
 for(let j=0;j<=ny;j++){grid[j]=[];for(let i=0;i<=nx;i++){const v={x:xs[i],y:ys[j]};grid[j][i]={v,p:map(v.x,v.y)}}}
 for(let j=0;j<ny;j++)for(let i=0;i<nx;i++){const q=grid[j][i],r=grid[j][i+1],s=grid[j+1][i],t=grid[j+1][i+1];for(const tri of [[q,r,t],[q,t,s]])textureTriangle(c,image,tri.map(v=>v.v),tri.map(v=>v.p),ox,oy)}
 return true
}

function shadeColor(rgb,light){return 'rgb('+rgb.map(v=>Math.round(clamp(v*light,0,255))).join(',')+')'}
function athlete(c,g,player){
 if(spriteAthlete(c,g,player))return;
 const {x,z,team,gait,back=true,action='idle',ballY=.85,shootProgress=0,noMotion=false,handSide=1,handX=.48,number:jerseyNumber=null,controlled=team==='you',passSide=1,passProgress=0,idlePhase=0}=player;
 const p=g.point(x,0,z);if(p.depth<.72||p.x<-g.w*.3||p.x>g.w*1.3)return;
 const scale=p.s,blue=team==='you',variant=(Number(jerseyNumber)||2)%3,skin=[[177,115,79],[142,89,61],[218,157,113]][variant],
  jersey=blue?[20,105,190]:[180,37,62],trim=blue?[142,220,252]:[255,189,177],hair=[[38,27,24],[24,20,20],[63,43,32]][variant],
  sole=[224,232,237],sneaker=blue?[24,39,62]:[52,29,40],pose=poseAthlete({gait,back,action,ballY,shootProgress,noMotion,handSide,handX,passSide,passProgress,idlePhase}),parts=[];
 const P=pt=>g.point(x+pt[0],pt[1],z+pt[2]),V=(a,b,t)=>a.map((v,i)=>mix(v,b[i],t)),add=(a,b)=>a.map((v,i)=>v+b[i]);
 const mat=(a,b,rgb)=>gradient(c,a.x,a.y,b.x,b.y,[[0,shadeColor(rgb,.70)],[.24,shadeColor(rgb,.94)],[.44,shadeColor(rgb,1.045)],[.74,shadeColor(rgb,.91)],[1,shadeColor(rgb,.69)]]);
 const push=(depth,draw)=>parts.push({depth,draw});
 projectShadow(c,g,x,z,.54);
 const ring=(center,rx,ry,col,depthBias=0,detail=null)=>{
  const q=P(center),a=rx*q.s,b=ry*q.s;if(q.depth<.5||a<.25||b<.25)return;
  push(q.depth+depthBias,()=>{const light=c.createRadialGradient(q.x-a*.29,q.y-b*.38,0,q.x,q.y,Math.max(a,b)*1.23);light.addColorStop(0,shadeColor(col,1.16));light.addColorStop(.56,shadeColor(col,.94));light.addColorStop(1,shadeColor(col,.55));ellipse(c,q.x,q.y,a,b,light);detail?.(q,a,b)});
 };
 // Tapered round-edged skin, fabric and shoe volumes. End caps overlap
 // neighboring joints rather than creating square elbows or knees.
 function limb(a,b,ra,rb,col,{bias=0,edge=false,flatEnd=false,hemColor=null}={}){
  const A=P(a),B=P(b);if(Math.min(A.depth,B.depth)<.5)return;const ar=ra*A.s,br=rb*B.s,dx=B.x-A.x,dy=B.y-A.y,len=Math.hypot(dx,dy);
  if(len<.8){ring(V(a,b,.5),Math.max(ra,rb),Math.max(ra,rb),col,bias);return}
  const ux=dx/len,uy=dy/len,nx=-uy,ny=ux,mx=(A.x+B.x)/2,my=(A.y+B.y)/2,r=(ar+br)*.5,shadowA={x:mx-nx*r,y:my-ny*r},shadowB={x:mx+nx*r,y:my+ny*r};
  push((A.depth+B.depth)*.5+bias,()=>{
   c.beginPath();c.moveTo(A.x+nx*ar,A.y+ny*ar);c.quadraticCurveTo(mx+nx*r*1.07,my+ny*r*1.07,B.x+nx*br,B.y+ny*br);
   if(flatEnd)c.quadraticCurveTo(B.x+ux*br*.12,B.y+uy*br*.12,B.x-nx*br,B.y-ny*br);
   else{c.quadraticCurveTo(B.x+ux*br*.91+nx*br*.8,B.y+uy*br*.91+ny*br*.8,B.x+ux*br*.85,B.y+uy*br*.85);
   c.quadraticCurveTo(B.x+ux*br*.91-nx*br*.8,B.y+uy*br*.91-ny*br*.8,B.x-nx*br,B.y-ny*br)}
   c.quadraticCurveTo(mx-nx*r*1.07,my-ny*r*1.07,A.x-nx*ar,A.y-ny*ar);
   c.quadraticCurveTo(A.x-ux*ar*.84-nx*ar*.9,A.y-uy*ar*.84-ny*ar*.9,A.x-ux*ar*.85,A.y-uy*ar*.85);
   c.quadraticCurveTo(A.x-ux*ar*.84+nx*ar*.9,A.y-uy*ar*.84+ny*ar*.9,A.x+nx*ar,A.y+ny*ar);c.closePath();
   c.fillStyle=mat(shadowA,shadowB,col);c.fill();if(edge){c.strokeStyle=shadeColor(col,.68);c.lineWidth=Math.max(.45,r*.04);c.stroke()}
   if(hemColor){stroke(c,[{x:B.x+nx*br*.90-ux*1.2,y:B.y+ny*br*.90-uy*1.2},{x:B.x-nx*br*.90-ux*1.2,y:B.y-ny*br*.90-uy*1.2}],shadeColor(hemColor,.88),Math.max(.9,br*.15))}
  });
 }
 // High-top sneakers use the projected foot direction, with a low sole
 // and fabric upper. A grounded flat edge prevents rounded 'floating' feet.
 function shoe(a,t){
  const A=P(a),T=P(t),S=P([a[0],Math.max(.012,a[1]-.088),a[2]]),E=P([t[0],Math.max(.008,t[1]-.055),t[2]]);
  const r=A.s*.091,hy=Math.max(S.y,E.y),cx=(A.x+T.x)/2,dy=Math.abs(S.y-E.y),rx=Math.max(r*.95,Math.abs(A.x-T.x)*.5+r*.71),ry=Math.max(r*.40,dy*.5+r*.17);
  if(r<.5||Math.min(A.depth,T.depth)<.5)return;
  push(Math.min(A.depth,T.depth)-.085,()=>{
   const base=hy+r*.025,top=base-r*1.05;const left=cx-rx,right=cx+rx;
   c.beginPath();c.moveTo(left,base-r*.12);c.quadraticCurveTo(left,base+r*.11,cx,base+r*.11);c.quadraticCurveTo(right,base+r*.11,right,base-r*.13);
   c.lineTo(right,base-r*.33);c.lineTo(left,base-r*.33);c.closePath();c.fillStyle=shadeColor(sole,.90);c.fill();c.strokeStyle='#162538';c.lineWidth=Math.max(.5,r*.05);c.stroke();
   c.beginPath();c.moveTo(left,base-r*.23);c.quadraticCurveTo(left-r*.05,top+ry*.45,cx-rx*.68,top+ry*.17);c.quadraticCurveTo(cx,top-r*.29,cx+rx*.63,top+ry*.22);
   c.quadraticCurveTo(right+r*.04,top+ry*.43,right,base-r*.23);c.quadraticCurveTo(cx,base-r*.11,left,base-r*.23);c.closePath();c.fillStyle=mat({x:left,y:base},{x:right,y:base},sneaker);c.fill();
   stroke(c,[{x:cx-rx*.70,y:base-r*.45},{x:cx+rx*.65,y:base-r*.45}],shadeColor(sole,.87),Math.max(.7,r*.10));
   if(!back)for(let i=0;i<2;i++)stroke(c,[{x:cx-rx*.28,y:top+r*.23+i*r*.15},{x:cx+rx*.28,y:top+r*.23+i*r*.15}],shadeColor(sole,.78),Math.max(.5,r*.075));
  });
 }
 const {hips,knees,ankles,toes,shoulders,elbows,hands,hipY,shoulderY,head,lean,face:dir}=pose;
 for(let i=0;i<2;i++){
  const side=i===0?-1:1,h=hips[i],k=knees[i],a=ankles[i],t=toes[i],sh=shoulders[i],e=elbows[i],hand=hands[i],hem=V(h,k,.55);
  projectShadow(c,g,x+a[0],z+a[2],.115);
  // Leg skin and fabric overlap at the hems; a thin cuff is fabric, not a joint.
  limb(h,k,.100,.074,skin,{bias:.045});limb(k,a,.078,.050,skin);
  limb(h,hem,.131,.117,jersey,{bias:-.015,edge:true,flatEnd:true,hemColor:trim});
  limb(add(a,[0,.105,0]),a,.051,.054,sole,{bias:-.03,flatEnd:true});
  shoe(a,t);
  limb(sh,e,.083,.067,skin,{bias:.008});limb(e,hand,.066,.042,skin,{bias:-.012});ring(hand,.053,.063,skin,-.026);
 }
 // The jersey outline follows the shoulders and waist in perspective.
 const torsoZ=lean*.55,topY=shoulderY+.075,waist=hipY-.025,front=-.122;
 const at=(a,b,zz=torsoZ)=>P([a,b,zz]),left=at(-.255,shoulderY),right=at(.255,shoulderY),tl=at(-.105,topY,lean),tr=at(.105,topY,lean),
  wl=at(-.159,waist,0),wr=at(.159,waist,0),ml=at(-.188,mix(waist,shoulderY,.48)),mr=at(.188,mix(waist,shoulderY,.48)),center=at(0,mix(waist,shoulderY,.5));
 push(center.depth-.038,()=>{
  c.beginPath();c.moveTo(tl.x,tl.y);c.quadraticCurveTo((left.x+tl.x)/2,left.y-2,left.x,left.y);
  c.quadraticCurveTo(left.x+scale*.011,left.y+scale*.14,ml.x,ml.y);c.lineTo(wl.x,wl.y);c.quadraticCurveTo(center.x,(wl.y+wr.y)/2+scale*.025,wr.x,wr.y);
  c.lineTo(mr.x,mr.y);c.quadraticCurveTo(right.x-scale*.013,right.y+scale*.14,right.x,right.y);c.quadraticCurveTo((right.x+tr.x)/2,right.y-2,tr.x,tr.y);
  const neck=at(0,topY-.065,lean);c.quadraticCurveTo(neck.x,neck.y,tr.x-(tr.x-tl.x),tl.y);c.closePath();
  c.fillStyle=mat(left,right,jersey);c.fill();c.strokeStyle=shadeColor(jersey,.55);c.lineWidth=Math.max(.6,scale*.009);c.stroke();
  // Mesh-textile piping on arm openings, soft waist fold and neck.
  stroke(c,[left,at(-.217,shoulderY-.14),at(-.195,shoulderY-.24)],shadeColor(trim,.97),Math.max(1,scale*.017));
  stroke(c,[right,at(.217,shoulderY-.14),at(.195,shoulderY-.24)],shadeColor(trim,.80),Math.max(1,scale*.017));
  stroke(c,[at(-.178,shoulderY-.26),wl],shadeColor(jersey,.74),Math.max(.7,scale*.012));
  stroke(c,[at(.178,shoulderY-.26),wr],shadeColor(jersey,.74),Math.max(.7,scale*.012));
  c.beginPath();c.moveTo(tl.x,tl.y);c.quadraticCurveTo(neck.x,neck.y,tr.x,tr.y);c.strokeStyle=shadeColor(trim,1.02);c.lineWidth=Math.max(1,scale*.024);c.stroke();
  stroke(c,[wl,at(0,waist-.008,0),wr],shadeColor(jersey,.66),Math.max(.9,scale*.016));
  const num=at(0,mix(hipY,shoulderY,.55),front+torsoZ);
  if(scale>24){
   c.font='800 '+Math.max(5,scale*.078)+'px system-ui';c.textAlign='center';c.textBaseline='middle';c.fillStyle='#eef9ffd9';c.fillText(blue?'BALLZ':'RIVALS',num.x,num.y-scale*.14);
   c.font='900 '+Math.max(9,scale*.235)+'px system-ui';c.strokeStyle=blue?'#113c62':'#713047';c.lineWidth=Math.max(.6,scale*.011);c.strokeText(jerseyNumber??(blue?'2':'8'),num.x,num.y+scale*.018);c.fillStyle='#f4fbff';c.fillText(jerseyNumber??(blue?'2':'8'),num.x,num.y+scale*.018)
  }
 });
 limb([0,shoulderY+.015,lean],[head[0],head[1]-.096,head[2]],.074,.066,skin,{bias:-.02});
 // Individual head shape with shaved hairline, jaw, ears and small facial
 // details on front-facing rivals. All are original vector artwork.
 const h=P(head),rx=h.s*.113,ry=h.s*.145;
 push(h.depth-.075,()=>{
  c.save();c.translate(h.x,h.y);c.scale(rx,ry);
  const skinLight=c.createRadialGradient(-.30,-.45,.02,.10,.10,1.27);skinLight.addColorStop(0,shadeColor(skin,1.08));skinLight.addColorStop(.58,shadeColor(skin,.98));skinLight.addColorStop(1,shadeColor(skin,.77));
  ellipse(c,-1.02,.04,.21,.27,shadeColor(skin,.84));ellipse(c,1.02,.04,.21,.27,shadeColor(skin,.73));
  c.beginPath();c.moveTo(0,-1);c.bezierCurveTo(.78,-1,1.04,-.57,.99,.12);c.bezierCurveTo(.87,.73,.55,.98,0,1);c.bezierCurveTo(-.55,.98,-.87,.73,-.99,.12);c.bezierCurveTo(-1.04,-.57,-.78,-1,0,-1);c.closePath();c.fillStyle=skinLight;c.fill();
  c.save();c.clip();const hairLight=c.createLinearGradient(-.8,-1,.9,.55);hairLight.addColorStop(0,shadeColor(hair,1.43));hairLight.addColorStop(.55,shadeColor(hair,1));hairLight.addColorStop(1,shadeColor(hair,.62));
  c.beginPath();c.moveTo(-1.1,-.10);c.quadraticCurveTo(-.90,-.44,-.83,-.49);c.quadraticCurveTo(0,back?.04:-.62,.83,-.49);c.quadraticCurveTo(.90,-.44,1.1,-.10);c.lineTo(1.3,-1.2);c.lineTo(-1.3,-1.2);c.closePath();c.fillStyle=hairLight;c.fill();
  if(variant===1){for(let i=0;i<5;i++)ellipse(c,-.72+i*.36,-.88,.24,.23,shadeColor(hair,1.11+(i%2)*.12))}
  if(!back){
   const facial=shadeColor(hair,.85);for(const a of [-1,1]){ellipse(c,a*.39,-.17,.19,.045,facial);ellipse(c,a*.39,-.06,.075,.049,'#211f21')}
   c.beginPath();c.moveTo(.04,-.10);c.quadraticCurveTo(.12,.16,-.09,.24);c.strokeStyle=shadeColor(skin,.71);c.lineWidth=.058;c.stroke();c.beginPath();c.moveTo(-.20,.47);c.quadraticCurveTo(0,.51,.20,.46);c.strokeStyle=shadeColor(skin,.55);c.lineWidth=.065;c.stroke()
  }
  c.restore();c.restore()
 });
 parts.sort((a,b)=>b.depth-a.depth);for(const part of parts)part.draw();
 if(blue&&controlled){const y=p.y+scale*.105,r=scale*.40;c.save();ellipse(c,p.x,y,r,r*.25,'#5ac8ff25');c.strokeStyle='#071c31b0';c.lineWidth=Math.max(3,scale*.045);c.beginPath();c.ellipse(p.x,y,r,r*.25,0,0,TAU);c.stroke();c.strokeStyle='#bbf1ff';c.lineWidth=Math.max(1.7,scale*.021);c.beginPath();c.ellipse(p.x,y,r,r*.25,0,0,TAU);c.stroke();c.restore()}
}
function ball(c,g,x,y,z,axis){
 const p=g.point(x,y,z);if(p.depth<.65)return;
 projectShadow(c,g,x,z,.20);const r=clamp(p.s*BALL_R,5,g.h*.085);
 // Same exact pose object delivered to the separate gesture coach.
 if(!root.BallZBallSkins?.drawAxis?.(c,p.x,p.y,r,axis,'hoop','full-court'))root.BallZLivingBall?.draw?.(c,p.x,p.y,r,axis);
}
// Presentation-only impact points. A long ball contacts the far lip and
// caroms away from the cylinder; a short ball never travels into the net.
// The model still decides whether a shot scores (including rim-out grades).
function shotEndpoint(result={}){
 const offset=result.offset||0,depth=result.depth||0;
 if(result.make!==false)return {offset,depth:clamp(depth,-.10,.10)};
 if(result.kind==='long'){
  const x=clamp(offset,-.23,.23);
  return {offset:x,depth:Math.sqrt(RIM_R*RIM_R-x*x)};
 }
 if(result.kind==='short')return {offset,depth:Math.min(depth,-RIM_R-BALL_R-.14)};
 if(result.kind==='rim-out')return {offset:Math.sign(offset||1)*Math.max(Math.abs(offset),RIM_R),depth:0};
 return {offset:Math.sign(offset||1)*Math.max(Math.abs(offset),RIM_R+BALL_R+.16),depth:0};
}
function shotPosition(origin,u,offset=0,depth=0){u=clamp(u,0,1);return {x:mix(origin.x,offset,u),y:mix(origin.y,RIM_Y,u)+Math.sin(Math.PI*u)*1.80,z:mix(origin.z,RIM_Z+depth,u)}}
// A gentle camera advance follows the actual result-dependent trajectory,
// but returns to the shooter before interactive defense begins.
function shotCameraTarget(shooter,flight,feedback){
 const weight=smooth(clamp(feedback/.45,0,1))*(1-smooth(clamp((feedback-1.08)/.57,0,1)));
 return {x:mix(shooter.x,flight.x,.62*weight),
  z:shooter.z+Math.max(0,Math.min(1.55,(flight.z-shooter.z)*.48))*weight,
  zoom:1+.045*weight};
}
// Preserve the visible ball, board and shooter's footing instead of blindly
// zooming into a hoop. Projection changes only in non-interactive flight.
function shotFrameGeometry(w,h,x,z,opts,flight,shooter){
 const g=cameraGeometry(w,h,x,z,opts),points=[
  g.point(flight.x,flight.y+BALL_R,flight.z),g.point(flight.x,flight.y-BALL_R,flight.z),
  g.point(flight.x-BALL_R,flight.y,flight.z),g.point(flight.x+BALL_R,flight.y,flight.z),
  g.point(-1.12,4.17,RIM_Z+.42),g.point(1.12,4.17,RIM_Z+.42),
  g.point(shooter.x,0,shooter.z)];
 let scale=1;const cx=w*.5,cy=h*.455,top=w>=1000&&h>=540&&w>=h?h*.14:h*.055;
 for(const p of points){if(p.depth<=.65)continue;
  const dx=p.x-cx,dy=p.y-cy;
  if(dx)scale=Math.min(scale,(w*.46)/Math.abs(dx));
  if(dy<0)scale=Math.min(scale,(cy-top)/-dy);
  if(dy>0)scale=Math.min(scale,(h*.95-cy)/dy);
 }
 return scale<1?cameraGeometry(w,h,x,z,{...opts,zoom:opts.zoom*Math.max(.60,scale)}):g;
}
// Visual-only ballistic motion: one real floor contact and a damped bounce.
// Never let the ball's center penetrate the hardwood.
function floorBounce(y,vy,t,gravity=9.8){
 const hit=(vy+Math.sqrt(vy*vy+2*gravity*Math.max(0,y-BALL_R)))/gravity;
 if(t<=hit)return Math.max(BALL_R,y+vy*t-.5*gravity*t*t);
 const speed=Math.max(0,gravity*hit-vy)*.31,age=t-hit;
 return Math.max(BALL_R,BALL_R+speed*age-.5*gravity*age*age);
}
function shotFlightPosition(origin,feedback,result){
 const end=shotEndpoint(result||{}),hit=shotPosition(origin,feedback/SHOT_CONTACT,end.offset,end.depth);
 if(feedback<=SHOT_CONTACT)return hit;
 const elapsed=feedback-SHOT_CONTACT;
 if(result?.make===false){
  const side=Math.sign(end.offset||origin.x||1),contact=result.kind==='rim-out'||result.kind==='long',
   lateral=result.kind==='long'?1.85:result.kind==='rim-out'?1.65:result.kind==='wide'?.85:.16;
  // The lip pushes the ball out, while a short shot falls on the near side.
  const dz=result.kind==='long'?.14:result.kind==='short'?-1.05:contact?-.20:.36;
  return {x:hit.x+side*elapsed*lateral,y:floorBounce(RIM_Y,contact?1.65:-1.5,elapsed),z:hit.z+elapsed*dz}
 }
 // Pass cleanly through the net before the ball hits and rebounds off the floor.
 return {x:mix(hit.x,0,clamp(elapsed/.12,0,1)),y:floorBounce(RIM_Y,-2.4,elapsed),z:mix(hit.z,RIM_Z,clamp(elapsed/.12,0,1))}
}
// The ball has already been intercepted or deflected by the model.
function defensiveBallPosition(start,receiver,feedback,kind){
 const u=smooth(clamp(feedback/STEAL_RECEIVE,0,1));
 if(kind==='steal')return u===1?{...receiver}:{x:mix(start.x,receiver.x,u),y:mix(start.y,receiver.y,u)+Math.sin(Math.PI*u)*.44,z:mix(start.z,receiver.z,u)};
 if(kind==='block'){
  if(feedback<=BLOCK_CONTACT){const v=clamp(feedback/BLOCK_CONTACT,0,1);return {x:mix(start.x,receiver.x,v),y:mix(start.y,receiver.y,v)+Math.sin(Math.PI*v)*.20,z:mix(start.z,receiver.z,v)}}
  const age=feedback-BLOCK_CONTACT,dir=Math.sign(start.x-receiver.x||1);
  return {x:receiver.x+dir*age*1.75,y:floorBounce(receiver.y,1.25,age),z:receiver.z-age*1.35};
 }
 return start;
}
function safePassTag(g,receiver,w,h,avoid){
 const anchor=g.point(receiver.x,0.16,receiver.z),fs=clamp(anchor.s*.17,12,19),tw=fs*3.6,th=fs*1.65;
 const choices=[[anchor.x+tw*.68,anchor.y-th*.68],[anchor.x-tw*.68,anchor.y-th*.68],[anchor.x,anchor.y-th*1.7],[anchor.x,anchor.y+th*.52]];
 for(const [x,y] of choices){
  const box={left:x-tw/2,right:x+tw/2,top:y-th/2,bottom:y+th/2};
  if(box.left<6||box.right>w-6||box.top<8||box.bottom>h-45||avoid&&box.left<avoid.right+6&&box.right>avoid.left-6&&box.top<avoid.bottom+6&&box.bottom>avoid.top-6)continue;
  return {x,y,fs,tw,th,anchor};
 }
 return null;
}
// Color labels travel with the receiver's jersey. Use the actual head
// projection, and relocate around the coach, score area and other tags.
function safeReceiverTag(g,receiver,w,h,avoids=[]){
 const anchor=g.point(receiver.x,2.40,receiver.z),fs=clamp(anchor.s*.24,15,24),tw=fs*4.2,th=fs*1.62;
 const offsets=[[0,-th*.60],[-tw*.63,-th*.60],[tw*.63,-th*.60],[0,-th*1.6],[-tw*.63,-th*1.6],[tw*.63,-th*1.6]];
 for(const [dx,dy] of offsets){
  const x=clamp(anchor.x+dx,tw/2+7,w-tw/2-7),y=anchor.y+dy,box={left:x-tw/2,right:x+tw/2,top:y-th/2,bottom:y+th/2};
  if(box.top<Math.min(72,h*.12)||box.bottom>h-45||avoids.some(a=>a&&box.left<a.right+6&&box.right>a.left-6&&box.top<a.bottom+6&&box.bottom>a.top-6))continue;
  return {x,y,fs,tw,th,anchor,box};
 }
 return null
}
function receiverBadge(c,g,p,option,w,h,avoids){
 const tag=safeReceiverTag(g,p,w,h,avoids);if(!tag)return;
 const {x,y,fs,tw,th,anchor,box}=tag,red=option.color==='red',color=red?'#ff7b87':'#7cbdff',fill=red?'#912f41':'#174e91';
 avoids.push(box);c.save();
 stroke(c,[anchor,{x,y:y+th/2}],color,1.8);
 c.beginPath();c.roundRect(x-tw/2,y-th/2,tw,th,th*.48);c.fillStyle=fill;c.fill();c.strokeStyle=option.open?'#e2ff9c':color;c.lineWidth=option.open?2.8:1.5;c.stroke();
 // Show the actual controller's three-color silhouette (not a team-color dot).
 const iconX=x-tw*.32,iconR=fs*.34;
 if(root.BallZLivingBall?.draw)root.BallZLivingBall.draw(c,iconX,y,iconR,red?[0,-1,0]:[0,1,0]);
 else circle(c,iconX,y,iconR,color);
 c.fillStyle='#fff';c.font='800 '+fs+'px system-ui';c.textAlign='center';c.textBaseline='middle';c.fillText(option.color.toUpperCase(),x+fs*.32,y);
 if(option.open){const v=g.point(p.x,0,p.z),r=clamp(v.s*.42,12,42);c.strokeStyle='#d5ff9c';c.lineWidth=2.8;c.beginPath();c.ellipse(v.x,v.y+v.s*.08,r,r*.23,0,0,TAU);c.stroke()}
 c.restore();
}
function aimReticle(c,g,m){
 const p=g.point(m.shotOffset,RIM_Y+.045,RIM_Z),r=clamp(p.s*.16,5,11),color=m.aimOnTarget?'#d9ff91':'#ffdf9f';
 c.beginPath();c.arc(p.x,p.y,r,0,TAU);c.strokeStyle='#091928';c.lineWidth=4;c.stroke();
 c.beginPath();c.arc(p.x,p.y,r,0,TAU);c.strokeStyle=color;c.lineWidth=2;c.stroke();circle(c,p.x,p.y,Math.max(2,r*.28),color)
}
class CameraScene{
 constructor(){this.reset();this.cache=null;this.floorCache=null}
 reset(){this.ux=this.uz=this.rx=this.rz=this.cx=this.cz=null;this.side=null;this.flip=null;this.origin=null;this.held=null;this.ugait=this.rgait=null;this.offGaits={};this.activeId=this.rivalId=null;this.players={};this.dolly=0;this.zoom=1;this.cutAge=1;this.lastPhase=null;this.lastBall=null;this.stopOrigin=null;this.stopReceiver=null}
 background(c,g,dp,side){
  const key=g.w+':'+g.h+':'+dp+':'+side+':'+photoReady();if(!this.cache||this.cache.key!==key){const off=root.document.createElement('canvas');off.width=Math.round(g.w*dp);off.height=Math.round(g.h*dp);const x=off.getContext('2d');x.setTransform(dp,0,0,dp,0,0);arena(x,g.w,g.h,side);this.cache={key,off}}
  const x=clamp(g.cx*.012,-.048,.048)*g.w;
  // Mild arena parallax: the roof/crowd move with camera pan while the
  // world-projected baseline boards and court move at their true depth.
  c.drawImage(this.cache.off,-g.w*.05-x,0,g.w*1.10,g.h)
 }
 floor(c,g,dp,side){
  // The parquet is world-locked but expensive. Cache its projection once
  // the camera settles; reproject only when pan/dolly/zoom meaningfully moves.
  const size=[g.w,g.h,dp].join(':'),key=[size,Math.round(g.cx*100),Math.round(g.cz*100),Math.round(g.f*10),side].join(':');
  if(!this.floorCache||this.floorCache.size!==size){const off=root.document.createElement('canvas');off.width=Math.round(g.w*dp);off.height=Math.round(g.h*dp);this.floorCache={off,size,key:''}}
  const f=this.floorCache;if(f.key!==key){const cx=f.off.getContext('2d');cx.setTransform(dp,0,0,dp,0,0);cx.clearRect(0,0,g.w,g.h);court(cx,g,side);f.key=key}c.drawImage(f.off,0,0,g.w,g.h)
 }
 draw(c,w,h,dp,m,o){
  requestArenaArt();
  const {t,dt,feedback,dribbles,pulse,axis,physical,liveOffset,shotStage,dribbleBounce,shotLift=0,noMotion,coachBounds,showPassHint=true}=o;
  const phase=m.phase,defense=['defend','stop','opponent'].includes(phase),flip=phase==='opponent',attack=m.attackEnd||0,side=flip?1-attack:attack,flow=m.hasRoom&&phase==='drive'?m.driveFraction:clamp(dribbles/m.driveGoal,0,1),drive=m.dynamicTeam?m.playerDepth:mix(m.driveStart,m.driveEnd,flow),
   retreat=m.motionPlay?smooth(m.elapsed/.95):1,rv=defense?(m.liveCourt?m.rivalDepth:mix(.17,.61,smooth(clamp(m.elapsed/4.4,0,1)))):m.liveCourt?Math.max(.10,drive-(['shoot','basket','miss'].includes(phase) ? .075 : .11)):.24;
  const uv=defense?mix(m.driveEnd,.73,retreat):drive,rivalLane=m.liveCourt?m.rivalLane:defense?m.target:Math.abs(m.target)>.20?-m.target:.66;
  let uX=m.lane*LX,uZ=(1-uv)*L,rX=rivalLane*LX,rZ=(1-rv)*L;
  if(flip){uX=-uX;rX=-rX;uZ=L-uZ;rZ=L-rZ}
  const hardCut=this.side!==side||this.flip!==flip||this.ux===null,cut=hardCut||m.teamPlay&&this.activeId!==m.activePlayer,lerp=noMotion||cut?1:1-Math.exp(-dt/.10);
  const seconds=clamp(dt||.016,.001,.10),first=this.side===null;
  if(hardCut){this.players={};this.cutAge=first||noMotion?1:0}else this.cutAge+=seconds;
  const follow=(old,next,a)=>old===null?next:mix(old,next,a);this.ux=follow(this.ux,uX,lerp);this.uz=follow(this.uz,uZ,lerp);const rivalCut=m.teamPlay&&this.rivalId!==m.rivalPlayer;this.rx=follow(this.rx,rX,rivalCut?1:lerp);this.rz=follow(this.rz,rZ,rivalCut?1:lerp);
  // During active controls, never rotate the camera. Side switches occur
  // only between rounds; a rival basket gets a non-interactive reverse cut.
  const shotScene=['basket','miss','opponent'].includes(phase),aimScene=phase==='shoot';
  const shooter=flip?{x:this.rx,z:this.rz}:{x:this.ux,z:this.uz};
  const flightOrigin=!hardCut&&(this.origin||this.held)||{...shooter,y:2.2};
  const predictedFlight=shotScene?shotFlightPosition(flightOrigin,feedback,flip?null:m.shotResult):null;
  const followShot=shotScene&&!noMotion?shotCameraTarget(shooter,predictedFlight,feedback):null;
  const focusX=followShot?.x??(flip?this.rx:defense?mix(this.ux,this.rx,.20):this.ux),focusZ=followShot?.z??shooter.z,camLerp=noMotion||hardCut?1:1-Math.exp(-seconds/(shotScene?.23:.34));
  const desiredDolly=defense&&!flip?.78:shotScene?.20:aimScene?-.18:.20;
  const desiredZoom=followShot?.zoom??(aimScene?1.015:1);
  this.dolly=mix(this.dolly,noMotion?0:desiredDolly,camLerp);this.zoom=mix(this.zoom,noMotion?1:desiredZoom,camLerp);
  this.cx=follow(this.cx,focusX,camLerp);this.cz=clamp(follow(this.cz,focusZ,camLerp),focusZ-2.1,focusZ+1.65);
  this.side=side;this.flip=flip;this.activeId=m.activePlayer;this.rivalId=m.rivalPlayer;
  const cameraOpts={guideX:phase==='defend'?m.target*LX:null,team:!!m.teamPlay,dolly:this.dolly,zoom:this.zoom};
  const g=predictedFlight&&!noMotion?shotFrameGeometry(w,h,this.cx,this.cz,cameraOpts,predictedFlight,shooter):cameraGeometry(w,h,this.cx,this.cz,cameraOpts),playerShot=phase==='basket'||phase==='miss',scoring=playerShot||phase==='opponent',landed=scoring&&feedback>=SHOT_CONTACT,made=landed&&phase!=='miss',perfect=phase==='basket'&&landed&&Perfect?.active(m.shotResult,feedback-SHOT_CONTACT),lit=phase==='shoot'&&(!m.skillShots||m.aimOnTarget)||perfect||phase==='opponent'&&made;
  this.background(c,g,dp,side);this.floor(c,g,dp,side);
  if(phase==='drive'){floorArrow(c,g,this.ux-.65,this.uz+.22,1);if(m.liveCourt)marker(c,g,m.lane*LX,(1-m.driveEnd)*L,.13,!m.crowded,false)}
  if(phase==='shoot')marker(c,g,m.target*LX,(1-(m.dynamicTeam?m.playerDepth:m.driveEnd))*L,m.shootTolerance,!!m.aimLock||!m.skillShots,false);
  if(phase==='defend'){marker(c,g,m.target*LX,(1-.73)*L,m.defenseTolerance,m.inDefenseLane&&!m.retreating,true);if(m.retreating)floorArrow(c,g,this.ux-.65,this.uz+.72,-1)}
  if(perfect){
   const p=g.point(0,RIM_Y,RIM_Z),a=g.point(RIM_R,RIM_Y,RIM_Z),b=g.point(0,RIM_Y,RIM_Z-RIM_R),d=g.point(0,RIM_Y,RIM_Z+RIM_R);
   Perfect.draw(c,p.x,p.y,Math.max(5,Math.abs(a.x-p.x)),Math.max(1.8,Math.abs(b.y-d.y)*.5),feedback-SHOT_CONTACT,m.shotResult.perfectStreak,noMotion);
  }
  hoopBack(c,g,lit||phase==='drive',perfect);
  const shooting=playerShot||phase==='shoot'&&['flight','catch'].includes(shotStage),moving=phase==='drive'||phase==='shoot'&&(physical&&Number.isFinite(dribbleBounce)?dribbleBounce>.06:pulse>0),gather=phase==='shoot'&&!moving&&!shooting;
  const cross=m.liveCourt?clamp(m.crossTime/.58,0,1):0,hand=m.liveCourt?m.hand:1,
   handX=.48*hand*(noMotion?1:1-2*cross),handSide=handX<0?-1:1,
   ballY=clamp(.91+(physical?(Number.isFinite(dribbleBounce)?liveOffset*.15-.69*dribbleBounce:liveOffset*.60):-(Math.sin(pulse*Math.PI))*.59)-(noMotion?0:Math.sin(Math.PI*cross)*.40),.21,1.60),
   rivalBallY=.91-(noMotion?0:m.liveCourt?.69*Math.sin(Math.PI*(m.attackClock*2.3%1))**2:Math.sin(t/105)*.46);

  if(cut){this.ugait=this.rgait=null;this.offGaits={}}
  this.ugait=advanceGait(this.ugait,this.ux,this.uz,dt,defense,noMotion);this.rgait=advanceGait(this.rgait,this.rx,this.rz,dt,defense,noMotion);
  const progress=scoring?feedback:['flight','catch'].includes(shotStage)?.18:gather?clamp(Math.max(liveOffset*.72,shotLift/.055),0,1):0;
  const contest=m.liveCourt&&defense&&(m.defensiveRaise||phase==='stop'&&m.result==='block'&&feedback<.7),
   rivalGather=m.liveCourt&&phase==='defend'&&m.rivalStage==='shoot';
  const people=[{x:this.ux,z:this.uz,team:'you',id:m.activePlayer,number:m.teamPlay?String([2,5,11][m.activePlayer]):null,controlled:true,back:!flip,action:phase==='stop'&&m.result==='steal'?'receive':phase==='pass'&&m.passFlight?'pass':shooting?'shoot':moving?'dribble':gather?'gather':contest?'contest':defense?'defend':'idle',gait:this.ugait,ballY,handSide,handX,shootProgress:progress,passSide:m.passFlight?Math.sign(m.passFlight.toLane-m.lane)||1:1,passProgress:m.passFlight?clamp(m.passFlight.time/m.passFlight.duration,0,1):0,idlePhase:t/700,noMotion},{x:this.rx,z:this.rz,team:'rival',id:m.rivalPlayer,number:m.teamPlay?String([8,12,23][m.rivalPlayer]):null,back:flip,action:flip?'shoot':rivalGather?'gather':defense?(m.rivalPass?'gather':'dribble'):m.liveCourt&&m.shotPressure>.4&&(phase==='shoot'||playerShot&&feedback<.78)?'contest':'defend',gait:this.rgait,ballY:rivalBallY,handSide:1,shootProgress:rivalGather?.58:progress,idlePhase:t/710+1,noMotion}];
  if(m.teamPlay){
   const wings=m.teamWingIds,possessing=m.passFlight,passTarget=possessing?.to??m.passTarget;
   for(let i=0;i<wings.length;i++){
    const id=wings[i],lane=m.wingLane(id),rid=m.rivalWingIds[i];
    const variation=noMotion?0:(i===0?.47:-.39)+Math.sin(t/690+id*2.4)*(phase==='drive'?.31:.12),
    z0=m.dynamicTeam?(1-m.wingDepth(id))*L:(1-(defense?.72:drive))*L+(possessing||id===passTarget?0:variation),markZ=m.dynamicTeam?(1-m.markDepth(id))*L:(1-(defense?Math.max(.12,m.rivalDepth-.065):Math.max(.12,drive-(i===0?.055:.165))))*L,xx=lane*LX;
    const markLane=m.rivalWingLane(rid);
    for(const p of [{id,team:'you',number:String([2,5,11][id]),x:xx,z:z0,back:!flip,action:defense?'defend':id===passTarget&&possessing?'receive':'idle',controlled:false},{id:rid,team:'rival',number:String([8,12,23][rid]),x:markLane*LX,z:markZ,back:flip,action:defense?(m.rivalPass?.to===rid?'gather':'idle'):'defend'}]){
     if(flip){p.x=-p.x;p.z=L-p.z}const key=p.team+p.id;this.offGaits[key]=advanceGait(cut?null:this.offGaits[key],p.x,p.z,dt,defense,noMotion);p.gait=this.offGaits[key];p.noMotion=noMotion;p.idlePhase=t/760+p.id*1.7;if(possessing&&p.action==='receive'){p.passSide=Math.sign(this.ux-p.x)||1;p.passProgress=clamp(possessing.time/possessing.duration,0,1)}people.push(p)
    }
   }
  }
  // A player's identity persists even when control passes to another jersey.
  // Keep individual motion clocks and intercept positions rather than
  // resetting every athlete's gait at a possession transfer.
  const placed=[];
  for(const p of people){
   const key=p.team+':'+(p.id??0),prev=this.players[key],owner=p.controlled||p.team==='rival'&&p.id===m.rivalPlayer;
   const old=prev?.gait||{x:p.x,z:p.z,phase:(p.id??0)*2.1+(p.team==='rival'?1:0),effort:0,lateral:0,forward:0},alpha=noMotion||!prev?1:1-Math.exp(-seconds/(owner?.085:.20));
   if(prev&&!hardCut&&!p.controlled){p.x=mix(prev.x,p.x,alpha);p.z=mix(prev.z,p.z,alpha)}
   // Keep non-carrier silhouettes separated, particularly while a wing
   // takes over as the carrier. This is visual spacing only; never write
   // positions back to the model or shift the user's actual target.
   if(p.team==='rival'&&p.id===m.rivalPlayer&&!defense&&['shoot','basket','miss'].includes(phase)&&Math.abs(p.x-this.ux)<.76){
    const side=Math.sign(p.x-this.ux||this.ux||1);p.x=clamp(this.ux+side*.88,-LX-.24,LX+.24);
    if(Math.abs(p.x-this.ux)<.70)p.x=this.ux-side*.88;
   }
   if(!owner){
    for(const a of placed){if(Math.abs(a.z-p.z)>1.65||Math.abs(a.x-p.x)>=1.02)continue;
     const dir=p.x>a.x+.03?1:p.x<a.x-.03?-1:(p.id%2?1:-1);
     let nx=a.x+dir*1.10;if(Math.abs(nx)>LX+.24)nx=a.x-dir*1.10;
     p.x=clamp(nx,-LX-.24,LX+.24);
    }
   }
   placed.push(p);
   p.gait=advanceGait(old,p.x,p.z,seconds,p.action==='defend',noMotion);
   p.idlePhase=t/(650+(p.id??0)*91)+(p.id??0)*2.27+(p.team==='rival'?1.31:0);
   // Distance-driven alternating running poses, including the final
   // approach to the shooting spot. Never run merely because a gesture
   // was recognized: actual projected forward travel must be occurring.
   const forward=p.gait.forward||0,effort=p.gait.effort||0,
    approach=(p.team==='you'&&['drive','shoot'].includes(phase)&&m.dribbles>0&&!shooting),
    chasing=p.team==='rival'&&phase==='defend'&&p.action==='dribble';
   p.running=!noMotion&&(approach||chasing||p.action==='idle')&&Math.abs(forward)>.16&&effort>.27;
   if(p.running&&p.controlled&&approach)p.action='dribble';
   // Once a real dribble begins, stay in the athletic low stance until
   // the gather. Height follows the wrist mesh rather than flipping
   // artwork on every single bounce. Mirror only on hand changes.
   let pick=selectAthletePose(p);
   if(!p.running&&p.action==='dribble'&&(prev?.dribble||p.ballY<.70)){
    pick={index:p.back===false?6:1,mirror:p.handSide<0};
   }
   p.rig=spriteRig(g,p,pick);
   this.players[key]={x:p.x,z:p.z,gait:p.gait,running:p.running,dribble:p.action==='dribble'&&(prev?.dribble||p.ballY<.70)};
  }
  people.sort((a,b)=>b.z-a.z);
  const rival=people.find(p=>p.team==='rival'&&(!m.teamPlay||p.id===m.rivalPlayer)),controlled=people.find(p=>p.team==='you'&&(!m.teamPlay||p.id===m.activePlayer));
  const owner=defense&&phase!=='stop'?rival:controlled;
  let bx=owner.x+(owner.team==='you'?handX:.48),by=owner.team==='you'?ballY:rivalBallY,bz=owner.z+(owner.back?.19:-.19);
  const socketWorld=(p,held=false,which=p.handSide||1)=>{
   const s=p.rig?.socket(which,held);
   if(s)return g.atDepth(s.x,s.y,p.z+(p.back?.14:-.14));
   const pose=poseAthlete(p),a=pose.hands[which<0?0:1];return {x:p.x+a[0],y:a[1]-.10,z:p.z+a[2]}
  };
  const handPoint=socketWorld(owner,['gather','shoot','pass','receive'].includes(owner.action),owner.handSide||1);
  if(!scoring){
   this.origin=null;
   if(owner.action==='dribble'){
    // At the bottom of a bounce the ball leaves the hand and meets the
    // parquet. Otherwise it remains close to the moving wrist socket.
    const bounce=owner.team==='you'?ballY:rivalBallY;
    const down=clamp((.58-bounce)/.37,0,1);bx=handPoint.x;by=mix(handPoint.y,Math.max(BALL_R,bounce),down);bz=handPoint.z;
    if(owner.team==='you'&&cross>0){const opposite=socketWorld(owner,false,-handSide);const travel=Math.sin(Math.PI*cross);bx=mix(bx,opposite.x,travel*.5);by=mix(by,.32,travel*.8)}
   }else {bx=handPoint.x;by=handPoint.y;bz=handPoint.z}
   if(phase==='shoot'&&!moving)this.held={x:bx,y:by,z:bz};else this.held=null;
  }
  if(phase==='pass'&&m.passFlight){
   const pass=m.passFlight,u=clamp(pass.time/pass.duration,0,1),receiver=people.find(p=>p.team==='you'&&p.id===pass.to);
   if(receiver){const a=socketWorld(owner,true),b=socketWorld(receiver,true);bx=mix(a.x,b.x,u);by=mix(a.y,b.y,u)+Math.sin(Math.PI*u)*.24;bz=mix(a.z,b.z,u)}
  }
  if(defense&&m.rivalPass){
   const p=m.rivalPass,u=clamp(p.time/p.duration,0,1),receiver=people.find(a=>a.team==='rival'&&a.id===p.to);
   if(receiver){const a=socketWorld(owner,true),b=socketWorld(receiver,true);bx=mix(a.x,b.x,u);by=mix(a.y,b.y,u)+Math.sin(Math.PI*u)*.22;bz=mix(a.z,b.z,u)}
  }
  if(phase==='stop'){
   const start=socketWorld(rival,m.result==='block');
   if(this.lastPhase!=='stop'||!this.stopOrigin){this.stopOrigin=this.lastPhase==='defend'&&this.lastBall?this.lastBall:start;this.stopReceiver=null}
   if(m.result==='block'&&feedback>=BLOCK_CONTACT&&!this.stopReceiver)this.stopReceiver={...handPoint};
   const a=defensiveBallPosition(this.stopOrigin,this.stopReceiver||handPoint,feedback,m.result);
   bx=a.x;by=a.y;bz=a.z;
  }else {this.stopOrigin=null;this.stopReceiver=null}
  if(scoring){
   if(!this.origin||cut){
    this.origin=playerShot&&this.held&&!cut?this.held:handPoint;
   }
   const result=playerShot?m.shotResult:null,a=shotFlightPosition(this.origin,feedback,result);bx=a.x;by=a.y;bz=a.z;
   if(!landed&&!noMotion){for(let i=4;i>=1;i--){const end=shotEndpoint(result||{}),old=shotPosition(this.origin,Math.max(0,feedback/SHOT_CONTACT-i*.045),end.offset,end.depth),p=g.point(old.x,old.y,old.z);if(p.depth>.65)circle(c,p.x,p.y,Math.max(1.6,p.s*BALL_R*(1-i*.15)),'rgba(236,248,255,'+(.12-i*.02)+')')}}
  }
  // Painter's ordering prevents the body from hiding the actual Ball2.
  const netFirst=scoring&&(by>RIM_Y+BALL_R*.35||phase==='miss');
  const netSway=made&&!noMotion?Math.sin((feedback-SHOT_CONTACT)*28)*.14*Math.exp(-(feedback-SHOT_CONTACT)*4):0;
  if(netFirst)hoopNet(c,g,true,lit,netSway,perfect);
  let drawn=false;for(const p of people){if(!drawn&&bz>p.z+.13&&p!==owner){ball(c,g,bx,by,bz,axis);drawn=true}athlete(c,g,p)}
  if(!drawn)ball(c,g,bx,by,bz,axis);
  this.lastBall={x:bx,y:by,z:bz};
  if(m.dynamicTeam&&phase==='drive'&&showPassHint&&m.canPass&&(!physical||shotLift===0&&['ready','settle'].includes(shotStage))){
   const avoids=[coachBounds];for(const option of m.passOptions){
    if(!option.available)continue;const receiver=people.find(p=>p.team==='you'&&p.id===option.id);if(receiver)receiverBadge(c,g,receiver,option,w,h,avoids)
   }
  }else if(m.teamPlay&&(!m.dynamicTeam||phase==='pass')){
   const receiver=people.find(p=>p.team==='you'&&p.id===(m.passFlight?.to??m.passTarget));
   if(receiver&&((showPassHint&&m.canPass&&Math.abs(m.wingLane(m.passTarget)-m.lane)>=.16&&(!physical||shotLift===0&&['ready','settle'].includes(shotStage)))||phase==='pass')){
    const v=g.point(receiver.x,0,receiver.z),r=clamp(v.s*.40,11,38);
    c.strokeStyle='#f5df89';c.lineWidth=2;c.beginPath();c.ellipse(v.x,v.y+v.s*.11,r,r*.22,0,0,TAU);c.stroke();
    if(phase!=='pass'){
     const tag=safePassTag(g,receiver,w,h,coachBounds);
     if(tag){const {x,y,fs,tw,th,anchor}=tag;c.save();stroke(c,[anchor,{x,y}],'#f5df899c',1.4);c.beginPath();c.roundRect(x-tw/2,y-th/2,tw,th,th*.32);c.fillStyle='#091a2df5';c.fill();c.strokeStyle='#f5df89';c.lineWidth=1.3;c.stroke();c.fillStyle='#f9e5a0';c.font='800 '+fs+'px system-ui';c.textAlign='center';c.textBaseline='middle';c.fillText('PASS',x,y);c.restore()}
    }
   }
  }
  if(!netFirst)hoopNet(c,g,true,lit,netSway,perfect);
  if(phase==='shoot'&&m.skillShots&&(!m.timedAim||m.aimLock)&&['settle','ready'].includes(shotStage))aimReticle(c,g,m);
  const u=g.point(this.ux,1.10,this.uz),floor=g.point(this.ux,0,this.uz);
  if(phase==='drive'&&pulse>0&&!noMotion){const r=clamp(floor.s*.43,14,52)*(1+(1-pulse)*.55);c.save();c.globalAlpha=pulse*.8;c.strokeStyle='#c6ff7d';c.lineWidth=3;c.beginPath();c.ellipse(floor.x,floor.y+floor.s*.08,r,r*.26,0,0,TAU);c.stroke();c.restore()}
  if(phase==='defend'){
   const target=m.rivalPass?people.find(p=>p.team==='rival'&&p.id===m.rivalPass.to):rival;
   if(target){const v=g.point(target.x,0,target.z),r=clamp(v.s*.47,12,52);c.strokeStyle='#ff9eaa';c.lineWidth=2.7;c.beginPath();c.ellipse(v.x,v.y+v.s*.08,r,r*.29,0,0,TAU);c.stroke();const head=g.point(target.x,2.48,target.z);if(head.x>15&&head.x<w-15&&head.y>8&&head.y<h-20){const k=clamp(head.s*.17,5,10);poly(c,[{x:head.x-k,y:head.y-k},{x:head.x+k,y:head.y-k},{x:head.x,y:head.y+k}],'#ff9eaa','#42192b',1.3)}}
  }
  if(phase==='defend'&&!m.inDefenseLane&&!m.retreating){const dir=m.target>m.lane?1:-1;sideArrow(c,u.x+dir*clamp(u.s*.48,24,50),u.y,dir,clamp(u.s*.31,18,36))}
  if(phase==='defend'&&m.inDefenseLane&&!m.retreating){const r=clamp(floor.s*.44,14,48);c.strokeStyle='#d8ff8c';c.lineWidth=Math.max(3,r*.11);c.beginPath();c.ellipse(floor.x,floor.y+floor.s*.12,r,r*.27,0,-Math.PI/2,-Math.PI/2+TAU*m.defenseProgress);c.stroke()}
  if(phase==='stop'&&feedback>=resultMoment(phase,m.result)){
   const p=g.point(this.ux,1.0,this.uz),r=clamp(p.s*.65,23,62),life=clamp((feedback-resultMoment(phase,m.result))/.65,0,1);glow(c,p.x,p.y,r*1.55,'#c5ff6855');c.save();c.globalAlpha=1-life*.62;
   for(let i=0;i<13;i++){const a=i*TAU/13,rad=r*(noMotion?.83:.5+life*.82);circle(c,p.x+Math.cos(a)*rad,p.y+Math.sin(a)*rad,Math.max(2,r*.055),i%2?'#f5e9bb':'#ceff7c')}c.restore()
  }
  // The coach is the single textual result. Rim feedback belongs to the
  // actual ball/rim contact, not to a second floating scoreboard.
  if(scoring&&landed&&!noMotion){
   const age=feedback-SHOT_CONTACT,p=g.point(0,RIM_Y,RIM_Z),pulse=clamp(age/.45,0,1);
   if(made){const special=playerShot&&(m.shotResult?.perfect||m.shotResult?.points===3),radius=Math.max(10,p.s*.45)*(1+pulse*(special?3.4:2.4));c.save();c.globalAlpha=(1-pulse)*(special?.78:.55);glow(c,p.x,p.y,radius*1.65,special?'#dcff9a':'#bfff80');c.restore()}
   else if(m.shotResult?.contact){const end=shotEndpoint(m.shotResult),hit=g.point(end.offset,RIM_Y,RIM_Z+end.depth);c.save();c.globalAlpha=1-pulse;glow(c,hit.x,hit.y,Math.max(8,hit.s*.44)*(1+pulse),'#ffb659');c.restore()}
  }
  // Reverse angle is reserved for the noninteractive rival shot. A quick
  // dip gives that unavoidable perspective cut a deliberate broadcast feel.
  if(!noMotion&&this.cutAge<.19){c.save();c.globalAlpha=.33*(1-this.cutAge/.19);c.fillStyle='#07121f';c.fillRect(0,0,w,h);c.restore()}
  this.lastPhase=phase;
  return g
 }
}
function paintCard(canvas){
 requestArenaArt();
 const c=canvas.getContext('2d'),w=canvas.width,h=canvas.height,g=cameraGeometry(w,h,0,6.8,{closer:true,team:true});
 arena(c,w,h,0);court(c,g,0);hoopBack(c,g,true);
 const players=[
  {x:-1.65,z:10.2,team:'rival',number:'12',action:'defend'},
  {x:1.9,z:10.8,team:'rival',number:'23',action:'contest'},
  {x:0.88,z:9.2,team:'rival',number:'8',action:'defend'},
  {x:-2.65,z:7.2,team:'you',number:'5',action:'gather'},
  {x:2.6,z:7.65,team:'you',number:'11',action:'idle'},
  {x:-.40,z:5.8,team:'you',number:'2',action:'dribble'}
 ];
 players.sort((a,b)=>b.z-a.z);for(const player of players)athlete(c,g,{...player,back:player.team==='you',controlled:false,noMotion:true});
 ball(c,g,.08,.84,6.0,[.7,.22,.68]);hoopNet(c,g,true,true,0);
 // The card is painted synchronously on entry; refresh just once when the
 // existing arena photo finishes decoding, without loading any new assets.
 for(const im of [arenaPhoto,athletePhoto,athletePhotoB,legacyPhoto])if(im&&!im.complete&&!canvas.__arenaAssetListeners?.has(im)){(canvas.__arenaAssetListeners??=new Set()).add(im);im.addEventListener('load',()=>{if(canvas.isConnected)paintCard(canvas)},{once:true})}
}
return {CameraScene,cameraGeometry,shotCameraTarget,shotFrameGeometry,floorBounce,resultMoment,SHOT_CONTACT,shotPosition,shotEndpoint,shotFlightPosition,defensiveBallPosition,safePassTag,safeReceiverTag,advanceGait,poseAthlete,selectAthletePose,spriteRig,paintCard,L,HALF,LX,RIM_Z,RIM_Y};
});

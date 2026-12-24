/* BallZ Arcade Basketball — original photoreal shootout environment and animated ball return.
   Model owns time/scoring. Renderer owns no gesture or game input. */
(function(root,factory){const api=factory(root);if(typeof module==='object'&&module.exports)module.exports=api;else root.BallZArcadeCourt=api})(globalThis,function(root){
'use strict';
const Perfect=root.BallZPerfectBasket||(typeof require==='function'?require('./perfect-feedback.js'):null);
const Show=root.BallZArcadeShow||(typeof require==='function'?require('./arcade-show.js'):null);
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v)),mix=(a,b,t)=>a+(b-a)*t,TAU=Math.PI*2;
function path(c,pts,fill,stroke,width=1){c.beginPath();pts.forEach(([x,y],i)=>i?c.lineTo(x,y):c.moveTo(x,y));if(fill){c.closePath();c.fillStyle=fill;c.fill()}if(stroke){c.strokeStyle=stroke;c.lineWidth=width;c.lineJoin='round';c.lineCap='round';c.stroke()}}
function grad(c,x0,y0,x1,y1,stops){const g=c.createLinearGradient(x0,y0,x1,y1);for(const [p,col] of stops)g.addColorStop(p,col);return g}
function ellipse(c,x,y,rx,ry,col,stroke,width=1){c.beginPath();c.ellipse(x,y,rx,ry,0,0,TAU);if(col){c.fillStyle=col;c.fill()}if(stroke){c.strokeStyle=stroke;c.lineWidth=width;c.stroke()}}
function vectorBall(c,x,y,r,angle=0){
 c.save();c.translate(x,y);c.rotate(angle);const g=c.createRadialGradient(-r*.32,-r*.4,r*.05,0,0,r);
 g.addColorStop(0,'#ffbf64');g.addColorStop(.36,'#ed851f');g.addColorStop(.83,'#b54d0c');g.addColorStop(1,'#6e2c0a');ellipse(c,0,0,r,r,g,'#69300c',Math.max(1,r*.025));
 c.beginPath();c.arc(0,0,r*.97,0,TAU);c.clip();c.strokeStyle='#552b15';c.lineWidth=Math.max(1.4,r*.053);c.beginPath();c.ellipse(0,0,r*.40,r,0,0,TAU);c.stroke();c.beginPath();c.ellipse(0,0,r,r*.36,0,0,TAU);c.stroke();path(c,[[-r,0],[r,0]],null,'#542813',Math.max(1,r*.045));c.restore()
}
// The original scene remains a lightweight loading/error fallback. The normal
// stage uses an original environment plate calibrated to its physical hoop.
// The model owns shot age, spin, success and all input; only pixels change.
const PHOTO_W=1672,PHOTO_H=941,ART='court-games/shootout-hall.webp';
let photo=null,photoPending=false,photoFailed=false;const ballTextures={};
const waitingCards=new Set();
function loadPhoto(){
 if(photo||photoPending||photoFailed||typeof root.Image!=='function')return;
 photoPending=true;const im=new root.Image();im.decoding='async';
 im.onload=()=>{photo=im;photoPending=false;for(const card of waitingCards)if(card.isConnected!==false)paintCard(card);waitingCards.clear()};
 im.onerror=()=>{photoPending=false;photoFailed=true;waitingCards.clear()};
 im.src=ART;
}
function photoGeom(w,h){
 const top=w<h*.9?Math.min(100,h*.10):0,base=(h-top)/PHOTO_H,sy=base*1.18,sx=sy*Math.min(1.05,Math.max(1,w/(PHOTO_W*sy))),left=(w-PHOTO_W*sx)/2,split=470,lower=(h-top-split*sy)/(PHOTO_H-split);
 const map=(x,y)=>[left+x*sx,top+(y<=split?y*sy:split*sy+(y-split)*lower)];
 const yCoord=y=>y<=196?253+(y-196)*1.35:y<=444?253+(y-196)*(447/248):y<=477?700+(y-444)*(177/33):877+(y-477)*1.65;
 const at=(x,y)=>map(836+x*1.72,yCoord(y));
 return {w,h,at,map,scale:base*1.55,sx,sy,split,lower,left,photo:true,cx:w/2,top,rim:map(836,253),rimRx:120*sx,rimRy:32*sy,back:map(836,149),near:map(836,918)};
}
function photoBackdrop(c,g){
 const {w,h,sx,sy,left,top}=g,aw=PHOTO_W*sx;
 c.fillStyle='#0a0a0d';c.fillRect(0,0,w,h);
 if(aw<w){
  // Only ultra-wide displays need soft side extension. Never crop the hoop
  // or the return trough; dark peripheral lighting blends the original art.
  const cover=w/PHOTO_W,hh=PHOTO_H*cover;c.save();c.filter='blur(20px)';
  c.drawImage(photo,-4,-(hh-h)/2,w+8,hh);c.restore();
  c.fillStyle='#08091088';c.fillRect(0,0,w,h);
 }
 c.drawImage(photo,0,0,PHOTO_W,g.split,left,top,aw,g.split*sy);
 c.drawImage(photo,0,g.split,PHOTO_W,PHOTO_H-g.split,left,top+g.split*sy,aw,(PHOTO_H-g.split)*g.lower);
 if(top){c.fillStyle=grad(c,0,top,0,top+45,[[0,'#0a0a0d'],[1,'#0a0a0d00']]);c.fillRect(0,top,w,45)}
 if(left>1){
  const fade=Math.min(32,left*.7),lg=grad(c,left,0,left+fade,0,[[0,'#0a0b11aa'],[1,'#0a0b1100']]),rg=grad(c,left+aw-fade,0,left+aw,0,[[0,'#0a0b1100'],[1,'#0a0b11aa']]);
  c.fillStyle=lg;c.fillRect(left,0,fade,h);c.fillStyle=rg;c.fillRect(left+aw-fade,0,fade,h);
 }
}
// Lit leather sphere, generated once as a texture (not flat circles per
// frame). Small pebbles, recessed seams and a constant scene-light overlay
// keep the ball legible in both the near trough and the distant rim.
function texture(gold=false){
 const name=gold?'gold':'leather';if(ballTextures[name]||!root.document?.createElement)return ballTextures[name];
 const tex=root.document.createElement('canvas');const n=224;tex.width=tex.height=n;
 const c=tex.getContext('2d');if(!c?.createImageData)return null;
 const im=c.createImageData(n,n);if(!im?.data)return null;const d=im.data;
 for(let j=0;j<n;j++)for(let i=0;i<n;i++){
  const x=(i+.5-n/2)/(n/2-1),y=(j+.5-n/2)/(n/2-1),rr=x*x+y*y,k=(j*n+i)*4;
  if(rr>1)continue;
  const z=Math.sqrt(Math.max(0,1-rr)),u=Math.atan2(x,z),v=Math.asin(y);
  const seam=Math.min(Math.abs(y),Math.abs(x),Math.abs(x*.76+z*.65),Math.abs(x*.76-z*.65));
  const lines=clamp((.025-seam)/.015,0,1),pit=Math.sin(u*190+Math.sin(v*87)*1.1)*Math.sin(v*196- Math.sin(u*92));
  const noise=((Math.sin(i*12.9898+j*78.233)*43758.5453)%1+1)%1;
  const pebble=(pit+.45*(noise-.5))*(.5+.5*z);
  const light=.47+.53*z,leather=1+.12*pebble,shade=light*leather;
  const [cr,cg,cb]=gold?[232,166,34]:[201,87,28];d[k]=mix(cr*shade+24,gold?96:34,lines);d[k+1]=mix(cg*shade+12,gold?58:22,lines);d[k+2]=mix(cb*shade+9,17,lines);d[k+3]=Math.min(255,(1-Math.sqrt(rr))*(n/2)*255);
 }
 c.putImageData(im,0,0);ballTextures[name]=tex;return tex;
}
function ball(c,x,y,r,angle=0,gold=false){
 // Ball2 basketball skin (gold for showtime shots); the orange texture stays as the fallback.
 if(root.BallZBallSkins?.drawSpin?.(c,x,y,r,angle,gold?'hoopGold':'hoop'))return;
 const tex=texture(gold);if(!tex){vectorBall(c,x,y,r,angle);return}
 c.save();c.translate(x,y);c.rotate(angle);c.drawImage(tex,-r,-r,2*r,2*r);c.restore();
 const lit=c.createRadialGradient(x-r*.42,y-r*.52,r*.02,x,y,r);
 lit.addColorStop(0,'#fff0c94d');lit.addColorStop(.48,'#ffbf7008');lit.addColorStop(.82,'#180e080d');lit.addColorStop(1,'#0906099c');
 ellipse(c,x,y,r*.992,r*.992,lit);
}
function foregroundRim(c,g){
 // Draw only the actual photographed front tube above a passing ball.
 // No second synthetic rim, no image-space guess at the scoring decision.
 const {map:m}=g;const p=(x,y)=>m(x,y);c.save();c.beginPath();
 c.moveTo(...p(715,252));c.bezierCurveTo(...p(729,270),...p(783,279),...p(836,279));c.bezierCurveTo(...p(889,279),...p(943,270),...p(957,252));
 c.lineTo(...p(957,264));c.bezierCurveTo(...p(942,284),...p(886,291),...p(836,291));c.bezierCurveTo(...p(786,291),...p(730,284),...p(715,264));c.closePath();c.clip();c.drawImage(photo,g.left,g.top,PHOTO_W*g.sx,PHOTO_H*g.sy);c.restore();
}
function swishNet(c,g,age,power=1){
 // Whip the actual photographed net: the hem snaps up and flares, then
 // settles to the exact original pixels. Edges of the patch never move.
 if(age<0||age>.5)return;
 const k=1-age/.5,up=Math.sin(Math.min(1,age/.5)*Math.PI*3)*k*k*34*power,sway=Math.sin(age*27)*k*9*power,X0=748,X1=924,Y0=286,Y1=462,nx=30,ny=10,cw=(X1-X0)/nx,ch=(Y1-Y0)/ny;
 c.save();c.beginPath();const [ax,ay]=g.map(X0,Y0),[bx,by]=g.map(X1,Y1);c.rect(ax,ay,bx-ax,by-ay);c.clip();
 for(let j=0;j<ny;j++)for(let i=0;i<nx;i++){
  const u=(i+.5)/nx*2-1,v=(j+.5)/ny,hold=Math.min(1,(1-Math.abs(u))*3.2)*Math.min(1,(1-v)*6),pull=hold*v*v;
  const dx=(sway+u*up*.42)*pull,dy=-up*pull,sx=X0+i*cw,sy=Y0+j*ch,[x,y]=g.map(sx,sy);
  c.drawImage(photo,sx-dx,sy-dy,cw+.6,ch+.6,x,y,(cw+.6)*g.sx,(ch+.6)*g.sy);
 }c.restore();
}
function groundShadow(c,x,y,r,opacity=.55){
 c.save();c.globalAlpha=opacity;const gr=c.createRadialGradient(x,y,1,x,y,r*1.5);gr.addColorStop(0,'#0a0505d9');gr.addColorStop(1,'#0a050500');
 ellipse(c,x,y,r*1.3,r*.32,gr);c.restore();
}
function geom(w,h){const scale=Math.min(w/640,h/590),cx=w*.5,top=h*.06+Math.max(0,(h-590*scale)*.15),at=(x,y)=>[cx+x*scale,top+y*scale];return {w,h,scale,cx,top,at,rim:at(0,196),back:at(0,115),near:at(0,502)}}
function cabinet(c,g){
 const {w,h,scale:k,at:p,cx,top}=g;
 const polygon=(pts,fill,stroke,width=1)=>path(c,pts.map(([x,y])=>p(x,y)),fill,stroke,width*k);
 const vertical=(a,b,stops)=>grad(c,0,top+a*k,0,top+b*k,stops);
 const metal=(a,b)=>vertical(a,b,[[0,'#6a879c'],[.11,'#ccd8dd'],[.22,'#3d5263'],[.75,'#152738'],[1,'#09121c']]);
 // A dim arcade hall surrounds the machine. All lighting is baked into the
 // cached scene; only basketballs, rim and feedback redraw per frame.
 c.fillStyle=grad(c,0,0,0,h,[[0,'#050a14'],[.52,'#132234'],[1,'#070b13']]);c.fillRect(0,0,w,h);
 const glow=c.createRadialGradient(cx,top+250*k,30*k,cx,top+250*k,Math.max(w,h)*.65);
 glow.addColorStop(0,'#28577088');glow.addColorStop(.55,'#112b4566');glow.addColorStop(1,'#03060e00');c.fillStyle=glow;c.fillRect(0,0,w,h);
 for(const side of [-1,1]){
  const xx=cx+side*365*k;
  c.fillStyle=grad(c,xx-24*k,0,xx+24*k,0,[[0,'#050810'],[.5,'#162332'],[1,'#050810']]);
  c.fillRect(xx-24*k,0,48*k,h*.78);
  c.fillStyle=side<0?'#3cf0e433':'#ff9a4833';c.fillRect(xx-9*k,h*.11,18*k,h*.45);
  c.fillStyle=side<0?'#64e7e9':'#ffb56b';c.fillRect(xx-2*k,h*.15,4*k,h*.28);
 }
 for(let i=0;i<8;i++){const yy=h*(.7+i*.043);path(c,[[0,yy],[w,yy]],null,'#26334559',1)}
 ellipse(c,cx,top+556*k,Math.min(w*.49,350*k),32*k,'#02050bbd');
 // Rear steel enclosure, backlit marquee and clear glass board.
 polygon([[-191,12],[191,12],[189,252],[-189,252]],vertical(12,252,[[0,'#102c42'],[.45,'#08141f'],[1,'#203b4e']]),'#111c2a',6);
 polygon([[-191,12],[191,12],[184,54],[-184,54]],vertical(12,54,[[0,'#273e52'],[.12,'#142636'],[1,'#07121c']]),'#5f7a8d',2);
 polygon([[-181,17],[181,17]],null,'#ffbb65',2.8);
 c.save();c.textAlign='center';c.textBaseline='middle';c.font='900 '+(22*k)+'px system-ui,sans-serif';c.fillStyle='#f7e8c9';c.fillText('BALLZ  SHOOTOUT',...p(0,34));c.restore();
 polygon([[-159,57],[159,57],[159,194],[-159,194]],metal(57,194),'#b1c3ce',2);
 polygon([[-146,64],[146,64],[146,185],[-146,185]],vertical(64,185,[[0,'#8baabcc4'],[.24,'#425d74ee'],[.64,'#20384ce8'],[1,'#6d8a9e']]),'#d4f2ff',2.5);
 polygon([[-142,68],[-61,68],[42,181],[-14,181]],'#e7f6ff14');
 polygon([[121,68],[142,68],[142,149],[75,68]],'#e7f6ff12');
 for(const side of [-1,1])for(const y of [73,176]){const [x,yy]=p(side*137,y);ellipse(c,x,yy,2.5*k,2.5*k,'#a7c1ce','#203847',k)}
 polygon([[-59,104],[59,104],[59,164],[-59,164],[-59,104]],null,'#f9fcff',2.7);
 // Realistic black mesh sides, with rails and visible depth.
 for(const side of [-1,1]){
  const q=(x,y)=>[side*x,y];
  polygon([q(185,25),q(250,115),q(312,530),q(270,526),q(162,190)],vertical(25,530,[[0,'#37556c62'],[.44,'#122c46b0'],[1,'#081727e8']]),'#5c7d91',2);
  for(let i=0;i<=18;i++){const t=i/18;polygon([q(mix(185,270,t),mix(25,526,t)),q(mix(250,312,t),mix(115,530,t))],null,'#7299af55',.8)}
  for(let i=1;i<9;i++){const t=i/9;polygon([q(mix(185,250,t),mix(25,115,t)),q(mix(270,312,t),mix(526,530,t))],null,'#7299af55',.8)}
  polygon([q(185,25),q(250,115),q(312,530)],null,'#050b13',8);
  polygon([q(185,25),q(250,115),q(312,530)],null,'#72899b',4);
  polygon([q(185,25),q(250,115),q(312,530)],null,'#c9e5e9',1);
 }
 // Hardwood return ramp and darker recessed ball-return trough.
 polygon([[-173,247],[173,247],[278,508],[-278,508]],vertical(247,508,[[0,'#754a25'],[.18,'#c18343'],[.68,'#e2b477'],[1,'#9d6534']]),'#152534',3);
 c.save();c.beginPath();[[-173,247],[173,247],[278,508],[-278,508]].map(([x,y])=>p(x,y)).forEach(([x,y],i)=>i?c.lineTo(x,y):c.moveTo(x,y));c.closePath();c.clip();
 for(let i=0;i<14;i++){const a=-1+i/7,b=a+1/7;polygon([[a*173,247],[b*173,247],[b*278,508],[a*278,508]],i%3===0?'#562c171d':i%3===1?'#fff3c51c':'#d97c2214');polygon([[a*173,247],[a*278,508]],null,'#6747297a',.9);
  for(let j=0;j<5;j++){const t=((j+(i%3)/3)/5),y=mix(247,508,t),ww=mix(173,278,t);polygon([[a*ww,y],[b*ww,y]],null,'#77512c75',.8)}
 }
 polygon([[-115,252],[115,252],[185,451],[-185,451],[-115,252]],null,'#fff3d6b3',2.3);
 polygon([[-150,425],[150,425]],null,'#fff3d699',2);
 c.restore();
 polygon([[-259,452],[259,452],[278,508],[-278,508]],vertical(452,508,[[0,'#07121f'],[.18,'#213648'],[.7,'#0c1824'],[1,'#020810']]),'#4e6f82',2.5);
 // Wide protective bumpers, inner LED strips and chrome return lip.
 for(const side of [-1,1]){
  polygon([[side*174,244],[side*303,509],[side*277,545],[side*253,504],[side*158,247]],metal(247,545),'#0a1420',3);
  polygon([[side*175,258],[side*285,502]],null,'#42d7da',4.2);
  polygon([[side*175,258],[side*285,502]],null,'#c4ffff',1.3);
  polygon([[side*185,267],[side*301,513]],null,'#e5a45b',1.5);
 }
 polygon([[-303,509],[303,509],[282,553],[-282,553]],metal(509,553),'#607b91',2.3);
 polygon([[-289,514],[289,514],[276,530],[-276,530]],vertical(514,530,[[0,'#557083'],[.22,'#1d3446'],[1,'#0a1421']]),'#193747',1);
 polygon([[-230,538],[230,538]],null,'#ffb95f',3);
 polygon([[-230,538],[230,538]],null,'#fff0c9',.9);
}
function net(c,g,react=0,front=false,perfect=false){
 const {rim:[x,y],scale:k}=g,rx=70*k,ry=19*k;
 if(!front){
  ellipse(c,x,y,rx,ry,null,perfect?'#70ff8c':'#ff8b39',5*k);
  for(let i=0;i<10;i++){const a=i*TAU/10,dx=Math.cos(a);path(c,[[x+dx*rx,y+Math.sin(a)*ry],[x+dx*rx*.67,y+38*k+react*k],[x+dx*rx*.57,y+62*k]],null,perfect?'#b4ff9a':'#e8eaf0b0',1.35*k)}
  for(let i=0;i<10;i++){const a=i*TAU/10,b=a+TAU/10;path(c,[[x+Math.cos(a)*rx,y+Math.sin(a)*ry],[x+Math.cos(b)*rx*.69,y+38*k+react*k],[x+Math.cos(a)*rx*.57,y+62*k]],null,perfect?'#b4ff9a':'#e8eaf09c',1.1*k)}
  for(let i=0;i<3;i++)ellipse(c,x,y+24*k+i*17*k,rx*(.86-i*.13),ry*(.85-i*.15),null,perfect?'#a9ff8acc':'#ffffff7a',1.25*k);
 }else{
  c.beginPath();c.ellipse(x,y,rx,ry,0,0,Math.PI);c.strokeStyle=perfect?'#d6ffac':'#ff9d4d';c.lineWidth=6*k;c.stroke();
 }
}
// Every outcome has a separate, continuous path. In particular a miss
// never passes down the center of the net. Arrival matches model scoring.
function shotPose(g,s,hoop=s.hoop||0){
 const {at:p,scale:k}=g,t=clamp(s.age/.68,0,1),side=s.side||1,base=s.hoop||0;
 const contactX=s.make?base:s.kind==='short'?side*93:base+side*(s.kind==='long'?83:65);
 const contactY=s.make?196:s.kind==='short'?264:s.kind==='long'?154:190;
 let x,y,r,through=false;
 if(s.age<.68){
  x=mix(0,contactX,t);y=mix(438,contactY,t)-Math.sin(Math.PI*t)*(s.kind==='short'?75:150);r=mix(41,29,t);
  if(s.kind==='bank'&&t>.55){if(t<.7){const v=(t-.55)/.15;x=mix(base*.55,base+side*48,v);y=mix(mix(438,196,.55)-Math.sin(Math.PI*.55)*150,140,v)}else{const v=(t-.7)/.30;x=mix(base+side*48,base,v);y=mix(140,196,v)}}
  through=s.make&&s.age>.58;
 }else{
  const u=clamp((s.age-.68)/.36,0,1),v=clamp((s.age-1.04)/.48,0,1);
  const exit=side*(s.make?72:155);
  if(s.make){x=mix(hoop,exit,u*u);y=mix(196,340,u);through=u<.58}
  else{x=mix(contactX,exit,u);y=mix(contactY,340,u)-Math.sin(Math.PI*u)*(s.kind==='short'?16:54)}
  r=mix(29,27,u);
  if(s.age>=1.04){x=mix(exit,0,v);y=mix(340,438,v);r=mix(27,41,v)}
 }
 const [px,py]=p(x,y);return {x:px,y:py,r:r*k,angle:s.turns*TAU*t+Math.max(0,s.age-.68)*13,through};
}
function hoopFeedback(c,g,round,noMotion){
 const r=round.last,a=round.resultAge;if(!r||a>.85)return;
 const [x,y]=g.rim,rx=g.rimRx||70*g.scale,ry=g.rimRy||19*g.scale;
 c.save();c.globalAlpha=Math.min(1,(.85-a)*3);
 if(r.make){
  ellipse(c,x,y,rx,ry,null,r.hot||round.onFire?'#ffbb40':r.show?'#ffd95e':'#aaff81',Math.max(3,rx*.055));
 }else{
  // Brief contact spark on the actual side of the miss, not a fake basket.
  const q=shotPose(g,{...r,age:.68},round.hoopAt?.()||0);
  if(r.contact!=='floor'&&a<.30){c.globalAlpha=1-a/.30;for(let i=0;i<5;i++){const angle=i*TAU/5;path(c,[[q.x+Math.cos(angle)*q.r,q.y+Math.sin(angle)*q.r],[q.x+Math.cos(angle)*q.r*1.6,q.y+Math.sin(angle)*q.r*1.6]],null,'#ffcb80',2)}}
 }
 c.restore()
}
class Scene{
 constructor(canvas){this.canvas=canvas;this.cache=null;this.media=root.matchMedia?.('(prefers-reduced-motion: reduce)');loadPhoto()}
 draw({round,gate,liveOffset=0,axis=[1,0,0]}){
  const el=this.canvas,r=el.getBoundingClientRect(),w=r.width||el.clientWidth||el.width,h=r.height||el.clientHeight||el.height;
  // Slow device: after a sustained stretch of late frames, draw fewer pixels.
  const now=root.performance?.now?.()||0,gap=now-(this.at||now);this.at=now;if(gap>0&&gap<250){this.pace=(this.pace??16)*.96+gap*.04;if(this.pace>30)this.lite=true}
  const dp=Math.min(this.lite?1:2,root.devicePixelRatio||1);
  if(w<4||h<4)return;if(el.width!==Math.round(w*dp)||el.height!==Math.round(h*dp)){el.width=Math.round(w*dp);el.height=Math.round(h*dp)}
  const c=el.getContext('2d');c.setTransform(dp,0,0,dp,0,0);const usePhoto=!!photo&&round.challenge!=='moving',g=usePhoto?photoGeom(w,h):geom(w,h),{at:p,scale:k}=g,key=w+':'+h+':'+dp+':'+usePhoto;
  if(this.cache?.key!==key){const off=root.document.createElement('canvas');off.width=el.width;off.height=el.height;const x=off.getContext('2d');x.setTransform(dp,0,0,dp,0,0);if(usePhoto)photoBackdrop(x,g);else cabinet(x,g);this.cache={key,off}}
  const noMotion=this.media?.matches||!!root.document?.querySelector?.('#bzConsole')?.classList.contains('bz-reduce');
  const hoop=round.hoopAt?.()||0;if(round.challenge==='moving')g.rim=p(hoop,196);
  c.save();Show?.camera(c,g,round,noMotion);
  c.drawImage(this.cache.off,0,0,w,h);
  if(round.theme){c.fillStyle=round.theme===1?'#513b9a26':'#0ca88c25';c.fillRect(0,0,w,h)}
  const perfect=Perfect?.active(round.last,round.resultAge),react=round.last?.make&&round.resultAge<.22&&!noMotion?Math.sin(round.resultAge*31)*5:0;
  if(g.photo&&round.last?.make&&!noMotion)swishNet(c,g,round.resultAge,round.last.perfect||round.last.hot?1:.7);
  Show?.lights(c,g,round,noMotion);Show?.countdown(c,g,round,noMotion);
  // While on fire the burning rim is the celebration, not a green one.
  if(perfect&&!round.last.hot&&!round.onFire)Perfect.draw(c,g.rim[0],g.rim[1],g.rimRx||70*k,g.rimRy||19*k,round.resultAge,round.last.perfectStreak,noMotion);
  if(!g.photo)net(c,g,react,false,perfect);
  Show?.fire(c,g,round,noMotion);
  // The held ball comes off the rack: its middle slot empties until release.
  const held=round.accepting&&!round.shots.length&&gate?.phase!=='flight'&&gate?.phase!=='catch',gold=!!Show?.showing(round);
  for(let i=0;i<3;i++){if(held&&i===1)continue;const [x,y]=p((i-1)*94,477+(i===1?2:0)),rr=(g.photo?33:32)*k;groundShadow(c,x,y+rr*.76,rr);ball(c,x,y,rr,i*.77,gold)}
  for(const s of round.shots){const q=shotPose(g,s,hoop);if(s.age>1.04)groundShadow(c,q.x,q.y+q.r*.7,q.r,.43);Show?.trail(c,s,age=>shotPose(g,{...s,age},hoop),Show.kindOf(s,round),noMotion,round.shots.length>2);ball(c,q.x,q.y,q.r,q.angle,s.show);if(g.photo&&q.through)foregroundRim(c,g)}
  if(!g.photo)net(c,g,react,true,perfect);
  hoopFeedback(c,g,round,noMotion);
  // Existing live lift and axis are displayed, not used to score. Scale
  // the visual lift independently so the held ball stays above the trough.
  if(held){
   const [x,y0]=p(0,g.photo?438:438-clamp(liveOffset,-1,1)*36),y=g.photo?y0-clamp(liveOffset,-1,1)*45*k:y0,rr=41*k;
   groundShadow(c,x,g.photo?p(0,444)[1]+rr*.6:y+rr,rr,.45);ball(c,x,y,rr,Math.atan2(axis[1]||0,axis[0]||1),gold);
  }
  c.restore();Show?.front(c,g,round,noMotion);
 }
}
function paintCard(canvas){
 const c=canvas.getContext('2d'),g=photo?photoGeom(canvas.width,canvas.height):geom(canvas.width,canvas.height),{at:p,scale:k}=g;
 if(photo)photoBackdrop(c,g);else{cabinet(c,g);net(c,g,0,false);if(typeof root.Image==='function'&&!photoFailed)waitingCards.add(canvas);loadPhoto()}
 for(let i=0;i<3;i++){const [x,y]=p((i-1)*94,477);ellipse(c,x,y+19*k,33*k,8*k,'#020d176e');ball(c,x,y,32*k,i*.52)}
 const [x,y]=p(-66,286);ball(c,x,y,29*k,.55);if(!photo)net(c,g,0,true);
}
return {Scene,geom,photoGeom,shotPose,paintCard};
});


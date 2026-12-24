/* BallZ Arcade Basketball — original photoreal shootout environment and animated ball return.
   Model owns time/scoring. Renderer owns no gesture or game input. */
(function(root,factory){const api=factory(root);if(typeof module==='object'&&module.exports)module.exports=api;else root.BallZArcadeCourt=api})(globalThis,function(root){
'use strict';
const Perfect=root.BallZPerfectBasket||(typeof require==='function'?require('./perfect-feedback.js'):null);
const Physics=root.BallZArcadePhysics||(typeof require==='function'?require('./arcade-physics.js'):null),Rope=root.BallZArcadeNet||(typeof require==='function'?require('./arcade-net.js'):null);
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
const PHOTO_W=1672,PHOTO_H=941,ART='court-games/shootout-hall.webp',OPEN='court-games/shootout-open-rim.webp';
// The same hall with the painted net removed, so a real one can hang there.
let stage=null;
let photo=null,photoPending=false,photoFailed=false;const ballTextures={};
const waitingCards=new Set();
function loadPhoto(){
 if(photo||photoPending||photoFailed||typeof root.Image!=='function')return;
 photoPending=true;const im=new root.Image();im.decoding='async';
 im.onload=()=>{photo=im;photoPending=false;for(const card of waitingCards)if(card.isConnected!==false)paintCard(card);waitingCards.clear()};
 im.onerror=()=>{photoPending=false;photoFailed=true;waitingCards.clear()};
 im.src=ART;
 const rim=new root.Image();rim.decoding='async';rim.onload=()=>{stage={rim}};rim.src=OPEN;
}
const plateArt=()=>photo;
function plate(){
 if(!photo||!stage)return null;if(stage.full)return stage.full;
 const el=root.document?.createElement?.('canvas'),c=el?.getContext?.('2d');if(!c)return null;el.width=PHOTO_W;el.height=PHOTO_H;c.drawImage(photo,0,0,PHOTO_W,PHOTO_H);c.drawImage(stage.rim,700,215,272,255);return stage.full=el;
}
function photoGeom(w,h){
 const top=w<h*.9?Math.min(100,h*.10):0,base=(h-top)/PHOTO_H,sy=base*1.18,sx=sy*Math.min(1.05,Math.max(1,w/(PHOTO_W*sy))),left=(w-PHOTO_W*sx)/2,split=470,lower=(h-top-split*sy)/(PHOTO_H-split);
 const map=(x,y)=>[left+x*sx,top+(y<=split?y*sy:split*sy+(y-split)*lower)];
 const yCoord=y=>y<=196?253+(y-196)*1.35:y<=444?253+(y-196)*(447/248):y<=477?700+(y-444)*(177/33):877+(y-477)*1.65;
 const at=(x,y)=>map(836+x*1.72,yCoord(y));
 return {w,h,at,map,scale:base*1.55,sx,sy,split,lower,left,photo:true,cx:w/2,top,rim:map(836,253),rimRx:120*sx,rimRy:32*sy,back:map(836,149),near:map(836,918)};
}
function photoBackdrop(c,g,photo=plateArt()){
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
  const lines=0,pit=Math.sin(u*190+Math.sin(v*87)*1.1)*Math.sin(v*196- Math.sin(u*92));
  const noise=((Math.sin(i*12.9898+j*78.233)*43758.5453)%1+1)%1;
  const pebble=(pit+.45*(noise-.5))*(.5+.5*z);
  const light=.47+.53*z,leather=1+.12*pebble,shade=light*leather;
  const [cr,cg,cb]=gold?[232,166,34]:[201,87,28];d[k]=mix(cr*shade+24,gold?96:34,lines);d[k+1]=mix(cg*shade+12,gold?58:22,lines);d[k+2]=mix(cb*shade+9,17,lines);d[k+3]=Math.min(255,(1-Math.sqrt(rr))*(n/2)*255);
 }
 c.putImageData(im,0,0);ballTextures[name]=tex;return tex;
}
// Seams are drawn on the sphere itself, so the ball is seen to really turn.
const SEAMS=(()=>{const n=36,out=[];for(const kind of [0,1,2,3]){const pts=[];for(let i=0;i<=n;i++){const t=i/n*TAU;if(kind===0)pts.push([0,Math.cos(t),Math.sin(t)]);else if(kind===1)pts.push([Math.cos(t),0,Math.sin(t)]);else{const x=(kind===2?1:-1)*(.60-.20*Math.cos(2*t)),q=Math.sqrt(1-x*x);pts.push([x,q*Math.sin(t),q*Math.cos(t)])}}out.push(pts)}return out})();
function ball(c,x,y,r,turn=0,gold=false,roll=0){
 // Ball2 basketball skin (gold for showtime shots), turned by the same spin and
 // roll as the seams below; the orange ball stays as the fallback without WebGL.
 if(root.BallZBallSkins?.drawSpin?.(c,x,y,r,roll,gold?'hoopGold':'hoop',turn))return;
 const tex=texture(gold);if(!tex){vectorBall(c,x,y,r,turn);return}
 c.drawImage(tex,x-r,y-r,2*r,2*r);
 const ct=Math.cos(turn),st=Math.sin(turn),cr=Math.cos(roll),sr=Math.sin(roll);c.beginPath();
 for(const seam of SEAMS){let down=false;for(const [a,b,d] of seam){const v=b*ct-d*st,z=b*st+d*ct;if(z<-.02){down=false;continue}const px=x+(a*cr-v*sr)*r*.985,py=y+(a*sr+v*cr)*r*.985;if(down)c.lineTo(px,py);else c.moveTo(px,py);down=true}}
 c.strokeStyle=gold?'#5c3a10':'#22130c';c.lineWidth=Math.max(1,r*.052);c.lineCap='round';c.lineJoin='round';c.stroke();
 const lit=c.createRadialGradient(x-r*.42,y-r*.52,r*.02,x,y,r);
 lit.addColorStop(0,'#fff0c94d');lit.addColorStop(.48,'#ffbf7008');lit.addColorStop(.82,'#180e080d');lit.addColorStop(1,'#0906099c');
 ellipse(c,x,y,r*.992,r*.992,lit);
}
function foregroundRim(c,g,photo=plateArt()){
 // Draw only the actual photographed front tube above a passing ball.
 // No second synthetic rim, no image-space guess at the scoring decision.
 const {map:m}=g;const p=(x,y)=>m(x,y);c.save();c.beginPath();
 c.moveTo(...p(715,252));c.bezierCurveTo(...p(729,270),...p(783,279),...p(836,279));c.bezierCurveTo(...p(889,279),...p(943,270),...p(957,252));
 c.lineTo(...p(957,264));c.bezierCurveTo(...p(942,284),...p(886,291),...p(836,291));c.bezierCurveTo(...p(786,291),...p(730,284),...p(715,264));c.closePath();c.clip();c.drawImage(photo,g.left,g.top,PHOTO_W*g.sx,PHOTO_H*g.sy);c.restore();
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
function net(c,g,front=false,perfect=false){
 const {rim:[x,y],scale:k}=g,rx=70*k,ry=19*k;
 if(!front)ellipse(c,x,y,rx,ry,null,perfect?'#70ff8c':'#ff8b39',5*k);
 else{c.beginPath();c.ellipse(x,y,rx,ry,0,0,Math.PI);c.strokeStyle=perfect?'#d6ffac':'#ff9d4d';c.lineWidth=6*k;c.stroke()}
}
// One camera for ball, net and shadows, matched to the photographed rim.
const FOCAL=840,EYE=1.71,AWAY=7,HORIZON=48;
const unY=py=>py<=253?196+(py-253)/1.35:py<=700?196+(py-253)/(447/248):444+(py-700)/(177/33);
function project(g,x,y,z){
 const s=FOCAL/Math.max(1.2,AWAY-z),px=836+x*s,py=HORIZON+(EYE-y)*s,[sx,sy]=g.photo?g.map(px,py):g.at((px-836)/1.72,unY(py));
 return [sx,sy,g.photo?s*g.sy:s/1.72*g.scale];
}
function ropes(c,g,mesh,near,shift,perfect){
 if(!mesh)return;const cords=mesh.half(near);c.beginPath();
 for(const [a,b] of cords){const [x,y]=project(g,a[0]+shift,a[1],a[2]),[u,v]=project(g,b[0]+shift,b[1],b[2]);c.moveTo(x,y);c.lineTo(u,v)}
 const w=project(g,0,-.8,0)[2]*.040;c.lineCap='round';c.lineJoin='round';
 c.strokeStyle='#120c08b0';c.lineWidth=w*1.75;c.stroke();c.strokeStyle=perfect?'#b4ff9a':near?'#e9dfd0':'#a3988a';c.lineWidth=w;c.stroke();
}
// Position comes from the integrated flight. With a moving hoop the ball
// tracks the hoop on the way in, travels with it on contact, then lets go.
function shotPose(g,s,hoop=s.hoop||0,hoopAt=null){
 const [x,y,z,turn]=Physics.pose(s.flight,s.age),free=s.flight.score+.14,k=clamp(s.age/.6,0,1),off=(s.age>free&&hoopAt?hoopAt(s.born+free):hoop)/70*k*k*(3-2*k),[px,py,unit]=project(g,x+off,y,z);
 const flat=Math.hypot(x,z),edge=Math.sqrt(Math.max(0,1-x*x)),low=y<-1.75;
 const layer=low?(z<.45?1:2):flat>1.02&&z<0&&Math.abs(x)<1.1?0:z<edge&&flat<1.02?1:2;
 return {x:px,y:py,r:Physics.BALL*unit,turn,roll:x*.35*(s.side||1)+.18,layer,z,at:[x,y,z],off,through:layer===1};
}
function impacts(c,g,s,off){
 for(const hit of s.flight.hits){const a=s.age-hit.t;if(a<0||a>.16||hit.power<.22||hit.kind==='floor'||hit.kind==='wall')continue;
  const [x,y,u]=project(g,hit.at[0]+off,hit.at[1],hit.at[2]),k=a/.16;c.save();c.globalAlpha=(1-k)*Math.min(1,hit.power*1.5);
  for(let i=0;i<6;i++){const t=i*TAU/6+s.id,r0=u*(.05+.16*k),r1=u*(.10+.34*k*hit.power+.08);path(c,[[x+Math.cos(t)*r0,y+Math.sin(t)*r0],[x+Math.cos(t)*r1,y+Math.sin(t)*r1]],null,hit.kind==='board'?'#dff3ff':'#ffd08a',Math.max(1,u*.022))}c.restore()}
}
function hoopFeedback(c,g,round,noMotion){
 const r=round.last,a=round.resultAge;if(!r||a>.85)return;
 const [x,y]=g.rim,rx=g.rimRx||70*g.scale,ry=g.rimRy||19*g.scale;
 c.save();c.globalAlpha=Math.min(1,(.85-a)*3);
 if(r.make){
  ellipse(c,x,y,rx,ry,null,r.hot||round.onFire?'#ffbb40':r.show?'#ffd95e':'#aaff81',Math.max(3,rx*.055));
 }
 c.restore()
}
class Scene{
 constructor(canvas){this.canvas=canvas;this.cache=null;this.rope=Rope?new Rope.Net():null;this.media=root.matchMedia?.('(prefers-reduced-motion: reduce)');loadPhoto()}
 draw({round,gate,liveOffset=0,axis=[1,0,0]}){
  const el=this.canvas,r=el.getBoundingClientRect(),w=r.width||el.clientWidth||el.width,h=r.height||el.clientHeight||el.height;
  // Slow device: after a sustained stretch of late frames, draw fewer pixels.
  const now=root.performance?.now?.()||0,gap=now-(this.at||now);this.at=now;if(gap>0&&gap<250){this.pace=(this.pace??16)*.96+gap*.04;if(this.pace>30)this.lite=true}
  const dp=Math.min(this.lite?1:2,root.devicePixelRatio||1);
  if(w<4||h<4)return;if(el.width!==Math.round(w*dp)||el.height!==Math.round(h*dp)){el.width=Math.round(w*dp);el.height=Math.round(h*dp)}
  const c=el.getContext('2d');c.setTransform(dp,0,0,dp,0,0);const open=plate(),usePhoto=!!photo&&round.challenge!=='moving',real=!usePhoto||!!open,g=usePhoto?photoGeom(w,h):geom(w,h),{at:p,scale:k}=g,key=w+':'+h+':'+dp+':'+usePhoto+real;
  if(this.cache?.key!==key){const off=root.document.createElement('canvas');off.width=el.width;off.height=el.height;const x=off.getContext('2d');x.setTransform(dp,0,0,dp,0,0);if(usePhoto)photoBackdrop(x,g,open||photo);else cabinet(x,g);this.cache={key,off}}
  const noMotion=this.media?.matches||!!root.document?.querySelector?.('#bzConsole')?.classList.contains('bz-reduce');
  const hoop=round.hoopAt?.()||0;if(round.challenge==='moving')g.rim=p(hoop,196);
  c.save();Show?.camera(c,g,round,noMotion);
  c.drawImage(this.cache.off,0,0,w,h);
  if(round.theme){c.fillStyle=round.theme===1?'#513b9a26':'#0ca88c25';c.fillRect(0,0,w,h)}
  const perfect=Perfect?.active(round.last,round.resultAge),hoopAt=t=>round.hoopAt?.(t)||0,shift=round.challenge==='moving'?hoop/70:0;
  // Advance the net by the time the balls themselves moved.
  if(this.round!==round){this.round=round;this.time=round.elapsed;this.rope?.reset()}
  const passed=clamp(round.elapsed-this.time,0,.1);this.time=round.elapsed;
  if(real&&!noMotion)this.rope?.step(passed,back=>round.shots.map(s=>Physics.pose(s.flight,Math.max(0,s.age-back))));
  Show?.lights(c,g,round,noMotion);Show?.countdown(c,g,round,noMotion);
  // While on fire the burning rim is the celebration, not a green one.
  if(perfect&&!round.last.hot&&!round.onFire)Perfect.draw(c,g.rim[0],g.rim[1],g.rimRx||70*k,g.rimRy||19*k,round.resultAge,round.last.perfectStreak,noMotion);
  if(!g.photo)net(c,g,false,perfect);
  Show?.fire(c,g,round,noMotion);
  // Balls pass behind, through or in front of the hoop at their real depth.
  const gold=!!Show?.showing(round),balls=round.shots.map(s=>[s,shotPose(g,s,hoop,hoopAt)]).sort((a,b)=>a[1].z-b[1].z);
  const drawBalls=layer=>{for(const [s,q] of balls)if(q.layer===layer){
   const ground=Physics.floor(q.z),gap=q.at[1]-Physics.BALL-ground;if(gap<1.6&&q.z<Physics.LIP){const [x,y,u]=project(g,q.at[0]+q.off,ground,q.z);groundShadow(c,x,y,u*Physics.BALL*(1+gap*.3),.6*(1-gap/1.6))}
   Show?.trail(c,s,age=>shotPose(g,{...s,age},hoop,hoopAt),Show.kindOf(s,round),noMotion,round.shots.length>2);
   c.save();c.globalAlpha=clamp((s.flight.end-s.age)/.14,0,1);ball(c,q.x,q.y,q.r,q.turn,s.show,q.roll);c.restore();
  }};
  drawBalls(0);if(real)ropes(c,g,this.rope,false,shift,!g.photo&&perfect);drawBalls(1);if(real)ropes(c,g,this.rope,true,shift,!g.photo&&perfect);
  if(g.photo)foregroundRim(c,g,open||photo);else net(c,g,true,perfect);
  drawBalls(2);for(const [s,q] of balls)impacts(c,g,s,q.off);
  // The held ball comes off the rack: its middle slot empties until release.
  const held=round.accepting&&round.shots.every(s=>s.age>1.05)&&gate?.phase!=='flight'&&gate?.phase!=='catch',unit=g.photo?g.sy:k/1.72;
  for(let i=0;i<3;i++){if(held&&i===1)continue;const [x,y]=p((i-1)*94,481),rr=60*unit;groundShadow(c,x,y+rr*.76,rr);ball(c,x,y,rr,i*.9+.5,gold,i*.77)}
  hoopFeedback(c,g,round,noMotion);
  // Existing live lift and axis are displayed, not used to score. Scale
  // the visual lift independently so the held ball stays above the trough.
  if(held){
   const lift=clamp(liveOffset,-1,1)*.42,[hx,hy,hz]=Physics.START,[x,y,u]=project(g,hx,hy+lift,hz),[sx,sy]=project(g,0,Physics.floor(hz),hz),rr=Physics.BALL*u;
   groundShadow(c,sx,sy,rr,.45);ball(c,x,y,rr,.4,gold,Math.atan2(axis[1]||0,axis[0]||1));
  }
  c.restore();Show?.front(c,g,round,noMotion);
 }
}
function paintCard(canvas){
 const c=canvas.getContext('2d'),g=photo?photoGeom(canvas.width,canvas.height):geom(canvas.width,canvas.height),{at:p,scale:k}=g;
 if(photo)photoBackdrop(c,g);else{cabinet(c,g);const rope=Rope&&new Rope.Net();net(c,g,false);ropes(c,g,rope,false,0);ropes(c,g,rope,true,0);if(typeof root.Image==='function'&&!photoFailed)waitingCards.add(canvas);loadPhoto()}
 for(let i=0;i<3;i++){const [x,y]=p((i-1)*94,477);ellipse(c,x,y+19*k,33*k,8*k,'#020d176e');ball(c,x,y,32*k,i*.52)}
 const [x,y]=p(-66,286);ball(c,x,y,29*k,.55);if(!photo)net(c,g,true);
}
return {Scene,geom,photoGeom,shotPose,paintCard};
});


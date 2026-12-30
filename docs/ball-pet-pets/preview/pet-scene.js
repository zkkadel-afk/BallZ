/* Ball Pet 3D: the cozy room inside Ball2 and the five pets who live there.
   Rendering only. The game moves the pet and says how it feels; this file
   draws the room (blue half, wide green seam band, red half, with a window
   nook, a shelf, a swing that always hangs toward real down, a lantern and a
   few toys fixed to the walls), the window you look through, the pet with its
   face, and the little effects: dizzy stars, hearts, Zzz, sneeze sparks, knock
   ripples and puffs. Everything is drawn in code. Uses the shared three.js
   bundle. */
(function(root){
'use strict';
const T=root.CandyThree;
if(!T){root.BallZPetScene={supported:false};return;}
const TAU=Math.PI*2,clamp=(v,a,b)=>Math.max(a,Math.min(b,v)),mix=(a,b,t)=>a+(b-a)*t;
const rand=(a,b)=>a+Math.random()*(b-a);
const GLASS=root.BallZPetCore?.ROOM?.glass??.02;
const V=(x,y,z)=>new T.Vector3(x,y,z);

// ---------- textures ----------
function canvasTex(w,h,draw,{srgb=true}={}){
 const c=document.createElement('canvas');c.width=w;c.height=h;const g=c.getContext('2d');draw(g,w,h);
 const t=new T.CanvasTexture(c);if(srgb)t.colorSpace=T.SRGBColorSpace;t.anisotropy=8;t.needsUpdate=true;return t;
}
function star5(g,x,y,r,inner=.48){g.beginPath();for(let i=0;i<10;i++){const a=-Math.PI/2+i*Math.PI/5,rr=i%2?r*inner:r;g.lineTo(x+Math.cos(a)*rr,y+Math.sin(a)*rr);}g.closePath();}
function heartPath(g,x,y,s){g.beginPath();g.moveTo(x,y+s*.35);g.bezierCurveTo(x+s*.05,y+s*.1,x+s*.55,y-s*.05,x+s*.5,y-s*.35);g.bezierCurveTo(x+s*.45,y-s*.65,x+s*.08,y-s*.65,x,y-s*.38);g.bezierCurveTo(x-s*.08,y-s*.65,x-s*.45,y-s*.65,x-s*.5,y-s*.35);g.bezierCurveTo(x-s*.55,y-s*.05,x-s*.05,y+s*.1,x,y+s*.35);g.closePath();}
function roundRect(g,x,y,w,h,r){g.beginPath();g.moveTo(x+r,y);g.arcTo(x+w,y,x+w,y+h,r);g.arcTo(x+w,y+h,x,y+h,r);g.arcTo(x,y+h,x,y,r);g.arcTo(x,y,x+w,y,r);g.closePath();}

// The inside of the ball, as an equirectangular wallpaper: blue half on top
// (Ball2's blue pole is +Y), red half below, the green seam between.
function roomTexture(){
 return canvasTex(2048,1024,(g,W,H)=>{
  const mid=H/2;
  let gr=g.createLinearGradient(0,0,0,mid);gr.addColorStop(0,'#16308f');gr.addColorStop(.55,'#2457d6');gr.addColorStop(1,'#4a8cff');g.fillStyle=gr;g.fillRect(0,0,W,mid);
  gr=g.createLinearGradient(0,mid,0,H);gr.addColorStop(0,'#ff7a86');gr.addColorStop(.45,'#ef4f66');gr.addColorStop(1,'#b8304d');g.fillStyle=gr;g.fillRect(0,mid,W,H-mid);
  const latY=lat=>mid-lat/90*mid; // lat in degrees, + is the blue half
  // Decorations, widened near the poles so they look round on the sphere.
  const deco=(lat,lon,draw)=>{const y=latY(lat),x=(lon/360)*W,sx=1/Math.max(.25,Math.cos(lat*Math.PI/180));for(const dx of [0,-W,W]){g.save();g.translate(x+dx,y);g.scale(sx,1);draw(g);g.restore();}};
  let seed=7;const rnd=()=>(seed=(seed*16807)%2147483647)/2147483647;
  // soft plaster on both halves: speckles and a few carved rings, like the ball's own details
  for(let i=0;i<900;i++){const blue=i%2===0,lat=(blue?1:-1)*(12+rnd()*74),lon=rnd()*360,r=1.5+rnd()*4;deco(lat,lon,g=>{g.fillStyle=blue?'rgba(10,26,96,'+(.12+rnd()*.2)+')':'rgba(130,28,52,'+(.1+rnd()*.18)+')';g.beginPath();g.arc(0,0,r,0,TAU);g.fill();});}
  for(let i=0;i<260;i++){const blue=i%2===0,lat=(blue?1:-1)*(14+rnd()*70),lon=rnd()*360,r=2+rnd()*3;deco(lat,lon,g=>{g.fillStyle=blue?'rgba(160,196,255,.16)':'rgba(255,220,214,.18)';g.beginPath();g.arc(0,0,r,0,TAU);g.fill();});}
  const rings=[[34,30,'#163184'],[22,150,'#163184'],[44,260,'#163184'],[-30,70,'#9c2a42'],[-24,250,'#9c2a42'],[-40,330,'#9c2a42']];
  for(const [lat,lon,c] of rings)deco(lat,lon,g=>{g.strokeStyle=c;g.globalAlpha=.55;g.lineWidth=6;for(const r of [30,16]){g.beginPath();g.arc(0,0,r,0,TAU);g.stroke();}g.fillStyle=c;g.beginPath();g.arc(0,0,5,0,TAU);g.fill();g.globalAlpha=1;});
  // the wide green seam band with little daylight windows and moss along its edges
  const bandTop=latY(9),bandBot=latY(-9);
  let bg=g.createLinearGradient(0,bandTop,0,bandBot);bg.addColorStop(0,'#6fc534');bg.addColorStop(.5,'#9be84a');bg.addColorStop(1,'#62b52b');g.fillStyle=bg;g.fillRect(0,bandTop,W,bandBot-bandTop);
  g.fillStyle='rgba(60,120,30,.55)';g.fillRect(0,bandTop,W,5);g.fillRect(0,bandBot-5,W,5);
  for(let k=0;k<12;k++){const x=(k+.5)/12*W,y=mid-2;g.fillStyle='#4f9a25';roundRect(g,x-30,y-22,60,44,18);g.fill();const wg=g.createLinearGradient(0,y-16,0,y+16);wg.addColorStop(0,'#fbffe8');wg.addColorStop(1,'#bfe6a0');g.fillStyle=wg;roundRect(g,x-23,y-16,46,32,13);g.fill();}
  for(let i=0;i<140;i++){const x=rnd()*W,y=rnd()<.5?bandTop:bandBot,rx=8+rnd()*18,ry=4+rnd()*7;g.fillStyle=rnd()<.5?'#4c9a26':'#86d83e';g.beginPath();g.ellipse(x,y,rx,ry,0,0,TAU);g.fill();}
  for(let i=0;i<26;i++){const x=rnd()*W,top=rnd()<.5;g.strokeStyle='#3f8f2f';g.lineWidth=3;g.beginPath();g.moveTo(x,top?bandTop:bandBot);g.quadraticCurveTo(x+rnd()*30-15,(top?bandTop-26:bandBot+26),x+rnd()*20-10,top?bandTop-44:bandBot+44);g.stroke();g.fillStyle='#63c64a';g.beginPath();g.ellipse(x+4,top?bandTop-30:bandBot+30,6,3.5,.6,0,TAU);g.fill();}
  // cosy rugs at both poles
  const rug=(top,c1,c2,stitch)=>{const y0=top?0:H,dir=top?1:-1;for(let k=0;k<4;k++){g.fillStyle=k%2?c2:c1;g.fillRect(0,top?k*14:H-(k+1)*14,W,14);}g.strokeStyle=stitch;g.lineWidth=3;g.setLineDash([14,12]);g.beginPath();g.moveTo(0,y0+dir*62);g.lineTo(W,y0+dir*62);g.stroke();g.setLineDash([]);
   const gg=g.createLinearGradient(0,y0+dir*56,0,y0+dir*90);gg.addColorStop(0,top?'rgba(120,170,255,.55)':'rgba(255,220,200,.55)');gg.addColorStop(1,'rgba(0,0,0,0)');g.fillStyle=gg;g.fillRect(0,Math.min(y0+dir*56,y0+dir*90),W,34);};
  rug(true,'#6d9bff','#5687f5','rgba(255,255,255,.7)');
  rug(false,'#ffd6c4','#ffc4b0','rgba(214,80,100,.6)');
  // seam: the lime ring itself is 3D
 });
}
function radialTex(inner,outer,size=128){return canvasTex(size,size,(g,W,H)=>{const r=g.createRadialGradient(W/2,H/2,0,W/2,H/2,W/2);r.addColorStop(0,inner);r.addColorStop(1,outer);g.fillStyle=r;g.fillRect(0,0,W,H);});}
const SPRITE={};
function spriteTextures(){
 SPRITE.star=canvasTex(128,128,(g,W)=>{const c=W/2;const gl=g.createRadialGradient(c,c,4,c,c,c);gl.addColorStop(0,'rgba(255,240,150,.9)');gl.addColorStop(1,'rgba(255,200,60,0)');g.fillStyle=gl;g.fillRect(0,0,W,W);star5(g,c,c+3,40,.46);g.fillStyle='#ffd23f';g.fill();g.lineWidth=5;g.strokeStyle='#e89a00';g.stroke();g.fillStyle='rgba(255,255,255,.7)';g.beginPath();g.ellipse(c-10,c-8,7,11,-.5,0,TAU);g.fill();});
 SPRITE.heart=canvasTex(128,128,(g,W)=>{const c=W/2;heartPath(g,c,c+6,96);const hg=g.createLinearGradient(0,20,0,110);hg.addColorStop(0,'#ff8cc6');hg.addColorStop(1,'#ff3f8e');g.fillStyle=hg;g.fill();g.lineWidth=5;g.strokeStyle='#c81d66';g.stroke();g.fillStyle='rgba(255,255,255,.75)';g.beginPath();g.ellipse(c-18,c-14,8,12,-.6,0,TAU);g.fill();});
 SPRITE.z=canvasTex(128,128,(g,W)=>{g.font='900 96px system-ui,sans-serif';g.textAlign='center';g.textBaseline='middle';g.lineWidth=12;g.strokeStyle='#1d2b6b';g.strokeText('z',W/2,W/2+4);g.fillStyle='#e8f0ff';g.fillText('z',W/2,W/2+4);});
 SPRITE.spark=radialTex('rgba(255,250,210,1)','rgba(255,120,20,0)',64);
 SPRITE.puff=canvasTex(128,128,(g,W)=>{const c=W/2;for(let i=0;i<6;i++){const a=i/6*TAU,r=g.createRadialGradient(c+Math.cos(a)*18,c+Math.sin(a)*18,0,c+Math.cos(a)*18,c+Math.sin(a)*18,34);r.addColorStop(0,'rgba(255,255,255,.95)');r.addColorStop(1,'rgba(255,255,255,0)');g.fillStyle=r;g.fillRect(0,0,W,W);}});
 SPRITE.sparkle=canvasTex(128,128,(g,W)=>{const c=W/2;g.fillStyle='#fff';g.beginPath();g.moveTo(c,6);g.quadraticCurveTo(c+6,c-6,W-6,c);g.quadraticCurveTo(c+6,c+6,c,W-6);g.quadraticCurveTo(c-6,c+6,6,c);g.quadraticCurveTo(c-6,c-6,c,6);g.fill();const r=g.createRadialGradient(c,c,0,c,c,c);r.addColorStop(0,'rgba(255,255,255,.6)');r.addColorStop(1,'rgba(255,255,255,0)');g.fillStyle=r;g.fillRect(0,0,W,W);});
 SPRITE.note=canvasTex(128,128,(g,W)=>{g.fillStyle='#fff3a6';g.strokeStyle='#5a3a8a';g.lineWidth=6;g.beginPath();g.ellipse(42,92,20,15,-.4,0,TAU);g.fill();g.stroke();g.fillRect(56,22,10,72);g.strokeRect(56,22,10,72);g.beginPath();g.moveTo(66,22);g.quadraticCurveTo(100,30,96,62);g.quadraticCurveTo(88,44,66,44);g.closePath();g.fill();g.stroke();});
 SPRITE.pixel=canvasTex(64,64,(g,W)=>{g.fillStyle='#7ff3ff';g.fillRect(14,14,36,36);g.fillStyle='rgba(127,243,255,.35)';g.fillRect(4,4,56,56);});
 SPRITE.drop=canvasTex(128,128,(g,W)=>{g.fillStyle='#9fd8ff';g.strokeStyle='#2f6fb8';g.lineWidth=6;g.beginPath();g.moveTo(64,14);g.bezierCurveTo(90,52,100,70,100,84);g.arc(64,84,36,0,Math.PI);g.bezierCurveTo(28,70,38,52,64,14);g.fill();g.stroke();});
 SPRITE.shadow=radialTex('rgba(20,8,30,.55)','rgba(20,8,30,0)',128);
 SPRITE.ring=canvasTex(128,128,(g,W)=>{g.strokeStyle='rgba(255,255,255,.95)';g.lineWidth=10;g.beginPath();g.arc(W/2,W/2,W/2-10,0,TAU);g.stroke();});
}

// ---------- faces ----------
// Faces are painted on a canvas that wraps the front of the pet. They redraw
// only when the expression, a blink or the eyes' look changes.
function eyeOpen(g,x,y,w,h,look,col){
 // glossy eye: dark, a hint of colour at the bottom, two catch lights
 g.save();g.translate(x,y);
 g.fillStyle='#160f2c';g.beginPath();g.ellipse(0,0,w,h,0,0,TAU);g.fill();
 const lx=look.x*w*.28,ly=look.y*h*.22;
 const ig=g.createRadialGradient(lx,ly+h*.45,2,lx,ly+h*.2,h*1.05);ig.addColorStop(0,col);ig.addColorStop(1,'rgba(22,15,44,0)');g.fillStyle=ig;g.beginPath();g.ellipse(0,0,w,h,0,0,TAU);g.fill();
 g.fillStyle='#fff';g.beginPath();g.ellipse(lx-w*.28,ly-h*.34,w*.36,h*.26,-.35,0,TAU);g.fill();
 g.beginPath();g.arc(lx+w*.32,ly+h*.3,w*.15,0,TAU);g.fill();
 g.restore();
}
function eyeArc(g,x,y,w,up,lw=14){g.beginPath();if(up)g.arc(x,y+w*.35,w,Math.PI*1.15,Math.PI*1.85);else g.arc(x,y-w*.55,w,Math.PI*.18,Math.PI*.82);g.lineWidth=lw;g.lineCap='round';g.stroke();}
function eyeX(g,x,y,s,dir){g.beginPath();g.moveTo(x-s*dir,y-s);g.lineTo(x+s*dir*.6,y);g.lineTo(x-s*dir,y+s);g.lineWidth=13;g.lineCap='round';g.lineJoin='round';g.stroke();}
function eyeSpiral(g,x,y,s,t){g.save();g.translate(x,y);g.rotate(t*6);g.beginPath();for(let a=0;a<TAU*2.3;a+=.2){const r=s*a/(TAU*2.3);g.lineTo(Math.cos(a)*r,Math.sin(a)*r);}g.lineWidth=9;g.lineCap='round';g.stroke();g.restore();}
function eyeHeart(g,x,y,s,t){const p=1+Math.sin(t*9)*.08;heartPath(g,x,y+s*.1,s*1.7*p);g.fillStyle='#ff4f9a';g.fill();g.fillStyle='rgba(255,255,255,.8)';g.beginPath();g.ellipse(x-s*.32,y-s*.3,s*.16,s*.24,-.6,0,TAU);g.fill();}
function drawCuteFace(g,W,H,o,f){
 // o: style options, f: {expr,look,blink,t}
 g.clearRect(0,0,W,H);
 const cx=W/2,ey=o.eyeY,sp=o.eyeGap,ew=o.eyeW,eh=o.eyeH,ink=o.ink||'#160f2c',t=f.t,e=f.expr;
 g.strokeStyle=ink;g.fillStyle=ink;
 // eye patch (puppy) and blush
 if(o.patch){g.fillStyle=o.patch;g.beginPath();g.ellipse(cx+sp*.5+6,ey+4,ew*1.75,eh*1.5,.3,0,TAU);g.fill();}
 const blush=e==='love'||e==='giggle'?.85:.55;
 g.fillStyle='rgba(255,105,150,'+blush+')';for(const s of [-1,1]){g.beginPath();g.ellipse(cx+s*(sp*.5+ew*1.05),o.blushY,ew*.9,ew*.46,0,0,TAU);g.fill();}
 g.strokeStyle=ink;g.fillStyle=ink;
 const L={x:f.look.x,y:f.look.y};
 for(const s of [-1,1]){
  const x=cx+s*sp*.5,y=ey;
  if(e==='dizzy')eyeSpiral(g,x,y,ew*1.1,t*(s>0?1:-1));
  else if(e==='ouch'||e==='sneeze')eyeX(g,x,y,ew*.8,s);
  else if(e==='love')eyeHeart(g,x,y,ew*1.2,t);
  else if(e==='giggle')eyeArc(g,x,y,ew*.95,true);
  else if(e==='asleep')eyeArc(g,x,y,ew*.9,false);
  else if(e==='yawn'||e==='wake'){g.save();g.beginPath();g.rect(x-ew*1.6,y-eh*(e==='wake'?.2:-.1),ew*3.2,eh*3);g.clip();eyeOpen(g,x,y,ew,eh,{x:0,y:.6},o.iris);g.restore();g.beginPath();g.moveTo(x-ew*1.1,y-eh*(e==='wake'?.2:-.1));g.lineTo(x+ew*1.1,y-eh*(e==='wake'?.2:-.1));g.lineWidth=10;g.lineCap='round';g.stroke();}
  else if(f.blink>.5)eyeArc(g,x,y,ew*.85,false,12);
  else{const big=e==='wow'?1.18:1;eyeOpen(g,x,y,ew*big,eh*big,L,o.iris);}
 }
 // mouth
 const my=o.mouthY,mw=o.mouthW;g.lineWidth=11;g.lineCap='round';g.lineJoin='round';g.strokeStyle=ink;
 const open=(w,h,tongue)=>{g.fillStyle='#4a1530';g.beginPath();g.ellipse(cx,my+h*.2,w,h,0,0,TAU);g.fill();if(tongue){g.fillStyle='#ff6f91';g.beginPath();g.ellipse(cx,my+h*.7,w*.62,h*.45,0,0,TAU);g.fill();}};
 if(e==='wow')open(mw*.38,mw*.42,false);
 else if(e==='giggle'){g.fillStyle='#4a1530';g.beginPath();g.moveTo(cx-mw*.7,my-6);g.quadraticCurveTo(cx,my-14,cx+mw*.7,my-6);g.quadraticCurveTo(cx,my+mw*.95,cx-mw*.7,my-6);g.fill();g.fillStyle='#ff6f91';g.beginPath();g.ellipse(cx,my+mw*.42,mw*.36,mw*.2,0,0,TAU);g.fill();}
 else if(e==='ouch'){g.beginPath();for(let i=0;i<=6;i++){g.lineTo(cx-mw*.6+i*mw*.2,my+(i%2?-8:8));}g.stroke();}
 else if(e==='dizzy'){g.beginPath();for(let i=0;i<=24;i++){const x=cx-mw*.7+i*mw*1.4/24;g.lineTo(x,my+Math.sin(i*.8+t*8)*7);}g.stroke();}
 else if(e==='yawn')open(mw*.42,mw*.55,true);
 else if(e==='sneeze')open(mw*.5,mw*.38,false);
 else if(e==='asleep'){g.beginPath();g.arc(cx,my-4,mw*.22,.2*Math.PI,.8*Math.PI);g.stroke();}
 else if(o.w){ // puppy-style "w" mouth
  g.beginPath();g.moveTo(cx-mw*.62,my-6);g.quadraticCurveTo(cx-mw*.31,my+20,cx,my-2);g.quadraticCurveTo(cx+mw*.31,my+20,cx+mw*.62,my-6);g.stroke();
  if(e==='love'||e==='happy'&&o.tongue){g.fillStyle='#ff6f91';g.beginPath();g.ellipse(cx+4,my+16,mw*.2,mw*.26,0,0,TAU);g.fill();}
 }
 else{g.beginPath();g.arc(cx,my-mw*.32,mw*.6,.22*Math.PI,.78*Math.PI);g.stroke();if(e==='love'){g.fillStyle='#ff6f91';g.beginPath();g.ellipse(cx,my+mw*.2,mw*.18,mw*.14,0,0,TAU);g.fill();}}
 if(o.fangs&&!['wow','yawn','sneeze','giggle'].includes(e)){g.fillStyle='#fff';for(const s of [-1,1]){g.beginPath();g.moveTo(cx+s*mw*.28,my+2);g.lineTo(cx+s*mw*.2,my+16);g.lineTo(cx+s*mw*.12,my+3);g.closePath();g.fill();}}
 if(o.nostrils){g.fillStyle=ink;for(const s of [-1,1]){g.beginPath();g.ellipse(cx+s*16,my-40,5,4,0,0,TAU);g.fill();}}
}
function drawScreenFace(g,W,H,o,f){
 // the robot's LED face on a dark glass screen
 const t=f.t,e=f.expr;
 g.fillStyle='#04101e';g.fillRect(0,0,W,H);
 const glitch=e==='glitch';
 g.save();
 if(glitch){g.translate((Math.random()-.5)*26,(Math.random()-.5)*8);}
 const col=e==='love'?'#ff7ad1':e==='ouch'||glitch?'#ff6b7d':e==='giggle'?'#ffe15a':e==='asleep'?'#3c6f8f':'#62f2ff';
 g.shadowColor=col;g.shadowBlur=24;g.strokeStyle=col;g.fillStyle=col;g.lineCap='round';g.lineJoin='round';
 const cx=W/2,ey=H*.42,sp=W*.32,ew=W*.085,my=H*.73;
 for(const s of [-1,1]){
  const x=cx+s*sp*.5,lx=f.look.x*14,ly=f.look.y*8;
  if(e==='dizzy'){eyeSpiral(g,x,ey,ew*1.2,t*(s>0?1:-1));}
  else if(e==='ouch'||e==='sneeze'){g.lineWidth=12;eyeX(g,x,ey,ew*.8,s);}
  else if(e==='love'){heartPath(g,x,ey+6,ew*2.2);g.fill();}
  else if(e==='giggle'){g.lineWidth=13;eyeArc(g,x,ey,ew,true,13);}
  else if(e==='asleep'){g.lineWidth=10;g.beginPath();g.moveTo(x-ew,ey);g.lineTo(x+ew,ey);g.stroke();}
  else if(glitch){g.fillRect(x-ew+Math.random()*10,ey-ew*.6,ew*2*(.5+Math.random()*.6),ew*1.2);}
  else if(f.blink>.5){g.lineWidth=10;g.beginPath();g.moveTo(x-ew,ey);g.lineTo(x+ew,ey);g.stroke();}
  else{const big=e==='wow'?1.25:1;roundRect(g,x-ew*.75*big+lx,ey-ew*1.1*big+ly,ew*1.5*big,ew*2.2*big,ew*.7*big);g.fill();}
 }
 g.lineWidth=10;
 if(e==='wow'||e==='yawn'){g.beginPath();g.arc(cx,my,e==='yawn'?20:15,0,TAU);g.stroke();}
 else if(e==='giggle'||e==='love'){g.beginPath();g.arc(cx,my-18,34,.15*Math.PI,.85*Math.PI);g.stroke();}
 else if(e==='ouch'||e==='dizzy'||glitch){g.beginPath();for(let i=0;i<=8;i++)g.lineTo(cx-48+i*12,my+(i%2?-7:7));g.stroke();}
 else if(e==='asleep'){g.font='900 40px system-ui,sans-serif';g.textAlign='center';g.fillText('z',cx+70,ey-48+Math.sin(t*2)*5);g.fillRect(cx-26,my-4,52,8);}
 else{g.beginPath();g.arc(cx,my-14,28,.2*Math.PI,.8*Math.PI);g.stroke();}
 g.restore();
 // scanlines and glass sheen
 g.shadowBlur=0;g.fillStyle='rgba(0,0,0,.18)';for(let y=0;y<H;y+=6)g.fillRect(0,y,W,2);
 if(glitch){for(let i=0;i<5;i++){g.fillStyle='rgba(98,242,255,'+(.15+Math.random()*.3)+')';g.fillRect(0,Math.random()*H,W,4+Math.random()*10);}}
}

// ---------- materials ----------
const M={
 std:(color,o={})=>new T.MeshStandardMaterial({color,roughness:.55,metalness:0,...o}),
 phys:(color,o={})=>new T.MeshPhysicalMaterial({color,roughness:.42,clearcoat:.35,clearcoatRoughness:.35,...o}),
 glow:(color,i=2)=>new T.MeshStandardMaterial({color,emissive:color,emissiveIntensity:i,roughness:.3})
};
const mesh=(geo,mat,{x=0,y=0,z=0,sx=1,sy=1,sz=1,rx=0,ry=0,rz=0,shadow=true}={})=>{const m=new T.Mesh(geo,mat);m.position.set(x,y,z);m.scale.set(sx,sy,sz);m.rotation.set(rx,ry,rz);m.castShadow=shadow;m.receiveShadow=false;return m;};
const sphere=(r,seg=48)=>new T.SphereGeometry(r,seg,Math.round(seg*.75));

// A face patch wrapping the front of a round body.
function facePatch(r,{w=1.7,h=1.5,lift=.12,size=512,style,opts}){
 const c=document.createElement('canvas');c.width=size;c.height=size;
 const tex=new T.CanvasTexture(c);tex.colorSpace=T.SRGBColorSpace;tex.anisotropy=8;
 const geo=new T.SphereGeometry(r,64,48,Math.PI/2-w/2,w,Math.PI/2-h/2-lift,h);
 const mat=new T.MeshStandardMaterial({map:tex,transparent:true,roughness:.32,metalness:0,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-2});
 const m=new T.Mesh(geo,mat);m.renderOrder=2;
 return {mesh:m,canvas:c,ctx:c.getContext('2d'),tex,style,opts,key:''};
}

// ---------- the five pets ----------
// Each pet is round, about 0.25 room units across, with its face toward +Z.
function buildJelly(){
 const g=new T.Group(),parts={};
 const body=mesh(sphere(.25,64),M.phys('#1fd1b4',{roughness:.1,clearcoat:1,clearcoatRoughness:.06,transparent:true,opacity:.93,sheen:1,sheenColor:new T.Color('#c9fff6'),sheenRoughness:.3,iridescence:.55,iridescenceIOR:1.3,emissive:'#0a6a5c',emissiveIntensity:.28,envMapIntensity:1.2}),{sy:.9});
 const core=mesh(sphere(.16),M.std('#9bfff0',{emissive:'#53f5dc',emissiveIntensity:.55,transparent:true,opacity:.55,roughness:.2}),{y:-.03,sy:.85,shadow:false});
 const drip=mesh(sphere(.07),body.material,{y:.215,sy:1.25});
 const drip2=mesh(sphere(.035),body.material,{x:.02,y:.29});
 parts.bubbles=[];for(let i=0;i<5;i++){const b=mesh(sphere(.016+Math.random()*.014,16),M.std('#ffffff',{transparent:true,opacity:.6,roughness:.05,emissive:'#bffff6',emissiveIntensity:.4}),{shadow:false});b.userData={a:Math.random()*TAU,r:.07+Math.random()*.08,s:.6+Math.random()*.8,y:Math.random()};g.add(b);parts.bubbles.push(b);}
 g.add(core,body,drip,drip2);
 const face=facePatch(.252,{w:1.75,h:1.45,lift:.05,style:'cute',opts:{eyeY:250,eyeGap:200,eyeW:34,eyeH:44,iris:'#2ad7c0',blushY:318,mouthY:330,mouthW:52}});
 face.mesh.scale.y=.9;g.add(face.mesh);
 return {group:g,face,parts,squashy:1.7,wobble:1};
}
function buildDragon(){
 const g=new T.Group(),parts={};
 const purple=M.phys('#8b5cf6',{roughness:.45,clearcoat:.45,sheen:.6,sheenColor:new T.Color('#d8c6ff')});
 const cream=M.std('#ffe2ad',{roughness:.6});
 const orange=M.phys('#ff9a3c',{roughness:.45,side:T.DoubleSide});
 g.add(mesh(sphere(.25,64),purple));
 g.add(mesh(sphere(.19),cream,{y:-.085,z:.12,sx:1,sy:.95,sz:.62}));
 for(const s of [-1,1]){
  const horn=mesh(new T.ConeGeometry(.034,.12,20),M.std('#fff3d1',{roughness:.4}),{x:s*.1,y:.225,z:-.01,rz:-s*.35,rx:-.2});g.add(horn);
  const foot=mesh(sphere(.06),purple,{x:s*.11,y:-.21,z:.07,sy:.6});g.add(foot);
  // stubby arms on shoulder hinges, so it can flail, wave and hug
  const arm=new T.Group();arm.position.set(s*.2,-.05,.09);arm.add(mesh(sphere(.05),purple,{x:s*.02,y:-.045,sy:1.4}));arm.add(mesh(sphere(.022,16),cream,{x:s*.03,y:-.105}));g.add(arm);(parts.arms||(parts.arms=[])).push({arm,s});
 }
 // back spikes
 for(let i=0;i<4;i++){const a=.35+i*.42;g.add(mesh(new T.ConeGeometry(.034-i*.004,.075,16),orange,{y:Math.cos(a)*.245,z:-Math.sin(a)*.245,rx:-a}));}
 // wings: scalloped, hinged at the shoulders
 const shape=new T.Shape();shape.moveTo(0,0);shape.lineTo(.2,.13);shape.quadraticCurveTo(.2,.04,.24,0);shape.quadraticCurveTo(.17,-.01,.16,-.06);shape.quadraticCurveTo(.1,-.04,.08,-.09);shape.quadraticCurveTo(.03,-.04,0,0);
 const wingGeo=new T.ShapeGeometry(shape,12);
 parts.wings=[];for(const s of [-1,1]){const hinge=new T.Group();hinge.position.set(s*.16,.06,-.13);const w=mesh(wingGeo,orange,{sx:s});w.rotation.y=s*.5;hinge.add(w);g.add(hinge);parts.wings.push({hinge,s});}
 // tail: tapering beads curling up, with a spade
 const tail=new T.Group();tail.position.set(0,-.12,-.2);const beads=[];
 for(let i=0;i<6;i++){const b=mesh(sphere(.062-i*.008,24),purple);tail.add(b);beads.push(b);}
 const spade=mesh(new T.ConeGeometry(.045,.07,4),orange,{sz:.5});tail.add(spade);
 g.add(tail);parts.tail={group:tail,beads,spade};
 const face=facePatch(.253,{w:1.6,h:1.25,lift:.18,style:'cute',opts:{eyeY:222,eyeGap:190,eyeW:32,eyeH:40,iris:'#ffb547',blushY:290,mouthY:316,mouthW:46,fangs:true,nostrils:true}});
 g.add(face.mesh);
 return {group:g,face,parts,squashy:1,wobble:0};
}
function buildHamster(){
 const g=new T.Group(),parts={};
 const fur=M.phys('#f0ad5c',{roughness:.75,clearcoat:0,sheen:1,sheenColor:new T.Color('#fff0d6'),sheenRoughness:.6});
 const cream=M.phys('#fff2db',{roughness:.8,clearcoat:0,sheen:1,sheenColor:new T.Color('#ffffff')});
 const pink=M.std('#ffadc0',{roughness:.6});
 g.add(mesh(sphere(.25,64),fur,{sx:1.06,sy:.92}));
 g.add(mesh(sphere(.205),cream,{y:-.05,z:.115,sy:.9,sz:.62}));
 for(const s of [-1,1]){
  const ear=new T.Group();ear.position.set(s*.15,.18,-.01);ear.rotation.z=-s*.35;
  ear.add(mesh(sphere(.066,24),fur,{sz:.42}));ear.add(mesh(sphere(.042,20),pink,{z:.02,sz:.3,shadow:false}));g.add(ear);
  g.add(mesh(sphere(.078),cream,{x:s*.135,y:-.07,z:.15,sz:.8}));
  g.add(mesh(sphere(.032,16),pink,{x:s*.07,y:-.17,z:.19}));
  g.add(mesh(sphere(.05,20),fur,{x:s*.12,y:-.205,z:.05,sy:.55}));
 }
 // a little striped nightcap with a pompom
 const capTex=canvasTex(256,256,(c,W,H)=>{c.fillStyle='#4b7cf0';c.fillRect(0,0,W,H);c.fillStyle='#dfe9ff';for(let y=0;y<H;y+=52)c.fillRect(0,y,W,22);});
 const capMat=M.phys('#ffffff',{map:capTex,roughness:.7,clearcoat:0,sheen:1,sheenColor:new T.Color('#ffffff')});
 const cap=new T.Group();cap.position.set(.07,.2,-.02);cap.rotation.set(-.15,0,-.45);
 cap.add(mesh(new T.CylinderGeometry(.115,.12,.04,32),M.phys('#f4f7ff',{roughness:.8,clearcoat:0}),{y:0}));
 const capTop=new T.Group();capTop.position.y=.02;cap.add(capTop);
 capTop.add(mesh(new T.ConeGeometry(.105,.2,32,1,true),capMat,{y:.1}));
 const pom=mesh(sphere(.04,24),M.phys('#ffffff',{roughness:.9,clearcoat:0,sheen:1}),{y:.205});capTop.add(pom);
 g.add(cap);parts.cap={cap,top:capTop,pom};
 const face=facePatch(.253,{w:1.55,h:1.25,lift:.12,style:'cute',opts:{eyeY:236,eyeGap:178,eyeW:27,eyeH:33,iris:'#8a4b1a',blushY:298,mouthY:314,mouthW:36,w:true}});
 face.mesh.scale.set(1.06,.92,1);g.add(face.mesh);
 return {group:g,face,parts,squashy:1.1,wobble:.2};
}
function buildRobot(){
 const g=new T.Group(),parts={};
 const shell=M.phys('#eef2fb',{roughness:.26,metalness:.25,clearcoat:.8,clearcoatRoughness:.15});
 const trim=M.phys('#ffb02e',{roughness:.35,metalness:.3,clearcoat:.5});
 const dark=M.phys('#0b1626',{roughness:.12,clearcoat:1,clearcoatRoughness:.05,metalness:.1});
 const geo=T.RoundedBoxGeometry?new T.RoundedBoxGeometry(.44,.4,.38,6,.1):new T.BoxGeometry(.44,.4,.38);
 g.add(mesh(geo,shell));
 const bezel=T.RoundedBoxGeometry?new T.RoundedBoxGeometry(.36,.26,.04,4,.05):new T.BoxGeometry(.36,.26,.04);
 g.add(mesh(bezel,dark,{z:.18,y:.01}));
 // face screen
 const c=document.createElement('canvas');c.width=512;c.height=384;const tex=new T.CanvasTexture(c);tex.colorSpace=T.SRGBColorSpace;
 const scr=new T.Mesh(new T.PlaneGeometry(.32,.225),new T.MeshStandardMaterial({map:tex,emissiveMap:tex,emissive:'#ffffff',emissiveIntensity:1.35,roughness:.15,metalness:0}));scr.position.set(0,.01,.2015);scr.renderOrder=2;g.add(scr);
 const face={mesh:scr,canvas:c,ctx:c.getContext('2d'),tex,style:'screen',opts:{},key:''};
 // antenna with a mood light
 g.add(mesh(new T.CylinderGeometry(.01,.012,.11,12),M.std('#b8c3d8',{metalness:.6,roughness:.3}),{y:.25}));
 const bulbMat=M.glow('#62f2ff',2.2);const bulb=mesh(sphere(.036,24),bulbMat,{y:.315});g.add(bulb);parts.bulb=bulb;
 for(const s of [-1,1]){
  g.add(mesh(new T.CylinderGeometry(.055,.055,.04,24),trim,{x:s*.235,y:.03,rz:Math.PI/2}));
  const arm=new T.Group();arm.position.set(s*.225,-.06,0);
  const cap=T.CapsuleGeometry?new T.CapsuleGeometry(.032,.07,6,12):new T.CylinderGeometry(.03,.03,.12,12);
  arm.add(mesh(cap,shell,{y:-.055}));arm.add(mesh(sphere(.04,20),trim,{y:-.115}));g.add(arm);
  (parts.arms||(parts.arms=[])).push({arm,s});
  g.add(mesh(sphere(.05,20),dark,{x:s*.11,y:-.215,z:.02,sy:.55}));
 }
 // chest lights
 parts.lights=[];for(let i=0;i<3;i++){const l=mesh(sphere(.012,12),M.glow(['#ff6b7d','#bafb45','#62f2ff'][i],2),{x:-.04+i*.04,y:-.15,z:.195,shadow:false});g.add(l);parts.lights.push(l);}
 return {group:g,face,parts,squashy:.55,wobble:.4};
}
function buildPuppy(){
 const g=new T.Group(),parts={};
 const fur=M.phys('#f7f0ff',{roughness:.7,clearcoat:0,sheen:1,sheenColor:new T.Color('#ffffff'),sheenRoughness:.5});
 const lilac=M.phys('#8c66e0',{roughness:.65,clearcoat:0,sheen:1,sheenColor:new T.Color('#d9c8ff')});
 g.add(mesh(sphere(.25,64),fur));
 g.add(mesh(sphere(.11),lilac,{x:-.12,y:.07,z:-.17,sz:.5,rx:.5,ry:-.6,shadow:false}));
 g.add(mesh(sphere(.085),fur,{y:-.065,z:.205,sx:1.15,sy:.8,sz:.85}));
 g.add(mesh(sphere(.03,24),M.phys('#1b1430',{roughness:.15,clearcoat:1}),{y:-.035,z:.286,sx:1.2}));
 parts.ears=[];for(const s of [-1,1]){
  const hinge=new T.Group();hinge.position.set(s*.19,.13,.05);
  const ear=mesh(sphere(.12,32),lilac,{y:-.11,sx:.55,sy:1.2,sz:.32,rz:s*.12});hinge.add(ear);hinge.rotation.z=s*.25;g.add(hinge);parts.ears.push({hinge,s});
  g.add(mesh(sphere(.055,20),fur,{x:s*.115,y:-.21,z:.07,sy:.55}));
 }
 // little space antennae with glowing star tips
 parts.antennae=[];[['#ffd84a',-1],['#ff7fd1',1]].forEach(([col,s])=>{
  const base=new T.Group();base.position.set(s*.075,.235,-.02);base.rotation.z=-s*.28;
  base.add(mesh(new T.CylinderGeometry(.008,.01,.11,10),M.std('#c9b6ff',{roughness:.4}),{y:.055}));
  base.add(mesh(sphere(.03,20),M.glow(col,1.8),{y:.12}));g.add(base);parts.antennae.push({base,s});
 });
 const tail=new T.Group();tail.position.set(0,-.07,-.225);
 tail.add(mesh(T.CapsuleGeometry?new T.CapsuleGeometry(.035,.08,6,12):sphere(.05),lilac,{y:.05,rx:-.5}));
 g.add(tail);parts.tail=tail;
 const face=facePatch(.252,{w:1.6,h:1.45,lift:.05,style:'cute',opts:{eyeY:200,eyeGap:186,eyeW:29,eyeH:37,iris:'#7b5cff',blushY:262,mouthY:338,mouthW:40,w:true,tongue:true,patch:'rgba(140,102,224,.85)'}});
 g.add(face.mesh);
 return {group:g,face,parts,squashy:1.15,wobble:.3};
}
const BUILD={jelly:buildJelly,dragon:buildDragon,hamster:buildHamster,robot:buildRobot,puppy:buildPuppy};

// ---------- the room's furniture ----------
// A point on the wall at a latitude (+ is the blue half) and longitude
// (180 is the back wall, straight through the window).
function wallDir(lat,lon){const a=lat*Math.PI/180,o=lon*Math.PI/180;return V(Math.cos(a)*Math.sin(o),Math.sin(a),Math.cos(a)*Math.cos(o));}
function furnish(room,clip,{swingOnly=false}={}){
 const clay=(color,o={})=>new T.MeshStandardMaterial({color,roughness:.82,metalness:0,clippingPlanes:clip,...o});
 const wood=clay('#9a6a3f'),woodDark=clay('#6d4526'),frame=clay('#14307f',{roughness:.6});
 // place a group on the wall, its +Z facing into the room, its +Y toward the blue pole
 const place=(grp,lat,lon,inset=.012,size=1.4)=>{grp.position.copy(wallDir(lat,lon).multiplyScalar(1-inset));grp.lookAt(0,0,0);grp.scale.setScalar(size);room.add(grp);return grp;};
 const sky=canvasTex(256,256,(g,W,H)=>{const r=g.createRadialGradient(W*.45,H*.35,8,W/2,H/2,W*.6);r.addColorStop(0,'#f5ffe0');r.addColorStop(.5,'#cdeaa8');r.addColorStop(1,'#7fb87a');g.fillStyle=r;g.fillRect(0,0,W,H);g.fillStyle='rgba(120,180,100,.8)';g.beginPath();g.moveTo(0,H*.62);g.quadraticCurveTo(W*.3,H*.45,W*.55,H*.6);g.quadraticCurveTo(W*.8,H*.72,W,H*.55);g.lineTo(W,H);g.lineTo(0,H);g.fill();g.fillStyle='rgba(255,252,224,.9)';g.beginPath();g.arc(W*.66,H*.3,24,0,TAU);g.fill();});
 if(!swingOnly){
 // 1. round window with a cushion nook, on the blue wall
 {const g=new T.Group();
  const glassMat=new T.MeshBasicMaterial({map:sky,clippingPlanes:clip});glassMat.color.setScalar(1.15);
  g.add(mesh(new T.CircleGeometry(.15,48),glassMat,{z:-.005,shadow:false}));
  g.add(mesh(new T.TorusGeometry(.155,.024,14,56),frame));
  const cush=clay('#86a8f5');g.add(mesh(sphere(.09,32),clay('#5d86e8'),{y:-.12,z:.04,sx:1.7,sy:.42,sz:.75}));
  g.add(mesh(sphere(.05,24),cush,{x:-.06,y:-.085,z:.06,sx:1.2,sy:.8,sz:.8}));g.add(mesh(sphere(.05,24),cush,{x:.06,y:-.088,z:.06,sx:1.25,sy:.75,sz:.8}));
  place(g,30,215);}
 // 2. a shelf with a book and a leaf, on the blue wall
 {const g=new T.Group();
  g.add(mesh(new T.BoxGeometry(.3,.024,.08),wood,{z:.04}));g.add(mesh(new T.BoxGeometry(.3,.01,.08),woodDark,{y:-.016,z:.04}));
  g.add(mesh(new T.BoxGeometry(.11,.032,.065),clay('#f1e3c6'),{x:-.06,y:.028,z:.045}));g.add(mesh(new T.BoxGeometry(.112,.01,.067),clay('#c94f6d'),{x:-.06,y:.046,z:.045}));
  g.add(mesh(sphere(.045,20),clay('#63c64a'),{x:.07,y:.03,z:.05,sx:1.4,sy:.25,sz:.7,rz:.6}));
  place(g,24,148);}
 // 3. a little round window on the other side, so every way you turn has something
 {const g=new T.Group();const glassMat=new T.MeshBasicMaterial({map:sky,clippingPlanes:clip});
  g.add(mesh(new T.CircleGeometry(.09,40),glassMat,{z:-.004,shadow:false}));g.add(mesh(new T.TorusGeometry(.094,.018,12,44),frame));place(g,36,95);}
 {const g=new T.Group();const glassMat=new T.MeshBasicMaterial({map:sky,clippingPlanes:clip});
  g.add(mesh(new T.CircleGeometry(.09,40),glassMat,{z:-.004,shadow:false}));g.add(mesh(new T.TorusGeometry(.094,.018,12,44),frame));place(g,40,300);}
 // 4. a warm lantern, high on the blue wall
 {const g=new T.Group();g.add(mesh(sphere(.035,24),new T.MeshStandardMaterial({color:'#ffe27a',emissive:'#ffcf4a',emissiveIntensity:2.2,roughness:.4,clippingPlanes:clip}),{z:.04,shadow:false}));
  g.add(mesh(new T.CylinderGeometry(.012,.02,.03,12),woodDark,{y:.04,z:.04}));place(g,52,175);}
 // 5. toys on the red floor: a ball, a sprouting pot and a floor cushion
 {const g=new T.Group();g.add(mesh(sphere(.045,28),clay('#ffd44f'),{z:.04}));g.add(mesh(new T.TorusGeometry(.046,.008,8,32),clay('#ff8a3c'),{z:.04,ry:Math.PI/2}));place(g,-42,232);}
 {const g=new T.Group();g.add(mesh(new T.CylinderGeometry(.045,.034,.07,20),clay('#a8532f'),{y:0,z:.045}));
  for(const [x,rz] of [[-.015,.5],[.015,-.5],[0,0]])g.add(mesh(sphere(.022,16),clay('#63c64a'),{x,y:.06,z:.045,sx:.55,sy:1.4,sz:.4,rz}));place(g,-38,128);}
 {const g=new T.Group();g.add(mesh(sphere(.08,28),clay('#ffb3a0'),{z:.03,sx:1.5,sy:1.1,sz:.4}));place(g,-30,300);}
 }
 // 6. the swing: ropes from a hook near the blue pole; the game tells it which way is down
 const hook=new T.Group();hook.position.copy(wallDir(64,190).multiplyScalar(.985));hook.scale.setScalar(1.25);room.add(hook);
 const rope=clay('#c89a63'),swing=new T.Group();hook.add(swing);
 const L=.36;
 for(const x of [-.07,.07])swing.add(mesh(new T.CylinderGeometry(.005,.005,L,6),rope,{x,y:-L/2}));
 swing.add(mesh(new T.BoxGeometry(.2,.022,.07),wood,{y:-L}));swing.add(mesh(new T.BoxGeometry(.2,.008,.07),woodDark,{y:-L-.014}));
 hook.add(mesh(sphere(.016,12),woodDark,{shadow:false}));
 return {hook,swing,dir:V(0,-1,0),vel:V(),inward:hook.position.clone().normalize().multiplyScalar(-1)};
}

// ---------- the scene ----------
// Blender-shaded pets: each surface reads its light from a matcap, a picture of
// one ball lit in Blender (scripts/blender/ball-pet-matcaps.py), tinted with the
// part's own colour. Shapes, moves, faces and glows stay live.
function surfaceOf(m){
 if(m.transparent&&m.opacity<1&&!m.map)return 'jelly';
 if(m.metalness>=.2)return 'metal';
 if(m.isMeshPhysicalMaterial&&m.sheen>0&&!(m.clearcoat>0))return 'fur';
 if(m.isMeshPhysicalMaterial&&m.clearcoat>=.3)return 'gloss';
 return 'clay';
}
function applyLook(group,skip,caps,cache){
 group.traverse(n=>{
  if(!n.isMesh||skip.includes(n))return;const m=n.material;
  if(!m||!(m.isMeshStandardMaterial)||m.isMeshMatcapMaterial)return;
  if(m.emissiveIntensity>=.5&&m.emissive&&m.emissive.getHex()!==0)return; // glows stay glowing
  const surf=surfaceOf(m),key=surf+m.color.getHexString()+(m.opacity<1?m.opacity:'')+(m.map?m.map.uuid:'')+m.side;
  let mm=cache.get(key);
  if(!mm){mm=new T.MeshMatcapMaterial({matcap:caps[surf],color:m.color.clone(),map:m.map||null,transparent:m.transparent,opacity:m.opacity,side:m.side});mm.__shared=true;cache.set(key,mm);}
  n.material=mm;if(!m.__shared)m.dispose();
 });
}
function create(canvas,{onLost,roomMap,petLook}={}){
 const renderer=new T.WebGLRenderer({canvas,antialias:true,alpha:true,powerPreference:'high-performance',preserveDrawingBuffer:false});
 renderer.setPixelRatio(Math.min(root.devicePixelRatio||1,1.75));
 renderer.outputColorSpace=T.SRGBColorSpace;renderer.toneMapping=T.ACESFilmicToneMapping;renderer.toneMappingExposure=.95;
 renderer.shadowMap.enabled=true;renderer.localClippingEnabled=true;renderer.shadowMap.type=T.PCFShadowMap;
 canvas.addEventListener('webglcontextlost',e=>{e.preventDefault();onLost?.();});
 if(!SPRITE.star)spriteTextures();
 const scene=new T.Scene();
 scene.background=canvasTex(512,512,(g,W,H)=>{const r=g.createRadialGradient(W/2,H*.48,10,W/2,H/2,W*.75);r.addColorStop(0,'#1c2a78');r.addColorStop(.5,'#0b1240');r.addColorStop(1,'#04061a');g.fillStyle=r;g.fillRect(0,0,W,H);});
 const pmrem=new T.PMREMGenerator(renderer);scene.environment=pmrem.fromScene(new T.RoomEnvironment(),.04).texture;scene.environmentIntensity=.32;
 const camera=new T.PerspectiveCamera(30,1,.1,30);camera.position.set(0,.2,4.4);
 const look=V(0,0,0);camera.lookAt(look);

 // lights live in the world, the room turns under them
 scene.add(new T.HemisphereLight('#cfe0ff','#ffb8a6',.42));
 const key=new T.DirectionalLight('#fff1dc',1.35);key.position.set(-1.2,3.2,2.6);key.castShadow=true;
 key.shadow.mapSize.set(1024,1024);key.shadow.camera.left=-1.2;key.shadow.camera.right=1.2;key.shadow.camera.top=1.2;key.shadow.camera.bottom=-1.2;key.shadow.camera.near=.5;key.shadow.camera.far=8;key.shadow.radius=6;key.shadow.bias=-.0015;key.shadow.normalBias=.02;
 scene.add(key);
 const rim=new T.DirectionalLight('#9ec4ff',.45);rim.position.set(2,1,-2);scene.add(rim);
 const nightlight=new T.PointLight('#ffd7a0',.7,3.2,1.6);nightlight.position.set(.35,.45,-.2);scene.add(nightlight);

 // the room: the inside of Ball2
 const room=new T.Group();scene.add(room);
 // roomMap: a picture of the furnished room rendered in Blender (a panorama from
 // the middle of the ball, in sphere layout). Its light is baked in, so it is
 // drawn as is; the furniture is in the picture, so only the swing is built.
 // roomMap is one picture, or one per pet ({dragon:url,...}); a pet's room
 // loads when that pet is picked and the old room stays up until it arrives.
 let shellMat;const loader=new T.TextureLoader(),roomTex=new Map();let roomWant='';
 const roomUrl=id=>typeof roomMap==='string'?roomMap:(roomMap?.[id]||roomMap?.default||'');
 function showRoom(id){
  const url=roomUrl(id);if(!url||url===roomWant)return;roomWant=url;
  const put=t=>{if(roomWant!==url)return;shellMat.map=t;shellMat.color.set('#ffffff');shellMat.needsUpdate=true;};
  if(roomTex.has(url))return put(roomTex.get(url));
  loader.load(url,t=>{t.colorSpace=T.SRGBColorSpace;t.anisotropy=8;roomTex.set(url,t);put(t);});
 }
 if(roomMap){shellMat=new T.MeshBasicMaterial({color:'#20264a',side:T.BackSide,toneMapped:false});if(typeof roomMap==='string')showRoom('');}
 else shellMat=new T.MeshStandardMaterial({map:roomTexture(),side:T.BackSide,roughness:.82,metalness:0,envMapIntensity:.35});
 const shell=new T.Mesh(new T.SphereGeometry(1,128,96),shellMat);shell.receiveShadow=true;room.add(shell);
 // the seam and its lights stop at the window, so they never float in front of the glass
 const windowClip=[new T.Plane(V(0,0,-1),GLASS)];
 const seam=new T.Mesh(new T.TorusGeometry(.988,.03,20,220),new T.MeshStandardMaterial({color:'#bafb45',emissive:'#9be62c',emissiveIntensity:.3,roughness:.35,clippingPlanes:windowClip}));seam.rotation.x=Math.PI/2;seam.receiveShadow=true;room.add(seam);
 // fairy lights along the seam
 const bulbs=new T.InstancedMesh(new T.SphereGeometry(.017,16,12),new T.MeshStandardMaterial({color:'#ffffff',emissive:'#ffffff',emissiveIntensity:1.3,roughness:.3,clippingPlanes:windowClip}),40);
 const cols=['#ffd35a','#ff7fc2','#7ff3ff','#fff4d6'].map(c=>new T.Color(c));const o3=new T.Object3D();
 for(let i=0;i<40;i++){const a=i/40*TAU;o3.position.set(Math.cos(a)*.955,0,Math.sin(a)*.955);o3.updateMatrix();bulbs.setMatrixAt(i,o3.matrix);bulbs.setColorAt(i,cols[i%4]);}
 room.add(bulbs);
 // furniture fixed to the walls (it turns with the ball), all made from simple shapes
 const swing=furnish(room,windowClip,{swingOnly:!!roomMap});
 // The window: a dark bezel ring with a thin lime line, and a hint of glass.
 const bezel=new T.Mesh(new T.TorusGeometry(.998,.07,28,180),M.phys('#0c1428',{roughness:.25,metalness:.5,clearcoat:1,clearcoatRoughness:.12}));bezel.position.z=GLASS;scene.add(bezel);
 const lime=new T.Mesh(new T.TorusGeometry(.935,.007,10,180),M.glow('#bafb45',.8));lime.position.z=GLASS+.02;scene.add(lime);
 const glass=new T.Mesh(new T.CircleGeometry(.94,96),new T.MeshBasicMaterial({map:canvasTex(512,512,(g,W,H)=>{g.clearRect(0,0,W,H);g.save();g.translate(W/2,H/2);g.rotate(-.7);const s=g.createLinearGradient(-W/2,0,W/2,0);s.addColorStop(0,'rgba(255,255,255,0)');s.addColorStop(.18,'rgba(255,255,255,.13)');s.addColorStop(.26,'rgba(255,255,255,0)');s.addColorStop(.3,'rgba(255,255,255,.07)');s.addColorStop(.34,'rgba(255,255,255,0)');g.fillStyle=s;g.fillRect(-W/2,-H/2,W,H);g.restore();const e=g.createRadialGradient(W/2,H/2,W*.36,W/2,H/2,W*.5);e.addColorStop(0,'rgba(255,255,255,0)');e.addColorStop(1,'rgba(180,210,255,.16)');g.fillStyle=e;g.beginPath();g.arc(W/2,H/2,W/2,0,TAU);g.fill();}),transparent:true,depthWrite:false,blending:T.AdditiveBlending}));
 glass.position.z=GLASS+.004;glass.renderOrder=10;scene.add(glass);

 // contact shadow under the pet
 const blob=new T.Mesh(new T.CircleGeometry(.3,40),new T.MeshBasicMaterial({map:SPRITE.shadow,transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-4}));blob.renderOrder=1;scene.add(blob);

 // petLook: {clay:url,fur:url,gloss:url,metal:url,jelly:url}; looksReady resolves when all are loaded
 let caps=null;const lookCache=new Map();
 const looksReady=petLook?Promise.all(Object.entries(petLook).map(([k,u])=>new Promise(res=>loader.load(u,t=>{t.colorSpace=T.SRGBColorSpace;res([k,t]);},undefined,()=>res([k,null]))))).then(list=>{caps=Object.fromEntries(list);if(Object.values(caps).some(t=>!t))caps=null;else if(pet)setPet(petId,{room:false});}):Promise.resolve();
 // pet rig: pivot (place + facing) > tumble > squash (scale along an axis) > model
 const pivot=new T.Group(),tumble=new T.Group(),sqA=new T.Group(),sqS=new T.Group(),sqB=new T.Group();
 pivot.add(tumble);tumble.add(sqA);sqA.add(sqS);sqS.add(sqB);scene.add(pivot);
 let pet=null,petId='';
 function setPet(id,{room=true}={}){
  if(pet){sqB.remove(pet.group);disposeTree(pet.group);}
  petId=id;pet=BUILD[id]();pet.id=id;sqB.add(pet.group);pet.face.key='';
  if(caps)applyLook(pet.group,[pet.face.mesh],caps,lookCache);
  if(room)showRoom(id);
  squash.k=0;squash.v=0;
  return pet;
 }
 function disposeTree(o){o.traverse(n=>{if(n.isMesh){n.geometry?.dispose?.();const m=n.material;if(m&&m!==shellMat&&!m.__shared){m.map?.dispose?.();m.dispose?.();}}});}

 // particles
 const pool=[];for(let i=0;i<110;i++){const s=new T.Sprite(new T.SpriteMaterial({map:SPRITE.star,transparent:true,depthWrite:false}));s.visible=false;s.renderOrder=5;scene.add(s);pool.push({s,life:0});}
 function emit(kind,pos,{vel=[0,0,0],life=1,size=.08,grow=0,grav=0,spin=0,additive=false,tint=null}={}){
  const p=pool.find(p=>p.life<=0);if(!p)return null;
  p.s.material.map=SPRITE[kind]||SPRITE.star;p.s.material.blending=additive?T.AdditiveBlending:T.NormalBlending;p.s.material.color.set(tint||'#ffffff');p.s.material.rotation=Math.random()*(spin?TAU:0);p.s.material.needsUpdate=true;
  p.s.position.copy(pos);p.vel=V(...vel);p.life=p.max=life;p.size=size;p.grow=grow;p.grav=grav;p.spin=spin;p.s.visible=true;p.s.scale.setScalar(size);
  return p;
 }
 function stepParticles(dt){
  for(const p of pool){if(p.life<=0)continue;p.life-=dt;if(p.life<=0){p.s.visible=false;continue;}
   p.vel.y-=p.grav*dt;p.s.position.addScaledVector(p.vel,dt);const k=p.life/p.max;
   p.s.material.opacity=Math.min(1,k*3)*(k>.85&&p.grow>0?(1-k)/.15:1);p.s.scale.setScalar(p.size*(1+p.grow*(1-k)));p.s.material.rotation+=p.spin*dt;}
 }
 const dizzy=[];for(let i=0;i<4;i++){const s=new T.Sprite(new T.SpriteMaterial({map:SPRITE.star,transparent:true,depthWrite:false}));s.visible=false;s.renderOrder=6;scene.add(s);dizzy.push(s);}

 // rendering pipeline with a soft bloom on lights and glows
 const composer=new T.EffectComposer(renderer);composer.addPass(new T.RenderPass(scene,camera));
 const bloom=new T.UnrealBloomPass(new T.Vector2(512,512),.32,.35,1.15);composer.addPass(bloom);composer.addPass(new T.OutputPass());
 let width=1,height=1,frame={radius:.5,center:.42,maxW:.46};
 function resize(w,h){
  width=Math.max(1,w);height=Math.max(1,h);renderer.setSize(width,height,false);composer.setSize(width,height);
  camera.aspect=width/height;
  // Size the round window in pixels, then slide it so its middle sits where the layout wants it.
  const rPx=Math.min(height*frame.radius,width*frame.maxW),R=1.07;
  const dist=R*(height/2)/(rPx*Math.tan(camera.fov*Math.PI/360));
  camera.position.set(0,.2*dist/4.4,dist);camera.lookAt(look);
  camera.setViewOffset(width,height,0,Math.round(height/2-height*frame.center),width,height);
  camera.updateProjectionMatrix();baseCam.copy(camera.position);
 }
 const baseCam=V(0,.2,4.4);
 function setFrame(f){frame={...frame,...f};resize(width,height);}

 // state for animation
 const squash={k:0,v:0,axis:V(0,1,0),stiff:240,damp:12};
 const tmpQ=new T.Quaternion(),tmpM=new T.Matrix4(),up=V(0,1,0),fwd=V(0,0,1);
 let knockLook=0,knockX=0,knockY=0,waveSide=0,tumbleAngle=0,tumbleAxis=V(1,0,0),blinkAt=1.5,blink=0,lookV={x:0,y:0},lookT={x:0,y:0},lookAt=0,clock=0,shakeCam=0,zzAt=0,lean=V(),earV=[0,0],earA=[0,0],wag=0,flap=0,lastFace='',faceAt=0,heartAt=0,sparkleAt=0;
 const petPos=V(0,-.75,-.1);
 const smoothUp=V(0,1,0);

 function bump(normalWorld,speed,glass){
  if(!pet)return;
  // squash along the hit, in the pet's own frame
  const n=V(...normalWorld).applyQuaternion(tmpQ.copy(pivot.quaternion).invert()).normalize();
  squash.axis.copy(n);squash.v-=Math.min(9,speed*(glass?4.2:3))*pet.squashy;
  if(speed>1.2)shakeCam=Math.min(.035,shakeCam+speed*.006);
  const contact=V(...normalWorld).multiplyScalar(.97);if(glass)contact.copy(petPos).add(V(0,0,.2));
  for(let i=0;i<(speed>1.6?4:2);i++){const p=emit('puff',contact,{vel:[rand(-.25,.25),rand(.05,.25),rand(-.15,.15)],life:.4,size:.04,grow:1});if(p)p.s.material.opacity=.7;}
  if(speed>2.6)for(let i=0;i<2;i++)emit('sparkle',petPos.clone().add(V(rand(-.15,.15),.2,.1)),{vel:[rand(-.6,.6),rand(.4,.9),0],life:.5,size:.06,additive:true,tint:'#fff2b0'});
 }
 function fx(kind){
  if(!pet)return;
  const headUp=smoothUp.clone(),front=V(0,0,1);
  if(kind==='sneeze'){
   const mouth=petPos.clone().addScaledVector(front,.26).addScaledVector(headUp,-.02);
   for(let i=0;i<22;i++)emit('spark',mouth,{vel:[rand(-.9,.9),rand(-.1,.9),rand(.6,1.6)],life:rand(.4,.8),size:rand(.03,.06),grav:1.5,additive:true,tint:['#ffd36b','#ff8a3d','#fff1a8'][i%3]});
   for(let i=0;i<3;i++)emit('puff',mouth,{vel:[rand(-.2,.2),rand(0,.2),rand(.3,.6)],life:.6,size:.05,grow:1.4,tint:'#d9d0e8'});
  }
  if(kind==='glitch'){for(let i=0;i<14;i++)emit('pixel',petPos.clone().add(V(rand(-.25,.25),rand(-.2,.3),rand(0,.25))),{vel:[rand(-.4,.4),rand(-.1,.4),0],life:rand(.25,.6),size:rand(.02,.045),additive:true});}
  if(kind==='heart'||kind==='love'){const n=kind==='love'?6:1;for(let i=0;i<n;i++)emit('heart',petPos.clone().addScaledVector(headUp,.22).add(V(rand(-.15,.15),0,.05)),{vel:[rand(-.15,.15),rand(.25,.45),0],life:1.6,size:rand(.06,.09),grow:.3});}
  if(kind==='giggle'||kind==='whee'){for(let i=0;i<3;i++)emit('sparkle',petPos.clone().add(V(rand(-.3,.3),rand(-.1,.3),.1)),{vel:[rand(-.3,.3),rand(.1,.5),0],life:.7,size:rand(.04,.07),additive:true,tint:'#ffffff',spin:3});}
  if(kind==='grumble'){emit('drop',petPos.clone().addScaledVector(headUp,.22).add(V(.17,0,.1)),{vel:[.05,.1,0],life:.9,size:.06});}
  if(kind==='wake'){for(let i=0;i<4;i++)emit('sparkle',petPos.clone().addScaledVector(headUp,.25).add(V(rand(-.2,.2),0,.1)),{vel:[rand(-.2,.2),.4,0],life:.6,size:.05,additive:true});}
  if(kind==='whoa'){for(let i=0;i<6;i++)emit('sparkle',petPos.clone().addScaledVector(headUp,.3).add(V(rand(-.25,.25),0,.1)),{vel:[rand(-.5,.5),rand(.2,.7),0],life:.6,size:rand(.04,.07),additive:true,tint:'#ffffff',spin:4});for(let i=0;i<3;i++)emit('puff',petPos.clone(),{vel:[rand(-.3,.3),rand(0,.3),rand(0,.2)],life:.45,size:.05,grow:1.2});}
  if(kind==='pop'){for(let i=0;i<7;i++)emit('sparkle',petPos.clone().add(V(rand(-.3,.3),rand(-.2,.3),.15)),{vel:[rand(-.8,.8),rand(0,.9),rand(0,.3)],life:.8,size:rand(.05,.09),additive:true,tint:['#bafb45','#ffffff','#ffd35a'][i%3],spin:4});for(let i=0;i<6;i++)emit('puff',petPos.clone(),{vel:[rand(-.5,.5),rand(-.1,.5),rand(0,.3)],life:.45,size:.06,grow:1.2});}
 }

 // Knock on the blue or red half: a ripple on that wall, and the pet looks over and waves.
 function knock(side){
  if(!pet)return;
  const pole=V(0,side==='red'?-1:1,0).applyQuaternion(room.quaternion);
  // the knocked half's middle as seen through the window (always on the back wall)
  const p=pole.clone().multiplyScalar(.8).add(V(0,0,-.6)).normalize();
  const hit=p.clone().multiplyScalar(.97),tint=side==='red'?'#ffb0bb':'#9cc0ff';
  for(let i=0;i<2;i++){const r=emit('ring',hit,{life:.55+i*.15,size:.06,grow:3.5,tint,additive:true});if(r)r.life=r.max=.55+i*.15;}
  for(let i=0;i<4;i++)emit('sparkle',hit,{vel:[rand(-.3,.3),rand(-.3,.3),rand(.1,.4)],life:.5,size:.05,additive:true,tint});
  shakeCam=Math.min(.03,shakeCam+.012);
  const local=hit.clone().sub(petPos).applyQuaternion(tmpQ.copy(pivot.quaternion).invert());
  knockX=clamp(local.x*2.4,-1,1);knockY=clamp(-local.y*1.6,-1,1);knockLook=1.8;waveSide=local.x>=0?1:-1;
 }
 // Which half of the wall is under a point on the canvas (CSS pixels): 'blue', 'red' or null.
 const ray=new T.Raycaster(),ndc=new T.Vector2();
 function wallSide(x,y){
  ndc.set(x/width*2-1,-(y/height)*2+1);ray.setFromCamera(ndc,camera);
  const hits=ray.intersectObject(shell,false);if(!hits.length)return null;
  const lp=room.worldToLocal(hits[0].point.clone());
  return lp.y>.06?'blue':lp.y<-.06?'red':null;
 }
 // s: {roomQ:[w,x,y,z], pos:[x,y,z], vel:[...], felt:[...], contact, state, face, airborne, rocking, petAccel:[...]}
 function update(dt,s){
  clock+=dt;
  room.quaternion.set(s.roomQ[1],s.roomQ[2],s.roomQ[3],s.roomQ[0]);
  stepSwing(dt);
  if(!pet)return;
  petPos.set(...s.pos);
  // which way is up for the pet: away from what it feels, or off the wall
  const feltV=V(...s.felt),fl=feltV.length();
  const want=fl>2?feltV.clone().multiplyScalar(-1/fl):smoothUp.clone();
  if(s.contact>.3){const wall=petPos.clone().normalize().multiplyScalar(-1);want.lerp(wall,.35).normalize();}
  const upK=s.airborne?1-Math.exp(-dt*1.2):1-Math.exp(-dt*9);
  smoothUp.lerp(want,upK).normalize();
  // face the window, turn a little toward where it's going
  const vel=V(...s.vel);
  fwd.set(0,0,1).addScaledVector(V(vel.x,0,0),.12);fwd.addScaledVector(smoothUp,-fwd.dot(smoothUp));if(fwd.lengthSq()<1e-4)fwd.set(0,0,1).cross(smoothUp);fwd.normalize();
  const xAxis=V().crossVectors(smoothUp,fwd).normalize();
  tmpM.makeBasis(xAxis,smoothUp,V().crossVectors(xAxis,smoothUp));
  pivot.quaternion.setFromRotationMatrix(tmpM);pivot.position.copy(petPos);
  // rolling: tumble while it rolls along the wall, then settle face-forward
  const sp=vel.length();
  const local=vel.clone().applyQuaternion(tmpQ.copy(pivot.quaternion).invert());
  if(s.rollStyle==='roll'&&s.contact>.5&&sp>.55&&!s.asleepStill){
   const ax=V(0,1,0).cross(local).normalize();if(ax.lengthSq()>.5){tumbleAxis.lerp(ax,.3).normalize();}
   tumbleAngle+=sp*dt/.25*.85;
  }else{
   const target=Math.round(tumbleAngle/TAU)*TAU;tumbleAngle+=(target-tumbleAngle)*(1-Math.exp(-dt*5));
  }
  if(s.airborne&&s.state==='giggle')tumbleAngle+=dt*2.4;
  tumble.quaternion.setFromAxisAngle(tumbleAxis,tumbleAngle);
  // lean into a slide (robot), wobble when dizzy
  let leanZ=0,leanX=0;
  if(s.rollStyle==='slide'){leanZ=clamp(-local.x*.25,-.4,.4);leanX=clamp(local.z*.25,-.3,.3);}
  if(s.state==='dizzy'){leanZ+=Math.sin(clock*7)*.16;leanX+=Math.cos(clock*5)*.08;}
  if(s.state==='giggle'&&!s.airborne){leanZ+=Math.sin(clock*18)*.06;}
  if(s.state==='glitch'){leanZ+=(Math.random()-.5)*.12;}
  if(s.state==='whoa'){leanZ+=Math.sin(clock*11)*.1;}
  if(s.state==='wave'){leanZ+=-waveSide*.12;}
  sqB.rotation.set(leanX,0,leanZ);
  // squash spring (jelly jiggles longest)
  const stiff=pet.wobble>.5?150:260,damp=pet.wobble>.5?5.5:13;
  squash.v+=(-stiff*squash.k-damp*squash.v)*dt;squash.k+=squash.v*dt;squash.k=clamp(squash.k,-.55,.6);
  let breathe=s.state==='asleep'?Math.sin(clock*1.6)*.035:Math.sin(clock*2.4)*.015;
  if(s.state==='yawn')breathe+=Math.sin(Math.min(1,s.since/1.5)*Math.PI)*.08;
  const k=squash.k;
  tmpQ.setFromUnitVectors(V(0,1,0),squash.axis);sqA.quaternion.copy(tmpQ);sqB.quaternion.copy(tmpQ.clone().invert());sqB.rotation.x+=leanX;sqB.rotation.z+=leanZ;
  sqS.scale.set(1-k*.55,1+k+breathe,1-k*.55);
  // eyes and blinks
  blinkAt-=dt;if(blinkAt<=0){blink=1;blinkAt=rand(2.2,5);if(Math.random()<.2)blinkAt=.18;}
  if(blink>0)blink=Math.max(0,blink-dt*7);
  lookAt-=dt;if(lookAt<=0){lookAt=rand(.8,2.6);lookT={x:rand(-.7,.7),y:rand(-.4,.4)};if(Math.random()<.4)lookT={x:0,y:0};}
  if(sp>.4){lookT={x:clamp(local.x*.7,-1,1),y:clamp(-local.y*.5,-1,1)};}
  if(knockLook>0){knockLook-=dt;lookT={x:knockX,y:knockY};}
  lookV.x+=(lookT.x-lookV.x)*(1-Math.exp(-dt*10));lookV.y+=(lookT.y-lookV.y)*(1-Math.exp(-dt*10));
  paintFace(s.face,dt);
  animateParts(dt,s,local);
  // contact shadow on the wall below the pet
  const down=fl>2?feltV.clone().normalize():smoothUp.clone().multiplyScalar(-1);
  const b=petPos.dot(down),c=petPos.lengthSq()-1,t=-b+Math.sqrt(Math.max(0,b*b-c));
  const hit=petPos.clone().addScaledVector(down,t),gap=Math.max(0,t-.25);
  blob.position.copy(hit.multiplyScalar(.985));blob.lookAt(V(0,0,0));
  blob.material.opacity=clamp(1-gap*1.6,0,1)*.9;blob.scale.setScalar(.9+gap*.8);
  blob.visible=blob.position.z<GLASS;
  // effects that follow states
  const head=petPos.clone().addScaledVector(smoothUp,.33);
  dizzy.forEach((st,i)=>{st.visible=s.state==='dizzy';if(!st.visible)return;const a=clock*4+i*TAU/dizzy.length;const r=.2;st.position.copy(head).add(V(Math.cos(a)*r,Math.sin(a*2)*.02,Math.sin(a)*r*.6));st.scale.setScalar(.075+Math.sin(a)*.012);st.material.opacity=1;});
  if(s.state==='asleep'){zzAt-=dt;if(zzAt<=0){zzAt=1.15;emit('z',head.clone().add(V(.12,0,.05)),{vel:[.07,.16,0],life:2.2,size:.05,grow:1.2});}}else zzAt=.4;
  if(s.state==='love'){heartAt-=dt;if(heartAt<=0){heartAt=.35;fx('heart');}}
  if(s.state==='love'||s.rocking){if(Math.random()<dt*1.2)emit('note',head.clone().add(V(rand(-.2,.2),0,.05)),{vel:[rand(-.08,.08),.2,0],life:1.6,size:.06});}
  if(s.state==='giggle'){sparkleAt-=dt;if(sparkleAt<=0){sparkleAt=.55;emit('sparkle',petPos.clone().add(V(rand(-.3,.3),rand(-.2,.3),.1)),{vel:[0,.2,0],life:.5,size:.05,additive:true,spin:3});}}
  stepParticles(dt);
  // camera shake after a big bonk
  shakeCam*=Math.exp(-dt*8);
  camera.position.set(baseCam.x+(Math.random()-.5)*shakeCam,baseCam.y+(Math.random()-.5)*shakeCam,baseCam.z);camera.lookAt(look);
 }
 // The swing hangs toward real down (a damped pendulum), but can't swing into the wall.
 const downL=V(),swingTmp=V();
 function stepSwing(dt){
  if(!swing)return;
  downL.set(0,-1,0).applyQuaternion(tmpQ.copy(room.quaternion).invert());
  const n=Math.max(1,Math.ceil(dt*120)),h=dt/n;
  for(let i=0;i<n;i++){
   swingTmp.copy(downL).sub(swing.dir).multiplyScalar(26).addScaledVector(swing.vel,-1.8);
   swing.vel.addScaledVector(swingTmp,h);swing.dir.addScaledVector(swing.vel,h).normalize();
   swing.vel.addScaledVector(swing.dir,-swing.vel.dot(swing.dir));
   // keep the ropes off the wall: at least a little inward from the hook
   const inw=swing.dir.dot(swing.inward);
   if(inw<.25){swing.dir.addScaledVector(swing.inward,.25-inw).normalize();const vi=swing.vel.dot(swing.inward);if(vi<0)swing.vel.addScaledVector(swing.inward,-vi*1.3);}
  }
  swing.swing.quaternion.setFromUnitVectors(V(0,-1,0),swing.dir);
 }
 function paintFace(expr,dt){
  const f=pet.face;faceAt-=dt;
  const animated=expr==='dizzy'||expr==='love'||expr==='glitch';
  const key=expr+'|'+(blink>.5?1:0)+'|'+Math.round(lookV.x*6)+','+Math.round(lookV.y*6);
  if(key===f.key&&!(animated&&faceAt<=0))return;
  if(animated&&faceAt>0&&key.split('|')[0]===f.key.split('|')[0])return;
  faceAt=1/24;f.key=key;
  const info={expr,look:lookV,blink,t:clock};
  if(f.style==='screen')drawScreenFace(f.ctx,f.canvas.width,f.canvas.height,f.opts,info);
  else drawCuteFace(f.ctx,f.canvas.width,f.canvas.height,f.opts,info);
  f.tex.needsUpdate=true;
 }
 function animateParts(dt,s,local){
  const P=pet.parts,st=s.state;
  const accel=V(...(s.petAccel||[0,0,0])).applyQuaternion(tmpQ.copy(pivot.quaternion).invert());
  if(P.bubbles)P.bubbles.forEach(b=>{const u=b.userData;u.y=(u.y+dt*.12*u.s)%1;b.position.set(Math.cos(u.a+clock*u.s)*u.r,-.14+u.y*.26,Math.sin(u.a+clock*u.s)*u.r*.6);b.scale.setScalar(Math.sin(u.y*Math.PI)+.2);});
  if(P.wings){const flying=s.airborne||st==='giggle'||st==='wow'||st==='whoa';flap+=dt*(flying?22:st==='asleep'?0:st==='love'?6:2.2);const amp=flying?.75:st==='asleep'?.05:.18;P.wings.forEach(({hinge,s:side})=>{hinge.rotation.set(0,side*(.25+Math.sin(flap)*amp),side*(.2+Math.sin(flap)*amp*.6));});}
  if(P.tail&&P.tail.beads){const sway=Math.sin(clock*(st==='love'||s.rocking?9:2.4))*(st==='asleep'?.05:.3);P.tail.beads.forEach((b,i)=>{const t=i/6;b.position.set(Math.sin(sway*t*2)*.06*t,-.02+t*t*.12,-t*.15);});const last=P.tail.beads[5].position;P.tail.spade.position.set(last.x,last.y+.05,last.z-.015);P.tail.spade.rotation.set(-.3,0,sway*.5);}
  if(P.cap){const target=clamp(-accel.x*.02,-.5,.5);earV[0]+=((target)-earA[0])*dt*30-earV[0]*dt*6;earA[0]+=earV[0]*dt;P.cap.top.rotation.z=earA[0]+(st==='asleep'?.25+Math.sin(clock*1.6)*.05:0);P.cap.top.rotation.x=-.1+Math.sin(clock*1.3)*.03;}
  if(P.ears){
   // floppy ears swing with the jolts and perk up in the air
   P.ears.forEach(({hinge,s:side},i)=>{const target=(s.airborne?-side*1.1:0)+clamp(-accel.x*.025*side,-.6,.6)+(st==='love'?Math.sin(clock*6)*.12:0);earV[i]+=(target-earA[i])*dt*55-earV[i]*dt*7;earA[i]+=earV[i]*dt;hinge.rotation.z=side*.25+earA[i]*side*-1;hinge.rotation.x=Math.sin(clock*2+i)*.04;});
  }
  if(P.antennae)P.antennae.forEach(({base,s:side},i)=>{base.rotation.z=-side*.28+Math.sin(clock*3+i*1.7)*.08+clamp(-accel.x*.01,-.3,.3);base.rotation.x=Math.sin(clock*2.2+i)*.06;});
  if(P.tail&&!P.tail.beads){const fast=st==='love'||s.rocking||st==='giggle';wag+=dt*(fast?26:st==='asleep'?0:st==='idle'?5:8);P.tail.rotation.y=Math.sin(wag)*(fast?.75:.3);P.tail.rotation.x=-.3;}
  if(P.bulb){const col=st==='love'?'#ff7ad1':st==='ouch'||st==='glitch'?'#ff6b7d':st==='giggle'?'#ffe15a':st==='asleep'?'#2b4d6a':st==='dizzy'?(Math.sin(clock*12)>0?'#ff6b7d':'#62f2ff'):'#62f2ff';P.bulb.material.color.set(col);P.bulb.material.emissive.set(col);P.bulb.material.emissiveIntensity=st==='asleep'?.5+Math.sin(clock*1.6)*.3:2.2;}
  if(P.arms){const flail=s.airborne||st==='wow'||st==='glitch'||st==='whoa';P.arms.forEach(({arm,s:side},i)=>{
   if(st==='wave'&&side===waveSide){arm.rotation.z=side*(2.3+Math.sin(clock*16)*.45);return;}
   arm.rotation.z=side*(flail?.9+Math.sin(clock*20+i)*.5:st==='giggle'?.5+Math.sin(clock*14)*.3:st==='love'?-.35:.12+Math.sin(clock*2+i)*.05);});}
  if(P.lights)P.lights.forEach((l,i)=>{l.material.emissiveIntensity=st==='asleep'?.3:1+((Math.floor(clock*4)+i)%3===0?1.8:0);});
 }
 function render(){composer.render();}
 // Small portraits of each pet for the chooser, made once.
 function portraits(ids,size=220){
  const out={},w=width,h=height,prev=petId,saveBg=scene.background;
renderer.setPixelRatio(1);renderer.setSize(size,size,false);
  const cam=new T.PerspectiveCamera(28,1,.1,10);cam.position.set(0,.06,1.55);cam.lookAt(0,0,0);
  const hidden=[room,bezel,lime,glass,blob];hidden.forEach(o=>o.visible=false);
  scene.background=null;renderer.setClearColor(0x000000,0);
  for(const id of ids){setPet(id,{room:false});pivot.position.set(0,0,0);pivot.quaternion.identity();tumble.quaternion.identity();sqA.quaternion.identity();sqB.quaternion.identity();sqB.rotation.set(0,0,0);sqS.scale.set(1,1,1);
   lookV={x:0,y:0};paintFace('happy',0);pet.face.key='';renderer.render(scene,cam);out[id]=canvas.toDataURL('image/png');}
  hidden.forEach(o=>o.visible=true);scene.background=saveBg;
  renderer.setPixelRatio(Math.min(root.devicePixelRatio||1,1.75));resize(w,h);
  if(prev)setPet(prev,{room:false});
  return out;
 }
 function dispose(){disposeTree(scene);composer.dispose?.();renderer.dispose();}
 // Where a point above the pet's head is on screen, in CSS pixels.
 function headOnScreen(lift=.36){const p=petPos.clone().addScaledVector(smoothUp,lift).project(camera);return {x:(p.x+1)/2*width,y:(1-p.y)/2*height};}
 return {setPet,update,render,resize,setFrame,bump,fx,knock,wallSide,portraits,dispose,headOnScreen,looksReady,get pet(){return pet;},renderer,scene,camera};
}

root.BallZPetScene={supported:true,create,drawCuteFace,drawScreenFace,GLASS};
})(typeof globalThis!=='undefined'?globalThis:this);

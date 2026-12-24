/* Smash Shop drawing: the workshop, the seven stations and the hit effects.
   Pure canvas 2D, no images. draw() reads a station state from core.js and
   never changes it; fx() turns smash results into chips, sparks and shakes. */
(function(root,factory){
 const api=factory();
 if(typeof module==='object'&&module.exports)module.exports=api;else root.BallZSmashShopRender=api;
})(typeof globalThis!=='undefined'?globalThis:this,function(){
 'use strict';
 const TAU=Math.PI*2,clamp=(v,a=0,b=1)=>Math.max(a,Math.min(b,v)),lerp=(a,b,k)=>a+(b-a)*k;
 const ease=k=>1-Math.pow(1-clamp(k),3);
 function rr(c,x,y,w,h,r){r=Math.min(r,w/2,h/2);c.beginPath();c.moveTo(x+r,y);c.arcTo(x+w,y,x+w,y+h,r);c.arcTo(x+w,y+h,x,y+h,r);c.arcTo(x,y+h,x,y,r);c.arcTo(x,y,x+w,y,r);c.closePath();}
 function hash(n){const x=Math.sin(n*127.1+311.7)*43758.5453;return x-Math.floor(x);}
 function shadow(c,x,y,rx,ry,a=.35){const g=c.createRadialGradient(x,y,0,x,y,rx);g.addColorStop(0,'rgba(0,0,0,'+a+')');g.addColorStop(1,'rgba(0,0,0,0)');c.save();c.translate(x,y);c.scale(1,ry/rx);c.translate(-x,-y);c.fillStyle=g;c.beginPath();c.arc(x,y,rx,0,TAU);c.fill();c.restore();}
 function outlineText(c,text,x,y,size,fill,stroke='#2a1408',weight=900,align='center'){
  c.save();c.font=weight+' '+size+'px "Baloo 2","Nunito","Trebuchet MS",system-ui,sans-serif';c.textAlign=align;c.textBaseline='middle';
  c.lineJoin='round';c.lineWidth=size*.2;c.strokeStyle=stroke;c.strokeText(text,x,y);c.fillStyle=fill;c.fillText(text,x,y);c.restore();
 }
 // A plank with grain. Deterministic so it does not flicker.
 function plank(c,x,y,w,h,{tone='#b97a45',dark='#8a5530',seed=1,round=6}={}){
  c.save();rr(c,x,y,w,h,round);c.clip();
  const g=c.createLinearGradient(0,y,0,y+h);g.addColorStop(0,tone);g.addColorStop(1,dark);c.fillStyle=g;c.fillRect(x,y,w,h);
  c.globalAlpha=.18;c.strokeStyle='#3c1f0c';c.lineWidth=Math.max(1,h*.03);
  for(let i=0;i<6;i++){const yy=y+h*(.12+i*.15)+hash(seed+i)*h*.06;c.beginPath();c.moveTo(x,yy);
   for(let k=0;k<=8;k++){const xx=x+w*k/8;c.lineTo(xx,yy+Math.sin(k*1.3+seed+i)*h*.03);}c.stroke();}
  c.globalAlpha=.25;c.fillStyle='#fff3d6';c.fillRect(x,y,w,Math.max(2,h*.06));
  c.restore();
 }
 function metal(c,x,y,w,h,{a='#e9eef4',b='#7b8794',r=6}={}){const g=c.createLinearGradient(x,y,x,y+h);g.addColorStop(0,a);g.addColorStop(.5,b);g.addColorStop(1,a);c.fillStyle=g;rr(c,x,y,w,h,r);c.fill();}

 // ---------- the workshop room ----------
 function room(c,w,h,t,{lamp=1,tint='#ffb35a',floor=.8,dark=0,shade=false}={}){
  const g=c.createLinearGradient(0,0,0,h);g.addColorStop(0,'#3a2216');g.addColorStop(.55,'#5a3520');g.addColorStop(1,'#2a160c');
  c.fillStyle=g;c.fillRect(0,0,w,h);
  // vertical wall planks
  const pw=Math.max(60,w/14);
  for(let i=0;i*pw<w+pw;i++){const x=i*pw;c.fillStyle=i%2?'rgba(255,220,170,.035)':'rgba(0,0,0,.06)';c.fillRect(x,0,pw,h*floor);c.fillStyle='rgba(0,0,0,.28)';c.fillRect(x,0,2,h*floor);
   c.fillStyle='rgba(0,0,0,.18)';c.beginPath();c.arc(x+pw*.5,h*.06+hash(i)*h*.04,2.2,0,TAU);c.fill();}
  // pegboard tool silhouettes along the top
  c.save();c.globalAlpha=.16;c.fillStyle='#1a0c05';
  const n=Math.ceil(w/150);for(let i=0;i<n;i++){const x=(i+.5)*w/n,y=h*.13,k=i%4,s=Math.min(w,h)*.05;
   c.save();c.translate(x,y);c.rotate((hash(i+9)-.5)*.3);
   if(k===0){c.fillRect(-s*.08,-s*.2,s*.16,s*1.2);c.fillRect(-s*.45,-s*.35,s*.9,s*.3);}
   else if(k===1){c.fillRect(-s*.07,-s*.4,s*.14,s*1.3);c.beginPath();c.moveTo(-s*.07,-s*.4);c.quadraticCurveTo(s*.6,-s*.5,s*.5,s*.2);c.lineTo(s*.07,0);c.fill();}
   else if(k===2){c.beginPath();c.arc(0,0,s*.45,0,TAU);c.arc(0,0,s*.22,0,TAU,true);c.fill('evenodd');}
   else{c.fillRect(-s*.5,-s*.08,s,s*.16);c.fillRect(s*.3,-s*.25,s*.25,s*.5);}
   c.restore();}
  c.restore();
  // floor
  const fy=h*floor,fg=c.createLinearGradient(0,fy,0,h);fg.addColorStop(0,'#6b4123');fg.addColorStop(1,'#2b170b');c.fillStyle=fg;c.fillRect(0,fy,w,h-fy);
  c.fillStyle='rgba(255,210,150,.12)';c.fillRect(0,fy,w,3);
  c.strokeStyle='rgba(0,0,0,.25)';c.lineWidth=2;for(let i=-6;i<=6;i++){c.beginPath();c.moveTo(w/2+i*w*.05,fy);c.lineTo(w/2+i*w*.22,h);c.stroke();}
  // warm lamp light
  if(lamp){const lx=w/2,ly=-h*.05,lg=c.createRadialGradient(lx,h*.42,0,lx,h*.42,Math.max(w,h)*.7);
   lg.addColorStop(0,'rgba(255,205,130,'+(.26*lamp)+')');lg.addColorStop(.5,'rgba(255,170,90,'+(.08*lamp)+')');lg.addColorStop(1,'rgba(0,0,0,0)');
   c.fillStyle=lg;c.fillRect(0,0,w,h);
   // hanging lamp shade
   if(shade){const sw=Math.min(w,h)*.12;c.strokeStyle='#1a0c05';c.lineWidth=3;c.beginPath();c.moveTo(lx,0);c.lineTo(lx,h*.04);c.stroke();
   c.fillStyle='#2f3a33';c.beginPath();c.moveTo(lx-sw*.25,h*.04);c.lineTo(lx+sw*.25,h*.04);c.lineTo(lx+sw*.6,h*.04+sw*.4);c.lineTo(lx-sw*.6,h*.04+sw*.4);c.closePath();c.fill();
   c.fillStyle='#fff1c4';c.beginPath();c.ellipse(lx,h*.04+sw*.4,sw*.6,sw*.09,0,0,TAU);c.fill();}}
  if(dark){c.fillStyle='rgba(8,4,2,'+dark+')';c.fillRect(0,0,w,h);}
  // vignette
  const v=c.createRadialGradient(w/2,h*.5,Math.min(w,h)*.3,w/2,h*.5,Math.max(w,h)*.75);v.addColorStop(0,'rgba(0,0,0,0)');v.addColorStop(1,'rgba(0,0,0,.55)');c.fillStyle=v;c.fillRect(0,0,w,h);
 }

 // ---------- shared props ----------
 // A claw hammer seen from the side, head at (x,y), drawn pointing down.
 function hammer(c,x,y,s,{tilt=0,glow=0,head='#cfd6de'}={}){
  c.save();c.translate(x,y);c.rotate(tilt);
  // handle
  const hg=c.createLinearGradient(-s*.09,0,s*.09,0);hg.addColorStop(0,'#c98a4b');hg.addColorStop(.5,'#f0b878');hg.addColorStop(1,'#a8682f');
  c.fillStyle=hg;rr(c,-s*.085,-s*1.55,s*.17,s*1.45,s*.08);c.fill();
  c.fillStyle='#d8433a';rr(c,-s*.1,-s*1.62,s*.2,s*.45,s*.09);c.fill();c.fillStyle='rgba(255,255,255,.25)';c.fillRect(-s*.06,-s*1.58,s*.04,s*.38);
  // head
  if(glow){c.shadowColor='rgba(255,220,120,.9)';c.shadowBlur=s*.6*glow;}
  metal(c,-s*.62,-s*.22,s*1.02,s*.36,{a:'#f4f7fa',b:'#8794a1',r:s*.06});
  c.shadowBlur=0;
  metal(c,s*.36,-s*.26,s*.22,s*.44,{a:'#ffffff',b:'#9aa6b2',r:s*.05});
  // claw
  c.fillStyle='#7c8894';c.beginPath();c.moveTo(-s*.6,-s*.2);c.quadraticCurveTo(-s*.95,-s*.3,-s*1.02,-s*.02);c.lineTo(-s*.92,0);c.quadraticCurveTo(-s*.85,-s*.14,-s*.6,-s*.04);c.fill();
  c.restore();
 }
 // A hammer that swings like a real one: the striking face points down and
 // lands at (x,y) when k=1; at rest the head is lifted, pivoting on the grip.
 function swingHammer(c,x,y,s,k,{glow=0,flip=false}={}){
  const L=s*1.55,px=x+(flip?-L:L),py=y-s*.3,ang=(1-clamp(k))*1.05*(flip?-1:1);
  c.save();c.translate(px,py);c.rotate(ang);c.translate(-px,-py);
  // handle from the head to the grip
  const hy=y-s*.3,hg=c.createLinearGradient(0,hy-s*.08,0,hy+s*.08);hg.addColorStop(0,'#f0b878');hg.addColorStop(.5,'#c98a4b');hg.addColorStop(1,'#a8682f');
  c.fillStyle=hg;const hx0=flip?px:x,hw=L;rr(c,Math.min(hx0,hx0+hw)-(flip?0:0),hy-s*.075,hw,s*.15,s*.07);c.fill();
  c.fillStyle='#d8433a';rr(c,flip?px-s*.05:px-s*.45,hy-s*.095,s*.5,s*.19,s*.09);c.fill();
  // head: vertical block, face at the bottom
  if(glow){c.shadowColor='rgba(255,220,120,.95)';c.shadowBlur=s*.7*glow;}
  const g=c.createLinearGradient(x-s*.2,0,x+s*.2,0);g.addColorStop(0,'#8794a1');g.addColorStop(.45,'#f4f7fa');g.addColorStop(1,'#7b8794');
  c.fillStyle=g;rr(c,x-s*.19,y-s*.78,s*.38,s*.7,s*.05);c.fill();c.shadowBlur=0;
  const f=c.createLinearGradient(0,y-s*.12,0,y);f.addColorStop(0,'#ffffff');f.addColorStop(1,'#9aa6b2');c.fillStyle=f;rr(c,x-s*.23,y-s*.14,s*.46,s*.14,s*.04);c.fill();
  // claw on top
  c.fillStyle='#7c8894';c.beginPath();c.moveTo(x-s*.16,y-s*.76);c.quadraticCurveTo(x+(flip?-1:1)*s*.05,y-s*1.12,x+(flip?-1:1)*s*.34,y-s*1.08);c.lineTo(x+(flip?-1:1)*s*.3,y-s*1.0);c.quadraticCurveTo(x,y-s*1.0,x+s*.12,y-s*.76);c.fill();
  c.restore();
 }
 // A big foam mallet for the mole cabinet and the bell.
 function mallet(c,x,y,s,{tilt=0,color='#ff4d5e'}={}){
  c.save();c.translate(x,y);c.rotate(tilt);
  c.fillStyle='#f2c38a';rr(c,-s*.08,-s*1.7,s*.16,s*1.5,s*.07);c.fill();
  const g=c.createLinearGradient(0,-s*.35,0,s*.35);g.addColorStop(0,'#ffffff');g.addColorStop(.25,color);g.addColorStop(1,'#7a1020');
  c.fillStyle=g;rr(c,-s*.62,-s*.34,s*1.24,s*.68,s*.3);c.fill();
  c.fillStyle='rgba(255,255,255,.35)';rr(c,-s*.5,-s*.28,s*.7,s*.14,s*.07);c.fill();
  c.fillStyle='rgba(0,0,0,.18)';c.fillRect(-s*.62,-s*.04,s*1.24,s*.08);
  c.restore();
 }
 // hammer drop: 0 resting high, 1 at the strike, back up after
 function strikeCurve(age){if(age<0||age>.5)return 0;return age<.09?ease(age/.09):1-ease((age-.09)/.41);}
 function glowZone(c,x,y,w,h,col,alpha=.3){const g=c.createLinearGradient(x-w,0,x+w,0);g.addColorStop(0,'rgba(0,0,0,0)');g.addColorStop(.5,col);g.addColorStop(1,'rgba(0,0,0,0)');c.save();c.globalAlpha=alpha;c.fillStyle=g;c.fillRect(x-w,y,w*2,h);c.restore();}

 // ---------- 1. Nail It ----------
 function drawNail(c,F,s,v){
  const {x0,W,H,y0}=F,bx=x0,by=y0+H*.6,bh=H*.16;
  // workbench
  shadow(c,x0+W/2,by+bh*1.9,W*.55,bh*.6,.45);
  c.fillStyle='#3b2010';c.fillRect(x0+W*.06,by+bh,W*.05,H*.3);c.fillRect(x0+W*.89,by+bh,W*.05,H*.3);
  plank(c,bx,by,W,bh,{tone:'#d79b5c',dark:'#9b6234',seed:3,round:bh*.15});
  c.fillStyle='rgba(0,0,0,.25)';c.fillRect(bx,by+bh*.96,W,bh*.12);
  // finished nails stay in the board
  for(const n of v.done||[]){const nx=bx+n*W;c.fillStyle='#aeb7c0';c.beginPath();c.ellipse(nx,by+bh*.08,W*.018,bh*.08,0,0,TAU);c.fill();c.fillStyle='rgba(255,255,255,.5)';c.beginPath();c.ellipse(nx-W*.004,by+bh*.06,W*.008,bh*.03,0,0,TAU);c.fill();}
  // sweet-spot glow
  const nx=bx+s.nx*W,nw=s.w*W;
  glowZone(c,nx,y0+H*.12,nw,by-(y0+H*.12),'rgba(255,214,90,.9)',.22);
  glowZone(c,nx,y0+H*.12,nw*.25,by-(y0+H*.12),'rgba(255,255,220,1)',.18);
  // the nail
  const len=H*.2,out=len*(1-s.depth),hy=by-out;
  c.fillStyle='#7d8790';c.fillRect(nx-W*.006,hy,W*.012,out+bh*.05);
  c.fillStyle='rgba(255,255,255,.5)';c.fillRect(nx-W*.004,hy,W*.003,out);
  metal(c,nx-W*.026,hy-H*.018,W*.052,H*.022,{a:'#f3f6f9',b:'#8a96a2',r:3});
  // the thumb
  if(s.thumb){const tx=bx+s.thumb.x*W,tw=W*.045,th=H*.11;c.save();c.translate(tx,by+bh*.1);
   const g=c.createLinearGradient(-tw,0,tw,0);g.addColorStop(0,'#e7a87e');g.addColorStop(.5,'#ffd0ad');g.addColorStop(1,'#d98f66');
   c.fillStyle=g;rr(c,-tw*.55,-th,tw*1.1,th*1.2,tw*.55);c.fill();
   c.fillStyle='#ffe9e0';rr(c,-tw*.35,-th*.95,tw*.7,th*.32,tw*.3);c.fill();
   c.strokeStyle='rgba(150,70,40,.35)';c.lineWidth=2;c.beginPath();c.moveTo(-tw*.3,-th*.45);c.lineTo(tw*.3,-th*.45);c.stroke();
   if(v.ouch>0){outlineText(c,'!',tw*.9,-th*1.2,H*.07,'#ff5a6e');}
   c.restore();}
  // the hammer
  const age=v.t-(v.lastSmash||-9),k=strikeCurve(age),hx=bx+v.hammerX*W;
  const hitY=v.lastMiss&&age<.5?by:hy-H*.018;
  shadow(c,hx,by+2,W*.035*(1+k),bh*.1,.2+.25*k);
  swingHammer(c,hx,hitY,H*.16,k,{glow:(v.aim||0)*.8,flip:hx>bx+W*.72});
 }

 // ---------- 2. Log Chop ----------
 function log(c,x,y,lw,lr,{knot=false,seed=1}={}){
  const g=c.createLinearGradient(0,y-lr,0,y+lr);g.addColorStop(0,'#9b6a3d');g.addColorStop(.3,'#7a4f2c');g.addColorStop(1,'#3e2512');
  c.fillStyle=g;rr(c,x-lw/2,y-lr,lw,lr*2,lr*.35);c.fill();
  c.strokeStyle='rgba(30,15,5,.45)';c.lineWidth=2;for(let i=0;i<5;i++){const yy=y-lr*.7+i*lr*.35;c.beginPath();c.moveTo(x-lw*.45,yy);c.bezierCurveTo(x-lw*.15,yy+lr*.1*Math.sin(seed+i),x+lw*.15,yy-lr*.1,x+lw*.45,yy);c.stroke();}
  if(knot){c.fillStyle='#3a2210';c.beginPath();c.ellipse(x+lw*.22,y-lr*.1,lr*.22,lr*.16,0,0,TAU);c.fill();c.strokeStyle='#5c3a1d';c.lineWidth=2;c.beginPath();c.ellipse(x+lw*.22,y-lr*.1,lr*.32,lr*.24,0,0,TAU);c.stroke();}
  // end grain
  const ex=x-lw/2;c.fillStyle='#e2b47a';c.beginPath();c.ellipse(ex,y,lr*.32,lr*.96,0,0,TAU);c.fill();
  c.strokeStyle='rgba(120,70,30,.6)';c.lineWidth=1.5;for(let i=1;i<4;i++){c.beginPath();c.ellipse(ex,y,lr*.32*i/4,lr*.96*i/4,0,0,TAU);c.stroke();}
  // chalk line
  c.strokeStyle='rgba(255,255,255,.9)';c.lineWidth=Math.max(3,lw*.02);c.setLineDash([lr*.18,lr*.12]);c.beginPath();c.moveTo(x,y-lr);c.lineTo(x,y+lr);c.stroke();c.setLineDash([]);
 }
 function axe(c,x,y,s,{tilt=0}={}){
  c.save();c.translate(x,y);c.rotate(tilt);
  c.fillStyle='#c98a4b';rr(c,-s*.08,-s*1.7,s*.16,s*1.55,s*.08);c.fill();c.fillStyle='#2e7d4f';rr(c,-s*.1,-s*1.75,s*.2,s*.4,s*.08);c.fill();
  const g=c.createLinearGradient(0,-s*.4,0,s*.25);g.addColorStop(0,'#5b6570');g.addColorStop(.7,'#c6cfd8');g.addColorStop(1,'#ffffff');
  c.fillStyle=g;c.beginPath();c.moveTo(-s*.15,-s*.42);c.lineTo(s*.15,-s*.42);c.lineTo(s*.42,s*.02);c.quadraticCurveTo(0,s*.22,-s*.42,s*.02);c.closePath();c.fill();
  c.strokeStyle='rgba(255,255,255,.8)';c.lineWidth=2;c.beginPath();c.moveTo(-s*.4,s*.04);c.quadraticCurveTo(0,s*.2,s*.4,s*.04);c.stroke();
  c.restore();
 }
 function drawWood(c,F,s,v){
  const {x0,W,H,y0}=F,by=y0+H*.66,bh=H*.09,lr=H*.11,lw=W*.2;
  // conveyor
  shadow(c,x0+W/2,by+bh*2.4,W*.6,bh*.7,.5);
  c.fillStyle='#232629';rr(c,x0-W*.05,by,W*1.1,bh,bh*.5);c.fill();
  c.save();rr(c,x0-W*.05,by,W*1.1,bh,bh*.5);c.clip();c.strokeStyle='rgba(255,255,255,.08)';c.lineWidth=3;const off=(v.t*s.speed*W)%(W*.05);
  for(let x=x0-W*.1-off;x<x0+W*1.1;x+=W*.05){c.beginPath();c.moveTo(x,by);c.lineTo(x+bh*.6,by+bh);c.stroke();}c.restore();
  for(let i=0;i<9;i++){const rx=x0+W*(i/8);metal(c,rx-bh*.35,by+bh*.65,bh*.7,bh*.7,{a:'#9aa3ad',b:'#4b535b',r:bh*.35});}
  c.fillStyle='#2b2f36';for(const lx2 of [.04,.96])c.fillRect(x0+W*lx2-W*.015,by+bh,W*.03,H*.26);c.fillRect(x0+W*.04,by+bh+H*.2,W*.92,H*.025);
  c.fillStyle='#ffcf3a';c.fillRect(x0+W*.5-2,by+bh,4,H*.2);
  // axe guide
  glowZone(c,x0+W*.5,y0+H*.15,s.w*W,by-(y0+H*.15),'rgba(255,214,90,.9)',.18);
  // the log
  const age=v.t-(v.lastSmash||-9),res=v.last;
  if(res&&res.event==='split'&&age<1){
   const k=ease(age/.8),lx=x0+v.splitAt*W;
   for(const d of [-1,1]){c.save();c.translate(lx+d*k*W*.18,by-lr-k*k*H*.05+k*H*.2*k);c.rotate(d*k*1.2);c.globalAlpha=1-clamp((age-.6)/.4);
    c.beginPath();d<0?c.rect(-lw/2,-lr*1.2,lw/2,lr*2.4):c.rect(0,-lr*1.2,lw/2,lr*2.4);c.clip();log(c,0,0,lw,lr,{knot:res.knot,seed:s.logNo});c.restore();}
  }else if(!s.done&&!(res&&res.event==='split'&&age<1)){
   const lx=x0+s.lx*W;log(c,lx,by-lr,lw,lr,{knot:s.knot,seed:s.logNo});
  }
  // the axe
  const stuck=res&&res.event==='stuck'&&s.resolved;
  const k=stuck?1:strikeCurve(age);
  const ax=x0+W*.5,ay=lerp(y0+H*.3,by-lr*1.55+(stuck?lr*.5:0),k);
  axe(c,ax,ay,H*.17,{tilt:stuck?Math.sin(v.t*30)*.03*Math.max(0,1-age):0});
 }

 // ---------- 3. Mole Mayhem ----------
 function critter(c,x,y,r,who,up,bonk,t){
  c.save();c.translate(x,y+r*1.6*(1-up));
  const squash=bonk>0?.65:1;c.scale(1/Math.sqrt(squash),squash);
  if(who==='bunny'){
   for(const d of [-1,1]){c.save();c.translate(d*r*.35,-r*.8);c.rotate(d*(.15+Math.sin(t*6+d)*.06));c.fillStyle='#f4f1f8';rr(c,-r*.18,-r*1.15,r*.36,r*1.2,r*.18);c.fill();c.fillStyle='#ffb8cf';rr(c,-r*.09,-r*1.02,r*.18,r*.95,r*.09);c.fill();c.restore();}
   const g=c.createRadialGradient(-r*.3,-r*.4,r*.2,0,0,r*1.1);g.addColorStop(0,'#ffffff');g.addColorStop(1,'#cfc6dc');c.fillStyle=g;c.beginPath();c.ellipse(0,0,r,r*.95,0,0,TAU);c.fill();
   c.fillStyle='#ffb8cf';c.beginPath();c.ellipse(0,r*.12,r*.14,r*.1,0,0,TAU);c.fill();
   c.fillStyle='#ff9ab8';c.globalAlpha=.5;c.beginPath();c.arc(-r*.55,r*.2,r*.15,0,TAU);c.arc(r*.55,r*.2,r*.15,0,TAU);c.fill();c.globalAlpha=1;
  }else{
   const gold=who==='gold';
   const g=c.createRadialGradient(-r*.3,-r*.4,r*.2,0,0,r*1.1);g.addColorStop(0,gold?'#fff4a8':'#b58157');g.addColorStop(1,gold?'#d79a16':'#6e4425');
   c.fillStyle=g;c.beginPath();c.ellipse(0,0,r,r*.95,0,0,TAU);c.fill();
   c.fillStyle=gold?'#ffe9a0':'#e7c4a1';c.beginPath();c.ellipse(0,r*.3,r*.55,r*.42,0,0,TAU);c.fill();
   c.fillStyle='#ff8fa3';c.beginPath();c.ellipse(0,r*.1,r*.2,r*.14,0,0,TAU);c.fill();
   c.fillStyle='#fff';c.fillRect(-r*.1,r*.3,r*.09,r*.14);c.fillRect(r*.01,r*.3,r*.09,r*.14);
   // little hard hat
   c.fillStyle=gold?'#ffffff':'#ffc02e';c.beginPath();c.ellipse(0,-r*.62,r*.66,r*.42,0,Math.PI,TAU);c.fill();c.fillRect(-r*.8,-r*.64,r*1.6,r*.1);
   if(gold){c.fillStyle='rgba(255,255,255,'+(.5+.5*Math.sin(t*10))+')';c.beginPath();c.arc(r*.6,-r*.5,r*.08,0,TAU);c.fill();}
  }
  // eyes
  if(bonk>0){c.strokeStyle='#1c1008';c.lineWidth=r*.09;for(const d of [-1,1]){c.beginPath();c.moveTo(d*r*.35-r*.1,-r*.18);c.lineTo(d*r*.35+r*.1,-r*.02);c.moveTo(d*r*.35+r*.1,-r*.18);c.lineTo(d*r*.35-r*.1,-r*.02);c.stroke();}}
  else{c.fillStyle='#1c1008';for(const d of [-1,1]){c.beginPath();c.arc(d*r*.33,-r*.1,r*.12,0,TAU);c.fill();}c.fillStyle='#fff';for(const d of [-1,1]){c.beginPath();c.arc(d*r*.33+r*.04,-r*.15,r*.04,0,TAU);c.fill();}}
  c.restore();
  if(bonk>0)for(let i=0;i<3;i++){const a=t*6+i*TAU/3;outlineText(c,'★',x+Math.cos(a)*r*.9,y-r*1.1+Math.sin(a)*r*.25,r*.4,'#ffe14a','#7a4a00',900);}
 }
 function drawMoles(c,F,s,v){
  const {x0,W,H,y0}=F,ty=y0+H*.58,th=H*.3;
  // cabinet
  shadow(c,x0+W/2,ty+th+H*.05,W*.55,H*.05,.5);
  plank(c,x0+W*.04,ty,W*.92,th,{tone:'#3a8f5a',dark:'#1d5534',seed:7,round:H*.04});
  c.fillStyle='#ffd23f';c.fillRect(x0+W*.04,ty+th*.82,W*.92,th*.06);
  outlineText(c,'MOLE MAYHEM',x0+W/2,ty+th*.6,H*.05,'#ffe7a0','#0f3a20');
  for(const h of s.holes){
   const hx=x0+h.x*W,r=Math.min(W*.085,H*.11);
   c.save();c.beginPath();c.ellipse(hx,ty+th*.12,r*1.35,r*.42,0,0,TAU);c.fillStyle='#120a05';c.fill();
   // clip critters to above the hole rim
   c.beginPath();c.rect(hx-r*2,ty-r*3,r*4,r*3+th*.12);c.clip();
   if(h.who&&h.up>0)critter(c,hx,ty-r*.55,r,h.who,h.up,h.bonk,v.t);
   c.restore();
   c.strokeStyle='#6b3d1f';c.lineWidth=r*.18;c.beginPath();c.ellipse(hx,ty+th*.12,r*1.35,r*.42,0,0,Math.PI);c.stroke();
  }
  // mallet
  const age=v.t-(v.lastSmash||-9),k=strikeCurve(age),mx=x0+v.hammerX*W;
  glowZone(c,mx,y0+H*.12,W*.04,ty-(y0+H*.12),'rgba(255,240,200,.9)',.12);
  mallet(c,mx,lerp(y0+H*.2,ty-H*.05,k),H*.13,{tilt:Math.sin(v.t*TAU*.38)*.15*(1-k)});
 }

 // ---------- 4. Strongman Bell ----------
 const BELL_MARKS=[['LEGEND',.85],['SUPER',.7],['MIGHTY',.5],['STRONG',.3],['WARM UP',.1]];
 function drawBell(c,F,s,v,Sim){
  const {x0,W,H,y0}=F,cx=x0+W*.5,top=y0+H*.14,bottom=y0+H*.84,tw=Math.min(W*.09,H*.08);
  // tower
  shadow(c,cx,bottom+H*.03,W*.2,H*.03,.5);
  plank(c,cx-tw/2,top,tw,bottom-top,{tone:'#e44b4b',dark:'#8b1f2a',seed:11,round:tw*.2});
  c.fillStyle='rgba(255,255,255,.85)';c.fillRect(cx-2,top+H*.05,4,bottom-top-H*.06);
  for(const [label,h] of BELL_MARKS){const y=lerp(bottom,top+H*.05,h);c.fillStyle='#fff2d0';c.fillRect(cx-tw*.6,y-2,tw*1.2,4);
   outlineText(c,label,cx+tw*.85,y,Math.max(12,H*.028),h>=.85?'#ffd54a':'#fff2d0','#3a0d12',900,'left');}
  // bell
  const ring=v.ringAge!=null&&v.ringAge<1.2,wob=ring?Math.sin(v.ringAge*40)*.25*(1-v.ringAge/1.2):0;
  c.save();c.translate(cx,top-H*.01);c.rotate(wob);
  if(ring){c.shadowColor='#ffe46b';c.shadowBlur=H*.08*(1-v.ringAge/1.2);}
  const bg=c.createLinearGradient(-H*.07,0,H*.07,0);bg.addColorStop(0,'#a8741a');bg.addColorStop(.45,'#ffe48a');bg.addColorStop(1,'#9a6612');
  c.fillStyle=bg;c.beginPath();c.moveTo(-H*.025,-H*.07);c.quadraticCurveTo(-H*.06,-H*.06,-H*.065,0);c.lineTo(-H*.08,H*.02);c.lineTo(H*.08,H*.02);c.lineTo(H*.065,0);c.quadraticCurveTo(H*.06,-H*.06,H*.025,-H*.07);c.closePath();c.fill();
  c.shadowBlur=0;c.fillStyle='#6b4410';c.beginPath();c.arc(0,H*.025,H*.015,0,TAU);c.fill();c.restore();
  if(ring)for(let i=0;i<3;i++){const r=H*(.08+(v.ringAge*.25)+i*.04);c.strokeStyle='rgba(255,228,110,'+(.6*(1-v.ringAge/1.2))+')';c.lineWidth=4;c.beginPath();c.arc(cx,top,r,-Math.PI*.9,-Math.PI*.1);c.stroke();}
  // puck
  const py=lerp(bottom-H*.02,top+H*.04,s.puck);
  c.fillStyle='#2b2f36';rr(c,cx-tw*.7,py-H*.018,tw*1.4,H*.036,H*.012);c.fill();c.fillStyle='#ffcf3a';rr(c,cx-tw*.55,py-H*.01,tw*1.1,H*.012,H*.006);c.fill();
  if(s.flight>0&&s.puck>.05){c.save();c.globalAlpha=.35;c.fillStyle='#ffcf3a';c.fillRect(cx-tw*.3,py,tw*.6,Math.min(H*.12,(bottom-py)));c.restore();}
  // best-height marker
  if(s.heights.length){const b=Math.max(...s.heights),y=lerp(bottom-H*.02,top+H*.04,b);c.fillStyle='#5fd6c8';c.beginPath();c.moveTo(cx-tw*.75,y);c.lineTo(cx-tw*1.2,y-H*.015);c.lineTo(cx-tw*1.2,y+H*.015);c.fill();}
  // striker pad with the timing ring
  const padY=bottom+H*.01;metal(c,cx-W*.12,padY,W*.24,H*.05,{a:'#ff8b5e',b:'#b2381e',r:H*.02});
  if(Sim&&!s.done&&s.flight<=0&&s.wait<=0){const p=Sim.pulse(s),r=W*.04+W*.09*p;c.strokeStyle='rgba(255,255,255,'+(.95-p*.6)+')';c.lineWidth=p<.2?7:4;c.beginPath();c.ellipse(cx,padY+H*.02,r,r*.28,0,0,TAU);c.stroke();
   c.strokeStyle='#ffe46b';c.lineWidth=3;c.beginPath();c.ellipse(cx,padY+H*.02,W*.04,W*.04*.28,0,0,TAU);c.stroke();}
  // mallet
  const age=v.t-(v.lastSmash||-9),k=strikeCurve(age);
  mallet(c,cx+W*.2-k*W*.17,lerp(y0+H*.45,padY,k),H*.16,{tilt:lerp(.9,.05,k),color:'#5fd6c8'});
 }

 // ---------- 5. The Forge ----------
 function heatColor(h){
  if(h<=0)return '#3d3b3a';
  const stops=[[0,[70,62,58]],[.25,[150,30,20]],[.45,[235,90,20]],[.65,[255,150,40]],[.85,[255,235,150]],[1,[255,255,240]]];
  let i=0;while(i<stops.length-2&&h>stops[i+1][0])i++;const [a,ca]=stops[i],[b,cb]=stops[i+1],k=clamp((h-a)/(b-a));
  return 'rgb('+ca.map((v,j)=>Math.round(lerp(v,cb[j],k))).join(',')+')';
 }
 function drawSmith(c,F,s,v,Sim){
  const {x0,W,H,y0}=F;
  // forge mouth on the left
  const fx=x0+W*.12,fy=y0+H*.5,fr=H*.16;
  c.fillStyle='#2a2422';rr(c,fx-fr*1.2,fy-fr*1.1,fr*2.4,fr*2.6,fr*.3);c.fill();
  const fg=c.createRadialGradient(fx,fy+fr*.2,fr*.1,fx,fy+fr*.2,fr*1.1);fg.addColorStop(0,'#fff4c0');fg.addColorStop(.35,'#ffb030');fg.addColorStop(.75,'#c8320e');fg.addColorStop(1,'#3a0c04');
  c.fillStyle=fg;c.beginPath();c.arc(fx,fy+fr*.2,fr*(.85+.04*Math.sin(v.t*9)),Math.PI,0);c.lineTo(fx+fr*.85,fy+fr*.9);c.lineTo(fx-fr*.85,fy+fr*.9);c.fill();
  const glow=c.createRadialGradient(fx,fy,0,fx,fy,W*.5);glow.addColorStop(0,'rgba(255,120,30,.25)');glow.addColorStop(1,'rgba(0,0,0,0)');c.fillStyle=glow;c.fillRect(x0-W*.1,y0,W*.8,H);
  // anvil
  const ax=x0+W*.56,ay=y0+H*.62,aw=W*.34;
  shadow(c,ax,y0+H*.9,aw*.6,H*.04,.5);
  c.fillStyle='#262a30';c.beginPath();c.moveTo(ax-aw*.22,ay+H*.06);c.lineTo(ax+aw*.22,ay+H*.06);c.lineTo(ax+aw*.3,y0+H*.88);c.lineTo(ax-aw*.3,y0+H*.88);c.fill();
  const ag=c.createLinearGradient(0,ay-H*.04,0,ay+H*.07);ag.addColorStop(0,'#8a96a4');ag.addColorStop(.3,'#4a525c');ag.addColorStop(1,'#1d2126');
  c.fillStyle=ag;c.beginPath();c.moveTo(ax-aw*.5,ay-H*.03);c.lineTo(ax+aw*.36,ay-H*.03);c.quadraticCurveTo(ax+aw*.62,ay-H*.03,ax+aw*.7,ay-H*.06);c.quadraticCurveTo(ax+aw*.55,ay+H*.04,ax+aw*.3,ay+H*.06);c.lineTo(ax-aw*.42,ay+H*.06);c.closePath();c.fill();
  // the blade: rough bar to sword as it takes shape
  const heat=s.hot?s.heat:Math.max(0,(v.coolGlow||0)),col=heatColor(heat),sh=s.shape;
  const bl=aw*.8,bw=H*lerp(.05,.028,sh),bx=ax-aw*.42,byy=ay-H*.03-bw;
  if(s.hot||s.heatNo>0){
   c.save();if(heat>.3){c.shadowColor=col;c.shadowBlur=H*.06*heat;}
   c.fillStyle=col;c.beginPath();c.moveTo(bx,byy);c.lineTo(bx+bl*(1-.1*sh),byy+bw*.1*sh);c.lineTo(bx+bl+bw*sh*.9,byy+bw*.5);c.lineTo(bx+bl*(1-.1*sh),byy+bw*(1-.1*sh));c.lineTo(bx,byy+bw);c.closePath();c.fill();
   c.shadowBlur=0;c.globalAlpha=.35+.2*sh;c.fillStyle='#ffffff';c.fillRect(bx+bl*.05,byy+bw*.42,bl*.85,Math.max(1.5,bw*.12));c.globalAlpha=1;
   // grip and guard
   c.fillStyle='#5a3218';rr(c,bx-aw*.2,byy-bw*.05,aw*.2,bw*1.1,bw*.3);c.fill();
   if(sh>.3){c.fillStyle='#c79a3a';rr(c,bx-aw*.02,byy-bw*(.4+sh*.4),aw*.035,bw*(1.8+sh*.8),3);c.fill();}
   c.restore();
  }
  // heat gauge
  const gx=x0+W*.88,gy=y0+H*.24,gh=H*.52,gw=Math.max(18,W*.035);
  const gg=c.createLinearGradient(0,gy,0,gy+gh);gg.addColorStop(0,'#fffbe0');gg.addColorStop(.18,'#ffe58a');gg.addColorStop(.3,'#ff9a2e');gg.addColorStop(.6,'#e85a18');gg.addColorStop(.75,'#7a2414');gg.addColorStop(1,'#2a2422');
  c.fillStyle='#1b1512';rr(c,gx-gw*.7,gy-gw*.4,gw*1.4,gh+gw*.8,gw*.5);c.fill();c.fillStyle=gg;rr(c,gx-gw/2,gy,gw,gh,gw*.4);c.fill();
  const zTop=gy+gh*(1-.82),zBot=gy+gh*(1-.38);c.strokeStyle='#ffffff';c.lineWidth=3;rr(c,gx-gw*.62,zTop,gw*1.24,zBot-zTop,gw*.3);c.stroke();
  outlineText(c,'HIT',gx-gw*1.6,(zTop+zBot)/2,Math.max(13,H*.032),'#ffe46b','#3a1205',900,'right');
  if(s.hot){const ny=gy+gh*(1-heat);c.fillStyle='#ffffff';c.beginPath();c.moveTo(gx-gw*.8,ny);c.lineTo(gx-gw*1.5,ny-gw*.45);c.lineTo(gx-gw*1.5,ny+gw*.45);c.fill();}
  // hammer
  const age=v.t-(v.lastSmash||-9),k=strikeCurve(age);
  swingHammer(c,ax-aw*.08,byy,H*.15,k,{});
  // heat number of six
  outlineText(c,'HEAT '+Math.max(1,s.heatNo)+' / '+Sim.HEATS,ax,y0+H*.95,Math.max(13,H*.03),'#ffd7a8','#2a1004');
 }

 // ---------- 6. Coconut Crack ----------
 function drawCoconut(c,F,s,v,Sim){
  const {x0,W,H,y0}=F,cx=x0+W*.5,cy=y0+H*.56,r=Math.min(W,H)*.17;
  // rock
  shadow(c,cx,cy+r*1.6,r*2,r*.35,.5);
  const rg=c.createLinearGradient(0,cy+r*.7,0,cy+r*1.7);rg.addColorStop(0,'#9aa1a6');rg.addColorStop(1,'#4f5559');
  c.fillStyle=rg;c.beginPath();c.moveTo(cx-r*1.8,cy+r*1.6);c.quadraticCurveTo(cx-r*1.6,cy+r*.8,cx-r*.6,cy+r*.75);c.quadraticCurveTo(cx+r*.2,cy+r*.6,cx+r*1.1,cy+r*.85);c.quadraticCurveTo(cx+r*1.9,cy+r*1.1,cx+r*1.8,cy+r*1.6);c.closePath();c.fill();
  // aim marker on top
  const aim=v.aim||0;c.fillStyle='rgba(255,230,120,'+(.35+.5*aim)+')';c.beginPath();c.moveTo(cx,cy-r*1.22);c.lineTo(cx-r*.16,cy-r*1.45);c.lineTo(cx+r*.16,cy-r*1.45);c.fill();
  const age=v.t-(v.lastSmash||-9),res=v.last;
  if(s.wait>0&&res&&res.event==='open'){
   const k=ease((.9-s.wait)/.6);
   for(const d of [-1,1]){c.save();c.translate(cx+d*k*r*1.3,cy+r*.2*k);c.rotate(d*(.3+k*.6));
    c.fillStyle='#6b3f1f';c.beginPath();c.arc(0,0,r*.95,d<0?Math.PI*.5:-Math.PI*.5,d<0?Math.PI*1.5:Math.PI*.5);c.fill();
    c.fillStyle='#fffaf0';c.beginPath();c.arc(0,0,r*.78,d<0?Math.PI*.5:-Math.PI*.5,d<0?Math.PI*1.5:Math.PI*.5);c.fill();c.restore();}
  }else{
   const wob=age<.25?Math.sin(age*60)*r*.05*(1-age/.25):0;
   c.save();c.translate(cx+wob,cy);
   const g=c.createRadialGradient(-r*.35,-r*.4,r*.1,0,0,r*1.05);g.addColorStop(0,'#a8743f');g.addColorStop(.6,'#6b3f1f');g.addColorStop(1,'#3a200c');
   c.fillStyle=g;c.beginPath();c.arc(0,0,r,0,TAU);c.fill();
   // hairy fibres turn with the coconut
   c.save();c.beginPath();c.arc(0,0,r,0,TAU);c.clip();c.strokeStyle='rgba(40,20,8,.35)';c.lineWidth=1.5;
   for(let i=0;i<26;i++){const a=s.angle+i*TAU/26,x=Math.sin(a)*r,front=Math.cos(a);if(front<-.2)continue;c.beginPath();c.moveTo(x,-r);c.quadraticCurveTo(x*1.08,0,x,r);c.stroke();}c.restore();
   // three eyes rotate around
   for(let i=0;i<3;i++){const a=s.angle+Math.PI+(i-1)*.35,fr=Math.cos(a);if(fr<.1)continue;c.fillStyle='rgba(30,14,4,'+fr+')';c.beginPath();c.ellipse(Math.sin(a)*r*.8,-r*.1+(i===1?-r*.22:0),r*.08*fr,r*.08,0,0,TAU);c.fill();}
   // the crack seam: a jagged line that sweeps around with the angle
   const a=s.angle,front=Math.cos(a);
   if(front>-.1){const sx=Math.sin(a)*r*.96;c.strokeStyle='rgba(255,236,180,'+clamp(.4+front)+')';c.lineWidth=r*.07*(1+s.crack);c.lineJoin='round';c.beginPath();
    for(let k=0;k<=8;k++){const yy=-r+k*r/4*.5;const x=sx*(Math.sqrt(Math.max(0,1-(yy/r)**2)))+((k%2)-.5)*r*.08*(1+s.crack*2);if(k===0)c.moveTo(x,yy);else c.lineTo(x,yy);}c.stroke();}
   // crack damage
   if(s.crack>0){c.strokeStyle='#1e0e04';c.lineWidth=r*.04;for(let i=0;i<Math.ceil(s.crack*6);i++){const aa=-Math.PI/2+(hash(i+s.opened*7)-.5)*1.4;c.beginPath();c.moveTo(0,-r*.95);c.lineTo(Math.cos(aa)*r*.5,-r*.95+Math.abs(Math.sin(aa))*r*.6+r*.2);c.stroke();}}
   c.restore();
  }
  // hammer
  const k=strikeCurve(age);swingHammer(c,cx,cy-r*.98,H*.15,k,{glow:(v.aim||0)*.8});
 }

 // ---------- 7. Plate Party ----------
 function plate(c,x,y,r,spin,gold){
  c.save();c.translate(x,y);c.rotate(spin);c.scale(1,.42);
  c.fillStyle='rgba(0,0,0,.25)';c.beginPath();c.arc(0,r*.25,r,0,TAU);c.fill();
  const g=c.createRadialGradient(-r*.3,-r*.3,r*.1,0,0,r);g.addColorStop(0,gold?'#fff8c8':'#ffffff');g.addColorStop(1,gold?'#e0a920':'#dfe6ee');
  c.fillStyle=g;c.beginPath();c.arc(0,0,r,0,TAU);c.fill();
  c.strokeStyle=gold?'#b07800':'#2f6fd0';c.lineWidth=r*.1;c.beginPath();c.arc(0,0,r*.82,0,TAU);c.stroke();
  c.lineWidth=r*.05;c.setLineDash([r*.15,r*.12]);c.beginPath();c.arc(0,0,r*.62,0,TAU);c.stroke();c.setLineDash([]);
  c.restore();
 }
 function drawPlates(c,F,s,v,Sim){
  const {x0,W,H,y0}=F,base=y0+H*.62,ringX=x0+Sim.RING*W;
  // string lights
  for(let row=0;row<2;row++){c.strokeStyle='rgba(30,15,5,.6)';c.lineWidth=2;c.beginPath();const yy=y0+H*(.08+row*.07);c.moveTo(x0-W*.05,yy);c.quadraticCurveTo(x0+W/2,yy+H*.08,x0+W*1.05,yy);c.stroke();
   for(let i=0;i<14;i++){const k=i/13,x=lerp(x0-W*.05,x0+W*1.05,k),y=yy+H*.08*2*k*(1-k)+4,on=.55+.45*Math.sin(v.t*4+i*1.7+row);c.fillStyle=['#ffcf3a','#ff5a8a','#5fd6c8','#6fb6ff'][(i+row)%4];c.globalAlpha=on;c.beginPath();c.arc(x,y,5,0,TAU);c.fill();c.globalAlpha=1;}}
  // the ring
  const rr2=Sim.REACH*W;c.save();c.strokeStyle='rgba(255,230,120,.9)';c.lineWidth=6;c.setLineDash([12,10]);c.lineDashOffset=-v.t*40;c.beginPath();c.ellipse(ringX,base-H*.22,rr2*1.2,H*.2,0,0,TAU);c.stroke();c.restore();
  c.fillStyle='rgba(255,230,120,.12)';c.beginPath();c.ellipse(ringX,base-H*.22,rr2*1.2,H*.2,0,0,TAU);c.fill();
  // plates
  const pr=Math.min(W*.06,H*.09);
  for(const p of s.plates){
   const x=x0+p.x*W,y=base-H*.1-Sim.height(p)*H*1.2;
   if(!p.broken){plate(c,x,y,pr,p.spin+v.t*6*Math.sign(p.v),p.gold);continue;}
  }
  // table
  plank(c,x0+W*.1,base+H*.12,W*.8,H*.06,{tone:'#e6e0d6',dark:'#b7aa98',seed:5,round:8});
  for(let i=0;i<5;i++){const x=x0+W*(.2+i*.15);c.fillStyle='#fff';c.beginPath();c.ellipse(x,base+H*.115,W*.025,H*.012,0,0,TAU);c.fill();}
  // mallet over the ring
  const age=v.t-(v.lastSmash||-9),k=strikeCurve(age);mallet(c,ringX,lerp(y0+H*.12,base-H*.24,k),H*.12,{tilt:.2-.2*k,color:'#6fb6ff'});
 }

 // ---------- the shop front (title) ----------
 function drawFront(c,w,h,t){
  room(c,w,h,t,{lamp:1.1,shade:true});
  const s=Math.min(w,h);
  // big sign board
  const sw=Math.min(w*.8,s*1.15),sh=s*.24,sx=w/2-sw/2,sy=h*.16+Math.sin(t*1.6)*s*.004;
  c.strokeStyle='#1a0c05';c.lineWidth=4;for(const d of [-1,1]){c.beginPath();c.moveTo(w/2+d*sw*.35,0);c.lineTo(w/2+d*sw*.35,sy+8);c.stroke();}
  shadow(c,w/2,sy+sh+s*.05,sw*.5,s*.03,.4);
  plank(c,sx,sy,sw,sh,{tone:'#e4a15a',dark:'#9a5a2a',seed:21,round:s*.03});
  c.strokeStyle='#5a2e12';c.lineWidth=s*.012;rr(c,sx+s*.012,sy+s*.012,sw-s*.024,sh-s*.024,s*.025);c.stroke();
  for(const [px,py] of [[sx+s*.03,sy+s*.03],[sx+sw-s*.03,sy+s*.03],[sx+s*.03,sy+sh-s*.03],[sx+sw-s*.03,sy+sh-s*.03]]){c.fillStyle='#d8dde2';c.beginPath();c.arc(px,py,s*.008,0,TAU);c.fill();}
  const bounce=1+Math.max(0,Math.sin(t*2.4))**8*.04;
  c.save();c.translate(w/2,sy+sh*.52);c.scale(bounce,bounce);outlineText(c,'SMASH SHOP',0,0,sh*.48,'#fff3d6','#3a1606');c.restore();
  // tools fanned below
  hammer(c,w/2-s*.36,h*.74,s*.13,{tilt:-.5});
  axe(c,w/2-s*.12,h*.76,s*.13,{tilt:-.15});
  mallet(c,w/2+s*.12,h*.76,s*.11,{tilt:.15,color:'#ff4d5e'});
  hammer(c,w/2+s*.36,h*.74,s*.13,{tilt:.5,head:'#ffcf3a'});
 }

 // ---------- lobby art: Ball2 is the hammer ----------
 function ball2(c,x,y,r,tilt=0){
  c.save();c.translate(x,y);c.rotate(tilt);c.beginPath();c.arc(0,0,r,0,TAU);c.clip();
  c.fillStyle='#3975ee';c.fillRect(-r,-r,r,r*2);c.fillStyle='#eb5369';c.fillRect(0,-r,r,r*2);
  c.fillStyle='#bafb45';c.fillRect(-r*.11,-r,r*.22,r*2);c.fillStyle='rgba(0,0,0,.25)';c.fillRect(-r*.02,-r,r*.04,r*2);
  const g=c.createRadialGradient(-r*.35,-r*.4,r*.05,0,0,r*1.05);g.addColorStop(0,'rgba(255,255,255,.55)');g.addColorStop(.35,'rgba(255,255,255,0)');g.addColorStop(1,'rgba(0,0,0,.45)');
  c.fillStyle=g;c.fillRect(-r,-r,r*2,r*2);c.restore();
 }
 function drawArt(c,w,h,t=0){
  room(c,w,h,t,{lamp:1.3});
  const u=Math.min(w,h),bx=w*.5,by=h*.66,bw=Math.min(w*.8,u*1.5),bh=u*.12;
  // background props: the bell tower and a stack of plates
  const tx=w/2-bw*.47;c.save();c.globalAlpha=.9;plank(c,tx-u*.025,h*.12,u*.05,by-h*.12,{tone:'#e44b4b',dark:'#8b1f2a',seed:4,round:u*.01});
  const bg=c.createLinearGradient(tx-u*.05,0,tx+u*.05,0);bg.addColorStop(0,'#a8741a');bg.addColorStop(.45,'#ffe48a');bg.addColorStop(1,'#9a6612');c.fillStyle=bg;c.beginPath();c.moveTo(tx-u*.02,h*.06);c.quadraticCurveTo(tx-u*.05,h*.07,tx-u*.05,h*.12);c.lineTo(tx+u*.05,h*.12);c.quadraticCurveTo(tx+u*.05,h*.07,tx+u*.02,h*.06);c.fill();c.restore();
  for(let i=0;i<3;i++){const a=-Math.PI*.9+i*.35;c.strokeStyle='rgba(255,228,110,.7)';c.lineWidth=3;c.beginPath();c.arc(tx,h*.1,u*(.07+i*.03),a,a+.5);c.stroke();}
  const px=w/2+bw*.42;for(let i=0;i<5;i++)plate(c,px,by-u*.01-i*u*.022,u*.07,0,i===4);
  // workbench
  shadow(c,bx,by+bh*1.8,bw*.55,bh*.5,.5);
  c.fillStyle='#3b2010';c.fillRect(bx-bw*.44,by+bh,bw*.05,h);c.fillRect(bx+bw*.39,by+bh,bw*.05,h);
  plank(c,bx-bw/2,by,bw,bh,{tone:'#d79b5c',dark:'#9b6234',seed:3,round:bh*.15});
  // nail just driven
  metal(c,bx-u*.035,by-u*.012,u*.07,u*.016,{a:'#f3f6f9',b:'#8a96a2',r:3});
  // impact burst
  c.save();c.translate(bx,by-u*.02);
  for(let i=0;i<14;i++){const a=Math.PI+i/13*Math.PI,r0=u*.12,r1=u*(.2+.06*(i%2));c.strokeStyle=i%2?'#ffe46b':'#ffffff';c.lineWidth=u*.012;c.lineCap='round';c.beginPath();c.moveTo(Math.cos(a)*r0,Math.sin(a)*r0*.7);c.lineTo(Math.cos(a)*r1,Math.sin(a)*r1*.7);c.stroke();}
  c.restore();
  // chips flying
  for(let i=0;i<26;i++){const a=Math.PI+.2+hash(i)*(Math.PI-.4),d=u*(.14+hash(i+40)*.3),x=bx+Math.cos(a)*d,y=by-u*.03+Math.sin(a)*d*.75;c.save();c.translate(x,y);c.rotate(hash(i+9)*6);c.fillStyle=['#e7b07a','#c58a52','#fff0c8'][i%3];c.fillRect(-u*.012,-u*.005,u*.024,u*.01);c.restore();}
  // the ball, squashed on impact, with speed lines above
  const r=u*.15;
  for(let i=0;i<5;i++){c.strokeStyle='rgba(255,243,214,'+(.5-i*.07)+')';c.lineWidth=u*.01;c.lineCap='round';const lx=bx+(i-2)*r*.38;c.beginPath();c.moveTo(lx,by-r*2.15-u*.18+Math.abs(i-2)*u*.03);c.lineTo(lx,by-r*2.05-u*.02);c.stroke();}
  c.save();c.translate(bx,by-r*.86);c.scale(1.1,.86);ball2(c,0,0,r,-.15);c.restore();
  // flying plate shards on the right
  for(let i=0;i<10;i++){const x=px-u*.05+hash(i+70)*u*.2,y=by-u*.2-hash(i+80)*u*.2;c.save();c.translate(x,y);c.rotate(hash(i)*6);c.fillStyle=i%3?'#ffffff':'#2f6fd0';c.beginPath();c.moveTo(-u*.02,-u*.01);c.lineTo(u*.02,-u*.005);c.lineTo(0,u*.018);c.fill();c.restore();}
 }

 // ---------- small job icons ----------
 function icon(c,kind,w,h,color='#ffb43c'){
  c.clearRect(0,0,w,h);const s=Math.min(w,h);
  const g=c.createRadialGradient(w*.4,h*.35,s*.1,w/2,h/2,s*.7);g.addColorStop(0,'#fff6e0');g.addColorStop(1,color);c.fillStyle=g;rr(c,0,0,w,h,s*.24);c.fill();
  c.save();
  if(kind==='hammer'){c.fillStyle='#9b6234';c.fillRect(w*.1,h*.74,w*.8,h*.12);c.fillStyle='#8a96a2';c.fillRect(w*.47,h*.56,w*.06,h*.2);hammer(c,w*.5,h*.5,s*.22,{tilt:-.25});}
  else if(kind==='axe'){log(c,w*.55,h*.7,w*.6,h*.14,{seed:2});axe(c,w*.5,h*.48,s*.22,{tilt:.2});}
  else if(kind==='mole'){c.fillStyle='#120a05';c.beginPath();c.ellipse(w/2,h*.78,s*.32,s*.1,0,0,TAU);c.fill();critter(c,w/2,h*.6,s*.2,'mole',1,0,0);}
  else if(kind==='bell'){c.translate(w/2,h*.56);const bg=c.createLinearGradient(-s*.25,0,s*.25,0);bg.addColorStop(0,'#a8741a');bg.addColorStop(.45,'#ffe48a');bg.addColorStop(1,'#9a6612');c.fillStyle=bg;c.beginPath();c.moveTo(-s*.08,-s*.28);c.quadraticCurveTo(-s*.22,-s*.24,-s*.24,0);c.lineTo(-s*.3,s*.08);c.lineTo(s*.3,s*.08);c.lineTo(s*.24,0);c.quadraticCurveTo(s*.22,-s*.24,s*.08,-s*.28);c.closePath();c.fill();c.fillStyle='#6b4410';c.beginPath();c.arc(0,s*.1,s*.05,0,TAU);c.fill();}
  else if(kind==='sword'){c.translate(w*.5,h*.55);c.rotate(-.6);c.shadowColor='#ff9a2e';c.shadowBlur=s*.15;c.fillStyle=heatColor(.62);c.beginPath();c.moveTo(-s*.32,-s*.05);c.lineTo(s*.26,-s*.05);c.lineTo(s*.36,0);c.lineTo(s*.26,s*.05);c.lineTo(-s*.32,s*.05);c.fill();c.shadowBlur=0;c.fillStyle='#c79a3a';c.fillRect(-s*.34,-s*.13,s*.05,s*.26);c.fillStyle='#5a3218';c.fillRect(-s*.46,-s*.04,s*.12,s*.08);}
  else if(kind==='coconut'){const r=s*.26;c.translate(w/2,h*.55);const cg=c.createRadialGradient(-r*.35,-r*.4,r*.1,0,0,r*1.05);cg.addColorStop(0,'#a8743f');cg.addColorStop(.6,'#6b3f1f');cg.addColorStop(1,'#3a200c');c.fillStyle=cg;c.beginPath();c.arc(0,0,r,0,TAU);c.fill();c.strokeStyle='#ffecb4';c.lineWidth=r*.12;c.beginPath();c.moveTo(-r*.1,-r);c.lineTo(r*.08,-r*.5);c.lineTo(-r*.06,-r*.1);c.stroke();}
  else if(kind==='plate'){plate(c,w/2,h*.55,s*.3,0,false);c.fillStyle='#ffffff';for(let i=0;i<5;i++){const a=i*TAU/5+.3;c.beginPath();c.moveTo(w/2+Math.cos(a)*s*.34,h*.5+Math.sin(a)*s*.16);c.lineTo(w/2+Math.cos(a)*s*.44,h*.5+Math.sin(a)*s*.22);c.lineTo(w/2+Math.cos(a+.15)*s*.38,h*.5+Math.sin(a+.15)*s*.2);c.fill();}}
  else if(kind==='full'||kind==='quick'){outlineText(c,kind==='full'?'7':'3',w/2,h*.48,s*.62,'#fff3d6','#3a1404');outlineText(c,'JOBS',w/2,h*.84,s*.17,'#3a1404','#fff3d6',900);}
  c.restore();
 }

 // ---------- effects ----------
 function create(){
  const parts=[],pops=[];let shake=0,flash=0,flashCol='#fff';
  function burst(x,y,n,{colors=['#ffd27a'],speed=600,grav=1400,size=6,life=.9,kind='chip',spread=TAU,dir=-Math.PI/2}={}){
   for(let i=0;i<n;i++){const a=dir+(Math.random()-.5)*spread,v=speed*(.35+Math.random()*.8);parts.push({x,y,vx:Math.cos(a)*v,vy:Math.sin(a)*v,g:grav,s:size*(.5+Math.random()),life:life*(.6+Math.random()*.6),age:0,rot:Math.random()*TAU,vr:(Math.random()-.5)*20,col:colors[i%colors.length],kind});}
  }
  function pop(text,x,y,{color='#fff3d6',size=1,stroke='#2a1408',life=1.1}={}){pops.push({text,x,y,color,size,stroke,life,age:0});}
  const GRADE_TEXT={perfect:['BULLSEYE!','#ffe14a'],great:['GREAT!','#8fffd6'],good:['GOOD','#ffffff'],miss:['MISS','#ffb0a8']};
  // Turn one smash result into effects at the right spot on the field.
  function fx(F,id,r,state){
   if(!r)return;const {x0,W,H,y0}=F,u=Math.min(W,H);
   let x=x0+W*.5,y=y0+H*.55;
   if(id==='nail'){x=x0+(r.x??state.nx)*W;y=y0+H*.6;}
   else if(id==='wood'){y=y0+H*.55;}
   else if(id==='moles'){x=x0+(r.x??.5)*W;y=y0+H*.52;}
   else if(id==='bell'){y=y0+H*.84;}
   else if(id==='smith'){x=x0+W*.5;y=y0+H*.58;}
   else if(id==='coconut'){y=y0+H*.4;}
   else if(id==='plates'){y=y0+H*.4;}
   const big=r.power>=.62,monster=r.power>=.9;
   if(r.grade!=='miss'||r.event==='ding'){
    shake=Math.max(shake,(big?16:8)+(monster?14:0));
    if(monster){flash=.5;flashCol='#fff4c0';}
   }else shake=Math.max(shake,4);
   const e=r.event;
   if(e==='nail'||e==='flush'||e==='flush-one'){burst(x,y,big?28:14,{colors:['#e7b07a','#c58a52','#fff0c8'],speed:u*1.6,size:u*.012,kind:'chip'});burst(x,y,8,{colors:['#ffffff','#ffe9a0'],speed:u*2,size:u*.006,life:.35,kind:'spark',grav:0});}
   if(e==='wood'||e==='belt'){burst(x,y,8,{colors:['#c58a52','#8a5530'],speed:u,size:u*.01});}
   if(e==='thumb'){pop('OUCH!',x,y-u*.25,{color:'#ff7a8a',size:1.2});}
   if(e==='split'){burst(x,y,big?40:22,{colors:['#e7b07a','#c58a52','#7a4f2c','#fff0c8'],speed:u*1.9,size:u*.014});}
   if(e==='stuck'){pop('STUCK!',x,y-u*.28,{color:'#ffcf3a'});}
   if(e==='mole'||e==='gold'){burst(x,y-u*.05,16,{colors:e==='gold'?['#ffe14a','#fff','#ffb000']:['#ffe14a','#fff'],speed:u*1.4,size:u*.012,kind:'star',grav:600});}
   if(e==='bunny'){pop('Not the bunny!',x,y-u*.3,{color:'#ffb8cf',size:.8});}
   if(e==='dirt'){burst(x,y+u*.05,10,{colors:['#5a3a1f','#3b2412'],speed:u,size:u*.012});}
   if(e==='ding'){burst(x0+W*.5,y0+H*.14,40,{colors:['#ffe46b','#ffffff','#ffb43c'],speed:u*1.6,size:u*.012,kind:'star',grav:500});flash=.6;flashCol='#fff2a8';}
   if(id==='bell'){burst(x,y,12,{colors:['#ff8b5e','#ffffff'],speed:u,size:u*.01,kind:'spark',grav:900});}
   if(e==='clang'){burst(x0+W*.5,y0+H*.58,big?50:26,{colors:['#fff6c8','#ffc04a','#ff7a1e'],speed:u*2.2,size:u*.008,life:.7,kind:'spark',grav:1200});}
   if(e==='cold'){pop('TOO COLD',x,y-u*.25,{color:'#a9c7ff'});}
   if(e==='crack'){burst(x,y,12,{colors:['#6b3f1f','#a8743f'],speed:u*1.2,size:u*.012});}
   if(e==='open'){burst(x,y+u*.1,40,{colors:['#ffffff','#f4f8ff','#dfeeff'],speed:u*1.8,size:u*.014,kind:'drop',grav:1500});burst(x,y+u*.1,16,{colors:['#6b3f1f','#a8743f'],speed:u*1.4,size:u*.016});}
   if(e==='bonk'){pop('BONK',x,y-u*.15,{color:'#ffd6a8',size:.8});}
   if(e==='plate'||e==='gold'&&id==='plates'){burst(x,y,big?38:24,{colors:e==='gold'?['#fff8c8','#e0a920','#ffffff']:['#ffffff','#e6eef8','#2f6fd0'],speed:u*1.9,size:u*.016,kind:'shard',grav:1600});}
   if(e==='air'){burst(x,y,6,{colors:['#ffffff'],speed:u*.8,size:u*.006,kind:'spark',grav:0,life:.3});}
   const [label,col]=GRADE_TEXT[r.grade]||GRADE_TEXT.miss;
   // Words stack above the hit; near the top of the field they go below it instead.
   let ty=y-u*.22;if(ty-u*.12<y0+u*.08)ty=y+u*.26;
   if(id==='bell'){pop(r.event==='ding'?'DING DING DING!':Math.round(r.height*100)+'%',x0+W*.5,y0+H*.3,{color:r.event==='ding'?'#ffe14a':'#fff3d6',size:1.2});ty=y0+H*.3;}
   else if(!['thumb','bunny','cold','stuck','bonk'].includes(e))pop(label,x,ty,{color:col,size:r.grade==='perfect'?1.25:1});
   if(r.points>0)pop('+'+r.points,x,ty+u*.1,{color:'#ffffff',size:.7,life:.9});
   if(monster&&r.grade!=='miss')pop('MONSTER SMASH!',x0+W*.5,ty-u*.11,{color:'#ff7a3a',size:.9,life:1.3});
  }
  function bonusPop(F,text){pop(text,F.x0+F.W/2,F.y0+F.H*.3,{color:'#5fd6c8',size:1});}
  function update(dt){
   shake*=Math.exp(-dt*9);flash=Math.max(0,flash-dt*2.5);
   for(const p of parts){p.age+=dt;p.vy+=p.g*dt;p.x+=p.vx*dt;p.y+=p.vy*dt;p.rot+=p.vr*dt;p.vx*=Math.exp(-dt*1.2);}
   for(let i=parts.length-1;i>=0;i--)if(parts[i].age>parts[i].life)parts.splice(i,1);
   for(const p of pops)p.age+=dt;for(let i=pops.length-1;i>=0;i--)if(pops[i].age>pops[i].life)pops.splice(i,1);
  }
  function drawFx(c,F){
   for(const p of parts){const a=1-p.age/p.life;c.save();c.globalAlpha=clamp(a*1.4);c.translate(p.x,p.y);c.rotate(p.rot);c.fillStyle=p.col;
    if(p.kind==='spark'){c.globalCompositeOperation='lighter';c.fillRect(-p.s*2,-p.s*.3,p.s*4,p.s*.6);}
    else if(p.kind==='star'){outlineText(c,'★',0,0,p.s*3,p.col,'rgba(0,0,0,.35)');}
    else if(p.kind==='drop'){c.beginPath();c.arc(0,0,p.s*.6,0,TAU);c.fill();}
    else if(p.kind==='shard'){c.beginPath();c.moveTo(-p.s,-p.s*.4);c.lineTo(p.s,-p.s*.2);c.lineTo(0,p.s*.8);c.closePath();c.fill();}
    else c.fillRect(-p.s,-p.s*.5,p.s*2,p.s);
    c.restore();}
   const u=Math.min(F.W,F.H);
   for(const p of pops){const k=p.age/p.life,sc=p.age<.12?ease(p.age/.12)*1.15:1+.05*Math.sin(p.age*8);c.save();c.globalAlpha=clamp((1-k)*2);c.translate(p.x,p.y-k*u*.08);c.scale(sc,sc);outlineText(c,p.text,0,0,u*.075*p.size,p.color,p.stroke);c.restore();}
   if(flash>0){c.save();c.globalAlpha=flash*.5;c.fillStyle=flashCol;c.fillRect(F.x0-F.W,F.y0-F.H,F.W*3,F.H*3);c.restore();}
  }
  // Field rectangle: stations are designed in a wide box that fits any screen.
  function field(w,h,{top=.1,bottom=.16}={}){
   const avail=h*(1-top-bottom),W=Math.min(w*.96,avail*1.7),H=Math.min(avail,W/1.25);
   return {x0:(w-W)/2,y0:h*top+(avail-H)/2,W,H};
  }
  function draw(c,{w,h,t,id,state,view={},Sims={},front=false}){
   const ox=(Math.random()*2-1)*shake,oy=(Math.random()*2-1)*shake;
   c.save();
   if(front){if(front==='room')room(c,w,h,t,{lamp:.8,dark:.25});else drawFront(c,w,h,t);drawFx(c,{x0:0,y0:0,W:w,H:h});c.restore();return null;}
   const theme=id==='smith'?{lamp:.35,dark:.35}:id==='plates'?{lamp:1.2}:{lamp:1};
   room(c,w,h,t,theme);
   c.translate(ox,oy);
   const F=field(w,h,view.margins);
   const v={t,...view};
   if(state){
    if(id==='nail')drawNail(c,F,state,v);
    else if(id==='wood')drawWood(c,F,state,v);
    else if(id==='moles')drawMoles(c,F,state,v);
    else if(id==='bell')drawBell(c,F,state,v,Sims.bell);
    else if(id==='smith')drawSmith(c,F,state,v,Sims.smith);
    else if(id==='coconut')drawCoconut(c,F,state,v,Sims.coconut);
    else if(id==='plates')drawPlates(c,F,state,v,Sims.plates);
   }
   drawFx(c,F);
   c.restore();
   return F;
  }
  return {draw,update,fx,bonusPop,field,burst,get shake(){return shake;},get particles(){return parts.length;}};
 }
 return {create,icon,drawArt,ball2,heatColor,strikeCurve,BELL_MARKS};
});

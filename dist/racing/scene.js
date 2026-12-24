/*
 * BallZ Racing: cinematic projected-road renderer.
 * Rendering is a read-only consumer of RacingPhysics and BallZLivingBall.
 * All positions are metres along the track; lane is -1..1 relative to the road width.
 * This file never samples Bluetooth or interprets player gestures.
 */
(function (root) {
'use strict';
const PI=Math.PI, TAU=PI*2, HALF=6.8, LOOK=438, CAMERA_BACK=8.6, CAMERA_HEIGHT=3.8;
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const num=(v,d=0)=>Number.isFinite(v)?v:d;
const fract=x=>x-Math.floor(x);
const hash=n=>fract(Math.sin(n*127.1+311.7)*43758.5453123);
const lerp=(a,b,t)=>a+(b-a)*t;
const rgbCache=new Map(),toneCache=new Map();
const rgb=v=>{
 if(Array.isArray(v))return v;
 let a=rgbCache.get(v);if(a)return a;
 a=v.length===4?[1,2,3].map(i=>parseInt(v[i]+v[i],16)):[1,3,5].map(i=>parseInt(v.slice(i,i+2),16));
 rgbCache.set(v,a);return a;
};
const mix=(a,b,t)=>{const A=rgb(a),B=rgb(b);return A.map((v,i)=>Math.round(lerp(v,B[i],t)));};
const paint=v=>Array.isArray(v)?'rgb('+v.join(',')+')':v;
function tinted(base,fog,t){
 const q=Math.round(clamp(t,0,1)*32), key=base+'|'+fog+'|'+q;
 let c=toneCache.get(key);if(!c){c=paint(mix(base,fog,q/32));if(toneCache.size>8192)toneCache.clear();toneCache.set(key,c);}return c;
}
const fade=(c,a)=>'rgba('+rgb(c).join(',')+','+a+')';
const THEMES={
 coast:{
  id:'coast',name:'Coral Coast',backdrop:'lagoon.webp',sky:'#288cda',fog:'#aacfdc',
  light:'#fff7d2',edge:'#f6fbf9',accent:'#45fff2',gate:'#6affcf',
  asphalt:['#46555c','#49575c'],curb:['#ffffff','#ee5b5b'],shoulder:'#a7a89a',
  land:['#377d56','#43885b'],bank:['#e8d7a6','#d8c58e'],water:['#187780','#218491'],
  rail:'#e4f5f4',pole:'#586d6f',farGround:'#76a89b'
 },
 alpine:{
  id:'alpine',name:'Alpine Run',backdrop:'forest.webp',sky:'#518fcc',fog:'#abc4cc',
  light:'#ffebc5',edge:'#fff8df',accent:'#ffca69',gate:'#9bf5b5',
  asphalt:['#505259','#53545a'],curb:['#fff7d9','#d87e38'],shoulder:'#676f64',
  land:['#4d7a3f','#558246'],bank:['#8d876b','#807e64'],water:['#4d8294','#538b9a'],
  rail:'#d0dad5',pole:'#68776d',farGround:'#88a6a3'
 },
 metro:{
  id:'metro',name:'Neon Metro',backdrop:null,sky:'#10122d',fog:'#42345f',
  light:'#c1ddff',edge:'#88ddff',accent:'#66faff',gate:'#74ffdf',
  asphalt:['#202738','#232a3c'],curb:['#2de6e9','#56368a'],shoulder:'#343044',
  land:['#282333','#302638'],bank:['#40344c','#342c43'],water:['#201e35','#24253e'],
  rail:'#3f7295',pole:'#3f5174',farGround:'#5f416a'
 }
};
const SCRIPT=(typeof document!=='undefined'&&document.currentScript?.src)||null;
const asset=name=>SCRIPT?new URL('../golf-textures/'+name,SCRIPT).href:'golf-textures/'+name;
function poly(g,points,color){
 if(!points.length)return;g.fillStyle=paint(color);g.beginPath();g.moveTo(points[0][0],points[0][1]);
 for(let i=1;i<points.length;i++)g.lineTo(points[i][0],points[i][1]);g.closePath();g.fill();
}
function stroke(g,points,color,width=1){
 if(!points.length)return;g.strokeStyle=paint(color);g.lineWidth=width;g.beginPath();g.moveTo(points[0][0],points[0][1]);
 for(let i=1;i<points.length;i++)g.lineTo(points[i][0],points[i][1]);g.stroke();
}
function rounded(g,x,y,w,h,r,fill){
 if(w<=0||h<=0)return;g.fillStyle=paint(fill);const R=Math.min(r,w/2,h/2);
 g.beginPath();g.moveTo(x+R,y);g.lineTo(x+w-R,y);g.quadraticCurveTo(x+w,y,x+w,y+R);
 g.lineTo(x+w,y+h-R);g.quadraticCurveTo(x+w,y+h,x+w-R,y+h);
 g.lineTo(x+R,y+h);g.quadraticCurveTo(x,y+h,x,y+h-R);g.lineTo(x,y+R);g.quadraticCurveTo(x,y,x+R,y);g.fill();
}
function oval(g,x,y,rx,ry,fill){
 if(rx<=0||ry<=0)return;g.fillStyle=paint(fill);g.beginPath();g.ellipse(x,y,rx,ry,0,0,TAU);g.fill();
}
function gradient(g,x0,y0,x1,y1,stops){
 const grad=g.createLinearGradient(x0,y0,x1,y1);for(const [t,c]of stops)grad.addColorStop(t,paint(c));return grad;
}
function glow(g,x,y,r,color,alpha=.35){
 if(r<=0)return;const grad=g.createRadialGradient(x,y,0,x,y,r);
 grad.addColorStop(0,fade(color,alpha));grad.addColorStop(.23,fade(color,alpha*.58));grad.addColorStop(1,fade(color,0));
 g.fillStyle=grad;g.fillRect(x-r,y-r,r*2,r*2);
}
function hillAt(track,d){
 return typeof track?.hill==='function'?num(track.hill(Math.max(0,d))):0;
}
function curveAt(track,d){
 return typeof track?.curve==='function'?clamp(num(track.curve(Math.max(0,d))),-1,1):0;
}
/**
 * Camera and road are generated together, so projected opponents, route cues,
 * start/finish lines and scenery align with the same bends and hills.
 */
function projection(track,progress,lane,w,h,speed=0,view={}){
 const flagship=track?.revision===3,boost=flagship?clamp(num(view.boost),0,1):0;
 const motion=flagship?clamp(num(view.motion),0,1):0;
 const reveal=flagship?clamp(num(view.reveal),0,1):0,wide=reveal*reveal*(3-2*reveal);
 const cameraBack=CAMERA_BACK+(flagship?boost*2.7+motion*.55:0)+wide*3.0;
 const cameraZ=progress-cameraBack;
 const f=Math.min(h*.92,w*.98)*(1-boost*.095-motion*.025), camHeight=CAMERA_HEIGHT-(flagship?boost*.27+motion*.10:0)+wide*.55;
 const camElev=hillAt(track,cameraZ)+camHeight;
 const grade=clamp((hillAt(track,progress+15)-hillAt(track,cameraZ))/(CAMERA_BACK+15),-.19,.19);
 const horizon=h*.34+f*grade*.60;
 const cameraX=lane*HALF*.70, cx=w/2-(flagship?clamp(num(view.look),-1,1)*w*.026:0);
 let x=0,heading=0,prev=0;
 const samples=[{d:0,x:0,e:hillAt(track,cameraZ)}];
 for(let d=2;prev<LOOK;d+=d<120?3:d<240?5:9){
  const delta=d-prev;
  const curvature=curveAt(track,cameraZ+prev+delta*.5);
  const next=clamp(heading+curvature*delta*.0047,-1.10,1.10);
  x+=Math.tan((heading+next)*.5)*delta;heading=next;prev=d;
  samples.push({d,x,e:hillAt(track,cameraZ+d)});
  if(d>=LOOK)break;
 }
 function at(absolute,lateral=0,height=0){
  const d=absolute-cameraZ;
  if(d<.8||d>samples[samples.length-1].d)return null;
  let lo=0,hi=samples.length-1;
  while(hi-lo>1){const m=(hi+lo)>>1;if(samples[m].d<=d)lo=m;else hi=m;}
  const a=samples[lo],b=samples[hi],t=(d-a.d)/(b.d-a.d||1);
  const worldX=lerp(a.x,b.x,t), worldY=lerp(a.e,b.e,t);
  const s=f/d;
  const bank=flagship&&typeof track.bank==='function'?num(track.bank(absolute)):0;
  return {x:cx+(worldX-cameraX+lateral)*s,y:horizon+(camElev-worldY-height+bank*clamp(lateral,-HALF*1.5,HALF*1.5))*s,s,d,z:absolute,worldX,worldY,bank};
 }
 const road=[];
 // Constant 4 metre surface intervals keep shoulder blocks and lane dash
 // markings anchored in world-space as the player accelerates.
 let z=Math.floor((cameraZ+1.5)/4)*4;
 if(z<cameraZ+1.25)z+=4;
 road.push(at(cameraZ+1.3));
 for(;z<=cameraZ+LOOK-6;z+=z-cameraZ<105?4:z-cameraZ<225?8:16)road.push(at(z));
 return {at,road,cameraZ,horizon,w,h,f,curve:curveAt(track,progress),speed,flagship,section:track?.sections?.find(v=>progress>=v.from&&progress<v.to)?.id||''};
}
/** Road strips from near (a) to far (b), normalised in road-half-width units. */
const bankY=(p,l)=>p.y+num(p.bank)*clamp(l,-1.5,1.5)*p.s*HALF;
function strip(g,a,b,l,r,color){
 poly(g,[[a.x+l*a.s*HALF,bankY(a,l)+.65],[a.x+r*a.s*HALF,bankY(a,r)+.65],[b.x+r*b.s*HALF,bankY(b,r)-.55],[b.x+l*b.s*HALF,bankY(b,l)-.55]],color);
}
function band(g,a,b,l1,l2,r1,r2,color){
 poly(g,[[a.x+l1*a.s*HALF,bankY(a,l1)],[a.x+l2*a.s*HALF,bankY(a,l2)],[b.x+r2*b.s*HALF,bankY(b,r2)],[b.x+r1*b.s*HALF,bankY(b,r1)]],color);
}
function imageReady(img){return !!(img?.complete&&img.naturalWidth>0);}
function load(name){
 if(typeof Image!=='function')return null;
 const img=new Image();img.decoding='async';img.src=asset(name);return img;
}
// Existing panoramic artwork and isolated foliage are reused from Putt Club.
const ATLAS={
 pine:[0,0,500,518,.51, .92],
 palm:[1060,0,470,518,.48, .91],
 hardwood:[506,0,554,518,.49,1.07],
 bush:[516,525,520,493,.5,1.06],
 grass:[1037,522,495,500,.5,.99],
 flowers:[1540,520,508,500,.5,1.01]
};
function sprite(g,img,key,x,y,pixelHeight,flip=false){
 const b=ATLAS[key],ww=pixelHeight*b[5];
 if(!imageReady(img)||!b||pixelHeight<2)return false;
 g.save();g.translate(x,y);if(flip)g.scale(-1,1);
 g.drawImage(img,b[0],b[1],b[2],b[3],-ww*b[4],-pixelHeight,ww,pixelHeight);g.restore();return true;
}
// Existing alpha/photographic texture assets are adapted in-browser as
// small mirrored tiles. The texture transform shrinks with distance and is
// applied per near-world band to make foreground materials recede naturally.
function makePattern(g,img,crop,{tone=null}={}){
 if(typeof document==='undefined'||!imageReady(img)||typeof g.createPattern!=='function')return null;
 const c=document.createElement('canvas');c.width=c.height=256;
 const q=c.getContext('2d');if(!q)return null;
 const [sx,sy,sw,sh]=crop;
 if(tone==='asphalt')q.filter='grayscale(1) brightness(.60) contrast(1.23)';
 q.drawImage(img,sx,sy,sw,sh,0,0,128,128);
 q.filter='none';
 q.save();q.translate(256,0);q.scale(-1,1);q.drawImage(c,0,0,128,128,0,0,128,128);q.restore();
 q.save();q.translate(0,256);q.scale(1,-1);q.drawImage(c,0,0,256,128,0,0,256,128);q.restore();
 return g.createPattern(c,'repeat');
}
function planeTexture(g,pattern,a,b,opacity,scale=5){
 if(!pattern||typeof pattern.setTransform!=='function'||typeof DOMMatrix!=='function'||a.y<=b.y)return false;
 const d=(a.d+b.d)/2,s=(a.s+b.s)/2;
 // Distance derivative of projected ground is proportional to 1/z².
 const height=(a.y-b.y)*scale/Math.max(.8,b.z-a.z);
 const sx=Math.max(.025,s*scale/256),sy=Math.max(.019,height/256);
 const x=(a.x+b.x)*.5,y=a.y+((a.z%scale+scale)%scale)/scale*height;
 pattern.setTransform(new DOMMatrix([sx,0,0,sy,x,y]));g.globalAlpha=clamp(opacity,0,.70);
 return true;
}
function plantFallback(g,key,x,y,h){
 const palm=key==='palm';
 if(key==='bush'||key==='grass'||key==='flowers'){oval(g,x,y-h*.36,h*.56,h*.36,'#39734d');return;}
 if(palm){
  stroke(g,[[x,y],[x+h*.09,y-h*.48],[x+h*.17,y-h*.84]],'#8e7252',Math.max(1,h*.05));
  for(let i=0;i<8;i++){
   const k=(i-3.5)*.14;
   poly(g,[[x+h*.17,y-h*.85],[x+h*(.30+k),y-h*(.95-Math.abs(k)*.15)],[x+h*(.50+k*1.6),y-h*(.67+Math.abs(k)*.1)],[x+h*(.24+k),y-h*.78]],i%2?'#2d794e':'#5b9952');
  }
 }else{
  stroke(g,[[x,y],[x,y-h*.6]],'#8c644b',Math.max(1,h*.045));
  for(let i=0;i<4;i++){
   const top=y-h+i*h*.18,rad=h*(.10+i*.045);
   poly(g,[[x,top],[x+rad,top+h*.39],[x-rad,top+h*.39]],i%2?'#346e4c':'#275d42');
  }
 }
}
function drawRidge(g,w,horizon,fog,seed,color,height){
 const points=[[-w,horizon+8],[-w,horizon-height*.2]];
 for(let i=-8;i<=26;i++){
  const x=i*w/18;
  const value=.3+.73*hash(i+seed)+.20*hash(i*3+seed);
  points.push([x,horizon-height*value]);
 }
 points.push([w*2,horizon+15]);poly(g,points,tinted(color,fog,.18));
}
const NEON=['#36f3ff','#ff4fd8','#8a7bff','#ffcf4a','#3dff9e'];
function metroSkyline(g,w,h,hz,curve,t){
 // All towers are original and deterministic; layers move at different depths.
 const sky=gradient(g,0,0,0,hz+70,[[0,'#0a0a2e'],[.45,'#24145a'],[.8,'#7a2f8f'],[1,'#ff6fb0']]);
 g.fillStyle=sky;g.fillRect(0,0,w,h);
 glow(g,w*.68+curve*30,hz*.56,Math.max(w,h)*.44,'#c45cd0',.28);
 // Landmark lattice tower glowing on the skyline.
 {const tx=w*.56-curve*w*.02,base=hz+2,top=hz-h*.34,tw=w*.028;glow(g,tx,top+h*.1,h*.22,'#ff4d6d',.22);
  poly(g,[[tx-tw,base],[tx+tw,base],[tx+tw*.18,top+h*.05],[tx-tw*.18,top+h*.05]],'#c9324f');
  for(let k=1;k<7;k++){const yy=base-(base-top)*k/7,half=tw*(1-k/7*.82);stroke(g,[[tx-half,yy],[tx+half,yy]],'#ffd4dc',Math.max(1,h/500));}
  stroke(g,[[tx,top+h*.05],[tx,top-h*.04]],'#ffe1e6',Math.max(1,h/420));oval(g,tx,top+h*.12,tw*.55,tw*.35,'#ffd27a');}
 const moonX=w*.71-curve*25,moonY=h*.13;
 glow(g,moonX,moonY,h*.18,'#b4d7ff',.23);oval(g,moonX,moonY,h*.039,h*.039,'#e8eeff');
 for(let j=0;j<55;j++){
  const x=hash(j*3+5)*w,y=hash(j*7+16)*hz*.70;
  g.fillStyle='rgba(198,218,255,'+(.24+hash(j)*.55)+')';g.fillRect(x,y,Math.max(1,h/900),Math.max(1,h/900));
 }
 for(let layer=0;layer<3;layer++){
  const r=layer===0?34:layer===1?23:15, shift=curve*w*(.02+layer*.025)+Math.sin(t*.0005)*w*.008;
  const step=w/r, colors=['#292643','#252940','#171f34'];
  for(let i=-4;i<r+4;i++){
   const seed=i+layer*821,ww=step*(.54+hash(seed+1)*.58),bh=(.10+hash(seed+12)*(.20+layer*.16))*h;
   const x=i*step-shift,y=hz+layer*h*.026-bh;
   const c=colors[layer],side=tinted(c,'#070e25',.35);
   g.fillStyle=c;g.fillRect(x,y,ww,bh+layer*8);
   poly(g,[[x+ww,y],[x+ww*.89,y+5],[x+ww*.89,hz+layer*h*.025],[x+ww,hz+layer*h*.025]],side);
   if(hash(seed+512)>.78){const aw=ww*.46,ah=bh*.16;g.fillStyle=c;g.fillRect(x+ww*.27,y-ah,aw,ah);stroke(g,[[x+ww*.50,y-ah],[x+ww*.50,y-ah-bh*.1]],c,2);}
   if(layer===2&&hash(seed+32)>.68){g.fillStyle='#54bcda';g.fillRect(x+ww*.09,y+bh*.08,ww*.08,bh*.80);}
   // Neon trim and vertical signs, like the menu picture's glowing towers.
   if(layer>=1){const neon=NEON[(seed>>>0)%NEON.length];g.save();g.globalAlpha=.85;stroke(g,[[x,y+bh],[x,y],[x+ww,y]],neon,Math.max(1,h/520));g.restore();
    if(hash(seed+77)>.55){const sx=x+ww*(.15+hash(seed+78)*.6),sh=bh*.38;glow(g,sx,y+bh*.35,ww*.9,neon,.16);g.fillStyle=neon;g.fillRect(sx,y+bh*.16,Math.max(2,ww*.07),sh);}
    if(hash(seed+91)>.80){const bw2=ww*.8,by2=y+bh*.10;g.fillStyle='#120f2a';g.fillRect(x+ww*.1,by2,bw2,bh*.10);stroke(g,[[x+ww*.1,by2+bh*.10],[x+ww*.1+bw2,by2+bh*.10]],NEON[(seed+2)%NEON.length],Math.max(1,h/400));}}
   const nx=layer===0?3:4,ny=layer===0?8:Math.max(6,Math.floor(bh/15));
   for(let yy=1;yy<ny;yy++)for(let xx=0;xx<nx;xx++){
    if(hash(seed*37+yy*9+xx)<.48)continue;
    const wv=hash(seed+yy*7+xx);g.fillStyle=wv>.86?'#ff7ad9':wv>.74?'#ffd27a':layer===0?'#7b7fb0':'#7cc8ff';
    g.globalAlpha=.62+layer*.14;
    g.fillRect(x+ww*(.12+xx*.76/nx),y+bh*yy/ny,Math.max(1,ww*.10),Math.max(1,bh/ny*.16));g.globalAlpha=1;
   }
  }
 }
}
/** Glass monorail tube across the city, as in the menu picture. */
function metroTube(g,w,h,hz,curve){
 const y=hz-h*.10,shift=-curve*w*.03;
 g.save();g.globalAlpha=.9;
 const tube=gradient(g,0,y-h*.035,0,y+h*.035,[[0,'#7ff7ff'],[.45,'#1c6f8f'],[1,'#0b2236']]);
 g.fillStyle=tube;g.fillRect(-20,y-h*.03,w+40,h*.05);
 stroke(g,[[-20,y-h*.03],[w+20,y-h*.03]],'#b9ffff',Math.max(1,h/360));stroke(g,[[-20,y+h*.02],[w+20,y+h*.02]],'#36f3ff',Math.max(1,h/300));
 for(let i=-1;i<9;i++){const px=i*w/7.5+shift;g.fillStyle='#1b2440';g.fillRect(px,y+h*.02,w*.012,hz-y+h*.02);glow(g,px,y,h*.05,'#36f3ff',.12);}
 g.restore();
}
/** Sculpted rear view of an original Ball2-core racing machine. */
const BOOST_HUES=Object.freeze({star:'#ffdb79',boost:'#58eaff',glide:'#c6a3ff',fastlane:'#ffad58',draft:'#9de8ff',corner:'#a8ff9c',flow:'#a8ff9c'});
function racer(g,x,y,s,color,theme,{main=false,steer=0,speed=0,boost=0,time=0,axis=null,slip=0,lean=0,flagship=false,hop=0,boostStyle='',yaw=0}={}){
 if(s<.45)return;
 s=Math.min(s,210);
 const bob=main?Math.sin(time*11)*Math.min(flagship?.033:.026,Math.abs(speed)*.0007):0;
 const body=color||'#d3e7eb',dark=tinted(body,'#0a1825',.68),mid=tinted(body,'#263647',.37),bright=tinted(body,'#ffffff',.42);
 oval(g,x,y+s*.018,s*1.18,s*.21,'rgba(5,13,23,.36)');
 oval(g,x,y+s*.055,s*1.07,s*.13,'rgba(3,7,16,.40)');
 y-=s*.48*Math.sin(Math.PI*clamp(hop/.85,0,1));
 if((main||flagship)&&boost>.04){
  const hue=flagship&&main?BOOST_HUES[boostStyle]||'#58eaff':'#58eaff';
  for(const side of [-1,1]){
   const ex=x+s*side*.42,ey=y-s*.30,L=s*(.16+boost*(flagship?.5:.3));
   glow(g,ex,ey,flagship?L*.62:L,flagship&&main?hue:theme.accent,(flagship?.33:.40)*boost);
   poly(g,[[ex-s*.15,ey],[ex+s*.15,ey],[ex+s*.065,ey+L],[ex-s*.065,ey+L]],fade(hue,.18+.42*boost));
   poly(g,[[ex-s*.073,ey],[ex+s*.073,ey],[ex,ey+L*.72]],fade('#e3ffff',.8*boost));
   if(flagship&&main)for(let i=0;i<3;i++){
    const p=fract(time*2.5+i/3),dx=(hash(i+5)-.5)*s*.12*p,px=ex+dx,py=ey+L*p,alpha=boost*(1-p)*.68;
    if(boostStyle==='star'){const z=s*.032*(1-p);poly(g,[[px,py-z],[px+z,py],[px,py+z],[px-z,py]],fade(hue,alpha))}
    else if(boostStyle==='draft'){stroke(g,[[px-side*s*.10*p,py],[px+side*s*.09,py+L*.13]],fade(hue,alpha),Math.max(.7,s*.019*(1-p)))}
    else if(boostStyle==='glide'){oval(g,px+s*.035*side,py,s*.048*(1-p),s*.022,fade(hue,alpha))}
    else stroke(g,[[px,py],[px,ey+L*Math.min(1,p+(boostStyle==='fastlane'?.27:.16))]],fade(hue,alpha),Math.max(.7,s*.019*(1-p)));
   }
  }
 }
 if(flagship&&main&&slip>.30&&speed>13){
  for(const side of [-1,1]){
   const sx=x+side*s*.9,sy=y+s*.08;
   for(let i=0;i<5;i++){const p=fract(time*1.2+i*.21),dx=-steer*p*s*.55;
    oval(g,sx+dx,sy+p*s*.55,s*(.12+p*.17),s*(.035+p*.09),fade('#b1d3d6',Math.max(0,(1-p)*slip*.19)))}
  }
 }
 g.save();g.translate(x,y-s*bob);g.scale(s,s);g.rotate(clamp(steer,-1,1)*(flagship?.115:.061)+clamp(lean,-.18,.18)*.45+clamp(yaw,-.4,.4)*.75);
 // Open-wheel kart from the menu art, seen from behind: a low black frame,
 // fat rear tyres with lime rims, small steering front tyres, and the ball
 // sitting in the seat as the driver (rivals wear a helmet in their colour).
 const LIME='#b8f43c',frame='#11181f',frame2='#1d2731';
 // Front tyres: farther away, so higher and tucked in; they turn with steering.
 for(const side of [-1,1]){
  const cx=side*.66;g.save();g.translate(cx,-.66);g.rotate(clamp(steer,-1,1)*.22);
  rounded(g,-.13,-.15,.26,.30,.06,'#0b1117');rounded(g,-.105,-.13,.21,.26,.05,'#1f2933');
  rounded(g,side>0?-.12:.075,-.12,.045,.24,.02,LIME);g.restore();
 }
 // Front nose and bars between the front tyres.
 stroke(g,[[-.62,-.66],[.62,-.66]],frame2,.07);
 poly(g,[[-.22,-.86],[.22,-.86],[.30,-.62],[-.30,-.62]],body);poly(g,[[-.18,-.84],[.18,-.84],[.12,-.72],[-.12,-.72]],dark);
 // Main frame and side pods in the kart's colour with lime trim.
 poly(g,[[-.70,-.56],[-.56,-.66],[.56,-.66],[.70,-.56],[.66,-.20],[-.66,-.20]],frame);
 for(const side of [-1,1]){
  poly(g,[[side*.36,-.62],[side*.66,-.57],[side*.70,-.36],[side*.40,-.30]],gradient(g,0,-.62,0,-.30,[[0,bright],[.5,body],[1,mid]]));
  stroke(g,[[side*.38,-.60],[side*.67,-.55],[side*.70,-.37]],LIME,.035);
 }
 // Rear tyres: big and wide, with lime rims facing out.
 for(const side of [-1,1]){
  const cx=side*.90;
  rounded(g,cx-.24,-.54,.48,.54,.10,'#0a1016');
  rounded(g,cx-.20,-.51,.40,.48,.08,'#1b242d');
  for(let t=0;t<4;t++)stroke(g,[[cx-.16,-.43+t*.105],[cx+.16,-.40+t*.105]],'#2a3540',.022);
  rounded(g,side>0?cx+.13:cx-.19,-.47,.06,.40,.03,LIME);
 }
 // Seat back behind the driver.
 rounded(g,-.33,-1.02,.66,.52,.16,frame2);rounded(g,-.27,-.97,.54,.40,.12,'#0d141a');
 // Rear bumper bar, engine block and lights.
 rounded(g,-.74,-.34,1.48,.11,.05,'#26303a');stroke(g,[[-.72,-.31],[.72,-.31]],LIME,.022);
 rounded(g,-.24,-.48,.48,.20,.05,'#2f3944');for(let i=-2;i<=2;i++)stroke(g,[[i*.08,-.46],[i*.08,-.31]],'#1a222b',.025);
 for(const side of [-1,1]){
  const cx=side*.52;rounded(g,cx-.11,-.30,.22,.07,.03,'#f54361');
  if(theme.id==='metro'||main)glow(g,cx,-.27,.20,'#ff315b',.16);
 }
 rounded(g,-.07,-.25,.14,.06,.025,main?theme.accent:'#7ce8ff');if(main)glow(g,0,-.22,.16,main?theme.accent:'#7ce8ff',.22);
 // The driver.
 if(main){
  const orbR=.40,orbY=-1.02;
  oval(g,0,orbY+.10,orbR+.06,orbR*.55,'rgba(0,0,0,.35)');
  let didDraw=false;
  if(root.BallZLivingBall?.draw){try{didDraw=!!root.BallZLivingBall.draw(g,0,orbY,orbR,axis||[.91,.35,-.20]);}catch{}}
  if(!didDraw){
   g.save();g.beginPath();g.arc(0,orbY,orbR,0,TAU);g.clip();
   g.translate(0,orbY);g.rotate(-.22+steer*.52+Math.sin(time*.65)*.07);
   g.fillStyle='#e54155';g.fillRect(-orbR,-orbR,orbR,2*orbR);g.fillStyle='#3571e6';g.fillRect(0,-orbR,orbR,2*orbR);
   g.fillStyle='#adf037';g.fillRect(-orbR*.071,-orbR,orbR*.142,2*orbR);g.restore();
   const shine=g.createRadialGradient(-orbR*.3,orbY-orbR*.46,.025,0,orbY,orbR*1.05);
   shine.addColorStop(0,'rgba(255,255,255,.47)');shine.addColorStop(.46,'rgba(255,255,255,.035)');shine.addColorStop(1,'rgba(1,7,20,.44)');oval(g,0,orbY,orbR,orbR,shine);
  }
 }else{
  // Rival driver: a round helmet in the kart's colour with a dark visor band.
  const r=.33,hy=-.96;
  oval(g,0,hy,r,r,gradient(g,0,hy-r,0,hy+r,[[0,bright],[.45,body],[1,dark]]));
  g.save();g.beginPath();g.arc(0,hy,r,0,TAU);g.clip();
  g.fillStyle=tinted(body,'#ffffff',.65);g.fillRect(-r,hy-.05,2*r,.07);g.restore();
  oval(g,-r*.32,hy-r*.45,r*.28,r*.16,'rgba(255,255,255,.35)');
 }
 g.restore();
}
function chevrons(g,p,direction,theme){
 const s=p.s;
 if(s<1)return;
 const x=p.x,y=p.y-s*1.65,w=s*1.65,h=s*.73;
 rounded(g,x-w*.5,y-h/2,w,h,s*.06,'#152c3b');
 rounded(g,x-w*.46,y-h*.43,w*.92,h*.86,s*.05,theme.id==='metro'?'#483263':'#f4f5eb');
 for(let i=0;i<2;i++){
  const k=x+(i-.5)*w*.35;
  stroke(g,[[k-direction*w*.12,y-h*.28],[k+direction*w*.09,y],[k-direction*w*.12,y+h*.28]],theme.id==='metro'?'#8ff6ff':'#243e4e',s*.15);
 }
 stroke(g,[[x,y+h*.5],[x,p.y]],'#536b70',Math.max(1,s*.10));
}
function cityBuilding(g,p,dir,seed,theme){
 const s=p.s;if(s<.6)return;
 const x=p.x,y=p.y,h=s*(9+hash(seed+1)*17),w=s*(4+hash(seed+3)*6);
 const far=x+dir*w*.48,inset=dir*w*.15;
 const outer=dir>0?x+w:x-w;
 const front=gradient(g,x,y-h,outer,y,[[0,'#3c4065'],[.5,'#212c48'],[1,'#12192b']]);
 poly(g,[[x,y],[outer,y],[outer,y-h],[x,y-h]],front);
 poly(g,[[x,y],[x-inset,y-s*.2],[x-inset,y-h+s*.42],[x,y-h]],'#33435d');
 poly(g,[[x,y-h],[outer,y-h],[outer-inset,y-h-s*.52],[x-inset,y-h-s*.52]],'#4c4869');
 const edgeNeon=NEON[(seed>>>0)%NEON.length];glow(g,x,y-h*.5,s*3.2,edgeNeon,.10);
 stroke(g,[[x,y-h],[x,y]],edgeNeon,Math.max(1,s*.14));stroke(g,[[x,y-h],[outer,y-h]],edgeNeon,Math.max(1,s*.10));
 const nx=4,ny=Math.min(15,Math.round(h/(s*2.0)));
 if(s>2.8){
  for(let i=0;i<nx;i++)for(let j=1;j<=ny;j++){
   if(hash(seed*17+i*19+j)<.47)continue;
   const wv=hash(seed+i+j);g.fillStyle=wv>.84?'rgba(255,122,217,.85)':wv>.70?'rgba(255,210,122,.75)':'rgba(124,200,255,.7)';
   g.fillRect(Math.min(x,outer)+w*(.10+i*.22),y-h+j*h/(ny+1),w*.12,Math.max(1,h/(ny+1)*.24));
  }
 }
 if(hash(seed+70)>.45&&s>3){
  const bh=s*2.2,bw=w*.74;const bx=Math.min(x,outer)+w*.13,by=y-h*.48;
  rounded(g,bx,by,bw,bh,s*.08,'#17253c');
  stroke(g,[[bx,by+bh],[bx+bw,by+bh]],'#6df7e7',Math.max(1,s*.07));
  for(let i=0;i<3;i++)poly(g,[[bx+bw*(.19+i*.22),by+bh*.15],[bx+bw*(.27+i*.22),by+bh*.15],[bx+bw*(.19+i*.22),by+bh*.85],[bx+bw*(.11+i*.22),by+bh*.85]],i===1?'#69ebff':'#bb92ec');
 }
}
function blossom(g,p,seed){
 const s=p.s,x=p.x,y=p.y,h=s*5.2;
 stroke(g,[[x,y],[x+s*.2,y-h*.55],[x-s*.1,y-h*.8]],'#3b2430',Math.max(1,s*.28));
 glow(g,x,y-h*.8,s*3.6,'#ff7ad9',.18);
 // Layered blossom: darker underside, mid clusters, bright tips.
 const layers=[['#c9568f',0.10,1.0],['#ee86bf',-.10,.85],['#ffb3da',-.28,.66],['#ffe0f0',-.42,.40]];
 for(const [col,dy,sc] of layers)for(let i=0;i<10;i++){const a=hash(seed*9+i+sc*31)*TAU,r=s*(.4+hash(seed*5+i+sc*7)*1.5)*sc;oval(g,x+Math.cos(a)*r*1.35,y-h*(.82-dy*.5)+Math.sin(a)*r*.55,s*(.55+hash(seed+i)*.45)*sc,s*(.42+hash(seed+i*3)*.3)*sc,col);}
 if(s>3)for(let i=0;i<5;i++)oval(g,x+(hash(seed+i*17)-.5)*s*5,y-hash(seed+i*19)*h*.4,s*.08,s*.05,'#ffc4e4');
}
let rockImg=null,rockPattern=null,rockCtx=null;
function rockFill(g){
 if(!rockImg)rockImg=load('architecture.webp');
 if((!rockPattern||rockCtx!==g)&&imageReady(rockImg)){rockPattern=makePattern(g,rockImg,[0,0,380,330]);rockCtx=g;}
 return rockPattern;
}
function cliff(g,P,a,b,lat,H,seed){
 // A jagged rock face with a stone texture, side shading and a snowy top.
 const steps=6,pts=[];
 for(let i=0;i<=steps;i++){const z=a+(b-a)*i/steps,bump=Math.sin(i/steps*Math.PI),jag=(hash(seed*3+i)-.5)*H*.35;pts.push({base:P.at(z,lat,0),top:P.at(z,lat+Math.sign(lat)*1.6,Math.max(3,H*(.65+.35*bump)+jag))});}
 if(pts.some(q=>!q.base||!q.top))return;
 const face=[...pts.map(q=>[q.base.x,q.base.y]),...pts.slice().reverse().map(q=>[q.top.x,q.top.y])];
 const top=Math.min(...pts.map(q=>q.top.y)),bot=Math.max(...pts.map(q=>q.base.y));
 poly(g,face,'#8d877b');
 const pat=rockFill(g);
 if(pat){g.save();g.beginPath();g.moveTo(face[0][0],face[0][1]);for(const f of face)g.lineTo(f[0],f[1]);g.closePath();g.clip();
  const sc=Math.max(.15,pts[0].base.s/18);g.translate(pts[0].base.x,pts[0].base.y);g.scale(sc,sc);g.globalAlpha=.85;g.fillStyle=pat;g.fillRect(-4000,-4000,8000,8000);g.restore();}
 poly(g,face,gradient(g,0,top,0,bot,[[0,'rgba(255,250,240,.10)'],[.5,'rgba(40,36,30,.0)'],[1,'rgba(20,24,22,.45)']]));
 for(let i=0;i<steps;i++){const A=pts[i],B=pts[i+1];if(hash(seed+i*5)>.5)stroke(g,[[A.top.x,A.top.y],[(A.top.x+B.base.x)/2,(A.top.y*1.2+B.base.y*.8)/2],[(A.base.x+B.base.x)/2,(A.base.y+B.base.y)/2]],'rgba(45,40,34,.5)',Math.max(1,A.base.s*.10));}
 const cap=[...pts.map(q=>[q.top.x,q.top.y]),...pts.slice().reverse().map((q,i)=>[q.top.x,q.top.y+(q.base.y-q.top.y)*(.10+.08*hash(seed+i*9))])];
 poly(g,cap,'#f5f9fc');stroke(g,pts.map(q=>[q.top.x,q.top.y]),'#ffffff',Math.max(1,pts[0].base.s*.06));
}
function lamp(g,p,side,theme){
 const s=p.s;if(s<1.5)return;
 const h=s*5.1,x=p.x,y=p.y,end=x-side*s*1.2;
 stroke(g,[[x,y],[x,y-h],[end,y-h]],theme.pole,Math.max(1,s*.12));
 stroke(g,[[x,y-h*.97],[end,y-h*.97]],theme.rail,Math.max(.65,s*.045));
 rounded(g,end-s*.24,y-h-s*.13,s*.48,s*.20,s*.04,'#d9f6f9');
 if(theme.id==='metro')glow(g,end,y-h,s*1.8,'#70cafb',.35);
}
function arch(g,P,z,theme,gate,finish=false){
 // Guard against near-camera giant structures. A finish bridge is always
 // outside the racing corridor, with the marker on the road plane.
 const width=finish?2.10:Math.max(.22,num(gate?.width,.9));
 const lane=finish?0:num(gate?.lane);
 const l=P.at(z,(lane-width/2)*HALF),r=P.at(z,(lane+width/2)*HALF);
 const p=P.at(z,lane*HALF);
 if(!l||!r||!p||p.d<4||p.s<1)return;
 const height=finish?4.1:3.45,ls=P.at(z,(lane-width/2)*HALF,height),rs=P.at(z,(lane+width/2)*HALF,height);
 if(!ls||!rs)return;
 const s=p.s,c=finish?'#c4ff68':'#b9ff68';
 const post=Math.max(2.1,s*.12);
 g.save();
 g.globalAlpha=1;
 if(!finish){
  const a=P.at(z-7),b=P.at(z+.8);
  if(a&&b&&a.y>b.y){
   band(g,a,b,lane-width/2,lane+width/2,lane-width/2,lane+width/2,'#85ff6a32');
   strip(g,a,b,lane-width/2,lane-width/2+.045,'#c7ff8b');
   strip(g,a,b,lane+width/2-.045,lane+width/2,'#c7ff8b');
  }
 }
 stroke(g,[[l.x,l.y],[ls.x,ls.y],[rs.x,rs.y],[r.x,r.y]],'#102b32',Math.max(4,post*3.2));
 stroke(g,[[l.x,l.y],[ls.x,ls.y],[rs.x,rs.y],[r.x,r.y]],c,Math.max(1.3,post));
 if(s>3.5){
  const hw=Math.max(24,(r.x-l.x)*.86),y=ls.y-s*.06,hh=Math.max(12,s*(finish?.58:.55));
  rounded(g,(r.x+l.x)/2-hw/2,y-hh*.48,hw,hh,s*.045,'#173445');
  stroke(g,[[p.x-hw*.46,y+hh*.48],[p.x+hw*.46,y+hh*.48]],c,Math.max(1,post*.6));
  g.font='900 '+Math.max(10,Math.min(32,s*(finish?.28:.34)))+'px system-ui,sans-serif';g.fillStyle=finish?'#d9ff91':'#d0fff3';g.textAlign='center';g.textBaseline='middle';
  g.fillText(finish?'FINISH':'★ STAR',p.x,y);
  if(P.flagship&&!finish&&p.d<170&&p.d>5){
   const star=P.at(z,lane*HALF,2.1),rad=Math.max(5,Math.min(26,s*.55));
   if(star){const pts=[];for(let i=0;i<10;i++){const ang=-PI/2+i*PI/5,r=i%2?rad*.44:rad;pts.push([star.x+Math.cos(ang)*r,star.y+Math.sin(ang)*r])}
    poly(g,pts,'#ffdd75');stroke(g,[...pts,pts[0]],'#fff5c7',Math.max(1,rad*.07));}
  }
 }
 g.restore();
}
function pad(g,P,o,theme,kart){
 const z=num(o.distance,num(o.progress)),lane=num(o.lane),w=Math.max(.23,num(o.width,.60));
 const len=clamp(num(o.length,8),4,14);
 const a=P.at(z-len*.5),b=P.at(z+len*.5);
 if(!a||!b||a.y<=b.y)return;
 const left=lane-w*.5,right=lane+w*.5;
 const kind=kart?o.kind:'surge',tint=kind==='glide'?'#9260cc':kind==='fastlane'?'#c48b32':theme.id==='metro'?'#2d7394':'#238eaa';
 band(g,a,b,left,right,left,right,'#144463');
 band(g,a,b,left+.04,right-.04,left+.04,right-.04,tint);
 strip(g,a,b,left,left+.035,'#d5f9ff');strip(g,a,b,right-.035,right,'#d5f9ff');
 for(let i=0;i<4;i++){
  let y0=z-len*.42+i*len*.22,y1=y0+len*.065,y2=y0+len*.15;
  const pa=P.at(y0),pb=P.at(y1),pc=P.at(y2);
  if(!pa||!pb||!pc)continue;
  const lx=left+w*.14,rx=right-w*.14;
  poly(g,[[pa.x+lx*HALF*pa.s,pa.y],[pc.x+lane*HALF*pc.s,pc.y],[pa.x+rx*HALF*pa.s,pa.y],[pb.x+rx*HALF*pb.s,pb.y],[pc.x+lane*HALF*pc.s,pc.y-2],[pb.x+lx*HALF*pb.s,pb.y]],'#baffee');
 }
}
function finishLine(g,P,z){
 const a=P.at(z-.6),b=P.at(z+.6);if(!a||!b||a.y<=b.y)return;
 for(let i=0;i<10;i++)strip(g,a,b,-1+i*.2,-1+(i+1)*.2,i%2?'#f7f9f5':'#1d2d37');
}
// Coral Coast's physical landmarks share the same perspective as the
// road. Every arch opens around the playable corridor.
function crossSection(P,z,half=HALF+1.35,height=6.9){
 const p=(x,y)=>{const v=P.at(z,x,y);return v?[v.x,v.y]:null};
 return [p(-half,0),p(-half, height*.66),p(-half*.65,height),p(half*.65,height),p(half,height*.66),p(half,0)];
}
function tunnelSpan(g,P,a,b,seed){
 const A=crossSection(P,a),B=crossSection(P,b);if(A.some(x=>!x)||B.some(x=>!x))return;
 const colors=['#52665b','#66756a','#4f605e','#66756a','#52665b'];
 const scale=P.at(a)?.s||1;
 for(let i=0;i<5;i++){
  const face=[A[i],A[i+1],B[i+1],B[i]];
  const fill=scale>2?gradient(g,A[i][0],A[i][1],B[i+1][0],B[i+1][1],[[0,tinted(colors[i],'#172b35',.16)],[.3,tinted(colors[i],'#bca886',.12)],[1,tinted(colors[i],'#172b35',.52)]]):tinted(colors[i],'#172b35',.25);
  poly(g,face,fill);
  if(scale>2.8&&(i===0||i===4)){
   for(const t of [.24,.49,.74]){
    stroke(g,[[lerp(A[i][0],A[i+1][0],t),lerp(A[i][1],A[i+1][1],t)],[lerp(B[i][0],B[i+1][0],t),lerp(B[i][1],B[i+1][1],t)]],fade('#172b35',.36),Math.max(.7,scale*.055));
   }
  }
 }
 stroke(g,A,'#263d40',Math.max(2,(P.at(a)?.s||1)*.25));
 // Amber safety lights stay attached to the tunnel wall.
 for(const side of [-1,1]){
  const p=P.at(a,side*(HALF+.93),4.5);if(p&&p.s>1.4){if(p.s>3)glow(g,p.x,p.y,p.s*1.4,'#ffd890',.18);rounded(g,p.x-p.s*.20,p.y-p.s*.095,p.s*.40,p.s*.19,p.s*.04,'#ffe9a5');}
 }
}
function gateway(g,P,z,title,kind='temple'){
 const A=crossSection(P,z,HALF+1.2,kind==='bridge'?8.6:7.3),p=P.at(z,0,kind==='bridge'?8.7:7.4);
 if(A.some(x=>!x)||!p||p.s<1)return;
 const s=p.s,stone=kind==='bridge'?'#d1e8e2':'#beac80',shade=kind==='bridge'?'#385e69':'#455c56';
 stroke(g,A,shade,Math.max(3,s*.76));stroke(g,A,stone,Math.max(1.5,s*.35));
 if(s>2.8){const W=Math.min(P.w*.55,Math.max(55,s*8.9)),H=Math.max(13,s*.74);rounded(g,p.x-W/2,p.y-H*.7,W,H,H*.15,'#12363d');g.textAlign='center';g.textBaseline='middle';g.font='900 '+Math.max(9,Math.min(23,s*.36))+'px system-ui';g.fillStyle='#e8fff7';g.fillText(title,p.x,p.y-H*.19);}
}
function bridgePylon(g,P,z){
 const p=P.at(z,0,8.6),l=P.at(z,-HALF-1.6),r=P.at(z,HALF+1.6);
 const lt=P.at(z,-HALF-1.6,9.5),rt=P.at(z,HALF+1.6,9.5);
 if(!p||!l||!r||!lt||!rt)return;
 const s=p.s;stroke(g,[[l.x,l.y],[lt.x,lt.y],[rt.x,rt.y],[r.x,r.y]],'#315d65',Math.max(3,s*.7));
 stroke(g,[[l.x,l.y],[lt.x,lt.y],[rt.x,rt.y],[r.x,r.y]],'#e7ebcf',Math.max(1,s*.30));
 for(const side of [-1,1]){
  const base=P.at(z+38,side*(HALF+1.35),1.1),top=side<0?lt:rt;
  if(base)stroke(g,[[top.x,top.y],[base.x,base.y]],'#b4ded5',Math.max(1,s*.055));
 }
}
function waterfall(g,P,z,time){
 const p=P.at(z,HALF+6.8),top=P.at(z,HALF+7.3,15.5);if(!p||!top||p.s<1.4)return;
 const s=p.s,x=p.x,y=p.y,H=y-top.y,W=s*6.9;
 const cliff=[[x-W*1.2,y],[x-W*.85,top.y+H*.10],[x+W*.27,top.y-H*.06],[x+W*1.5,top.y+H*.15],[x+W*1.8,y]];
 poly(g,cliff,gradient(g,x-W,y,x+W,top.y,[[0,'#304e47'],[.5,'#748b6b'],[1,'#acb49a']]));
 poly(g,[[x-W*1.2,y],[x-W*.85,top.y+H*.10],[x-W*.30,top.y+H*.25],[x-W*.52,y]],'#3d5d52');
 poly(g,[[x+W*.32,top.y],[x+W*1.5,top.y+H*.15],[x+W*.98,y],[x+W*.47,y]],'#496b59');
 poly(g,[[x-W*.55,top.y],[x+W*.34,top.y],[x+W*.48,y],[x-W*.46,y]],gradient(g,x-W*.5,top.y,x+W*.5,y,[[0,'#d7f7f2'],[.4,'#66bdc8'],[.75,'#a8e5e5'],[1,'#effffd']]));
 for(let i=0;i<12;i++){const q=(i-5.5)/12,f=fract(time*.65+i*.233);stroke(g,[[x+q*W,top.y+f*H],[x+q*W+W*.07,top.y+Math.min(1,f+.28)*H]],fade('#efffff',.35+hash(i*13)*.36),Math.max(.7,W*.026));}
 oval(g,x,y,W*.72,Math.max(2,s*.62),fade('#d9ffff',.56));
 if(s>3){for(let i=0;i<4;i++){const a=(hash(i*41+z)-.5)*W,u=fract(time*.34+i*.21);glow(g,x+a,y-u*s*1.8,W*(.23+u*.17),'#d6ffff',.17*(1-u));}}

}
function scenery(g,P,theme,atlas,state){
 const z0=P.cameraZ+3,z1=P.cameraZ+LOOK-10;
 let scenery=[];
 const object=(d,fn)=>{if(d>z0&&d<z1)scenery.push({d,draw:fn});};
 const flagship=P.flagship,sectionAt=z=>flagship?state.track.sections.find(q=>z>=q.from&&z<q.to)?.id:'';
 const spacing=theme.id==='metro'?22:flagship?25:16;
 for(let k=Math.floor(z0/spacing)-1;k<=Math.ceil(z1/spacing);k++){
  if(k<0)continue;
  const base=k*spacing;
  for(let side of [-1,1]){
   const seed=k*31+side*19+theme.id.charCodeAt(0);
   const z=base+hash(seed)*spacing*.88;if(flagship&&['bridge','temple','temple2'].includes(sectionAt(z)))continue;
   const p=P.at(z,side*(HALF+3.6+hash(seed+2)*4.3));
   if(!p||p.x<-p.s*10||p.x>P.w+p.s*10)continue;
   if(theme.id==='metro'){
    // Receding storefronts and high-rise walls rather than floating billboards.
    if(p.d>8)object(z,()=>cityBuilding(g,p,side,seed,theme));
   }else{
    const key=theme.id==='coast'?'palm':hash(seed+5)>.87?'hardwood':'pine';
    const hh=theme.id==='coast'?4.8+hash(seed+8)*3.7:6.4+hash(seed+8)*5.8;
    if(theme.id!=='coast'||side>0||hash(seed+13)>.38)object(z,()=>{
     const hhpx=p.s*hh;g.globalAlpha=1-clamp((p.d-130)/460,0,.57);
     if(p.d<85)oval(g,p.x+p.s*.24,p.y,hhpx*.23,hhpx*.045,'rgba(21,46,46,.18)');
     if(!sprite(g,atlas,key,p.x,p.y,hhpx,hash(seed)>.5))plantFallback(g,key,p.x,p.y,hhpx);
     g.globalAlpha=1;
    });
    const d=z+6.5,q=P.at(d,side*(HALF+1.7+hash(seed+6)*1.7));
    if(q&&q.x>-q.s*3&&q.x<P.w+q.s*3)object(d,()=>{
     const key=theme.id==='coast'?'grass':hash(seed+33)>.5?'flowers':'bush',hh=.78+hash(seed+40)*.65;
     if(!sprite(g,atlas,key,q.x,q.y,q.s*hh,hash(seed+18)>.5))plantFallback(g,key,q.x,q.y,q.s*hh);
    });
   }
  }
 }
 if(theme.id==='metro'){
  // Cherry blossom trees glowing pink along the neon road.
  for(let k=Math.max(0,Math.floor(z0/19));k<=Math.ceil(z1/19);k++){
   const side=k%2?1:-1,z=k*19+hash(k*13)*6,p=P.at(z,side*(HALF+2.6));
   if(!p||p.s<.5||p.x<-p.s*8||p.x>P.w+p.s*8)continue;
   object(z,()=>blossom(g,p,k));
  }
 }
 if(theme.id==='alpine'){
  // Rock cliffs rise beside the road, with snow on top, and a deeper pine forest.
  for(let k=Math.max(0,Math.floor(z0/46));k<=Math.ceil(z1/46);k++){
   if(hash(k*7+3)<.42)continue;
   const side=hash(k*11)>.5?1:-1,a=k*46+4,b=a+26+hash(k*5)*12,lat=side*(HALF+3.4),H=9+hash(k*3)*9;
   if(a<z0||a>z1)continue;
   object(a,()=>cliff(g,P,a,b,lat,H,k));
  }
  for(let k=Math.max(0,Math.floor(z0/7));k<=Math.ceil(z1/7);k++){
   for(const side of [-1,1,-2,2]){
    const far=Math.abs(side)>1,sd=Math.sign(side),seed=k*53+side*7,z=k*7+hash(seed)*6,p=P.at(z,sd*(HALF+(far?20:10)+hash(seed+1)*(far?24:9)));
    if(!p||p.s<.25||p.x<-p.s*12||p.x>P.w+p.s*12)continue;
    object(z,()=>{const hh=p.s*(8+hash(seed+2)*6);g.globalAlpha=1-clamp((p.d-120)/420,0,.6);
     if(!sprite(g,atlas,'pine',p.x,p.y,hh,hash(seed)>.5))plantFallback(g,'pine',p.x,p.y,hh);g.globalAlpha=1;});
   }
  }
 }
 const lampSpacing=theme.id==='metro'?26:76;
 for(let z=Math.max(0,Math.ceil(z0/lampSpacing)*lampSpacing);z<z1;z+=lampSpacing){
  for(const side of [-1,1]){
   if(flagship&&['temple','temple2'].includes(sectionAt(z)))continue;
   if(theme.id==='coast'&&side<0&&!['bridge'].includes(sectionAt(z)))continue;
   const p=P.at(z,side*(HALF+1.18));
   if(p&&p.x>-p.s*3&&p.x<P.w+p.s*3)object(z,()=>lamp(g,p,side,theme));
  }
 }
 if(flagship){
  for(const section of state.track.sections){
   if(section.from>15&&section.from<state.track.length-80)object(section.from,()=>gateway(g,P,section.from,section.name.toUpperCase(),section.id==='bridge'?'bridge':'temple'));
   if(['temple','temple2'].includes(section.id)){
    let cursor=Math.max(section.from,z0+.05);
    if(cursor<section.to&&cursor<z1){
     const end=Math.min(section.to,Math.max(cursor+.2,Math.ceil(cursor/12)*12));
     object(cursor,()=>tunnelSpan(g,P,cursor,end,Math.round(cursor/12)));
     for(let a=end;a<section.to-.1&&a<z1;a+=12){const b=Math.min(section.to,a+12);object(a,()=>tunnelSpan(g,P,a,b,Math.round(a/12)));}
    }
   }
  }
  for(const z of [137,240])object(z,()=>bridgePylon(g,P,z));
  for(const z of [515,610])object(z,()=>waterfall(g,P,z,state.time));
 }
 // Arrow signs at actual significant turns; road curve data decides orientation.
 for(let z=Math.max(0,Math.ceil(z0/42)*42);z<z1;z+=42){
  const c=curveAt(state.track,z+30);
  if(Math.abs(c)<.30)continue;
  const direction=c>0?1:-1, p=P.at(z,-direction*(HALF+1.8));
  if(p&&p.x>-p.s*2&&p.x<P.w+p.s*2)object(z,()=>chevrons(g,p,direction,theme));
 }
 for(const gate of state.track?.gates||[]){
  const z=num(gate.distance,num(gate.progress));
  if(z>state.progress-3&&!gate.used&&!gate.passed&&!state.visited?.includes(gate.id))object(z,()=>arch(g,P,z,theme,gate));
 }
 const finish=num(state.track?.length,num(state.distance,0));
 if(finish>0)object(finish,()=>arch(g,P,finish,theme,null,true));
 for(const other of state.opponents||state.rivals||[]){
  const z=num(other.progress,num(other.distance));
  const r=P.at(z,clamp(num(other.lane,num(other.x)),-1.6,1.6)*HALF);
  if(!r||r.d<3.1||r.d>z1-P.cameraZ)continue;
  object(z,()=>{
   if(other.ghost){g.save();g.globalAlpha=.57;}
   racer(g,r.x,r.y,r.s,other.color||'#ec9c5d',theme,{steer:other.steer||0,time:state.time,speed:other.speed||state.speed,boost:other.boost||0,flagship});

   if(other.ghost){g.restore();if(r.s>6){g.save();g.font='800 '+Math.max(11,Math.min(20,r.s*.18))+'px system-ui';g.textAlign='center';g.textBaseline='middle';g.fillStyle='#b6ffff';g.strokeStyle='#061d29';g.lineWidth=3;g.strokeText('PB GHOST',r.x,r.y-r.s*1.3);g.fillText('PB GHOST',r.x,r.y-r.s*1.3);g.restore()}}

  });
 }
 // Painted brake zones: bold stripes across the road before every bump and
 // sharp turn, so a child sees where to lean back before Ryan says it.
 for(const zone of state.zones||[]){
  const edge=HALF*.96;
  for(let i=0;i<6;i++){
   const z0=zone.distance-56+i*8,z1=z0+1.8;
   const near=P.at(z0,0);if(!near||near.d<1.5||near.d>LOOK)continue;
   object(z1+.01,()=>{
    const pts=[P.at(z0,-edge,.02),P.at(z0,edge,.02),P.at(z1,edge,.02),P.at(z1,-edge,.02)];
    if(pts.some(v=>!v))return;
    g.save();g.globalAlpha=.88;poly(g,pts.map(v=>[v.x,v.y]),i%2?'#f3f1e8':'#e5483d');g.restore();
   });
  }
 }
 // Raised, high-contrast road humps. Warning boards have a silhouette
 // that a child can recognize before reading the two-word road sign.
 for(const b of state.brakes||[]){
  const z=b.distance;
  for(const [offset,side] of [[115,-1],[42,1]]){
   const at=z-offset,warning=P.at(at,side*(HALF+1.4));
   if(!warning||warning.d<3||warning.d>LOOK)continue;
   object(at,()=>{
    const p=warning,s=p.s;if(s<1.3)return;
    stroke(g,[[p.x,p.y],[p.x,p.y-s*2.30]],'#788d94',Math.max(1,s*.085));
    const cy=p.y-s*2.18,hw=s*.88,hh=s*.85;
    const diamond=[[p.x,cy-hh],[p.x+hw,cy],[p.x,cy+hh],[p.x-hw,cy]];
    poly(g,diamond,'#ffd650');g.save();g.lineJoin='round';stroke(g,[...diamond,diamond[0]],'#1a2027',Math.max(1,s*.065));g.restore();
    const y=cy+s*.20;stroke(g,[[p.x-s*.52,y],[p.x-s*.33,y],[p.x-s*.15,y-s*.29],[p.x+s*.15,y-s*.29],[p.x+s*.33,y],[p.x+s*.52,y]],'#1a2027',Math.max(1,s*.11));
    if(s>8){const top=cy+hh+s*.06;g.fillStyle='#ffd650';g.fillRect(p.x-s*.95,top,s*1.9,s*.56);g.strokeStyle='#1a2027';g.lineWidth=Math.max(1,s*.045);g.strokeRect(p.x-s*.95,top,s*1.9,s*.56);
     g.font='900 '+Math.max(7,s*.27)+'px system-ui';g.fillStyle='#16212b';g.textAlign='center';g.textBaseline='middle';g.fillText('SPEED BUMP',p.x,top+s*.28,s*1.75);}
   });
  }
  const p=P.at(z,0);if(!p||p.d<3||p.d>LOOK)continue;
  object(z,()=>{
   const bands=13,edge=HALF*.985;
   // True projected height, rounded shoulders and a raised central crest.
   const profile=[[-2.3,0],[-1.05,.25],[.95,.25],[2.2,0]];
   for(let j=profile.length-2;j>=0;j--){
    for(let i=0;i<bands;i++){
     const x0=-edge+i*2*edge/bands,x1=-edge+(i+1)*2*edge/bands;
     const [d0,h0]=profile[j],[d1,h1]=profile[j+1];
     const pts=[P.at(z+d0,x0,h0),P.at(z+d0,x1,h0),P.at(z+d1,x1,h1),P.at(z+d1,x0,h1)];
     if(pts.some(v=>!v))continue;
     const yellow=i%2===0,fills=yellow?['#d8a428','#ffe05a','#efb832']:['#23242a','#34383d','#171b23'];
     poly(g,pts.map(v=>[v.x,v.y]),fills[j]);
    }
   }
   const l=P.at(z-.98,-edge,.25),r=P.at(z-.98,edge,.25);
   if(l&&r)stroke(g,[[l.x,l.y],[r.x,r.y]],'#f8db80',Math.max(.7,p.s*.018));
  });
 }
 // Optional obstacle objects; ensure those supplied by physics have the same
 // projected coordinates as cars, gates and the road.
 for(const o of state.obstacles||[]){
  const z=num(o.distance,num(o.progress)),p=P.at(z,clamp(num(o.lane,num(o.x)),-1.5,1.5)*HALF);
  if(!p)continue;
  object(z,()=>{
   const s=p.s;
   oval(g,p.x,p.y,s*.45,s*.09,'rgba(0,0,0,.35)');
   poly(g,[[p.x-s*.31,p.y],[p.x+s*.31,p.y],[p.x+s*.10,p.y-s*.8],[p.x-s*.10,p.y-s*.8]],'#ec7c42');
   stroke(g,[[p.x-s*.19,p.y-s*.40],[p.x+s*.19,p.y-s*.40]],'#fff8dd',s*.13);
  });
 }
 return scenery.sort((a,b)=>b.d-a.d);
}
class Scene {
 constructor(canvas){
  this.canvas=canvas;this.ctx=canvas.getContext?.('2d',{alpha:false,desynchronized:true})||null;
  this.width=0;this.height=0;this.viewW=0;this.viewH=0;
  this.backdrops={};this.atlas=load('vegetation.webp');this.groundAtlas=load('ground.webp');this.patterns={};
  this.destroyed=false;this.cameraLane=null;this.course=null;this.metroCache=null;this.grain=null;this.dimDirty=true;this.lastLive=null;this.lastTime=null;this.lastRenderTime=null;this.lastPhase=null;this.cameraLook=0;this.cameraBoost=0;this.cameraMotion=0;this.visualSteer=0;this.renderQuality=1;this.flagship=false;this.frameAvg=0;this.intervalAvg=0;this.qualityAt=0;this.assetStamp='';this.vignette=null;
  this.reduced=!!root.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  this._onResize=()=>{this.dimDirty=true;};
  if(typeof ResizeObserver==='function'){
   this.observer=new ResizeObserver(this._onResize);this.observer.observe(canvas);
  }
 }
 preload(){
  // Decode the two panorama images and shared textures while the player is
  // choosing a course, not during the first timed frame.
  for(const id of ['coast','alpine'])if(!this.backdrops[id])this.backdrops[id]=load(THEMES[id].backdrop);
  for(const img of [this.atlas,this.groundAtlas,...Object.values(this.backdrops)])try{img?.decode?.()?.catch?.(()=>{})}catch{}
 }
 warm(course,frames=[]){
  // Load and decode every image this course draws, build its textures and
  // caches, then draw a few frames along the track. The race's first frames
  // then find everything ready instead of loading or building it mid-race.
  const theme=THEMES[course]||THEMES.coast;
  if(theme.backdrop&&!this.backdrops[theme.id])this.backdrops[theme.id]=load(theme.backdrop);
  if(theme.id==='coast'&&!this.backdrops.coast)this.backdrops.coast=load(THEMES.coast.backdrop);
  const images=[this.atlas,this.groundAtlas,this.backdrops[theme.id]];
  if(theme.id==='alpine'){if(!rockImg)rockImg=load('architecture.webp');images.push(rockImg)}
  const settle=img=>!img||imageReady(img)?Promise.resolve():typeof img.decode==='function'?img.decode().catch(()=>{}):new Promise(done=>{img.addEventListener?.('load',done,{once:true});img.addEventListener?.('error',done,{once:true})});
  return Promise.all(images.map(settle)).then(()=>{
   if(this.destroyed||!this.ctx)return false;
   this.textures(theme);if(theme.id==='alpine')rockFill(this.ctx);
   // Camera smoothing and the resolution budget belong to the real race.
   const keep=['cameraLane','lastTime','lastRenderTime','lastPhase','cameraLook','cameraBoost','cameraMotion','visualSteer','frameAvg','intervalAvg','qualityAt','renderQuality','lastLive'].map(k=>[k,this[k]]);
   // One frame per turn of the event loop keeps the loading screen smooth.
   const pause=()=>new Promise(done=>setTimeout(done,0));
   return frames.reduce((chain,f)=>chain.then(()=>{if(!this.destroyed&&this.ctx){try{this.render(f)}catch{}}return pause()}),Promise.resolve()).then(()=>{
    for(const [k,v] of keep)this[k]=v;
    return images.every(img=>!img||imageReady(img));
   });
  });
 }
 assetsReady(){return [this.atlas,this.groundAtlas,...Object.values(this.backdrops),rockImg].map(img=>imageReady(img)?1:0).join('')}
 needsRedraw(){return this.dimDirty||this.assetStamp!==this.assetsReady()}
 resize(){
  if(this.observer&&!this.dimDirty&&this.width&&this.height)return true;
  const rect=this.canvas.getBoundingClientRect?.();
  const w=Math.max(1,Math.round(rect?.width||this.canvas.clientWidth||this.canvas.width||1280));
  const h=Math.max(1,Math.round(rect?.height||this.canvas.clientHeight||this.canvas.height||720));
  if(w<2||h<2)return false;
  const dpr=clamp(num(root.devicePixelRatio,1),.8,1.55),ratio=Math.min(dpr,1600/w,1050/h)*this.renderQuality;
  const bw=Math.max(2,Math.round(w*ratio)),bh=Math.max(2,Math.round(h*ratio));
  if(this.width!==bw||this.height!==bh||this.viewW!==w||this.viewH!==h){
   this.canvas.width=bw;this.canvas.height=bh;this.width=bw;this.height=bh;this.viewW=w;this.viewH=h;this.vignette=null;
  }
  this.ctx.setTransform(bw/w,0,0,bh/h,0,0);this.dimDirty=false;return true;
 }
 background(theme,P,time){
  const g=this.ctx,{h,w,horizon}=P;
  if(theme.id==='metro'){
   // Static city illustration is cached and translated for inexpensive parallax.
   // No tower/window geometry is rebuilt on the hot path.
   if(typeof document!=='undefined'){
    const cw=Math.max(200,Math.round(Math.min(1280,w*1.18))),ch=Math.max(100,Math.round(cw*h/(w*1.18)));
    if(!this.metroCache||this.metroCache.width!==cw||this.metroCache.height!==ch){
     const canvas=document.createElement('canvas');canvas.width=cw;canvas.height=ch;
     const c=canvas.getContext('2d',{alpha:false});
     if(c){metroSkyline(c,cw,ch,ch*.34,0,0);metroTube(c,cw,ch,ch*.34,0);this.metroCache=canvas;}
    }
    if(this.metroCache){
     const expanded=w*1.18,shift=-P.curve*w*.044,dy=horizon-h*.34;
     g.fillStyle=theme.sky;g.fillRect(0,0,w,h);g.drawImage(this.metroCache,(w-expanded)*.5+shift,dy,expanded,h);return;
    }
   }
   metroSkyline(g,w,h,horizon,P.curve,time);metroTube(g,w,h,horizon,P.curve);return;
  }
  const sky=gradient(g,0,0,0,h*.73,[[0,tinted(theme.sky,'#102b49',.13)],[.30,theme.sky],[.72,theme.fog],[1,theme.farGround]]);
  g.fillStyle=sky;g.fillRect(0,0,w,h);
  if(!this.backdrops[theme.id])this.backdrops[theme.id]=load(theme.backdrop);
  const img=this.backdrops[theme.id];
  if(imageReady(img)){
   // Alpine zooms into the painted range so the snowy peaks tower over the road.
   const alp=theme.id==='alpine',dw=w*(alp?3.0:1.16),dh=Math.max(h*.93,dw*img.naturalHeight/img.naturalWidth),
    dx=(alp?w*.5-dw*.62:(w-dw)*.5)-P.curve*w*.042+Math.sin(time*.035)*w*.008,dy=horizon-dh*(theme.id==='coast'?.57:alp?.605:.64);
   g.drawImage(img,dx,dy,dw,dh);
   // Roadside foreground blends with the existing artwork's far atmosphere.
   const mist=gradient(g,0,horizon-h*.11,0,horizon+h*.19,[[0,fade(theme.fog,0)],[.38,fade(theme.fog,.13)],[.70,fade(theme.fog,.28)],[1,fade(theme.fog,0)] ]);
   g.fillStyle=mist;g.fillRect(0,horizon-h*.11,w,h*.30);
  }else{
   drawRidge(g,w,horizon-h*.04,theme.fog,39,'#96b7c6',h*.31);
   drawRidge(g,w,horizon,theme.fog,11,'#6495a0',h*.23);
   drawRidge(g,w,horizon+6,theme.fog,71,theme.id==='coast'?'#397c77':'#54816c',h*.15);
  }
  glow(g,w*.12,h*.09,h*.55,theme.light,.20);
 }
 textures(theme){
  const g=this.ctx,img=this.groundAtlas,k=theme.id;
  if(!this.patterns[k])this.patterns[k]={};
  const textures=this.patterns[k];
  if(imageReady(img)&&!textures.grass){
   textures.grass=makePattern(g,img,[16,16,470,470]);
   textures.sand=makePattern(g,img,[16,527,470,470]);
   textures.road=makePattern(g,img,[16,527,470,470],{tone:'asphalt'});
  }
  const bg=this.backdrops.coast;
  if(k==='coast'&&!textures.water&&imageReady(bg)){
   const W=bg.naturalWidth,H=bg.naturalHeight;
   textures.water=makePattern(g,bg,[W*.39,H*.80,W*.30,H*.15]);
  }
  return textures;
 }
 road(theme,P,state){
  const g=this.ctx,{w,h,road}=P,tex=this.textures(theme);
  if(road.length<2)return;
  // The banked road's projected edges no longer share the horizontal terrain
  // bands. Paint all the landscape first, then the pavement and its markings.
  // This keeps grass, tunnel floor and shoreline behind the racing surface.
  if(P.flagship){
   for(let i=road.length-2;i>=0;i--){
    const a=road[i],b=road[i+1];if(!a||!b||a.y<=b.y||b.y>h+100||a.y<-100)continue;
    const z=(a.z+b.z)*.5,section=state.track.sections.find(q=>z>=q.from&&z<q.to)?.id,
     tunnel=['temple','temple2'].includes(section),bridge=section==='bridge',
     fog=Math.pow(clamp(a.d/LOOK,0,1),.92)*.84,
     fadeNear=clamp((315-a.d)/235,0,1),alpha=fadeNear*fadeNear*(3-2*fadeNear),
     shore=clamp(Math.min(z-85,315-z)/30,0,1),
     coastLand=mix(theme.land[0],theme.land[1],Math.sin(z*.035)*.5+.5),
     land=tunnel?'#263f40':paint(mix(mix(coastLand,'#1499a7',shore),theme.farGround,fog));
    g.globalAlpha=alpha;
    // Ground on both sides uses the same bank at the road edge. The outer
    // edges relax to a level field; overlaps are covered only by pavement.
    const ground=(side,color)=>poly(g,[[side<0?-w*.5:w*1.5,bankY(a,side*1.5)+2],[a.x, a.y+2],[b.x,b.y-2],[side<0?-w*.5:w*1.5,bankY(b,side*1.5)-2]],color);
    ground(-1,tunnel?land:tinted(theme.water[Math.floor(z/8)&1],theme.fog,fog*.86));
    ground(1,land);g.globalAlpha=1;
    if(!tunnel&&shore<.95&&a.d<82&&planeTexture(g,tex.grass,a,b,.58*(1-shore)*clamp((82-a.d)/55,0,1),4.5)){ground(1,tex.grass);g.globalAlpha=1;}
    if(!tunnel&&a.d<95&&planeTexture(g,tex.water,a,b,.55*clamp((95-a.d)/65,0,1),8.5)){ground(-1,tex.water);if(shore>.05){g.globalAlpha*=shore;ground(1,tex.water)}g.globalAlpha=1;}
   }
  }
  for(let i=road.length-2;i>=0;i--){
   const a=road[i],b=road[i+1];if(!a||!b||a.y<=b.y||b.y>h+10||a.y<-3)continue;
   const z=(a.z+b.z)*.5,section=P.flagship?state.track.sections.find(q=>z>=q.from&&z<q.to)?.id:'',inTunnel=['temple','temple2'].includes(section),bridge=section==='bridge',alternation=(Math.floor(z/8)&1),fog=Math.pow(clamp(a.d/LOOK,0,1),1.05)*.85;
   const nearYL=Math.max(-100,a.y),farYL=Math.max(-100,b.y);
   // Ground plane fills both sides of road, obeying hill occlusion.
   // Fade the world floor into the actual landscape at the horizon,
   // rather than cutting a horizontal opaque strip across the panorama.
   const horizonFade=clamp((LOOK-a.d)/300,0,1),horizonAlpha=horizonFade*horizonFade*(3-2*horizonFade), terrainBlend=Math.sin(z*.035)*.5+.5;
   const terrain=inTunnel?'#263f40':bridge?tinted('#1499a7',theme.fog,fog):paint(mix(mix(theme.land[0],theme.land[1],terrainBlend),theme.farGround,fog));
   if(!P.flagship){g.globalAlpha=horizonAlpha;g.fillStyle=terrain;g.fillRect(0,farYL,w,nearYL-farYL+1.6);g.globalAlpha=1;}
   if(!P.flagship&&theme.id!=='metro'&&!inTunnel&&!bridge&&a.d<(P.flagship?82:116)&&planeTexture(g,tex.grass,a,b,.58*clamp((116-a.d)/65,0,1),4.5)){
    g.fillStyle=tex.grass;g.fillRect(0,farYL,w,nearYL-farYL+1.0);g.globalAlpha=1;
   }
   // Curve stable shoulder and grass verge, with an ocean edge on Coral Coast.
   if(theme.id==='coast'&&!inTunnel){
    if(!P.flagship){g.globalAlpha=horizonAlpha;band(g,a,b,-1000,-1.58,-1000,-1.58,tinted(theme.water[alternation],theme.fog,fog*.86));g.globalAlpha=1;}
    if(!P.flagship&&a.d<156&&planeTexture(g,tex.water,a,b,.55*clamp((156-a.d)/100,0,1),8.5)){
     strip(g,a,b,-1000,-1.58,tex.water);g.globalAlpha=1;
    }
    // Wave foam follows the projected shoreline. Small broken glints are
    // attached to world distance, so they travel with the coast.
    const nearWave=-1.60-Math.sin(a.z*.13+(state.time||0)*1.1)*.045,
      farWave=-1.60-Math.sin(b.z*.13+(state.time||0)*1.1)*.045;
    g.globalAlpha=horizonAlpha*.62;
    band(g,a,b,nearWave-.026,nearWave+.016,farWave-.026,farWave+.016,'#c3f8ed');
    band(g,a,b,nearWave-.080,nearWave-.070,farWave-.080,farWave-.070,'#78cec9');
    g.globalAlpha=horizonAlpha;
    strip(g,a,b,-1.58,-1.14,tinted(theme.bank[alternation],theme.fog,fog));
    g.globalAlpha=1;
    if(a.s>2&&alternation===0&&(!P.flagship||Math.abs(a.bank)<.015)){
     const seed=Math.floor(z/4),p=a.x-(1.74+hash(seed)*2.1)*a.s*HALF;
     const length=Math.max(2,a.s*(.9+hash(seed+7)*1.8));
     stroke(g,[[p,a.y-.3],[p+length,a.y+.25]],fade('#d4fff5',.26*(1-fog)),Math.max(.65,a.s*.034));
     if(a.s>6)stroke(g,[[p-length*.26,a.y-(a.y-b.y)*.6],[p+length*.18,a.y-(a.y-b.y)*.6]],fade('#b9eef1',.18),Math.max(.55,a.s*.012));
    }
   }else{
    g.globalAlpha=horizonAlpha;strip(g,a,b,-1.54,-1.13,tinted(theme.bank[alternation],theme.fog,fog));g.globalAlpha=1;
   }
   g.globalAlpha=horizonAlpha;strip(g,a,b,1.13,1.54,tinted(theme.bank[1-alternation],theme.fog,fog));g.globalAlpha=1;
   if(!bridge&&!inTunnel&&a.d<(P.flagship?60:90)&&planeTexture(g,tex.sand,a,b,.32*clamp((90-a.d)/48,0,1),4.0)){
    strip(g,a,b,1.13,1.54,tex.sand);strip(g,a,b,-1.54,-1.14,tex.sand);g.globalAlpha=1;
   }
   // Shoulder shadow and bevel give pavement a physical thickness.
   strip(g,a,b,-1.18,1.18,tinted(theme.shoulder,theme.fog,fog));
   if(a.s>3.2){
    strip(g,a,b,-1.10,1.10,tinted('#293641',theme.fog,fog));
    strip(g,a,b,-1.165,-1.12,fade('#e2e5d2',.22*(1-fog)));
    strip(g,a,b,1.12,1.165,fade('#141d26',.28*(1-fog)));
   }
   strip(g,a,b,-1,1,inTunnel?paint(mix(mix('#273b42','#796e50',.08+.12*Math.pow(Math.cos(z*Math.PI/12),2)),theme.fog,fog)):tinted(theme.asphalt[alternation],theme.fog,fog));
   if(a.d<(P.flagship?48:75)&&planeTexture(g,tex.road,a,b,.24*clamp((75-a.d)/45,0,1),3.2)){
    strip(g,a,b,-.94,.94,tex.road);g.globalAlpha=1;
   }
   if(a.s<2.7){
    if(alternation===0)strip(g,a,b,-.015,.015,tinted(theme.edge,theme.fog,fog));
    continue;
   }
   strip(g,a,b,-1,-.94,tinted(theme.curb[alternation],theme.fog,fog));
   strip(g,a,b,.94,1,tinted(theme.curb[alternation],theme.fog,fog));
   strip(g,a,b,-.925,-.91,tinted(theme.edge,theme.fog,fog));
   strip(g,a,b,.91,.925,tinted(theme.edge,theme.fog,fog));
   // Subtle tire-worn strips under lane wheels and road sheen at night.
   if(a.s>4&&!inTunnel){
    const shadow=.045+.07*Math.pow(.5+.5*Math.sin(z*.15),3);
    strip(g,a,b,-.91,.91,fade(theme.id==='metro'?'#487cbe':'#1f3540',shadow*(1-fog)));
   }
   if(theme.id==='metro'&&!inTunnel){
    // Wet road: soft neon reflections from the towers and signs.
    const n=Math.floor(z/8),c=NEON[((n%NEON.length)+NEON.length)%NEON.length],k=hash(n*7);
    if(k>.35){const l=-.85+hash(n*3)*1.7;strip(g,a,b,l-.05-k*.06,l+.05+k*.06,fade(c,(.10+.10*k)*(1-fog)));}
   }
   if(a.s>5)for(const lane of [-.62,0,.62]){
    strip(g,a,b,lane-.12,lane+.12,tinted(theme.id==='metro'?'#263044':'#46535b',theme.fog,fog*.95));
    if(a.s>10){
     strip(g,a,b,lane-.215,lane-.193,fade(theme.id==='metro'?'#526181':'#18252d',.11*(1-fog)));
     strip(g,a,b,lane+.193,lane+.215,fade(theme.id==='metro'?'#526181':'#18252d',.11*(1-fog)));
    }
   }
   if(P.flagship&&a.d<118&&!inTunnel&&Math.abs(curveAt(state.track,z+18))>.30&&Math.floor(z/6)%2===0){
    const laneA=curveAt(state.track,a.z+18)*.56,laneB=curveAt(state.track,b.z+18)*.56;
    band(g,a,b,laneA-.027,laneA+.027,laneB-.027,laneB+.027,fade('#a1ffe6',.63*(1-fog)));
   }
   if(Math.floor(z/8)%2===0){
    for(const line of [-.333,.333])strip(g,a,b,line-.012,line+.012,tinted(theme.edge,theme.fog,fog*.78));
   }
   // Small roadside marker posts are painted at ground order, so near
   // sections correctly hide distant guardrails over a hill.
   if(a.s>3.4){
    const f=theme.id==='metro'?'#46d7e6':bridge?'#e1efda':theme.rail;
    for(const side of [-1,1]){
     const pa=P.at(a.z,side*HALF*1.13,.52),pb=P.at(b.z,side*HALF*1.13,.52);
     if(pa&&pb){
      stroke(g,[[pa.x,pa.y],[pb.x,pb.y]],tinted(f,theme.fog,fog),Math.max(1,(a.s+b.s)*.027));
      if(alternation===0){
       stroke(g,[[pa.x,pa.y],[a.x+side*HALF*1.13*a.s,a.y]],tinted(theme.pole,theme.fog,fog),Math.max(1,a.s*.065));
      }
     }
    }
   }
  }
  for(const p of state.track?.pads||[])if(!p.used&&!p.collected&&!state.visited?.includes(p.id))pad(g,P,p,theme,state.kart);
  const length=num(state.track?.length,num(state.distance));
  if(length>0)finishLine(g,P,length);
  if(state.phase==='setup'||state.phase==='countdown'||state.progress<0.1)finishLine(g,P,0);
 }
 speedEffects(theme,P,state){
  const g=this.ctx,{w,h}=P, speed=num(state.speed),boost=clamp(P.flagship?Math.max(state.boost*.65,this.cameraBoost):num(state.boost),0,1);
  const hue=P.flagship?BOOST_HUES[state.boostStyle]||'#a4faff':'#a4faff';
  const amount=clamp((speed- (P.flagship?19:26))/(P.flagship?31:42),0,1);
  if(!this.reduced&&state.phase==='race'&&(amount>.10||boost>.06)){
   const count=Math.floor((4+amount*(P.flagship?25:14)+boost*(P.flagship?20:10))*Math.max(.65,this.renderQuality));
   for(let i=0;i<count;i++){
    const seed=i*13+7,side=i%2?-1:1,
    r=fract(num(state.time)*(.62+amount*1.3)+hash(seed)),
    x=w*.5+side*w*(.27+r*.49),y=h*(.42+r*.60);
    const length=(12+hash(seed+3)*(P.flagship?85:45))*r*(amount*.7+boost);
    stroke(g,[[x-side*length*.45,y-length],[x,y]],fade(boost>.1?hue:theme.id==='metro'?'#9deaff':'#f1fcf6',Math.pow(r,2)*(.17+boost*.35)),Math.max(.5,r*2.2));
   }
  }
  if(P.flagship&&boost>.015&&!this.reduced){
   const halo=g.createRadialGradient(w*.5,h*.51,Math.min(w,h)*.33,w*.5,h*.51,Math.max(w,h)*.7);
   halo.addColorStop(0,'rgba(69,245,255,0)');halo.addColorStop(1,fade(hue,boost*.14));g.fillStyle=halo;g.fillRect(0,0,w,h);
  }
  // Cinematic edge contrast remains below the separate large HUD.
  if(!this.vignette){
   this.vignette=g.createRadialGradient(w*.5,h*.51,Math.min(w,h)*.25,w*.5,h*.51,Math.max(w,h)*.65);
   this.vignette.addColorStop(0,'rgba(10,22,36,0)');this.vignette.addColorStop(.64,'rgba(7,14,22,.035)');this.vignette.addColorStop(1,'rgba(5,13,25,.27)');
  }
  g.fillStyle=this.vignette;g.fillRect(0,0,w,h);
 }
 render(raw={}){
  const start=typeof performance!=='undefined'?performance.now():0,flag=raw.track?.revision===3;
  if(flag!==this.flagship){this.flagship=flag;this.dimDirty=true}
  if(this.destroyed||!this.ctx||!this.resize())return false;
  const g=this.ctx,w=this.viewW,h=this.viewH;
  const state={...raw,progress:num(raw.progress),lane:clamp(num(raw.lane,num(raw.x)),-1.4,1.4),speed:num(raw.speed),steer:clamp(num(raw.steer),-1,1),time:num(raw.time),phase:raw.phase||'setup',boost:clamp(num(raw.boost),0,1)};
  const course=state.course||state.track?.id||'coast',theme=THEMES[course]||THEMES.coast;
  const renderTime=num(raw.renderTime,state.time),elapsed=renderTime-num(this.lastRenderTime,renderTime-1/60);
  const dt=clamp(elapsed,0,.12);
  const reset=this.course!==course||this.cameraLane===null||state.time<this.lastTime-.5||((state.phase==='setup')!==(this.lastPhase==='setup'));
  const dynamic=this.flagship&&!this.reduced&&state.phase==='race';
  if(reset){
   this.cameraLane=state.lane;this.cameraLook=0;this.cameraBoost=0;this.cameraMotion=0;this.visualSteer=state.steer;this.course=course;
  }
  // Exponential easing is independent of refresh rate. A responsive wheel
  // animation leads the body slightly, while the road follows actual lane.
  const ease=(v,target,rate)=>this.reduced?target:lerp(v,target,1-Math.exp(-rate*dt));
  this.cameraLane=ease(this.cameraLane,state.lane,15.5);
  this.visualSteer=ease(this.visualSteer,clamp(num(raw.inputSteer,state.steer),-1,1),21);
  this.cameraLook=ease(this.cameraLook,dynamic?clamp(curveAt(state.track,state.progress+24)*.72+state.steer*.20,-1,1):0,8);
  this.cameraBoost=ease(this.cameraBoost,dynamic?state.boost:0,7);
  this.cameraMotion=ease(this.cameraMotion,dynamic?clamp((Math.abs(state.speed)-18)/24,0,1):0,6);
  const P=projection(state.track,state.progress,this.cameraLane,w,h,state.speed,{boost:this.cameraBoost,motion:this.cameraMotion,look:this.cameraLook,reveal:this.reduced?0:num(state.reveal)});
  this.lastTime=state.time;this.lastRenderTime=renderTime;const previousPhase=this.lastPhase;this.lastPhase=state.phase;
  // Only world graphics tilt; HUD text and controller hints remain steady.
  g.save();
  if(this.flagship&&!this.reduced&&(dynamic||Math.abs(this.cameraLook)>.002)){const lean=clamp(this.cameraLook*(.025+.028*this.cameraMotion)+num(state.heading)*.009,-.048,.048);g.translate(w/2,h/2);const cover=Math.cos(lean)+Math.abs(Math.sin(lean))*Math.max(w/h,h/w);const zoom=Math.max(cover,1+this.cameraMotion*.025);g.scale(zoom,zoom);g.rotate(lean);g.translate(-w/2,-h/2);}
  this.background(theme,P,state.time);
  this.road(theme,P,state);
  // A narrow transparent atmosphere band removes the abrupt panoramic
  // floor boundary. Foreground objects are still rendered at full contrast.
  if(theme.id!=='metro'){
   const y=P.horizon,bandHeight=h*.10;
   const air=gradient(g,0,y-bandHeight,0,y+bandHeight,[[0,fade(theme.fog,0)],[.45,fade(theme.fog,.30)],[.62,fade(theme.fog,.24)],[1,fade(theme.fog,0)]]);
   g.fillStyle=air;g.fillRect(0,y-bandHeight,w,bandHeight*2);
  }
  const list=scenery(g,P,theme,this.atlas,state);
  const car=P.at(state.progress,state.lane*HALF);
  // Draw our own car at its actual world depth; foreground obstacles may occlude
  // it naturally. Menus/countdown can render the exact same visual.
  if(car){
   let live=null;
   try{live=root.BallZLivingBall?.liveAxis?.()||null;}catch{}
   if(live)this.lastLive=live;
   else if(typeof document!=='undefined'&&document.body?.dataset.bzBallPower!=='live')this.lastLive=null;
   const draw=()=>racer(g,car.x,car.y,car.s*1.12,state.paint||'#e6eced',theme,{main:true,speed:state.speed,steer:this.visualSteer,boost:state.boost,time:this.reduced?0:state.time,axis:live||this.lastLive||null,flagship:this.flagship,slip:dynamic?num(state.slip):0,lean:dynamic?num(state.heading)*.08+num(car.bank):0,hop:dynamic&&!this.reduced?num(state.hop):0,boostStyle:this.flagship?state.boostStyle:'',yaw:state.phase==='race'?num(state.yaw):0});
   list.push({d:state.progress-.025,draw});list.sort((a,b)=>b.d-a.d);
  }
  for(const o of list)o.draw();
  this.speedEffects(theme,P,state);g.restore();
  this.assetStamp=this.assetsReady();
  // Dynamic resolution is a visual-only budget, for every course. Slow
  // downscales require sustained load; recovery is slower to avoid pumping.
  if(state.phase==='race'&&start){
   const ms=performance.now()-start;
   if(previousPhase!=='race'){this.frameAvg=ms;this.intervalAvg=16.7;this.qualityAt=start}
   else{this.frameAvg=this.frameAvg*.93+ms*.07;this.intervalAvg=this.intervalAvg*.93+clamp(elapsed*1000,0,100)*.07;}
   const budget=this.frameAvg>16||this.intervalAvg>29;
   if(start-this.qualityAt>1600&&budget&&this.renderQuality>.62){
    this.renderQuality=Math.max(.62,this.renderQuality-.10);this.qualityAt=start;this.dimDirty=true;
   }else if(start-this.qualityAt>6500&&this.frameAvg<8&&this.intervalAvg<19&&this.renderQuality<1){
    this.renderQuality=Math.min(1,this.renderQuality+.08);this.qualityAt=start;this.dimDirty=true;
   }
  }
  return true;
 }
 draw(state){return this.render(state);}
 destroy(){this.destroyed=true;this.observer?.disconnect();this.backdrops={};this.patterns={};this.metroCache=null;this.vignette=null;this.atlas=null;this.groundAtlas=null;this.ctx=null;}
}
const previews=new WeakMap();
function preview(canvas,raw={}){
 const old=previews.get(canvas);if(old)old();
 const scene=new Scene(canvas);scene.reduced=true;
 const course=raw.course||raw.track?.id||'coast';
 const state={...raw,course,phase:'setup',progress:num(raw.progress,course==='coast'?218:course==='alpine'?168:195),lane:0,steer:0,speed:0,time:0,boost:0,opponents:[]};
 if(!scene.render(state)){scene.destroy();return false;}
 const imgs=[scene.atlas,scene.groundAtlas,scene.backdrops[course]].filter(img=>img&&!img.complete);
 let timer=0,stopped=false;
 function cleanup(){
  if(stopped)return;stopped=true;root.clearTimeout?.(timer);
  for(const img of imgs){img.removeEventListener?.('load',repaint);img.removeEventListener?.('error',repaint);}
  scene.destroy();if(previews.get(canvas)===cleanup)previews.delete(canvas);
 }
 function repaint(){
  if(stopped)return;
  if(canvas.isConnected!==false)scene.render(state);
  if(imgs.every(img=>img.complete))cleanup();
 }
 if(imgs.length){
  previews.set(canvas,cleanup);
  for(const img of imgs){img.addEventListener?.('load',repaint);img.addEventListener?.('error',repaint);}
  timer=root.setTimeout?.(cleanup,3500)||0;
 }else cleanup();
 return true;
}
function kartPreview(canvas,color){
 try{const g=canvas.getContext('2d');if(!g)return false;g.clearRect(0,0,canvas.width,canvas.height);
 const x=canvas.width*.5,y=canvas.height*.91,scale=Math.min(canvas.width*.30,canvas.height*.63);
 racer(g,x,y,scale,color,THEMES.coast,{main:true,flagship:true,time:0,axis:[.91,.35,-.20]});return true;}catch{return false;}
}
const api={kartPreview,create:canvas=>new Scene(canvas),Scene,THEMES,projection,curveAt,hillAt,preview};
if(typeof module==='object'&&module.exports)module.exports=api;
else { root.BallZRacingScene=api;root.BallZRaceScene=api; }
})(typeof globalThis!=='undefined'?globalThis:this);

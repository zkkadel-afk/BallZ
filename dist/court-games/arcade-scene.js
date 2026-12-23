/* BallZ Arcade Basketball — original cabinet, ball return and rim animation.
   Model owns time/scoring. Renderer owns no gesture or game input. */
(function(root,factory){const api=factory(root);if(typeof module==='object'&&module.exports)module.exports=api;else root.BallZArcadeCourt=api})(globalThis,function(root){
'use strict';
const Perfect=root.BallZPerfectBasket||(typeof require==='function'?require('./perfect-feedback.js'):null);
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v)),mix=(a,b,t)=>a+(b-a)*t,TAU=Math.PI*2;
function path(c,pts,fill,stroke,width=1){c.beginPath();pts.forEach(([x,y],i)=>i?c.lineTo(x,y):c.moveTo(x,y));if(fill){c.closePath();c.fillStyle=fill;c.fill()}if(stroke){c.strokeStyle=stroke;c.lineWidth=width;c.lineJoin='round';c.lineCap='round';c.stroke()}}
function grad(c,x0,y0,x1,y1,stops){const g=c.createLinearGradient(x0,y0,x1,y1);for(const [p,col] of stops)g.addColorStop(p,col);return g}
function ellipse(c,x,y,rx,ry,col,stroke,width=1){c.beginPath();c.ellipse(x,y,rx,ry,0,0,TAU);if(col){c.fillStyle=col;c.fill()}if(stroke){c.strokeStyle=stroke;c.lineWidth=width;c.stroke()}}
function ball(c,x,y,r,angle=0){
 c.save();c.translate(x,y);c.rotate(angle);const g=c.createRadialGradient(-r*.32,-r*.4,r*.05,0,0,r);
 g.addColorStop(0,'#ffbf64');g.addColorStop(.36,'#ed851f');g.addColorStop(.83,'#b54d0c');g.addColorStop(1,'#6e2c0a');ellipse(c,0,0,r,r,g,'#69300c',Math.max(1,r*.025));
 c.beginPath();c.arc(0,0,r*.97,0,TAU);c.clip();c.strokeStyle='#552b15';c.lineWidth=Math.max(1.4,r*.053);c.beginPath();c.ellipse(0,0,r*.40,r,0,0,TAU);c.stroke();c.beginPath();c.ellipse(0,0,r,r*.36,0,0,TAU);c.stroke();path(c,[[-r,0],[r,0]],null,'#542813',Math.max(1,r*.045));c.restore()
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
function shotPose(g,s){
 const {at:p,scale:k}=g;if(s.age<.55){const t=clamp(s.age/.55,0,1),[x,y]=p(mix(0,s.offset*136,t),mix(444,196-s.depth*58,t)-Math.sin(Math.PI*t)*172);return {x,y,r:mix(39,20,t)*k,angle:t*s.turns*TAU}}
 const u=clamp((s.age-.55)/.57,0,1),bounce=s.make?0:Math.sin(Math.PI*u)*46,xx=mix(s.offset*136,s.make?((s.id%3)-1)*92:s.offset*155,u),yy=mix(196-s.depth*58,470,u)-bounce;
 const [x,y]=p(xx,yy);return {x,y,r:mix(20,36,u)*k,angle:s.turns*TAU+u*7}
}
class Scene{
 constructor(canvas){this.canvas=canvas;this.cache=null;this.media=root.matchMedia?.('(prefers-reduced-motion: reduce)')}
 draw({round,gate,liveOffset=0,axis=[1,0,0]}){
  const el=this.canvas,r=el.getBoundingClientRect(),w=r.width||el.clientWidth||el.width,h=r.height||el.clientHeight||el.height,dp=Math.min(2,root.devicePixelRatio||1);
  if(w<4||h<4)return;if(el.width!==Math.round(w*dp)||el.height!==Math.round(h*dp)){el.width=Math.round(w*dp);el.height=Math.round(h*dp)}
  const c=el.getContext('2d');c.setTransform(dp,0,0,dp,0,0);const g=geom(w,h),{at:p,scale:k}=g,key=w+':'+h+':'+dp;
  if(this.cache?.key!==key){const off=root.document.createElement('canvas');off.width=el.width;off.height=el.height;const x=off.getContext('2d');x.setTransform(dp,0,0,dp,0,0);cabinet(x,g);this.cache={key,off}}
  c.drawImage(this.cache.off,0,0,w,h);
  for(let i=0;i<3;i++){const [x,y]=p((i-1)*94,477+(i===1?5:0));ellipse(c,x,y+19*k,34*k,9*k,'#020d176e');ball(c,x,y,32*k,i*.52)}
  const noMotion=this.media?.matches||!!root.document?.querySelector?.('#bzConsole')?.classList.contains('bz-reduce'),
   perfect=Perfect?.active(round.last,round.resultAge),react=round.last?.make&&round.resultAge<.22&&!noMotion?Math.sin(round.resultAge*31)*5:0;
  if(perfect)Perfect.draw(c,g.rim[0],g.rim[1],70*k,19*k,round.resultAge,round.last.perfectStreak,noMotion);
  net(c,g,react,false,perfect);
  for(const s of round.shots){const q=shotPose(g,s);ball(c,q.x,q.y,q.r,q.angle)}
  net(c,g,react,true,perfect);
  // Current ball follows the live small lift, other balls have their own
  // independent paths. No visual position is ever used as scoring evidence.
  if(round.accepting&&gate?.phase!=='flight'&&gate?.phase!=='catch'){const [x,y]=p(0,438-clamp(liveOffset,-1,1)*36);ball(c,x,y,41*k,Math.atan2(axis[1]||0,axis[0]||1))}
 }
}
function paintCard(canvas){
 const c=canvas.getContext('2d'),g=geom(canvas.width,canvas.height),{at:p,scale:k}=g;
 cabinet(c,g);net(c,g,0,false);
 for(let i=0;i<3;i++){const [x,y]=p((i-1)*94,477);ellipse(c,x,y+19*k,33*k,8*k,'#020d176e');ball(c,x,y,32*k,i*.52)}
 const [x,y]=p(-66,286);ball(c,x,y,29*k,.55);net(c,g,0,true);
}
return {Scene,geom,shotPose,paintCard};
});

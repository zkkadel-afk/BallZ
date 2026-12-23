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
 const {w,h,scale:k,at:p}=g;
 c.fillStyle=grad(c,0,0,0,h,[[0,'#101c2f'],[.42,'#1a2840'],[1,'#080e19']]);c.fillRect(0,0,w,h);
 for(const side of [-1,1]){
  path(c,[p(side*185,25),p(side*250,115),p(side*312,530),p(side*270,526),p(side*162,190)],grad(c,0,0,w,h,[[0,'#142c4b'],[1,'#081624']]),'#526b86',k*3);
  // Sloped wire cage; lines are in cabinet coordinates, not screen overlays.
  for(let i=0;i<=12;i++){const t=i/12;path(c,[p(side*mix(178,270,t),mix(32,510,t)),p(side*mix(204,309,t),mix(87,530,t))],null,'#7e93ac45',k*1.2)}
  for(let i=1;i<6;i++){const v=i/6;path(c,[p(side*mix(178,204,v),mix(32,87,v)),p(side*mix(270,309,v),mix(510,530,v))],null,'#8c9bb04e',k)}
 }
 path(c,[p(-178,24),p(178,24),p(178,244),p(-178,244)],'#14243d','#364f70',4*k);
 path(c,[p(-146,64),p(146,64),p(146,185),p(-146,185)],grad(c,0,g.top,0,g.top+185*k,[[0,'#b6cadd'],[.65,'#668198'],[1,'#30475e']]),'#d7f0fa',3*k);
 path(c,[p(-59,104),p(59,104),p(59,164),p(-59,164),p(-59,104)],null,'#f7f9ff',3*k);
 path(c,[p(-173,247),p(173,247),p(278,508),p(-278,508)],grad(c,0,g.top+230*k,0,g.top+510*k,[[0,'#374e61'],[.22,'#233e54'],[.8,'#1f354b'],[1,'#0d2232']]),'#627a91',3*k);
 for(let i=0;i<8;i++){const t=(i+1)/9,yy=mix(247,508,t),xx=mix(173,278,t);path(c,[p(-xx,yy),p(xx,yy)],null,'#9eb4c11f',k*1.7)}
 path(c,[p(-178,247),p(-303,509),p(-277,545),p(-253,504),p(-158,247)],'#10365a','#36bacd',3*k);
 path(c,[p(178,247),p(303,509),p(277,545),p(253,504),p(158,247)],'#10365a','#36bacd',3*k);
 path(c,[p(-303,509),p(303,509),p(282,553),p(-282,553)],grad(c,0,g.top+509*k,0,g.top+553*k,[[0,'#355b7b'],[1,'#102c47']]),'#6ad4e4',2*k);
 path(c,[p(-145,533),p(145,533)],null,'#c8fbff',3*k);
 // Thin, lit header and side accent make the cabinet distinct at TV scale.
 path(c,[p(-176,24),p(176,24)],null,'#58d4e7',5*k);
}
function net(c,g,react=0,front=false,perfect=false){
 const {rim:[x,y],scale:k}=g,rx=70*k,ry=19*k;
 if(!front){
  ellipse(c,x,y,rx,ry,null,perfect?'#70ff8c':'#ff8b39',5*k);
  for(let i=0;i<10;i++){const a=i*TAU/10,dx=Math.cos(a);path(c,[[x+dx*rx,y+Math.sin(a)*ry],[x+dx*rx*.67,y+38*k+react*k],[x+dx*rx*.57,y+62*k]],null,perfect?'#b4ff9a':'#e8eaf0b0',1.35*k)}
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

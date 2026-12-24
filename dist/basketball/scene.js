/* Original first-person courtside renderer for Hoop Club. Large, stable
 * perspective geometry, a cached arena and the real Ball2 pose are readable
 * at living-room distance. No network images are required to play.
 */
(function(root,factory){
 const api=factory(root);if(typeof module==='object'&&module.exports)module.exports=api;else root.BallZBasketballScene=api;
})(globalThis,function(root){
'use strict';
const TAU=Math.PI*2,clamp=(n,a,b)=>Math.max(a,Math.min(b,n)),P=root.BallZBasketballPhysics||(typeof require==='function'?require('./physics.js'):null);
function rng(seed=57){return ()=>{seed=(seed*1664525+1013904223)>>>0;return seed/4294967296}}
function project(x,y,z,w,h){
 const depth=Math.max(.22,z+1.85),f=h*1.025;
 return {x:w*.5+x*f/depth,y:h*.48-(y-1.82)*f/depth,s:f/depth};
}
function gradient(c,x0,y0,x1,y1,stops){const g=c.createLinearGradient(x0,y0,x1,y1);for(const [p,v] of stops)g.addColorStop(p,v);return g}
function path(c,points,close=false){if(!points.length)return;c.beginPath();c.moveTo(points[0].x,points[0].y);for(let i=1;i<points.length;i++)c.lineTo(points[i].x,points[i].y);if(close)c.closePath()}
function shape(c,points,fill,stroke,width=1){path(c,points,true);c.fillStyle=fill;c.fill();if(stroke){c.strokeStyle=stroke;c.lineWidth=width;c.stroke()}}
function line(c,points,color,width=1){path(c,points);c.strokeStyle=color;c.lineWidth=width;c.stroke()}
function disk(c,x,y,r,color){if(r<=0)return;c.beginPath();c.arc(x,y,r,0,TAU);c.fillStyle=color;c.fill()}
function glow(c,x,y,r,color){if(r<=0)return;const g=c.createRadialGradient(x,y,0,x,y,r);g.addColorStop(0,color);g.addColorStop(1,'rgba(0,0,0,0)');c.fillStyle=g;c.fillRect(x-r,y-r,2*r,2*r)}
function hoopPoints(d,from=0,to=TAU,r=P.RADIUS,y=P.RIM_Y,steps=40){const points=[];for(let i=0;i<=steps;i++){const a=from+(to-from)*i/steps;points.push([Math.cos(a)*r,y,d+Math.sin(a)*r])}return points}
class Scene{
 constructor(canvas){
  this.canvas=canvas;this.ctx=canvas.getContext('2d',{alpha:false});this.bg=null;this.key='';this.axis=[.86,.18,.47];this.dpr=1;this.w=1;this.h=1;
 }
 fit(){
  const w=Math.max(100,Math.round(this.canvas.clientWidth||this.canvas.width||1280)),h=Math.max(100,Math.round(this.canvas.clientHeight||this.canvas.height||720));
  const dpr=Math.min(1.6,Math.max(1,root.devicePixelRatio||1));
  if(this.w!==w||this.h!==h||this.dpr!==dpr||!this.bg){
   this.w=w;this.h=h;this.dpr=dpr;this.canvas.width=Math.floor(w*dpr);this.canvas.height=Math.floor(h*dpr);
   this.bg=(this.canvas.ownerDocument||root.document).createElement('canvas');this.bg.width=this.canvas.width;this.bg.height=this.canvas.height;
   this.key='';
  }
 }
 point(x,y,z){return project(x+(this.courtOffset||0),y,z,this.w,this.h)}
 poly(points){return points.map(v=>this.point(...v))}
 floor(c,pts,fill,stroke,width){shape(c,this.poly(pts.map(([x,z])=>[x,0,z])),fill,stroke,width)}
 floorLine(c,pts,col,w){line(c,this.poly(pts.map(([x,z])=>[x,.003,z])),col,w)}
 circleFloor(c,x,z,r,from,to,col,width){const pts=[];for(let i=0;i<=70;i++){const a=from+(to-from)*i/70;pts.push([x+Math.sin(a)*r,z+Math.cos(a)*r])}this.floorLine(c,pts,col,width)}
 arena(d){
  const c=this.bg.getContext('2d'),w=this.w,h=this.h,dp=this.dpr,random=rng(1337);
  c.setTransform(dp,0,0,dp,0,0);
  c.fillStyle=gradient(c,0,0,0,h,[[0,'#081426'],[.24,'#142c49'],[.47,'#25314c'],[.59,'#805040'],[1,'#9b602d']]);c.fillRect(0,0,w,h);
  // Soft ceiling light and distant concourse windows.
  glow(c,w*.51,h*.045,w*.43,'rgba(109,170,242,.17)');
  glow(c,w*.09,h*.33,w*.20,'rgba(255,151,65,.18)');
  glow(c,w*.92,h*.31,w*.25,'rgba(255,151,65,.21)');
  for(let i=0;i<14;i++){
   const x=i*w/13,depth=Math.abs(i-6.5)/6.5;
   line(c,[{x:x+(x-w/2)*.42,y:0},{x,y:h*(.15+depth*.03)}],'rgba(1,7,16,.68)',Math.max(2,w*.009));
  }
  for(let level=0;level<3;level++){
   const t=level/2,top=h*(.12+t*.12),height=h*.105;
   const curve=x=>top+Math.sin(Math.PI*x/w)*h*.029;
   const upper=[],lower=[];
   for(let i=0;i<=28;i++){const x=w*i/28;upper.push({x,y:curve(x)});lower.unshift({x,y:curve(x)+height})}
   shape(c,[...upper,...lower],level===1?'#111e31':'#141d2d');
   // Rows and passable aisles through the seated crowd.
   for(let row=0;row<4;row++){
    const y=height*(.19+row*.22),seats=Math.round(w/9);
    const colors=['#315073','#354055','#936451','#55697d','#26364e','#69788a','#3e4b5c'];
    for(let i=0;i<seats;i++){
     const x=(i+.25+random()*.6)*w/seats;
     if(i%27<2)continue;
     const cy=curve(x)+y+random()*h*.006;
     disk(c,x,cy,1.6+w*.0004,colors[Math.floor(random()*colors.length)]);
     c.fillStyle=colors[Math.floor(random()*colors.length)];c.fillRect(x-2,cy+1.5,4.4,3.6+random()*2.8);
    }
   }
   line(c,upper.map(p=>({x:p.x,y:p.y+height})),level===1?'#ed884a':'#46aef1',level===1?2.5:4);
   line(c,upper.map(p=>({x:p.x,y:p.y+height+5})),level===1?'rgba(236,134,70,.14)':'rgba(57,156,235,.17)',7);
  }
  // Side light towers. Small illuminated rectangles feel architectural;
  // broad soft glows sell the arena without obscuring the actual hoop.
  for(const side of [-1,1]){
   for(let n=0;n<9;n++){
    const x=w*.5+side*w*(.23+n*.030),y=h*(.115-n*.006);
    glow(c,x,y,w*.028,'rgba(255,208,137,.17)');
    c.fillStyle='#fff1d4';c.fillRect(x-3,y-3,6,4);
   }
  }
  // Dark courtside barrier, spaced bench panels, light bars.
  c.fillStyle=gradient(c,0,h*.46,0,h*.65,[[0,'#162c43'],[.35,'#10243a'],[1,'#091628']]);c.fillRect(0,h*.46,w,h*.15);
  for(let i=0;i<10;i++){
   const x=i*w/10+4;
   c.fillStyle=i%2?'#1b344d':'#143049';c.fillRect(x,h*.486,w/10-8,h*.071);
   c.fillStyle=i%3===0?'#8ed6ff':'#3f718f';c.fillRect(x+7,h*.496,w/10-22,3);
  }
  // Floor perspective. A far floor plane covers the barrier's bottom.
  const far=20,near=-1.2;
  this.floor(c,[[-24,near],[24,near],[24,far],[-24,far]],gradient(c,0,h*.52,0,h,[[0,'#7b4929'],[.35,'#ba804b'],[1,'#d99c5d']]));
  for(let z=near;z<far;z+=.63){
   for(let i=-15;i<=15;i++){
    const x=i*.72+(Math.floor(z*3)%2)*.36;
    const shade=Math.round(random()*35);
    this.floor(c,[[x,z],[x+.715,z],[x+.715,z+.625],[x,z+.625]],'rgba('+(shade<17?'66,25,7':'255,224,165')+','+(.025+random()*.05)+')');
   }
   this.floorLine(c,[[-22,z],[22,z]],'rgba(94,50,25,.16)',.65);
  }
  for(let x=-13;x<=13;x+=.72)this.floorLine(c,[[x,near],[x,far]],'rgba(95,48,22,.14)',.7);
  // Court markings faithfully follow ground perspective. Paint the key in
  // rich ink and define lane lines with high-contrast off-white enamel.
  const baseline=d+1.65,foul=Math.max(0,d-4.58),col='rgba(255,247,227,.88)',thick=2.6;
  this.floor(c,[[-2.45,foul],[2.45,foul],[2.45,baseline],[-2.45,baseline]],'rgba(11,44,76,.78)');
  this.floor(c,[[-2.30,foul+.12],[2.30,foul+.12],[2.30,baseline-.12],[-2.30,baseline-.12]],'rgba(30,65,98,.32)');
  this.floorLine(c,[[-2.45,baseline],[-2.45,foul],[2.45,foul],[2.45,baseline]],col,thick);
  this.floorLine(c,[[-8,baseline],[8,baseline]],col,2.8);
  this.circleFloor(c,0,foul,1.8,0,Math.PI*2,col,2.5);
  this.circleFloor(c,0,d,6.75,Math.PI*.50,Math.PI*1.50,col,2.5);
  for(let side of [-1,1])for(let z=foul+.55;z<baseline-.20;z+=.8)this.floorLine(c,[[side*2.45,z],[side*2.77,z]],col,2);
  // Light shafts and polished parquet reflections are atmospheric layers;
  // opacity fades naturally toward the camera.
  const lane=this.point(0,0,d);
  c.save();c.globalCompositeOperation='screen';const reflect=gradient(c,0,lane.y,0,h,[[0,'rgba(255,189,92,.18)'],[.65,'rgba(255,189,92,.07)'],[1,'rgba(255,184,72,.00)']]);
  shape(c,[{x:lane.x-w*.05,y:lane.y},{x:lane.x+w*.05,y:lane.y},{x:w*.78,y:h},{x:w*.22,y:h}],reflect);
  c.restore();
  // Goal structure: shadowed supports, welded post, luminous clear board.
  const supportZ=d+1.17;
  line(c,this.poly([[.82,0,supportZ],[.82,3.9,supportZ],[.82,3.9,d+.42]]),'#101d2c',Math.max(8,h*.021));
  line(c,this.poly([[.82,0,supportZ],[.82,3.9,supportZ],[.82,3.9,d+.42]]),'#4b6278',Math.max(2,h*.007));
  const boardZ=d+.40,bottom=3.00,top=4.14,bx=1.05;
  const board=this.poly([[-bx,bottom,boardZ],[bx,bottom,boardZ],[bx,top,boardZ],[-bx,top,boardZ]]);
  const left=board[0].x,right=board[1].x,yTop=board[2].y,yBottom=board[0].y;
  shape(c,board,'rgba(28,67,101,.68)','#0b1729',Math.max(6,h*.012));
  shape(c,board,gradient(c,left,yTop,right,yBottom,[[0,'rgba(186,235,255,.22)'],[.4,'rgba(70,143,195,.15)'],[1,'rgba(128,200,243,.30)']]),'#77c6f8',2.5);
  const inner=this.poly([[-.32,3.08,boardZ-.002],[.32,3.08,boardZ-.002],[.32,3.55,boardZ-.002],[-.32,3.55,boardZ-.002],[-.32,3.08,boardZ-.002]]);
  line(c,inner,'rgba(244,247,250,.94)',2.4);
  line(c,this.poly([[-bx+.06,top-.06,boardZ-.003],[bx-.06,top-.06,boardZ-.003]]),'rgba(255,255,255,.50)',1.9);
  // Subtle court shadow and vignette concentrate the eye on the playable rim.
  const vignette=c.createRadialGradient(w*.5,h*.46,h*.25,w*.5,h*.48,w*.68);vignette.addColorStop(0,'rgba(0,0,0,0)');vignette.addColorStop(1,'rgba(3,10,22,.42)');c.fillStyle=vignette;c.fillRect(0,0,w,h);
 }
 hoop(c,d,front=false,swish=0,lit=false){
  const y=P.RIM_Y,z=d,r=P.RADIUS,rr=.19;
  // Net lattice. Near/front strings overlay an airborne ball as it enters.
  c.save();c.lineCap='round';c.lineJoin='round';
  const sway=swish*.045;
  for(let row=0;row<3;row++){
   const aY=y-row*.135,bY=y-(row+1)*.135,ar=r+(rr-r)*row/3,br=r+(rr-r)*(row+1)/3;
   for(let i=0;i<14;i++){
    const a=i*TAU/14+(row%2)*Math.PI/14;
    if(front&&Math.sin(a)>.12)continue;
    if(!front&&Math.sin(a)<-.12)continue;
    const nodes=[];
    for(const s of [-1,1])nodes.push([Math.cos(a+s*Math.PI/14)*br+sway,bY,z+Math.sin(a+s*Math.PI/14)*br]);
    const p=this.point(Math.cos(a)*ar+sway,aY,z+Math.sin(a)*ar);
    for(const n of nodes)line(c,[p,this.point(...n)],front?'rgba(249,248,234,.90)':'rgba(214,232,248,.64)',front?1.65:1.3);
   }
  }
  const points=this.poly(hoopPoints(d,front?Math.PI:0,front?TAU:Math.PI));
  if(lit){c.shadowColor='#8aff63';c.shadowBlur=15;line(c,points,'#8fff6a',8);c.shadowBlur=0;}
  line(c,points,'#5e2421',7);
  line(c,points,'#ed5927',4.7);
  line(c,points,'#ffad70',1.7);
  c.restore();
 }
 ball(c,p,axis){
  const x=p.x,y=p.y,r=clamp(p.s*.116,5,this.h*.12);
  // Use the same calibrated, red/blue shell and green groove renderer as
  // the console. A fallback retains that appearance if disconnected.
  // Ball2 basketball skin (console-controls/ball-skins.js), turning with the live pose.
  if(root.BallZBallSkins?.drawAxis?.(c,x,y,r,axis,'hoop','shootout'))return;
  if(root.BallZLivingBall?.draw?.(c,x,y,r,axis))return;
  c.save();c.translate(x,y);c.rotate(Math.atan2(axis?.[1]||0,axis?.[0]||1));c.beginPath();c.arc(0,0,r,0,TAU);c.clip();
  c.fillStyle='#e24055';c.fillRect(-r,-r,r*2,r*2);c.fillStyle='#3678e4';c.fillRect(0,-r,r,r*2);c.fillStyle='#aeea38';c.fillRect(-r*.055,-r,r*.11,r*2);
  const shine=c.createRadialGradient(-r*.35,-r*.42,0,0,0,r*1.1);shine.addColorStop(0,'rgba(255,255,255,.32)');shine.addColorStop(.5,'rgba(0,0,0,0)');shine.addColorStop(1,'rgba(0,0,0,.45)');c.fillStyle=shine;c.fillRect(-r,-r,r*2,r*2);
  c.restore();
 }
 draw(state={}){
  this.fit();
  const {ctx:c,w,h,dpr:dp}=this,d=state.distance||4.2,offset=Number.isFinite(state.targetX)?state.targetX:0;
  this.courtOffset=offset;
  if(this.key!==[w,h,dp,d,offset].join('|')){this.key=[w,h,dp,d,offset].join('|');this.arena(d)}
  c.setTransform(dp,0,0,dp,0,0);c.drawImage(this.bg,0,0,w,h);
  const flight=state.state==='flight'||state.state==='result'&&state.shot;
  const playing=['aim','power'].includes(state.state),aim=Number.isFinite(state.aim)?state.aim:0,power=state.state==='power'?state.power:P.idealPower(d);
  const preview=playing?P.shot(aim,power,d,state.kind,offset):null,rimLit=!!preview?.make;
  const swish=flight&&state.shot?.make?Math.max(0,1-Math.abs((state.flightTime||0)-state.shot.rimTime)*3):0;
  this.hoop(c,d,false,swish,rimLit);
  this.courtOffset=0;
  if(playing&&preview){
   // Dotted preview arc is forgiving help, not a fake shot: the visible
   // landing marker is computed from precisely the trajectory used to score.
   for(let i=1;i<=12;i++){
    const pt=P.ballAt(preview,preview.rimTime*i/13),v=this.point(pt.x,pt.y,pt.z);
    if(v.x<0||v.x>w||v.y<0||v.y>h)continue;
    disk(c,v.x,v.y,Math.max(2.1,h*.0048*(1-i/19)),rimLit?'rgba(174,247,104,.70)':'rgba(245,228,201,.52)');
   }
  }
  let pos={x:0,y:P.START_Y,z:0};if(flight&&state.shot)pos=P.ballAt(state.shot,state.flightTime||0);
  const ground=this.point(pos.x,0,pos.z);
  if(ground.y<h&&ground.y>0&&ground.x>-60&&ground.x<w+60){
   c.save();c.translate(ground.x,ground.y);c.scale(1,.27);
   const r=clamp(ground.s*.22,4,65);glow(c,0,0,r,'rgba(12,10,17,.35)');c.restore();
  }
  if(flight&&state.shot){
   for(let n=4;n>=1;n--){
    const t=Math.max(0,(state.flightTime||0)-n*.024),old=P.ballAt(state.shot,t),p=this.point(old.x,old.y,old.z);
    if(p.y>0&&p.y<h)disk(c,p.x,p.y,clamp(p.s*.075,3,28)*(1-n*.10),'rgba(133,210,255,'+(.055*(5-n))+')');
   }
  }
  const pt=this.point(pos.x,pos.y,pos.z);
  const live=root.BallZLivingBall?.liveAxis?.();
  if(live&&!flight)this.axis=[...live];
  let axis=state.axis||this.axis;
  if(flight){const turn=(state.flightTime||0)*2.5,si=Math.sin(turn),co=Math.cos(turn);axis=[axis[0],axis[1]*co-axis[2]*si,axis[1]*si+axis[2]*co]}
  if(pt.x>-150&&pt.x<w+150&&pt.y>-150&&pt.y<h+150)this.ball(c,pt,axis);
  this.courtOffset=offset;this.hoop(c,d,true,swish,rimLit);
  if(swish>.25){
   const hoop=this.point(0,P.RIM_Y,d);glow(c,hoop.x,hoop.y,h*.11,'rgba(173,248,105,'+(.2*swish)+')');
  }
  this.courtOffset=0;
 }
}
return {Scene,project};
});

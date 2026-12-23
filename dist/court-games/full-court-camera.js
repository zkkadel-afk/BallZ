/* BallZ Courtside: original, dependency-free 3D perspective renderer.
   It consumes only the match's visual state and never writes motion/game
   inputs. Camera + players use meters in an arcade-scale court. */
(function(root,factory){const api=factory(root);if(typeof module==='object'&&module.exports)module.exports=api;else root.BallZFullCourtCamera=api})(globalThis,function(root){
'use strict';
const Perfect=root.BallZPerfectBasket||(typeof require==='function'?require('./perfect-feedback.js'):null);
const TAU=Math.PI*2,clamp=(v,a,b)=>Math.max(a,Math.min(b,v)),mix=(a,b,t)=>a+(b-a)*t;
const smooth=t=>1-(1-clamp(t,0,1))**3, L=17.4, HALF=5.25, LX=4.05, RIM_Z=L-1.02, RIM_Y=3.05, RIM_R=.34, BALL_R=.20;
const arenaPhoto=typeof root.Image==='function'?new root.Image():null;
if(arenaPhoto){arenaPhoto.decoding='async';arenaPhoto.src=new URL('arena-crowd.webp',root.document.currentScript?.src||root.location.href).href}
const photoReady=()=>Boolean(arenaPhoto?.complete&&arenaPhoto.naturalWidth);
const rndSeed=seed=>()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296};
function cameraGeometry(w,h,x,z,{closer=false,guideX=null,team=false}={}){
 // Lower camera just over the athlete's shoulder. On portrait phones the
 // camera follows lateral position a little more, preserving steering room.
 const portrait=w/h<.83,follow=portrait?.78:.57,dist=closer?6.1:6.8,eye=3.95,pitch=.265,cz=z-dist,cy=eye;
 const cp=Math.cos(pitch),sp=Math.sin(pitch);
 // On defense, widen just enough to see both the player and the lane.
 // Zoom is stable throughout the possession; the camera only pans gently.
 const guarding=Number.isFinite(guideX),f=team?Math.min(h*.98,w*.68):Math.min(h*1.07,w*(guarding?.79:1.21));
 let cx=x*(team?.15:follow);if(guarding&&!team){const span=w*.42*(dist*cp+eye*sp)/f,lo=Math.max(x,guideX)-span,hi=Math.min(x,guideX)+span;cx=lo<=hi?clamp(cx,lo,hi):(x+guideX)*.5}
 function point(x,y,z){const dz=z-cz,dy=y-cy,depth=dz*cp-dy*sp,up=dy*cp+dz*sp,s=f/Math.max(.65,depth);return {x:w*.5+(x-cx)*s,y:h*.455-up*s,s,depth}}
 return {w,h,cx,cz,cy,f,point,portrait,dist,pitch}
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
 const random=rndSeed(863+side);c.fillStyle=gradient(c,0,0,0,h,[[0,'#071323'],[.18,'#182e48'],[.47,'#153149'],[1,'#0b1726']]);c.fillRect(0,0,w,h);
 glow(c,w*.5,h*.04,w*.36,'#5d99cf40');glow(c,w*.16,h*.12,w*.19,'#86b6df28');glow(c,w*.84,h*.12,w*.19,'#e6ad6424');
 if(photoReady()){
  // Realistic original crowd photography, cached independently of the world.
  // On small portrait views crop horizontally instead of squeezing fans.
  const aw=arenaPhoto.naturalWidth,ah=arenaPhoto.naturalHeight,dh=h*.57,sw=Math.min(aw,ah*w/dh*1.22),left=(aw-sw)/2;
  c.drawImage(arenaPhoto,left,0,sw,ah,0,0,w,dh);
  // Tint the crowd and the court as one arena; the brighter floor and hoop
  // remain the focal point, not the photograph behind the action.
  c.fillStyle=gradient(c,0,0,0,dh,[[0,'#09182a22'],[.55,'#1023320a'],[1,'#11273d82']]);c.fillRect(0,0,w,dh);return;
 }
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
function court(c,g,side){
 const near=Math.max(g.cz+.05,-3.0),end=L+2.1,w=g.w,h=g.h;
 // Far-side LED barrier has real height and parallax, and masks the static
 // crowds precisely at the end of the moving court.
 const wallZ=L+1.65,p=g.point(0,0,wallZ);
 // A real dark synthetic courtside floor with a separate hardwood court.
 // All marks are painted scenery; no playable boundary is changed.
 const surround=gradient(c,0,p.y,0,h,[[0,'#23364b'],[.38,'#17283a'],[1,'#101a27']]);
 ground(c,g,[[-15,near],[15,near],[15,end],[-15,end]],surround);
 const timber=gradient(c,0,p.y,0,h,[[0,'#b78c5d'],[.38,'#e4b97d'],[1,'#d3a168']]);
 box(c,g,-9.10,near,9.10,L+1.65,timber);
 // Oak plank grain. Stable world-space variation, no animation shimmer.
 const cellZ=1.24,cellX=.27;
 for(let iz=Math.floor(Math.max(0,near)/cellZ);iz<=Math.ceil(L/cellZ);iz++){
  const z0=Math.max(0,near,iz*cellZ),z1=Math.min(L,(iz+1)*cellZ);if(z1<=z0)continue;
  for(let ix=-21;ix<=20;ix++){
   const raw=ix*cellX,xx=Math.max(-HALF,raw),right=Math.min(HALF,raw+cellX);if(right<=xx)continue;const a=g.point(xx,0,z0),b=g.point(right,0,z1);if(Math.max(a.x,b.x)<-8||Math.min(a.x,b.x)>w+8)continue;const k=Math.abs((ix*61+iz*97)%11);
   box(c,g,xx,z0,right,z1,k<4?'#5432190e':k>7?'#fff4d416':'#b06f2a05',null);
   if(k%3===0)groundLine(c,g,[[xx+.07,z0],[xx+.075,z1]],'#74452218',.55);if(k%4===0)groundLine(c,g,[[xx,z0],[right,z0]],'#71482b34',.55);
   groundLine(c,g,[[xx,z0],[xx,z1]],'#81532e24',.55)
  }
  // Individual plank end joints, not large checkerboard seams.
 }
 // Dark out-of-bounds apron and accurately projected paint.
 const lineCol='#fff0d8dd',key=side?'#243c65':'#125479',keyAlt=side?'#125479':'#243c65';
 box(c,g,-9,0,-HALF,L,'#1c3145ed');box(c,g,HALF,0,9,L,'#1c3145ed');
 // Subtle sideline strips, courtside runner and bench markings in perspective.
 for(const sideSign of [-1,1]){
  const inner=sideSign*(HALF+.16),outer=sideSign*8.82;
  groundLine(c,g,[[inner,Math.max(0,near)],[inner,L]],'#a6bbcc73',1.35);
  groundLine(c,g,[[outer,Math.max(0,near)],[outer,L]],'#7ea7c46b',1.6);
  for(let z=1.4;z<L-1;z+=1.9){
   if(z+.6<near)continue;
   box(c,g,Math.min(sideSign*7.8,sideSign*8.65),z,Math.max(sideSign*7.8,sideSign*8.65),z+.58,'#7898b018','#b4d7e030',.8);
  }
  for(const x of [sideSign*9.3,sideSign*10.5]){
   groundLine(c,g,[[x,Math.max(0,near)],[x,L+.8]],'#91abc52a',1);
  }
 }
 box(c,g,-HALF,L,HALF,L+1.6,'#152a3deb');
 if(near<0)box(c,g,-HALF,near,HALF,0,'#152a3deb');
 for(const [z0,z1,col] of [[0,3.7,keyAlt],[L-3.7,L,key]]){box(c,g,-1.70,z0,1.70,z1,col+'e5',lineCol,1.65)}
 groundLine(c,g,[[-HALF,Math.max(0,near)],[-HALF,L],[HALF,L],[HALF,Math.max(0,near)]],lineCol,2.5);
 if(near<0)groundLine(c,g,[[-HALF,0],[HALF,0]],lineCol,2.4);
 if(near<L/2){groundLine(c,g,[[-HALF,L/2],[HALF,L/2]],lineCol,2.35);markArc(c,g,0,L/2,1.55,0,TAU,lineCol,2)}
 if(near<L-3.7)markArc(c,g,0,L-3.7,1.70,0,TAU,lineCol,2);
 markArc(c,g,0,3.7,1.70,0,TAU,lineCol,2);
 markArc(c,g,0,RIM_Z,4.48,Math.PI,TAU,lineCol,2.2);
 markArc(c,g,0,1.02,4.48,0,Math.PI,lineCol,2.2);
 for(let side of [-1,1])for(let i=0;i<4;i++){const z=L-3.4+i*.71;if(z>=near)groundLine(c,g,[[side*1.7,z],[side*1.95,z]],lineCol,1.8)}
 // Center-circle small BallZ emblem stamped into wood (ground, not UI).
 if(L/2>near+.3){
  const pts=[[-.62,L/2+.64],[.66,L/2+.64],[-.66,L/2-.64],[.66,L/2-.64]].map(([x,z])=>g.point(x,.008,z));stroke(c,pts,'#1e466660',Math.max(3,g.point(0,0,L/2).s*.13));
 }
 // Gleams from the arena lights follow the actual floor projection.
 c.save();c.globalCompositeOperation='screen';for(const x of [-2.9,2.9]){const z=Math.max(near,L-5),a=g.point(x,0,z),q=g.point(x,0,L-1.5);if(a.depth>0&&q.depth>0){const gr=gradient(c,a.x,a.y,q.x,q.y,[[0,'#ffdcb100'],[.55,'#fff1ce40'],[1,'#fffaf600']]);ground(c,g,[[x-.65,z],[x+.65,z],[x+.25,L-1.5],[x-.25,L-1.5]],gr)}}c.restore();
 // Far apron walls on top of floor.
 const back=[[-12,0,wallZ],[12,0,wallZ],[12,1.12,wallZ],[-12,1.12,wallZ]].map(v=>g.point(...v));poly(c,back,'#112b40','#38546d',2);
 for(let x=-10;x<10;x+=2){const a=g.point(x,.18,wallZ-.01),b=g.point(x+1.86,.84,wallZ-.01);
  const screen=gradient(c,a.x,a.y,b.x,b.y,[[0,'#152c47'],[.55,'#285475'],[1,'#14314a']]);
  poly(c,[a,g.point(x+1.86,.18,wallZ-.01),b,g.point(x,.84,wallZ-.01)],screen,'#526d8266',1);
  stroke(c,[g.point(x+.13,.40,wallZ-.022),g.point(x+1.74,.40,wallZ-.022)],x%4===0?'#79b9e094':'#6cd0d188',1.7);
  stroke(c,[g.point(x+.13,.50,wallZ-.022),g.point(x+1.74,.50,wallZ-.022)],'#b4dded26',.8)
 }
 stroke(c,[g.point(-12,1.09,wallZ-.01),g.point(12,1.09,wallZ-.01)],'#71a8cd',2.6);
}
function hoopBack(c,g,lit,perfect=false){
 const supportZ=RIM_Z+.94,boardZ=RIM_Z+.42,p=g.point(0,RIM_Y,RIM_Z);
 stroke(c,[[.76,0,supportZ],[.76,3.94,supportZ],[.76,3.94,boardZ]].map(v=>g.point(...v)),'#081928',Math.max(4,p.s*.18));
 stroke(c,[[.76,0,supportZ],[.76,3.94,supportZ],[.76,3.94,boardZ]].map(v=>g.point(...v)),'#5a7589',Math.max(1.2,p.s*.036));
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
 const r=Math.max(.38,tol*LX),depth=defend?.68:.78,near=g.cz+.05;if(z+depth<near)return;
 const pts=[[x-r,z-depth],[x+r,z-depth],[x+r,z+depth],[x-r,z+depth]].map(([xx,zz])=>g.point(xx,.014,Math.max(near,zz)));
 c.save();if(lit){c.shadowColor='#c8ff7c';c.shadowBlur=14}poly(c,pts,lit?'#bbff6845':'#62dfbc2d',lit?'#e6ffb1':'#85e8c8',2.1);c.restore();
 if(defend){const p=g.point(x,.028,z+depth*.35),s=clamp(p.s*.20,6,20);poly(c,[{x:p.x,y:p.y-s*.7},{x:p.x+s,y:p.y-s*.35},{x:p.x+s*.65,y:p.y+s*.45},{x:p.x,y:p.y+s*.88},{x:p.x-s*.65,y:p.y+s*.45},{x:p.x-s,y:p.y-s*.35}],'#183e48dc','#c9ffb0',1.7)}
}
function floorArrow(c,g,x,z,direction=1){
 const tip=g.point(x,.04,z+direction*1.35),base=g.point(x,.04,z+direction*.54),left=g.point(x-.24,.04,z+direction*.97),right=g.point(x+.24,.04,z+direction*.97);
 stroke(c,[base,tip],'#dcff9d',Math.max(2.4,tip.s*.085));stroke(c,[left,tip,right],'#dcff9d',Math.max(2.4,tip.s*.075))
}
function sideArrow(c,x,y,sign,size){stroke(c,[{x:x-sign*size*.57,y},{x:x+sign*size*.5,y}],'#caff80',Math.max(2.8,size*.19));stroke(c,[{x:x+sign*size*.10,y:y-size*.32},{x:x+sign*size*.53,y},{x:x+sign*size*.10,y:y+size*.32}],'#caff80',Math.max(2.8,size*.17))}
function projectShadow(c,g,x,z,r=.38){const p=g.point(x,0,z);if(p.depth<.67)return;ellipse(c,p.x,p.y,r*p.s*1.28,r*p.s*.33,'#10203425');ellipse(c,p.x,p.y,r*p.s*.92,r*p.s*.23,'#0d182d4b');ellipse(c,p.x,p.y,r*p.s*.64,r*p.s*.13,'#10192966')}
// Skeleton is purely visual: gesture events and match movement remain untouched.
// Walking/shuffling is driven by distance actually covered, not wall clock time.
function advanceGait(previous,x,z,dt,defend=false,noMotion=false){
 const p=previous||{x,z,phase:0,effort:0,lateral:0,forward:0};
 const dx=x-p.x,dz=z-p.z,distance=Math.hypot(dx,dz),seconds=clamp(dt||.016,.001,.1),speed=distance/seconds;
 const a=1-Math.exp(-seconds/.10),effort=noMotion?0:mix(p.effort,clamp(speed/2.2,0,1),a);
 return {x,z,phase:noMotion?0:p.phase+distance*TAU/(defend?.90:1.48),effort,lateral:mix(p.lateral,clamp(dx/seconds/3,-1,1),a),forward:mix(p.forward,clamp(dz/seconds/4,-1,1),a)};
}
function poseAthlete({gait,back=true,action='idle',ballY=.85,shootProgress=0,noMotion=false,handSide=1,handX=.48}){
 const q=gait||{phase:0,effort:0,lateral:0,forward:0},face=back?1:-1,contest=action==='contest',guard=action==='defend'||contest,dribble=action==='dribble',shoot=action==='shoot',gather=action==='gather';
 const effort=noMotion?0:q.effort,phase=q.phase,sideMove=guard?Math.abs(q.lateral):0;
 const lift=shoot&&!noMotion&&shootProgress<.45?Math.sin(Math.PI*clamp(shootProgress/.45,0,1))*.22:0;
 const load=shoot?Math.max(0,1-shootProgress/.14)*.14:0;
 const follow=shoot?clamp(1-(shootProgress-.55)/.43,0,1):0;
 const crouch=(guard?.19:dribble?.075:0)+load+Math.sin(phase*2)**2*.025*effort;
 const lean=guard?q.lateral*.07:face*(.04+effort*.09),hipY=.91-crouch+lift,shoulderY=1.49-crouch+lift;
 const hips=[],knees=[],ankles=[],toes=[],shoulders=[],elbows=[],hands=[];
 for(const side of [-1,1]){
  const s=Math.sin(phase+(side===1?Math.PI:0)),stride=effort*s*.29*(guard?.35:1),swing=effort*Math.max(0,Math.cos(phase+(side===1?Math.PI:0)))*.16;
  const stance=guard?.29:.15, lateral=guard?effort*s*.16*sideMove:0;
  hips.push([side*.135,hipY,0]);
  knees.push([side*(stance*.77+.055)+lateral*.48,.48-crouch*.42+lift+swing*.37,stride*.58+.11*face]);
  ankles.push([side*stance+lateral,.10+lift+swing,stride]);toes.push([side*stance+lateral,.065+lift+swing,stride+face*.22]);
  const shoulder=[side*.235,shoulderY,lean];shoulders.push(shoulder);
  let hand,elbow;
  if(shoot){const reach=follow,settle=clamp((shootProgress-.75)/.32,0,1);hand=[side*mix(side===1?.11:.18,.29,settle),mix(mix(shoulderY+.04,2.08+lift,reach),.93+lift,settle),lean+face*mix(mix(.37,.22,reach),.08,settle)];elbow=[side*mix(.25,.33,settle),mix(mix(shoulderY-.20,1.74+lift,reach),1.18+lift,settle),lean+face*mix(.29,.03,settle)]}
  else if(gather){const lift=clamp(shootProgress,0,1);hand=[side*.15,mix(1.12,1.88,lift),face*.36];elbow=[side*.32,mix(1.04,1.52,lift),face*.15]}
  else if(guard){hand=contest?[side*.40,2.01,face*.20]:[side*.63,1.03-crouch*.25,face*.25];elbow=contest?[side*.44,1.61,face*.12]:[side*.42,1.18-crouch*.40,face*.13]}
  else if(dribble&&side===handSide){hand=[handX,clamp(ballY+.16,.46,1.66),face*.19];elbow=[side*.34,clamp((shoulderY+hand[1])*.5,1.02,1.57),face*.055]}
  else{hand=[side*.25,.91-crouch+lift,lean-face*stride*.52];elbow=[side*.33,1.18-crouch+lift,lean-face*stride*.19]}
  elbows.push(elbow);hands.push(hand)
 }
 return {hips,knees,ankles,toes,shoulders,elbows,hands,hipY,shoulderY,crouch,lift,lean,head:[0,1.77-crouch+lift,lean+.03*face],face};
}
const vSub=(a,b)=>a.map((v,i)=>v-b[i]),vAdd=(a,b)=>a.map((v,i)=>v+b[i]),vScale=(a,n)=>a.map(v=>v*n),vCross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]],vDot=(a,b)=>a.reduce((n,v,i)=>n+v*b[i],0),vUnit=a=>vScale(a,1/(Math.hypot(...a)||1));
function shadeColor(rgb,light){return 'rgb('+rgb.map(v=>Math.round(clamp(v*light,0,255))).join(',')+')'}
function athlete(c,g,{x,z,team,gait,back=true,action='idle',ballY=.85,shootProgress=0,noMotion=false,handSide=1,handX=.48,number:jerseyNumber=null,controlled=team==='you',lite=false}){
 const p=g.point(x,0,z);if(p.depth<.72||p.x<-g.w*.35||p.x>g.w*1.35)return;
 const scale=p.s,blue=team==='you',variant=(Number(jerseyNumber)||2)%3,skin=[[177,115,79],[142,89,61],[218,157,113]][variant],jersey=blue?[23,113,201]:[192,42,65],trim=blue?[122,213,247]:[255,174,170],hair=[[37,27,24],[25,21,20],[64,43,32]][variant],sole=[225,234,241],sneaker=blue?[23,37,55]:[40,28,40],pose=poseAthlete({gait,back,action,ballY,shootProgress,noMotion,handSide,handX}),faces=[];
 const P=pt=>g.point(x+pt[0],pt[1],z+pt[2]);
 projectShadow(c,g,x,z,.54);
 const face=(pts,color,normal=null,accent=1)=>{const ps=pts.map(P);if(ps.some(p=>p.depth<.5))return;let n=normal||vUnit(vCross(vSub(pts[1],pts[0]),vSub(pts[2],pts[0]))),center=pts.reduce((a,p)=>vAdd(a,p),[0,0,0]).map(v=>v/pts.length);const eye=vUnit([g.cx-x-center[0],g.cy-center[1],g.cz-z-center[2]]);if(vDot(n,eye)<-.035)return;const l=clamp(.78+vDot(n,[-.39,.82,-.41])*.32+.06*Math.max(0,n[2]),.55,1.20);faces.push({ps,depth:ps.reduce((a,p)=>a+p.depth,0)/ps.length,fill:shadeColor(color,l*accent)})};
 // Tapered eight-sided body parts, light calculated from their real surface normals.
 function tube(a,b,ra,rb,col,aspect=1,n=8){if(lite)n=Math.min(n,6);const u=vUnit(vSub(b,a)),v=vUnit(vCross(u,Math.abs(u[0])>.85?[0,0,1]:[1,0,0])),w=vUnit(vCross(u,v)),ring=(p,r,i)=>{const th=i*TAU/n;return vAdd(p,vAdd(vScale(v,Math.cos(th)*r),vScale(w,Math.sin(th)*r*aspect)))};
 for(let i=0;i<n;i++){const s=ring(a,ra,i),t=ring(a,ra,i+1),aa=ring(b,rb,i),bb=ring(b,rb,i+1),normal=vUnit(vAdd(vSub(s,a),vSub(t,a)));face([s,t,bb,aa],col,normal)}
 face(Array.from({length:n},(_,i)=>ring(a,ra,i)),col,vScale(u,-1));face(Array.from({length:n},(_,i)=>ring(b,rb,i)),col,u)}
 function body(rings,col,n=10){if(lite)n=Math.min(n,7);const ring=(r,i)=>[Math.cos(i*TAU/n)*r[1],r[0],r[3]+Math.sin(i*TAU/n)*r[2]];for(let j=0;j<rings.length-1;j++)for(let i=0;i<n;i++){const a=rings[j],b=rings[j+1],theta=(i+.5)*TAU/n;face([ring(a,i),ring(a,i+1),ring(b,i+1),ring(b,i)],col,[Math.cos(theta),0,Math.sin(theta)])}}
 function sphere(center,rx,ry,rz,col,hairCap=false){const n=lite?7:12,rows=lite?5:8,ring=(j,i)=>{const th=i*TAU/n,ph=Math.PI*j/rows;return vAdd(center,[Math.sin(ph)*Math.cos(th)*rx,Math.cos(ph)*ry,Math.sin(ph)*Math.sin(th)*rz])};for(let j=0;j<rows;j++)for(let i=0;i<n;i++){const ph=(j+.5)*Math.PI/rows,th=(i+.5)*TAU/n;face([ring(j,i),ring(j,i+1),ring(j+1,i+1),ring(j+1,i)],hairCap&&j<3?hair:col,[Math.sin(ph)*Math.cos(th),Math.cos(ph),Math.sin(ph)*Math.sin(th)])}}
 const {hips,knees,ankles,toes,shoulders,elbows,hands,hipY,shoulderY,head,lean,face:dir}=pose;
 for(let i=0;i<2;i++){
  const side=i===0?-1:1,h=hips[i],k=knees[i],a=ankles[i],t=toes[i],s=shoulders[i],e=elbows[i],hand=hands[i];
  const hem=h.map((v,j)=>mix(v,k[j],.49));tube(h,hem,.153,.126,jersey,.92);tube(hem,vAdd(hem,[0,-.038,0]),.128,.122,trim,.94);tube(hem,k,.09,.074,skin);tube(k,a,.081,.056,skin);
  const sockTop=vAdd(a,[0,.15,0]);tube(sockTop,a,.062,.063,sole);tube(vAdd(a,[0,.02,-dir*.06]),t,.09,.083,sneaker,1.4);tube(vAdd(a,[0,-.023,-dir*.065]),vAdd(t,[0,-.025,0]),.085,.08,sole,1.1);
  tube(s,e,.091,.073,skin);tube(e,hand,.070,.044,skin);sphere(hand,.057,.07,.045,skin);
 }
 body([[hipY-.04,.19,.125,0],[hipY+.09,.183,.122,lean*.18],[shoulderY-.23,.214,.139,lean*.7],[shoulderY,.26,.145,lean],[shoulderY+.09,.167,.11,lean]],jersey,12);
 body([[hipY-.035,.194,.128,0],[hipY+.005,.194,.128,0]],trim,12);
 // Narrow collar piping and a lower jersey hem, not additional pose joints.
 body([[shoulderY+.065,.177,.12,lean],[shoulderY+.09,.169,.112,lean]],trim,10);
 tube([0,shoulderY+.035,lean],[0,head[1]-.083,head[2]],.078,.071,skin,1.0);
 sphere(head,.115,.145,.112,skin,true);
 for(const side of [-1,1])sphere([side*.116,head[1]-.015,head[2]],.024,.043,.025,skin);
 // Sort geometry from farthest to nearest, so limbs occlude naturally.
 faces.sort((a,b)=>b.depth-a.depth);for(const f of faces)poly(c,f.ps,f.fill,f.fill,.48);
 const number=P([0,mix(hipY,shoulderY,.58),lean*.65-.147]);c.font='900 '+Math.max(9,scale*.20)+'px system-ui';c.textAlign='center';c.textBaseline='middle';c.fillStyle='#effaff';c.strokeStyle=blue?'#174376':'#752d3a';c.lineWidth=Math.max(.7,scale*.018);c.strokeText(jerseyNumber??(blue?'2':'8'),number.x,number.y);c.fillText(jerseyNumber??(blue?'2':'8'),number.x,number.y);
 if(!back){const eye=P([0,head[1]+.012,head[2]-.107]);for(const s of [-1,1])circle(c,eye.x+s*scale*.043,eye.y,Math.max(.65,scale*.009),'#211b1a');const mouth=P([0,head[1]-.063,head[2]-.094]);stroke(c,[{x:mouth.x-scale*.026,y:mouth.y},{x:mouth.x+scale*.026,y:mouth.y}],'#623b36',Math.max(.6,scale*.010))}
 if(blue&&controlled){const y=p.y+scale*.14;ellipse(c,p.x,y,scale*.40,scale*.078,'#56bdff38');c.strokeStyle='#c0e9ff';c.lineWidth=Math.max(1.6,scale*.022);c.beginPath();c.ellipse(p.x,y,scale*.43,scale*.09,0,0,TAU);c.stroke()}
}
function ball(c,g,x,y,z,axis){
 const p=g.point(x,y,z);if(p.depth<.65)return;
 projectShadow(c,g,x,z,.20);const r=clamp(p.s*BALL_R,5,g.h*.085);
 // Same exact pose object delivered to the separate gesture coach.
 root.BallZLivingBall?.draw?.(c,p.x,p.y,r,axis);
}
function shotPosition(origin,u,offset=0,depth=0){u=clamp(u,0,1);return {x:mix(origin.x,offset,u),y:mix(origin.y,RIM_Y,u)+Math.sin(Math.PI*u)*1.80,z:mix(origin.z,RIM_Z+clamp(depth,-1.12,.32),u)}}
function shotFlightPosition(origin,feedback,result){
 const offset=result?.offset||0,depth=result?.depth||0,hit=shotPosition(origin,feedback/.78,offset,depth);
 if(feedback<=.78)return hit;
 const elapsed=feedback-.78;
 if(result?.make===false){
  const rim=result.contact||result.kind==='rim-out'||result.kind==='long',side=Math.sign(offset),
   lateral=result.kind==='wide'||result.kind==='rim-out'?1.45:.25,
   rebound=result.kind==='long'||result.kind==='short'?-.9:rim?-.65:.35;
  return {x:offset+side*elapsed*lateral,y:Math.max(BALL_R,RIM_Y+(rim?1.45:0)*elapsed-4.9*elapsed*elapsed),z:hit.z+elapsed*rebound}
 }
 return {x:mix(offset,0,clamp(elapsed/.18,0,1)),y:Math.max(BALL_R,RIM_Y-elapsed*2.25),z:mix(hit.z,RIM_Z,clamp(elapsed/.18,0,1))}
}
function aimReticle(c,g,m){
 const p=g.point(m.shotOffset,RIM_Y+.045,RIM_Z),r=clamp(p.s*.16,5,11),color=m.aimOnTarget?'#d9ff91':'#ffdf9f';
 c.beginPath();c.arc(p.x,p.y,r,0,TAU);c.strokeStyle='#091928';c.lineWidth=4;c.stroke();
 c.beginPath();c.arc(p.x,p.y,r,0,TAU);c.strokeStyle=color;c.lineWidth=2;c.stroke();circle(c,p.x,p.y,Math.max(2,r*.28),color)
}
class CameraScene{
 constructor(){this.reset();this.cache=null;this.floorCache=null}
 reset(){this.ux=this.uz=this.rx=this.rz=this.cx=this.cz=null;this.side=null;this.flip=null;this.origin=null;this.held=null;this.ugait=this.rgait=null;this.offGaits={};this.activeId=this.rivalId=null}
 background(c,g,dp,side){
  const key=g.w+':'+g.h+':'+dp+':'+side+':'+photoReady();if(!this.cache||this.cache.key!==key){const off=root.document.createElement('canvas');off.width=Math.round(g.w*dp);off.height=Math.round(g.h*dp);const x=off.getContext('2d');x.setTransform(dp,0,0,dp,0,0);arena(x,g.w,g.h,side);this.cache={key,off}}
  c.drawImage(this.cache.off,0,0,g.w,g.h)
 }
 floor(c,g,dp,side){
  // The parquet is world-locked but expensive. Cache its projection once
  // the camera settles; reproject only when pan/dolly/zoom meaningfully moves.
  const size=[g.w,g.h,dp].join(':'),key=[size,Math.round(g.cx*100),Math.round(g.cz*100),Math.round(g.f*10),side].join(':');
  if(!this.floorCache||this.floorCache.size!==size){const off=root.document.createElement('canvas');off.width=Math.round(g.w*dp);off.height=Math.round(g.h*dp);this.floorCache={off,size,key:''}}
  const f=this.floorCache;if(f.key!==key){const cx=f.off.getContext('2d');cx.setTransform(dp,0,0,dp,0,0);cx.clearRect(0,0,g.w,g.h);court(cx,g,side);f.key=key}c.drawImage(f.off,0,0,g.w,g.h)
 }
 draw(c,w,h,dp,m,o){
  const {t,dt,feedback,dribbles,pulse,axis,physical,liveOffset,shotStage,dribbleBounce,shotLift=0,noMotion}=o;
  const phase=m.phase,defense=['defend','stop','opponent'].includes(phase),flip=phase==='opponent',attack=m.attackEnd||0,side=flip?1-attack:attack,flow=m.hasRoom&&phase==='drive'?m.driveFraction:clamp(dribbles/m.driveGoal,0,1),drive=mix(m.driveStart,m.driveEnd,flow),
   retreat=m.motionPlay?smooth(m.elapsed/.95):1,rv=defense?(m.liveCourt?m.rivalDepth:mix(.17,.61,smooth(clamp(m.elapsed/4.4,0,1)))):m.liveCourt?Math.max(.10,drive-(['shoot','basket','miss'].includes(phase) ? .075 : .11)):.24;
  const uv=defense?mix(m.driveEnd,.73,retreat):drive,rivalLane=m.liveCourt?m.rivalLane:defense?m.target:Math.abs(m.target)>.20?-m.target:.66;
  let uX=m.lane*LX,uZ=(1-uv)*L,rX=rivalLane*LX,rZ=(1-rv)*L;
  if(flip){uX=-uX;rX=-rX;uZ=L-uZ;rZ=L-rZ}
  const cut=this.side!==side||this.flip!==flip||this.ux===null||m.teamPlay&&this.activeId!==m.activePlayer,lerp=noMotion||cut?1:1-Math.exp(-dt/.10);
  const follow=(old,next,a)=>old===null?next:mix(old,next,a);this.ux=follow(this.ux,uX,lerp);this.uz=follow(this.uz,uZ,lerp);const rivalCut=m.teamPlay&&this.rivalId!==m.rivalPlayer;this.rx=follow(this.rx,rX,rivalCut?1:lerp);this.rz=follow(this.rz,rZ,rivalCut?1:lerp);
  // During active controls, never rotate the camera. Side switches occur
  // only between rounds; a rival basket gets a non-interactive reverse cut.
  const focusX=flip?this.rx:this.ux,focusZ=flip?this.rz:this.uz,camLerp=noMotion||cut?1:1-Math.exp(-dt/.17);
  this.cx=follow(this.cx,focusX,camLerp);this.cz=clamp(follow(this.cz,focusZ,camLerp),focusZ-2.1,focusZ+1.65);
  this.side=side;this.flip=flip;this.activeId=m.activePlayer;this.rivalId=m.rivalPlayer;
  const g=cameraGeometry(w,h,this.cx,this.cz,{guideX:phase==='defend'?m.target*LX:null,team:!!m.teamPlay}),playerShot=phase==='basket'||phase==='miss',scoring=playerShot||phase==='opponent',landed=scoring&&feedback>=.78,made=landed&&phase!=='miss',perfect=phase==='basket'&&landed&&Perfect?.active(m.shotResult,feedback-.78),lit=phase==='shoot'&&(!m.skillShots||m.aimOnTarget)||perfect||phase==='opponent'&&made;
  this.background(c,g,dp,side);this.floor(c,g,dp,side);
  if(phase==='drive'){floorArrow(c,g,this.ux-.65,this.uz+.22,1);if(m.liveCourt)marker(c,g,m.lane*LX,(1-m.driveEnd)*L,.13,!m.crowded,false)}
  if(phase==='shoot')marker(c,g,m.target*LX,(1-m.driveEnd)*L,m.shootTolerance,true,false);
  if(phase==='defend'){marker(c,g,m.target*LX,(1-.73)*L,m.defenseTolerance,m.inDefenseLane&&!m.retreating,true);if(m.retreating)floorArrow(c,g,this.ux-.65,this.uz+.72,-1)}
  if(perfect){
   const p=g.point(0,RIM_Y,RIM_Z),a=g.point(RIM_R,RIM_Y,RIM_Z),b=g.point(0,RIM_Y,RIM_Z-RIM_R),d=g.point(0,RIM_Y,RIM_Z+RIM_R);
   Perfect.draw(c,p.x,p.y,Math.max(5,Math.abs(a.x-p.x)),Math.max(1.8,Math.abs(b.y-d.y)*.5),feedback-.78,m.shotResult.perfectStreak,noMotion);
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
  const people=[{x:this.ux,z:this.uz,team:'you',id:m.activePlayer,number:m.teamPlay?String([2,5,11][m.activePlayer]):null,controlled:true,back:!flip,action:shooting?'shoot':moving?'dribble':gather?'gather':contest?'contest':defense?'defend':'idle',gait:this.ugait,ballY,handSide,handX,shootProgress:progress,noMotion},{x:this.rx,z:this.rz,team:'rival',id:m.rivalPlayer,number:m.teamPlay?String([8,12,23][m.rivalPlayer]):null,back:flip,action:flip?'shoot':rivalGather?'gather':defense?(m.rivalPass?'gather':'dribble'):m.liveCourt&&m.shotPressure>.4&&(phase==='shoot'||playerShot&&feedback<.78)?'contest':'defend',gait:this.rgait,ballY:rivalBallY,shootProgress:rivalGather?.58:progress,noMotion}];
  if(m.teamPlay){
   const wings=m.teamWingIds,possessing=m.passFlight,passTarget=possessing?.to??m.passTarget;
   for(let i=0;i<wings.length;i++){
    const id=wings[i],lane=m.wingLane(id),rid=m.rivalWingIds[i];
    const z0=(1-(defense?.72:drive))*L,markZ=(1-(defense?Math.max(.12,m.rivalDepth-.065):Math.max(.12,drive-(i===0?.055:.165))))*L,xx=lane*LX;
    const markLane=m.rivalWingLane(rid);
    for(const p of [{id,team:'you',number:String([2,5,11][id]),x:xx,z:z0,back:!flip,action:defense?'defend':id===passTarget&&possessing?'gather':'idle',controlled:false},{id:rid,team:'rival',number:String([8,12,23][rid]),x:markLane*LX,z:markZ,back:flip,action:defense?(m.rivalPass?.to===rid?'gather':'idle'):'defend'}]){
     if(flip){p.x=-p.x;p.z=L-p.z}const key=p.team+p.id;this.offGaits[key]=advanceGait(cut?null:this.offGaits[key],p.x,p.z,dt,defense,noMotion);p.gait=this.offGaits[key];p.noMotion=noMotion;p.lite=true;people.push(p)
    }
   }
  }
  people.sort((a,b)=>b.z-a.z);
  const owner=defense&&phase!=='stop'?people.find(p=>p.team==='rival'&&(!m.teamPlay||p.id===m.rivalPlayer)):people.find(p=>p.team==='you'&&(!m.teamPlay||p.id===m.activePlayer));
  let bx=owner.x+(owner.team==='you'?handX:.48),by=owner.team==='you'?ballY:rivalBallY,bz=owner.z+(owner.back?.19:-.19);
  if(!scoring){
   this.origin=null;
   if(phase==='shoot'&&!moving){
    const pose=poseAthlete(owner),hand=pose.hands[1],other=pose.hands[0];
    bx=owner.x+(hand[0]+other[0])*.5;by=(hand[1]+other[1])*.5+.15;bz=owner.z+hand[2]+.08;
    this.held={x:bx,y:by,z:bz};
   }else if(rivalGather){
    const pose=poseAthlete(owner),hand=pose.hands[1],other=pose.hands[0];bx=owner.x+(hand[0]+other[0])*.5;by=(hand[1]+other[1])*.5+.15;bz=owner.z+hand[2]-.08;this.held=null
   }else this.held=null;
  }
  if(phase==='pass'&&m.passFlight){
   const pass=m.passFlight,u=clamp(pass.time/pass.duration,0,1),receiver=people.find(p=>p.team==='you'&&p.id===pass.to);
   if(receiver){bx=mix(owner.x+handX,receiver.x,u);by=1.10+Math.sin(Math.PI*u)*.28;bz=mix(owner.z+.19,receiver.z+.19,u)}
  }
  if(defense&&m.rivalPass){
   const p=m.rivalPass,u=clamp(p.time/p.duration,0,1),receiver=people.find(a=>a.team==='rival'&&a.id===p.to);
   if(receiver){bx=mix(owner.x+.48,receiver.x,u);by=1.10+Math.sin(Math.PI*u)*.26;bz=mix(owner.z-.19,receiver.z-.19,u)}
  }
  if(scoring){
   if(!this.origin||cut){
    const release=poseAthlete({...owner,action:'shoot',shootProgress:.18}),hand=release.hands[1];
    this.origin=playerShot&&this.held&&!cut?this.held:{x:owner.x+hand[0]*.6,y:hand[1]+.15,z:owner.z+hand[2]+.08};
   }
   const result=playerShot?m.shotResult:null,a=shotFlightPosition(this.origin,feedback,result);bx=a.x;by=a.y;bz=a.z;
   if(!landed&&!noMotion){for(let i=4;i>=1;i--){const old=shotPosition(this.origin,Math.max(0,feedback/.78-i*.045),result?.offset||0,result?.depth||0),p=g.point(old.x,old.y,old.z);if(p.depth>.65)circle(c,p.x,p.y,Math.max(1.6,p.s*BALL_R*(1-i*.15)),'rgba(236,248,255,'+(.12-i*.02)+')')}}
  }
  // Painter's ordering prevents the body from hiding the actual Ball2.
  let drawn=false;for(const p of people){if(!drawn&&bz>p.z+.13&&p!==owner){ball(c,g,bx,by,bz,axis);drawn=true}athlete(c,g,p)}
  if(!drawn)ball(c,g,bx,by,bz,axis);
  if(m.teamPlay){
   const receiver=people.find(p=>p.team==='you'&&p.id===(m.passFlight?.to??m.passTarget));
   if(receiver&&(m.canPass||phase==='pass')){
    const v=g.point(receiver.x,0,receiver.z),r=clamp(v.s*.40,11,38);
    c.strokeStyle='#f5df89';c.lineWidth=2;c.beginPath();c.ellipse(v.x,v.y+v.s*.11,r,r*.22,0,0,TAU);c.stroke();
    const tag=g.point(receiver.x,2.05,receiver.z);c.fillStyle='#f9e5a0';c.font='800 '+clamp(tag.s*.17,12,19)+'px system-ui';c.textAlign='center';c.fillText('PASS',tag.x,tag.y)
   }
  }
  hoopNet(c,g,true,lit,made&&!noMotion?Math.sin(feedback*29)*.040:0,perfect);
  if(phase==='shoot'&&m.skillShots&&(!m.timedAim||m.aimLock)&&['settle','ready'].includes(shotStage))aimReticle(c,g,m);
  const u=g.point(this.ux,1.10,this.uz),floor=g.point(this.ux,0,this.uz);
  if(phase==='defend'&&!m.inDefenseLane&&!m.retreating){const dir=m.target>m.lane?1:-1;sideArrow(c,u.x+dir*clamp(u.s*.48,24,50),u.y,dir,clamp(u.s*.31,18,36))}
  if(phase==='defend'&&m.inDefenseLane&&!m.retreating){const r=clamp(floor.s*.44,14,48);c.strokeStyle='#d8ff8c';c.lineWidth=Math.max(3,r*.11);c.beginPath();c.ellipse(floor.x,floor.y+floor.s*.12,r,r*.27,0,-Math.PI/2,-Math.PI/2+TAU*m.defenseProgress);c.stroke()}
  if(phase==='stop'){
   const p=g.point(this.ux,1.0,this.uz),r=clamp(p.s*.65,23,62),life=clamp(feedback/.8,0,1);glow(c,p.x,p.y,r*1.55,'#c5ff6855');c.save();c.globalAlpha=1-life*.62;
   for(let i=0;i<13;i++){const a=i*TAU/13,rad=r*(noMotion?.83:.5+life*.82);circle(c,p.x+Math.cos(a)*rad,p.y+Math.sin(a)*rad,Math.max(2,r*.055),i%2?'#f5e9bb':'#ceff7c')}c.restore()
  }
  return g
 }
}
function paintCard(canvas){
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
}
return {CameraScene,cameraGeometry,shotPosition,shotFlightPosition,advanceGait,poseAthlete,paintCard,L,HALF,LX,RIM_Z,RIM_Y};
});

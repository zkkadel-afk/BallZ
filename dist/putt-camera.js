/* Presentation-only camera profile and visibility correction.
   No changes to the course, ball, shot preview or physics. */
(function(root){
'use strict';
const clamp=(x,l,h)=>Math.max(l,Math.min(h,x)), ease=x=>x*x*(3-2*x);
const states=new WeakMap(),finishStates=new WeakMap();
const reduced=()=>!!root.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
const clover=c=>c?.theme==='meadow'&&!!(c.clover||c.surface);
// Feature coordinates use authored geometry, never an imagined shortcut.
function signature(c){
 if(!clover(c))return null;
 if(c.surface){
  const sf=c.surface,station=c.showcase===13?sf.length*.71:sf.length*.50;
  const p=sf.point(station,0),hit=sf.locate(p.x,p.y,Math.floor(station/sf.ds));
  return {x:p.x,y:p.y,h:hit?.h??p.h??0,kind:'surface'};
 }
 const p=c.pipes?.[0]??c.jump??c.loop??c.deck??c.bridge??c.device??c.bumpers?.[0]??c.cup;
 const x=p.slot??(p.x1!=null?(p.x1+p.x2)/2:p.x),y=p.y;
 return {x,y,h:p===c.deck?p.h:c.height(x),kind:p===c.pipes?.[0]?'portal':p===c.jump?'jump':p===c.loop?'loop':p===c.deck?'upper':p===c.bridge?'bridge':'landmark'};
}
// Each Clover Hills opening frames the challenge and its destination together.
 // Anchors are taken from the existing playable geometry, not a shot prediction.
function story(c){
 if(c?.tour&&!clover(c)){
  const art=root.PuttTourArt?.profile(c),anchors=[];
  const add=(x,y,h=c.height(x),tag='track')=>{if([x,y,h].every(Number.isFinite))anchors.push({x,y,h,tag});};
  // Read the actual geometry, including tee, approach, obstacles and destination.
  add(c.tee.x,c.tee.y,c.height(c.tee.x),'tee');
  for(const q of [126,250,374,498]){const l=c.lane(q);add(q,l.lo,c.height(q),'edge');add(q,l.hi,c.height(q),'edge');}
  for(const h of [...c.sand,...c.water]){add(h.x-h.rx,h.y,c.height(h.x),'bank');add(h.x+h.rx,h.y,c.height(h.x),'bank');add(h.x,h.y-h.ry,c.height(h.x),'bank');add(h.x,h.y+h.ry,c.height(h.x),'bank');}
  for(const b of c.bumpers)add(b.x,b.y,c.height(b.x)+b.r,'obstacle');
  for(const b of c.boosts)add(b.x,b.y,c.height(b.x),'speed pad');
  if(c.loop){add(c.loop.x,c.loop.y,c.height(c.loop.x),'loop base');add(c.loop.x,c.loop.y,c.height(c.loop.x)+108,'loop crown');}
  add(c.cup.x,c.cup.y,c.height(c.cup.x),'cup');add(c.cup.x,c.cup.y,c.height(c.cup.x)+55,'flag');
  // Feature silhouette is behind the green and sets the identity of the opening.
  if(art){const q=255+(art.index%4)*32,l=c.lane(q);add(q,l.lo-6.6/.037,art.feature==='sky'||art.feature==='wheel'?165:125,'scenic landmark');}
  return {hole:art?.index||0,anchors};
 }
 if(!clover(c))return null;
 const anchors=[],h=c.showcase||c.clover,sf=c.surface;
 const add=(x,y,z=c.height(x),tag='feature')=>{if([x,y,z].every(Number.isFinite))anchors.push({x,y,h:z,tag});};
 const feature=(p,extra=0,tag='feature')=>{if(p)add(p.x,p.y,c.height(p.x)+extra,tag);};
 const pipe=()=>{for(const p of c.pipes||[]){feature(p,28,'entrance');add(p.ex,p.ey,c.height(p.ex)+28,'exit');}};
 const deck=()=>{if(c.deck){const d=c.deck;add(c.tee.x,c.tee.y,d.h,'upper tee');add(d.slot,d.y,d.h,'opening');add(d.end,d.y,d.h,'edge');}};
 const device=()=>{const d=c.device;if(d){feature(d,24,'moving obstacle');add(d.x,d.y-d.reach,c.height(d.x),'sweep');add(d.x,d.y+d.reach,c.height(d.x),'sweep');}};
 const rocks=()=>{for(const p of c.bumpers||[])feature(p,p.r*.85,'obstacle');};
 const water=()=>{for(const p of c.water||[]){add(p.x-p.rx,p.y,0,'bank');add(p.x+p.rx,p.y,0,'bank');add(p.x,p.y-p.ry,0,'bank');add(p.x,p.y+p.ry,0,'bank');}};
 const loop=()=>{feature(c.loop,0,'loop base');feature(c.loop,100,'loop crown');};
 const bridge=()=>{const p=c.bridge;if(p){add(p.x1,p.y,c.height(p.x1),'bridge entry');add(p.x2,p.y,c.height(p.x2),'bridge exit');}};
 const at=(fraction,u=0,tag='track')=>{const p=sf.point(sf.length*fraction,u);add(p.x,p.y,p.h,tag);};
 switch(h){
  case 1:device();rocks();break;
  case 2:deck();rocks();break;
  case 3:water();bridge();device();break;
  case 4:rocks();device();break;
  case 5:at(.15);at(.36);at(.49);at(.62);at(.77);break;
  case 6:rocks();device();break;
  case 7:pipe();rocks();break;
  case 8:device();loop();rocks();break;
  case 9:pipe();device();rocks();break;
  case 10:deck();device();rocks();break;
  case 11:at(.14);at(.465,.58,'oak flank');at(.465,-.58,'oak flank');at(.69);break;
  case 12:water();device();rocks();break;
  case 13:at(.17);at(.34);at(.49);at(.64);at(.82);at(.93);break;
  case 14:feature(c.jump,24,'ramp');water();device();break;
  case 15:pipe();device();rocks();break;
  case 16:deck();loop();rocks();break;
  case 17:pipe();device();rocks();break;
  case 18:pipe();device();rocks();break;
  default:return null;
 }
 const pin=sf?.point(sf.pin,0).h??c.height(c.cup.x);
 add(c.cup.x,c.cup.y,pin,'cup');add(c.cup.x,c.cup.y,pin+55,'flag');
 return {hole:h,anchors};
}
// Fit the feature cluster and flag in an unobstructed three-quarter composition
// within the actual renderer field of view, including portrait and ultrawide.
function introPose(c,aspect){
 const route=story(c);if(!route||!Number.isFinite(aspect)||aspect<=0)return null;
 const points=route.anchors.map(p=>[(p.x-320)*.037,p.h*.037,(p.y-210)*.037]);
 const look=[0,1,2].map(k=>(Math.min(...points.map(p=>p[k]))+Math.max(...points.map(p=>p[k])))/2);
 const norm=v=>{const len=Math.hypot(...v);return v.map(n=>n/len);};
 const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
 const dot=(a,b)=>a.reduce((n,v,k)=>n+v*b[k],0);
 // High enough to read both sides of the oak, switchback and crossover.
 const n=norm(clover(c)?[-.28,.91,.66]:[-.18,.63,.85]),f=n.map(v=>-v),r=norm(cross(f,[0,1,0])),u=cross(r,f);
 const lens=Math.tan((aspect<1?72:61)*Math.PI/360);
 const tight=!clover(c),horizontal=tight?.88:.79,vertical=tight?.80:.62;
 let distance=10;
 for(const p of points){const d=p.map((v,k)=>v-look[k]),near=dot(d,n);distance=Math.max(distance,near+Math.abs(dot(d,r))/(lens*aspect*horizontal),near+Math.abs(dot(d,u))/(lens*vertical),near+2);}
 const eye=look.map((v,k)=>v+n[k]*(distance+(tight?.45:1.25)));
 return {eye,look,anchors:route.anchors};
}
// Let the real sink animation finish. Then settle into a quiet cup-level
// composition with space for the existing result card; no replay or delay.
function cupFinish(world,c,o,dt,aim,aspect){
 if(!o.eyesUp||!c.tour||!o.holed||o.camera==='overview'||reduced()){
  finishStates.delete(world);return null;
 }
 let state=finishStates.get(world);
 if(!state||state.course!==c){state={course:c,age:0,heading:world.angle??aim};finishStates.set(world,state);}
 if(!o.paused)state.age+=Math.max(0,dt);
 const weight=ease(clamp((state.age-.37)/.64,0,1));
 if(!weight)return null;
 const x=(c.cup.x-320)*.037,z=(c.cup.y-210)*.037,h=(c.surface?.point(c.surface.pin,0).h??c.height(c.cup.x))*.037;
 const f=[Math.cos(state.heading),0,Math.sin(state.heading)],r=[-f[2],0,f[0]];
 const portrait=aspect<1,dist=portrait?5.0:5.1,high=portrait?3.15:2.95,side=.72;
 const center=[x,h+.17,z],eye=[x-f[0]*dist+r[0]*side,h+high,z-f[2]*dist+r[2]*side];
 const look=[x-f[0]*1.35,h+.12,z-f[2]*1.35];
 return {eye,look,center,weight};
}
function accents(c,b,o){
 if(!clover(c)||o.camera==='overview')return {lift:0,pull:0};
 if(reduced()||!o.rolling||o.holed||b.loopT!=null)return {lift:0,pull:0};
 if(b._ride?.jump||b.fall)return {lift:1.2,pull:1.15};
 if(b._ride)return {lift:.8,pull:.80};
 if(b._lip)return {lift:.53,pull:.35};
 return {lift:0,pull:0};
}
function addressLens(c,b,o,aim){
 if(!o.eyesUp||!c.tour||!o.aim||o.rolling||o.fly||o.paused||o.camera==='overview'||b.upper)return 0;
 const dx=c.cup.x-b.x,dy=c.cup.y-b.y,d=Math.hypot(dx,dy);
 if(d>85||d<.1||c.surface&&c.surface.distance(b)>90)return 0;
 const angle=Math.atan2(dy,dx),offset=Math.abs(Math.atan2(Math.sin(aim-angle),Math.cos(aim-angle)));
 return ease(clamp((85-d)/50,0,1))*ease(clamp((.9-offset)/.5,0,1));
}
function plan(world,c,b,o,dt,aim,native){
 let s=states.get(world);
 if(!s||s.course!==c||o.snap){s={course:c,rolling:false,age:0,start:0,side:0,turn:0,lift:0,pull:0,bank:0,feature:'',hold:0};states.set(world,s);}
 const speed=Math.hypot(b.vx||0,b.vy||0),distance=c.surface?.distance(b)??Math.hypot(b.x-c.cup.x,b.y-c.cup.y);
 const motionReduced=reduced(),active=o.rolling&&!o.holed&&!o.fly&&o.camera!=='overview';
 // Native loop cutaway stays authoritative. Avoid an orbit while mounted on the loop.
 const loop=!!c.loop&&(b.loopT!=null||(!b.looped&&c.loop.x-b.x<125&&c.loop.x-b.x>-45));
 if(active&&!s.rolling){s.start=distance;s.age=0;s.side=0;s.turn=0;s.bank=b.banks||0;s.feature=b.routeFeature||'';s.hold=0}
 const wanted=accents(c,b,o);
 if(active&&clover(c)&&!motionReduced&&!o.paused){
  if((b.banks||0)>s.bank||b.routeFeature&&b.routeFeature!==s.feature)s.hold=.66;
  s.bank=b.banks||0;s.feature=b.routeFeature||'';s.hold=Math.max(0,s.hold-dt);
  if(s.hold&&b.loopT==null){wanted.lift=Math.max(wanted.lift,.62);wanted.pull=Math.max(wanted.pull,.65)}
 }else s.hold=0;
 if(!o.paused){const blend=motionReduced?1:1-Math.exp(-dt*8);s.lift+=(wanted.lift-s.lift)*blend;s.pull+=(wanted.pull-s.pull)*blend}
 const lens={lift:s.lift,pull:s.pull};
 s.rolling=active;
 if(!active){s.side=0;s.turn=0;return {heading:native,bearing:native,glide:0,...lens};}
 if(!o.paused)s.age+=dt;
 const old=world.angle??aim,track=s.start>85&&distance>53&&speed>28&&!b._lip&&!loop;
 const frame=c.surface?.frame((b.station??40)+clamp(speed*.15,12,65));
 const along=frame?(frame.tx*b.vx+frame.ty*b.vy)/Math.max(1,speed):0,bias=frame&&!c.surface.island?clamp(along*2,0,.6):0;
 const dest=Math.atan2(b.vy*(1-bias)+(frame?.ty||0)*speed*bias,b.vx*(1-bias)+(frame?.tx||0)*speed*bias);
 const delta=Math.atan2(Math.sin(dest-old),Math.cos(dest-old));
 const goal=track?clamp(delta*4.1,motionReduced?-1.25:-2.35,motionReduced?1.25:2.35):0;
 s.turn+=(goal-s.turn)*(1-Math.exp(-dt*12));
 const heading=old+s.turn*dt;
 const arc=motionReduced||loop||s.start<=165?0:ease(clamp((153-distance)/114,0,1))*.23;
 s.side+=(arc-s.side)*(1-Math.exp(-dt*6));
 const glide=motionReduced||loop||s.start<=85?0:ease(clamp(s.age*2.5,0,1))*clamp(speed/460,0,1);
 return {heading,bearing:heading+s.side,glide,...lens};
}
// Broad-phase grid of the original render triangles, once per loaded scene.
// It includes rails, rocks, plants and structures; never alters course collision.
function visibilityIndex(data){
 const size=1.6,cells=new Map(),wide=[];
 for(let i=0;i<data.length;i+=30){
  const mat=data[i+9];
  if(mat===9||mat===5||mat===7||mat===28||mat===32)continue;
  const x0=data[i],y0=data[i+1],z0=data[i+2],x1=data[i+10],y1=data[i+11],z1=data[i+12],x2=data[i+20],y2=data[i+21],z2=data[i+22];
  if(Math.max(y0,y1,y2)<-.25)continue;
  const loX=Math.floor(Math.min(x0,x1,x2)/size),hiX=Math.floor(Math.max(x0,x1,x2)/size),loZ=Math.floor(Math.min(z0,z1,z2)/size),hiZ=Math.floor(Math.max(z0,z1,z2)/size);
  if((hiX-loX+1)*(hiZ-loZ+1)>64){wide.push(i);continue}
  for(let x=loX;x<=hiX;x++)for(let z=loZ;z<=hiZ;z++){const key=x+','+z;let a=cells.get(key);if(!a)cells.set(key,a=[]);a.push(i)}
 }
 return {data,size,cells,wide};
}
function obstructed(index,eye,ball){
 if(!index)return false;
 if(Array.isArray(index))return index.some(i=>obstructed(i,eye,ball));
 const {data,size,cells,wide}=index,dx=ball[0]-eye[0],dy=ball[1]-eye[1],dz=ball[2]-eye[2],len=Math.hypot(dx,dy,dz);
 if(len<.4)return false;
 const seen=new Set();
 function hits(i){
  if(seen.has(i))return false;seen.add(i);
  // Möller–Trumbore, finite segment. Stop before the visible sphere.
  const ax=data[i],ay=data[i+1],az=data[i+2],ux=data[i+10]-ax,uy=data[i+11]-ay,uz=data[i+12]-az,vx=data[i+20]-ax,vy=data[i+21]-ay,vz=data[i+22]-az;
  const px=dy*vz-dz*vy,py=dz*vx-dx*vz,pz=dx*vy-dy*vx,det=ux*px+uy*py+uz*pz;
  if(Math.abs(det)<1e-9)return false;
  const rx=eye[0]-ax,ry=eye[1]-ay,rz=eye[2]-az,u=(rx*px+ry*py+rz*pz)/det;
  if(u<0||u>1)return false;
  const qx=ry*uz-rz*uy,qy=rz*ux-rx*uz,qz=rx*uy-ry*ux,v=(dx*qx+dy*qy+dz*qz)/det;
  if(v<0||u+v>1)return false;
  const t=(vx*qx+vy*qy+vz*qz)/det;
  return t>0&&t<1-.18/len;
 }
 // Check grid cells intersecting the finite segment's bounds. No missed corner crossings.
 const minX=Math.floor(Math.min(eye[0],ball[0])/size),maxX=Math.floor(Math.max(eye[0],ball[0])/size),minZ=Math.floor(Math.min(eye[2],ball[2])/size),maxZ=Math.floor(Math.max(eye[2],ball[2])/size);
 for(let x=minX;x<=maxX;x++)for(let z=minZ;z<=maxZ;z++){
  const batch=cells.get(x+','+z);if(batch?.some(hits))return true;
 }
 return wide.some(hits);
}
// During address, avoid partial occlusion of a ball beside a gate post,
 // not just a blocked ray through its center. Three short rays track the
 // visible ball silhouette without changing the shot line or physics.
function clearView(index,eye,look,ball,options={}){
 const margin=options.margin||0;
 function covered(e){
  if(obstructed(index,e,ball))return true;
  if(!margin)return false;
  const dx=e[0]-ball[0],dz=e[2]-ball[2],len=Math.hypot(dx,dz)||1;
  const sx=-dz/len*margin,sz=dx/len*margin;
  return obstructed(index,e,[ball[0]+sx,ball[1],ball[2]+sz])||
    obstructed(index,e,[ball[0]-sx,ball[1],ball[2]-sz]);
 }
 if(!index||!covered(eye))return {eye,look,blocked:false};
 const dx=eye[0]-ball[0],dz=eye[2]-ball[2],dy=eye[1]-ball[1];
 // Prefer a small lift, then shorten the boom; do not orbit through the shot line.
 let fallback=!obstructed(index,eye,ball)?{eye,look,blocked:true}:null;
 function candidate(e,weight){
  const pose={eye:e,look:look.map((v,i)=>v*(1-weight)+ball[i]*weight),blocked:false};
  if(!covered(e))return pose;
  if(margin&&!fallback&&!obstructed(index,e,ball))fallback={...pose,blocked:true};
  return null;
 }
 for(const [pull,lift] of [[1,.75],[1,1.45],[.82,1.6],[.63,1.35],[.52,.65],[.38,.35],[.78,2.45],[.55,2.8]]){
  const e=[ball[0]+dx*pull,ball[1]+Math.max(.85,dy*pull+lift),ball[2]+dz*pull];
  const safe=candidate(e,.22);if(safe)return safe;
 }
 // If a foreground structure defeats a vertical lift, try a short shoulder
 // shift on either side. It never changes the locked shot or rotates the course.
 if(options.shoulder&&!reduced()){
  const length=Math.hypot(dx,dz)||1,sx=-dz/length,sz=dx/length;
  for(const side of [-.62,.62,-1.12,1.12]){
   const e=[ball[0]+dx*.72+sx*side,ball[1]+Math.max(1.15,dy*.72+1.35),ball[2]+dz*.72+sz*side];
   const safe=candidate(e,.28);if(safe)return safe;
  }
 }
 return fallback||{eye,look,blocked:true};
}
function ghostPoints(record){
 if(!record?.frames?.length)return [];
 const frames=record.frames;
 const out=[];let last=null;
 for(const {b:p} of frames){if(p._ride||p.fall||p.loopT!=null)continue;if(!last||Math.hypot(p.x-last.x,p.y-last.y)>=13){out.push(p);last=p;if(out.length>=90)break}}
 return out;
}
function paintGhost(m,c,o){
 if(!o.ghost?.length||o.holed||!clover(c))return;
 const {X,Z}=root.BallZGolfWorld.math;
 for(const p of o.ghost){const h=Number.isFinite(p.h)?p.h:c.height(p.x);if(!Number.isFinite(h))continue;
  m.disc(X(p.x),h*.037+.066,Z(p.y),.048,'#91d2ee',7,9);
 }
}
function paintGhostMap(g,c,o){
 if(!o.ghost?.length||o.holed||!clover(c))return;
 g.save();g.strokeStyle='#b1def6';g.fillStyle='#b1def6';g.globalAlpha=.78;g.lineWidth=2;
 for(const p of o.ghost){g.beginPath();g.arc(p.x,p.y,2.7,0,Math.PI*2);g.fill()}g.restore();
}
root.PuttCamera={plan,addressLens,clover,signature,story,introPose,cupFinish,accents,visibilityIndex,obstructed,clearView,ghostPoints,paintGhost,paintGhostMap};
if(typeof module!=='undefined')module.exports=root.PuttCamera;
})(globalThis);

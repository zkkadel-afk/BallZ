/* Original BallZ renderer: sculpted scenery, original photographic plant impostors,
   region-specific architecture, sunlight and shadow mapping. Physics stays in golf-game.js. */
(function(root){
'use strict';
if(typeof module!=='undefined'&&!root.CloverArt){try{require('./clover-art.js')}catch(e){if(e.code!=='MODULE_NOT_FOUND')throw e;}}
if(typeof module!=='undefined'&&!root.PuttTourArt){try{require('./tour-art.js')}catch(e){if(e.code!=='MODULE_NOT_FOUND')throw e;}}
const S=.037, SHADOW_SIZE=2048, TAU=Math.PI*2, clamp=(n,a,b)=>Math.max(a,Math.min(b,n));
const X=x=>(x-320)*S,Z=y=>(y-210)*S;
const flagPose=c=>({x:X(c.cup.x),y:c.tour?(c.surface?.point(c.surface.pin,0).h??c.height(c.cup.x))*S:0,z:Z(c.cup.y)});
const V=(x,y,z)=>[x,y,z], add=(a,b)=>a.map((v,i)=>v+b[i]),sub=(a,b)=>a.map((v,i)=>v-b[i]),mul=(a,s)=>a.map(v=>v*s),dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0),cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]],norm=a=>mul(a,1/(Math.hypot(...a)||1));
const rgb=h=>{if(Array.isArray(h))return h;return [parseInt(h.slice(1,3),16)/255,parseInt(h.slice(3,5),16)/255,parseInt(h.slice(5,7),16)/255]};
const tint=(c,a)=>rgb(c).map(v=>clamp(v*a,0,1));
const mix=(a,b,t)=>a.map((v,i)=>v+(b[i]-v)*t);
function rng(seed){return ()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296}}
// Cosmetic green depth and physically coherent rolling orientation.
function sandLift(course,x,y){if(!course.tour)return 0;for(const h of course.sand){const r=Math.hypot((x-h.x)/h.rx,(y-h.y)/h.ry);if(r<1){const t=clamp((1-r)/.20,0,1);return -.118*t*t*(3-2*t);}}return 0;}
const basisDefault=()=>[[1,0,0],[0,1,0],[0,0,1]];
function rollBasis(basis,dx,dz,r=.30){const d=Math.hypot(dx,dz);if(d<1e-7||d>2.5)return basis;
 const k=[dz/d,0,-dx/d],angle=d/r,c=Math.cos(angle),s=Math.sin(angle);
 return basis.map(v=>norm(add(add(mul(v,c),mul(cross(k,v),s)),mul(k,dot(k,v)*(1-c)))));
}
function sinkPose(from,cup,t){const f=clamp(t/.18,0,1),g=clamp((t-.045)/.30,0,1),ease=f*f*(3-2*f);return [from[0]+(cup[0]-from[0])*ease,cup[1]+.30-.69*g*g,from[2]+(cup[2]-from[2])*ease];}
let cachedBall=null;
function ballMesh(m,basis,x,y,z,r){
 if(!cachedBall){
  const color=i=>rgb((i===10||i===13)?'#c8d3a0':i===11||i===12?'#92cb52':i<11?'#f6f4ec':'#eff2f7'),unit=(i,j)=>{const t=i/26*Math.PI,a=j/44*TAU;return [Math.sin(t)*Math.cos(a),Math.cos(t),Math.sin(t)*Math.sin(a)];};
  // Equal-sized high-resolution sphere mesh, cached once across frames.
  const arr=[];for(let i=0;i<26;i++)for(let j=0;j<44;j++){const a=unit(i,j),b=unit(i+1,j),c=unit(i+1,j+1),d=unit(i,j+1),rgb=color(Math.floor(i*24/26));for(const n of [a,b,c,a,c,d])arr.push(...n,...rgb);}
  cachedBall=new Float32Array(arr);
 }
 const a=basis[0],b=basis[1],c=basis[2],data=m.data;
 for(let j=0;j<cachedBall.length;j+=6){const i=cachedBall[j],k=cachedBall[j+1],l=cachedBall[j+2],nx=a[0]*i+b[0]*k+c[0]*l,ny=a[1]*i+b[1]*k+c[1]*l,nz=a[2]*i+b[2]*k+c[2]*l;data.push(x+r*nx,y+r*ny,z+r*nz,nx,ny,nz,cachedBall[j+3],cachedBall[j+4],cachedBall[j+5],5);}
}
function aimGuideShape(course,ball,angle,guide=100){
 const distance=course.surface?.distance(ball)??Math.hypot(course.cup.x-ball.x,course.cup.y-ball.y);
 const max=Math.min(distance*.86,(guide*.028/S)*Math.min(1,Math.sqrt(distance/400)));
 const start=9.4,room=max-start;
 if(!Number.isFinite(max)||room<1.2)return null;
 const cos=Math.cos(angle),sin=Math.sin(angle),point=(length,width)=>[ball.x+cos*length-sin*width,ball.y+sin*length+cos*width];
 const valid=([x,y])=>{if(course.surface||ball.upper)return root.CloverCourseView?.height(course,ball,x,y)!=null;if(x<30||x>610||y<30||y>390)return false;if(!course.tour)return true;const lane=course.lane(x);return x>=40&&x<=600&&y>=lane.lo+1.6&&y<=lane.hi-1.6;};
 const shaft=Math.min(3.9,room*.19),wide=Math.min(6.5,room*.28);
 const safe=(l,w)=>valid(point(l,w))&&valid(point(l,-w));if(!safe(start,shaft))return null;
 let reach=start;
 const steps=Math.max(1,Math.ceil(room/2.4));
 for(let i=1;i<=steps;i++){const l=start+room*i/steps;if(!safe(l,Math.min(shaft,(max-l)*.55+.12)))break;reach=l;}
 const span=reach-start;if(span<1.2)return null;
 const head=Math.min(12.4,span*.42),end=reach-head;
 const headWidth=Math.min(wide,span*.28,Math.sqrt(Math.max(0, distance*distance-end*end)));
 // If the arrowhead would cross a rail, narrow it rather than pointing outside the playable lane.
 let hw=headWidth;while(hw>.12&&!safe(end,hw))hw*=.6;
 const width=Math.min(shaft,span*.18);
 return {start,end,reach,width,headWidth:hw,point,distance};
}
// A close-range direction indicator is deliberately independent of the
// ball-to-cup gap. It is a pointer (not a path or a power prediction).
function closeAim(course,ball){
 const d=course.surface?.distance(ball)??Math.hypot(course.cup.x-ball.x,course.cup.y-ball.y);
 return !ball.upper&&d>0&&d<92;
}
const closeArrowOutline=[[-.5,-.13],[-.5,.13],[.02,.13],[.02,.31],[.5,0],[.02,-.31],[.02,-.13]];
const closeArrowFill=[[-.43,-.08],[-.43,.08],[.08,.08],[.08,.21],[.40,0],[.08,-.21],[.08,-.08]];
function drawCloseMapArrow(g,b,angle,locked){
 // Point toward the ball from behind, keeping both the ball and cup clear.
 const f=[Math.cos(angle),Math.sin(angle)],side=[-f[1],f[0]],scale=31;
 for(const [vertices,color] of [[closeArrowOutline,'#153a2c'],[closeArrowFill,locked?'#c9ff5c':'#fffde5']]){
  g.fillStyle=color;g.beginPath();
  vertices.forEach(([u,v],i)=>{const x=b.x+f[0]*(u*scale-29)+side[0]*v*scale,y=b.y+f[1]*(u*scale-29)+side[1]*v*scale;if(i===0)g.moveTo(x,y);else g.lineTo(x,y);});
  g.closePath();g.fill();
 }
}
function paintCloseArrow(m,world,pos,angle,locked){
 // Place a screen-facing, world-anchored arrow just above the ball. Even
 // looking straight down the aim line, there is a readable arrowhead.
 const forward=[Math.cos(angle),0,Math.sin(angle)];
 const dx=dot(forward,world.right),dy=dot(forward,world.up);
 const len=Math.hypot(dx,dy),u=len>.001?dx/len:0,v=len>.001?dy/len:1;
 const along=add(mul(world.right,u),mul(world.up,v)),across=add(mul(world.right,-v),mul(world.up,u));
 const depth=dot(sub(pos,world.eye),world.dir);
 if(depth<=.1)return;
 const height=world.canvas.getBoundingClientRect().height||600;
 const size=clamp(2*depth*Math.tan(world.fov/2)/height*clamp(height*.060,38,62),.64,2.1);
 const center=add(add(pos,mul(world.up,.34+size*.52)),mul(world.dir,-.12));
 const at=(p,front=0)=>add(add(add(center,mul(along,p[0]*size)),mul(across,p[1]*size)),mul(world.dir,-front));
 const paint=(verts,color,front)=>{const p=verts.map(v=>at(v,front));m.quad(p[0],p[1],p[2],p[6],color,7);m.tri(p[3],p[4],p[5],color,7);};
 paint(closeArrowOutline,'#153a2c',0);paint(closeArrowFill,locked?'#c9ff5c':'#fffde5',.012);
}
// A strength ribbon is a gauge, not a trajectory or a stopping-distance
// promise. Its fixed axis is the locked aim; shorter movements are expanded
// for delicate putts without changing the launch model or input gain.
function strengthFraction(power){return Math.sqrt(clamp((Number(power)-4)/96,0,1))}
function strengthGuideShape(c,b,a,guide,power,pace){
 const shape=aimGuideShape(c,b,a,guide);if(!shape)return null;
 const {point,start,width}=shape;
 // Conservatively end the gauge at a static solid or portal mouth. Never
 // bridge a discontinuity, or change the gauge according to a moving gate.
 const stops=[...(c.bumpers||[]),...(c.pipes||[])];
 const safe=([x,y])=>{
  if(stops.some(q=>Math.hypot(x-q.x,y-q.y)<q.r+2))return false;
  // A water hazard is not putting space unless the authored bridge covers it.
  const bridge=c.bridge,overBridge=bridge&&x>=bridge.x1&&x<=bridge.x2&&Math.abs(y-bridge.y-(x-bridge.x)*bridge.slope)<=bridge.half-1;
  return b.upper||overBridge||!(c.water||[]).some(q=>q.rx&&q.ry&&Math.hypot((x-q.x)/q.rx,(y-q.y)/q.ry)<1.025);
 };
 let reach=start;
 for(let l=start;l<=shape.reach+.001;l+=.8){
  if(!safe(point(l,0))||!safe(point(l,width))||!safe(point(l,-width)))break;
  reach=l;
 }
 if(reach-start<1.2)return null;
 const fill=start+(reach-start)*strengthFraction(power);
 const mark=Number.isFinite(pace)?start+(reach-start)*strengthFraction(pace):null;
 return {...shape,reach,fill,mark,width:Math.min(width,(reach-start)*.21)};
}
function drawStrengthMap(g,s){
 if(!s)return;
 const {point,start,reach,fill,mark,width}=s;
 const line=(end,color,w)=>{g.strokeStyle=color;g.lineWidth=w;g.lineCap='round';g.beginPath();g.moveTo(...point(start,0));g.lineTo(...point(end,0));g.stroke()};
 line(reach,'#21483e',Math.max(3,width*2));line(reach,'#a4bdb8',Math.max(1,width*.55));
 if(fill>start+.05)line(fill,'#8fe6ff',Math.max(2,width*1.35));
 // The stationary pale end-cap is the full strength reference.
 if(mark!=null){
  const z=Math.min(2,(reach-start)*.13),w=width*.9,q=[point(Math.max(start,mark-z),0),point(mark,w),point(Math.min(reach,mark+z),0),point(mark,-w)];
  g.fillStyle='#ffd77f';g.beginPath();g.moveTo(...q[0]);for(const v of q.slice(1))g.lineTo(...v);g.closePath();g.fill();
 }
 const q=point(reach,0);g.strokeStyle='#fff9dc';g.lineWidth=1.8;g.beginPath();g.arc(q[0],q[1],Math.max(1.4,width*.58),0,TAU);g.stroke();
}
function drawMapGuide(g,c,b,a,options={}){
 if(options.aim===false||options.holed)return;
 // Preview dots describe actual simulated travel; the solid pointer is only direction.
 if(options.points?.length){g.save();g.strokeStyle='#faffdf';g.lineWidth=3;g.fillStyle='#eeffb8';for(const q of options.points.slice(1)){g.beginPath();g.arc(q.x,q.y,2.2,0,TAU);g.fill();}if(options.showEnd&&options.points.length>1){const p=options.points.at(-1);if(Math.hypot(p.x-b.x,p.y-b.y)>11){g.setLineDash([]);g.beginPath();g.arc(p.x,p.y,8,0,TAU);g.stroke()}}g.restore();}
 if(Number.isFinite(options.charge)){g.save();drawStrengthMap(g,options.strength!==undefined?options.strength:strengthGuideShape(c,b,a,options.guide||100,options.charge,options.pace));g.restore();if(closeAim(c,b))drawCloseMapArrow(g,b,a,true);return;}
 if(closeAim(c,b)){drawCloseMapArrow(g,b,a,options.locked);return;}
 const shape=aimGuideShape(c,b,a,options.guide||100);if(!shape)return;
 const {point,start,end,reach,width,headWidth}=shape;
 const polygon=(verts,fill)=>{g.fillStyle=fill;g.beginPath();g.moveTo(...verts[0]);for(const v of verts.slice(1))g.lineTo(...v);g.closePath();g.fill();};
 polygon([point(start,-width),point(start,width),point(end,width*.66),point(end,headWidth),point(reach,0),point(end,-headWidth),point(end,-width*.66)],'#183f2a');
 polygon([point(start,-width*.63),point(start,width*.63),point(end,width*.45),point(end,headWidth*.82),point(reach,0),point(end,-headWidth*.82),point(end,-width*.45)],'#dcff74');
}
const palettes={
 meadow:{sky:'#a5d9ef',fog:'#b5d9bd',land:'#78945a',grass:'#78b343',dark:'#427b39',rail:'#8e6a4d',trim:'#c5b292',wall:'#9f7c59',tree:'#398e46',tree2:'#79b54a',rock:'#8c9a8e',sand:'#e5c78b',water:'#4baac7',sun:[-.5,.85,.42]},
 desert:{sky:'#73c9e9',fog:'#ecc19b',land:'#bc8b61',grass:'#9da64e',dark:'#667335',rail:'#956b4e',trim:'#d0b38e',wall:'#ac7954',tree:'#4c9251',tree2:'#8ab04e',rock:'#bc7951',sand:'#e9c98b',water:'#43a8be',sun:[-.5,.85,.42]},
 lagoon:{sky:'#7bd4ee',fog:'#83d6d0',land:'#719eaa',grass:'#64b87d',dark:'#368967',rail:'#ad7038',trim:'#f3d289',wall:'#ce9657',tree:'#329e65',tree2:'#81c95e',rock:'#85a6ad',sand:'#eed5a2',water:'#20b5c2',sun:[-.54,.82,.45]},
 sunset:{sky:'#edb48f',fog:'#d3aa91',land:'#9e9066',grass:'#9eaf58',dark:'#667e3a',rail:'#82624a',trim:'#c9b293',wall:'#b48a64',tree:'#a19145',tree2:'#cfad5c',rock:'#94706a',sand:'#efd198',water:'#6095bd',sun:[-.82,.42,.2]},
 night:{sky:'#394c80',fog:'#526b8e',land:'#354c56',grass:'#60a77c',dark:'#34766b',rail:'#4d7693',trim:'#96d5d2',wall:'#596e91',tree:'#28666b',tree2:'#4c9691',rock:'#68798d',sand:'#d4c1a1',water:'#429abd',sun:[-.42,.75,.5]}
};
class Mesh{
 constructor(){this.data=[];this.photographic=true;this.plants=0;this.volumes=0}
 plant(x,y,z,width,height,kind=0,shade=1){
  if(!this.photographic)return;this.plants++;if(this.landCourse&&y<0&&this.theme!=='lagoon'&&this.theme!=='sunset'&&this.landCourse.name!=='Mill Pond'&&laneDistance(this.landCourse,x,z)>1.8)y=Math.max(y,landHeight(this.landCourse,x,z));if((this.theme==='lagoon'||this.theme==='sunset')&&kind===2){y=Math.max(y,-.323);}
  // Near the course, build a true spatial tree with a branched trunk and
  // fixed leaf-cluster planes. Distant trees retain lightweight impostors.
  if(this.landCourse&&kind<=4&&kind!==3&&this.volumes<9&&laneDistance(this.landCourse,x,z)<6.8&&height>2.2){
   this.volumes++;volumeTree(this,x,y,z,width,height,kind,shade);return;
  }
  // UV corners, width, height, color multiplier; vertex shader turns each upright card toward the camera.
  const flip=Math.sin(x*7.7+z*5.71)>0?1:0;for(const [u,v] of [[0,0],[0,1],[1,1],[0,0],[1,1],[1,0]])this.data.push(x,y,z,u,v,flip,width,height,shade,13+kind);
 }
 // Fixed photographic foliage clusters share the existing atlas and shadow pass.
 leaf(center,w,h,az,tilt,kind=1,shade=1){if(this.photographic)leafCard(this,center,w,h,az,tilt,kind,shade);}
 tri(a,b,c,color,mat=0,n=null){const col=rgb(color);const normal=n||norm(cross(sub(b,a),sub(c,a)));for(const p of [a,b,c])this.data.push(...p,...normal,...col,mat);}
 smoothTri(a,b,c,color,mat){const col=rgb(color);for(const v of [a,b,c])this.data.push(...v.p,...v.n,...col,mat);}
 quad(a,b,c,d,col,mat=0,n=null){this.tri(a,b,c,col,mat,n);this.tri(a,c,d,col,mat,n)}
 box(x,y,z,w,h,d,col,mat=0,rot=0){const a=w/2,b=d/2,c=Math.cos(rot),s=Math.sin(rot),at=(i,j,k)=>[x+i*c-k*s,y+j,z+i*s+k*c];const p=[at(-a,0,-b),at(a,0,-b),at(a,0,b),at(-a,0,b),at(-a,h,-b),at(a,h,-b),at(a,h,b),at(-a,h,b)];
  this.quad(p[4],p[7],p[6],p[5],tint(col,1.07),mat);this.quad(p[0],p[1],p[5],p[4],tint(col,.90),mat);this.quad(p[1],p[2],p[6],p[5],tint(col,.84),mat);this.quad(p[2],p[3],p[7],p[6],col,mat);this.quad(p[3],p[0],p[4],p[7],tint(col,.91),mat);}
 disc(x,y,z,r,col,mat=0,n=36,ratio=1){for(let i=0;i<n;i++){let a=i/n*TAU,b=(i+1)/n*TAU;this.tri([x,y,z],[x+Math.cos(b)*r,y,z+Math.sin(b)*r*ratio],[x+Math.cos(a)*r,y,z+Math.sin(a)*r*ratio],col,mat,[0,1,0])}}
 ring(x,y,z,r1,r2,col,mat=0,n=36){for(let i=0;i<n;i++){let a=i/n*TAU,b=(i+1)/n*TAU,p=(r,t)=>[x+Math.cos(t)*r,y,z+Math.sin(t)*r];this.quad(p(r1,a),p(r1,b),p(r2,b),p(r2,a),col,mat,[0,1,0])}}
 cyl(x,y,z,r1,r2,h,col,mat=0,n=12,rot=0){for(let i=0;i<n;i++){let a=i/n*TAU+rot,b=(i+1)/n*TAU+rot,p=(r,t,y0)=>[x+Math.cos(t)*r,y0,z+Math.sin(t)*r];let shade=.92+.10*Math.sin(i*2.33);this.quad(p(r1,a,y),p(r2,a,y+h),p(r2,b,y+h),p(r1,b,y),tint(col,shade),mat);if(r2>0)this.tri([x,y+h,z],p(r2,b,y+h),p(r2,a,y+h),col,mat,[0,1,0]);}}
 sphere(x,y,z,rx,ry,rz,col,mat=0,segments=18,rows=12,faceted=false){for(let i=0;i<rows;i++)for(let j=0;j<segments;j++){const p=(i,j)=>{let th=i/rows*Math.PI,phi=j/segments*TAU;return [x+rx*Math.sin(th)*Math.cos(phi),y+ry*Math.cos(th),z+rz*Math.sin(th)*Math.sin(phi)]};const a=p(i,j),b=p(i+1,j),c=p(i+1,j+1),d=p(i,j+1),cc=faceted?tint(col,.86+.19*Math.sin(i*8+j*4)**2):col; // normals per triangle, fine tessellation for ball
  this.tri(a,c,b,cc,mat);this.tri(a,d,c,cc,mat);}}
 // Smooth ellipsoids for bespoke props: explicit analytic normals, not visibly faceted blobs.
 smoothSphere(x,y,z,rx,ry,rz,col,mat=0,segments=18,rows=10){
  const pt=(i,j)=>{const th=i/rows*Math.PI,phi=j/segments*TAU,a=Math.sin(th)*Math.cos(phi),b=Math.cos(th),c=Math.sin(th)*Math.sin(phi);return {p:[x+rx*a,y+ry*b,z+rz*c],n:norm([a/rx,b/ry,c/rz])}};
  for(let i=0;i<rows;i++)for(let j=0;j<segments;j++){const a=pt(i,j),b=pt(i+1,j),c=pt(i+1,j+1),d=pt(i,j+1);this.smoothTri(a,c,b,col,mat);this.smoothTri(a,d,c,col,mat);}
 }
 // Irregular continuous volume for a tree crown. Shape perturbations avoid
 // seams between uniformly spherical silhouettes, while the shader owns
 // the fine leaf structure.
 leafMass(x,y,z,rx,ry,rz,col,seed,segments=15,rows=9){
  const pt=(i,j)=>{const th=i/rows*Math.PI,phi=j/segments*TAU,a=Math.sin(th)*Math.cos(phi),b=Math.cos(th),c=Math.sin(th)*Math.sin(phi);
    const k=1+.105*Math.sin(5*phi+th*3+seed)*Math.sin(th)+.069*Math.cos(7*phi-th*7+seed*.7)*Math.sin(th)+.042*Math.sin(th*11+phi*3+seed);
    return {p:[x+rx*a*k,y+ry*b*k,z+rz*c*k],n:norm([a/rx,b/ry,c/rz])}};
  for(let i=0;i<rows;i++)for(let j=0;j<segments;j++){const a=pt(i,j),b=pt(i+1,j),c=pt(i+1,j+1),d=pt(i,j+1);this.smoothTri(a,c,b,col,52);this.smoothTri(a,d,c,col,52);}
 }
 beam(a,b,r,col,mat=0,n=8){const dir=norm(sub(b,a)),u=norm(cross(dir,Math.abs(dir[1])>.9?[1,0,0]:[0,1,0])),v=cross(dir,u);for(let i=0;i<n;i++){const p=(q,t)=>add(q,add(mul(u,Math.cos(t)*r),mul(v,Math.sin(t)*r)));let t=i/n*TAU,s=(i+1)/n*TAU;this.quad(p(a,t),p(a,s),p(b,s),p(b,t),col,mat)}}
 rect(x,y,z,w,d,col,mat=0){this.quad([x-w/2,y,z-d/2],[x-w/2,y,z+d/2],[x+w/2,y,z+d/2],[x+w/2,y,z-d/2],col,mat,[0,1,0])}
}
// Fixed leaf clusters use the actual foliage atlas at a canopy-only crop.
// The planes sit on branches in all three axes and neither turn nor flatten
// when switching camera. The irregular mask is shared by both render passes.
function leafCard(m,center,w,h,az,tilt,kind,shade){
 const right=[Math.cos(az),0,Math.sin(az)],up=[-Math.sin(az)*Math.sin(tilt),Math.cos(tilt),Math.cos(az)*Math.sin(tilt)];
 for(const [u,v] of [[0,0],[0,1],[1,1],[0,0],[1,1],[1,0]]){
  const p=add(center,add(mul(right,(u-.5)*w),mul(up,(.5-v)*h)));
  m.data.push(...p,u,v,0,0,0,shade,40+kind);
 }
}
function volumeTree(m,x,y,z,w,h,kind,shade){
 const seed=Math.sin(x*6.27+z*3.14)*10.5,pine=kind===0,willow=kind===4,palm=kind===2;
 const root=[x,y,z],top=[x+.07*w*Math.sin(seed),y+h*(palm?.77:pine?.90:.72),z+.05*w*Math.cos(seed)];
 const bark=palm?'#b29a69':'#807052',radius=w*(palm?.043:.038);
 m.beam(root,top,radius,bark,2,10);
 for(let i=0;i<5;i++){
  const a=seed+i*TAU/5;const tip=[x+Math.cos(a)*radius*2.5,y+.035,z+Math.sin(a)*radius*2.5];
  m.beam(tip,[x,y+h*.105,z],radius*.44,bark,2,6);
 }
 if(palm){
  for(let i=0;i<10;i++){
   const a=seed+i*TAU/10,dir=[Math.cos(a),0,Math.sin(a)];
   const q=add(top,mul(dir,w*.24));q[1]+=h*.06;
   const r=add(top,mul(dir,w*.46));r[1]-=h*.085;
   m.beam(top,q,radius*.38,'#9e8c4c',2,6);
   m.beam(q,r,radius*.17,'#968d49',2,5);
   leafCard(m,q,w*.53,h*.24,a,1.07,2,shade*.94);
   leafCard(m,r,w*.40,h*.27,a+.20,.48,2,shade*.91);
  }return;
 }
 const levels=pine?6:3;
 for(let k=0;k<levels;k++){
  const t=k/Math.max(1,levels-1),n=pine?5:k===2?4:6;
  const yy=y+h*(pine?.29+t*.59:.52+t*.32);
  const reach=w*(pine?(.42-.31*t):(.43-.18*t));
  for(let i=0;i<n;i++){
   const a=seed+i*TAU/n+k*.78,dx=Math.cos(a),dz=Math.sin(a),j=.90+.12*Math.sin(seed+i*4.2+k*2.1);
   const start=[x+(top[0]-x)*t,yy-h*.12,z+(top[2]-z)*t],end=[x+dx*reach*j,yy+h*.055*Math.sin(i*1.7+k),z+dz*reach*j];
   m.beam(start,willow?mix(start,end,.84):end,radius*(pine?.26:willow?.24:.40)*(1-.35*t),bark,2,6);
   const center=add(end,[-dx*w*.10,willow?-h*.10:0,-dz*w*.10]);
   const ww=w*(pine?.43-.16*t:willow?.32:.45)*(j),hh=h*(pine?.24:willow?.43:.29);
   leafCard(m,center,ww,hh,a+.73,willow?.10:.38,kind,shade*(.84+.13*j));
   leafCard(m,add(center,[dx*.08,hh*.07,dz*.08]),ww*.92,hh*.86,a+2.3,willow?.33:1.10,kind,shade*(.89+.11*j));
   if(!pine&&i%2===0)leafCard(m,add(center,[0,hh*.17,0]),ww*.80,hh*.79,a+1.48,1.37,kind,shade*.94);
  }
 }
 leafCard(m,[top[0],y+h*.87,top[2]],w*.43,h*.27,seed,1.26,kind,shade);
 leafCard(m,[top[0],y+h*.88,top[2]],w*.38,h*.28,seed+1.57,.44,kind,shade*.96);
}
function pine(m,x,z,scale,p,seed){const s=scale,y=-.32;if(m.photographic){const drift=.90+.14*Math.sin(seed*3.6);m.plant(x,y,z,s*2.08*drift,s*3.45,0,.87+.12*Math.sin(seed*2.1)**2);return;}m.disc(x+.25,y+.015,z-.1,s*.63,tint(p.land,.70),0,18,.72);m.cyl(x,y,z,s*.10,s*.038,s*2.9,'#806042',2,8);for(let i=0;i<6;i++){let yy=y+.48*s+i*.37*s,r=s*(.83-i*.111),height=s*(.83-i*.05);const base=i%2?tint(p.tree,.92):p.tree;
 m.cyl(x+Math.sin(i*2+seed)*s*.035,yy,z+Math.cos(i*2+seed)*s*.04,r,r*.12,height,base,12,11,seed+i*.3);
 if(i<4){for(let k=0;k<5;k++){const a=k/5*TAU+seed+i*.6,rr=r*.62,bx=x+Math.cos(a)*rr,bz=z+Math.sin(a)*rr;m.cyl(bx,yy+.06*s,bz,r*.45,0,height*.66,k%2?tint(p.tree2,.86):p.tree,12,6,a);}}
 }m.cyl(x,y+2.30*s,z,.24*s,0,.73*s,p.tree2,12,8,seed);}

function palm(m,x,z,s,p,angle){if(m.photographic){m.plant(x,-.32,z,2.50*s,3.9*s,2,.90+.11*Math.sin(angle)**2);return;}const base=[x,-.32,z],top=[x+.25*s,-.32+s*2.4,z+.15*s];m.beam(base,top,.10*s,'#94714a',2,9);for(let i=0;i<5;i++){const q=add(base,mul(sub(top,base),i/5));m.cyl(q[0],q[1],q[2],.118*s,.13*s,.075*s,'#b89661',2,8)}for(let i=0;i<8;i++){let t=i/8*TAU+angle,a=top,b=[top[0]+Math.cos(t)*s*.85,top[1]+s*.38,top[2]+Math.sin(t)*s*.85],c=[top[0]+Math.cos(t)*s*1.75,top[1]-.26*s,top[2]+Math.sin(t)*s*1.75],u=[-Math.sin(t)*.28*s,0,Math.cos(t)*.28*s];m.tri(a,add(b,u),b,p.tree2);m.tri(a,b,sub(b,u),p.tree);m.tri(add(b,u),c,b,p.tree2);m.tri(b,c,sub(b,u),p.tree);}}
function cactus(m,x,z,s){if(m.photographic){m.plant(x,-.32,z,1.08*s,2.6*s,3,.9+.09*Math.cos(x)**2);return;}const col='#559956';m.cyl(x,-.32,z,.2*s,.17*s,2.2*s,col,0,7);m.sphere(x,-.32+2.2*s,z,.18*s,.22*s,.18*s,col,0,8,5,true);for(const sign of [-1,1]){let y=-.32+(sign>0?1.05:.66)*s;m.beam([x,y,z],[x+sign*s*.48,y+.12*s,z],.13*s,col);m.cyl(x+sign*s*.48,y,z,.13*s,.12*s,.65*s,col,0,7);}}
// Architectural kit. Each environment uses its own construction, finish, and roofline.
function lodge(m,x,z,p,rot,w=3.2,d=2.8,h=2.5){
 const theme=m.theme,desert=theme==='desert',tropic=theme==='lagoon',night=theme==='night',sunset=theme==='sunset';
 const g=-.34,bottom=g+.25,eave=bottom+h,roofHeight=desert?.25:tropic?.88:sunset?.96:1.16;
 const body=desert?'#c69e78':tropic?'#e2d4b9':night?'#49535c':sunset?'#d0b99c':'#a3957f',roof=desert?'#ae8157':tropic?'#a34d36':night?'#323f50':sunset?'#737a76':'#555d59';
 const trim=desert?'#e4c7a4':tropic?'#eedabc':night?'#7e91a1':'#e5d9bd',wood=desert?'#875b3e':tropic?'#8d6f53':night?'#303a49':'#645144',stone=desert?'#b59a7c':tropic?'#a8a79a':night?'#59616b':'#aca395';
 const cs=Math.cos(rot),sn=Math.sin(rot),at=(a,y,b)=>[x+a*cs-b*sn,y,z+a*sn+b*cs];
 const box=(a,y,b,W,H,D,col,mat=0)=>{let q=at(a,y,b);m.box(q[0],q[1],q[2],W,H,D,col,mat,rot);};
 const beam=(a,b,r,col,mat=0)=>m.beam(at(...a),at(...b),r,col,mat,8);
 box(0,g,0,w+.22,.24,d+.22,stone,24);box(0,bottom,0,w,h,d,body,desert||tropic?21:night?21:24);
 box(0,bottom+.09,0,w+.10,.11,d+.10,stone,24);
 for(const a of [-w*.5+.07,w*.5-.07])for(const b of [-d*.5+.07,d*.5-.07])box(a,bottom,b,.13,h,.13,trim,21);
 // Recessed windows with headers, sills, real mullions and reflections; each side is furnished.
 const window=(a,y,b,side,ww,hh)=>{
  let q=at(a,y,b),r=rot+(side?(a<0?Math.PI/2:-Math.PI/2):(b<0?Math.PI:0));
  const facade=(dx,dy,dz,W,H,D,col,mat=0)=>{let c=Math.cos(r),s=Math.sin(r);m.box(q[0]+dx*c-dz*s,q[1]+dy,q[2]+dx*s+dz*c,W,H,D,col,mat,r);};
  facade(0,0,0,ww+.13,hh+.12,.10,wood,2);
  facade(0,.065,.057,ww,hh,.07,night?'#e3bd79':'#556d73',night?7:23);
  facade(0,.05,.10,.035,hh,.05,trim,21);facade(0,hh*.54,.10,ww,.035,.05,trim,21);
  facade(0,-.06,.11,ww+.23,.10,.22,stone,24);facade(0,hh+.10,.08,ww+.20,.08,.16,trim,21);
  if(tropic||desert){for(const side of [-1,1]){facade(side*(ww*.5+.13),0,.07,.19,hh+.06,.07,wood,2);for(let j=1;j<6;j++)facade(side*(ww*.5+.13),j*hh/6,.107,.175,.018,.02,trim,0);}}
 };
 for(const b of [-d/2-.015,d/2+.015])for(const a of [-w*.30,w*.30])window(a,bottom+h*.30,b,false,.63,h*.42);
 for(const a of [-w/2-.018,w/2+.018])for(const b of [-d*.24,d*.24])window(a,bottom+h*.31,b,true,.59,h*.41);
 // Paneled central entrance and low terraced steps.
 box(0,bottom,d/2+.026,.85,h*.81,.11,wood,2);box(0,bottom+.09,d/2+.09,.65,h*.69,.07,night?'#8b8272':'#a18e70',2);
 for(const a of [-.19,.19])box(a,bottom+.20,d/2+.13,.235,h*.42,.035,wood,2);
 box(.23,bottom+h*.36,d/2+.18,.06,.07,.05,'#d5b779',25);
 for(let i=0;i<3;i++)box(0,g+i*.08,d/2+.42-i*.1,1.15,.08,.74-i*.16,stone,24);
 if(desert){
  // Southwestern adobe casita, projecting timber vigas, stepped parapets.
  box(0,eave-.07,0,w+.14,.12,d+.14,wood,2);box(0,eave+.05,0,w+.09,.13,d+.1,roof,21);
  for(const sign of [-1,1]){box(sign*w*.5,eave+.10,0,.16,.32,d+.1,body,21);box(0,eave+.10,sign*d*.5,w+.18,.32,.16,body,21);}
  box(0,eave+.38,-d*.5,w*.58,.22,.19,body,21);
  for(let a=-w*.4;a<=w*.42;a+=.47)beam([a,eave-.17,-d*.5-.20],[a,eave-.17,d*.5+.29],.055,wood,2);
 }else{
  // Timber or terracotta pitched roof. Eaves, ridge cap and individual overlapping courses.
  const W=w*.5+.24,D=d*.5+.24,R=eave+roofHeight;
  const roofPoint=(a,t,sign)=>at(a,R-roofHeight*t,sign*D*t);
  const rows=10;
  for(const sign of [-1,1])for(let j=0;j<rows;j++){
   let t=j/rows,u=(j+1)/rows;
   m.quad(roofPoint(-W,t,sign),roofPoint(W,t,sign),roofPoint(W,u,sign),roofPoint(-W,u,sign),tint(roof,j%2?.96:1.05),22);
   beam([-W,R-roofHeight*u+.012,sign*D*u],[W,R-roofHeight*u+.012,sign*D*u],.016,tint(roof,.70),22);
   if(tropic)for(let a=-W+.08;a<W;a+=.18)beam([a,R-roofHeight*t+.013,sign*D*t],[a,R-roofHeight*u+.013,sign*D*u],.018,tint(roof,1.08),22);
  }
  for(const sign of [-1,1]){
   m.tri(at(sign*w/2,eave,-d/2),at(sign*w/2,R,0),at(sign*w/2,eave,d/2),body,21);
   beam([sign*W,eave,-D],[sign*W,R,0],.063,trim,2);beam([sign*W,R,0],[sign*W,eave,D],.063,trim,2);
  }
  beam([-W,R+.025,0],[W,R+.025,0],.055,roof,22);
  for(const sign of [-1,1])beam([-W,eave-.04,sign*D],[W,eave-.04,sign*D],.055,trim,2);
  box(w*.28,eave+.12,-d*.22,.42,roofHeight+.33,.46,stone,24);box(w*.28,eave+roofHeight+.45,-d*.22,.55,.11,.58,trim,24);
  // Small shaded porch, exposed rafters and supporting posts.
  for(const a of [-w*.40,w*.40])box(a,g,d*.5+.63,.105,h*.78,.105,wood,2);
  box(0,bottom+.12,d*.5+.49,w*.92,.13,1.10,wood,2);
  m.quad(at(-w*.48,eave-.05,d*.5),at(w*.48,eave-.05,d*.5),at(w*.48,eave-.42,d*.5+1.05),at(-w*.48,eave-.42,d*.5+1.05),roof,22);
  beam([-w*.48,eave-.43,d*.5+1.06],[w*.48,eave-.43,d*.5+1.06],.055,trim,2);
 }
}
function lantern(m,x,z,night){
 m.cyl(x,-.34,z,.16,.10,.16,'#605b50',25,12);m.cyl(x,-.18,z,.075,.045,1.63,'#5e574b',25,12);
 m.cyl(x,1.45,z,.15,.11,.12,'#5a5147',25,10);
 m.box(x,1.57,z,.25,.38,.25,night?'#f6c77d':'#c9d1c5',night?7:23);
 for(const a of [-.14,.14])for(const b of [-.14,.14])m.box(x+a,1.54,z+b,.023,.42,.023,'#534b42',25);
 m.box(x,1.54,z,.34,.045,.34,'#4e4844',25);m.box(x,1.96,z,.35,.045,.35,'#4e4844',25);
 m.cyl(x,2,z,.25,.035,.22,'#5c554a',25,8,Math.PI/4);m.sphere(x,2.247,z,.045,.055,.045,'#a09073',25,12,7);
}
function rock(m,x,y,z,sx,sy,sz,col,seed=0){
 const closeSize=Math.max(sx,sy,sz),seg=closeSize<.40?11:19,rows=closeSize<.40?7:11,point=(i,j)=>{const t=i/rows*Math.PI,a=j/seg*TAU,f=.97+.09*Math.sin(seed+Math.sin(a*3.0)*1.5+Math.sin(t*4.1))*Math.sin(t);return [x+sx*Math.sin(t)*Math.cos(a)*f,y+sy*Math.cos(t)*(1+.13*Math.sin(j*1.9+i)),z+sz*Math.sin(t)*Math.sin(a)*f]};
 for(let i=0;i<rows;i++)for(let j=0;j<seg;j++){const a=point(i,j),b=point(i+1,j),c=point(i+1,j+1),d=point(i,j+1),shade=.94+.08*Math.sin(j*3.11+i*4.1+seed)**2;const smooth=q=>({p:q,n:norm([(q[0]-x)/(sx*sx),(q[1]-y)/(sy*sy),(q[2]-z)/(sz*sz)])});m.smoothTri(smooth(a),smooth(c),smooth(b),tint(col,shade),10);m.smoothTri(smooth(a),smooth(d),smooth(c),tint(col,shade),10);}
}
// Clover Hills signature set: an original stone mill, wheel, rushing brook, willows and footbridge.
const millSet={x:2.45,z:5.8,wheelX:.37,wheelZ:5.8,wheelY:1.10,wheelR:1.37};
function millTree(m,x,z,s,seed){
 if(m.photographic){m.plant(x,-.32,z,3.30*s,4.0*s,4,.88+.1*Math.sin(seed*1.9)**2);return;}
 const base=[x,-.34,z],top=[x+.18*s,2.65*s,z];m.beam(base,top,.16*s,'#77624a',2,10);
 for(let j=0;j<8;j++){const a=j*TAU/8+seed,q=[x+Math.cos(a)*1.05*s,(2.45+.34*Math.sin(j*2))*s,z+Math.sin(a)*1.05*s];
  m.beam([x,1.45*s,z],q,.055*s,'#816a46',2,7);
  m.sphere(q[0],q[1],q[2],.98*s,.66*s,.87*s,j%2?'#71934c':'#4f8948',12,12,8,true);
  for(let i=0;i<3;i++)m.sphere(q[0]+Math.cos(a+i)*.4*s,q[1]-.48*s-i*.11*s,q[2]+Math.sin(a+i)*.42*s,.25*s,.62*s,.24*s,'#648f43',12,8,6,true);
 }
 m.sphere(top[0],top[1]+.43*s,top[2],1.34*s,.86*s,1.25*s,'#82a153',12,14,8,true);
}
function millWater(m){
 const center=z=>1.0+Math.sin((z-8)*.43)*.75+Math.sin(z*.16)*.18;
 for(let z=-23;z<23;z+=.30){
  let a=center(z),b=center(z+.3),w=.77+.11*Math.sin(z*1.3),v=.77+.11*Math.sin((z+.3)*1.3);
  m.quad([a-w-.2,-.332,z],[b-v-.2,-.332,z+.3],[b+v+.2,-.332,z+.3],[a+w+.2,-.332,z],'#a2a284',3,[0,1,0]);
  m.quad([a-w,-.318,z],[b-v,-.318,z+.3],[b+v,-.318,z+.3],[a+w,-.318,z],'#377f80',4,[0,1,0]);
 }
 for(let i=0;i<44;i++){
  const z=-14+i*.65,x=center(z)+(i%2?1:-1)*(.94+.10*Math.sin(i*2)),s=.14+.09*Math.sin(i*4)**2;
  // Keep stones and reeds off the green, including the crossing.
  if(z>-5.9&&z<3.9)continue;
  m.sphere(x,-.28,z,s*1.4,s*.75,s,'#a2a994',10,8,5,true);
  if(i%4===0)for(let j=0;j<5;j++)m.beam([x+.09*j,-.31,z],[x+.06*j+.10*Math.sin(j),.10+j*.035,z+.14],.012,'#729551',12,5);
 }
}
function millHouse(m){
 const {x,z}=millSet,w=4.05,d=2.9,base=-.34,stone='#9d9f88',cream='#d9caac',timber='#644d38',roof='#5b655d';
 m.box(x,base,z,w,.67,d,stone,24);
 m.box(x,.33,z,w,2.15,d,cream,21);
 // Half-timber frame; the visible upstream and course-facing facades get real details.
 for(const xx of [x-w/2+.06,x,x+w/2-.06]){
  m.box(xx,.35,z-d/2-.012,.135,2.1,.105,timber,2);
  m.box(xx,.35,z+d/2+.012,.135,2.1,.105,timber,2);
 }
 for(const zz of [z-d/2+.06,z,z+d/2-.06])m.box(x-w/2-.012,.35,zz,.105,2.1,.13,timber,2);
 for(const y of [.42,1.70,2.42]){
  m.box(x,y,z-d/2-.02,w+.12,.115,.13,timber,2);
  m.box(x-w/2-.02,y,z,.13,.115,d+.1,timber,2);
 }
 const e=2.52,r=3.73,L=x-w/2-.22,R=x+w/2+.22,B=z-d/2-.22,F=z+d/2+.22;
 m.quad([L,e,B],[R,e,B],[R,r,z],[L,r,z],roof,22);
 m.quad([L,r,z],[R,r,z],[R,e,F],[L,e,F],'#697368',22);
 m.tri([L+.22,e,B+.22],[L+.22,e,F-.22],[L+.22,r,z],cream,0);
 m.tri([R-.22,e,F-.22],[R-.22,e,B+.22],[R-.22,r,z],cream,0);
 for(let i=0;i<11;i++){const zz=B+i*(z-B)/11,yy=e+(r-e)*i/11; m.beam([L,yy+.018,zz],[R,yy+.018,zz],.018,'#3f4f49',0,5);
  const z2=F-i*(F-z)/11;m.beam([L,yy+.018,z2],[R,yy+.018,z2],.018,'#3f4f49',0,5);}
 m.beam([L,r,z],[R,r,z],.062,'#b1a68d',10,8);
 m.box(x+1.17,2.48,z-.58,.49,1.36,.50,'#b1ac99',10);
 m.box(x+1.17,3.82,z-.58,.61,.13,.61,stone,10);
 for(const xx of [x-1.22,x+.98]){
  m.box(xx,.93,z-d/2-.065,.90,.77,.12,timber,2);
  m.box(xx+.01,1.02,z-d/2-.135,.72,.57,.02,'#314c48',0);
  m.box(xx,.99,z-d/2-.16,.045,.60,.035,'#ebd7a6',0);
  m.box(xx,1.28,z-d/2-.16,.70,.045,.035,'#ebd7a6',0);
  m.box(xx-.49,.93,z-d/2-.1,.17,.78,.1,'#74856c',2);
  m.box(xx+.49,.93,z-d/2-.1,.17,.78,.1,'#74856c',2);
  m.box(xx,.85,z-d/2-.19,.88,.14,.31,'#80634a',2);
  for(let j=0;j<6;j++)m.sphere(xx-.32+j*.125,1.02,z-d/2-.23,.07,.09,.07,j%2?'#ebbd58':'#f1d6d1',12,6,4,true);
 }
 m.box(x+.02,.33,z-d/2-.072,.82,1.35,.11,timber,2);
 m.box(x+.02,.4,z-d/2-.14,.67,1.20,.015,'#8c7051',2);
 m.sphere(x+.25,1.01,z-d/2-.17,.04,.04,.04,'#efc879',0,8,6);
 // Mill wheel axle is fixed, wheel mesh turns independently.
 m.beam([millSet.wheelX-.35,millSet.wheelY,z],[x-w/2+.25,millSet.wheelY,z],.132,'#5d4836',2,14);
}
function millWheel(m,now){
 const {wheelX:x,wheelY:y,wheelZ:z,wheelR:r}=millSet,theta=now*.00064;
 const at=(rr,t,dx=0)=>[x+dx,y+rr*Math.cos(t),z+rr*Math.sin(t)];
 for(const dx of [-.25,.25]){
  for(let i=0;i<36;i++){const a=theta+i*TAU/36,b=theta+(i+1)*TAU/36;
   m.quad(at(r,a,dx),at(r,b,dx),at(r-.16,b,dx),at(r-.16,a,dx),'#775838',2,[dx<0?-1:1,0,0]);
   m.quad(at(r-.16,a,dx),at(r-.16,b,dx),at(r-.16,b,dx*.72),at(r-.16,a,dx*.72),'#b5915d',2);
  }
  for(let i=0;i<8;i++){const t=theta+i*TAU/8;m.beam(at(.13,t,dx),at(r-.13,t,dx),.063,'#ad8b55',2,7);}
 }
 for(let i=0;i<14;i++){const t=theta+i*TAU/14;m.quad(at(r,t,-.29),at(r,t,.29),at(r-.34,t,.29),at(r-.34,t,-.29),'#987042',2);}
 m.beam([x-.37,y,z],[x+.37,y,z],.14,'#5a493a',2,12);
}
// V28 landscape system — layered terrain, handcrafted destination scenery and
// ground-level practical lights. Decorative geometry never enters the lane.
function laneDistance(c,x,z){
 const q=x/S+320,zz=z/S+210,l=c.tour?c.lane(clamp(q,40,600)):{lo:30,hi:390};
 return Math.hypot(Math.max(40-q,q-600,0)*S,Math.max(l.lo-zz,zz-l.hi,0)*S);
}
function landHeight(c,x,z){
 const d=laneDistance(c,x,z),s=clamp((d-1.4)/4.5,0,1),ease=s*s*(3-2*s),coastal=c.theme==='lagoon'||c.theme==='sunset';
 if(coastal)return -.345+(Math.sin(x*.51+z*.39)**2*.12+.04)*ease;
 const amplitude=c.theme==='desert'?.98:c.theme==='night'?.40:.62;
 const rise=root.CloverArt?.profile(c)&&c.name!=='Mill Pond'?clamp((d-5.4)/6.8,0,1)**2*(.55+.68*Math.sin(x*.19-z*.26)**2):0;
 return -.352+ease*amplitude*(.25+.53*Math.sin(x*.24+z*.125)**2+.7*Math.cos(z*.29-x*.13)**2)+rise;
}
function organicPatch(m,x,y,z,rx,rz,color,mat,seed){
 const n=32,at=i=>{const a=i*TAU/n,r=1+.10*Math.sin(a*3+seed)+.06*Math.cos(a*5.-seed*.41);return [x+Math.cos(a)*rx*r,y,z+Math.sin(a)*rz*r];};
 for(let i=0;i<n;i++)m.tri([x,y,z],at(i+1),at(i),color,mat,[0,1,0]);
}
function lightStations(c){
 if(!c.tour||c.theme!=='night')return [];
 return [128,306,489].flatMap(x=>[-1,1].map(side=>{
  const l=c.lane(x),z=(side<0?l.lo:l.hi)+side*.64/S;
  return [X(x),landHeight(c,X(x),Z(z))+.79,Z(z),side>0?1:.70];
 }));
}
function bollard(m,q,night){
 const [x,y,z]=q,bottom=y-.79,base=night?'#35444e':'#7b7261';
 m.cyl(x,bottom,z,.105,.095,.055,base,29,18);m.cyl(x,bottom+.05,z,.055,.049,.58,base,29,18);
 m.cyl(x,y-.16,z,.093,.093,.045,base,29,18);
 m.cyl(x,y-.115,z,.071,.071,.092,night?'#c4f4e6':'#e9cba2',night?7:25,20);
 m.cyl(x,y-.023,z,.098,.064,.047,base,29,18);
}
function terraceRock(m,x,y,z,rx,height,rz,color,seed){
 // Mineral ledges rather than smooth identical boulders. Textured vertical
 // strata and rough, asymmetric silhouettes are produced by a real contour.
 const layers=8,segs=22,point=(i,j)=>{
  const t=i/layers,a=j/segs*TAU,edge=1+.10*Math.sin(a*3.0+seed)+.07*Math.cos(a*5.0-seed*.7)+.05*Math.sin(i*1.6+a*4.);
  const r=(1-.35*t+.035*Math.sin(i*2.5+seed+a*1.9))*edge;
  return [x+rx*r*Math.cos(a),y+height*t+.065*Math.sin(a*3+seed+i*.6),z+rz*r*Math.sin(a)];};
 for(let i=0;i<layers;i++)for(let j=0;j<segs;j++){
  const a=point(i,j),b=point(i,j+1),c=point(i+1,j+1),d=point(i+1,j),col=tint(color,.89+.12*Math.sin(i*1.9+seed+j*.12)**2);
  m.quad(a,b,c,d,col,36);
  if(i===layers-1)m.tri(d,c,[x,y+height+.025,z],tint(color,1.06),36,[0,1,0]);
 }
}
function archGarden(m,x,y,z,s,p,seed,kind){
 // Stone arch made of individually beveled voussoirs with a shaded reveal.
 // It stands beside the green, never astride the shot path.
 const radius=1.06*s,h=1.18*s,thick=.35*s,dep=.43*s,rockColor=kind==='coral'?'#c6bca4':'#989783',stoneMat=24;
 for(const side of [-1,1]){
  m.box(x+side*radius,y,z,.47*s,h,dep+.08,rockColor,stoneMat);
  m.box(x+side*radius,y,z,.61*s,.18*s,dep+.22,tint(rockColor,.82),29);
  m.box(x+side*radius,y+h-.13*s,z,.55*s,.16*s,dep+.12,tint(rockColor,1.1),29);
 }
 for(let i=0;i<13;i++){
  const a=Math.PI*i/13+.015,b=Math.PI*(i+1)/13-.015,q=(r,t,d)=>[x+r*Math.cos(t),y+h+r*Math.sin(t),z+d];
  for(const sign of [-1,1])m.quad(q(radius-thick*.65,a,sign*dep/2),q(radius+thick*.65,a,sign*dep/2),q(radius+thick*.65,b,sign*dep/2),q(radius-thick*.65,b,sign*dep/2),tint(rockColor,.95+.07*Math.sin(i*2.3)),stoneMat);
  for(const r of [radius-thick*.65,radius+thick*.65])m.quad(q(r,a,-dep/2),q(r,b,-dep/2),q(r,b,dep/2),q(r,a,dep/2),rockColor,29);
 }
 for(let i=0;i<5;i++){const a=seed+i*2.39;rock(m,x+Math.cos(a)*1.6*s,y+.01,z+Math.sin(a)*.62*s,.19*s,.14*s,.25*s,p.rock,i+seed);}
}
function pavilion(m,x,y,z,s,p,theme){
 const col=theme==='sunset'?'#a38266':'#8e8270',roof=theme==='lagoon'?'#b88258':'#596965',w=2.7*s,d=1.8*s,e=2.2*s;
 m.box(x,y,z,w+.22*s,.22*s,d+.22*s,'#af9c83',29);
 for(const dx of [-1,1])for(const dz of [-1,1]){
  const px=x+dx*w*.44,pz=z+dz*d*.44;
  m.cyl(px,y+.19*s,pz,.12*s,.09*s,e-.20*s,col,29,16);
  m.box(px,y+.17*s,pz,.34*s,.13*s,.34*s,tint(col,1.05),29);
 }
 const P=(dx,dy,dz)=>[x+dx,y+dy,z+dz];
 for(const dz of [-1,1]){
  for(let k=0;k<9;k++){
   const t=k/9,u=(k+1)/9,a=(v,side)=>P(side*w*.62,e+.65*s*(1-v),dz*d*.64*v);
   m.quad(a(t,-1),a(t,1),a(u,1),a(u,-1),roof,22);
   m.beam(a(u,-1),a(u,1),.018*s,tint(roof,.82),22,5);
  }
  m.beam(P(-w*.65,e,dz*d*.64),P(w*.65,e,dz*d*.64),.05*s,col,2,8);
 }
 m.beam(P(-w*.66,e+.65*s,0),P(w*.66,e+.65*s,0),.055*s,roof,22,10);
 m.box(x,y+.28*s,z,1.45*s,.18*s,.38*s,'#857058',2);
 for(const dx of [-.57,.57])m.box(x+dx*s,y+.23*s,z,.1*s,.07*s,.34*s,col,29);
}
function well(m,x,y,z,s,p){
 // Curved masonry wishing well with recessed water and a timber canopy.
 for(let i=0;i<25;i++){const a=i*TAU/25,b=(i+1)*TAU/25,q=(r,t,h)=>[x+r*s*Math.cos(t),y+h*s,z+r*s*Math.sin(t)];
  m.quad(q(.62,a,0),q(.62,b,0),q(.62,b,.74),q(.62,a,.74),'#a4a18b',24);
  m.quad(q(.50,a,.74),q(.50,b,.74),q(.66,b,.74),q(.66,a,.74),'#c4bda6',29);
  m.quad(q(.50,a,.29),q(.50,b,.29),q(.50,b,.74),q(.50,a,.74),'#4c5950',29);
 }
 m.disc(x,y+.30*s,z,.50*s,'#2b6e68',4,42);
 for(const k of [-1,1])m.beam([x+k*.74*s,y,z],[x+k*.74*s,y+2.03*s,z],.07*s,'#6b5440',2,10);
 m.beam([x-.86*s,y+1.67*s,z],[x+.86*s,y+1.67*s,z],.05*s,'#8f7553',2,8);
 m.beam([x,y+1.67*s,z],[x,y+.82*s,z],.013*s,'#7c7156',2,8);
 m.cyl(x,y+.77*s,z,.10*s,.13*s,.15*s,'#866b4e',2,14);
 for(const k of [-1,1])m.quad([x-.96*s,y+2.34*s,z],[x+.96*s,y+2.34*s,z],[x+.96*s,y+1.90*s,z+k*.79*s],[x-.96*s,y+1.90*s,z+k*.79*s],'#677260',22);
}
function tidalCascade(m,x,y,z,s,p,seed){
 // Real sculpted rock landscape and a running sheet of falling water.
 const pondR=1.24*s;
 m.disc(x,y+.024,z+.54*s,pondR,'#418e9b',4,56,.82);
 for(let i=0;i<12;i++){
  const a=i*TAU/12,r=pondR*(.86+.08*Math.sin(i*3.1));
  rock(m,x+Math.cos(a)*r,y+.09*s,z+.54*s+Math.sin(a)*r*.88,.36*s,.24*s,.32*s,'#8b9a90',i+seed);
 }
 for(let i=0;i<4;i++){const a=(i-1.5)*.43*s;rock(m,x+a,y+.48*s,z-.44*s,.5*s,.65*s,.55*s,'#9aa8a0',seed+i);}
 for(const side of [-1,1])rock(m,x+side*.56*s,y+1.07*s,z-.45*s,.43*s,.45*s,.48*s,'#879990',seed+side);
 rock(m,x,y+1.45*s,z-.48*s,.58*s,.22*s,.46*s,'#a6b2a8',seed);
 for(let j=0;j<12;j++){const a=(j/12-.5)*.60*s,b=((j+1)/12-.5)*.60*s;
  m.quad([x+a,y+1.43*s,z-.11*s],[x+b,y+1.43*s,z-.11*s],[x+b*.94,y+.06*s,z+.51*s],[x+a*.94,y+.06*s,z+.51*s],'#b9e9e2',34,[0,.36,.93]);
 }
 m.disc(x,y+.038,z+.56*s,.42*s,'#c3e4dc',35,35,.52);
}
function ferrisGarden(m,x,y,z,s,p,seed){
 const h=2.95*s,r=2.13*s,cy=y+h;
 for(const side of [-1,1]){
  m.beam([x+side*1.24*s,y,z-.30*s],[x,cy,z],.092*s,'#bdac97',29,10);
  for(let j=0;j<32;j++){const a=j*TAU/32,b=(j+1)*TAU/32,q=t=>[x+r*Math.cos(t),cy+r*Math.sin(t),z+side*.19*s];m.beam(q(a),q(b),.044*s,'#d6b9a7',29,6);}
 }
 for(let i=0;i<10;i++){const a=i*TAU/10,ex=x+r*Math.cos(a),ey=cy+r*Math.sin(a);
  m.beam([x,cy,z],[ex,ey,z],.024*s,'#9b8278',29,6);
  m.beam([ex,ey,z-.26*s],[ex,ey,z+.26*s],.03*s,'#bca894',29,7);
  m.box(ex,ey-.40*s,z,.35*s,.21*s,.40*s,i%2?'#bf5349':'#d7a456',29);m.box(ex,ey-.14*s,z,.37*s,.045*s,.42*s,'#f2c99b',29);
  for(const sign of [-1,1])m.beam([ex+sign*.15*s,ey-.14*s,z],[ex,ey,z],.019*s,'#ceb497',29,5);
 }
 m.cyl(x,cy-.07*s,z,.13*s,.13*s,.16*s,'#b0a08f',29,12);
}
function signatureScenery(m,c,p,random){
 if(!c.tour||c.name==='Mill Pond'||root.CloverArt?.profile(c)||root.PuttTourArt?.profile(c))return;
 // Every hole gets a landscape focal point derived from its name plus its
 // actual green contour. Large structures are entirely behind the verge.
 const seed=c.name.split('').reduce((n,ch)=>Math.imul(n,33)+ch.charCodeAt(0)|0,5381),abs=Math.abs(seed),side=abs%2===0?1:-1;
 const q=245+abs%155,l=c.lane(q),x=X(q),z=Z(side>0?l.hi:l.lo)+side*(6.0+(abs%7)*.18),y=landHeight(c,x,z),s=.91+(abs%6)*.07;
 m.landmarks=(m.landmarks||0)+1;if(c.theme==='lagoon'||c.theme==='sunset')organicPatch(m,x,y-.016,z,3.7*s,2.8*s,'#c5b49a',33,seed);
 if(c.theme==='meadow'){
  if(/Well|Tide|Fairy/i.test(c.name))well(m,x,y,z,s,p);
  else if(/Stone|Viaduct|Quarry|Oak/i.test(c.name)||abs%4===1)archGarden(m,x,y,z,s,p,seed,'stone');
  else if(/Orchard|Honey|Buttercup|Rabbit/i.test(c.name)||abs%3===0){
   for(let i=0;i<5;i++){const u=x+(i-2)*1.25*s; m.plant(u,landHeight(c,u,z),2.65*s,3.55*s,1,.85+.13*random());}
   pavilion(m,x+2.0*s,y,z+side*1.4*s,.78*s,p,c.theme);
  }else pavilion(m,x,y,z,s,p,c.theme);
 }else if(c.theme==='lagoon'){
  if(/Grotto|Lagoon|Reef|King|Oasis/i.test(c.name)||abs%3===0)tidalCascade(m,x,y,z,s,p,seed);
  else if(/Gate|Atoll|Crossing|Pearl/i.test(c.name)||abs%3===1)archGarden(m,x,y,z,s,p,seed,'coral');
  else pavilion(m,x,y,z,s,p,c.theme);
 }else if(c.theme==='desert'){
  if(/Oasis|Salt/i.test(c.name)){
   m.disc(x,y+.025,z,1.78*s,'#448f92',4,52,.83);
   for(let i=0;i<6;i++){const a=i*TAU/6;palm(m,x+Math.cos(a)*2.0*s,z+Math.sin(a)*1.65*s,.77*s,p,a);}
  }else{
   terraceRock(m,x,y,z,1.70*s,2.80*s,1.23*s,'#b47852',seed);
   terraceRock(m,x+2.3*s,y,z+side*.4*s,1.24*s,1.78*s,1.18*s,'#aa6e49',seed+6);
   if(/Mine|Prospector|Treasure|Lode/i.test(c.name))pavilion(m,x-2.35*s,y,z,.74*s,p,c.theme);
  }
 }else if(c.theme==='sunset'){
  if(/Wheel|Carousel|Coaster|Fireworks|Parade|Neptune/i.test(c.name)||abs%3===1)ferrisGarden(m,x,y,z,s,p,seed);
  else pavilion(m,x,y,z,s,p,c.theme);
 }else{
  // Distinct illuminated circuit landmarks: thin metal frames are spaced
  // well off the green and light up in different patterns for each hole.
  for(let i=0;i<3;i++){
   const a=x+(i-1)*1.3*s,hh=(1.25+(i===1?1.0:.35)+(abs%4)*.14)*s;
   m.box(a,y,z,.27*s,hh,.30*s,'#495662',29);
   m.box(a,y+hh-.10*s,z,.32*s,.085*s,.36*s,i===1?'#e5cd90':'#83e6ef',7);
   m.box(a-.08*s,y+.17*s,z-.153*s,.045*s,hh-.35*s,.018*s,i===1?'#e5cd90':'#65d6da',7);
  }
  if(abs%2)archGarden(m,x+3*s,y,z,s*.75,p,seed,'stone');else pavilion(m,x+3*s,y,z,s*.71,p,c.theme);
 }
}
// Terrain around the playable surface: a continuously sculpted envelope,
// real materials, irregular planting beds and paths integrated into the banks.
function landscape(m,c,p,random){
 if(!c.tour)return;
 const lagoon=c.theme==='lagoon',desert=c.theme==='desert',night=c.theme==='night',sunset=c.theme==='sunset',coastal=lagoon||sunset,mill=c.name==='Mill Pond'&&c.theme==='meadow';
 const ground=-.352;
 const height=(x,z)=>landHeight(c,x,z),normal=(x,z)=>norm([height(x-.18,z)-height(x+.18,z),.36,height(x,z-.18)-height(x,z+.18)]);
 const vert=(x,z)=>({p:[x,height(x,z),z],n:normal(x,z)});
 if(coastal){
  // Continuous tapered cay with the shape of a hand-landscaped coastal
  // resort. Under-deck sand stays below even the deepest hazard floor.
  const section=(q,side,extra,y)=>{
   const inner=clamp(q,40,600),l=c.lane(inner),center=(l.lo+l.hi)*.5,taper=Math.max(0,Math.min(1,(q+112)/152,(752-q)/152));
   const width=((l.hi-l.lo)*.5*S+4.35+.47*Math.sin(q*.021+side)+.22*Math.cos(q*.054))*Math.sqrt(taper);
   return [X(q),y,Z(center)+side*(width+extra*Math.sqrt(taper))];
  };
  for(let q=-112;q<752;q+=4){
   const b=q+4,A=section(q,-1,-.36,-.325),B=section(b,-1,-.36,-.325),C=section(q,1,-.36,-.325),D=section(b,1,-.36,-.325);
   m.quad(A,B,D,C,sunset?'#bfaa92':'#d4c1a1',33,[0,1,0]);
   for(const side of [-1,1]){
    const inner=section(q,side,-.36,-.325),inner2=section(b,side,-.36,-.325),outer=section(q,side,.38,-.355),outer2=section(b,side,.38,-.355);
    m.quad(inner,inner2,outer2,outer,'#c9bc9a',33,[0,1,0]);
   }
  }
  // Larger offshore islands are grouped and placed relative to the core,
  // not a separate circular disk under every palm.
  for(const [x,z,rx,rz] of [[-19,12,5.4,3.9],[19,13,6.5,4.6],[19,-11.3,5.0,4.2],[-18,-11,4.9,4.1]])m.disc(x,-.344,z,rx,'#c9b28f',33,64,rz/rx);
 }else if(!mill){
  for(let x=-21;x<21;x+=1.10)for(let z=-15;z<15;z+=1.10){
   const a=vert(x,z),b=vert(x+1.10,z),d=vert(x,z+1.10),e=vert(x+1.10,z+1.10);
   // Keep base visible under cuts; no exterior terrain pierces the course.
   if([a,b,d,e].some(v=>laneDistance(c,v.p[0],v.p[2])<.75))continue;
   const col=tint(p.land,.87+.13*Math.sin(x*.32+z*.18)**2);
   m.smoothTri(a,d,b,col,33);m.smoothTri(b,d,e,col,33);
  }
 }
 if(!coastal&&!mill)for(let x=-46;x<46;x+=3.0)for(let z=-46;z<46;z+=3.0){
  if(x>-23&&x<22&&z>-17&&z<16)continue;
  const a=vert(x,z),b=vert(x+3,z),d=vert(x,z+3),e=vert(x+3,z+3),col=tint(p.land,.83+.17*Math.sin(x*.2+z*.14)**2);
  m.smoothTri(a,d,b,col,33);m.smoothTri(b,d,e,col,33);
 }
 // Art-directed narrow verge: shade just outside the coping, then a low
 // scalloped plant bed and a stone or timber walk. No protruding ornaments.
 if(!mill)for(const side of [-1,1]){
  const pt=(q,o,y)=>{const x=X(q),l=c.lane(q),z=Z(side<0?l.lo:l.hi)+side*o;return [x,y??height(x,z),z];};
  const band=(q)=>.92+.23*Math.sin(q*.036+side*1.8)+.09*Math.cos(q*.080);
  for(let x=40;x<600;x+=4){
   const b=x+4,wa=band(x),wb=band(b);
   m.quad(pt(x,.25,-.345),pt(b,.25,-.345),pt(b,.47,-.323),pt(x,.47,-.323),'#5f5949',37,[0,1,0]);
   m.quad(pt(x,.47,-.323),pt(b,.47,-.323),pt(b,wb,-.31),pt(x,wa,-.31),desert?'#a28163':lagoon?'#b8a68b':'#746449',37,[0,1,0]);
   const path=(q,w,offset)=>pt(q,w+offset,-.298);
   m.quad(path(x,wa,0),path(b,wb,0),path(b,wb,.74),path(x,wa,.74),sunset?'#af8867':night?'#727e83':lagoon?'#cfbea4':desert?'#b79774':'#ada18b',sunset?2:27,[0,1,0]);
   if(sunset&&x%12===0){const a=path(x,wa,0),d=path(x,wa,.74);m.beam([a[0],a[1]+.008,a[2]],[d[0],d[1]+.008,d[2]],.014,'#6d5948',2,5);}
   if(x%28===0&&m.photographic){const q=pt(x,.65,-.304),size=.20+.12*random(),kind=desert||lagoon?6:night?5:7;m.plant(q[0],q[1],q[2],size*1.6,size*.75,kind,.88+.11*random());}
   if(x%44===0){const q=pt(x,wa+.80,-.28);rock(m,q[0],q[1],q[2],.18,.10,.15,p.rock,x+side);}
  }
 }
 // Curved beds with grouped plantings in front of the tall trees. Dense,
 // low arrangements are more realistic and never obscure ball/aim/cup.
 for(const side of [-1,1])for(let i=0;i<5;i++){
  const x=88+i*105+10*Math.sin(i*2+side),l=c.lane(x),xx=X(x),zz=Z(side<0?l.lo:l.hi)+side*(2.22+.27*Math.sin(i*2.3));
  const y=coastal?-.242:height(xx,zz)+.035,s=.59+.21*random();
  if(mill||p.tourArt)continue;
  organicPatch(m,xx,y,zz,s*1.72,s*.70,'#827461',37,i*13+side);
  for(let j=0;j<5;j++){
   const a=j*2.4+i,r=s*(.22+j*.13),px=xx+Math.cos(a)*r,pz=zz+Math.sin(a)*r*.55;
   if(m.photographic){const kind=desert||lagoon?6:night?5:j%3===0?7:5,size=.29+.19*random();m.plant(px,y+.006,pz,size*1.42,size*.74,kind,.85+.14*random());}
   if(j%2===0)rock(m,px,y+.028,pz,.16+.06*random(),.11,.15,p.rock,i*11+j);
  }
 }
 // Low artisan accents directly beside the green: miniature gardens and
 // themed paving, rather than a second layer of generic distant scenery.
 const gardenColors=lagoon?['#f0a08d','#f6d7a3','#80c5bd']:desert?['#cf8e42','#c87948','#e9b86d']:sunset?['#e3b26b','#cb795a','#ecce91']:night?['#55c8d7','#a0c96e','#716ea0']:['#efc855','#f5e1ab','#cf8291'];
 for(const side of [-1,1])for(let i=0;i<6;i++){
  const q=69+i*91+4*Math.sin(i*2.3+side),l=c.lane(q),x=X(q),z=Z(side<0?l.lo:l.hi)+side*(.89+.12*Math.cos(i*1.7));
  if(mill||p.art||laneDistance(c,x,z)<.66)continue;
  const y=coastal?-.298:Math.max(-.32,height(x,z));
  if(night){
   for(let j=0;j<3;j++){const xx=x+(j-1)*.24;if(laneDistance(c,xx,z)<.65)continue;
    m.box(xx,y+.02,z,.16,.065,.13,'#304951',39);
    m.rect(xx,y+.092,z,.106,.078,gardenColors[(i+j)%3],7);
   }
  }else{
   for(let j=0;j<5;j++){
    const a=j*2.4+i,xx=x+Math.cos(a)*.23,zz=z+Math.sin(a)*.13;
    if(laneDistance(c,xx,zz)<.61)continue;
    const yy=coastal?y:Math.max(y,height(xx,zz));
    if(desert){m.sphere(xx,yy+.025,zz,.10,.055,.07,gardenColors[(i+j)%3],45,9,5,true);continue;}
    m.sphere(xx,yy+.075,zz,.10,.085,.08,lagoon?'#337652':'#426841',12,8,5,true);
    const col=gardenColors[(i+j)%3];
    for(let k=0;k<4;k++){const t=k*TAU/4; m.sphere(xx+.033*Math.cos(t),yy+.15,zz+.033*Math.sin(t),.034,.022,.034,col,0,7,4);}
    m.sphere(xx,yy+.164,zz,.024,.018,.024,'#e2bd62',0,7,4);
   }
  }
 }
 for(const q of lightStations(c))bollard(m,q,true);
 signatureScenery(m,c,p,random);
}
function scene(c,photographic=true){const mill=c.name==='Mill Pond'&&c.theme==='meadow',basePalette=mill?{...palettes.meadow,land:'#6b9851',grass:'#7db744',tree:'#326f3f',fog:'#b4ceb9',rail:'#99846a',trim:'#e0d2aa',wall:'#b3a28b'}:palettes[c.theme]||palettes.meadow,p=root.PuttTourArt?.palette(c,root.CloverArt?.palette(c,basePalette)||basePalette)||root.CloverArt?.palette(c,basePalette)||basePalette, m=new Mesh(),random=rng(c.name.split('').reduce((s,v)=>s+v.charCodeAt(0),0)),left=X(30),right=X(610),near=Z(30),far=Z(390),w=right-left,d=far-near;const midX=(left+right)/2,midZ=(near+far)/2;
 m.photographic=photographic;m.theme=c.theme;m.landCourse=c.tour?c:null;
 // Continuous surrounding world, distant silhouettes, and raised course base.
 m.cyl(0,-18,0,72,72,90,p.sky,9,64);m.rect(0,-.36,0,160,160,p.land,c.theme==='lagoon'||(c.tour&&c.theme==='sunset')?26:33);if(c.tour){root.BallZTrack(m,c,p,{X,Z,S,tint});}else{m.box(midX,-.49,midZ,w+.54,.42,d+.54,tint(p.rail,.74),2);
 m.rect(midX,.005,midZ,w,d,p.grass,1);
 if(c.theme==='lagoon'){
  // Natural banks give the island three-dimensional shoreline & terrain below rails.
  const polygon=[];for(let i=0;i<26;i++){const angle=i/26*TAU,co=Math.cos(angle),si=Math.sin(angle),r=Math.min((w/2+2.15)/Math.max(.001,Math.abs(co)),(d/2+2.15)/Math.max(.001,Math.abs(si)));polygon.push([co*(r+.24*Math.sin(i*4)),-.25,si*(r+.24*Math.sin(i*4))]);}for(let i=0;i<polygon.length;i++){const a=polygon[i],b=polygon[(i+1)%polygon.length];m.tri([0,-.25,0],b,a,'#d4bf8a',3,[0,1,0]);m.quad(a,b,[b[0]*1.025,-.36,b[2]*1.025],[a[0]*1.025,-.36,a[2]*1.025],'#9c8559',10);}
  for(let i=0;i<20;i++){const a=i/20*TAU,x=Math.cos(a)*(w/2+1.0),z=Math.sin(a)*(d/2+1.0);m.sphere(x,-.3,z,.5+random()*.4,.25+random()*.21,.46+random()*.4,'#749487',10,9,6,true)}
 }
 for(let i=0;i<6;i++){let a=i/6*TAU,r=39+random()*9,x=Math.cos(a)*r,z=Math.sin(a)*r;let ht=1.8+random()*4.5;m.sphere(x,-.7,z,4+random()*5,ht,4+random()*4,tint(p.rock,.78+random()*.35),10,11,7,true)}
 // Rail edges align to the existing collision limits; no decorative obstacles on playable turf.
 const rail=(x,z,w,d)=>{const stone=c.theme==='lagoon'||c.theme==='night';m.box(x,-.05,z,w,.47,d,p.rail,stone?10:2);m.box(x,.42,z,w+.065,.095,d+.065,p.trim,stone?10:2);if(stone){if(w>d){for(let t=-w/2+.4;t<w/2-.1;t+=.67)m.box(x+t,-.04,z,.035,.45,d+.015,tint(p.rail,.58),0);}else{for(let t=-d/2+.4;t<d/2-.1;t+=.67)m.box(x,-.04,z+t,w+.015,.45,.035,tint(p.rail,.58),0);}}};
 rail(midX,near-.12,w+.47,.24);rail(midX,far+.12,w+.47,.24);rail(left-.12,midZ,.24,d);rail(right+.12,midZ,.24,d);
 for(const x of [left-.12,right+.12])for(let z=near;z<far+.2;z+=2.4){m.box(x,-.05,z,.36,.57,.36,p.rail,2);m.box(x,.52,z,.41,.07,.41,p.trim,2)}
 for(const z of [near-.12,far+.12])for(let x=left+1.5;x<right;x+=2.65){m.box(x,-.05,z,.35,.57,.35,p.rail,2);m.box(x,.52,z,.4,.07,.4,p.trim,2)}
 // Hazards use exact physics rectangles (world space).
 for(const a of c.sand){const x=X(a.x+a.w/2),z=Z(a.y+a.h/2);m.rect(x,.022,z,a.w*S,a.h*S,p.sand,3);m.rect(x,.026,z-a.h*S/2+.026,a.w*S,.052,tint(p.sand,.71),3);m.rect(x-a.w*S/2+.026,.026,z,.052,a.h*S,tint(p.sand,.80),3);}
 for(const a of c.water){const x=X(a.x+a.w/2),z=Z(a.y+a.h/2);m.rect(x,.021,z,a.w*S,a.h*S,p.water,4);m.rect(x,.026,z-a.h*S/2+.03,a.w*S,.06,'#e1c896',3);m.rect(x,.026,z+a.h*S/2-.03,a.w*S,.06,'#e1c896',3);m.rect(x-a.w*S/2+.03,.026,z,.06,a.h*S,'#e1c896',3);m.rect(x+a.w*S/2-.03,.026,z,.06,a.h*S,'#e1c896',3)}
 for(const a of c.walls){const x=X(a.x+a.w/2),z=Z(a.y+a.h/2),w=a.w*S,d=a.h*S;m.rect(x+.1,.011,z-.13,w+.25,d+.25,tint(p.grass,.6),1);m.box(x,0,z,w,.69,d,p.wall,2);m.box(x,.69,z,w,.11,d,p.trim,2);for(let i=-w/2+.22;i<w/2;i+=.78)m.box(x+i,.02,z+d/2+.015,.035,.66,.025,tint(p.wall,.75),2);}
 }
 const tx=X(c.tee.x),tz=Z(c.tee.y),cx=X(c.cup.x),cz=Z(c.cup.y),r=c.cupRadius*S;
 // No permanent painted tee marker: the address marker follows the live ball.
 // Low-profile cut grass lip and actual recessed liner; the opening matches
 // the analytic cup geometry in golf-track.js.
 const gy=c.tour?c.height(c.cup.x)*S:0;
 if(c.tour){
  m.ring(cx,gy+.005,cz,r*.941,r*1.013,p.grass,30,96);
  for(let i=0;i<56;i++){
   const a=i/56*TAU,b=(i+1)/56*TAU,at=(t,y,rad)=>[cx+Math.cos(t)*rad,gy+y,cz+Math.sin(t)*rad];
   m.quad(at(a,.006,r*.95),at(b,.006,r*.95),at(b,-.029,r*.915),at(a,-.029,r*.915),'#6b6843',29);
   m.quad(at(a,-.029,r*.915),at(b,-.029,r*.915),at(b,-.30,r*.84),at(a,-.30,r*.84),'#e1e0d2',38);
  }m.disc(cx,gy-.305,cz,r*.84,'#101a16',6,72);
 }else{m.ring(cx,.035,cz,r*.96,r*1.08,p.dark,1,48);m.disc(cx,.038,cz,r*.95,'#172926',6,48);m.ring(cx,.04,cz,r*.7,r*.83,'#65716a',0,48);m.disc(cx,.041,cz,r*.70,'#0b1319',6,48);}

 // Flagstick is cosmetic and centered in the actual recessed cup.
 const {x:px,y:py,z:pz}=flagPose(c),base=c.tour?-.30:.04;
 m.cyl(px,py+base,pz,.018,.018,1.975-base,'#e8ebdf',25,20);m.cyl(px,py+base,pz,.038,.024,.055,'#cdd1ba',29,20);m.sphere(px,py+1.99,pz,.04,.05,.04,'#e7d6a4',25,14,10);
 landscape(m,c,p,random);
 // Scenic environments: each theme has its own silhouette and object set.
 if(mill){
  millWater(m);millHouse(m);
  for(const [x,z,scale,a] of [[-6,-7.9,1.22,.1],[-1,-10,1.2,1],[5,-8.0,1.45,.4],[9,-7.3,1.35,2],[8,8.6,1.17,.3],[-7,8,1.33,1],[-2,10.3,1.3,2],[13,1.5,1.35,1],[13,7,1.4,2],[-12,-8,1.25,1]])millTree(m,x,z,scale,a);
  // Carefully scaled stone landscaping behind the mill, never in the ball lane.
  for(let i=0;i<11;i++){let xx=-5+i*.74,zz=7.8+.21*Math.sin(i*.6);m.box(xx,-.32,zz,.71,.44,.42,'#a7ad94',10);m.box(xx,.12,zz,.75,.10,.48,'#c0b99b',10);}
 }
 for(let i=0;i<(mill?14:p.tourArt?25:44);i++){const side=i%4;let x,z;if(side===0||side===1){x=(side===0?left-1:right+1)+(side===0?-1:1)*(4.4+random()*8);z=near-5+random()*(d+10)}else{z=(side===2?near-1:far+1)+(side===2?-1:1)*(4.4+random()*8);x=left-5+random()*(w+10)}let s=.65+random()*.88;
  if(c.theme==='desert'){if(i%3===0)cactus(m,x,z,s);else if(i%3===1)rock(m,x,-.22,z,s*.97,s*.75,s*.8,tint(p.rock,.83+random()*.2),i);else if(i%6===2){m.cyl(x,-.35,z,.76*s,.58*s,.64*s,p.rock,10,8);m.cyl(x,.29*s-.35,z,.58*s,.43*s,.84*s,tint(p.rock,.82),10,8);m.cyl(x,1.13*s-.35,z,.44*s,.21*s,.55*s,p.rock,10,8)}}
  else if(c.theme==='lagoon'||c.theme==='sunset'){
   const q=55+(i*47)%530,side=i%2?1:-1,l=c.tour?c.lane(q):{lo:30,hi:390},px=X(q),pz=Z(side<0?l.lo:l.hi)+side*(2.95+random()*.55);
   if(p.tourArt){if(i%5===1||i%5===3)palm(m,px,pz,.60+s*.29,p,random()*TAU);else if(i%3===0)rock(m,px,-.21,pz,.60*s,.29*s,.48*s,p.rock,i);}
   else if(i%3!==1){if(i%4!==0)palm(m,px,pz,.67+s*.38,p,random()*TAU);else rock(m,px,-.21,pz,.55*s,.32*s,.48*s,p.rock,i);}
   else if(i%2===0)rock(m,px,-.23,pz,.39*s,.28*s,.37*s,p.rock,i);
  }
  else {if(i%4!==2){const angle=random()*TAU;if(m.photographic&&c.theme!=='night'&&(i%4===1||c.theme==='sunset'&&i%3===0))m.plant(x,-.32,z,s*4.16,s*4.7,1,.9+.09*Math.sin(angle));else pine(m,x,z,s*1.48,p,angle);if(i%5===0)pine(m,x+1.1,z+.8,s*.90,p,random()*TAU);}else rock(m,x,-.23,z,s*.9,s*.62,s*.72,p.rock,i)}
 }
 if(c.theme==='desert'&&!p.tourArt){lodge(m,left-6,near-5,p,.1,4.1,3.0,2.8);lodge(m,right+6,far+4,p,Math.PI,3.9,3.3,2.6);lodge(m,right+6.5,near-6.8,p,1.57,3.1,2.8,2.4);lodge(m,left-7.2,far+6,p,-1.57,3.1,2.8,2.15);for(let i=0;i<7;i++){let x=left-4+i*1.5,z=far+4.5;m.box(x,-.33,z,.15,.98,.15,'#9e714a',2);if(i<6)m.box(x+.75,.19,z,1.5,.14,.1,'#a17a52',2)}}
 if(c.theme==='lagoon'&&!p.tourArt){lodge(m,left-7,far+6.5,p,-.25,4,3.4,2.1);for(const x of [left-5.7,right+5.7]){const z=far+6.0;for(let i=0;i<3;i++){const bx=x+(i-1)*1.55;m.box(bx,-.32,z,.86,.34,1.1,p.rock,10);m.box(bx,.02,z,.62,2.0, .75,p.rock,10);m.box(bx,2.02,z,.93,.25,1.03,p.trim,10);m.box(bx,2.27,z,.72,.22,.82,p.rock,10);}m.box(x,2.49,z,4.2,.6,1.12,p.rock,10);m.box(x,3.09,z,3.45,.38,.92,p.trim,10);m.box(x,3.47,z,2.65,.28,.72,p.rock,10);for(let j=0;j<8;j++){let q=x-1.8+j*.51;m.sphere(q,3.60,z+.45,.23,.16,.32,p.tree,12,7,4,true);}}for(let i=0;i<5;i++){let x=right+1.6+i*.48;m.box(x,-.17,near-4,0.43,.19,2.2,'#ae8457',2)}}
 if(!mill&&c.theme==='meadow'){if(!p.art||[1,6,18].includes(c.clover))lodge(m,right+6,near-6,p,0.1,3.2,2.7,2.5);for(const side of [-1,1])for(let i=0;i<6;i++){let x=side<0?left-8.3:right+8.3,z=near+i*(d/5)+Math.sin(i*3)*1.3;pine(m,x,z,1.55+random()*.6,p,random()*TAU);}}
 for(const x of [left-1.35,right+1.35])for(const z of [near-1.35,far+1.35]){if(c.theme==='lagoon'&&laneDistance(c,x,z)>4.0)organicPatch(m,x,-.337,z,1.35,.88,'#ccb78f',33,Math.floor(x*z));lantern(m,x,z,c.theme==='night');}
  // Layer landscaping at mid-distance to blend the near geometry into the photographic backdrop.
 if(photographic){
  for(let i=0;i<19;i++){
   const a=i/19*TAU+.15,rad=28+6*Math.sin(i*9.22),x=Math.cos(a)*rad,z=Math.sin(a)*rad,s=1.3+.65*random();
   if(c.theme==='lagoon'||c.theme==='sunset'){if(i%3===0){const island=[[-19,12],[19,13],[19,-11.3],[-18,-11]][i%4],px=island[0]+1.25*Math.sin(i*3.2),pz=island[1]+1.1*Math.cos(i*2.4);m.plant(px,-.33,pz,s*1.84,s*2.9,2,.89);}}
   else if(c.theme==='desert'){if(i%2===0)m.plant(x,-.33,z,s*1.3,s*2.6,3,.87);}
   else m.plant(x,-.33,z,s*2.8,s*4.1,c.theme==='night'||i%3===0?0:1,.82+.09*random());
  }
  // Low planting beds remain well clear of lane and ball camera; vary shape by regional biome.
  for(let i=0;i<32;i++){
   const side=i%2,xx=left-1.8+random()*(w+3.6),zz=side?far+1.4+random()*2.8:near-1.4-random()*2.8;
   if(c.theme==='lagoon'||c.theme==='sunset')continue;const scale=.50+random()*.62,kind=c.theme==='desert'?6:c.theme==='lagoon'?6:c.theme==='night'?5:i%3===0?7:5;
   m.plant(xx,-.32,zz,scale*(kind===6?1.15:1.30),scale*(kind===6?.94:.76),kind,.88+.11*random());
   if(i%5===0)rock(m,xx+.51,-.25,zz+.2,.28,.19,.34,p.rock,i);
  }
 }
 if(c.theme==='night'&&!p.tourArt){
   lodge(m,left-5.8,far+5.6,p,-.23,4.1,3.6,2.5);
   lodge(m,right+6.8,near-5.9,p,1.5,3.7,3.0,2.4);
   for(const x of [left-3.5,right+3.5])for(let z=near-2.5;z<=far+3;z+=4.5)lantern(m,x,z,true);
 }
 if(c.theme==='sunset'&&!p.tourArt){
   lodge(m,left-7.2,far+4.6,p,-.42,4.2,3.5,2.3);
   // Boardwalk connecting the scenic resort buildings, outside the playable green.
   for(let i=0;i<34;i++){let x=left-6+i*.56;m.box(x,-.31,far+4.1,.54,.09,1.35,'#a58c6d',2);}
   for(let i=0;i<6;i++)lantern(m,left-5+i*3.1,far+4.85,false);
 }
 // Ground-side botanical details are small enough never to cover the ball camera.
 for(let i=0;i<(mill?46:85);i++){const side=i%4,along=random(),offset=.65+random()*2.6;let x,z;if(side<2){x=side===0?left-offset:right+offset;z=near+along*d}else{x=left+along*w;z=side===2?near-offset:far+offset}
   if(photographic){if(c.theme==='lagoon'||c.theme==='sunset')continue;if(i%2===0){const sz=.18+random()*.32,kind=c.theme==='lagoon'||c.theme==='desert'?6:c.theme==='night'?5:7;m.plant(x,-.32,z,sz*1.18,sz*.78,kind,.92+.06*random());}continue;}
   if(c.theme==='lagoon'){if(i%4===0)m.sphere(x,-.12,z,.24,.14,.19,p.rock,0,9,5,true);continue;}
   if(c.theme==='desert'){const sz=.1+random()*.22;m.sphere(x,-.27,z,sz,sz*.7,sz*.8,p.rock,0,7,4,true);continue;}
   const colors=['#efc95c','#faf3da','#e6a9cb','#b4a5ed'];const sz=.07+random()*.12;for(let j=0;j<3;j++){const t=random()*TAU,q=[x+Math.cos(t)*.17,-.32,z+Math.sin(t)*.17];m.beam(q,[q[0]+.03,q[1]+sz*2.1,q[2]],.012,p.tree);m.sphere(q[0]+.03,q[1]+sz*2.1,q[2],sz*.6,sz*.40,sz*.6,colors[i%colors.length],0,7,4,true);}
 }
 // Border paths and stacked timber in the environment, not inside the playable region.
 if(!c.tour)for(const z of [near-.62,far+.62])m.rect(midX,-.33,z,w+1.2,.6,tint(p.rail,.82),8);
 if(!c.tour)for(const x of [left-.62,right+.62])m.rect(x,-.33,midZ,.6,d+1.2,tint(p.rail,.82),8);
 // The panoramic sky is the sky. Do not place cloud geometry between the
 // overview camera and the green (even while textures are still loading).

 if(p.tourArt)root.PuttTourArt.scenery(m,c,p,{X,Z,S,tint,height:(x,z)=>landHeight(c,x,z),rock});
 else if(p.art)root.CloverArt.scenery(m,c,p,{X,Z,S,tint,height:(x,z)=>landHeight(c,x,z),rock});
 return {mesh:m,p};
}
const plantUV=`
 // PLANT_RECTS: atlas cells, normalized UV bounding boxes of actual alpha silhouettes.
 vec4 plantRect(float id){
 if(id<13.5)return vec4(0.021484,0.000000,0.223307,0.501953);
 if(id<14.5)return vec4(0.247396,0.047852,0.514974,0.498047);
 if(id<15.5)return vec4(0.527344,0.001953,0.742188,0.500977);
 if(id<16.5)return vec4(0.811198,0.009766,0.949219,0.500977);
 if(id<17.5)return vec4(0.001302,0.508789,0.248047,0.973633);
 if(id<18.5)return vec4(0.247396,0.603516,0.515625,0.944336);
 if(id<19.5)return vec4(0.515625,0.586914,0.748698,0.948242);
 return vec4(0.749349,0.663086,0.999349,0.946289);}
 vec2 plantUVFor(float id,vec2 coord){vec4 r=plantRect(id);return mix(r.xy,r.zw,coord);}
  // Reject neutral matte contamination even when a source cutout marks holes
 // inside branches as opaque. Preserve the bright green sunlit leaf colors.
 float foliageCoverage(vec4 px,float id){
   vec3 c=px.rgb;float hi=max(max(c.r,c.g),c.b),lo=min(min(c.r,c.g),c.b);
   float sat=(hi-lo)/max(hi,.001),y=dot(c,vec3(.299,.587,.114));
   float plantType=step(17.5,id);
   float neutral=1.-smoothstep(.075,mix(.245,.16,plantType),sat);
   float pale=smoothstep(mix(.47,.65,plantType),mix(.77,.90,plantType),y);
   float matte=neutral*pale;
   return px.a*(1.-matte);
 }
 vec2 leafUVFor(float id,vec2 c){
   float type=id-40.;
   if(type<.5)return mix(vec2(.038,.20),vec2(.204,.445),c);
   if(type<1.5)return mix(vec2(.275,.10),vec2(.408,.31),c);
   if(type<2.5)return mix(vec2(.558,.045),vec2(.695,.245),c);
   return mix(vec2(.004,.542),vec2(.116,.950),c);
 }
 float leafMask(vec2 uv){
  vec2 p=(uv-.5)*2.;float a=atan(p.y,p.x);
  float edge=.92+.11*sin(a*7.0)+.06*sin(a*13.0+.7);
  return 1.-smoothstep(edge-.14,edge,length(p));
 }
 float leafCoverage(vec4 px,float id,vec2 uv){return foliageCoverage(px,13.+mod(id-40.,5.))*leafMask(uv);}


 `;
 const vert=`attribute vec3 aPos,aNormal,aColor;attribute float aMat;uniform mat4 uVP,uLightVP;uniform vec3 uEye;varying vec4 vShadow;varying vec3 vPos,vNormal,vColor;varying float vMat;
 void main(){vPos=aPos;vNormal=aNormal;vColor=aColor;vMat=aMat;
 if(aMat>12.5&&aMat<20.5){vec2 d=uEye.xz-aPos.xz;vec2 right=vec2(-d.y,d.x)/max(length(d),.001);vPos.xz+=right*(aNormal.x-.5)*aColor.x;vPos.y+=(1.-aNormal.y)*aColor.y;vNormal.x=mix(aNormal.x,1.-aNormal.x,aNormal.z);}
 vShadow=uLightVP*vec4(vPos,1.);gl_Position=uVP*vec4(vPos,1.);}`;
const frag=`#ifdef GL_FRAGMENT_PRECISION_HIGH
precision highp float;
#else
precision mediump float;
#endif
varying vec3 vPos,vNormal,vColor;varying float vMat;varying vec4 vShadow;
uniform vec3 uEye,uLight,uFog,uSky,uBackdropTint,uLightTint,uBallShadow;uniform mat3 uBallOrient;uniform vec4 uBallSphere,uCup;uniform vec4 uPractical[6];uniform float uTime,uShadowOn,uTextureOn,uBackdropOn,uVegetationOn,uShadowTexel,uNight,uArchitectureOn,uTheme,uTurfOn,uGroundOn,uLandTheme,uArt,uArtAtmos,uArtAerial;uniform sampler2D uShadow,uMaterials,uBackdrop,uVegetation,uArchitecture,uTurf,uGround;
${plantUV}
vec3 tile(vec2 pos,vec2 quadrant,float factor){vec2 repeat=pos*factor;vec2 fold=mix(fract(repeat),1.-fract(repeat),mod(floor(repeat),2.));vec2 uv=(fold*.484+.008)+quadrant*.5;return texture2D(uMaterials,uv).rgb;}
vec3 turfTile(vec2 pos,vec2 quadrant,float factor){vec2 q=pos*factor;vec2 folded=mix(fract(q),1.-fract(q),mod(floor(q),2.));return texture2D(uTurf,quadrant*.5+folded*.476+.012).rgb;}
vec3 groundTile(vec2 pos,vec2 quadrant,float factor){vec2 q=pos*factor;vec2 folded=mix(fract(q),1.-fract(q),mod(floor(q),2.));return texture2D(uGround,quadrant*.5+folded*.472+.014).rgb;}
vec3 archTile(vec2 pos,float id,float scale){vec2 v=pos*scale;vec2 f=mix(fract(v),1.-fract(v),mod(floor(v),2.));vec2 tile=vec2(mod(id,4.),floor(id*.25));return texture2D(uArchitecture,(tile+f*.962+.019)*vec2(.25,.5)).rgb;}
vec3 canopySample(vec2 plane){vec2 q=plane*1.57;vec2 folded=mix(fract(q),1.-fract(q),mod(floor(q),2.));return texture2D(uVegetation,vec2(.357,.073)+folded*vec2(.058,.069)).rgb;}
float texLuma(vec3 c){return dot(c,vec3(.299,.587,.114));}
float hash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
float noise(vec2 x){vec2 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);return mix(mix(hash(i),hash(i+vec2(1.,0.)),f.x),mix(hash(i+vec2(0.,1.)),hash(i+1.),f.x),f.y);}
// Weighted, widened PCF gives stone coping and foliage soft penumbrae.
float getShadow(vec3 n){if(uShadowOn<.5)return 1.;vec3 q=vShadow.xyz/vShadow.w*.5+.5;if(q.x<=0.||q.x>=1.||q.y<=0.||q.y>=1.||q.z<=0.||q.z>=1.)return 1.;
 float b=max(.00065,.0014*(1.-max(dot(n,normalize(uLight)),0.)))+uArt*.00075,sh=0.,ws=0.;float size=1.50+smoothstep(5.,23.,length(vPos-uEye))*.95;
 for(int i=-1;i<=1;i++)for(int j=-1;j<=1;j++){vec2 off=vec2(float(i),float(j));vec2 uv=q.xy+off*uShadowTexel*size;vec2 d=texture2D(uShadow,uv).rg;float w=1.25-.25*dot(off,off);sh+=step(q.z-b,d.x+d.y/255.)*w;ws+=w;}return sh/ws;
}
float sphereShadow(vec3 n,vec3 L){
 if(uBallSphere.w<.01)return 1.;vec3 delta=uBallSphere.xyz-vPos;
 if(length(delta)>2.0)return 1.;
 float along=dot(delta,L),d=length(delta-L*along),r=uBallSphere.w;
 float softness=.030+.105*max(0.,along);
 float umbra=1.-smoothstep(r-softness,r+softness,d);
 float contact=1.-smoothstep(r*.83,r*1.38,length(delta));
 return clamp(1.-.53*umbra*smoothstep(0.,.14,along)-.23*contact,0.36,1.);
}
// Ball-local spherical dimples. Adjacent latitude rings are staggered
// and their population follows circumference, so dimples stay round.
vec3 golfDimple(vec3 p){
 // 21 rows of dimples; the rows on the green groove are left smooth.
 float latitude=asin(clamp(p.y,-1.,1.)),longitude=atan(p.z,p.x);
 float row=floor((latitude+1.5707963)/(3.14159265/21.)+.5);
 vec3 nearest=vec3(0.,1.,0.);float best=-1.;
 for(int offset=-1;offset<=1;offset++){
  float j=clamp(row+float(offset),0.,21.);
  float lat=-1.5707963+j*3.14159265/21.;
  if(abs(sin(lat))<.12)continue;
  float count=max(1.,floor(42.*cos(lat)+.5));
  float shift=mod(j,2.)*.5;
  float a=(floor(longitude*count/6.2831853-shift+.5)+shift)*6.2831853/count;
  vec3 center=vec3(cos(lat)*cos(a),sin(lat),cos(lat)*sin(a));
  float score=dot(p,center);if(score>best){best=score;nearest=center;}
 }
 return nearest;
}
vec3 grade(vec3 c,float light){
 // Linear-light exposure with a mild shoulder. Preserve saturated colors in
 // the midtones while preventing clipping to plastic white highlights.
 vec3 linear=pow(max(c,vec3(0.)),vec3(2.2))*max(light,.05);
 vec3 film=linear*1.28/(vec3(1.)+linear*.125);
 vec3 display=pow(max(film,vec3(0.)),vec3(1./2.2));
 float y=texLuma(display);display=mix(display,vec3(y),.035+.055*smoothstep(.72,1.1,y));
 return clamp(display,0.,1.);
}
void main(){vec3 c=vColor;vec3 n=normalize(vNormal);
 if(vMat>27.5&&vMat<28.5){float r=length(vPos.xz-uBallShadow.xz)/.50;float alpha=.78*pow(max(0.,1.-smoothstep(.025,1.,r)),1.82);if(alpha<.012)discard;gl_FragColor=vec4(.035,.085,.037,alpha);return;}

if(vMat>8.5&&vMat<9.5){float a=atan(vPos.z,vPos.x)/6.283185+.5;float u=fract(a*1.8+.53);float v=clamp(.76-(vPos.y-2.8)/62.,0.012,.988);vec3 sky=mix(uFog,uSky,smoothstep(0.,1.,(vPos.y+3.)/32.));if(uBackdropOn>.5){sky=texture2D(uBackdrop,vec2(u,v)).rgb;float seam=min(u,1.-u);if(seam<.022){vec3 other=texture2D(uBackdrop,vec2(1.-u,v)).rgb;sky=mix(mix(sky,other,.5),sky,smoothstep(0.,.022,seam));}sky*=uBackdropTint;}
 if(uArt>.5){
  float altitude=clamp((vPos.y-2.5)/37.,0.,1.),blue=smoothstep(.015,.16,sky.b-max(sky.r,sky.g*.82));
  vec3 warm=mix(vec3(1.,.78,.52),vec3(.47,.69,.84),smoothstep(.02,.53,altitude));
  vec3 twilight=mix(vec3(.93,.72,.89),vec3(.43,.49,.78),smoothstep(.04,.80,altitude));
  vec3 atmosphere=uArtAtmos<0.?twilight:warm;
  sky=mix(sky,atmosphere,blue*abs(uArtAtmos)*mix(.64,.15,uNight));
  if(uLandTheme>.5){float mist=(1.-smoothstep(1.,17.,vPos.y))*.28;sky=mix(sky,mix(uFog,uSky,.25),mist);sky=mix(sky,vec3(texLuma(sky)),.07);}
 }
 gl_FragColor=vec4(grade(sky,1.),1.);return;}
if(vMat>12.5&&vMat<20.5){if(uVegetationOn<.5)discard;vec4 foliage=texture2D(uVegetation,plantUVFor(vMat,vNormal.xy));float coverage=foliageCoverage(foliage,vMat);if(coverage<.73)discard;
  vec3 clean=foliage.rgb; /* new decontaminated alpha atlas */vec3 c=clean*(.86+.18*vColor.z)*uLightTint;if(vMat>14.5&&vMat<17.5)c*=vec3(.94,.98,.90);if(vMat>16.5&&vMat<17.5)c*=.94;float shade=getShadow(vec3(0.,1.,0.));c=grade(c,mix(.53,1.,shade)*mix(1.,.54,uNight));
  float haze=1.-exp(-pow(length(vPos-uEye)*.0105,1.6));gl_FragColor=vec4(mix(c,uFog,min(.9,haze)),1.);return;}
 // Close vegetation is fixed in world space, with photographed leaf detail.
 if(vMat>39.5&&vMat<44.5){if(uVegetationOn<.5)discard;
  vec4 px=texture2D(uVegetation,leafUVFor(vMat,vNormal.xy));if(leafCoverage(px,vMat,vNormal.xy)<.56)discard;
  float shadow=getShadow(vec3(0.,1.,0.)),sun=clamp(.74+.14*vNormal.y+.09*vColor.z,0.,1.);
  vec3 leaf=px.rgb*(.82+.18*vColor.z)*uLightTint;
  leaf=grade(leaf,mix(.53+.52*shadow,.45+.63*shadow,uArt)*sun*mix(1.,.61,uNight));
  float fog=1.-exp(-pow(length(vPos-uEye)*.0105,1.6));gl_FragColor=vec4(mix(leaf,uFog,min(.85,fog)),1.);return;
 }
 float direct=max(dot(n,normalize(uLight)),0.);float shade=getShadow(n);float hemi=.5+.5*n.y;
 float light=mix(.27+.23*hemi,.19+.21*hemi,uArt)+mix(.66,.86,uArt)*direct*mix(.20,1.,shade);
 vec3 L=normalize(uLight),E=normalize(uEye-vPos),H=normalize(L+E);
 float dynamicShade=(vMat<4.5||vMat>28.5)?sphereShadow(n,L):1.;
if((vMat>.5&&vMat<1.5)||(vMat>29.5&&vMat<30.5)){
  float fringe=step(29.5,vMat);vec2 q=vPos.xz;float distance=length(vPos-uEye);
  // Two photographic scales with subtle blade direction, mow pattern and color variation.
  vec2 cell=vec2(fringe,0.);
  vec3 base=turfTile(q,cell,.83);
  vec3 fine=turfTile(vec2(q.y,-q.x),cell,3.05);
  if(uTurfOn>.5&&distance<15.&&uArtAerial<.95){
   float center=texLuma(fine),gx=texLuma(turfTile(vec2(q.y,-q.x-.012),cell,3.05))-center,gz=texLuma(turfTile(vec2(q.y+.012,-q.x),cell,3.05))-center;
   vec3 blade=normalize(n+vec3(gx*1.65,0.,gz*1.65)*(1.-smoothstep(8.,15.,distance)));
   light=mix(.29+.20*hemi,.235+.19*hemi,uArt)+mix(.63,.79,uArt)*max(dot(blade,L),0.)*mix(.19,1.,shade);
  }
  float mottling=noise(q*.58)*.61+noise(q*1.9)*.39;
  // Directional grooming rather than a generic checkerboard. Each
  // destination uses a distinctive cut direction, tinted by its atmosphere.
  float axis=uLandTheme==1.?q.x*.62+q.y*.85:uLandTheme==2.?q.x*.93-q.y*.37:uLandTheme==3.?q.x*.39+q.y*.92:uLandTheme==4.?q.y:q.x;
  float mow=smoothstep(.17,.83,sin(axis*2.35)*.5+.5);
  float crosscut=smoothstep(.12,.87,sin((q.y-q.x*.25)*2.1)*.5+.5);
  float groom=noise(q*12.0);
  vec3 photo=mix(base,fine,.43*(1.-uArt*smoothstep(5.,14.,distance)))*vec3(1.18,1.29,1.39);
  float tex=texLuma(photo);photo=mix(photo,vec3(tex),.06);photo*=.89+.38*texLuma(base);
  // Directional mowing sheen, broad worn-in variations and cool shaded blades.
  if(uTurfOn>.5)c=mix(c,photo,.56*(1.-uArtAerial)*(1.-uArt*smoothstep(5.,12.,distance)));else if(uTextureOn>.5)c=mix(c,tile(q,vec2(0.,0.),.68),.43);
  vec3 turfTint=uLandTheme==1.?vec3(.85,1.08,1.09):uLandTheme==2.?vec3(1.08,1.0,.78):uLandTheme==3.?vec3(1.09,1.02,.87):uLandTheme==4.?vec3(.77,1.06,1.14):vec3(.98,.965,.99);
  c*=turfTint;
  float stripe=uLandTheme<.5?.058:.125;
  c*=uLandTheme<.5?(.93+stripe*mow*(1.-fringe)+.115*mottling+.023*crosscut*(1.-fringe)):(.89+.125*mow*(1.-fringe)+.15*mottling+.032*crosscut*(1.-fringe));
  c*=mix(1.,.97+.065*groom,(1.-uArtAerial)*(1.-smoothstep(7.,16.,distance)));
  c=mix(c,c*vec3(1.07,.99,.90),.18*noise(q*.35));
  float cupD=length(vPos.xz-uCup.xz);float lip=max(0.,cupD-uCup.w);
  c*=mix(.84,1.,smoothstep(0.,.105,lip));
  float rough=(texLuma(fine)-.24)*.22*exp(-distance*.075)*(1.-uArtAerial)*(1.-uArt*smoothstep(5.,12.,distance));
  float velvet=pow(1.-max(dot(n,E),0.),2.2)*.13;
  c+=vec3(.19,.25,.13)*(velvet+max(rough,0.));
  c*=mix(1.,.75,fringe);c*=mix(vec3(.78,.86,.91),vec3(1.),.36+.64*shade);
 }
else if(vMat>1.5&&vMat<2.5){float grain=.91+.08*sin(vPos.x*17.+vPos.z*12.+sin(vPos.y*37.))+noise(vec2(vPos.x*1.4+vPos.z*1.7,vPos.y*42.))*.09;c*=grain;if(uTextureOn>.5){vec2 uv=n.y>.7?vPos.xz:abs(n.x)>.6?vec2(vPos.z,vPos.y):vec2(vPos.x,vPos.y);vec3 tx=tile(uv,vec2(1.,0.),.65);c=mix(c,tx,.27)*grain;if(uArchitectureOn>.5){vec3 wood=archTile(vec2(uv.y,uv.x),3.,.63);c=mix(c,wood,.64)*(.94+.09*grain);}}}
else if(vMat>2.5&&vMat<3.5){
  vec2 q=vPos.xz;float r=noise(q*25.);c*=.88+.10*r+.07*noise(q*2.3);
  if(uTurfOn>.5){vec3 sand=turfTile(q,vec2(0.,1.),1.05);c=mix(c,sand,.49);c*=.80+.20*max(0.,n.y);}
  else if(uTextureOn>.5)c=mix(c,tile(q,vec2(0.,1.),1.2),.58);
  // Delicate combing marks in natural sand: no raised painted outline.
  float rake=sin(q.y*32.+noise(q*.65)*2.6+q.x*.65);
  c*=.965+.035*smoothstep(.15,.88,rake*.5+.5);
  if(uLandTheme==2.)c*=vec3(1.02,.97,.88);else if(uLandTheme==1.)c*=vec3(1.03,1.08,1.13);
 }
else if(vMat>3.5&&vMat<4.5){
  vec2 q=vPos.xz;float t=uTime*.34,a=noise(q*2.1+vec2(t*.4,t*.23)),b=noise(q*4.3+vec2(-t*.5,t*.32));
  vec3 wn=normalize(vec3((a-.5)*.17,1.,(b-.5)*.15));
  float fresnel=.10+.83*pow(1.-max(dot(wn,E),0.),4.);
  vec3 refl=reflect(-E,wn);float u=fract(atan(refl.z,refl.x)/6.283185*1.8+1.03);
  vec3 reflectSky=mix(uFog,uSky,.65);if(uBackdropOn>.5)reflectSky=mix(reflectSky,texture2D(uBackdrop,vec2(u,clamp(.74-refl.y*.54,.05,.93))).rgb,.76);
  vec3 depth=c*vec3(.68,.96,1.0);
  float caustic=pow(max(0.,sin(q.x*7.+3.4*b+t)*sin(q.y*6.-2.8*a-t*.8)),5.);
  vec3 sparkle=uLandTheme==3.?vec3(1.,.78,.46):uLandTheme==4.?vec3(.38,.86,1.):vec3(.61,.96,.91);
  c=mix(depth*(.88+.24*a)+sparkle*caustic*.075,reflectSky,fresnel*.86);
  float glint=pow(max(dot(wn,H),0.),68.)*.78*shade;float ripple=pow(max(0.,sin(q.x*5.2+q.y*3.9+t+4.8*a+2.7*b)),12.)*.084;
  c+=sparkle*(glint+ripple);light=.93+.07*shade;
 }
else if(vMat>4.5&&vMat<5.5){
  // Candy-gloss Ball2 golf ball: deep red -Y half, deep blue +Y half, green
  // groove with a crisp dark edge, real dimples and a polished clear coat.
  vec3 local=normalize(vec3(dot(n,uBallOrient[0]),dot(n,uBallOrient[1]),dot(n,uBallOrient[2])));
  float side=local.y,ay=abs(side);
  vec3 cap=side<0.?vec3(.70,.15,.23):vec3(.12,.29,.74);
  float groove=1.-smoothstep(.052,.064,ay),edge=smoothstep(.052,.064,ay)*(1.-smoothstep(.070,.086,ay));
  c=mix(cap,vec3(.729,.984,.271),groove);c=mix(c,vec3(.10,.20,.07),edge*.75);
  vec3 dimple=golfDimple(local);
  vec3 delta=dimple-local*dot(local,dimple);
  float land=smoothstep(.07,.09,ay),radius=length(delta),pit=(1.-smoothstep(.040,.068,radius))*land;
  // Normal points into each shallow depression, not out like a raised dot.
  float rim=(1.-smoothstep(.050,.072,radius))*smoothstep(.005,.045,radius)*land;
  vec3 dent=normalize(n+.30*rim*(uBallOrient*delta)/max(radius,.001));
  c*=1.-.18*pit;
  vec3 R=reflect(-E,dent);float fres=.05+.95*pow(1.-max(dot(dent,E),0.),5.);
  vec3 sheen=mix(uSky*.85,vec3(1.),smoothstep(.45,.95,R.y));
  c+=vec3(1.)*pow(max(dot(dent,H),0.),160.)*(.55+.45*(1.-pit))*1.2;
  c+=sheen*(.03+.40*fres)*(1.-.5*groove)*(1.-.4*pit);
  c+=vec3(.729,.984,.271)*groove*.10;
  light=.49+.14*hemi+.48*max(dot(dent,L),0.)*mix(.37,1.,shade);

 }
else if(vMat>51.5&&vMat<52.5){
 // Dense stylized leaves: no alpha planes. Local color variation maintains
 // rounded gradients and small canopy detail from the flyover.
 vec3 weights=pow(abs(n),vec3(3.));weights/=max(.001,weights.x+weights.y+weights.z);
 vec3 leaf=canopySample(vPos.zy)*weights.x+canopySample(vPos.xz)*weights.y+canopySample(vPos.xy)*weights.z;
 float foliage=noise(vPos.xz*13.0+vec2(vPos.y*7.7,vPos.y*3.4));
 float broad=noise(vPos.xz*2.1+vec2(vPos.y*1.7,-vPos.y*.72));
 if(uVegetationOn>.5)c=mix(c,c*(.55+1.13*texLuma(leaf)),.85);
 c*=.89+.13*foliage+.16*broad;
 c+=vec3(.065,.068,.019)*pow(1.-max(dot(n,E),0.),2.);
 light=max(light,.40+.23*direct);
 }
else if(vMat>52.5&&vMat<53.5){
 // Mountain faces use diffuse strata at geological scale, never repeating
 // horizontal architectural stripes. Snow stays softly shaded and blue.
 float grains=noise(vPos.xz*3.2+vec2(vPos.y*1.3,vPos.y*.43));
 float strata=noise(vPos.xz*.34+vec2(vPos.y*.53,vPos.y*.17));
 c*=.81+.14*grains+.16*strata;
 light=max(light,.42);
 }
else if(vMat>48.5&&vMat<49.5){
  // Brushed gilded bronze, with broad reflected sky and directional glints.
  vec3 reflected=reflect(-E,n);float facing=pow(1.-max(dot(n,E),0.),2.2);
  float grain=.92+.08*noise(vec2(vPos.y*65.,vPos.x*1.7+vPos.z*1.3));
  vec3 env=mix(vec3(.22,.27,.19),mix(uSky,vec3(1.,.88,.61),.48),smoothstep(-.5,.62,reflected.y));
  c=c*grain*(.46+.75*env)+vec3(.95,.77,.44)*(.19*facing+.32*pow(max(dot(n,H),0.),47.));
  light=max(.64,light);
 }
else if(vMat>49.5&&vMat<50.5){
  // Matte lacquer / woven silk: restrained satin, subtle grain and edge glints.
  c*=.91+.09*noise(vPos.xz*23.+vPos.y*12.);c+=.075*pow(max(dot(n,H),0.),27.);
  light=max(light,.56);
 }
else if(vMat>50.5&&vMat<51.5){
  // Petals receive soft transmitted light.
  c*=.94+.12*noise(vPos.xz*14.+vPos.y*10.);
  light=max(light,.66+.14*direct);
 }
else if(vMat>47.5&&vMat<48.5){
  float shimmer=.75+.25*noise(vPos.xz*18.+vec2(uTime*.18,-uTime*.23));
  c=mix(c,mix(uSky,vec3(.75,.92,.86),.60),.38*shimmer);
  c+=.05*pow(max(dot(n,H),0.),44.);light=.91;
 }
else if(vMat>44.5&&vMat<47.5){
  // V31: sculpted stone, glossy ceramic and satin timber, three
  // intentionally different materials sharing the regional palettes.
  vec2 q=n.y>.65?vPos.xz:abs(n.x)>.65?vPos.zy:vPos.xy;
  if(vMat<45.5){
   float stratum=sin(vPos.y*28.+noise(vPos.xz*1.5)*3.5);
   c*=.88+.11*noise(q*16.)+.10*noise(q*2.4)+(uLandTheme==2.?.07*stratum:0.);
   if(uArchitectureOn>.5)c*=.70+.59*texLuma(archTile(q,uLandTheme==2.?1.:2.,1.27));
   c+=vec3(.92,.82,.64)*pow(max(dot(n,H),0.),38.)*.07;
  }else if(vMat<46.5){
   float glaze=.90+.10*noise(q*1.6)+.036*noise(q*32.);
   c*=glaze;c+=mix(uSky,vec3(.98),.72)*(.25*pow(max(dot(n,H),0.),72.)+.065*pow(1.-max(dot(n,E),0.),3.));
  }else{
   float grain=noise(vec2(q.x*1.8,q.y*24.))*.09+.025*sin(q.y*28.+noise(q*2.)*3.);
   c*=.90+grain;
   if(uArchitectureOn>.5)c*=.74+.55*texLuma(archTile(vec2(q.y,q.x),3.,1.07));
   c+=vec3(1.,.80,.52)*pow(max(dot(n,H),0.),44.)*.16;
  }
  light=max(light,.56+.12*uNight);
 }
else if(vMat>38.5&&vMat<39.5){
  // Satin anodized rail and loop structure, with anisotropic highlights.
  vec2 q=abs(n.x)>.65?vPos.zy:abs(n.z)>.65?vPos.xy:vPos.xz;
  c*=.90+.07*noise(vec2(q.x*2.0,q.y*85.))+.055*noise(q*10.);
  c+=mix(uSky,vec3(.84),.58)*pow(max(dot(n,H),0.),53.)*.28;
  light=max(.56,light);
 }
else if(vMat>37.5&&vMat<38.5){
  // Real polymer cup liner falls into deep cavity shade below turf.
  float dep=max(0.,uCup.y-vPos.y);c*=mix(.83,.08,smoothstep(.035,.26,dep));light=.82;
 }
else if(vMat>36.5&&vMat<37.5){
  vec3 bark=groundTile(vPos.xz,vec2(1.,1.),1.22);c=uGroundOn>.5?mix(c,bark,.83):c*.74;
  c*=.84+.14*noise(vPos.xz*2.7);
 }
else if(vMat>35.5&&vMat<36.5){
  vec2 q=abs(n.x)>.65?vPos.zy:abs(n.z)>.65?vPos.xy:vPos.xz;
  vec3 tx=archTile(q,1.,.83);float stratum=sin(vPos.y*17.+noise(vPos.xz*.8)*2.4);
  if(uArchitectureOn>.5)c=mix(c,tx,.32);c*=.86+.11*stratum+.10*noise(q*3.3);c+=pow(max(dot(n,H),0.),56.)*.065;
 }
else if(vMat>34.5&&vMat<35.5){
  float foam=noise(vPos.xz*27.+vec2(uTime*.6,-uTime*.45));c=mix(vec3(.35,.59,.58),vec3(.89,.97,.95),smoothstep(.3,.78,foam));light=.88;
 }
else if(vMat>33.5&&vMat<34.5){
  float fall=noise(vec2(vPos.x*38.,vPos.y*3.8+uTime*3.4)),ripple=noise(vec2(vPos.x*76.,vPos.y*8.+uTime*5.0));
  c=mix(vec3(.37,.66,.66),vec3(.91,.98,.96),smoothstep(.18,.88,fall*.72+ripple*.28));c+=.12*pow(max(dot(n,H),0.),30.);light=.94;
 }
else if(vMat>32.5&&vMat<33.5){
  vec2 q=vPos.xz;vec2 quadrant=uLandTheme==2.?vec2(1.,0.):(uLandTheme==1.||uLandTheme==3.)?vec2(0.,1.):vec2(0.,0.);
  float near=1.-smoothstep(12.,40.,length(vPos-uEye));
  vec3 tex=groundTile(q,quadrant,.54),detail=groundTile(vec2(q.y,-q.x),quadrant,1.55);
  if(uGroundOn>.5){
   vec3 natural=mix(tex,detail,.34)*vec3(1.08,1.12,1.09);
   if(uLandTheme==0.||uLandTheme==4.)natural*=vec3(.92,1.09,1.03);
   c=mix(c,natural,mix(.66+.14*near,.39+.13*near,uArt));
  }else if(uTextureOn>.5)c=mix(c,tile(q,quadrant,.53),.56);
  c*=.83+.22*noise(q*.41)+.12*noise(q*2.8);
  light=max(light,.41+.09*uNight);
 }
else if(vMat>31.5&&vMat<32.5){c*=.95+.055*noise(vPos.xy*55.+vPos.z);light=max(light,.80);}
else if(vMat>28.5&&vMat<29.5){
  // True textured stone: diffuse relief and soft roughness, not a flat-color board.
  vec2 q=n.y>.65?vPos.xz:abs(n.x)>.65?vPos.zy:vPos.xy;
  float stain=.84+.22*noise(q*2.8)+.15*noise(q*31.);
  if(uArchitectureOn>.5){
   float id=uTheme==2.?1.:uNight>.5?7.:2.;
   vec3 tx=archTile(q,id,1.44);float l=texLuma(tx);
   c=mix(c,c*(.44+1.26*l),.86);
   if(n.y>.6&&uTurfOn>.5){vec3 stone=turfTile(q,vec2(1.,1.),2.2);c=mix(c,c*(.68+.72*texLuma(stone)),.32);}
  }
  float along=abs(n.x)>.65?vPos.z:vPos.x;
  float seam=1.-smoothstep(.006,.019,abs(fract(along*.91+.31)-.5));
  c*=stain*(1.-seam*.19);c+=mix(uSky,vec3(.95),.78)*.13*pow(max(dot(n,H),0.),39.);light=max(light,.49+.13*uNight);
 }
else if(vMat>25.5&&vMat<26.5){
  vec2 q=vPos.xz;float a=noise(q*.48+vec2(uTime*.052,-uTime*.032)),b=noise(q*1.61+vec2(-uTime*.065,uTime*.047)),d=noise(q*4.6+vec2(uTime*.07,uTime*.054));
  vec3 wn=normalize(vec3((a-.5)*.105,1.,(b-.5)*.12));
  float fresnel=.105+.81*pow(1.-max(dot(wn,E),0.),3.3);vec3 teal=mix(vec3(.08,.28,.32),vec3(.21,.56,.54),a*.65+b*.35);
  if(uLandTheme==3.)teal=mix(vec3(.095,.23,.31),vec3(.24,.35,.40),a*.65+b*.35);
  vec3 r=reflect(-E,wn),sky=mix(uFog,uSky,.65);
  if(uBackdropOn>.5)sky=mix(sky,texture2D(uBackdrop,vec2(fract(atan(r.z,r.x)/6.2831853*1.8+1.03),clamp(.32-r.y*.17,.05,.42))).rgb,.44);
  c=mix(teal,sky,fresnel*.78);c+=.025*d+.29*pow(max(dot(wn,H),0.),82.);light=.94;
 }
 else if(vMat>26.5&&vMat<27.5){if(uTurfOn>.5)c=mix(c,turfTile(vPos.xz,vec2(1.,1.),1.12),.69);else if(uArchitectureOn>.5)c=mix(c,archTile(vPos.xz,6.,1.25),.72);c*=.88+.15*noise(vPos.xz*12.);}
 else if(vMat>24.5){float spec=pow(max(dot(n,H),0.),60.)*.25;c+=spec;}
 else if(vMat>23.5){vec2 uv=abs(n.x)>.6?vec2(vPos.z,vPos.y):vec2(vPos.x,vPos.y);if(n.y>.5)uv=vPos.xz;float row=floor(uv.y*5.);vec2 cell=fract(vec2(uv.x*2.6+mod(row,2.)*.5,uv.y*5.));float grout=smoothstep(.006,.053,min(min(cell.x,1.-cell.x),min(cell.y,1.-cell.y)));c*=mix(.57,.90+.16*hash(floor(uv*vec2(2.6,5.))),grout);if(uTextureOn>.5)c=mix(c,tile(uv,vec2(1.,1.),.52),.13*grout);if(uArchitectureOn>.5)c=mix(c,archTile(uv,0.,.72),.83);}
 else if(vMat>22.5){float f=.22+.62*pow(1.-max(dot(n,E),0.),3.);c=mix(c,mix(uFog,uSky,.7),f);c+=pow(max(dot(n,H),0.),32.)*.25;}
 else if(vMat>21.5){vec2 uv=vPos.xz*vec2(5.8,4.9);float joints=smoothstep(.02,.10,min(fract(uv.x+floor(uv.y)*.5),fract(uv.y)));c*=.82+.16*joints+.08*noise(vPos.xz*4.);if(uArchitectureOn>.5)c=mix(c,archTile(vPos.xz,uTheme==1.?5.:4.,.86),.77);}
 else if(vMat>20.5){c*=.94+.10*noise(vPos.xz*9.+vPos.y*7.);if(uArchitectureOn>.5){vec2 uv=abs(n.x)>.6?vPos.zy:vPos.xy;c=mix(c,archTile(uv,uTheme==2.?1.:uNight>.5?7.:2.,.70),.65);}}
 else if(vMat>11.5){c*=.89+noise(vPos.xz*8.+vPos.y)*.21;}else if(vMat>10.5){light=1.;}else if(vMat>9.5){if(uTextureOn>.5){vec2 uv=abs(n.x)>.65?vPos.zy:abs(n.z)>.65?vPos.xy:vPos.xz;vec3 tx=tile(uv,vec2(1.,1.),.54);c=mix(c,tx,.45);}c*=.86+noise(vPos.xz*.9+vPos.y)*.20;}else if(vMat>7.5){c*=.79+noise(vPos.xz*.27)*.23+noise(vPos.xz*2.3)*.13+noise(vPos.xz*13.)*.09;if(uTextureOn>.5){vec3 tx=tile(vPos.xz,uTheme==2.?vec2(0.,1.):vec2(0.,0.),.44);float l=texLuma(tx);c*=.82+.36*l;}}
else if(vMat>5.5){light=1.;}
 // Art-directed regional lighting + local practical light pools. The
 // green remains legible and interactive even in the night circuit.
 bool green=(vMat>.5&&vMat<1.5)||(vMat>29.5&&vMat<30.5);
 if(green){light=max(light,.48+.19*uNight);c*=mix(uLightTint,vec3(1.),.48);}
 else if(vMat>4.5&&vMat<5.5){light=max(light,.52+.26*uNight);c*=mix(uLightTint,vec3(1.),.80);}
 else if(vMat<5.5||vMat>7.5)c*=uLightTint*mix(1.,vMat>28.5?.83:.62,uNight);
 if(uNight>.5&&vMat!=7.&&vMat!=6.){
  vec3 lamps=vec3(0.);for(int i=0;i<6;i++){vec3 d=uPractical[i].xyz-vPos;float rr=dot(d,d),atten=uPractical[i].w/(.55+rr*1.18);float facing=max(0.,dot(n,normalize(d+vec3(.0001))));
   vec3 color=mod(float(i),2.)<.5?vec3(.74,.90,1.):vec3(1.,.87,.58);lamps+=color*atten*(.15+.85*facing);}
  c+=lamps*.13;light+=texLuma(lamps)*.24;
 }
 // Apply shadows to real geometry (no floating disc), including a little
 // contact ambient occlusion in the fringe and around the cup opening.
 if(uArt>.5&&vMat!=7.&&vMat!=6.&&!(vMat>4.5&&vMat<5.5)){c*=mix(vec3(.86,.96,1.04),vec3(1.02,1.0,.97),.37+.63*shade);}
 if(!(vMat>4.5&&vMat<5.5))light*=dynamicShade;
 c=grade(c,light);
 float fog=1.-exp(-pow(length(vPos-uEye)*mix(.0098,.0112,uArt),1.53));
 c=mix(c,grade(uFog,.92),min(.87,fog));gl_FragColor=vec4(c,1.);}`;
const shadowVert=`attribute vec3 aPos,aNormal,aColor;attribute float aMat;varying float vShadowMat;varying vec2 vUV;uniform mat4 uLightVP;uniform vec3 uLight;
 void main(){vShadowMat=aMat;vUV=vec2(mix(aNormal.x,1.-aNormal.x,aNormal.z),aNormal.y);vec3 p=aPos;if(aMat>12.5&&aMat<20.5){vec2 d=uLight.xz;vec2 right=vec2(-d.y,d.x)/max(length(d),.001);p.xz+=right*(aNormal.x-.5)*aColor.x;p.y+=(1.-aNormal.y)*aColor.y;}gl_Position=uLightVP*vec4(p,1.);}`;
const shadowFrag=`#ifdef GL_FRAGMENT_PRECISION_HIGH
precision highp float;
#else
precision mediump float;
#endif
varying float vShadowMat;varying vec2 vUV;uniform sampler2D uVegetation;uniform float uVegetationOn;
${plantUV}
void main(){if(vShadowMat>39.5&&vShadowMat<44.5){if(uVegetationOn<.5||leafCoverage(texture2D(uVegetation,leafUVFor(vShadowMat,vUV)),vShadowMat,vUV)<.56)discard;}if(vShadowMat>12.5&&vShadowMat<20.5){if(uVegetationOn<.5||foliageCoverage(texture2D(uVegetation,plantUVFor(vShadowMat,vUV)),vShadowMat)<.73)discard;}if((vShadowMat>8.5&&vShadowMat<9.5)||(vShadowMat>10.5&&vShadowMat<11.5))discard;float z=gl_FragCoord.z;float a=floor(z*255.)/255.;gl_FragColor=vec4(a,fract(z*255.),0.,1.);}`;

function compile(gl,type,src){const sh=gl.createShader(type);gl.shaderSource(sh,src);gl.compileShader(sh);if(!gl.getShaderParameter(sh,gl.COMPILE_STATUS))throw new Error(gl.getShaderInfoLog(sh));return sh;}
function mult(a,b){const r=new Float32Array(16);for(let i=0;i<4;i++)for(let j=0;j<4;j++)for(let k=0;k<4;k++)r[i*4+j]+=a[k*4+j]*b[i*4+k];return r}
function perspective(fov,aspect,near,far){const f=1/Math.tan(fov/2),d=near-far;return new Float32Array([f/aspect,0,0,0,0,f,0,0,0,0,(far+near)/d,-1,0,0,2*near*far/d,0]);}
function ortho(l,r,b,t,n,f){return new Float32Array([2/(r-l),0,0,0,0,2/(t-b),0,0,0,0,-2/(f-n),0,-(r+l)/(r-l),-(t+b)/(t-b),-(f+n)/(f-n),1]);}
function view(eye,target){const z=norm(sub(eye,target)),x=norm(cross([0,1,0],z)),y=cross(z,x);return new Float32Array([... [x[0],y[0],z[0],0],...[x[1],y[1],z[1],0],...[x[2],y[2],z[2],0],-dot(x,eye),-dot(y,eye),-dot(z,eye),1])}
// Course pictures are fetched and decoded once per page and shared by every
// 3D view, so a hole can be fully loaded before anyone putts on it.
const SHARED_TEXTURES=['materials.webp','vegetation.webp','architecture.webp','turf.webp','ground.webp'];
const pictures=new Map();
function textureVersion(name){return (name==='ground.webp'||name==='vegetation.webp')?28:27}
function backdropName(course){const t=course?.theme;return ['night','sunset'].includes(t)?t:t==='desert'?'desert':t==='lagoon'?'lagoon':t==='meadow'?'forest':null}
function picture(name){
 if(typeof Image!=='function'||typeof document==='undefined')return null;
 let entry=pictures.get(name);
 if(!entry){
  const img=new Image();try{img.decoding='async';}catch{}
  img.src=new URL('./golf-textures/'+name+'?v='+textureVersion(name),document.baseURI).href;
  // Decode away from the drawing loop; fall back to the plain load event.
  const loaded=()=>!!(img.complete&&img.naturalWidth);
  const settled=typeof img.decode==='function'?img.decode().then(()=>true,()=>loaded()):new Promise(done=>{if(img.complete){done(loaded());return;}img.addEventListener('load',()=>done(true),{once:true});img.addEventListener('error',()=>done(false),{once:true});});
  entry={img,settled};pictures.set(name,entry);
 }
 return entry;
}
function preload(course){for(const name of SHARED_TEXTURES)picture(name);const env=backdropName(course);if(env)picture(env+'.webp');}
const pause=()=>new Promise(done=>setTimeout(done,0));
class World{
 constructor(canvas){this.canvas=canvas;this.gl=canvas.getContext('webgl',{alpha:false,antialias:true,powerPreference:'high-performance',preserveDrawingBuffer:false});if(!this.gl)throw Error('3D graphics unavailable');const gl=this.gl,pr=gl.createProgram();gl.attachShader(pr,compile(gl,gl.VERTEX_SHADER,vert));gl.attachShader(pr,compile(gl,gl.FRAGMENT_SHADER,frag));gl.linkProgram(pr);if(!gl.getProgramParameter(pr,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(pr));gl.useProgram(pr);this.attrs=['aPos','aNormal','aColor','aMat'].map(n=>gl.getAttribLocation(pr,n));this.uniforms={};for(const n of ['uVP','uLightVP','uEye','uLight','uFog','uSky','uBackdropTint','uTime','uShadow','uShadowOn','uMaterials','uBackdrop','uTextureOn','uBackdropOn','uVegetation','uVegetationOn','uLightTint','uNight','uShadowTexel','uBallShadow','uArchitecture','uArchitectureOn','uTheme','uTurf','uTurfOn','uBallOrient','uBallSphere','uCup','uGround','uGroundOn','uLandTheme','uArt','uArtAtmos','uArtAerial','uPractical[0]'])this.uniforms[n]=gl.getUniformLocation(pr,n);this.static=gl.createBuffer();this.dynamic=gl.createBuffer();this.pr=pr;gl.enable(gl.DEPTH_TEST);gl.enable(gl.BLEND);gl.blendFunc(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA);gl.depthFunc(gl.LEQUAL);this.course=null;this.eye=null;this.makeShadow();this.materials=this.loadTexture('materials.webp');this.vegetation=this.loadTexture('vegetation.webp');this.architecture=this.loadTexture('architecture.webp');this.turf=this.loadTexture('turf.webp');this.ground=this.loadTexture('ground.webp');this.backdrops={};this.look=null;this.angle=null;this.fov=62*Math.PI/180;this.cameraMode='pov';this.last=0;this.ballDist=0;this.ballLast=null;this.ballBasis=basisDefault();this.wasHoled=false;this.sinkStart=null;this.lost=false;canvas.addEventListener('webglcontextlost',e=>{e.preventDefault();this.lost=true;});canvas.addEventListener('webglcontextrestored',()=>{this.lost=true;});}
 makeShadow(){const gl=this.gl;this.shadowOK=false;const program=gl.createProgram();try{gl.attachShader(program,compile(gl,gl.VERTEX_SHADER,shadowVert));gl.attachShader(program,compile(gl,gl.FRAGMENT_SHADER,shadowFrag));gl.linkProgram(program);if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(program));this.shadowProgram=program;this.shadowPos=gl.getAttribLocation(program,'aPos');this.shadowMat=gl.getAttribLocation(program,'aMat');this.shadowNormal=gl.getAttribLocation(program,'aNormal');this.shadowColor=gl.getAttribLocation(program,'aColor');this.shadowLight=gl.getUniformLocation(program,'uLight');this.shadowVeg=gl.getUniformLocation(program,'uVegetation');this.shadowVegOn=gl.getUniformLocation(program,'uVegetationOn');this.shadowUniform=gl.getUniformLocation(program,'uLightVP');this.shadowTexture=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,this.shadowTexture);this.shadowSize=SHADOW_SIZE;gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,this.shadowSize,this.shadowSize,0,gl.RGBA,gl.UNSIGNED_BYTE,null);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.NEAREST);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.NEAREST);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);const fb=gl.createFramebuffer();this.shadowFramebuffer=fb;gl.bindFramebuffer(gl.FRAMEBUFFER,fb);gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,this.shadowTexture,0);const rb=gl.createRenderbuffer();gl.bindRenderbuffer(gl.RENDERBUFFER,rb);gl.renderbufferStorage(gl.RENDERBUFFER,gl.DEPTH_COMPONENT16,this.shadowSize,this.shadowSize);gl.framebufferRenderbuffer(gl.FRAMEBUFFER,gl.DEPTH_ATTACHMENT,gl.RENDERBUFFER,rb);this.shadowOK=gl.checkFramebufferStatus(gl.FRAMEBUFFER)===gl.FRAMEBUFFER_COMPLETE;}catch(e){console.warn('Shadow pass unavailable:',e.message);}finally{gl.bindFramebuffer(gl.FRAMEBUFFER,null);gl.useProgram(this.pr);}}
 shadowMap(){const gl=this.gl;this.lightVP=mult(ortho(-25,25,-25,25,1,100),view(mul(norm(this.palette.sun),43),[0,0,0]));if(!this.shadowOK)return;gl.bindFramebuffer(gl.FRAMEBUFFER,this.shadowFramebuffer);gl.viewport(0,0,this.shadowSize,this.shadowSize);gl.clearColor(1,1,1,1);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);gl.useProgram(this.shadowProgram);gl.disable(gl.BLEND);gl.uniformMatrix4fv(this.shadowUniform,false,this.lightVP);gl.uniform3fv(this.shadowLight,this.palette.sun);gl.activeTexture(gl.TEXTURE3);gl.bindTexture(gl.TEXTURE_2D,this.vegetation?.texture||null);gl.uniform1i(this.shadowVeg,3);gl.uniform1f(this.shadowVegOn,this.vegetation?.ready?1:0);gl.bindBuffer(gl.ARRAY_BUFFER,this.static);for(const a of this.attrs)gl.disableVertexAttribArray(a);gl.enableVertexAttribArray(this.shadowPos);gl.vertexAttribPointer(this.shadowPos,3,gl.FLOAT,false,40,0);gl.enableVertexAttribArray(this.shadowMat);gl.vertexAttribPointer(this.shadowMat,1,gl.FLOAT,false,40,36);gl.enableVertexAttribArray(this.shadowNormal);gl.vertexAttribPointer(this.shadowNormal,3,gl.FLOAT,false,40,12);gl.enableVertexAttribArray(this.shadowColor);gl.vertexAttribPointer(this.shadowColor,3,gl.FLOAT,false,40,24);gl.drawArrays(gl.TRIANGLES,0,this.count);gl.bindFramebuffer(gl.FRAMEBUFFER,null);gl.useProgram(this.pr);gl.enable(gl.BLEND);}
 loadTexture(name){const gl=this.gl,texture=gl.createTexture(),entry={texture,ready:false,promise:Promise.resolve(false)};gl.bindTexture(gl.TEXTURE_2D,texture);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,1,1,0,gl.RGBA,gl.UNSIGNED_BYTE,new Uint8Array([180,200,140,255]));gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);const source=picture(name);if(source){const img=source.img;entry.promise=source.settled.then(ok=>{if(!ok||this.lost)return false;gl.bindTexture(gl.TEXTURE_2D,texture);gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL,false);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,img);if((img.width&(img.width-1))===0&&(img.height&(img.height-1))===0){gl.generateMipmap(gl.TEXTURE_2D);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);}entry.ready=true;this.assetsDirty=true;this.canvas.dispatchEvent(new Event('golfassets'));return true;}).catch(()=>false);}return entry;}
 load(course,preserveCamera=false){this.course=course;this.usingVegetation=!!this.vegetation?.ready;const ready=this.prepared,s=ready&&ready.course===course&&ready.vegetation===this.usingVegetation?ready.scene:scene(course,this.usingVegetation);this.prepared=null;this.palette=s.p;this.scenicMotion=s.mesh.scenicMotion;this.scenicTime=0;this.scenicLast=undefined;this.scenicTick=undefined;this.scenicPose=null;this.practicals=new Float32Array(24);for(const [i,q] of lightStations(course).entries())this.practicals.set(q,i*4);const env=backdropName(course);this.backdrop=env?(this.backdrops[env]||(this.backdrops[env]=this.loadTexture(env+'.webp'))):null;const gl=this.gl;gl.bindBuffer(gl.ARRAY_BUFFER,this.static);this.visibilityData=new Float32Array(s.mesh.data);this.visibilityIndex=ready&&ready.course===course&&ready.vegetation===this.usingVegetation&&ready.visibility||null;if(this.visibilityIndex)this.visibilityData=null;this.visibilityDeck=null;gl.bufferData(gl.ARRAY_BUFFER,this.visibilityData,gl.STATIC_DRAW);this.count=s.mesh.data.length/10;this.shadowMap();if(!preserveCamera){this.eye=null;this.look=null;this.angle=null;this.ballDist=0;this.ballLast=null;this.ballBasis=basisDefault();this.wasHoled=false;this.sinkStart=null;this.loopUntil=0;this.followPos=null;}}
 // Everything a hole needs before the first putt: the shared course pictures
 // and this world's backdrop on the graphics card, the hole's 3D model and
 // shadows, the camera's view check, and one drawn frame. The hole's first
 // seconds then find it all ready instead of loading it mid-play.
 warm(course,ball,angle=0){
  if(this.lost||!course)return Promise.resolve(false);
  const env=backdropName(course);
  if(env&&!this.backdrops[env])this.backdrops[env]=this.loadTexture(env+'.webp');
  const textures=[this.materials,this.vegetation,this.architecture,this.turf,this.ground,env?this.backdrops[env]:null].filter(Boolean);
  return Promise.all(textures.map(t=>t.promise)).then(pause).then(()=>{
   if(this.lost)return false;
   if(this.course!==course||this.usingVegetation!==!!this.vegetation?.ready)this.load(course);
   return pause().then(()=>{
    if(this.lost||this.course!==course)return false;
    const pc=root.PuttCamera;
    if(this.visibilityData&&pc?.visibilityIndex&&!this.visibilityIndex){this.visibilityIndex=pc.visibilityIndex(this.visibilityData);this.visibilityData=null;}
    if(course.deck&&pc?.visibilityIndex&&root.CloverCourseView?.deck&&!this.visibilityDeck)this.visibilityDeck=pc.visibilityIndex(root.CloverCourseView.deck(course));
    return pause();
   }).then(()=>{
    if(this.lost||this.course!==course)return false;
    if(ball){
     // The address view, then the intro's first view, in one task: only the
     // intro view is ever shown. Camera memory is cleared for the real start.
     const keep=this.cameraMode;
     try{this.draw(course,ball,{angle,camera:'pov',aim:true,eyesUp:true,snap:true});this.draw(course,ball,{angle,camera:'pov',aim:true,eyesUp:true,fly:1,snap:true});}catch{}
     this.cameraMode=keep;this.eye=null;this.look=null;this.angle=null;this.ballDist=0;this.ballLast=null;this.ballBasis=basisDefault();this.wasHoled=false;this.sinkStart=null;this.loopUntil=0;this.followPos=null;
    }
    return textures.every(t=>t.ready);
   });
  });
 }
 // Build the next hole's 3D model ahead of time (the screen is still), so
 // starting that hole only has to hand it to the graphics card.
 prepare(course){
  if(this.lost||!course||this.course===course||this.prepared?.course===course)return;
  try{const vegetation=!!this.vegetation?.ready,built=scene(course,vegetation),pc=root.PuttCamera;
   this.prepared={course,vegetation,scene:built,visibility:pc?.visibilityIndex?pc.visibilityIndex(new Float32Array(built.mesh.data)):null};
  }catch{this.prepared=null;}
 }
 ready(course){return !!course&&this.course===course&&!this.lost&&this.usingVegetation===!!this.vegetation?.ready}
 batch(buffer,n){const gl=this.gl;gl.bindBuffer(gl.ARRAY_BUFFER,buffer);let offsets=[0,12,24,36];this.attrs.forEach((a,i)=>{gl.enableVertexAttribArray(a);gl.vertexAttribPointer(a,i===3?1:3,gl.FLOAT,false,40,offsets[i]);});gl.drawArrays(gl.TRIANGLES,0,n)}
 draw(course,ball,opt={},now=performance.now()){if(this.lost)return false;if(this.course!==course)this.load(course);else if(this.vegetation&&this.usingVegetation!==this.vegetation.ready)this.load(course,true);const gl=this.gl,c=this.canvas,rect=c.getBoundingClientRect(),dpr=Math.min(1.65,window.devicePixelRatio||1),w=Math.max(2,Math.floor(rect.width*dpr)),h=Math.max(2,Math.floor(rect.height*dpr));if(c.width!==w||c.height!==h){c.width=w;c.height=h;}gl.viewport(0,0,w,h);this.aspect=w/h;const dt=Math.min(.08,Math.max(0,(now-this.last)/1000));this.last=now;this.cloverBall=ball;
 const elev=x=>course.tour?course.height(clamp(x,40,600))*S:0, lift=(ball.h!=null?ball.h*S:elev(ball.x))+(ball.loopT!=null?0:sandLift(course,ball.x,ball.y)),pos=[X(ball.x),.30+lift,Z(ball.y)],aim=opt.angle||0,mode=opt.camera||'pov',speed=Math.hypot(ball.vx||0,ball.vy||0),cupRange=(course.surface?.distance(ball)??Math.hypot(ball.x-course.cup.x,ball.y-course.cup.y))*S,
 pace=clamp(speed/460,0,1), close=clamp((3.7-cupRange)/2.8,0,1)*(1-pace),
 dest=opt.holed?(this.angle??aim):opt.rolling?(speed>32&&cupRange>1.6&&ball.loopT==null?Math.atan2(ball.vy,ball.vx):(this.angle??aim)):aim;
 if(this.angle==null)this.angle=dest;const ad=Math.atan2(Math.sin(dest-this.angle),Math.cos(dest-this.angle));const native=opt.eyesUp&&opt.snap&&!opt.rolling?dest:this.angle+ad*(1-Math.exp(-dt*(opt.rolling?2.35:9)));const cameraProfile=root.PuttCamera?.plan(this,course,ball,opt,dt,aim,native)||{heading:native,bearing:native,glide:0};this.angle=cameraProfile.heading;const f=[Math.cos(cameraProfile.bearing),0,Math.sin(cameraProfile.bearing)];
 this.fov=(this.aspect<1?72:61)*Math.PI/180;let eye,target;
 if(mode==='overview'){eye=[0,Math.max(17.5,20/this.aspect),6.2];target=[0,0,0];}
 else {const dist=(opt.rolling?4.30+2.1*pace:3.80)-1.23*close-.36*cameraProfile.glide+(cameraProfile.pull||0),height=(opt.rolling?2.40+1.85*pace:2.18)-.45*close-.63*cameraProfile.glide+(cameraProfile.lift||0);eye=[pos[0]-f[0]*dist,height,pos[2]-f[2]*dist];target=[pos[0]+f[0]*(4.4-3*close),.55,pos[2]+f[2]*(4.4-3*close)];if(this.aspect<1){const pull=1.48-.24*close;eye=[pos[0]-f[0]*(dist+pull),height+1.69,pos[2]-f[2]*(dist+pull)];target=[pos[0]+f[0]*(3.18-1.60*close),.55,pos[2]+f[2]*(3.18-1.60*close)]}}
 if(mode!=='overview'){
   const near=root.PuttCamera?.addressLens?.(course,ball,opt,aim)||0;
   if(near){
     // Slightly tighter lens and a cup-centered framing target, without
     // changing the shot angle. Only use it when both are on the same green.
     eye[0]+=f[0]*near*.32;eye[2]+=f[2]*near*.32;eye[1]-=near*.09;
   }
   eye[1]+=lift;target[1]+=lift;
   if(course.tour&&!course.surface&&!ball.upper){
    const base=lift+.30,ex=eye[0],ez=eye[2];let inside=true;
    for(let i=1;i<=12;i++){const u=i/12,x=ball.x+(ex-pos[0])*u/S,y=ball.y+(ez-pos[2])*u/S,lane=course.lane(clamp(x,40,600)),on=x>=40&&x<=600&&y>=lane.lo&&y<=lane.hi;
     const floor=elev(x)+(inside&&!on?.47:.105);eye[1]=Math.max(eye[1],base+(floor-base)/u);inside=on;}
    // Begin the cutaway on approach and hold through the exit.
    const loop=course.loop;
    if(ball.loopT!=null)this.loopUntil=now+130;
    if(loop&&opt.rolling&&(ball.loopT!=null||now<this.loopUntil||
      (!ball.looped&&ball.vx>150&&loop.x-ball.x>36&&loop.x-ball.x<115&&Math.abs(ball.y-loop.y)<28))){eye=[X(course.loop.x)-1.2,3.5+elev(loop.x),Z(course.loop.y)+Math.max(8,6/this.aspect)];target=[X(course.loop.x),2+elev(loop.x),Z(course.loop.y)];}
    else if(this.aspect<.95||this.aspect>2){target[1]-=.3;}
    else target[1]+=.20;
   }
 }
 if(course.surface&&mode!=='overview'){
  const sf=course.surface,station=ball.station??40;
  if(course.showcase===13&&station>790)eye[1]=Math.min(eye[1],lift+3.05);
  if(sf.island){const dx=pos[0]-X(sf.island.x),dz=pos[2]-Z(sf.island.y),u=dx*f[0]+dz*f[2],side=Math.abs(dx*f[2]-dz*f[0]),r=sf.island.r*S+.15;
   if(u>0&&side<r){const gap=Math.max(.72,u-Math.sqrt(r*r-side*side));const boom=Math.hypot(pos[0]-eye[0],pos[2]-eye[2]);if(gap<boom){eye[0]=pos[0]-f[0]*gap;eye[2]=pos[2]-f[2]*gap;eye[1]=Math.min(eye[1],lift+1.4+gap*.65);}}}
 }
 // Address framing reserves lower screen space for the shot cockpit.
 if(opt.aim&&mode==='pov'&&!opt.rolling){
   const pull=this.aspect<1?1.05:1.45;
   target[0]-=f[0]*pull;target[2]-=f[2]*pull;target[1]-=.20;
   const near=root.PuttCamera?.addressLens?.(course,ball,opt,aim)||0;
   if(near){const cup=flagPose(course),weight=near*.65;
    target[0]=target[0]*(1-weight)+(pos[0]+cup.x)*.5*weight;
    target[2]=target[2]*(1-weight)+(pos[2]+cup.z)*.5*weight;
   }
 }
 // Drift from a three-quarter view of the signature feature down to the tee.
 if(opt.fly>0&&course.tour&&mode==='pov'&&(!course.surface||root.PuttCamera?.clover(course))){
   const t=clamp(opt.fly*1.32,0,1),q=t*t*(3-2*t),story=root.PuttCamera?.introPose?.(course,this.aspect)||null;
   if(story){eye=mix(eye,story.eye,q);target=mix(target,story.look,q);}
   else {
    const feature=root.PuttCamera?.signature(course),x=feature?.x??course.loop?.x??(ball.x+course.cup.x)*.5,
     z=feature?.y??course.loop?.y??(course.lane(x).lo+course.lane(x).hi)*.5,
     focus=feature?[X(x),feature.h*S+.8,Z(z)]:course.name==='Mill Pond'?[X(x)+.65,1.10,Z(z)+1.15]:[X(x),elev(x)+.8,Z(z)],wide=Math.max(1,1/this.aspect**.55);
    eye=mix(eye,add(focus,[-(course.loop?4:9)*wide,9*wide,(7+5*opt.fly)*wide]),q);
    target=mix(target,focus,q);
   }
 }
 const finish=root.PuttCamera?.cupFinish?.(this,course,opt,dt,aim,this.aspect);
 if(finish){eye=mix(eye,finish.eye,finish.weight);target=mix(target,finish.look,finish.weight);}
 // Visibility correction only on the live ball camera (not lobby flyovers or loops).
 const checkVisibility=mode==='pov'&&!opt.fly&&!opt.paused&&ball.loopT==null&&((!opt.holed&&(opt.rolling||opt.aim))||!!finish)&&opt.visibility!==false;
 const focusPoint=finish?.center??pos;
 const pc=root.PuttCamera;
 if(checkVisibility&&this.visibilityData&&pc?.visibilityIndex&&!this.visibilityIndex){
   this.visibilityIndex=pc.visibilityIndex(this.visibilityData);this.visibilityData=null;
 }
 let visibility=this.visibilityIndex,deviceMesh=null;
 if(checkVisibility&&visibility&&course.device&&root.CloverCourseView?.device&&Math.hypot(ball.x-course.device.x,ball.y-course.device.y)<185){
   const moving=new Mesh();root.CloverCourseView.device(moving,course,ball.clock||0);deviceMesh=moving.data;visibility=[visibility,pc.visibilityIndex(deviceMesh)];
 }
 if(checkVisibility&&visibility&&course.deck&&ball.upper&&!ball.fall&&root.CloverCourseView?.deck){
   this.visibilityDeck=this.visibilityDeck||pc.visibilityIndex(root.CloverCourseView.deck(course));visibility=[visibility,this.visibilityDeck];
 }
 const addressing=opt.aim&&!opt.rolling&&!finish;
 const lane=addressing&&!course.surface&&course.tour&&course.lane?course.lane(clamp(ball.x,40,600)):null;
 const nearRail=lane&&Math.min(ball.y-lane.lo,lane.hi-ball.y,ball.x-40,600-ball.x)<20;
 const nearBumper=addressing&&(course.bumpers||[]).some(q=>Math.hypot(ball.x-q.x,ball.y-q.y)<(q.r||0)+32);
 const nearStructure=addressing&&(nearRail||nearBumper||[course.device,course.loop].some(q=>q&&Math.hypot(ball.x-q.x,ball.y-q.y)<115));
 const clearance={shoulder:!!opt.eyesUp||nearStructure,margin:nearStructure ? .19 : 0};
 if(checkVisibility&&visibility){const safe=pc.clearView(visibility,eye,target,focusPoint,clearance);eye=safe.eye;target=safe.look;}
 const jumped=!!this.followPos&&Math.hypot(pos[0]-this.followPos[0],pos[1]-this.followPos[1],pos[2]-this.followPos[2])>3.25;
 this.followPos=pos.slice();
 if(!this.eye||opt.snap||jumped&&opt.rolling&&mode==='pov'){this.eye=eye;this.look=target;}else{let blend=1-Math.exp(-dt*(mode===this.cameraMode?11:5.5));this.eye=mix(this.eye,eye,blend);this.look=mix(this.look,target,blend);}
 // Smooth transitions until the interpolated boom itself becomes occluded.
 this.ballObscured=false;
 if(checkVisibility&&visibility){
   const safe=pc.clearView(visibility,this.eye,this.look,focusPoint,clearance);
   this.eye=safe.eye;this.look=safe.look;this.ballObscured=safe.blocked;
 }
 // Keep the ball in the useful part of the screen during fast exits,
 // bends and view changes. Only correct if normal cinematic framing misses.
 if(mode==='pov'&&!opt.fly&&(opt.rolling||opt.aim||opt.holed)){
  const screen=()=>{const d=norm(sub(this.look,this.eye)),r=norm(cross(d,[0,1,0])),u=norm(cross(r,d)),v=sub(pos,this.eye),depth=dot(v,d),f=Math.tan(this.fov/2);return depth>.2?[dot(v,r)/(depth*f*this.aspect),dot(v,u)/(depth*f)]:null;};
  let xy=screen(),bottom=opt.aim?(this.aspect<1?-.30:-.53):-.67;
  if(!xy){this.eye=eye;this.look=target;xy=screen();}
  if(!xy||Math.abs(xy[0])>.77||xy[1]<bottom||xy[1]>.79){
   // Preserve the boom; look closer to the ball only as far as necessary.
   const original=this.look.slice();
   for(const k of [.22,.43,.66,.85,1]){
    this.look=mix(original,pos,k);xy=screen();
    if(xy&&Math.abs(xy[0])<=.73&&xy[1]>=bottom&&xy[1]<=.75)break;
   }
  }
 }
 this.cameraMode=mode;this.dir=norm(sub(this.look,this.eye));this.right=norm(cross(this.dir,[0,1,0]));this.up=norm(cross(this.right,this.dir));
 const p=this.palette,sky=rgb(p.sky);gl.clearColor(...sky,1);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);gl.useProgram(this.pr);gl.uniformMatrix4fv(this.uniforms.uVP,false,mult(perspective(this.fov,this.aspect,.10,120),view(this.eye,this.look)));gl.uniformMatrix4fv(this.uniforms.uLightVP,false,this.lightVP);gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,this.shadowTexture||null);gl.uniform1i(this.uniforms.uShadow,0);gl.uniform1f(this.uniforms.uShadowOn,this.shadowOK?1:0);gl.activeTexture(gl.TEXTURE1);gl.bindTexture(gl.TEXTURE_2D,this.materials.texture);gl.uniform1i(this.uniforms.uMaterials,1);gl.uniform1f(this.uniforms.uTextureOn,this.materials.ready?1:0);gl.activeTexture(gl.TEXTURE2);gl.bindTexture(gl.TEXTURE_2D,this.backdrop?.texture||this.materials.texture);gl.uniform1i(this.uniforms.uBackdrop,2);gl.uniform1f(this.uniforms.uBackdropOn,this.backdrop?.ready?1:0);
 gl.activeTexture(gl.TEXTURE3);gl.bindTexture(gl.TEXTURE_2D,this.vegetation?.texture||this.materials.texture);gl.uniform1i(this.uniforms.uVegetation,3);gl.uniform1f(this.uniforms.uVegetationOn,this.vegetation?.ready?1:0);gl.activeTexture(gl.TEXTURE4);gl.bindTexture(gl.TEXTURE_2D,this.architecture?.texture||this.materials.texture);gl.uniform1i(this.uniforms.uArchitecture,4);gl.uniform1f(this.uniforms.uArchitectureOn,this.architecture?.ready?1:0);gl.activeTexture(gl.TEXTURE5);gl.bindTexture(gl.TEXTURE_2D,this.turf?.texture||this.materials.texture);gl.uniform1i(this.uniforms.uTurf,5);gl.uniform1f(this.uniforms.uTurfOn,this.turf?.ready?1:0);gl.activeTexture(gl.TEXTURE6);gl.bindTexture(gl.TEXTURE_2D,this.ground?.texture||this.materials.texture);gl.uniform1i(this.uniforms.uGround,6);gl.uniform1f(this.uniforms.uGroundOn,this.ground?.ready?1:0);gl.uniform1f(this.uniforms.uLandTheme,course.theme==='lagoon'?1:course.theme==='desert'?2:course.theme==='sunset'?3:course.theme==='night'?4:0);gl.uniform4fv(this.uniforms['uPractical[0]'],this.practicals||new Float32Array(24));gl.uniform1f(this.uniforms.uTheme,course.theme==='lagoon'?1:course.theme==='desert'?2:0);gl.uniform1f(this.uniforms.uShadowTexel,1/(this.shadowSize||1024));gl.uniform1f(this.uniforms.uNight,course.theme==='night'?1:0);
 gl.uniform1f(this.uniforms.uArt,p.art||0);gl.uniform1f(this.uniforms.uArtAtmos,p.atmos||0);gl.uniform1f(this.uniforms.uArtAerial,p.art?(mode==='overview'?1:clamp((opt.fly||0)*1.4,0,1)):0);gl.uniform3fv(this.uniforms.uLightTint,p.lightTint||(course.theme==='sunset'?[1.07,.93,.81]:course.theme==='night'?[.76,.89,1.1]:course.theme==='desert'?[1.04,.98,.89]:[1.02,1.015,.98]));
 gl.uniform3fv(this.uniforms.uEye,this.eye);gl.uniform3fv(this.uniforms.uLight,p.sun);gl.uniform3fv(this.uniforms.uFog,rgb(p.fog));gl.uniform3fv(this.uniforms.uSky,rgb(p.sky));gl.uniform3fv(this.uniforms.uBackdropTint,p.skyTint||[1.,1.,1.]);gl.uniform1f(this.uniforms.uTime,now/1000);
 const visual=pos.slice();if(ball.loopT!=null){const a=TAU*ball.loopT,dx=72+56*TAU*Math.cos(a),dh=56*TAU*Math.sin(a),len=Math.hypot(dx,dh);visual[0]-=.30*dh/len;visual[1]=lift+.30*dx/len;}
 gl.uniform4fv(this.uniforms.uBallSphere,[...visual,opt.holed?0:.30]);gl.uniform4fv(this.uniforms.uCup,[X(course.cup.x),elev(course.cup.x),Z(course.cup.y),course.cupRadius*S]);this.batch(this.static,this.count);
 // Frame-varying flag, ball, genuine world-space guide and rolling trace.
 const m=new Mesh();root.PuttTourArt?.paintMotion(m,this.scenicMotion,this,now,opt.paused);root.CloverCourseView?.paint(m,course,ball,deviceMesh?{...opt,deviceMesh}:opt);root.PuttCamera?.paintGhost(m,course,opt);if(course.name==='Mill Pond'&&course.theme==='meadow')millWheel(m,now);
 const {x:px,y:py,z:pz}=flagPose(course);
 const flagMain=({meadow:'#b33c31',lagoon:'#ee805f',desert:'#dc6638',sunset:'#e15e82',night:'#a9d94b'})[course.theme]||'#cb453c',flagStripe=course.theme==='night'?'#dae9fd':'#fff0cd';
 const flagW=.79,flagAt=(j,k)=>{const u=j/20,v=k/7;return [px+Math.sin(now*.0027+u*7.-v*1.2)*.102*u,py+1.93-v*.43-Math.sin(u*Math.PI)*.041,pz+u*flagW];};
 for(let i=0;i<20;i++)for(let j=0;j<7;j++){
  const a=flagAt(i,j),b=flagAt(i,j+1),c=flagAt(i+1,j+1),d=flagAt(i+1,j),color=j===5?flagStripe:flagMain;m.quad(a,b,c,d,color,32);
 }
 // The ball continues into the well after the physics declares a hole.
 if(opt.holed&&!this.wasHoled){this.sinkStart=now;const q=this.ballLast||[pos[0],pos[2]],c=[X(course.cup.x),Z(course.cup.y)],d=Math.hypot(q[0]-c[0],q[1]-c[1]),f=Math.min(1,.72/(d||1));this.sinkFrom=[c[0]+(q[0]-c[0])*f,0,c[1]+(q[1]-c[1])*f];}
 if(!opt.holed)this.sinkStart=null;this.wasHoled=!!opt.holed;
 const sinking=course.tour&&opt.holed&&this.sinkStart!=null&&now-this.sinkStart<370;
 if(!opt.holed||sinking){
  const r=.30;let bx=pos[0],by=r+lift,bz=pos[2];
  if(sinking){[bx,by,bz]=sinkPose(this.sinkFrom,[X(course.cup.x),elev(course.cup.x),Z(course.cup.y)],(now-this.sinkStart)/1000);}
  else if(ball.loopT!=null){const a=TAU*ball.loopT,dx=72+56*TAU*Math.cos(a),dh=56*TAU*Math.sin(a),len=Math.hypot(dx,dh);bx-=r*dh/len;by=lift+r*dx/len;}
  if(!sinking&&ball.loopT==null&&opt.aim&&Math.hypot(ball.x-course.tee.x,ball.y-course.tee.y)<4)m.ring(bx,lift+.015,bz,.382,.391,'#b1c893',0,72);
  // Transform the home renderer's camera-relative axis to the active course view.
  const live=!opt.paused&&!sinking&&root.BallZLivingBall?.liveAxis?.();
  if(live||!this.ballLast){
   const [x,y,z]=live||[1,0,0];
   const axis=norm(add(add(mul(this.right,x),mul(this.up,y)),mul(this.dir,-z)));
   const tangent=norm(cross(axis,Math.abs(axis[1])<.95?[0,1,0]:[0,0,1]));
   this.ballBasis=[tangent,axis,cross(tangent,axis)];
  }else this.ballBasis=rollBasis(this.ballBasis,bx-this.ballLast[0],bz-this.ballLast[1],r);
  this.ballLast=[bx,bz];
  gl.uniformMatrix3fv(this.uniforms.uBallOrient,false,new Float32Array(this.ballBasis.flat()));
  ballMesh(m,this.ballBasis,bx,by,bz,r);
 }
 if(opt.aim&&!opt.holed){
  const points=opt.points||[],strengthActive=Number.isFinite(opt.charge),close=closeAim(course,ball),shape=strengthActive||close?null:aimGuideShape(course,ball,aim,opt.guide||100);
  const strength=strengthActive?(opt.strength!==undefined?opt.strength:strengthGuideShape(course,ball,aim,opt.guide||100,opt.charge,opt.pace)):null;
  if(Number.isFinite(opt.charge)){
   if(strength){
    const {point,start,reach,fill,mark,width}=strength;
    const at=(l,w,raised)=>{const [x,y]=point(l,w),h=course.surface||ball.upper?root.CloverCourseView?.height(course,ball,x,y):null;return [X(x),(h!=null?h*S:elev(x))+sandLift(course,x,y)+raised,Z(y)]};
    const strip=(last,w,color,raised)=>{for(let l=start;l<last;l+=1.6){const t=Math.min(last,l+1.6);m.quad(at(l,-w,raised),at(l,w,raised),at(t,w,raised),at(t,-w,raised),color,7,[0,1,0]);}};
    strip(reach,width,'#193d35',.054);strip(reach,width*.24,'#a6bcb6',.065);
    strip(fill,width*.72,'#82e2ff',.078);
    if(mark!=null){const z=Math.min((reach-start)*.12,1.9),w=width*.94;
     m.quad(at(Math.max(start,mark-z),0,.094),at(mark,w,.094),at(Math.min(reach,mark+z),0,.094),at(mark,-w,.094),'#ffd77f',7,[0,1,0]);
    }
    const tick=Math.min(1.4,(reach-start)*.17),w=width*.92;
    m.quad(at(reach-tick,-w,.084),at(reach-tick,w,.084),at(reach,w,.084),at(reach,-w,.084),'#fff9dc',7,[0,1,0]);
   }
  }else if(shape){
   const {point,start,end,reach,width,headWidth}=shape,color=opt.locked?'#c9ff5c':'#fffee1';
   const at=(l,w,lift=.045)=>{const [x,y]=point(l,w);const height=course.surface||ball.upper?root.CloverCourseView?.height(course,ball,x,y):null;return [X(x),lift+(height!=null?height*S:elev(x))+sandLift(course,x,y),Z(y)]};
   for(let l=start;l<end;l+=2.4){const next=Math.min(l+2.4,end),a=width*(1-.34*(l-start)/Math.max(.01,end-start)),b=width*(1-.34*(next-start)/Math.max(.01,end-start));
    m.quad(at(l,-a),at(l,a),at(next,b),at(next,-b),'#183f2a',7,[0,1,0]);
    m.quad(at(l,-a*.58,.054),at(l,a*.58,.054),at(next,b*.58,.054),at(next,-b*.58,.054),color,7,[0,1,0]);
   }
   m.tri(at(end,-headWidth),at(end,headWidth),at(reach,0),color,7,[0,1,0]);
  }
  if(close)paintCloseArrow(m,this,[visual[0],lift+.30,visual[2]],aim,opt.locked||strengthActive);
  if(points.length>2)for(let i=1;i<points.length;i++){const x=X(points[i].x),z=Z(points[i].y);const py=points[i].h!=null?points[i].h*S:elev(points[i].x);m.disc(x,.064+py,z,.068,'#e4ffae',7,10);}
  if(opt.showEnd&&points.length>1){const p=points.at(-1);if(Math.hypot(p.x-ball.x,p.y-ball.y)>11)m.ring(X(p.x),.078+(p.h!=null?p.h*S:elev(p.x)),Z(p.y),.21,.32,'#ecffad',7,36);}}
 gl.bindBuffer(gl.ARRAY_BUFFER,this.dynamic);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(m.data),gl.DYNAMIC_DRAW);this.batch(this.dynamic,m.data.length/10);return true;
 }
 projectBall(course,ball){
  if(!this.eye||!this.dir||!this.up||!this.right)return null;
  const h=ball.h!=null?ball.h:course.tour?course.height(clamp(ball.x,40,600)):0,
  d=sub([X(ball.x),.30+h*S+sandLift(course,ball.x,ball.y),Z(ball.y)],this.eye),depth=dot(d,this.dir),f=Math.tan(this.fov/2);
  if(depth<=.1)return null;const r=this.canvas.getBoundingClientRect(),
  x=(.5+.5*dot(d,this.right)/(depth*f*this.aspect))*r.width,y=(.5-.5*dot(d,this.up)/(depth*f))*r.height;
  return Number.isFinite(x)&&Number.isFinite(y)?{x,y}:null;
 }
 pick(clientX,clientY){if(!this.eye||!this.dir)return null;const r=this.canvas.getBoundingClientRect(),nx=2*(clientX-r.left)/r.width-1,ny=1-2*(clientY-r.top)/r.height,f=Math.tan(this.fov/2);const d=norm(add(add(this.dir,mul(this.right,nx*f*this.aspect)),mul(this.up,ny*f)));if(Math.abs(d[1])<.001)return null;let t=-this.eye[1]/d[1];if(t<0)return null;if(this.course.tour){let lo=0,hi=t;for(let j=0;j<16;j++){let mid=(lo+hi)/2;if(this.eye[1]+mid*d[1]>this.course.height(clamp(320+(this.eye[0]+mid*d[0])/S,40,600))*S)lo=mid;else hi=mid;}t=hi;}const q=add(this.eye,mul(d,t));return {x:q[0]/S+320,y:q[2]/S+210};}
}
function mapBall(ctx,b,r){
 ctx.beginPath();ctx.arc(b.x,b.y,r+2,0,TAU);ctx.fillStyle='#fff';ctx.fill();
 const model=root.BallZLivingBall;
 if(model?.draw)model.draw(ctx,b.x,b.y,r,model.liveAxis?.()||[1,0,0]);
 else {ctx.fillStyle='#e54155';ctx.beginPath();ctx.arc(b.x,b.y,r,Math.PI/2,Math.PI*1.5);ctx.fill();ctx.fillStyle='#3571e6';ctx.beginPath();ctx.arc(b.x,b.y,r,-Math.PI/2,Math.PI/2);ctx.fill();ctx.fillStyle='#adf037';ctx.fillRect(b.x-r*.09,b.y-r*.97,r*.18,r*1.94);}
 const step=r*.36;
 for(let row=-2;row<=2;row++)for(let col=-2;col<=2;col++){
  const dx=(col+(row%2)*.5)*step,dy=row*step;
  if(Math.hypot(dx,dy)>r*.82)continue;
  ctx.beginPath();ctx.arc(b.x+dx,b.y+dy,r*.095,0,TAU);ctx.fillStyle='rgba(12,25,39,.24)';ctx.fill();
  ctx.beginPath();ctx.arc(b.x+dx-r*.025,b.y+dy+r*.035,r*.045,0,TAU);ctx.fillStyle='rgba(255,255,255,.23)';ctx.fill();
 }
}
function mini(canvas,c,b,angle,options={}){
if(c.tour){
 const g=canvas.getContext('2d'),w=canvas.width,h=canvas.height;
 g.clearRect(0,0,w,h);g.save();g.scale(w/640,h/420);g.fillStyle='#102e32';g.fillRect(0,0,640,420);
 g.beginPath();for(let x=40;x<=600;x+=2)g.lineTo(x,c.lane(x).lo);for(let x=600;x>=40;x-=2)g.lineTo(x,c.lane(x).hi);g.closePath();
 g.fillStyle='#75a742';g.fill();g.strokeStyle='#eed098';g.lineWidth=5;g.stroke();g.save();g.clip();
 for(let x=40;x<600;x+=4){g.fillStyle='rgba(255,255,198,'+Math.min(.48,c.height(x)/135)+')';g.fillRect(x,0,4,420)}
 function oval(q,color){g.beginPath();g.ellipse(q.x,q.y,q.rx||q.r,q.ry||q.r,0,0,TAU);g.fillStyle=color;g.fill()}
 for(const [arr,color] of [[c.sand,'#ffe0a0'],[c.water,'#159aca'],[c.bumpers,'#ff755d'],[c.boosts,'#dfff59']])for(const q of arr)oval(q,color);
 if(c.bridge){const b=c.bridge,y=x=>b.y+(x-b.x)*b.slope;g.lineWidth=b.half*2;g.strokeStyle='#c6df92';g.beginPath();g.moveTo(b.x1,y(b.x1));g.lineTo(b.x2,y(b.x2));g.stroke();}
 if(c.loop){g.strokeStyle='#ffb151';g.lineWidth=8;g.strokeRect(c.loop.x-36,c.loop.y-16,72,32)}
 g.restore();oval({...c.cup,r:c.cupRadius},'#101e1a');g.fillStyle='#ff5448';g.fillRect(c.cup.x,c.cup.y-30,24,15);g.fillStyle='white';g.fillRect(c.cup.x-1.5,c.cup.y-30,3,30);
 root.PuttCamera?.paintGhostMap(g,c,options);drawMapGuide(g,c,b,angle,options);
 if(!options.holed)mapBall(g,b,w>500?8:11);g.restore();return;
}
const ctx=canvas.getContext('2d'),w=canvas.width,h=canvas.height;ctx.clearRect(0,0,w,h);const s=Math.min((w-16)/640,(h-16)/420),x=(w-640*s)/2,y=(h-420*s)/2;ctx.save();ctx.translate(x,y);ctx.scale(s,s);ctx.fillStyle='#527a41';ctx.fillRect(30,30,580,360);ctx.strokeStyle='#ecda9d';ctx.lineWidth=6;ctx.strokeRect(30,30,580,360);for(const k of ['sand','water','walls']){ctx.fillStyle=k==='sand'?'#f1d59c':k==='water'?'#4cbed5':'#a86f40';for(const a of c[k])ctx.fillRect(a.x,a.y,a.w,a.h)}ctx.fillStyle='#ff7267';ctx.beginPath();ctx.arc(c.cup.x,c.cup.y,12,0,TAU);ctx.fill();drawMapGuide(ctx,c,b,angle,options);if(!options.holed)mapBall(ctx,b,12);ctx.restore()}
root.BallZGolfWorld={World,preload,mapBall,mini,scene,Mesh,aimGuideShape,closeAim,paintCloseArrow,drawMapGuide,strengthGuideShape,strengthFraction,drawStrengthMap,shaders:{vert,frag,shadowVert,shadowFrag},math:{X,Z,flagPose,perspective,view,mult,ortho,rollBasis,sinkPose,sandLift,laneDistance,landHeight,lightStations}};if(typeof module!=='undefined')module.exports=root.BallZGolfWorld;
})(typeof globalThis!=='undefined'?globalThis:this);

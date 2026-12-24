/* Candy Cane Olympics 3D world. One twilight snow park, lit like a toy
   diorama, with a stage for the hub and each event. Rendering only: the
   game decides scores and turns and tells this module what to show. */
(function(root){
'use strict';
const T=root.CandyThree;if(!T){root.BallZCandyScene={supported:false};return;}
const TAU=Math.PI*2,rand=(a,b)=>a+Math.random()*(b-a),clamp=(x,l,h)=>Math.min(h,Math.max(l,x)),lerp=(a,b,t)=>a+(b-a)*t;
const ease=t=>t<.5?4*t*t*t:1-Math.pow(-2*t+2,3)/2;
const COLORS={red:'#e2283f',redDeep:'#b5162b',white:'#fffaf3',gold:'#ffc83d',green:'#2fa35f',pine:'#1f7a4d',ginger:'#c87533',gingerDeep:'#8e4a1c',blue:'#2f7de1',snow:'#f4f8ff',ice:'#cfe3ff',skin:'#f7c9a2'};
const reduceMotion=()=>!!root.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

function canvasTexture(w,h,draw,repeat){
 const c=document.createElement('canvas');c.width=w;c.height=h;draw(c.getContext('2d'),w,h);
 const t=new T.CanvasTexture(c);t.colorSpace=T.SRGBColorSpace;t.anisotropy=8;
 if(repeat){t.wrapS=t.wrapT=T.RepeatWrapping;t.repeat.set(repeat[0],repeat[1]);}
 return t;
}
const stripeTexture=(a,b,n=6)=>canvasTexture(128,128,(g,w,h)=>{g.fillStyle=b;g.fillRect(0,0,w,h);g.fillStyle=a;const s=w/n;
 for(let i=-n;i<n*2;i++){g.beginPath();g.moveTo(i*s,0);g.lineTo(i*s+s*.5,0);g.lineTo(i*s+s*.5+h,h);g.lineTo(i*s+h,h);g.closePath();g.fill();}},[1,1]);
const dotTexture=(bg,dot)=>canvasTexture(256,256,(g,w,h)=>{g.fillStyle=bg;g.fillRect(0,0,w,h);g.fillStyle=dot;
 for(let y=0;y<4;y++)for(let x=0;x<4;x++){g.beginPath();g.arc(x*64+(y%2?48:16),y*64+32,11,0,TAU);g.fill();}},[1,1]);
const softDot=()=>canvasTexture(64,64,(g,w)=>{const r=g.createRadialGradient(w/2,w/2,0,w/2,w/2,w/2);r.addColorStop(0,'rgba(255,255,255,1)');r.addColorStop(.45,'rgba(255,255,255,.85)');r.addColorStop(1,'rgba(255,255,255,0)');g.fillStyle=r;g.fillRect(0,0,w,w);});
const sparkTex=()=>canvasTexture(64,64,(g,w)=>{const c=w/2;const r=g.createRadialGradient(c,c,0,c,c,c);r.addColorStop(0,'rgba(255,255,255,1)');r.addColorStop(.25,'rgba(255,255,255,.7)');r.addColorStop(1,'rgba(255,255,255,0)');g.fillStyle=r;g.fillRect(0,0,w,w);g.fillStyle='rgba(255,255,255,.9)';g.fillRect(c-1,4,2,w-8);g.fillRect(4,c-1,w-8,2);});
function label(text,{size=64,color='#ffffff',stroke='#173a30',bg=null,w=256,h=128}={}){
 const tex=canvasTexture(w,h,(g)=>{if(bg){g.fillStyle=bg;const r=28;g.beginPath();g.roundRect(6,6,w-12,h-12,r);g.fill();}
  g.font=`700 ${size}px Fredoka, system-ui, sans-serif`;g.textAlign='center';g.textBaseline='middle';g.lineJoin='round';
  if(stroke){g.lineWidth=size*.18;g.strokeStyle=stroke;g.strokeText(text,w/2,h/2+2);}g.fillStyle=color;g.fillText(text,w/2,h/2+2);});
 const s=new T.Sprite(new T.SpriteMaterial({map:tex,transparent:true,depthWrite:false}));s.scale.set(w/h,1,1);return s;
}
const std=(color,o={})=>new T.MeshStandardMaterial({color,roughness:.55,metalness:0,...o});
const candy=(color,o={})=>new T.MeshPhysicalMaterial({color,roughness:.28,clearcoat:1,clearcoatRoughness:.15,...o});
const gold=()=>new T.MeshStandardMaterial({color:COLORS.gold,metalness:1,roughness:.22});
function mesh(geo,mat,{shadow=true,receive=false}={}){const m=new T.Mesh(geo,mat);m.castShadow=shadow;m.receiveShadow=receive;return m}

/* Props ---------------------------------------------------------------- */
function candyCane(height=2.2,radius=.11){
 const hook=height*.18,path=new T.CurvePath();
 path.add(new T.LineCurve3(new T.Vector3(0,0,0),new T.Vector3(0,height,0)));
 path.add(new T.CubicBezierCurve3(new T.Vector3(0,height,0),new T.Vector3(0,height+hook*1.4,0),new T.Vector3(hook*2,height+hook*1.4,0),new T.Vector3(hook*2,height,0)));
 const tex=stripeTexture(COLORS.red,COLORS.white,4);tex.repeat.set(height*3.2,1);
 const m=mesh(new T.TubeGeometry(path,90,radius,20,false),candy('#ffffff',{map:tex}));
 const cap=mesh(new T.SphereGeometry(radius,16,12),candy(COLORS.white));cap.position.set(hook*2,height,0);
 const g=new T.Group();g.add(m,cap);return g;
}
function pine(scale=1,lit=false){
 const g=new T.Group(),green=std(COLORS.pine,{roughness:.8}),snow=std(COLORS.snow,{roughness:.9});
 const trunk=mesh(new T.CylinderGeometry(.12,.16,.5,10),std('#6b3f22',{roughness:.9}));trunk.position.y=.25;g.add(trunk);
 const tiers=[[1.05,1.1,.45],[.82,.95,1.05],[.58,.8,1.6]];
 for(const [r,h,y] of tiers){
  const c=mesh(new T.ConeGeometry(r,h,9),green);c.position.y=y+h/2;g.add(c);
  const s=mesh(new T.ConeGeometry(r*.62,h*.42,9),snow);s.position.y=y+h*.79;g.add(s);
 }
 const star=mesh(new T.OctahedronGeometry(.16),new T.MeshStandardMaterial({color:COLORS.gold,emissive:'#ffb400',emissiveIntensity:2.2}),{shadow:false});star.position.y=2.55;g.add(star);
 if(lit){const cols=['#ff4d6d','#ffd23f','#3fa7ff','#7dff9a','#ff9f1c'];
  for(let i=0;i<22;i++){const t=i/22,y=.6+t*1.75,r=(1-t)*.95+.18,a=i*2.4;
   const b=mesh(new T.SphereGeometry(.055,8,6),new T.MeshStandardMaterial({color:cols[i%5],emissive:cols[i%5],emissiveIntensity:3}),{shadow:false});
   b.position.set(Math.cos(a)*r,y,Math.sin(a)*r);g.add(b);}}
 g.scale.setScalar(scale);return g;
}
function present(w=.6,h=.5,color=COLORS.red,ribbon=COLORS.gold){
 const g=new T.Group(),box=mesh(new T.RoundedBoxGeometry(w,h,w,3,.05),candy(color,{roughness:.5,clearcoat:.4}));box.position.y=h/2;g.add(box);
 const rib=candy(ribbon,{roughness:.35});
 const b1=mesh(new T.BoxGeometry(w*1.02,h*1.02,w*.16),rib);b1.position.y=h/2;g.add(b1);
 const b2=mesh(new T.BoxGeometry(w*.16,h*1.02,w*1.02),rib);b2.position.y=h/2;g.add(b2);
 for(const s of [-1,1]){const loop=mesh(new T.TorusGeometry(w*.16,w*.055,10,24),rib);loop.position.set(s*w*.14,h+w*.1,0);loop.rotation.set(0,0,s*.6);g.add(loop);}
 return g;
}
function snowman(){
 const g=new T.Group(),snow=std(COLORS.snow,{roughness:.85}),coal=std('#1d1d24',{roughness:.6});
 const parts=[[.62,.6],[.46,1.45],[.34,2.12]];
 for(const [r,y] of parts){const s=mesh(new T.SphereGeometry(r,32,24),snow);s.position.y=y;g.add(s);}
 for(const x of [-.12,.12]){const e=mesh(new T.SphereGeometry(.045,12,8),coal);e.position.set(x,2.2,.3);g.add(e);}
 for(let i=0;i<3;i++){const b=mesh(new T.SphereGeometry(.05,12,8),coal);b.position.set(0,1.62-i*.2,.44-i*.02);g.add(b);}
 const nose=mesh(new T.ConeGeometry(.055,.34,12),std('#ff8a24'));nose.rotation.x=Math.PI/2;nose.position.set(0,2.1,.46);g.add(nose);
 const scarf=mesh(new T.TorusGeometry(.36,.08,12,32),candy(COLORS.red));scarf.rotation.x=Math.PI/2;scarf.position.y=1.82;g.add(scarf);
 const tail=mesh(new T.RoundedBoxGeometry(.16,.5,.06,2,.03),candy(COLORS.red));tail.position.set(.2,1.6,.36);tail.rotation.z=.25;g.add(tail);
 const brim=mesh(new T.CylinderGeometry(.42,.42,.05,28),std('#22222c',{roughness:.4}));brim.position.y=2.4;g.add(brim);
 const hat=mesh(new T.CylinderGeometry(.27,.29,.45,28),std('#22222c',{roughness:.4}));hat.position.y=2.64;g.add(hat);
 const band=mesh(new T.CylinderGeometry(.295,.295,.09,28),candy(COLORS.green));band.position.y=2.47;g.add(band);
 const armMat=std('#6b3f22',{roughness:.9});
 for(const s of [-1,1]){const a=mesh(new T.CylinderGeometry(.03,.04,.9,6),armMat);a.position.set(s*.75,1.6,0);a.rotation.z=s*-1.05;g.add(a);}
 return g;
}
function elf(){
 const g=new T.Group(),green=candy(COLORS.green,{roughness:.6,clearcoat:.2}),skin=std(COLORS.skin,{roughness:.6}),dark=std('#1f2a2a');
 const legs=std('#e2283f');for(const x of [-.14,.14]){const l=mesh(new T.CapsuleGeometry(.09,.35,6,12),legs);l.position.set(x,.3,0);g.add(l);
  const shoe=mesh(new T.CapsuleGeometry(.09,.16,6,12),dark);shoe.rotation.z=Math.PI/2;shoe.position.set(x+.04,.08,.06);g.add(shoe);}
 const body=mesh(new T.CapsuleGeometry(.3,.42,8,20),green);body.position.y=.92;g.add(body);
 const belt=mesh(new T.CylinderGeometry(.31,.31,.09,24),dark);belt.position.y=.8;g.add(belt);
 const buckle=mesh(new T.BoxGeometry(.14,.1,.04),gold());buckle.position.set(0,.8,.3);g.add(buckle);
 const collar=mesh(new T.ConeGeometry(.42,.16,10),candy(COLORS.red));collar.position.y=1.28;g.add(collar);
 const head=new T.Group();head.position.y=1.62;g.add(head);
 head.add(mesh(new T.SphereGeometry(.3,32,24),skin));
 for(const s of [-1,1]){const ear=mesh(new T.ConeGeometry(.08,.26,10),skin);ear.position.set(s*.3,.02,0);ear.rotation.z=s*-1.2;head.add(ear);
  const eye=mesh(new T.SphereGeometry(.045,12,8),dark);eye.position.set(s*.1,.03,.27);head.add(eye);
  const cheek=mesh(new T.SphereGeometry(.06,12,8),std('#ff9aa6'));cheek.position.set(s*.17,-.07,.23);cheek.scale.z=.4;head.add(cheek);}
 const smile=mesh(new T.TorusGeometry(.09,.018,8,20,Math.PI),dark);smile.rotation.z=Math.PI;smile.position.set(0,-.08,.28);head.add(smile);
 const hat=mesh(new T.ConeGeometry(.31,.7,24),green);hat.position.y=.42;hat.rotation.z=-.25;head.add(hat);
 const pom=mesh(new T.SphereGeometry(.08,16,12),std(COLORS.white,{roughness:.9}));pom.position.set(.17,.75,0);head.add(pom);
 const hatBand=mesh(new T.TorusGeometry(.29,.05,10,28),std(COLORS.white,{roughness:.9}));hatBand.rotation.x=Math.PI/2;hatBand.position.y=.15;head.add(hatBand);
 const arms=[];for(const s of [-1,1]){const pivot=new T.Group();pivot.position.set(s*.33,1.12,0);
  const arm=mesh(new T.CapsuleGeometry(.075,.36,6,12),green);arm.position.y=-.22;pivot.add(arm);
  const hand=mesh(new T.SphereGeometry(.08,12,10),skin);hand.position.y=-.45;pivot.add(hand);pivot.rotation.z=s*.25;g.add(pivot);arms.push(pivot);}
 g.userData={head,arms};return g;
}
function sleigh(){
 const g=new T.Group(),red=candy(COLORS.red),trim=gold();
 const shape=new T.Shape();shape.moveTo(-1,0);shape.lineTo(.8,0);shape.quadraticCurveTo(1.25,0,1.25,.45);shape.quadraticCurveTo(1.25,.95,.95,1.05);shape.lineTo(.75,.62);shape.lineTo(-.85,.62);shape.quadraticCurveTo(-1.05,.62,-1.05,.9);shape.lineTo(-1.15,.9);shape.quadraticCurveTo(-1.2,.1,-1,0);
 const geo=new T.ExtrudeGeometry(shape,{depth:1,bevelEnabled:true,bevelSize:.07,bevelThickness:.07,bevelSegments:4,curveSegments:24});geo.translate(0,0,-.5);
 const body=mesh(geo,red);body.position.y=.3;g.add(body);
 const seat=mesh(new T.RoundedBoxGeometry(1.4,.25,.9,3,.08),candy('#7a1020',{roughness:.7}));seat.position.set(-.15,.95,0);g.add(seat);
 for(const z of [-.45,.45]){
  const run=new T.CurvePath();run.add(new T.LineCurve3(new T.Vector3(-1.1,0,z),new T.Vector3(1.1,0,z)));
  run.add(new T.CubicBezierCurve3(new T.Vector3(1.1,0,z),new T.Vector3(1.6,0,z),new T.Vector3(1.6,.55,z),new T.Vector3(1.3,.55,z)));
  g.add(mesh(new T.TubeGeometry(run,40,.05,10,false),trim));
  for(const x of [-.6,.6]){const p=mesh(new T.CylinderGeometry(.035,.035,.32,8),trim);p.position.set(x,.16,z);g.add(p);}
 }
 const pile=[[COLORS.green,'#fff',-.5,.32],[COLORS.blue,COLORS.gold,-.05,.28],[COLORS.gold,COLORS.red,-.3,.24]];
 for(const [c,r,x,s] of pile){const p=present(s*1.6,s*1.4,c,r);p.position.set(x,1.05,(Math.random()-.5)*.3);p.rotation.y=Math.random();g.add(p);}
 return g;
}
function bell(){
 const g=new T.Group(),m=gold();
 const pts=[];for(let i=0;i<=24;i++){const t=i/24,a=t*Math.PI;pts.push(new T.Vector2(Math.sin(a)*.5*(1+.12*t),-Math.cos(a)*.5));}
 const shell=mesh(new T.LatheGeometry(pts,48),m);g.add(shell);
 const slot=mesh(new T.TorusGeometry(.505,.03,8,48,Math.PI*1.1),std('#3a2600',{roughness:.6,metalness:.4}));slot.rotation.set(Math.PI/2,0,Math.PI*-.05);slot.position.y=-.12;g.add(slot);
 const hole=mesh(new T.SphereGeometry(.07,12,8),std('#2a1a00'));hole.position.set(0,-.3,.4);g.add(hole);
 const loop=mesh(new T.TorusGeometry(.12,.04,10,24),m);loop.position.y=.58;g.add(loop);
 return g;
}
function podium(){
 const g=new T.Group(),steps=[[0,1.1,COLORS.gold,'1'],[-1.6,.75,'#d9dde8','2'],[1.6,.5,'#e7a465','3']];
 for(const [x,h,c] of steps){const s=mesh(new T.RoundedBoxGeometry(1.5,h,1.3,4,.1),candy(c,{roughness:.35,metalness:c===COLORS.gold?.4:0}),{receive:true});s.position.set(x,h/2,0);g.add(s);}
 return g;
}
function banner(teamId){
 const g=new T.Group();
 const pole=candyCane(3.2,.07);g.add(pole);
 const tex=teamId==='peppermint'?stripeTexture(COLORS.red,COLORS.white,5):canvasTexture(256,256,(c,w,h)=>{c.fillStyle=COLORS.ginger;c.fillRect(0,0,w,h);c.strokeStyle='#fff';c.lineWidth=12;c.setLineDash([22,18]);c.strokeRect(22,22,w-44,h-44);c.setLineDash([]);
  c.fillStyle='#fff';c.beginPath();c.arc(w/2,h*.36,34,0,TAU);c.fill();c.fillRect(w/2-60,h*.5,120,26);c.fillRect(w/2-30,h*.5,60,90);});
 const geo=new T.PlaneGeometry(1.5,1.1,24,8);
 const flag=mesh(geo,new T.MeshStandardMaterial({map:tex,side:T.DoubleSide,roughness:.8}));flag.position.set(.82,2.55,0);g.add(flag);
 g.userData.flag=flag;g.userData.base=geo.attributes.position.array.slice();return g;
}
function gingerHouse(){
 const g=new T.Group(),wall=std('#b86a2c',{roughness:.8}),icing=std('#fffaf3',{roughness:.5});
 const base=mesh(new T.BoxGeometry(2,1.4,1.6),wall,{receive:true});base.position.y=.7;g.add(base);
 for(const s of [-1,1]){const roof=mesh(new T.BoxGeometry(2.3,.12,1.15),icing);roof.position.set(0,1.75,s*.42);roof.rotation.x=s*.72;g.add(roof);}
 const gable=new T.Shape();gable.moveTo(-.8,0);gable.lineTo(0,.65);gable.lineTo(.8,0);gable.closePath();
 for(const x of [-1,1]){const gm=mesh(new T.ShapeGeometry(gable),wall);gm.position.set(x*1.001,1.4,0);gm.rotation.y=x*Math.PI/2;g.add(gm);}
 const door=mesh(new T.RoundedBoxGeometry(.42,.7,.08,3,.06),candy('#e2283f'));door.position.set(0,.36,.81);g.add(door);
 for(const x of [-.6,.6]){const w=mesh(new T.RoundedBoxGeometry(.36,.36,.06,2,.05),new T.MeshStandardMaterial({color:'#ffd27a',emissive:'#ffb347',emissiveIntensity:1.6}),{shadow:false});w.position.set(x,.9,.81);g.add(w);}
 const drops=['#ff4d6d','#3fa7ff','#7dff9a','#ffd23f'];for(let i=0;i<8;i++){const d=mesh(new T.SphereGeometry(.07,10,8),candy(drops[i%4]));d.position.set(-.9+i*.26,1.42,.83);g.add(d);}
 return g;
}

/* Particles ------------------------------------------------------------- */
class Sparks{
 constructor(scene,count=700){
  this.n=count;this.pos=new Float32Array(count*3);this.col=new Float32Array(count*3);this.vel=new Float32Array(count*3);this.life=new Float32Array(count);this.grav=new Float32Array(count);this.next=0;
  const geo=new T.BufferGeometry();geo.setAttribute('position',new T.BufferAttribute(this.pos,3));geo.setAttribute('color',new T.BufferAttribute(this.col,3));
  this.points=new T.Points(geo,new T.PointsMaterial({size:.16,map:sparkTex(),vertexColors:true,transparent:true,depthWrite:false,blending:T.AdditiveBlending}));
  this.points.frustumCulled=false;scene.add(this.points);for(let i=0;i<count;i++)this.pos[i*3+1]=-999;
 }
 burst(at,{count=60,speed=3,colors=[COLORS.gold],gravity=4,up=1.5}={}){
  const c=new T.Color();
  for(let k=0;k<count;k++){const i=this.next=(this.next+1)%this.n;
   const a=Math.random()*TAU,e=Math.acos(rand(-1,1)),s=speed*rand(.35,1);
   this.pos.set([at.x,at.y,at.z],i*3);this.vel.set([Math.sin(e)*Math.cos(a)*s,Math.cos(e)*s+up,Math.sin(e)*Math.sin(a)*s],i*3);
   c.set(colors[k%colors.length]);this.col.set([c.r*2.2,c.g*2.2,c.b*2.2],i*3);this.life[i]=rand(.7,1.3);this.grav[i]=gravity;}
 }
 update(dt){
  for(let i=0;i<this.n;i++){if(this.life[i]<=0)continue;this.life[i]-=dt;const j=i*3;
   if(this.life[i]<=0){this.pos[j+1]=-999;continue;}
   this.vel[j+1]-=this.grav[i]*dt;this.vel[j]*=.985;this.vel[j+2]*=.985;
   this.pos[j]+=this.vel[j]*dt;this.pos[j+1]+=this.vel[j+1]*dt;this.pos[j+2]+=this.vel[j+2]*dt;
   const f=Math.min(1,this.life[i]*2);this.col[j]*=.995;this.col[j+1]*=.995;this.col[j+2]*=.995;if(f<1){this.col[j]*=.94;this.col[j+1]*=.94;this.col[j+2]*=.94;}}
  this.points.geometry.attributes.position.needsUpdate=true;this.points.geometry.attributes.color.needsUpdate=true;
 }
}
class Confetti{
 constructor(scene,count=420){
  this.n=count;this.mesh=new T.InstancedMesh(new T.PlaneGeometry(.13,.07),new T.MeshStandardMaterial({side:T.DoubleSide,roughness:.5,metalness:.1}),count);
  this.mesh.frustumCulled=false;this.mesh.castShadow=false;scene.add(this.mesh);
  this.p=Array.from({length:count},()=>({x:0,y:-99,z:0,vx:0,vy:0,vz:0,r:new T.Euler(),s:new T.Vector3(),life:0}));
  this.m=new T.Matrix4();this.q=new T.Quaternion();this.one=new T.Vector3(1,1,1);const c=new T.Color('#ffffff');
  for(let i=0;i<count;i++){this.mesh.setColorAt(i,c);this.place(i);} this.mesh.instanceColor.needsUpdate=true;this.next=0;
 }
 place(i){const p=this.p[i];this.q.setFromEuler(p.r);this.m.compose(new T.Vector3(p.x,p.y,p.z),this.q,this.one);this.mesh.setMatrixAt(i,this.m)}
 burst(at,colors,count=160,spread=2.4){
  const c=new T.Color();
  for(let k=0;k<count;k++){const i=this.next=(this.next+1)%this.n,p=this.p[i];
   p.x=at.x+rand(-.3,.3);p.y=at.y;p.z=at.z+rand(-.3,.3);const a=Math.random()*TAU,s=rand(.6,1)*spread;
   p.vx=Math.cos(a)*s;p.vz=Math.sin(a)*s;p.vy=rand(4,7.5);p.r.set(rand(0,TAU),rand(0,TAU),rand(0,TAU));p.s.set(rand(-8,8),rand(-8,8),rand(-8,8));p.life=rand(3,4.5);
   c.set(colors[k%colors.length]);this.mesh.setColorAt(i,c);}
  this.mesh.instanceColor.needsUpdate=true;
 }
 update(dt){
  let any=false;
  for(let i=0;i<this.n;i++){const p=this.p[i];if(p.life<=0)continue;any=true;p.life-=dt;
   p.vy=Math.max(p.vy-6*dt,-1.4);p.vx*=.98;p.vz*=.98;p.x+=p.vx*dt+Math.sin(p.life*5+i)*.01;p.y+=p.vy*dt;p.z+=p.vz*dt;
   p.r.x+=p.s.x*dt;p.r.y+=p.s.y*dt;p.r.z+=p.s.z*dt;if(p.life<=0||p.y<0)p.y=p.life<=0?-99:.02,p.vy=0,p.s.multiplyScalar(.9);this.place(i);}
  if(any)this.mesh.instanceMatrix.needsUpdate=true;
 }
}

/* The world -------------------------------------------------------------- */
function create(canvas,{onCatch,onMiss}={}){
 const renderer=new T.WebGLRenderer({canvas,antialias:true,powerPreference:'high-performance'});
 renderer.setPixelRatio(Math.min(root.devicePixelRatio||1,1.75));
 renderer.outputColorSpace=T.SRGBColorSpace;renderer.toneMapping=T.ACESFilmicToneMapping;renderer.toneMappingExposure=.92;
 renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFShadowMap;
 const scene=new T.Scene(),camera=new T.PerspectiveCamera(42,16/9,.1,400);
 const pmrem=new T.PMREMGenerator(renderer);scene.environment=pmrem.fromScene(new T.RoomEnvironment(),.04).texture;scene.environmentIntensity=.55;
 scene.fog=new T.Fog('#c9a6d8',26,90);

 const sky=new T.Mesh(new T.SphereGeometry(200,48,24),new T.ShaderMaterial({side:T.BackSide,depthWrite:false,fog:false,uniforms:{top:{value:new T.Color('#24307f')},mid:{value:new T.Color('#7b62c9')},low:{value:new T.Color('#ffb3a7')}},
  vertexShader:'varying vec3 vP;void main(){vP=normalize(position);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
  fragmentShader:'uniform vec3 top,mid,low;varying vec3 vP;void main(){float h=vP.y;vec3 c=h>.12?mix(mid,top,smoothstep(.12,.7,h)):mix(low,mid,smoothstep(-.02,.12,h));gl_FragColor=vec4(c,1.);}'}));
 scene.add(sky);
 {const n=500,p=new Float32Array(n*3);for(let i=0;i<n;i++){const a=Math.random()*TAU,e=rand(.15,1.4),r=180;p.set([Math.cos(a)*Math.cos(e)*r,Math.sin(e)*r,Math.sin(a)*Math.cos(e)*r],i*3);}
  const g=new T.BufferGeometry();g.setAttribute('position',new T.BufferAttribute(p,3));
  scene.add(new T.Points(g,new T.PointsMaterial({size:1.1,map:softDot(),transparent:true,depthWrite:false,fog:false,color:'#fff8e1'})));}
 const moon=mesh(new T.SphereGeometry(7,32,24),new T.MeshBasicMaterial({color:'#fff6d8',fog:false}),{shadow:false});moon.position.set(-60,62,-150);scene.add(moon);

 const hemi=new T.HemisphereLight('#b9cdf7','#b8c6ea',.8);scene.add(hemi);
 const sun=new T.DirectionalLight('#ffd2a6',2.1);sun.position.set(8,14,9);sun.castShadow=true;sun.shadow.mapSize.set(2048,2048);
 Object.assign(sun.shadow.camera,{left:-14,right:14,top:14,bottom:-14,near:1,far:50});sun.shadow.bias=-.0004;sun.shadow.radius=4;sun.shadow.normalBias=.02;scene.add(sun,sun.target);
 const rim=new T.DirectionalLight('#9ec5ff',.9);rim.position.set(-10,6,-12);scene.add(rim);

 // Snow ground with soft drifts that rise toward the edges.
 const groundGeo=new T.PlaneGeometry(160,160,140,140);groundGeo.rotateX(-Math.PI/2);
 {const p=groundGeo.attributes.position;for(let i=0;i<p.count;i++){const x=p.getX(i),z=p.getZ(i),d=Math.hypot(x,z);
  const bump=Math.sin(x*.45)*Math.cos(z*.38)*.12+Math.sin(x*.13+z*.21)*.25,rise=Math.max(0,d-30)*.07+Math.max(0,d-55)*.12;p.setY(i,bump*Math.min(1,Math.max(0,d-5)/6)+rise);}groundGeo.computeVertexNormals();}
 const snowMap=canvasTexture(512,512,(g,w,h)=>{g.fillStyle='#ffffff';g.fillRect(0,0,w,h);for(let i=0;i<900;i++){const x=Math.random()*w,y=Math.random()*h,r=rand(6,40);const c=g.createRadialGradient(x,y,0,x,y,r);c.addColorStop(0,Math.random()<.5?'rgba(214,226,250,.35)':'rgba(255,246,240,.3)');c.addColorStop(1,'rgba(255,255,255,0)');g.fillStyle=c;g.fillRect(x-r,y-r,r*2,r*2);}
  for(let i=0;i<1400;i++){g.fillStyle='rgba(255,255,255,.95)';g.fillRect(Math.random()*w,Math.random()*h,1.4,1.4);}},[22,22]);
 const ground=mesh(groundGeo,std('#f0f4fc',{roughness:.88,map:snowMap}),{shadow:false,receive:true});scene.add(ground);

 // Park decoration shared by every stage.
 const park=new T.Group();scene.add(park);
 const treeRing=[];for(let i=0;i<26;i++){const a=i/26*TAU+rand(-.08,.08),r=rand(19,30),t=pine(rand(1.6,2.6),i%3===0);t.position.set(Math.cos(a)*r,0,Math.sin(a)*r);t.rotation.y=rand(0,TAU);park.add(t);treeRing.push(t);}
 for(let i=0;i<14;i++){const a=rand(0,TAU),r=rand(48,70),h=mesh(new T.SphereGeometry(rand(7,14),24,16),std('#eef3ff',{roughness:.95}),{shadow:false,receive:true});h.position.set(Math.cos(a)*r,-3,Math.sin(a)*r);h.scale.y=.55;park.add(h);}
 const house=gingerHouse();house.position.set(-9,0,-12);house.rotation.y=.5;park.add(house);
 for(const [x,z,r] of [[-6,-6,.3],[6.5,-6.5,-.4],[-11,2,1.2],[11,1,-1.1]]){const c=candyCane(2.4,.13);c.position.set(x,0,z);c.rotation.y=r;park.add(c);}
 // String lights strung between two big candy canes behind the stage.
 const arch=new T.Group();park.add(arch);
 for(const x of [-5.6,5.6]){const c=candyCane(4.2,.17);c.position.set(x,0,-7);c.rotation.y=x<0?0:Math.PI;arch.add(c);}
 {const bulbs=['#ff4d6d','#ffd23f','#3fa7ff','#7dff9a','#ff9f1c'],curve=new T.QuadraticBezierCurve3(new T.Vector3(-5.6,4.3,-7),new T.Vector3(0,2.9,-7),new T.Vector3(5.6,4.3,-7));
  arch.add(mesh(new T.TubeGeometry(curve,40,.02,6),std('#1f3a2a'),{shadow:false}));
  for(let i=1;i<24;i++){const p=curve.getPoint(i/24),b=mesh(new T.SphereGeometry(.09,10,8),new T.MeshStandardMaterial({color:bulbs[i%5],emissive:bulbs[i%5],emissiveIntensity:3.2}),{shadow:false});b.position.copy(p).add(new T.Vector3(0,-.12,0));arch.add(b);}}

 // Falling snow.
 const flakes=900,flakePos=new Float32Array(flakes*3),flakeSpeed=new Float32Array(flakes);
 for(let i=0;i<flakes;i++){flakePos.set([rand(-22,22),rand(0,16),rand(-24,4)],i*3);flakeSpeed[i]=rand(.5,1.2);}
 const flakeGeo=new T.BufferGeometry();flakeGeo.setAttribute('position',new T.BufferAttribute(flakePos,3));
 const snowPts=new T.Points(flakeGeo,new T.PointsMaterial({size:.07,map:softDot(),transparent:true,depthWrite:false,color:'#ffffff',opacity:.85}));snowPts.frustumCulled=false;scene.add(snowPts);

 const sparks=new Sparks(scene),confetti=new Confetti(scene);
 const stages={},stageGroup=name=>{const g=new T.Group();g.visible=false;scene.add(g);stages[name]=g;return g};

 /* Hub */
 const hub=stageGroup('hub');
 const pod=podium();pod.scale.setScalar(1.25);hub.add(pod);
 const medal=new T.Group();{const disc=mesh(new T.CylinderGeometry(.7,.7,.12,48),gold());disc.rotation.x=Math.PI/2;medal.add(disc);
  const inner=mesh(new T.CylinderGeometry(.5,.5,.14,48),new T.MeshStandardMaterial({color:'#ffdf7a',metalness:1,roughness:.35}));inner.rotation.x=Math.PI/2;medal.add(inner);
  const cane=candyCane(.55,.06);cane.position.set(-.13,-.32,.09);cane.scale.setScalar(1);medal.add(cane);
  const ribbonL=mesh(new T.BoxGeometry(.28,1.1,.03),candy(COLORS.red));ribbonL.position.set(-.22,.95,-.02);ribbonL.rotation.z=-.3;medal.add(ribbonL);
  const ribbonR=mesh(new T.BoxGeometry(.28,1.1,.03),candy(COLORS.blue));ribbonR.position.set(.22,.95,-.02);ribbonR.rotation.z=.3;medal.add(ribbonR);}
 medal.position.set(0,3.2,0);hub.add(medal);
 const flagP=banner('peppermint'),flagG=banner('gingerbread');flagP.position.set(-4.4,0,-1.2);flagG.position.set(4.4,0,-1.2);flagG.rotation.y=Math.PI;flagG.scale.x=-1;hub.add(flagP,flagG);
 for(const [x,z,c,r] of [[-2.6,1.4,COLORS.green,COLORS.white],[2.7,1.3,COLORS.blue,COLORS.gold],[-1.7,2,COLORS.gold,COLORS.red],[1.9,2.1,COLORS.red,COLORS.white]]){const p=present(.6,.55,c,r);p.position.set(x,0,z);p.rotation.y=rand(0,1);hub.add(p);}

 /* Jingle Shake */
 const jingle=stageGroup('jingle');
 const strapCurve=new T.QuadraticBezierCurve3(new T.Vector3(-3.6,4.4,0),new T.Vector3(0,3.1,0),new T.Vector3(3.6,4.4,0));
 jingle.add(mesh(new T.TubeGeometry(strapCurve,48,.14,14),candy(COLORS.redDeep,{roughness:.55})));
 for(const x of [-3.6,3.6]){const post=candyCane(4.3,.14);post.position.set(x*1.08,0,0);post.rotation.y=x<0?0:Math.PI;jingle.add(post);}
 const bells=[];for(let i=0;i<3;i++){const t=.25+i*.25,p=strapCurve.getPoint(t),pivot=new T.Group();pivot.position.copy(p);
  const b=bell();b.scale.setScalar(i===1?1.35:1.05);b.position.y=-.75*(i===1?1.35:1.05);pivot.add(b);jingle.add(pivot);bells.push({pivot,angle:0,vel:0,phase:i*1.7});}
 let shakeLevel=0;

 /* Sleigh Steer */
 const sleighStage=stageGroup('sleigh');
 const sl=sleigh();sl.rotation.y=-Math.PI/2;sl.scale.setScalar(.85);sleighStage.add(sl);
 const lanes=new T.Group();sleighStage.add(lanes);
 const runTrees=[];for(let i=0;i<14;i++){const t=pine(rand(.9,1.4));t.position.set((i%2?1:-1)*rand(6.5,9),0,-i*5);lanes.add(t);runTrees.push(t);}
 const trackMarks=[];for(let i=0;i<20;i++){const m=mesh(new T.BoxGeometry(.08,.01,1.2),std('#d7e3fb',{roughness:1}),{shadow:false});m.position.set(i%2?-1.2:1.2,.02,-i*3);lanes.add(m);trackMarks.push(m);}
 const falling=[];let sleighX=0,sleighVel=0,sleighActive=false;
 const presentColors=[[COLORS.green,COLORS.white],[COLORS.blue,COLORS.gold],[COLORS.red,COLORS.gold],[COLORS.gold,COLORS.red]];

 /* Snowball Shot Put */
 const snowStage=stageGroup('snowball');
 const sm=snowman();sm.position.set(-1.6,0,0);sm.rotation.y=.35;snowStage.add(sm);
 const poleH=8;{const pole=candyCane(poleH,.12);pole.position.set(1.9,0,0);pole.rotation.y=Math.PI;snowStage.add(pole);
  for(let f=1;f<=6;f++){const tick=mesh(new T.TorusGeometry(.2,.035,8,24),gold());tick.rotation.x=Math.PI/2;tick.position.set(1.9,1.1+f,0);snowStage.add(tick);
   const l=label(f+' ft',{size:58});l.position.set(2.75,1.1+f,0);l.scale.multiplyScalar(.55);snowStage.add(l);}}
 const snowball=mesh(new T.SphereGeometry(.26,32,24),std('#ffffff',{roughness:.7}));snowball.position.set(.9,1.1,0);snowStage.add(snowball);
 const peakRing=mesh(new T.TorusGeometry(.42,.06,10,40),new T.MeshStandardMaterial({color:COLORS.gold,emissive:'#ffae00',emissiveIntensity:2}),{shadow:false});peakRing.rotation.x=Math.PI/2;peakRing.visible=false;snowStage.add(peakRing);
 const peakLabel=label('0.0 ft',{size:60,bg:'#ffc83d',color:'#173a30',stroke:null,w:300,h:120});peakLabel.visible=false;peakLabel.scale.multiplyScalar(.9);snowStage.add(peakLabel);
 let snowAnim=null,snowCamY=2.4,hover=false;

 /* Elf Says */
 const elfStage=stageGroup('elf');
 const bigTree=pine(2.2,true);bigTree.position.set(0,0,-2.2);elfStage.add(bigTree);
 const theElf=elf();theElf.position.set(0,0,.9);theElf.scale.setScalar(1.25);elfStage.add(theElf);
 const ornaments={};for(const [c,x] of [['blue',-2.3],['red',2.3]]){
  const g=new T.Group();g.position.set(x,2.1,.6);
  const mat=candy(c==='red'?'#d0102b':'#1b5fd1',{emissive:c==='red'?'#ff2d4a':'#3f8cff',emissiveIntensity:0,roughness:.22,envMapIntensity:.45});
  const ball=mesh(new T.SphereGeometry(.85,48,32),mat);g.add(ball);
  const cap=mesh(new T.CylinderGeometry(.22,.26,.26,20),gold());cap.position.y=.9;g.add(cap);
  const loop=mesh(new T.TorusGeometry(.12,.035,8,20),gold());loop.position.y=1.1;g.add(loop);
  const glint=mesh(new T.SphereGeometry(.16,16,12),new T.MeshBasicMaterial({color:'#ffffff',transparent:true,opacity:.75}),{shadow:false});glint.position.set(-.32,.35,.62);glint.scale.set(1,.6,.4);g.add(glint);
  const light=new T.PointLight(c==='red'?'#ff3355':'#4f9bff',0,7,2);g.add(light);
  elfStage.add(g);ornaments[c]={g,mat,light,glow:0,bounce:0};}
 let elfMood=0,elfPoint=null;

 /* Present Unwrap */
 const unwrapStage=stageGroup('unwrap');
 const giftBase=new T.Group();unwrapStage.add(giftBase);
 const giftMat=candy('#ffffff',{map:dotTexture('#2fa35f','#fffaf3'),clearcoat:.5,roughness:.45});
 const box=mesh(new T.RoundedBoxGeometry(2.6,2.1,2.6,4,.12),giftMat);box.position.y=1.05;giftBase.add(box);
 const lid=new T.Group();lid.position.y=2.1;giftBase.add(lid);
 {const top=mesh(new T.RoundedBoxGeometry(2.8,.45,2.8,4,.12),giftMat);top.position.y=.22;lid.add(top);}
 const ribMat=candy(COLORS.gold,{roughness:.3,metalness:.35});
 const ribbons=[];for(const rot of [0,Math.PI/2]){const r=mesh(new T.BoxGeometry(2.66,2.58,.36),ribMat);r.position.y=1.29;r.rotation.y=rot;giftBase.add(r);ribbons.push(r);}
 const bow=new T.Group();bow.position.y=.5;lid.add(bow);for(const s of [-1,1]){const loop=mesh(new T.TorusGeometry(.42,.13,12,32),ribMat);loop.position.set(s*.42,.3,0);loop.rotation.set(0,0,s*.55);loop.scale.z=.6;bow.add(loop);}
 bow.add(mesh(new T.SphereGeometry(.2,16,12),ribMat));
 const curl=new T.Group();unwrapStage.add(curl);
 const curlMesh=[];for(let i=0;i<5;i++){const c=mesh(new T.TorusGeometry(.5+i*.18,.07,8,40,Math.PI*1.4),ribMat);c.visible=false;curl.add(c);curlMesh.push(c);}
 const star=mesh(new T.OctahedronGeometry(.5),new T.MeshStandardMaterial({color:COLORS.gold,emissive:'#ffb400',emissiveIntensity:3}),{shadow:false});star.visible=false;unwrapStage.add(star);
 let unwrapProgress=0,unwrapShown=0,opened=null;

 /* Ceremony */
 const cer=stageGroup('ceremony');
 const pod2=podium();cer.add(pod2);
 const champFlag=banner('peppermint');champFlag.position.set(-.82,1.1,0);champFlag.scale.setScalar(.9);cer.add(champFlag);
 const otherFlag=banner('gingerbread');otherFlag.position.set(-2.4,.75,0);otherFlag.scale.setScalar(.7);cer.add(otherFlag);
 const trophy=new T.Group();{const cup=mesh(new T.LatheGeometry([[0,0],[.5,0],[.5,.1],[.18,.2],[.15,.6],[.55,.9],[.65,1.5],[0,1.5]].map(([x,y])=>new T.Vector2(x,y)),48),gold());trophy.add(cup);
  for(const s of [-1,1]){const h=mesh(new T.TorusGeometry(.25,.06,10,24),gold());h.position.set(s*.65,1.15,0);h.rotation.y=Math.PI/2;trophy.add(h);}}
 trophy.position.set(0,1.1,.1);cer.add(trophy);
 let fireworkClock=0,ceremonyTeam=null;

 /* Cameras */
 const shots={
  hub:{pos:[0,3.6,10.5],look:[0,1.7,0],fov:42},
  jingle:{pos:[0,3.2,8.6],look:[0,2.7,0],fov:42},
  sleigh:{pos:[0,4.4,8.6],look:[0,1.1,-2.5],fov:48},
  snowball:{pos:[0,2.8,9.5],look:[0,2.4,0],fov:42},
  elf:{pos:[0,2.4,8.4],look:[0,1.8,0],fov:42},
  unwrap:{pos:[0,3.6,8.8],look:[0,1.6,0],fov:42},
  ceremony:{pos:[0,3,9],look:[0,1.8,0],fov:42}
 };
 const cam={pos:new T.Vector3(...shots.hub.pos),look:new T.Vector3(...shots.hub.look),fov:42};
 let stage='hub',clock=0,running=false,raf=0,last=0;
 const composer=new T.EffectComposer(renderer);composer.addPass(new T.RenderPass(scene,camera));
 const bloom=new T.UnrealBloomPass(new T.Vector2(512,512),.65,.45,2.2);composer.addPass(bloom);composer.addPass(new T.OutputPass());

 function setStage(name){
  if(!stages[name])return;stage=name;for(const k in stages)stages[k].visible=k===name;
  house.visible=name==='hub'||name==='ceremony';arch.visible=name!=='sleigh'&&name!=='snowball';
  if(name==='sleigh'){sleighX=0;sleighVel=0;for(const f of falling)lanes.remove(f.obj);falling.length=0;}
  if(name==='snowball'){resetSnowball();}
  if(name==='unwrap'){resetUnwrap();}
  if(name==='elf'){for(const o of Object.values(ornaments)){o.glow=0;}elfMood=0;}
  const s=shots[name];if(reduceMotion()){cam.pos.set(...s.pos);cam.look.set(...s.look);cam.fov=s.fov;}
 }
 function resize(){
  const w=canvas.clientWidth||canvas.parentElement?.clientWidth||1280,h=canvas.clientHeight||canvas.parentElement?.clientHeight||720;
  renderer.setSize(w,h,false);composer.setSize(w,h);camera.aspect=w/Math.max(1,h);camera.updateProjectionMatrix();
 }

 /* Stage controls the game calls */
 function ring(){
  const b=bells[Math.floor(Math.random()*3)];b.vel+=rand(5,8)*(Math.random()<.5?-1:1);
  const p=new T.Vector3();b.pivot.children[0].getWorldPosition(p);sparks.burst(p,{count:14,speed:2.4,colors:[COLORS.gold,'#fff4c2'],gravity:3,up:.6});
 }
 function setShake(level){shakeLevel=clamp(level,0,1.6)}
 function setSteer(v){sleighActive=true;sleighVel=lerp(sleighVel,clamp(v,-1,1)*7.5,.25)}
 function dropPresent(x,kind=0){
  const [c,r]=presentColors[kind%4],p=present(.7,.6,c,r);p.position.set(clamp(x,-1,1)*3.6,7.5,-.3);p.rotation.y=rand(0,TAU);lanes.add(p);falling.push({obj:p,spin:rand(-2,2),vy:0});
 }
 function stopSleigh(){sleighActive=false}
 function resetSnowball(){snowAnim=null;hover=false;snowball.position.set(.9,1.1,0);peakRing.visible=false;peakLabel.visible=false;snowCamY=2.4}
 function launch(){hover=true;snowAnim=null;sparks.burst(new T.Vector3(.9,1.2,0),{count:20,speed:1.6,colors:['#ffffff','#cfe3ff'],gravity:2,up:.4})}
 function tossResult(feet){
  hover=false;const peak=clamp(feet,.15,7.6);snowAnim={t:0,dur:1+Math.sqrt(peak)*.45,peak,feet};peakRing.visible=false;peakLabel.visible=false;
 }
 function flash(color,seconds=.45){const o=ornaments[color];if(!o)return;o.glow=1;o.hold=seconds;o.bounce=1;elfPoint={color,t:seconds};}
 function mood(v){elfMood=v}
 function setUnwrap(f){unwrapProgress=clamp(f,0,1)}
 function resetUnwrap(){unwrapProgress=0;unwrapShown=0;opened=null;lid.position.set(0,2.1,0);lid.rotation.set(0,0,0);giftBase.rotation.set(0,0,0);star.visible=false;for(const r of ribbons)r.scale.set(1,1,1);for(const c of curlMesh)c.visible=false}
 function open(){if(opened)return;opened={t:0};confetti.burst(new T.Vector3(0,2.6,0),[COLORS.red,COLORS.gold,COLORS.green,COLORS.blue,'#ffffff'],220,3);sparks.burst(new T.Vector3(0,2.8,0),{count:90,speed:5,colors:[COLORS.gold,'#ffffff'],gravity:3})}
 function celebrate(teamId){
  ceremonyTeam=teamId;
  const winTex=teamId==='gingerbread'?flagG.userData.flag.material.map:flagP.userData.flag.material.map,loseTex=teamId==='gingerbread'?flagP.userData.flag.material.map:flagG.userData.flag.material.map;
  champFlag.userData.flag.material.map=winTex;otherFlag.userData.flag.material.map=teamId==='tie'?winTex:loseTex;otherFlag.visible=true;
  if(teamId==='tie'){otherFlag.userData.flag.material.map=flagG.userData.flag.material.map;champFlag.userData.flag.material.map=flagP.userData.flag.material.map;}
  burstAt([0,3,0],teamId);
 }
 function burstAt(p,teamId){const cols=teamId==='gingerbread'?[COLORS.ginger,'#ffffff',COLORS.gold]:teamId==='peppermint'?[COLORS.red,'#ffffff',COLORS.gold]:[COLORS.red,COLORS.ginger,'#ffffff',COLORS.gold];confetti.burst(new T.Vector3(...p),cols,200,3.2)}
 function cheer(teamId){burstAt([0,3.4,0],teamId);sparks.burst(new T.Vector3(0,3.4,0),{count:70,speed:4.5,colors:[COLORS.gold,'#ffffff'],gravity:3})}

 /* Frame */
 function update(dt){
  clock+=dt;const s=shots[stage];
  // Gentle camera drift keeps every screen alive without moving the action.
  const drift=reduceMotion()?0:1,k=1-Math.exp(-dt*2.2);
  const target=new T.Vector3(...s.pos);target.x+=Math.sin(clock*.25)*.35*drift;target.y+=Math.sin(clock*.33)*.12*drift;
  if(stage==='hub')target.x+=Math.sin(clock*.12)*1.4*drift;
  const look=new T.Vector3(...s.look);
  if(stage==='snowball'){look.y=snowCamY;target.y+=(snowCamY-2.4)*.85;}
  if(stage==='sleigh'){target.x+=sleighX*.35;look.x+=sleighX*.25;}
  cam.pos.lerp(target,k);cam.look.lerp(look,k);cam.fov=lerp(cam.fov,s.fov,k);
  camera.position.copy(cam.pos);camera.lookAt(cam.look);if(Math.abs(camera.fov-cam.fov)>.01){camera.fov=cam.fov;camera.updateProjectionMatrix();}

  // Snow, wind and flags.
  for(let i=0;i<flakes;i++){const j=i*3;flakePos[j+1]-=flakeSpeed[i]*dt;flakePos[j]+=Math.sin(clock*.7+i)*.12*dt;if(flakePos[j+1]<0){flakePos[j+1]=16;flakePos[j]=rand(-22,22);}}
  flakeGeo.attributes.position.needsUpdate=true;
  for(const f of [flagP,flagG,champFlag,otherFlag]){const geo=f.userData.flag.geometry,a=geo.attributes.position,b=f.userData.base;
   for(let i=0;i<a.count;i++){const x=b[i*3]+.75;a.setZ(i,Math.sin(x*3.2-clock*3.4+b[i*3+1]*1.4)*.09*x);}a.needsUpdate=true;geo.computeVertexNormals();}
  sparks.update(dt);confetti.update(dt);

  if(stage==='hub'){medal.rotation.y=clock*.8;medal.position.y=3.2+Math.sin(clock*1.6)*.08;}
  if(stage==='jingle'){
   for(const b of bells){const drive=shakeLevel*Math.sin(clock*(9+b.phase)+b.phase)*18;
    b.vel+=(-b.angle*38+drive)*dt;b.vel*=Math.exp(-dt*2.4);b.angle=clamp(b.angle+b.vel*dt,-.9,.9);b.pivot.rotation.z=b.angle;b.pivot.rotation.x=Math.sin(clock*2+b.phase)*.05;}
   shakeLevel*=Math.exp(-dt*3);
  }
  if(stage==='sleigh'){
   if(!sleighActive)sleighVel*=Math.exp(-dt*6);
   sleighX=clamp(sleighX+sleighVel*dt,-3.6,3.6);if(Math.abs(sleighX)>=3.6)sleighVel*=.5;
   sl.position.set(sleighX,Math.abs(Math.sin(clock*7))*.05,0);sl.rotation.z=-sleighVel*.035;sl.rotation.y=-Math.PI/2-sleighVel*.03;
   const speed=sleighActive?9:2.5;
   for(const t of runTrees){t.position.z+=speed*dt;if(t.position.z>9)t.position.z-=70;}
   for(const m of trackMarks){m.position.z+=speed*dt;if(m.position.z>9)m.position.z-=60;}
   for(let i=falling.length-1;i>=0;i--){const f=falling[i];f.vy-=9*dt;f.obj.position.y+=f.vy*dt*.55;f.obj.position.z+=speed*dt*.12;f.obj.rotation.y+=f.spin*dt;
    if(f.obj.position.y<=1.3&&!f.done){
     f.done=true;const dx=Math.abs(f.obj.position.x-sleighX),caught=dx<1.15;
     if(caught){lanes.remove(f.obj);falling.splice(i,1);sparks.burst(new T.Vector3(sleighX,1.7,f.obj.position.z),{count:46,speed:3.2,colors:[COLORS.gold,'#fff',COLORS.red],gravity:5});onCatch?.();continue;}
     onMiss?.();
    }
    if(f.obj.position.y<=0.05){sparks.burst(f.obj.position.clone().setY(.2),{count:24,speed:1.6,colors:['#ffffff','#dbe8ff'],gravity:3,up:.6});lanes.remove(f.obj);falling.splice(i,1);}
   }
  }
  if(stage==='snowball'){
   if(hover){snowball.position.y=lerp(snowball.position.y,3.4+Math.sin(clock*6)*.15,1-Math.exp(-dt*4));snowCamY=lerp(snowCamY,3.2,1-Math.exp(-dt*3));}
   else if(snowAnim){const a=snowAnim;a.t+=dt;const u=Math.min(1,a.t/a.dur),y=1.1+(a.peak-0)*Math.sin(u*Math.PI);
    snowball.position.y=y;snowball.rotation.x+=dt*6;snowCamY=lerp(snowCamY,Math.max(2.4,y*.8+.6),1-Math.exp(-dt*3));
    if(u>=.5&&!a.marked){a.marked=true;peakRing.visible=true;peakRing.position.set(1.9,1.1+a.peak,0);peakLabel.visible=true;peakLabel.position.set(-.1,1.1+a.peak+.15,.3);
     const ctx=peakLabel.material.map.image.getContext('2d'),w=300,h=120;ctx.clearRect(0,0,w,h);ctx.fillStyle='#ffc83d';ctx.beginPath();ctx.roundRect(6,6,w-12,h-12,28);ctx.fill();
     ctx.font='700 60px Fredoka, system-ui, sans-serif';ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillStyle='#173a30';ctx.fillText((Math.round(a.feet*10)/10).toFixed(1)+' ft',w/2,h/2+2);peakLabel.material.map.needsUpdate=true;
     sparks.burst(new T.Vector3(1.9,1.1+a.peak,0),{count:50,speed:3,colors:[COLORS.gold,'#ffffff'],gravity:2.5});}
    if(u>=1){snowAnim=null;snowball.position.y=1.1;sparks.burst(new T.Vector3(.9,1,0),{count:26,speed:1.5,colors:['#ffffff'],gravity:3,up:.5});}}
   else{snowball.position.y=lerp(snowball.position.y,1.1,1-Math.exp(-dt*5));snowCamY=lerp(snowCamY,Math.max(2.4,peakRing.visible?peakRing.position.y*.6+.8:2.4),1-Math.exp(-dt*1.5));}
   peakRing.rotation.z+=dt*1.5;sm.rotation.y=.35+Math.sin(clock*1.2)*.06;
  }
  if(stage==='elf'){
   const {head,arms}=theElf.userData;head.rotation.z=Math.sin(clock*2.2)*.08+(elfMood<0?-.2:0);head.position.y=1.62+(elfMood>0?Math.abs(Math.sin(clock*9))*.06:0);
   theElf.position.y=elfMood>0?Math.abs(Math.sin(clock*7))*.18:0;
   const pointing=elfPoint&&elfPoint.t>0;if(elfPoint)elfPoint.t-=dt;
   arms[0].rotation.z=lerp(arms[0].rotation.z,pointing&&elfPoint.color==='blue'?-2.3:-.25-(elfMood>0?2.4:0),1-Math.exp(-dt*12));
   arms[1].rotation.z=lerp(arms[1].rotation.z,pointing&&elfPoint.color==='red'?2.3:.25+(elfMood>0?2.4:0),1-Math.exp(-dt*12));
   theElf.rotation.y=lerp(theElf.rotation.y,pointing?(elfPoint.color==='red'?.35:-.35):0,1-Math.exp(-dt*8));
   for(const [c,o] of Object.entries(ornaments)){if(o.hold>0)o.hold-=dt;else o.glow=Math.max(0,o.glow-dt*3.5);o.bounce=Math.max(0,o.bounce-dt*3);
    o.mat.emissiveIntensity=o.glow*2.4;o.light.intensity=o.glow*14;o.g.scale.setScalar(1+Math.sin(o.bounce*Math.PI)*.14);o.g.rotation.y=Math.sin(clock*1.3+(c==='red'?0:2))*.25;o.g.position.y=2.1+Math.sin(clock*1.6+(c==='red'?0:1.4))*.07;}
  }
  if(stage==='unwrap'){
   unwrapShown=lerp(unwrapShown,unwrapProgress,1-Math.exp(-dt*10));
   if(!opened){giftBase.rotation.y=unwrapShown*TAU*2.5+Math.sin(clock*1.4)*.04;
    const rem=1-unwrapShown;for(const r of ribbons)r.scale.set(1,Math.max(.02,rem),1),r.position.y=1.29*Math.max(.02,rem)+.0;
    curl.rotation.y=-clock*4;curl.position.y=2.9;curlMesh.forEach((c,i)=>{c.visible=unwrapShown>i*.18&&unwrapShown<.995;c.rotation.x=Math.PI/2+Math.sin(clock*3+i)*.3;c.position.y=i*.22;});
    lid.position.y=2.1+Math.sin(clock*(10+unwrapShown*30))*unwrapShown*.03;}
   else{opened.t+=dt;const u=Math.min(1,opened.t/1.2);lid.position.y=2.1+ease(u)*4.5;lid.rotation.x=ease(u)*-1.1;lid.rotation.z=ease(u)*.5;
    for(const c of curlMesh)c.visible=false;star.visible=true;star.position.set(0,2.2+ease(Math.min(1,opened.t/1.6))*2.1,0);star.rotation.y+=dt*3;star.scale.setScalar(.6+ease(Math.min(1,opened.t))*.6);}
  }
  if(stage==='ceremony'){
   trophy.rotation.y=clock*.9;fireworkClock-=dt;
   if(fireworkClock<=0&&!reduceMotion()){fireworkClock=rand(.6,1.2);const cols=ceremonyTeam==='gingerbread'?[COLORS.ginger,COLORS.gold,'#ffffff']:ceremonyTeam==='peppermint'?[COLORS.red,'#ffffff',COLORS.gold]:[COLORS.red,COLORS.ginger,COLORS.gold];
    sparks.burst(new T.Vector3(rand(-6,6),rand(5,8),rand(-6,-3)),{count:80,speed:4,colors:cols,gravity:1.5,up:0});}
  }
 }
 function frame(now){
  if(!running)return;raf=requestAnimationFrame(frame);
  const dt=Math.min(.05,last?(now-last)/1000:.016);last=now;
  try{update(dt);composer.render(dt);}catch(e){running=false;root.console?.warn?.('Candy Cane Olympics scene stopped',e);}
 }
 function start(){if(running)return;running=true;last=0;resize();raf=requestAnimationFrame(frame)}
 function stop(){running=false;cancelAnimationFrame(raf)}
 function renderOnce(dt=.016){update(dt);composer.render(dt)}
 root.addEventListener?.('resize',()=>{if(running)resize()});
 setStage('hub');
 return {supported:true,start,stop,resize,setStage,renderOnce,get stage(){return stage},
  ring,setShake,setSteer,stopSleigh,dropPresent,launch,tossResult,resetSnowball,flash,mood,setUnwrap,open,celebrate,cheer,renderer,bloom};
}
root.BallZCandyScene={supported:true,create};
})(typeof globalThis!=='undefined'?globalThis:this);

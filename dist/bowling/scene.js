/* BallZ Bowling: isolated original WebGL alley renderer. Physics remains authoritative.
 * SI lane coordinates (x,z). Perspective gently compresses lane depth for TV legibility.
 */
(function (root) {
'use strict';
const TAU=Math.PI*2, SZ=.72, DECK=18.29*SZ, SCRIPT_URL=typeof document!=='undefined'?document.currentScript?.src:null, clamp=(n,l,h)=>Math.max(l,Math.min(h,n));
const V=(x,y,z)=>[x,y,z], add=(a,b)=>a.map((n,i)=>n+b[i]),sub=(a,b)=>a.map((n,i)=>n-b[i]),scale=(a,k)=>a.map(n=>n*k);
const dot=(a,b)=>a.reduce((s,n,i)=>s+n*b[i],0), cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]], norm=a=>scale(a,1/(Math.hypot(...a)||1));
const rgb=(c)=>Array.isArray(c)?c:[parseInt(c.slice(1,3),16)/255,parseInt(c.slice(3,5),16)/255,parseInt(c.slice(5,7),16)/255];
const mix=(a,b,t)=>rgb(a).map((n,i)=>n+(rgb(b)[i]-n)*t);
const seeded=seed=>()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;};
const themes={
 club:{floor:'#42382f',board:'#e8ad68',board2:'#bd7f3c',gutter:'#232829',trim:'#80502e',rail:'#b77940',wall:'#5e6b66',back:'#264540',ceiling:'#3b312c',light:'#ffe4ad',accent:'#61e0cc',warm:'#db9953',ball:'#0d708b',ball2:'#2dd5c0',sky:'#25282e',fog:'#29333a'},
 neon:{floor:'#19182c',board:'#c89c9f',board2:'#926e93',gutter:'#101325',trim:'#31324f',rail:'#46365b',wall:'#241b42',back:'#262244',ceiling:'#171527',light:'#81eaff',accent:'#d461fa',warm:'#f547ad',ball:'#403d9f',ball2:'#8ce4fd',sky:'#111326',fog:'#19213b'},
 alpine:{floor:'#39322c',board:'#e6bf83',board2:'#c78a4e',gutter:'#303b3d',trim:'#543425',rail:'#94613d',wall:'#b0a18b',back:'#5c3729',ceiling:'#805136',light:'#ffe6af',accent:'#d2eaad',warm:'#e79b50',ball:'#105b79',ball2:'#5ee5d0',sky:'#abcddc',fog:'#65534b'}
};
class Mesh {
 constructor(){this.a=[]}
 vert(v,n,c,m=0,a=1){this.a.push(...v,...n,...rgb(c),m,a)}
 tri(p,q,r,c,m=0,n=null,a=1){const no=n||norm(cross(sub(q,p),sub(r,p)));this.vert(p,no,c,m,a);this.vert(q,no,c,m,a);this.vert(r,no,c,m,a)}
 quad(p,q,r,s,c,m=0,n=null,a=1){this.tri(p,q,r,c,m,n,a);this.tri(p,r,s,c,m,n,a)}
 flat(x,z,x2,z2,y,c,m=0,a=1){this.quad(V(x,y,z),V(x,y,z2),V(x2,y,z2),V(x2,y,z),c,m,V(0,1,0),a)}
 box(x,y,z,w,h,d,c,m=0){const p=V(x-w/2,y-h/2,z-d/2),q=V(x+w/2,y+h/2,z+d/2),[a,b,e]=p,[f,g,k]=q;
  this.quad(V(a,b,e),V(a,g,e),V(f,g,e),V(f,b,e),c,m,V(0,0,-1));
  this.quad(V(f,b,k),V(f,g,k),V(a,g,k),V(a,b,k),c,m,V(0,0,1));
  this.quad(V(a,b,k),V(a,g,k),V(a,g,e),V(a,b,e),c,m,V(-1,0,0));
  this.quad(V(f,b,e),V(f,g,e),V(f,g,k),V(f,b,k),c,m,V(1,0,0));
  this.quad(V(a,g,e),V(a,g,k),V(f,g,k),V(f,g,e),c,m,V(0,1,0));
  this.quad(V(a,b,k),V(a,b,e),V(f,b,e),V(f,b,k),c,m,V(0,-1,0));}
 disc(x,y,z,rx,rz,c,m=4,a=1){for(let i=0;i<28;i++){const t=TAU*i/28,t2=TAU*(i+1)/28;this.tri(V(x,y,z),V(x+rx*Math.cos(t2),y,z+rz*Math.sin(t2)),V(x+rx*Math.cos(t),y,z+rz*Math.sin(t)),c,m,V(0,1,0),a)}}
 cone(x,y,z,r,h,c,n=8){for(let i=0;i<n;i++){const a=TAU*i/n,b=TAU*(i+1)/n;this.tri(V(x+r*Math.cos(a),y,z+r*Math.sin(a)),V(x,y+h,z),V(x+r*Math.cos(b),y,z+r*Math.sin(b)),c);}}
 line(a,b,w,color,mat=0,alpha=1){const d=norm(sub(b,a)),n=V(-d[2]*w/2,0,d[0]*w/2);this.quad(add(a,n),add(b,n),sub(b,n),sub(a,n),color,mat,V(0,1,0),alpha)}
 cylinder(x,y,z,r,h,c,mat=0,n=12){for(let i=0;i<n;i++){const a=TAU*i/n,b=TAU*(i+1)/n,ax=x+r*Math.cos(a),az=z+r*Math.sin(a),bx=x+r*Math.cos(b),bz=z+r*Math.sin(b);this.quad(V(ax,y,az),V(ax,y+h,az),V(bx,y+h,bz),V(bx,y,bz),c,mat,norm(V(Math.cos((a+b)/2),0,Math.sin((a+b)/2))));this.tri(V(x,y+h,z),V(bx,y+h,bz),V(ax,y+h,az),c,mat,V(0,1,0))}}
 ring(x,z,y,r,w,color,alpha=1){for(let i=0;i<40;i++){const a=TAU*i/40,b=TAU*(i+1)/40;const pt=(q,R)=>V(x+R*Math.cos(q),y,z+R*Math.sin(q)*SZ);this.quad(pt(a,r),pt(b,r),pt(b,r-w),pt(a,r-w),color,4,V(0,1,0),alpha)}}
 wallLine(x,y,z1,z2,w,c,mat=3){this.box(x,y,(z1+z2)/2,.025,w,z2-z1,c,mat)}

}
const lightShaderVert=`
precision mediump float;
attribute vec3 aP,aN,aC;attribute float aM,aA;
uniform mat4 uVP;varying vec3 vP,vN,vC;varying float vM,vA;
void main(){vP=aP;vN=aN;vC=aC;vM=aM;vA=aA;gl_Position=uVP*vec4(aP,1.);}
`;
const lightShaderFrag=`
#ifdef GL_FRAGMENT_PRECISION_HIGH
precision highp float;
#else
precision mediump float;
#endif
varying vec3 vP,vN,vC; varying float vM,vA;
uniform vec3 uEye,uLight,uFog,uGlow,uAccent; uniform float uVenue,uVistaOn;
uniform sampler2D uVista;
uniform vec3 uBX,uBY,uBZ;uniform sampler2D uSkinA,uSkinN;
float hash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
float smoothPulse(float x,float a,float b){return 1.-smoothstep(a,b,abs(x));}
void main(){
 vec3 c=vC,n=normalize(vN),view=normalize(uEye-vP);
 if(vM>8.5&&vM<9.5){
  // Bowling skin (console-controls/ball-skins.js): marbled red/blue resin,
  // finger holes and the green groove, oriented by the Ball2 pose basis.
  vec3 lo=vec3(dot(n,uBX),dot(n,uBY),dot(n,uBZ));
  vec2 uv=vec2(atan(lo.z,lo.x)/6.2831853+.5,acos(clamp(lo.y,-1.,1.))/3.1415927);
  vec4 sa=texture2D(uSkinA,uv),sn=texture2D(uSkinN,uv);vec3 q=normalize(sn.xyz*2.-1.);
  vec3 m=normalize(uBX*q.x+uBY*q.y+uBZ*q.z),l=normalize(uLight),h=normalize(l+view),r=reflect(-view,m);
  float gloss=sa.w*1.25,f=.05+.95*pow(1.-max(0.,dot(m,view)),5.);
  vec3 col=sa.rgb*(.34+.16*m.y+.80*max(0.,dot(m,l))+sn.w);
  col+=gloss*pow(max(0.,dot(m,h)),180.)*1.5*uGlow;
  float lights=.05+.22*max(0.,r.y)+(1.-smoothstep(.16,.34,length(vec2((r.x+.42)*1.5,r.y-.55))))*1.5+(1.-smoothstep(.10,.25,length(vec2((r.x-.5)*2.4,r.y-.35))))*.5;
  col+=lights*(.18+.82*f)*gloss*mix(vec3(1.),uGlow,.45);
  col+=pow(1.-max(0.,dot(n,view)),3.)*.08*uGlow;
  col=mix(col,uFog,clamp((distance(vP,uEye)-24.)*.010,0.,.19));
  gl_FragColor=vec4(clamp(col,0.,1.),vA);return;
 }
 if(vM>4.5&&vM<5.5){
  float hx=abs(n.x)>.5?(vP.z+10.)/36.:(vP.x+20.)/40.;
  vec2 uv=vec2(clamp(hx,0.,1.),clamp((vP.y+3.8)/15.,0.,1.));
  vec3 sky=mix(vec3(.30,.52,.71),vec3(.79,.87,.92),uv.y);
  if(uVistaOn>.5)sky=texture2D(uVista,uv).rgb;
  gl_FragColor=vec4(sky*.78+vec3(.045,.038,.04),1.);return;
 }
 if(vM>3.5&&vM<4.5){gl_FragColor=vec4(c,vA);return;}
 if(vM>2.5&&vM<3.5){gl_FragColor=vec4(c,1.);return;}
 vec3 l=normalize(uLight),h=normalize(l+view);
 float ceilingPulse=.5+.5*cos((vP.z+1.8)*2.15);
 float lighting=.52+.38*max(0.,dot(n,l))+.15*max(0.,dot(n,normalize(vec3(1.,.5,1.))));
 float fixture=pow(.5+.5*cos((vP.z+1.8)*2.15),3.);
 float wallEdge=smoothstep(2.0,4.1,abs(vP.x));
 float bounce=(1.-smoothstep(.05,1.2,vP.y))*.10;
 lighting+=bounce;
 if(uVenue>.5&&uVenue<1.5)lighting-=.11;
 lighting+=.10*ceilingPulse*max(0.,n.y);
 // Soft interior light pools and gentle ambient occlusion near walls/floor.
 float occlusion=(1.-smoothstep(.02,.48,vP.y))*(1.-abs(n.y))*.18;
 c*=max(.46,lighting-occlusion-wallEdge*(1.-smoothstep(.05,.8,vP.y))*.12);
 // Luminous pools tie the venue design to the lane; side walls stay softer.
 float facing=max(0.,n.y);
 if(uVenue<.5){
  c*=vec3(1.03,.98,.91)*(.93+.14*fixture*facing);
  c+=vec3(.085,.044,.016)*fixture*(.35+.65*facing);
  c+=vec3(.025,.037,.054)*wallEdge*smoothstep(.7,2.6,vP.y);
 }else if(uVenue<1.5){
  float spill=(.25+.75*fixture)*wallEdge;
  c+=uAccent*spill*.095+uGlow*fixture*facing*.055;
 }
 if(uVenue>1.5){
  // Baked-style warm practicals, cool mountaintop fill, and grounded edge shadows.
  // Evaluated on the existing mesh: no shadow maps or additional draw passes.
  float edge=smoothstep(2.5,4.2,abs(vP.x));
  float low=1.-smoothstep(.04,.90,vP.y);
  float lamp=pow(.5+.5*cos((vP.z+1.8)*2.15),4.);
  float hearth=max(exp(-dot((vP.xz-vec2(-3.56,6.9)),(vP.xz-vec2(-3.56,6.9)))*.53),exp(-dot((vP.xz-vec2(3.56,10.4)),(vP.xz-vec2(3.56,10.4)))*.53));
  c*=vec3(1.06,.95,.86)*(.87+.20*lamp*(1.-edge*.45)-.24*edge*low);
  c+=vec3(.14,.065,.016)*hearth*(1.-smoothstep(.2,2.,vP.y));
  c+=vec3(.017,.035,.054)*edge*smoothstep(.75,2.7,vP.y);
 }

 if(vM>.5&&vM<1.5){
  float grain=sin(vP.x*172.+sin(vP.z*.72)*.7)*.018+sin(vP.x*390.+vP.z*.21)*.012;
  grain+=sin(vP.x*292.+sin(vP.z*1.4)*1.3)*.007;
  c+=grain;
  // Varnish is darker at the edges of each lane and catches overhead lights.
  float edge=abs(fract((vP.x+.78)/1.56)-.5);
  c*=1.-.16*smoothstep(.29,.49,edge);
  c+=uGlow*fixture*.025;
  vec3 ray=reflect(-view,n);
  float travel=(2.70-vP.y)/max(.10,ray.y);
  vec2 hit=vP.xz+ray.xz*travel;
  float px=abs(fract((hit.x+.78)/1.56)-.5);
  float pz=abs(fract((hit.y+1.8)/2.92+.5)-.5);
  float soft=smoothPulse(px,.055,.30)*smoothPulse(pz,.03,.19);
  float core=smoothPulse(px,.055,.14)*smoothPulse(pz,.012,.075);
  float inside=smoothPulse(hit.x,2.15,3.60)*smoothstep(-4.,-2.,hit.y)*(1.-smoothstep(14.,16.,hit.y));
  float distanceFade=.85/(1.+travel*.026);
  float reflected=pow(max(0.,dot(n,h)),24.)*.13;
  c+=(soft*.18+core*.20)*inside*distanceFade*uGlow+reflected*uGlow;
  float rails=smoothPulse(abs(fract((hit.x+.78)/1.56)-.5),.40,.51)*.055;
  if(uVenue>.5&&uVenue<1.5){
   float strips=smoothPulse(abs(hit.x)-.72,.02,.21)+smoothPulse(abs(hit.x)-2.28,.02,.20);
   c+=inside*distanceFade*(uAccent*strips*.24+uGlow*soft*.09);
  }else c+=uAccent*rails*inside;
  // A long, subtle colored band of reflected pinsetter lights.
  float deckGlow=smoothPulse(vP.z-11.9,.1,2.3)*smoothPulse(vP.x,1.5,2.5);
  c+=deckGlow*uAccent*.045;
 }
 if(vM>1.5&&vM<2.5){
  float spec=pow(max(0.,dot(n,h)),48.)*.63;float rim=pow(1.-max(0.,dot(view,n)),4.)*.15;
  float second=pow(max(0.,dot(n,normalize(view+normalize(vec3(1.,.2,-.1))))),34.)*.28;
  c+=spec*uGlow+rim*uGlow+second*uAccent;
 }
 if(vM>5.5&&vM<6.5){
  // Directional timber grain sampled in world space; no repeated blurry atlas.
  float across=abs(n.x)>.55?vP.y:vP.x;
  float lengthwise=abs(n.y)>.55?vP.z:(abs(n.x)>.55?vP.z:vP.y);
  float grain=sin(across*72.+sin(lengthwise*.65)*2.1)*.018;
  grain+=sin(across*173.+sin(lengthwise*1.15)*.9)*.009;
  grain+=sin(across*16.+sin(lengthwise*.48)*1.5)*.014;
  grain+=sin(across*9.+sin(lengthwise*.8)*2.)*.025;
  c+=grain;
 }
 if(vM>6.5&&vM<7.5){
  // Staggered stone courses, softly beveled joints.
  vec2 pt=abs(n.x)>.55?vP.zy:vP.xy;
  float row=floor(pt.y*7.2);float x=pt.x*4.6+mod(row,2.)*.5;
  vec2 f=fract(vec2(x,pt.y*7.2));
  float joint=smoothstep(.025,.075,min(min(f.x,1.-f.x),min(f.y,1.-f.y)));
  float tone=.88+hash(vec2(floor(x),row))*.25;
  float texture=hash(floor(pt*95.))*.075;
  c*=mix(.44,tone-texture,joint);
 }
 if(vM>7.5&&vM<8.5){
  // Acoustic fabric embossing, subtle from the far lanes.
  float weave=sin(vP.x*140.+vP.z*125.)*sin(vP.y*140.)*.018;
  c+=weave;
 }
 float fog=clamp((distance(vP,uEye)-24.)*.010,0.,.19);
 c=mix(c,uFog,fog);
 gl_FragColor=vec4(clamp(c,0.,1.),vA);
}
`;
function compile(gl,type,src){const s=gl.createShader(type);gl.shaderSource(s,src);gl.compileShader(s);if(!gl.getShaderParameter(s,gl.COMPILE_STATUS))throw new Error(gl.getShaderInfoLog(s));return s;}
function matrix(gl){const p=gl.createProgram();gl.attachShader(p,compile(gl,gl.VERTEX_SHADER,lightShaderVert));gl.attachShader(p,compile(gl,gl.FRAGMENT_SHADER,lightShaderFrag));gl.linkProgram(p);if(!gl.getProgramParameter(p,gl.LINK_STATUS))throw new Error(gl.getProgramInfoLog(p));return p}
function persp(fov,aspect,n,f){const k=1/Math.tan(fov/2),d=n-f;return [k/aspect,0,0,0,0,k,0,0,0,0,(f+n)/d,-1,0,0,2*f*n/d,0]}
function lookAt(eye,look){const z=norm(sub(eye,look)),x=norm(cross(z,V(0,1,0))),y=cross(x,z);return [x[0],y[0],z[0],0,x[1],y[1],z[1],0,x[2],y[2],z[2],0,-dot(x,eye),-dot(y,eye),-dot(z,eye),1]}
function mul(a,b){let o=new Float32Array(16);for(let i=0;i<4;i++)for(let j=0;j<4;j++)for(let k=0;k<4;k++)o[i*4+j]+=a[k*4+j]*b[i*4+k];return o}
function lane(m,p,x,center,rand){
 const boards=39,w=1.066/boards;
 for(let i=0;i<boards;i++){
  const bx=x-.533+i*w,c=mix(p.board,p.board2,rand()*.55+(i%3===0?.12:0));
  for(let z=-2.62-rand()*1.5;z<DECK+1.1;z+=2.25){const z2=Math.min(z+2.25,DECK+1.1);
    m.flat(bx,Math.max(-2.62,z),bx+w-.00045,z2,.0,mix(c,p.board2,rand()*.10),1);
  }
 }
 // Gutter channel and raised separator; court edges are deliberately legible.
 for(let s of [-1,1]){const g=x+s*.602;
  for(let j=0;j<8;j++){const x1=g-.066+j*.0165,x2=x1+.0165,t=(j/8-.5)*2,t2=((j+1)/8-.5)*2;
   const y=-.059*Math.sqrt(Math.max(0,1-t*t)),y2=-.059*Math.sqrt(Math.max(0,1-t2*t2));
   m.quad(V(x1,y,-2.7),V(x1,y,DECK+1.2),V(x2,y2,DECK+1.2),V(x2,y2,-2.7),mix(p.gutter,p.trim,Math.abs(t)*.18),2);
  }
  m.box(g+s*.056,-.028,(DECK-1.5)/2,.014,.06,DECK+4,p.trim);
  m.box(x+s*.70,.015,(DECK-1.5)/2,.056,.035,DECK+3.95,p.rail);
  m.box(x+s*.723,.033,(DECK-1.5)/2,.015,.009,DECK+3.93,center?p.accent:p.trim,center?3:0);
 }
 // Quiet, accurate seven lane arrow inlays; foul stripe and stance pips.
 m.flat(x-.533,-.03,x+.533,.012,.0015,p.trim);
 for(let i=-3;i<=3;i++){const px=x+i*.117,z=3.17-Math.abs(i)*.12;
   m.tri(V(px-.021,.002,z),V(px+.021,.002,z),V(px,.002,z+.19),p.trim,0,V(0,1,0));}
 for(let i=-2;i<=2;i++)m.disc(x+i*.157,.002,-.62,.013,.022,p.trim,0);
 m.flat(x-.53,DECK+1.08,x+.53,DECK+1.12,.002,p.trim);
 // Spot marks are not a second aiming aid.
 for(let row=0;row<4;row++)for(let j=0;j<=row;j++)m.disc(x+(j-row/2)*.26,.001,DECK+row*.225*SZ,.022,.028,mix(p.board,p.trim,.46),0);
}
function panorama(m){
 // Existing BallZ high-resolution mountain scene, seen only through enclosed lodge glazing.
 m.quad(V(-20,-3.8,24),V(-20,11.2,24),V(20,11.2,24),V(20,-3.8,24),'#91b8d0',5,V(0,0,-1));
 for(const s of [-1,1])m.quad(V(s*12,-3.8,-10),V(s*12,11.2,-10),V(s*12,11.2,26),V(s*12,-3.8,26),'#91b8d0',5,V(-s,0,0));
 m.flat(-22,-10,22,26,-.30,'#55785e');
}
function beamXY(m,a,b,depth,w,c,mat=6){
 const d=norm(sub(b,a)),n=scale(V(-d[1],d[0],0),w*.5),q=V(0,0,depth*.5);
 const p0=sub(sub(a,n),q),p1=add(sub(a,q),n),p2=add(sub(b,q),n),p3=sub(sub(b,n),q),v0=add(p0,scale(q,2)),v1=add(p1,scale(q,2)),v2=add(p2,scale(q,2)),v3=add(p3,scale(q,2));
 m.quad(p0,p1,p2,p3,c,mat);m.quad(v3,v2,v1,v0,c,mat);m.quad(p0,p3,v3,v0,c,mat);m.quad(p1,v1,v2,p2,c,mat);m.quad(p0,v0,v1,p1,c,mat);m.quad(p3,p2,v2,v3,c,mat);
}
function plant(m,x,z,seed){
 const r=seeded(seed);m.cylinder(x,-.065,z,.16,.28,'#625445',0,13);m.cylinder(x,.19,z,.18,.038,'#7e6850',0,13);
 for(let i=0;i<9;i++){
  const a=r()*TAU,h=.40+r()*.29,R=.12+r()*.18,tip=V(x+Math.cos(a)*R,h,z+Math.sin(a)*R),base=V(x,.20,z),w=.06+r()*.02,n=V(-Math.sin(a)*w,0,Math.cos(a)*w);
  const mid=add(scale(add(tip,base),.5),V(0,.12,0));m.tri(base,add(mid,n),tip,['#55895b','#6ea35e','#33754d'][i%3]);m.tri(base,tip,sub(mid,n),['#427d53','#4c9555'][i%2]);
 }
}
function lounge(m,p,x,z,name){
 const s=Math.sign(x),leather=name==='neon'?'#4b2b6c':name==='alpine'?'#8a5435':'#395d56',base=name==='neon'?'#27223b':'#55382a';
 m.flat(x-.48,z-.86,x+.48,z+.86,-.078,mix(p.floor,p.warm,.32),8);
 m.box(x,.075,z,.62,.14,1.28,base,6);
 m.box(x,.24,z,.65,.19,1.29,leather,8);
 m.box(x+s*.27,.49,z,.16,.42,1.29,leather,8);
 for(let k of [-1,1])m.box(x,.38,z+k*.61,.64,.23,.13,mix(leather,p.rail,.17),8);
 for(let k of [-.41,0,.41])m.box(x-s*.022,.348,z+k,.56,.025,.39,mix(leather,'#f1dbc4',.06),8);
 const tx=x-s*.56,tz=z+.08;
 m.cylinder(tx,-.045,tz,.16,.065,base,0);
 m.cylinder(tx,.02,tz,.04,.35,p.trim,6);
 m.cylinder(tx,.37,tz,.29,.055,p.rail,6);
 m.cylinder(tx,.425,tz,.065,.12,p.light,3,12);
 m.cylinder(tx,.45,tz,.083,.022,p.trim,6);
}
function portalArc(m,x,z,base,r,w,color,mat){
 for(let i=0;i<24;i++){const a=Math.PI*i/24,b=Math.PI*(i+1)/24;const pt=(q,R)=>V(x+R*Math.cos(q),base+R*Math.sin(q),z);m.quad(pt(a,r),pt(b,r),pt(b,r-w),pt(a,r-w),color,mat,V(0,0,-1))}
 m.box(x-r+w*.5,base*.5,z,w,base,.018,color,mat);
 m.box(x+r-w*.5,base*.5,z,w,base,.018,color,mat);
}
function stadiumDeck(m,p,name){
 for(let i=-1;i<=1;i++){
  const x=i*1.56,active=i===0;const dark=name==='alpine'?'#342a27':'#101c24';
  m.box(x,.48,DECK+1.38,1.44,1.08,.17,dark);
  m.box(x,.80,DECK+1.10,1.50,.26,.40,p.back,name==='alpine'?6:0);
  m.box(x,.67,DECK+.91,1.33,.07,.047,active?p.light:mix(p.light,p.back,.24),3);
  for(let s of [-1,1])m.box(x+s*.726,.48,DECK+.96,.105,1.02,.24,p.back,name==='alpine'?6:0);
  if(name==='alpine'){
   m.box(x,1.11,DECK+.93,1.52,.17,.22,p.trim,6);
   m.box(x,1.16,DECK+.79,1.40,.024,.037,p.light,3);
   for(let s of [-1,1])m.box(x+s*.68,.55,DECK+.78,.08,1.0,.12,p.rail,6);
  }else{
   portalArc(m,x,DECK+.805,.60,.745,.11,name==='neon'?p.warm:p.rail,name==='neon'?3:6);
   portalArc(m,x,DECK+.781,.60,.621,.026,name==='neon'?p.light:p.accent,3);
  }
  // Dedicated lane monitor in a recessed frame, abstract light bars rather than fake scores.
  m.box(x,1.57,DECK+.99,1.24,.44,.16,p.back);
  m.box(x,1.57,DECK+.895,1.10,.335,.033,name==='neon'?'#181c39':'#16332f');
  m.box(x,1.66,DECK+.870,.84,.017,.015,p.accent,3);
  const rows=[.64,.78,.49,.61,.70];
  for(let j=0;j<rows.length;j++)m.box(x-.38+j*.19,1.50,DECK+.868,.12*rows[j],.075,.016,mix(p.warm,p.light,.18+j*.1),3);
 }
}
function clubAndNeon(m,p,name){
 const neon=name==='neon';
 m.box(0,3.61,6,8.45,.18,20.7,p.ceiling,neon?0:6);
 m.box(0,1.68,DECK+1.73,8.4,3.48,.19,p.wall,8);
 if(neon){
   // Broad luminous wall ribbons and alternating graphic light-panel modules.
   for(let x=-3.5;x<3.8;x+=.38)m.box(x,2.18,DECK+1.59,.14,.77,.025,mix(p.accent,p.wall,(1+Math.sin(x*3.5))*.43),3);
   m.box(0,2.72,DECK+1.55,7.9,.038,.06,p.light,3);
 }else{
   for(let x=-3.92;x<4;x+=.14)m.box(x,2.25,DECK+1.56,.055,1.56,.06,p.trim,6);
   m.box(0,2.0,DECK+1.52,7.9,.045,.06,p.warm,3);
   m.box(0,3.08,DECK+1.53,7.85,.06,.05,p.rail,6);
 }
 for(const s of [-1,1]){
  const wall=s*4.16,inside=s*4.01;
  m.box(wall,1.76,6,.17,3.56,20.6,p.wall,8);
  m.box(inside,.38,6,.10,.77,20.5,neon?'#25203f':p.trim,neon?0:6);
  m.box(s*3.93,.77,6,.13,.047,20.5,neon?p.warm:p.rail,neon?3:6);
  m.box(s*3.96,.11,6,.095,.14,20.5,neon?'#15192d':p.rail,neon?0:6);
  // Alternating light modules, panels, and seating bays.
  for(let z=-1.4;z<DECK+1.4;z+=2.92){
   if(neon){
    m.box(inside,1.7,z,.07,1.40,2.65,'#211931',8);
    m.box(s*3.94,1.00,z,.035,.028,2.53,p.accent,3);
    m.box(s*3.94,2.40,z,.035,.028,2.53,p.light,3);
    for(let j=0;j<14;j++){
     const yy=1.35+Math.sin((j/13)*Math.PI*2)*.33;
     m.box(s*3.92,yy,z-1.12+j*.17,.025,.065+.05*Math.cos(j*.6),.085,j%3===0?p.warm:p.light,3);
    }
    m.box(s*3.92,2.77,z,.10,.11,.42,p.warm,3);
   }else{
    m.box(inside,1.75,z,.08,1.7,2.65,'#768077',8);
    m.box(s*3.92,1.7,z+1.34,.09,1.85,.075,p.trim,6);
    m.box(s*3.91,2.63,z,.10,.11,2.65,p.trim,6);
    // Warm bronze / milk glass sconce.
    m.box(s*3.84,1.83,z,.14,.46,.26,p.rail,6);
    m.box(s*3.73,1.83,z,.105,.30,.20,p.light,3);
    m.box(s*3.71,1.98,z,.15,.045,.25,p.trim,6);
   }
  }
  for(let z=1.8;z<12;z+=4.7){lounge(m,p,s*3.55,z,name);plant(m,s*3.65,z+1.55,100+z*18+s)}
  m.wallLine(s*3.99,3.14,-3.8,DECK+1.5,.036,neon?p.light:p.warm);
 }
 // Ceiling coffers: warm wooden slats at club, glowing diagonal strips under After Hours.
 for(let z=-1.8;z<DECK+1.95;z+=2.92){
  m.box(0,3.46,z,8.35,.20,.24,p.trim,neon?0:6);
  for(let i=-2;i<=2;i++){
   const x=i*1.55;
   m.box(x,3.38,z+1.31,1.43,.065,2.25,neon?'#14162c':'#574238',neon?0:6);
   if(neon){
    m.box(x-.56,3.32,z+1.30,.048,.026,2.18,p.light,3);m.box(x+.56,3.32,z+1.30,.048,.026,2.18,p.warm,3);
   }else{
    for(let k=-.54;k<.59;k+=.17)m.box(x+k,3.32,z+1.31,.064,.073,2.20,p.rail,6);
    m.box(x,3.26,z+1.31,1.45,.025,.045,p.warm,3);
   }
  }
  for(let x of [-1.56,0,1.56]){
   m.box(x,2.71,z,.60,.092,.33,p.ceiling,0);
   m.box(x,2.65,z,.50,.027,.26,p.light,3);
  }
 }
 stadiumDeck(m,p,name);
}
function fireplace(m,p,s,z){
 const x=s*3.84,front=s*3.56;
 m.box(x,1.12,z,.4,2.4,1.17,'#b7a28a',7);
 m.box(front,.52,z,.083,.62,.79,'#281c1c');
 m.box(front-s*.055,.46,z,.08,.48,.65,'#221b1a');
 m.box(front-s*.09,.19,z,.31,.085,1.04,'#91816b',7);
 m.box(front-s*.04,.96,z,.20,.12,1.34,p.rail,6);
 for(let i=0;i<5;i++){
  const zz=z-.23+i*.115,ht=.23+.12*Math.sin(i*2.4);
  m.tri(V(front-s*.106,.24,zz-.09),V(front-s*.106,.24,zz+.09),V(front-s*.106,.24+ht,zz+.026),i%2?'#ffba42':'#f57b29',3,V(-s,0,0));
  m.tri(V(front-s*.109,.247,zz-.045),V(front-s*.109,.247,zz+.045),V(front-s*.109,.24+ht*.68,zz+.01),'#ffeb8a',3,V(-s,0,0));
 }
 m.box(front-s*.115,.215,z,.035,.038,.58,'#b87a44',6);
 m.box(front-s*.122,.204,z,.12,.018,.59,'#ee6f28',3);
 for(let j=0;j<4;j++){
  const zz=z-.22+j*.145;
  m.box(front-s*.14,.233,zz,.085,.052,.15,'#5c3020',6);
  m.box(front-s*.188,.242,zz,.009,.023,.10,'#f69c41',3);
 }
 m.box(front-s*.19,.19,z,.035,.06,.68,'#31221c');
 for(const k of [-1,1])m.box(front-s*.15,.45,z+k*.39,.11,.56,.085,'#75634c',7);

}
function summit(m,p){
 panorama(m);
 // Real enclosed lodge structure: low stone plinth, tall glazing bays, thick mullions,
 // timber eaves and peaked interior roof. Panorama is visible only in the glass openings.
 for(const s of [-1,1]){
  const x=s*4.16;
  m.box(x,.30,6,.20,.67,20.8,'#ad9b83',7);
  m.box(x,.68,6,.27,.11,20.8,p.rail,6);
  m.box(x,3.15,6,.25,.25,20.8,p.trim,6);
  for(let z=-4;z<DECK+2.2;z+=2.93){
   m.box(x,1.94,z,.23,2.57,.21,p.trim,6);
   m.box(x,1.90,z+1.46,.10,2.46,.075,p.rail,6);
   // Pale translucent glass sheen (thin surface, mountains remain clearly visible).
   m.quad(V(x-s*.007,.75,z+.12),V(x-s*.007,3.025,z+.12),V(x-s*.007,3.025,z+2.81),V(x-s*.007,.75,z+2.81),'#e5f1f4',4,V(-s,0,0),.035);
   m.box(x,2.14,z+1.46,.12,.07,2.82,p.rail,6);
   m.box(x-s*.14,2.62,z,.14,.30,.20,p.trim,6);
   m.box(x-s*.23,2.62,z,.09,.21,.145,p.light,3);
  }
  for(let z=2.4;z<12;z+=5.4){lounge(m,p,s*3.55,z,'alpine');plant(m,s*3.69,z+1.62,221+z*21+s)}
 }
 fireplace(m,p,-1,6.9);fireplace(m,p,1,10.4);
 // Rear glazing and mullions framed by a mountain-facing gable.
 const back=DECK+1.83;
 m.box(0,.52,back,8.4,1.08,.18,'#ad9b83',7);
 for(let i=-4;i<=4;i++)m.box(i*1.04,2.26,back,.12,2.58,.15,p.trim,6);
 m.box(0,2.41,back,8.38,.10,.12,p.rail,6);
 m.box(0,3.18,back,8.38,.16,.20,p.trim,6);
 for(const s of [-1,1])m.tri(V(0,4.86,back+.009),V(s*4.18,3.25,back+.009),V(0,3.25,back+.009),'#e8f2f3',4,V(0,0,-1),.04);
 beamXY(m,V(-4.18,3.23,back),V(0,4.84,back),.22,.18,p.trim);
 beamXY(m,V(0,4.84,back),V(4.18,3.23,back),.22,.18,p.trim);
 m.box(0,4.02,back,.16,1.65,.18,p.trim,6);
 // Cedar roof planks, peak beam, structural trusses, warm fixtures.
 for(const s of [-1,1]){
  for(let j=0;j<25;j++){
   const x=s*j*4.18/25,nx=s*(j+1)*4.18/25,y=4.88-Math.abs(x)*.395,ny=4.88-Math.abs(nx)*.395;
   m.quad(V(x,y,-4.1),V(x,y,back+.35),V(nx,ny,back+.35),V(nx,ny,-4.1),mix(p.ceiling,p.rail,(j%3)*.13),6,V(-s*.36,-.93,0));
  }
 }
 m.box(0,4.71,6,.23,.22,20.8,p.trim,6);
 for(let z=-1.8;z<DECK+1.95;z+=2.92){
  beamXY(m,V(-4.18,3.2,z),V(0,4.84,z),.20,.21,p.trim);
  beamXY(m,V(0,4.84,z),V(4.18,3.2,z),.20,.21,p.trim);
  beamXY(m,V(-4.18,3.2,z),V(4.18,3.2,z),.23,.19,p.trim);
  for(const side of [-1,1]){
   beamXY(m,V(side*3.92,2.61,z),V(side*3.30,3.18,z),.17,.13,p.rail);
   beamXY(m,V(0,3.2,z),V(side*1.75,4.14,z),.15,.11,p.trim);
  }

  for(let x of [-1.56,0,1.56]){
   m.box(x,2.93,z,.047,.39,.047,p.trim,6);
   m.box(x,2.71,z,.62,.115,.34,p.trim,6);m.box(x,2.64,z,.49,.025,.22,p.light,3);
  }
 }
 stadiumDeck(m,p,'alpine');
}
function sceneMesh(p,name){
 const m=new Mesh(),rand=seeded(124);
 m.flat(-5,-5,5,DECK+3,-.083,p.floor,8);
 for(let i=-1;i<=1;i++)lane(m,p,i*1.56,i===0,rand);
 for(const s of [-1,1]){
  // Distinct floor runners and raised rail edge make the active lane read immediately.
  m.flat(s<0?-3.05:2.46,-4,s<0?-2.46:3.05,DECK+1.5,-.073,name==='neon'?'#282040':name==='alpine'?'#906246':'#805f46',8);
  m.box(s*2.42,.019,5.5,.065,.056,18,p.rail,6);
  m.box(s*2.45,.043,5.5,.014,.009,18,name==='neon'?p.light:p.warm,name==='neon'?3:6);
 }
 if(name==='alpine')summit(m,p);else clubAndNeon(m,p,name);
 return m;
}
const pinProfile=[[0,.025],[.022,.047],[.062,.060],[.106,.058],[.155,.048],[.197,.030],[.222,.023],[.235,.021],[.247,.020],[.260,.021],[.276,.026],[.29,.035],[.329,.039],[.358,.026],[.38,.005]];
function pin(m,p,base,fall=0,angle=0,tumble=0){
 const t=clamp(fall,0,1)*1.52,d=V(Math.sin(angle),0,Math.cos(angle));
 const transform=(v,isNormal)=>{
  const along=v[0]*d[0]+v[2]*d[2],dy=v[1];
  const delta=along*(Math.cos(t)-1)+dy*Math.sin(t);
  const out=V(v[0]+delta*d[0],dy*Math.cos(t)-along*Math.sin(t),v[2]+delta*d[2]);
  return isNormal?norm(out):add(base,out)
 };
 const sides=18;
 for(let k=0;k<pinProfile.length-1;k++){
  const [y,r]=pinProfile[k],[ny,nr]=pinProfile[k+1];
  // Two classic red neck bands, shaded ivory everywhere else.
  const c=(k===6||k===8)?'#d12f35':'#fffdf1',dr=(nr-r)/(ny-y);
  for(let j=0;j<sides;j++){
   let a=TAU*j/sides+tumble,b=TAU*(j+1)/sides+tumble;
   const pts=[[a,y,r],[b,y,r],[b,ny,nr],[a,ny,nr]];
   const vv=pts.map(([q,h,s])=>({p:transform(V(s*Math.cos(q),h,s*Math.sin(q)),false),n:transform(norm(V(Math.cos(q),-dr,Math.sin(q))),true)}));
   for(let i of [0,1,2,0,2,3])m.vert(vv[i].p,vv[i].n,c,2);
  }
 }
}
// Home's +Z faces the viewer. The lane camera looks down +Z.
function sphere(m,b,axis,skin=false){
 const r=clamp(Number(b.radius)||.109,.07,.17),x=Number(b.x)||0,z=(Number(b.z)||0)*SZ;
 const center=V(x,r+.002-(Math.abs(x)>.55?.045:0),z);
 const pole=V(axis[0],axis[1],-axis[2]),u=norm(cross(pole,Math.abs(pole[1])<.9?V(0,1,0):V(1,0,0))),v=cross(pole,u);
 // With the bowling skin the shader colours each pixel; vertex colours only
 // tint the floor reflection, so keep them close to the deep resin halves.
 const seg=skin?48:32;
 // Anchor rings at the edges of the green groove so it stays crisp at all angles.
 let last;
 for(const d of [-1,-.981,-.924,-.831,-.707,-.556,-.383,-.195,-.08,-.045,.045,.08,.195,.383,.556,.707,.831,.924,.981,1]){
  const width=Math.sqrt(1-d*d),color=skin?(Math.abs(d)<.06?[.55,.75,.25]:d>0?[.10,.20,.62]:[.58,.10,.20]):root.BallZLivingBall.hemisphere(d).map(c=>c/255);
  const ring=[];
  for(let j=0;j<seg;j++){
   const t=j*TAU/seg,n=add(scale(pole,d),add(scale(u,width*Math.cos(t)),scale(v,width*Math.sin(t))));
   ring.push([add(center,scale(n,r)),n,color,skin?9:2]);
  }
  if(last)for(let j=0;j<seg;j++){
   const k=(j+1)%seg;
   for(const point of [last[j],ring[j],ring[k],last[j],ring[k],last[k]])m.vert(...point);
  }
  last=ring;
 }
}
// Mirror the visible face of each moving mesh onto polished maple. Projecting the
// mirrored points along the eye ray creates a real perspective reflection on the deck,
// rather than a stretched copy of a ball sprite. Subtle alpha avoids a mirror-like floor.
function reflectedMesh(objects,eye,theme){
 const m=new Mesh(),a=objects.a,k=theme==='neon'?.16:.20;
 for(let i=0;i<a.length;i+=33){
  const p=[a[i],-a[i+1],a[i+2]],n=[a[i+3],-a[i+4],a[i+5]];
  if(dot(n,sub(eye,p))<=0)continue;
  const points=[];
  for(let j=0;j<3;j++){
   const q=i+j*11,y=Math.max(.001,a[q+1]),f=eye[1]/(eye[1]+y),x=eye[0]+(a[q]-eye[0])*f,z=eye[2]+(a[q+2]-eye[2])*f;
   if(Math.abs(x)>.53||z<-2.6||z>DECK+1.10){points.length=0;break;}
   const c=mix([a[q+6],a[q+7],a[q+8]],[.40,.29,.24],.27),alpha=k*(1-Math.min(.57,y*.8))*Math.min(1,Math.max(0,(z+2.6)*2));
   points.push({v:V(x,.0032,z),c,alpha});
  }
  if(points.length===3)for(const p of points)m.vert(p.v,V(0,1,0),p.c,4,p.alpha)
 }
 return m;
}
function aimPoint(position,angle){
 const zReal=17.95,limit=.5254,tan=Math.tan(angle),x=position+tan*zReal;
 const gutter=Math.abs(x)>limit;
 return {x:gutter?Math.sign(x)*.60:x,z:zReal*SZ,gutter,cross:gutter?Math.max(0,(Math.sign(x)*limit-position)/(tan||1e-6)):zReal};
}
// Where the locked direction really goes, as [x, metres] points. With bumpers up it
// folds off the inflated rails with the same contact line and rebound as physics.js.
const RAIL_X=.4254,RAIL_BOUNCE=.72,AIM_Z=17.95;
function aimPath(position,angle,bumpers=false){
 const x0=clamp(Number(position)||0,-.52,.52),a=clamp(Number(angle)||0,-.5,.5),points=[[x0,0]],bounces=[];
 if(!bumpers){
  const hit=aimPoint(x0,a);
  points.push(hit.gutter?[Math.sign(hit.x)*.5254,hit.cross]:[hit.x,AIM_Z]);
  return {points,bounces,gutter:hit.gutter,x:hit.x};
 }
 let x=clamp(x0,-RAIL_X,RAIL_X),z=0,t=Math.tan(a);
 for(let i=0;i<8;i++){
  const side=Math.sign(t),reach=side?(side*RAIL_X-x)/t:Infinity;
  if(z+reach>=AIM_Z){x+=t*(AIM_Z-z);break;}
  x=side*RAIL_X;z+=reach;t*=-RAIL_BOUNCE;points.push([x,z]);bounces.push([x,z]);
 }
 points.push([clamp(x,-RAIL_X,RAIL_X),AIM_Z]);
 return {points,bounces,gutter:false,x:clamp(x,-RAIL_X,RAIL_X)};
}
function pathAt(path,z){
 const p=path.points;let i=1;while(i<p.length-1&&p[i][1]<z)i++;
 const a=p[i-1],b=p[i],k=b[1]-a[1]>1e-6?clamp((z-a[1])/(b[1]-a[1]),0,1):0;
 return a[0]+(b[0]-a[0])*k;
}
const GREEN=rgb('#bafb45'),GREEN_HOT=rgb('#f3ffd0'),GREEN_INK=rgb('#175c2c'),AMBER=rgb('#ffb42e'),AMBER_HOT=rgb('#fff0c2'),AMBER_INK=rgb('#7a2f0c'),SUN=rgb('#ffd21f'),ORANGE=rgb('#ff5f1c'),WHITE=[1,1,1];
const smooth=(n,a,b)=>{const t=clamp((n-a)/(b-a),0,1);return t*t*(3-2*t)};
const STAGES={move:1,aim:1,roll:1};
// Fixed-size vertex batch for animated effects: nothing is allocated per frame.
class FX{
 constructor(max){this.max=max;this.data=new Float32Array(max*11);this.n=0}
 reset(){this.n=0}
 v(x,y,z,c,a,m=4,nx=0,ny=1,nz=0,lift=0){
  if(this.n>=this.max)return;const d=this.data;let i=this.n++*11;
  d[i++]=x;d[i++]=y;d[i++]=z;d[i++]=nx;d[i++]=ny;d[i++]=nz;d[i++]=c[0]+(1-c[0])*lift;d[i++]=c[1]+(1-c[1])*lift;d[i++]=c[2]+(1-c[2])*lift;d[i++]=m;d[i]=a;
 }
 // Lane ribbon between two centre points. e is the edge opacity factor: 1 crisp, 0 soft glow.
 band(ax,az,bx,bz,wa,wb,y,c,a,b,e=1){
  const l=Math.hypot(bx-ax,bz-az)||1,nx=(bz-az)/l*.5,nz=-(bx-ax)/l*.5;
  for(const s of e===1?FX.whole:FX.halves){
   const p=s[0],q=s[1],ep=p===0?1:e,eq=q===0?1:e;
   const x1=ax+nx*wa*p,z1=az+nz*wa*p,x2=ax+nx*wa*q,z2=az+nz*wa*q,x3=bx+nx*wb*q,z3=bz+nz*wb*q,x4=bx+nx*wb*p,z4=bz+nz*wb*p;
   this.v(x1,y,z1,c,a*ep);this.v(x2,y,z2,c,a*eq);this.v(x3,y,z3,c,b*eq);this.v(x1,y,z1,c,a*ep);this.v(x3,y,z3,c,b*eq);this.v(x4,y,z4,c,b*ep);
  }
 }
 disc(x,y,z,rx,rz,c,a,edge=0){for(let i=0;i<24;i++){const t=TAU*i/24,u=TAU*(i+1)/24;this.v(x,y,z,c,a);this.v(x+rx*Math.cos(t),y,z+rz*Math.sin(t),c,a*edge);this.v(x+rx*Math.cos(u),y,z+rz*Math.sin(u),c,a*edge);}}
 ring(x,y,z,r,w,c,a,inner=1){for(let i=0;i<48;i++){const t=TAU*i/48,u=TAU*(i+1)/48,q=r-w,ct=Math.cos(t),st=Math.sin(t),cu=Math.cos(u),su=Math.sin(u);
  this.v(x+r*ct,y,z+r*st,c,a);this.v(x+r*cu,y,z+r*su,c,a);this.v(x+q*cu,y,z+q*su,c,a*inner);this.v(x+r*ct,y,z+r*st,c,a);this.v(x+q*cu,y,z+q*su,c,a*inner);this.v(x+q*ct,y,z+q*st,c,a*inner);}}
 // Upright shapes face down the lane towards the player.
 hoop(x,y,z,r,w,c,a){for(let i=0;i<32;i++){const t=TAU*i/32,u=TAU*(i+1)/32,q=r-w,ct=Math.cos(t),st=Math.sin(t),cu=Math.cos(u),su=Math.sin(u);
  this.v(x+r*ct,y+r*st,z,c,a);this.v(x+r*cu,y+r*su,z,c,a);this.v(x+q*cu,y+q*su,z,c,a);this.v(x+r*ct,y+r*st,z,c,a);this.v(x+q*cu,y+q*su,z,c,a);this.v(x+q*ct,y+q*st,z,c,a);}}
 coin(x,y,z,r,c){for(let i=0;i<24;i++){const t=TAU*i/24,u=TAU*(i+1)/24;this.v(x,y,z,c,1);this.v(x+r*Math.cos(t),y+r*Math.sin(t),z,c,1);this.v(x+r*Math.cos(u),y+r*Math.sin(u),z,c,1);}}
 plate(x,y,z,w,h,c,a){w/=2;h/=2;this.v(x-w,y-h,z,c,a);this.v(x-w,y+h,z,c,a);this.v(x+w,y+h,z,c,a);this.v(x-w,y-h,z,c,a);this.v(x+w,y+h,z,c,a);this.v(x+w,y-h,z,c,a);}
 // Chunky > or < leaning back like a road sign, so it reads from a sofa.
 chevron(x,y,z,dir,h,c,a,grow=0){
  const w=h*.42,t=h*.62,U=(u,v)=>this.v(x+dir*u,y+v*.80,z+v*.60,c,a);
  for(const s of FX.sides){const top=s*(h+grow),x1=-w-grow,x2=-w+t+grow*1.5,x3=w+t*.5+grow*1.9,x4=w-t*.5-grow*1.1;
   U(x1,top);U(x2,top);U(x3,0);U(x1,top);U(x3,0);U(x4,0);}
 }
 tri(x1,z1,x2,z2,x3,z3,y,c,a){this.v(x1,y,z1,c,a);this.v(x2,y,z2,c,a);this.v(x3,y,z3,c,a)}
 star(x,y,z,r,c,a){for(let i=0;i<4;i++){const t=TAU*i/4,ct=Math.cos(t),st=Math.sin(t),k=r*.16;
  this.v(x+ct*r,y+st*r,z,c,a);this.v(x-st*k,y+ct*k,z,c,a);this.v(x+st*k,y-ct*k,z,c,a);}}
}
FX.whole=[[-1,1]];FX.halves=[[-1,0],[0,1]];FX.sides=[-1,1];FX.shade=rgb('#1c1512');
// The guide line follows the path in short steps, so it can fade, flow and fold off a rail.
function pathBand(fx,path,from,to,near,far,y,c,a,b,e=1){
 const p=path.points,span=Math.max(.01,to-from);
 for(let i=1;i<p.length;i++){
  const z1=Math.max(from,p[i-1][1]),z2=Math.min(to,p[i][1]);if(z2<=z1)continue;
  const steps=Math.max(1,Math.ceil((z2-z1)/2.4));
  for(let k=0;k<steps;k++){const u=z1+(z2-z1)*k/steps,v=z1+(z2-z1)*(k+1)/steps,f=(u-from)/span,g=(v-from)/span;
   fx.band(pathAt(path,u+1e-7),u*SZ,pathAt(path,v),v*SZ,near+(far-near)*f,near+(far-near)*g,y,c,a+(b-a)*f,a+(b-a)*g,e);}
 }
}
// Forward-pointing arrow tick lying on the line, used for flow and the main arrowhead.
function laneArrow(fx,path,z,w,len,y,c,a,notch=.45){
 const x=pathAt(path,z),t=(pathAt(path,z+.05)-pathAt(path,z-.05))/(.1*SZ),l=Math.hypot(t,1),dx=t/l,dz=1/l,zz=z*SZ,h=w/2;
 const tx=x+dx*len,tz=zz+dz*len,bx=x+dx*len*notch,bz=zz+dz*len*notch;
 fx.tri(x-dz*h,zz+dx*h,tx,tz,bx,bz,y,c,a);fx.tri(x+dz*h,zz-dx*h,tx,tz,bx,bz,y,c,a);
}
const LINE_START=.24;
function guideMesh(floor,air,g){
 const {stage,path,t,still,bumpers,position:x,fullRack}=g,warn=stage==='aim'&&path.gutter;
 const c=warn?AMBER:GREEN,hot=warn?AMBER_HOT:GREEN_HOT,ink=warn?AMBER_INK:GREEN_INK,beat=still?.5:.5+.5*Math.sin(t*4.4);
 const end=path.points[path.points.length-1][1],deck=AIM_Z*SZ-.10;
 floor.disc(x,.0055,0,.30,.21,c,.42+.18*beat);
 if(stage==='move'){
  // A soft runway straight ahead: "the ball will go from here".
  pathBand(floor,path,LINE_START,AIM_Z,.34,.30,.005,WHITE,.30,.22,0);
  pathBand(floor,path,LINE_START,AIM_Z,.235,.20,.006,GREEN,.62,.26,.45);
  const flow=still?0:t*1.1%1.5;
  for(let z=.55+flow,i=0;z<11;z+=1.5,i++)laneArrow(floor,path,z,.17,.20,.0075,GREEN_HOT,.85*smooth(z,.4,1)*(1-smooth(z,6,11)));
  for(const s of FX.sides){
   const room=smooth(RAIL_X-s*x,.004,.10);if(room<=0)continue;
   for(let i=0;i<2;i++){
    const wave=still?.8:.5+.5*Math.sin(t*4.4-i*1.15),h=(i?.088:.112)*(1+.10*wave),px=x+s*(.235+i*.165+.022*wave),a=room*(i?.55+.45*wave:1);
    air.chevron(px,.125,-.06,s,h,GREEN_INK,a*.92,.017);air.chevron(px,.125,-.063,s,h,GREEN,a);
   }
  }
  return;
 }
 const locked=stage==='roll',near=locked?.125:.105,far=locked?.12:.085;
 if(locked)pathBand(floor,path,LINE_START,end,.50+.10*beat,.42,.005,GREEN,.62,.42,0);
 else pathBand(floor,path,LINE_START,end,.26,.24,.005,ink,.40,.30,0);
 pathBand(floor,path,LINE_START,end,near+.042,far+.045,.006,ink,.86,.62);
 pathBand(floor,path,LINE_START,end,near,far,.007,c,1,.94);
 if(locked){
  pathBand(floor,path,LINE_START,end,near*.40,far*.45,.008,GREEN_HOT,.75+.2*beat,.7);
  // Light runs along the groove to the pins: "roll it down here".
  if(!still)for(let i=0;i<4;i++){
   const u=((t*.42+i/4)%1)*(end+2)-1,from=clamp(u-1.7,LINE_START,end),to=clamp(u,LINE_START,end);if(to-from<.05)continue;
   const tail=u-.9;
   pathBand(floor,path,from,to,.02,near*.8,.009,WHITE,0,1);if(u<end-.6)laneArrow(floor,path,to-.02,near*1.9,.34,.0092,WHITE,1,.12);
   if(tail>from)pathBand(floor,path,from,tail,.3,.6,.0085,GREEN_HOT,0,.5,0);if(to>Math.max(from,tail))pathBand(floor,path,Math.max(from,tail),clamp(u+.9,0,end),.6,.3,.0085,GREEN_HOT,.5,0,0);
  }
 }else{
  const flow=still?0:t*1.6%1.3,head=Math.min(1.9,Math.max(.5,end-1.6));
  for(let z=.5+flow;z<end-.5;z+=1.3)if(z<head-.3||z>head+1.5)laneArrow(floor,path,z,.085,.24,.008,hot,.95*(1-smooth(z,7,13)));
  laneArrow(floor,path,head-.07,.45,1.06,.0090,ink,.95,.10);laneArrow(floor,path,head,.35,.86,.0095,c,1,.10);laneArrow(floor,path,head+.16,.15,.42,.0098,hot,.8,.10);
 }
 // Amber shows where the ball would drop: down the gutter from the crossing point.
 if(path.gutter){
  const side=Math.sign(path.x),from=end*SZ;
  floor.band(side*.602,from,side*.602,DECK,.09,.09,.006,c,.75,.35);
  if(warn){const s=(.075+.013*from)*(1+.08*beat),y=s*1.25+.03,sx=side*.602,z=from-.02;
   air.coin(sx,y,z,s*1.18,AMBER_INK);air.coin(sx,y,z-.004,s,AMBER);air.plate(sx,y+s*.20,z-.008,s*.27,s*.80,AMBER_INK,1);air.plate(sx,y-s*.48,z-.008,s*.27,s*.25,AMBER_INK,1);}
  return;
 }
 for(const [bx,bz] of path.bounces){const s=Math.sign(bx),r=.15+.03*beat;floor.disc(bx+s*.06,.0085,bz*SZ,r*1.6,r*2.2,c,.65);air.disc(bx+s*.10,.150,bz*SZ,r*.55,r*1.3,WHITE,.55);}
 // Upright target ring: a flat one is only a sliver from the approach. It grows
 // a second ring when the line meets the strike pocket of a full rack.
 const pocket=fullRack&&Math.abs(Math.abs(path.x)-.064)<.016,r=.225+(still?0:.018*beat),y=.215;
 air.hoop(path.x,y,deck,r+.018,.078,ink,.9);air.hoop(path.x,y,deck-.004,r,.042,c,1);
 if(pocket||locked)air.hoop(path.x,y,deck-.006,r+.066,.024,pocket?WHITE:c,.55+.4*beat);
}
// Inflatable gutter bumpers: pinched tubes that swell out of the centre lane's gutters.
const railColors={club:['#19b9a5','#ffe3ab'],neon:['#e23fd4','#46d7ff'],alpine:['#ee7b32','#fff0cf']};
for(const k in railColors)railColors[k]=railColors[k].map(rgb);
const RAIL_FROM=-1.0,RAIL_SEGMENTS=18,RAIL_ARC=[-.13,.03,.18,.31,.375,.395,.475,.495,.66,.84,1.13],RAIL_TO=DECK-.16;
function bumperMesh(fx,theme,rise,hit,still){
 fx.reset();if(rise<=0)return;
 const up=rise>=1?1:1+2.2*Math.pow(rise-1,3)+1.2*Math.pow(rise-1,2),len=(RAIL_TO-RAIL_FROM)/RAIL_SEGMENTS,RINGS=6,SIDES=RAIL_ARC.length-1,colors=railColors[theme]||railColors.club;
 const age=hit?Number(hit.age)||0:9,k=age>=0&&age<.35?Math.pow(1-age/.35,1.3):0,hz=hit?(Number(hit.z)||0)*SZ:0,press=still?0:k*Math.cos(age*17);
 const point=(side,seg,ring,j)=>{
  const u=ring/RINGS,z=RAIL_FROM+(seg+u)*len,puff=.62+.38*Math.pow(Math.sin(Math.PI*u),.55),d=(z-hz)/.62;
  const near=k&&Math.sign(hit.side||1)===side?Math.exp(-d*d):0,q=near*press*1.35,a=Math.PI*RAIL_ARC[j],ct=Math.cos(a),st=Math.sin(a);
  const slope=(u<.5?-1:1)*Math.pow(Math.abs(u*2-1),5)*.8;
  const gloss=j===5||j===6?.78*smooth(puff,.7,.95):0;
  // j runs from the lane-facing side over the top to the outside.
  fx.v(side*(.606+q*.034-ct*.067*puff*(1-.34*q)),.030+st*.104*puff*(1+.30*q)-(1-up)*.20,z,colors[seg%2],1,2,-side*ct*.96,st,slope,Math.min(.9,gloss+near*k*.85));
 };
 for(const side of FX.sides)for(let s=0;s<RAIL_SEGMENTS;s++)for(let r=0;r<RINGS;r++)for(let j=0;j<SIDES;j++){
  point(side,s,r,j);point(side,s,r+1,j);point(side,s,r+1,j+1);point(side,s,r,j);point(side,s,r+1,j+1);point(side,s,r,j+1);
 }
}
// Celebration pieces are a fixed seeded table; positions come only from the age.
const PARTY_MAX=160,PARTY_LIFE=1.9,party=[];
{const r=seeded(9041),paint=['#ffd23f','#ff5d8f','#3ed9ff','#bafb45','#ff8b3d','#b98bff','#ffffff'].map(rgb);
 for(let i=0;i<PARTY_MAX;i++){const cannon=i%3-1,a=cannon*-.55+(r()-.5)*1.5;
  party.push({x:cannon*.62,vx:Math.sin(a)*(1.7+r()*2.2),vy:1.5+r()*2.4,vz:-.25-r()*1.9,delay:r()*.10+(i%4===3?.22:0),size:.030+r()*.030,turn:5+r()*9,phase:r()*TAU,sway:r()*TAU,color:paint[(i*5+(i/7|0)*3)%paint.length]});}}
const partyCount=kind=>kind==='strike'?PARTY_MAX:kind==='spare'?72:kind==='nice'?16:0;
function celebrationMesh(floor,air,glow,p,celebrate,still){
 const kind=celebrate.kind,count=partyCount(kind),age=Math.max(0,Number(celebrate.age)||0);if(!count)return;
 const big=kind==='strike',power=big?1:kind==='spare'?.72:.5,z0=DECK+.24,gold=rgb(p.light),accent=rgb(p.accent);
 if(still){glow.disc(0,.012,z0,1.5*power+.3,1.1*power+.2,gold,.55*power+.15);if(kind!=='nice')floor.ring(0,.013,z0,.95*power,.045,GREEN,.8);return;}
 if(age>PARTY_LIFE)return;
 const out=1-smooth(age,1.35,PARTY_LIFE);
 glow.disc(0,.012,z0,1.9*power,1.4*power,gold,.8*power*Math.exp(-age*1.9));
 if(kind!=='nice')for(let i=0;i<(big?2:1);i++){
  const q=(age-i*.16)/.85;if(q<=0||q>=1)continue;const ease=1-Math.pow(1-q,2.4),r=.2+(big?2.3:1.35)*ease;
  air.ring(0,.10,z0,r,(.30-.14*q)*power,i?WHITE:accent,(1-q)*.95,.0);air.ring(0,.105,z0,r,.045,WHITE,(1-q));
 }
 if(big){
  // Two follow-spots cross the deck and swing away again.
  const on=smooth(age,0,.12)*out;
  for(const s of FX.sides){const top=s*1.75,x=s*Math.cos(age*3.3)*1.25,w=.34;
   for(const k of FX.sides){glow.v(top,3.1,z0-.75,gold,.50*on);glow.v(x,.02,z0-.28,gold,.30*on);glow.v(x+k*w,.02,z0-.28,gold,0);}
   glow.disc(x,.014,z0-.28,w*1.15,w*.8,gold,.75*on);}
 }
 for(let i=0;i<count;i++){
  const c=party[i],t=age-c.delay;if(t<=0)continue;
  if(kind==='nice'){const life=1.15,q=t/life;if(q>=1)continue;const a=c.phase,r=.35+.65*(i%5)/5;air.star(Math.cos(a)*r*.95,.24+Math.abs(Math.sin(a))*r*.8+q*.25,z0-.5,(.055+c.size)*Math.sin(Math.PI*q),i%2?WHITE:gold,1);continue;}
  const drag=1-Math.exp(-t*1.55),x=c.x+c.vx*power*drag/1.55+Math.sin(t*3.1+c.sway)*.045,y=.14+c.vy*power*drag-.73*t*t,z=z0+c.vz*power*drag*.9;
  if(y<.015)continue;
  const spin=c.phase+t*c.turn,ca=Math.cos(spin),sa=Math.sin(spin),w=c.size*(big?1:.92),h=w*1.5*Math.max(.20,Math.abs(Math.cos(spin*.73))),lift=.35*Math.abs(Math.sin(spin*.73));
  const ax=ca*w,ay=sa*w,bx=-sa*h,by=ca*h;
  air.v(x-ax-bx,y-ay-by,z,c.color,out,4,0,1,0,lift);air.v(x+ax-bx,y+ay-by,z,c.color,out,4,0,1,0,lift);air.v(x+ax+bx,y+ay+by,z,c.color,out,4,0,1,0,lift);
  air.v(x-ax-bx,y-ay-by,z,c.color,out,4,0,1,0,lift);air.v(x+ax+bx,y+ay+by,z,c.color,out,4,0,1,0,lift);air.v(x-ax+bx,y-ay+by,z,c.color,out,4,0,1,0,lift);
 }
}
// True path of the current delivery, sampled from the ball itself.
const TRAIL_INK=rgb('#3d1c0a'),TRAIL_MAX=180,TRAIL_STEP=.12,TRAIL_REACH=8.5;
class Trail{
 constructor(){this.x=new Float32Array(TRAIL_MAX);this.z=new Float32Array(TRAIL_MAX);this.s=new Float32Array(TRAIL_MAX);this.clear()}
 clear(){this.n=0;this.age=0}
 add(x,z,s){
  const n=this.n;if(n>1&&z-this.z[n-2]<TRAIL_STEP){this.x[n-1]=x;this.z[n-1]=z;this.s[n-1]=s;return}
  if(n===TRAIL_MAX){this.x.copyWithin(0,1);this.z.copyWithin(0,1);this.s.copyWithin(0,1);this.n--}
  this.x[this.n]=x;this.z[this.n]=z;this.s[this.n++]=s;
 }
 get opacity(){return 1-smooth(this.age,1.2,2.6)}
 color(i,out){const k=1-smooth(this.s[i],.35,.88);const from=k<.5?GREEN:SUN,to=k<.5?SUN:ORANGE,q=(k*2)%1||(k===1?1:0);for(let j=0;j<3;j++)out[j]=from[j]+(to[j]-from[j])*q;return out}
 fade(i){return clamp(1-(this.z[this.n-1]-this.z[i])/TRAIL_REACH,0,1)}
 mesh(fx){
  const o=this.opacity;if(this.n<2||o<=0)return;const c=Trail.tint;
  for(let layer=0;layer<4;layer++)for(let i=1;i<this.n;i++){
   const b=this.fade(i);if(b<=0)continue;const a=this.fade(i-1),z1=this.z[i-1]*SZ,z2=this.z[i]*SZ;if(z2>DECK+1.05)break;
   this.color(i,c);
   if(layer===0)fx.band(this.x[i-1],z1,this.x[i],z2,.20+.24*a,.20+.24*b,.0100,c,.60*a*o,.60*b*o,0);
   else if(layer===1)fx.band(this.x[i-1],z1,this.x[i],z2,.08+.12*a,.08+.12*b,.0103,TRAIL_INK,.42*a*o,.42*b*o);
   else if(layer===2)fx.band(this.x[i-1],z1,this.x[i],z2,.05+.11*a,.05+.11*b,.0106,c,.95*a*o,.95*b*o);
   else fx.band(this.x[i-1],z1,this.x[i],z2,.05*a,.05*b,.0112,WHITE,.8*a*a*o,.8*b*b*o);
  }
 }
}
Trail.tint=[0,0,0];
class BallZBowlingScene{
 constructor(canvas){
  this.canvas=canvas;this.theme='club';this.palette=themes.club;this.follow=0;this.lastZ=0;this.spin=0;this.dead=false;this.idleKey=null;this.idleAt=0;
  this.clock=0;this.rise=0;this.line=null;this.push=0;this.dolly=0;this.shake=null;this.standing=null;this.trail=new Trail();
  try{
   const gl=this.gl=canvas.getContext('webgl',{alpha:false,antialias:true,powerPreference:'high-performance',depth:true});
   if(!gl)throw new Error('WebGL unavailable');
   this.initGL();
   canvas.addEventListener('webglcontextlost',e=>{e.preventDefault();this.dead=true;});
   canvas.addEventListener('webglcontextrestored',()=>{try{this.initGL();this.dead=false}catch(e){this.error=e;this.dead=true}});
  }catch(e){this.gl=null;this.ctx=canvas.getContext('2d');this.error=e}
 }
 initGL(){
   const gl=this.gl;
   this.idleKey=null;this.pr=matrix(gl);gl.useProgram(this.pr);
   this.attrs=['aP','aN','aC','aM','aA'].map(n=>gl.getAttribLocation(this.pr,n));
   this.uni={};this.skin=null;for(const k of ['uVP','uEye','uLight','uFog','uGlow','uAccent','uVenue','uVista','uVistaOn','uBX','uBY','uBZ','uSkinA','uSkinN'])this.uni[k]=gl.getUniformLocation(this.pr,k);
   this.staticBuf=gl.createBuffer();this.liveBuf=gl.createBuffer();this.pinBuf=gl.createBuffer();this.reflectBuf=gl.createBuffer();
   this.pinKey=this.reflectKey=this.railKey=null;this.pinCount=this.reflectCount=this.railCount=0;
   this.floorFX=this.floorFX||new FX(9000);this.airFX=this.airFX||new FX(4200);this.glowFX=this.glowFX||new FX(400);this.railFX=this.railFX||new FX(2*RAIL_SEGMENTS*6*(RAIL_ARC.length-1)*6);
   for(const f of [this.floorFX,this.airFX,this.glowFX,this.railFX])f.buffer=null;
   gl.enable(gl.DEPTH_TEST);gl.depthFunc(gl.LEQUAL);gl.disable(gl.CULL_FACE);
   gl.enable(gl.BLEND);gl.blendFunc(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA);this.rebuild();
   this.vistaReady=false;
   this.vista=gl.createTexture();gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,this.vista);
   gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);
   gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
   gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,1,1,0,gl.RGBA,gl.UNSIGNED_BYTE,new Uint8Array([153,188,205,255]));
   if(SCRIPT_URL&&typeof Image!=='undefined'){
    const image=new Image(),texture=this.vista;
    image.onload=()=>{if(this.vista!==texture)return;try{gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,texture);gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL,true);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,image);gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL,false);this.vistaReady=true}catch{}};
    image.src=new URL('../golf-textures/forest.webp',SCRIPT_URL).href;
   }
 }
 setTheme(name){if(!themes[name])name='club';if(name===this.theme)return;this.theme=name;this.palette=themes[name];if(this.gl)this.rebuild()}
 rebuild(){const gl=this.gl,m=sceneMesh(this.palette,this.theme);gl.bindBuffer(gl.ARRAY_BUFFER,this.staticBuf);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(m.a),gl.STATIC_DRAW);this.staticCount=m.a.length/11}
 bind(buffer){const gl=this.gl;gl.bindBuffer(gl.ARRAY_BUFFER,buffer);let offset=0;for(let i=0;i<5;i++){const a=this.attrs[i],n=i<3?3:1;if(a>=0){gl.enableVertexAttribArray(a);gl.vertexAttribPointer(a,n,gl.FLOAT,false,44,offset)}offset+=n*4;}}
 draw(m){if(!m.a.length)return;const gl=this.gl;this.bind(this.liveBuf);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(m.a),gl.DYNAMIC_DRAW);gl.drawArrays(gl.TRIANGLES,0,m.a.length/11)}
 // Upload once, then redraw from the GPU until the matching key changes.
 store(buffer,a){const gl=this.gl;gl.bindBuffer(gl.ARRAY_BUFFER,buffer);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(a),gl.DYNAMIC_DRAW);return a.length/11}
 drawStored(buffer,count){if(!count)return;const gl=this.gl;this.bind(buffer);gl.drawArrays(gl.TRIANGLES,0,count)}
 upload(fx){const gl=this.gl;if(!fx.buffer){fx.buffer=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,fx.buffer);gl.bufferData(gl.ARRAY_BUFFER,fx.data.byteLength,gl.DYNAMIC_DRAW)}else gl.bindBuffer(gl.ARRAY_BUFFER,fx.buffer);if(fx.n)gl.bufferSubData(gl.ARRAY_BUFFER,0,fx.data.subarray(0,fx.n*11))}
 drawFX(fx){if(!fx.n)return;this.upload(fx);this.drawStored(fx.buffer,fx.n)}
 resize(){const c=this.canvas,w=c.clientWidth||c.width||960,h=c.clientHeight||c.height||540,d=Math.min(root.devicePixelRatio||1,1.6);
  const cap=Math.min(d,1600/w,1080/h);const pw=Math.max(1,Math.round(w*cap)),ph=Math.max(1,Math.round(h*cap));
  if(c.width!==pw||c.height!==ph){c.width=pw;c.height=ph}
  return c.width/c.height;
 }
 // Pointer coordinates normalized to the game canvas, not the entire page.
 // First intersect the visible lane. A tap on the pin body/sky near the horizon
 // projects to the head-pin depth instead. This is independent of aspect ratio.
 aimFromViewport(u,v,position=0){
  if(!this.camera||!Number.isFinite(u)||!Number.isFinite(v))return null;
  const {eye,target,fov,aspect}=this.camera,forward=norm(sub(target,eye)),right=norm(cross(V(0,1,0),forward)),up=norm(cross(forward,right));
  const tan=Math.tan(fov*.5),ray=add(forward,add(scale(right,(u*2-1)*tan*aspect),scale(up,(1-v*2)*tan)));
  let t=ray[1]<-.0001?-eye[1]/ray[1]:Infinity;
  const deckT=ray[2]>.001?(DECK-eye[2])/ray[2]:Infinity;
  if(!Number.isFinite(t)||t>deckT)t=deckT;
  if(!Number.isFinite(t)||t<=0)return null;
  const hit=add(eye,scale(ray,t)),z=hit[2]/SZ;
  if(z<.32)return null;
  return clamp(Math.atan2(hit[0]-position,z),-.10,.10);
 }
 render(state={}){
  if(this.dead)return;
  const p=this.palette,ball=state.ball||{},pins=state.pins||[],a=Number(state.aim)||0,x=Number(state.position)||0,z=Number(ball.z)||0,dt=clamp(Number(state.dt)||1/60,.001,.1);
  // A caller with its own ball (2-Ball Bowling) passes that ball's axis.
  const live=Object.prototype.hasOwnProperty.call(state,'liveAxis')?state.liveAxis:root.BallZLivingBall?.liveAxis?.();
  const phase=String(state.phase||''),reduced=state.reduced===true,bumpers=state.bumpers===true,stage=STAGES[state.stage]&&phase==='aim'?state.stage:'aim';
  const party=state.celebrate&&partyCount(state.celebrate.kind)?state.celebrate:null,hit=state.bumperHit&&Number(state.bumperHit.age)<.35?state.bumperHit:null;
  const tick=/pause/i.test(phase)?0:dt,shot=z>.045||/rolling|rollout|shot|settling|celebrat|result/i.test(phase);
  this.clock=(this.clock+tick)%3600;
  const rising=this.rise!==(bumpers?1:0);
  if(rising)this.rise=reduced?(bumpers?1:0):clamp(this.rise+(bumpers?dt/.5:-dt/.35),0,1);
  // Avoid rebuilding moving-object meshes on every idle animation frame. Aim
  // changes, rack, resize, panorama loads and context restoration invalidate it.
  // Guides alone repaint at about 30 fps from meshes already on the GPU; moving
  // bumpers and celebrations always draw. A periodic refresh also supports
  // browser compositor/visibility changes.
  if(phase==='aim'&&Math.abs(z)<.001){
   const now=typeof performance!=='undefined'?performance.now():Date.now();
   const key=[live?.map(n=>Math.round(n*500)).join(","),this.theme,this.vistaReady,this.canvas.clientWidth,this.canvas.clientHeight,root.devicePixelRatio,Math.round(a*10000),x,pins.map(v=>v.standing!==false&&v.visible!==false?1:0).join(''),stage,bumpers,reduced,party?party.kind:''].join('|');
   const busy=rising||hit||(party&&!reduced&&Number(party.age)<=PARTY_LIFE+.1);
   if(!busy&&key===this.idleKey&&now-this.idleAt<(reduced?250:this.gl?30:64))return;
   this.idleKey=key;this.idleAt=now;
  }else this.idleKey=null;
  const upright=pins.reduce((n,v)=>n+(v.standing!==false&&v.visible!==false?1:0),0);
  // Every delivery starts clean: no trail, shake or camera move carries over.
  if(z<this.lastZ-.8||!shot){this.follow=0;this.spin=0;this.push=0;this.dolly=0;this.shake=null;this.standing=upright;this.trail.clear()}
  if(shot){this.spin+=(z-this.lastZ)/Math.max(.07,Number(ball.radius)||.109);let target=clamp(z*SZ-2.1,0,DECK-3.25);if(/celebrat|result/i.test(phase)&&z>12)target=DECK-3.25;this.follow+=(target-this.follow)*(1-Math.exp(-tick*6.7));
   if(this.standing===null)this.standing=upright;
   if(this.shake===null&&upright<this.standing)this.shake=0;else if(this.shake!==null)this.shake+=tick;
   this.push+=((reduced?0:smooth(z,11,17.6))-this.push)*(1-Math.exp(-tick*4));
   this.dolly+=((!reduced&&party?.kind==='strike'?1:0)-this.dolly)*(1-Math.exp(-tick*1.25));
   if(ball.visible!==false&&z>.02&&z<19.6)this.trail.add(Number(ball.x)||0,z,Number.isFinite(state.straight)?clamp(state.straight,0,1):1);
   if(ball.visible===false||/celebrat|result/i.test(phase))this.trail.age+=tick;
  }
  const guides=!shot&&!/pause|menu|summary|finish/i.test(phase);
  if(guides){
   const from=Number.isFinite(state.position)?state.position:Number.isFinite(ball.x)?ball.x:x,to=stage==='move'?0:a,l=this.line;
   if(!l||l.from!==from||l.to!==to||l.bumpers!==bumpers)this.line={from,to,bumpers,path:aimPath(from,to,bumpers)};
  }
  const angle=Number.isFinite(ball.spin)&&shot?ball.spin:this.spin;
  const fallback=V(.91,.4146082488*Math.cos(angle),-.4146082488*Math.sin(angle));
  if(root.document?.body?.dataset.bzBallPower!=="live")this.lastLiveAxis=null;
  this.ballAxis=live||this.lastLiveAxis||fallback;
  if(live)this.lastLiveAxis=live;
  this.lastZ=z;let aspect=this.resize();
  if(!this.gl){if(this.ctx)this.render2D(state,shot);return}
  const gl=this.gl,w=this.canvas.width,h=this.canvas.height,eye=V(shot?clamp((Number(ball.x)||0)*.32,-.23,.23):x*.35,.78+Math.min(1,this.follow/10)*.12,this.follow-2.1);
  const target=V(shot?0:x*.10,.18,Math.max(this.follow+2.8,3.8)),fov=(aspect<.9?.85:.70)*(1-.13*this.push);
  if(shot&&!reduced){
   const e=this.dolly;eye[2]+=e*.85;eye[1]+=e*.16;target[1]+=e*.14;
   if(this.shake!==null&&this.shake<.4){const k=.026*Math.exp(-this.shake*9),q=this.shake*TAU;eye[0]+=k*Math.sin(q*11);eye[1]+=k*Math.cos(q*13+.4);target[1]+=k*.6*Math.sin(q*9)}
  }
  this.camera={eye,target,fov,aspect};
  gl.viewport(0,0,w,h);gl.clearColor(...rgb(p.sky),1);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);gl.useProgram(this.pr);
  gl.uniformMatrix4fv(this.uni.uVP,false,mul(persp(fov,aspect,.05,80),lookAt(eye,target)));gl.uniform3fv(this.uni.uEye,eye);
  gl.uniform3fv(this.uni.uLight,this.theme==='alpine'?V(-.4,1,-.22):V(-.35,.95,-.43));gl.uniform3fv(this.uni.uFog,rgb(p.fog));gl.uniform3fv(this.uni.uGlow,rgb(p.light));gl.uniform3fv(this.uni.uAccent,rgb(p.accent));gl.uniform1f(this.uni.uVenue,this.theme==='alpine'?2:this.theme==='neon'?1:0);gl.uniform1f(this.uni.uVistaOn,this.vistaReady?1:0);gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,this.vista);gl.uniform1i(this.uni.uVista,0);
  this.bind(this.staticBuf);gl.drawArrays(gl.TRIANGLES,0,this.staticCount);
  const shadows=new Mesh(),balls=new Mesh(),floor=this.floorFX,air=this.airFX,glow=this.glowFX;floor.reset();air.reset();glow.reset();
  let pinKey='';
  for(const pinData of pins){if(pinData.visible===false)continue;
   const px=Number(pinData.x)||0,pz=(Number(pinData.z)||18.29)*SZ,fall=Number.isFinite(pinData.fall)?pinData.fall:pinData.standing===false?1:0,fa=Number(pinData.fallAngle)||0;
   for(let k=0;k<4;k++)shadows.disc(px+Math.sin(fa)*fall*.095,.013+k*.0001,pz+fall*.091*Math.cos(fa)*SZ,.072+k*.025+fall*.10,.052+k*.018+fall*.075,'#171911',4,.18-k*.036);
   pinKey+=px+','+pz+','+fall+','+fa+','+(Number(pinData.tumble)||0)+';';
  }
  if(pinKey!==this.pinKey){
   const m=new Mesh();
   for(const pinData of pins){if(pinData.visible===false)continue;
    const fall=Number.isFinite(pinData.fall)?pinData.fall:pinData.standing===false?1:0,rock=fall>0&&fall<1?Math.sin(fall*Math.PI)*.009:0;
    pin(m,p,V(Number(pinData.x)||0,fall*.056+.002+rock,(Number(pinData.z)||18.29)*SZ),fall,Number(pinData.fallAngle)||0,Number(pinData.tumble)||0);
   }
   this.pinKey=pinKey;this.pinMesh=m;this.pinCount=this.store(this.pinBuf,m.a);
  }
  const bx=!shot&&Number.isFinite(state.position)?state.position:Number.isFinite(ball.x)?ball.x:x,showBall=ball.visible!==false||guides;
  if(showBall){const bz=z*SZ,r=Number(ball.radius)||.109;
   for(let k=0;k<4;k++)shadows.disc(bx,.0132+k*.0001,bz+.018,r*(1.04+k*.20),r*(.69+k*.16),'#11202a',4,.16-k*.025);
   const skin=this.bindSkin();
   if(skin){const a=this.ballAxis;this.ballBasis=skin.basisFromAxis(V(a[0],a[1],-a[2]),this.ballBasis,V(0,.35,-1));
    gl.uniform3fv(this.uni.uBX,this.ballBasis[0]);gl.uniform3fv(this.uni.uBY,this.ballBasis[1]);gl.uniform3fv(this.uni.uBZ,this.ballBasis[2]);}
   sphere(balls,{...ball,x:bx,z},this.ballAxis,!!skin);
  }
  // Reflections depend on the eye and the objects, never on the animated guides.
  const reflectKey=pinKey+'|'+eye.join()+'|'+this.theme+'|'+(showBall?bx+','+z+','+this.ballAxis.join():'');
  if(reflectKey!==this.reflectKey){this.reflectKey=reflectKey;const m=reflectedMesh(this.pinMesh,eye,this.theme);for(const n of reflectedMesh(balls,eye,this.theme).a)m.a.push(n);this.reflectCount=this.store(this.reflectBuf,m.a);}
  const railKey=this.theme+'|'+this.rise+'|'+(hit?hit.side+','+hit.z+','+hit.age+','+reduced:'');
  if(railKey!==this.railKey){this.railKey=railKey;bumperMesh(this.railFX,this.theme,this.rise,hit,reduced);this.railCount=this.railFX.n;if(this.railCount)this.upload(this.railFX);}
  if(this.rise>0)for(const s of FX.sides)floor.band(s*.50,RAIL_FROM,s*.50,RAIL_TO,.12,.12,.004,FX.shade,.34*this.rise,.34*this.rise,0);
  if(guides)guideMesh(floor,air,{stage,path:this.line.path,t:this.clock,still:reduced,bumpers,position:bx,fullRack:upright===10});
  else if(shot&&this.line){
   // The locked green line stays put under the roll, so any curve away from it is visible.
   const o=1-smooth(z,15.5,18.2);
   if(o>0){pathBand(floor,this.line.path,LINE_START,this.line.path.points[this.line.path.points.length-1][1],.13,.12,.006,GREEN_INK,.42*o,.34*o);pathBand(floor,this.line.path,LINE_START,this.line.path.points[this.line.path.points.length-1][1],.085,.08,.007,GREEN,.72*o,.62*o);}
  }
  if(shot)this.trail.mesh(floor);
  if(hit){const k=Math.pow(1-clamp(Number(hit.age)||0,0,.35)/.35,1.4),s=Math.sign(hit.side||1);glow.disc(s*.50,.014,(Number(hit.z)||0)*SZ,.34,.62,WHITE,.75*k);}
  if(party)celebrationMesh(floor,air,glow,p,party,reduced);
  // Transparent floor art is drawn without depth writes; moving meshes stay opaque.
  gl.depthMask(false);this.drawStored(this.reflectBuf,this.reflectCount);this.drawFX(floor);this.draw(shadows);gl.depthMask(true);
  if(this.rise>0)this.drawStored(this.railFX.buffer,this.railCount);
  this.drawStored(this.pinBuf,this.pinCount);this.draw(balls);
  gl.depthMask(false);if(glow.n){gl.blendFunc(gl.SRC_ALPHA,gl.ONE);this.drawFX(glow);gl.blendFunc(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA)}
  this.drawFX(air);gl.depthMask(true);
 }
 // Upload the shared bowling skin once per GL context (texture units 6 and 7).
 bindSkin(){const api=root.BallZBallSkins,gl=this.gl;if(!api?.upload||!gl)return null;gl.useProgram(this.pr);
  try{if(!this.skin)this.skin=api.upload(gl,'bowl',[6,7]);}catch{this.skin=null}if(!this.skin)return null;
  gl.activeTexture(gl.TEXTURE6);gl.bindTexture(gl.TEXTURE_2D,this.skin.albedo);gl.activeTexture(gl.TEXTURE7);gl.bindTexture(gl.TEXTURE_2D,this.skin.normal);gl.activeTexture(gl.TEXTURE0);
  gl.uniform1i(this.uni.uSkinA,6);gl.uniform1i(this.uni.uSkinN,7);return api}
 render2D(state,shot){
  const ctx=this.ctx,w=this.canvas.width,h=this.canvas.height,p=this.palette,ball=state.ball||{},pins=state.pins||[];
  // A low-cost illustrated alley for systems without WebGL. Same existing
  // projection and pins/ball positions; only the scenery behind them changes.
  const cool=this.theme==='neon',lodge=this.theme==='alpine',horizon=h*.36;
  const room=ctx.createLinearGradient(0,0,0,h);room.addColorStop(0,cool?'#09172d':lodge?'#30241f':'#19242d');room.addColorStop(.40,cool?'#263e68':lodge?'#61472f':'#3a5058');room.addColorStop(1,'#111c24');ctx.fillStyle=room;ctx.fillRect(0,0,w,h);
  const ambient=ctx.createRadialGradient(w*.5,horizon,8,w*.5,horizon,w*.52);ambient.addColorStop(0,cool?'#5b79c988':lodge?'#edbb794f':'#d0aa7060');ambient.addColorStop(1,'#0000');ctx.fillStyle=ambient;ctx.fillRect(0,0,w,h*.72);
  // Suspended practicals run toward the pin deck. Three distinctly colored
  // lane surrounds are painted behind the original wood strip projection.
  for(let j=0;j<7;j++){const t=j/6,d=.18+.82*t*t,y=horizon-(h*.32)*d;ctx.fillStyle=cool?'#25345b':lodge?'#4f3629':'#33434a';ctx.fillRect(w*.5-w*.54*d,y,w*1.08*d,Math.max(2,h*.025*d));ctx.fillStyle=cool?'#7fc7ff':lodge?'#ffd5a1':'#ffeed3';ctx.fillRect(w*.5-w*.23*d,y,w*.46*d,Math.max(2,h*.009*d))}
  const deckY=horizon+h*.49/(1+19.5*.25);
  for(const side of [-1,1]){const x=w*.5+side*w*.17;ctx.fillStyle=cool?'#193053':lodge?'#60442d':'#455b62';ctx.fillRect(x-w*.072,deckY-h*.11,w*.144,h*.11);ctx.fillStyle=cool?'#72cfff':lodge?'#e8ba75':'#e7dfb2';ctx.fillRect(x-w*.068,deckY-h*.105,w*.136,Math.max(2,h*.008))}
  ctx.fillStyle='#0c1722';ctx.fillRect(w*.5-w*.06,deckY-h*.085,w*.12,h*.085);ctx.fillStyle=cool?'#8dceff':lodge?'#f1ca92':'#f5e8bb';ctx.fillRect(w*.5-w*.06,deckY-h*.085,w*.12,Math.max(3,h*.013));
  const depth=z=>1/(1+Math.max(0,z-this.follow/SZ)*.25),proj=(x,z,y=0)=>{const d=depth(z);return [w*.5+x*w*.32*d,horizon+(h*.49-y*h*.36)*d,d]};
  const polygon=(pts,c)=>{ctx.fillStyle=c;ctx.beginPath();pts.forEach((a,i)=>i?ctx.lineTo(...a):ctx.moveTo(...a));ctx.closePath();ctx.fill()};
  for(let lane=-1;lane<=1;lane++)for(let i=0;i<23;i++){const l=lane*1.56-.533+i/23*1.066,r=l+1.066/23;polygon([proj(l,0).slice(0,2),proj(r,0).slice(0,2),proj(r,19.5).slice(0,2),proj(l,19.5).slice(0,2)],i%3===0?p.board2:p.board)}
  const wash=ctx.createLinearGradient(0,horizon,0,h);wash.addColorStop(0,'#111e285c');wash.addColorStop(.5,'#0000');wash.addColorStop(1,'#2c19122f');
  for(let lane=-1;lane<=1;lane++){const l=lane*1.56-.533,r=l+1.066;polygon([proj(l,0).slice(0,2),proj(r,0).slice(0,2),proj(r,19.5).slice(0,2),proj(l,19.5).slice(0,2)],wash)}
  this.extras2D(state,shot,polygon,proj);
  for(const pinData of [...pins].sort((a,b)=>b.z-a.z)){if(pinData.visible===false)continue;const [x,y,d]=proj(pinData.x,pinData.z),s=h*.085*d;ctx.save();ctx.translate(x,y);ctx.rotate((pinData.fall||0)*Math.PI*.46);ctx.fillStyle='#f8f1dd';ctx.beginPath();ctx.moveTo(-s*.20,0);ctx.bezierCurveTo(-s*.37,-s*.46,-s*.08,-s*.62,-s*.1,-s*.82);ctx.bezierCurveTo(-s*.28,-s*1.11,s*.28,-s*1.11,s*.10,-s*.82);ctx.bezierCurveTo(s*.08,-s*.62,s*.37,-s*.46,s*.20,0);ctx.fill();ctx.fillStyle='#b53f3c';ctx.fillRect(-s*.12,-s*.72,s*.24,s*.105);ctx.restore()}
  if(ball.visible!==false||!shot){let [x,y,d]=proj(!shot&&Number.isFinite(state.position)?state.position:Number(ball.x)||0,Number(ball.z)||0),r=h*.045*d;ctx.fillStyle='#10182075';ctx.beginPath();ctx.ellipse(x,y,r*1.08,r*.27,0,0,Math.PI*2);ctx.fill();if(!root.BallZBallSkins?.drawAxis?.(ctx,x,y-r,r,this.ballAxis,'bowl','bowling'))root.BallZLivingBall.draw(ctx,x,y-r,r,this.ballAxis)}
 }
 // Flat versions of the bumpers, stage guides and trail for the fallback alley.
 extras2D(state,shot,polygon,proj){
  const ctx=this.ctx,css=(c,a=1)=>'rgba('+c.map(n=>Math.round(clamp(n,0,1)*255)).join()+','+a+')',at=(x,z,y)=>proj(x,z,y).slice(0,2);
  const strip=(x1,z1,x2,z2,w,c)=>polygon([at(x1-w/2,z1),at(x1+w/2,z1),at(x2+w/2,z2),at(x2-w/2,z2)],c);
  const start=Math.max(0,this.follow/SZ),beat=state.reduced===true?.5:.5+.5*Math.sin(this.clock*4.4);
  const line=(path,from,to,w,c)=>{const p=path.points;for(let i=1;i<p.length;i++){const a=Math.max(from,start,p[i-1][1]),b=Math.min(to,p[i][1]);
   for(let z=a;z<b;z+=2){const e=Math.min(b,z+2);strip(pathAt(path,z+1e-7),z,pathAt(path,e),e,w,c)}}};
  if(this.rise>0){const colors=railColors[this.theme]||railColors.club,h=.17*this.rise;
   for(const s of FX.sides)for(let i=12;i>=0;i--){const a=Math.max(start,i*1.4),b=(i+1)*1.4;if(b<=a)continue;const c=colors[i%2],hot=state.bumperHit&&state.bumperHit.side===s&&Number(state.bumperHit.age)<.35&&Math.abs(state.bumperHit.z-(a+b)/2)<1.2;
    polygon([at(s*.535,a),at(s*.555,a,h),at(s*.555,b,h),at(s*.535,b)],css(mix(c,'#000000',hot?0:.22)));
    polygon([at(s*.555,a,h),at(s*.67,a,h),at(s*.67,b,h),at(s*.555,b,h)],css(hot?WHITE:c));}}
  const path=this.line?.path;
  if(path&&!shot&&!/pause|menu|summary|finish/i.test(String(state.phase||''))){
   const stage=STAGES[state.stage]&&state.phase==='aim'?state.stage:'aim',warn=stage==='aim'&&path.gutter,c=warn?AMBER:GREEN,ink=warn?AMBER_INK:GREEN_INK,end=path.points[path.points.length-1][1],x=this.line.from;
   if(stage==='move'){
    line(path,.2,AIM_Z,.26,css(GREEN,.40));
    for(const s of FX.sides){if(RAIL_X-s*x<.02)continue;const [cx,cy,d]=proj(x+s*(.27+.02*beat),0,.12),q=this.canvas.height*.045*d;ctx.lineJoin=ctx.lineCap='round';
     for(const [w,color] of [[.95,GREEN_INK],[.55,GREEN]]){ctx.strokeStyle=css(color);ctx.lineWidth=q*w;ctx.beginPath();ctx.moveTo(cx-s*q*.45,cy-q);ctx.lineTo(cx+s*q*.45,cy);ctx.lineTo(cx-s*q*.45,cy+q);ctx.stroke()}}
   }else{
    if(stage==='roll')line(path,.2,end,.28+.05*beat,css(GREEN,.35));
    line(path,.2,end,.13,css(ink));line(path,.2,end,.085,css(c));
    if(stage==='aim'){const z=Math.min(2.6,end*.5),q=pathAt(path,z),t=pathAt(path,z+1.3);polygon([at(q-.17,z),at(t,z+1.3),at(q+.17,z)],css(ink));polygon([at(q-.125,z+.08),at(t,z+1.16),at(q+.125,z+.08)],css(c))}
    if(!path.gutter){const [cx,cy,d]=proj(path.x,AIM_Z,.10),r=this.canvas.height*.055*d*(1+.08*beat);for(const [w,color] of [[.62,ink],[.32,c]]){ctx.strokeStyle=css(color);ctx.lineWidth=Math.max(2,r*w);ctx.beginPath();ctx.arc(cx,cy,r,0,TAU);ctx.stroke()}}
   }
  }
  if(shot){
   if(path)line(path,.2,path.points[path.points.length-1][1],.07,css(GREEN,.5));
   const t=this.trail,o=t.opacity;if(o>0)for(let i=1;i<t.n;i++){const f=t.fade(i);if(f<=0||t.z[i]<=start)continue;strip(t.x[i-1],Math.max(start,t.z[i-1]),t.x[i],t.z[i],.05+.11*f,css(t.color(i,Trail.tint),.9*f*o))}
  }
 }
}
root.BallZBowlingScene=BallZBowlingScene;
if(typeof module!=='undefined')module.exports={BallZBowlingScene,sceneMesh,themes,aimPoint,aimPath,FX,guideMesh,bumperMesh,celebrationMesh,Trail,PARTY_MAX};
})(globalThis);

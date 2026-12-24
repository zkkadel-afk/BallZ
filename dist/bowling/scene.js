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
function aimMesh(m,p,x,a,fullRack){
 const hit=aimPoint(x,a),tan=Math.tan(a),pocket=fullRack&&!hit.gutter&&Math.abs(Math.abs(hit.x)-.064)<.016;
 const color=hit.gutter?'#ffc878':pocket?'#caff65':mix(p.accent,'#ffffff',.55);
 // Small, stationary pocket guides in front of a full rack. The moving
 // marker still shows the real projected direction, not a guaranteed strike.
 if(fullRack)for(const side of [-1,1]){
  const tx=side*.064,z=hit.z-.12;
  m.ring(tx,z,.005,.050,.013,'#ffca70',.80);
  m.disc(tx,.006,z,.022,.017,'#ffca70',4,.63);
 }

 for(let d=.29;d<hit.cross-.20;d+=d<5?.37:.65){
  const len=d<5?.15:.20,xx=x+d*tan,zz=d*SZ,xx2=x+(d+len)*tan,zz2=(d+len)*SZ;
  if(Math.abs(xx)>.52||Math.abs(xx2)>.53)break;
  m.line(V(xx,.009,zz),V(xx2,.009,zz2),d<5?.020:.016,color,4,d<5?.75:.39);
 }
 // Ring exactly at the projected initial direction's pin-deck landing point.
 // Once a roll carries the centre past the lane edge, the indicator becomes amber.
 m.ring(hit.x,hit.z,.014,.079,.014,color,1);
 m.ring(hit.x,hit.z,.013,.126,.012,color,.30);
 m.disc(hit.x,.0145,hit.z,.024,.020,color,4,.98);
 // A slim upright chevron makes the distant floor marker legible at TV distance,
 // without obstructing the pins or inserting a second HUD.
 const hz=hit.z-.09,yy=.145;
 m.quad(V(hit.x-.085,yy+.065,hz),V(hit.x-.069,yy+.078,hz),V(hit.x+.008,yy-.003,hz),V(hit.x-.008,yy-.008,hz),color,4,V(0,0,-1),.82);
 m.quad(V(hit.x+.085,yy+.065,hz),V(hit.x+.069,yy+.078,hz),V(hit.x-.008,yy-.003,hz),V(hit.x+.008,yy-.008,hz),color,4,V(0,0,-1),.82);
 m.disc(x,.008,0,.159,.125,color,4,.18);
}
class BallZBowlingScene{
 constructor(canvas){
  this.canvas=canvas;this.theme='club';this.palette=themes.club;this.follow=0;this.lastZ=0;this.spin=0;this.dead=false;this.idleKey=null;this.idleAt=0;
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
   this.staticBuf=gl.createBuffer();this.liveBuf=gl.createBuffer();gl.enable(gl.DEPTH_TEST);gl.depthFunc(gl.LEQUAL);gl.disable(gl.CULL_FACE);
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
  const live=root.BallZLivingBall?.liveAxis?.();
  // Avoid rebuilding moving-object meshes on every idle animation frame. Aim
  // changes, rack, resize, panorama loads and context restoration invalidate it.
  // A periodic refresh also supports browser compositor/visibility changes.
  if(state.phase==='aim'&&Math.abs(z)<.001){
   const now=typeof performance!=='undefined'?performance.now():Date.now();
   const key=[live?.map(n=>Math.round(n*500)).join(","),this.theme,this.vistaReady,this.canvas.clientWidth,this.canvas.clientHeight,root.devicePixelRatio,Math.round(a*10000),x,pins.map(v=>v.standing!==false&&v.visible!==false?1:0).join('')].join('|');
   if(key===this.idleKey&&now-this.idleAt<250)return;
   this.idleKey=key;this.idleAt=now;
  }else this.idleKey=null;
  const shot=z>.045||/rolling|rollout|shot|settling|celebrat|result/i.test(String(state.phase||''));
  if(z<this.lastZ-.8||!shot){this.follow=0;this.spin=0}
  if(shot){this.spin+=(z-this.lastZ)/Math.max(.07,Number(ball.radius)||.109);let target=clamp(z*SZ-2.1,0,DECK-3.25);if(/celebrat|result/i.test(state.phase||'')&&z>12)target=DECK-3.25;this.follow+=(target-this.follow)*(1-Math.exp(-dt*6.7))}
  const angle=Number.isFinite(ball.spin)&&shot?ball.spin:this.spin;
  const fallback=V(.91,.4146082488*Math.cos(angle),-.4146082488*Math.sin(angle));
  if(root.document?.body?.dataset.bzBallPower!=="live")this.lastLiveAxis=null;
  this.ballAxis=live||this.lastLiveAxis||fallback;
  if(live)this.lastLiveAxis=live;
  this.lastZ=z;let aspect=this.resize();
  if(!this.gl){if(this.ctx)this.render2D(state,shot);return}
  const gl=this.gl,w=this.canvas.width,h=this.canvas.height,eye=V(shot?clamp((Number(ball.x)||0)*.32,-.23,.23):x*.35,.78+Math.min(1,this.follow/10)*.12,this.follow-2.1);
  const target=V(shot?0:x*.10,.18,Math.max(this.follow+2.8,3.8)),fov=aspect<.9?.85:.70;
  this.camera={eye,target,fov,aspect};
  gl.viewport(0,0,w,h);gl.clearColor(...rgb(p.sky),1);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);gl.useProgram(this.pr);
  gl.uniformMatrix4fv(this.uni.uVP,false,mul(persp(fov,aspect,.05,80),lookAt(eye,target)));gl.uniform3fv(this.uni.uEye,eye);
  gl.uniform3fv(this.uni.uLight,this.theme==='alpine'?V(-.4,1,-.22):V(-.35,.95,-.43));gl.uniform3fv(this.uni.uFog,rgb(p.fog));gl.uniform3fv(this.uni.uGlow,rgb(p.light));gl.uniform3fv(this.uni.uAccent,rgb(p.accent));gl.uniform1f(this.uni.uVenue,this.theme==='alpine'?2:this.theme==='neon'?1:0);gl.uniform1f(this.uni.uVistaOn,this.vistaReady?1:0);gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,this.vista);gl.uniform1i(this.uni.uVista,0);
  this.bind(this.staticBuf);gl.drawArrays(gl.TRIANGLES,0,this.staticCount);
  const shadows=new Mesh(),objects=new Mesh();
  const aimVisible=!shot&&!/pause|menu|summary|finish/i.test(String(state.phase||''));
  if(aimVisible){const ox=Number.isFinite(state.position)?state.position:Number.isFinite(ball.x)?ball.x:x;aimMesh(shadows,p,ox,a,pins.filter(pin=>pin.standing!==false&&pin.visible!==false).length===10);}
  for(const pinData of pins){if(pinData.visible===false)continue;
   const px=Number(pinData.x)||0,pz=(Number(pinData.z)||18.29)*SZ,fall=Number.isFinite(pinData.fall)?pinData.fall:pinData.standing===false?1:0,fa=Number(pinData.fallAngle)||0;
   for(let k=0;k<4;k++)shadows.disc(px+Math.sin(fa)*fall*.095,.004+k*.0001,pz+fall*.091*Math.cos(fa)*SZ,.072+k*.025+fall*.10,.052+k*.018+fall*.075,'#171911',4,.18-k*.036);
   const rock=fall>0&&fall<1?Math.sin(fall*Math.PI)*.009:0;
   pin(objects,p,V(px,fall*.056+.002+rock,pz),fall,fa,Number(pinData.tumble)||0);
  }
  if(ball.visible!==false||aimVisible){const bx=!shot&&Number.isFinite(state.position)?state.position:Number.isFinite(ball.x)?ball.x:x,bz=z*SZ,r=Number(ball.radius)||.109;
   for(let k=0;k<4;k++)shadows.disc(bx,.005+k*.0001,bz+.018,r*(1.04+k*.20),r*(.69+k*.16),'#11202a',4,.16-k*.025);
   const skin=this.bindSkin();
   if(skin){const a=this.ballAxis;this.ballBasis=skin.basisFromAxis(V(a[0],a[1],-a[2]),this.ballBasis,V(0,.35,-1));
    gl.uniform3fv(this.uni.uBX,this.ballBasis[0]);gl.uniform3fv(this.uni.uBY,this.ballBasis[1]);gl.uniform3fv(this.uni.uBZ,this.ballBasis[2]);}
   sphere(objects,{...ball,x:bx,z},this.ballAxis,!!skin);
  }
  // Transparent contact shadows are drawn without depth writes; moving meshes stay opaque.
  gl.depthMask(false);this.draw(reflectedMesh(objects,eye,this.theme));this.draw(shadows);gl.depthMask(true);this.draw(objects);
 }
 // Upload the shared bowling skin once per GL context (texture units 6 and 7).
 bindSkin(){const api=root.BallZBallSkins,gl=this.gl;if(!api?.upload||!gl)return null;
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
  for(const pinData of [...pins].sort((a,b)=>b.z-a.z)){if(pinData.visible===false)continue;const [x,y,d]=proj(pinData.x,pinData.z),s=h*.085*d;ctx.save();ctx.translate(x,y);ctx.rotate((pinData.fall||0)*Math.PI*.46);ctx.fillStyle='#f8f1dd';ctx.beginPath();ctx.moveTo(-s*.20,0);ctx.bezierCurveTo(-s*.37,-s*.46,-s*.08,-s*.62,-s*.1,-s*.82);ctx.bezierCurveTo(-s*.28,-s*1.11,s*.28,-s*1.11,s*.10,-s*.82);ctx.bezierCurveTo(s*.08,-s*.62,s*.37,-s*.46,s*.20,0);ctx.fill();ctx.fillStyle='#b53f3c';ctx.fillRect(-s*.12,-s*.72,s*.24,s*.105);ctx.restore()}
  if(ball.visible!==false||!shot){let [x,y,d]=proj(!shot&&Number.isFinite(state.position)?state.position:Number(ball.x)||0,Number(ball.z)||0),r=h*.045*d;ctx.fillStyle='#10182075';ctx.beginPath();ctx.ellipse(x,y,r*1.08,r*.27,0,0,Math.PI*2);ctx.fill();if(!root.BallZBallSkins?.drawAxis?.(ctx,x,y-r,r,this.ballAxis,'bowl','bowling'))root.BallZLivingBall.draw(ctx,x,y-r,r,this.ballAxis)}
 }
}
root.BallZBowlingScene=BallZBowlingScene;
if(typeof module!=='undefined')module.exports={BallZBowlingScene,sceneMesh,themes,aimPoint};
})(globalThis);

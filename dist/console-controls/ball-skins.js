/* BallZ ball skins: sport versions of the Ball2 (red -Y half, blue +Y half,
 * green groove) for Bowling Club and the basketball games.
 * Each skin is baked once, on first use, into a latitude/longitude texture
 * (albedo + spec, surface normal + glow). 3D scenes sample it in their own
 * shaders; 2D canvases draw it through one shared offscreen WebGL renderer.
 * Presentation only: physics, scoring and the live Ball2 pose are untouched. */
(function(root,factory){
 const api=factory(root);if(typeof module==='object'&&module.exports)module.exports=api;else root.BallZBallSkins=api;
})(typeof window!=='undefined'?window:globalThis,function(root){
'use strict';
const TAU=Math.PI*2,clamp=(v,a,b)=>v<a?a:v>b?b:v,mix=(a,b,t)=>a+(b-a)*t;
const ss=(a,b,x)=>{const t=clamp((x-a)/(b-a),0,1);return t*t*(3-2*t)};
const c255=a=>a.map(v=>v/255);
// Same palette as console-controls/living-ball.js.
const RED=c255([235,83,105]),BLUE=c255([57,117,238]),GREEN=c255([186,251,69]);
const mixc=(a,b,t)=>[mix(a[0],b[0],t),mix(a[1],b[1],t),mix(a[2],b[2],t)];
const norm=v=>{const l=Math.hypot(v[0],v[1],v[2])||1;return [v[0]/l,v[1]/l,v[2]/l]};
const dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
function hash(i,j,k){let h=Math.imul(i,374761393)+Math.imul(j,668265263)+Math.imul(k,1274126177)|0;h=Math.imul(h^(h>>>13),1274126177);return ((h^(h>>>16))>>>0)/4294967296}
function noise(x,y,z){const i=Math.floor(x),j=Math.floor(y),k=Math.floor(z),fx=x-i,fy=y-j,fz=z-k,u=fx*fx*(3-2*fx),v=fy*fy*(3-2*fy),w=fz*fz*(3-2*fz);
 const a=mix(hash(i,j,k),hash(i+1,j,k),u),b=mix(hash(i,j+1,k),hash(i+1,j+1,k),u),c=mix(hash(i,j,k+1),hash(i+1,j,k+1),u),d=mix(hash(i,j+1,k+1),hash(i+1,j+1,k+1),u);
 return mix(mix(a,b,v),mix(c,d,v),w)}
function fbm(x,y,z,o){let s=0,a=.5,f=1;for(let i=0;i<o;i++){s+=a*noise(x*f+i*17.1,y*f-i*9.3,z*f+i*5.7);f*=2.03;a*=.5}return s}
function tangents(p){const t1=norm(cross(Math.abs(p[1])<.9?[0,1,0]:[1,0,0],p));return [t1,cross(p,t1)]}
function bump(p,h,k,e){const [t1,t2]=tangents(p),q=(t,s)=>norm([p[0]+t[0]*s,p[1]+t[1]*s,p[2]+t[2]*s]);
 const d1=(h(q(t1,e))-h(q(t1,-e)))/(2*e),d2=(h(q(t2,e))-h(q(t2,-e)))/(2*e);
 return norm([p[0]-k*(d1*t1[0]+d2*t2[0]),p[1]-k*(d1*t1[1]+d2*t2[1]),p[2]-k*(d1*t1[2]+d2*t2[2])])}
// Tilt a normal toward (s>0) or away from (s<0) the direction c.
function tilt(p,c,s){const d=dot(p,c),t=[c[0]-p[0]*d,c[1]-p[1]*d,c[2]-p[2]*d],l=Math.hypot(t[0],t[1],t[2])||1;return norm([p[0]+t[0]/l*s,p[1]+t[1]/l*s,p[2]+t[2]/l*s])}
// Green groove with a crisp dark edge so it stays sharp on a TV.
function groove(y,base,half){const a=Math.abs(y),g=ss(half,half-.012,a),edge=ss(half-.012,half,a)*ss(half+.022,half+.006,a);
 return {c:mixc(mixc(base,GREEN,g),[.10,.20,.07],edge*.75),g}}
function marble(x,y,z){const w1=fbm(x*1.3+5,y*1.3,z*1.3,3),w2=fbm(x*1.3-3,y*1.3+8,z*1.3,3);return .5+.5*Math.sin((x+w1*1.6)*4.2+(z+w2*1.6)*3.1)}
// Bowling: glossy marbled resin halves and three finger holes.
const HOLES=[[norm([-.20,.28,.94]),.105],[norm([.20,.28,.94]),.105],[norm([0,-.36,.93]),.125]];
function bowl(p){const [x,y,z]=p,m=marble(x,y,z),m2=Math.pow(m,2.2);
 let base=y>0?mixc([.02,.06,.30],BLUE,m2):mixc([.36,.03,.10],RED,m2);
 base=mixc(base,y>0?[.62,.85,1]:[1,.78,.82],ss(.93,.995,m)*.5);
 const gr=groove(y,base,.06);let c=gr.c,n=null,s=1,e=gr.g*.15;
 for(const [h,r] of HOLES){const a=Math.acos(clamp(dot(h,p),-1,1));
  if(a<r){const q=a/r;c=mixc([.01,.01,.015],[.10,.09,.10],Math.pow(q,5));n=tilt(p,h,-.9*q);s=0;e=0}
  else if(a<r*1.22){n=tilt(p,h,.55*(1-(a-r)/(r*.22)));s=1.2}}
 return {c,n,s,e}}
// Basketball: deep glossy leather halves, bold ribs, groove edged in black.
function leather(p,base){const [x,y,z]=p,ax=Math.abs(x),ay=Math.abs(y),w=.03,rib=Math.min(ax,Math.abs(ax-.70)/.714);
 const hp=q=>{const v=noise(q[0]*52,q[1]*52,q[2]*52),qa=Math.abs(q[0]),qy=Math.abs(q[1]),r=Math.min(qa,Math.abs(qa-.70)/.714);
  return ss(.35,.8,v)*.004*ss(.06,.075,qy)-ss(w+.006,w-.004,r)*.022-ss(.072,.06,qy)*.012-ss(.083,.075,qy)*ss(.057,.063,qy)*.01};
 let c=base.map(v=>v*(.90+.10*ss(.35,.8,noise(x*52,y*52,z*52))));const r=ss(w,w-.006,rib);c=mixc(c,[.03,.03,.04],r);
 const gr=groove(y,c,.06),line=ss(.058,.064,ay)*ss(.082,.076,ay);
 return {c:mixc(gr.c,[.03,.03,.04],line),n:bump(p,hp,.9,.004),s:1-Math.max(r,line)*.85,e:gr.g*.12}}
const SKINS={
 bowl:{fn:bowl,width:512,spec:1,shin:180,env:1},
 hoop:{fn:p=>leather(p,p[1]>0?mixc([.03,.10,.38],BLUE,.8):mixc([.40,.04,.10],RED,.8)),width:768,spec:.55,shin:40,env:.45},
 // Arcade showtime ball: same ribs and groove, gold leather instead of red/blue.
 hoopGold:{fn:p=>leather(p,p[1]>0?[.86,.62,.16]:[.80,.52,.10]),width:768,spec:.65,shin:40,env:.55},
};
const baked={};
function texture(name){if(baked[name])return baked[name];const skin=SKINS[name];if(!skin)return null;
 const W=skin.width,H=W/2,A=new Uint8Array(W*H*4),N=new Uint8Array(W*H*4),b=v=>clamp(Math.round(v*255),0,255);
 for(let j=0;j<H;j++){const th=(j+.5)/H*Math.PI,st=Math.sin(th),ct=Math.cos(th);
  for(let i=0;i<W;i++){const ph=(i+.5)/W*TAU-Math.PI,p=[st*Math.cos(ph),ct,st*Math.sin(ph)],o=skin.fn(p),n=o.n||p,k=(j*W+i)*4;
   A[k]=b(o.c[0]);A[k+1]=b(o.c[1]);A[k+2]=b(o.c[2]);A[k+3]=b((o.s??1)/1.25);N[k]=b(n[0]*.5+.5);N[k+1]=b(n[1]*.5+.5);N[k+2]=b(n[2]*.5+.5);N[k+3]=b(o.e||0)}}
 return baked[name]={A,N,W,H,spec:skin.spec,shin:skin.shin,env:skin.env}}
// Colour of a skin at a local direction (tests and simple fallbacks).
function sample(name,p){return SKINS[name]?.fn(norm(p)).c||null}
// Full orientation from the Ball2 pole. Spin about the pole is carried over
// from the previous frame (parallel transport), so ribs and finger holes roll
// with the real ball instead of snapping.
// Without a previous pose, the side named by front (camera space: toward the
// viewer) faces the camera, so the finger holes start in view.
function basisFromAxis(axis,previous,front=[0,.25,1]){const y=norm(axis);let x=previous?.[0];
 if(!x||Math.abs(dot(x,y))>.98){let f=norm(front),d=dot(f,y);if(Math.abs(d)>.95){f=Math.abs(y[1])<.9?[0,1,0]:[1,0,0];d=dot(f,y)}
  const z=norm([f[0]-y[0]*d,f[1]-y[1]*d,f[2]-y[2]*d]);x=cross(y,z)}
 const d=dot(x,y);x=norm([x[0]-y[0]*d,x[1]-y[1]*d,x[2]-y[2]*d]);return [x,y,cross(x,y)]}
function rotate(v,k,t){const c=Math.cos(t),s=Math.sin(t),kv=cross(k,v),d=dot(k,v)*(1-c);return [v[0]*c+kv[0]*s+k[0]*d,v[1]*c+kv[1]*s+k[1]*d,v[2]*c+kv[2]*s+k[2]*d]}
// Camera space here: +x right, +y up, +z toward the viewer.
const VS='attribute vec2 a;varying vec2 v;void main(){v=a;gl_Position=vec4(a,0.,1.);}';
const FS=`precision highp float;varying vec2 v;uniform mat3 B;uniform sampler2D t0,t1;uniform vec3 P;uniform float R;
const vec3 L=vec3(-.4396,.7536,.4885);const vec3 H=vec3(-.2420,.4149,.8770);
float ss(float a,float b,float x){float t=clamp((x-a)/(b-a),0.,1.);return t*t*(3.-2.*t);}
float env(vec3 r){return .05+.22*max(0.,r.y)+ss(.34,.16,length(vec2((r.x+.42)*1.5,r.y-.55)))*1.6+ss(.25,.1,length(vec2((r.x-.5)*2.4,r.y-.35)))*.5;}
void main(){float d=dot(v,v);if(d>=1.)discard;float al=clamp((1.-sqrt(d))*R,0.,1.);vec3 n=vec3(v,sqrt(1.-d));
 vec3 l=n*B;vec2 uv=vec2(atan(l.z,l.x)/6.2831853+.5,acos(clamp(l.y,-1.,1.))/3.1415927);
 vec4 a=texture2D(t0,uv),b=texture2D(t1,uv);vec3 m=normalize(B*normalize(b.xyz*2.-1.));
 float dif=max(0.,dot(m,L)),amb=.30+.16*m.y+.06*m.z,ao=.78+.22*n.z;
 vec3 col=a.rgb*((amb+dif*.82)*ao+b.w)+a.w*P.x*1.25*pow(max(0.,dot(m,H)),P.y)*1.6;
 if(P.z>0.){float f=.05+.95*pow(1.-max(0.,m.z),5.);col+=env(2.*m.z*m-vec3(0,0,1))*(.18+.82*f)*a.w*1.25*P.z*vec3(.95,.97,1.);}
 col+=pow(1.-n.z,3.)*.10*vec3(1,1,1.1);
 gl_FragColor=vec4(clamp(col,0.,1.)*al,al);}`;
let gl=null,glCanvas=null,glFailed=false,program=null,uniforms=null;const glTextures={};
function setup(){if(gl||glFailed)return !!gl;
 try{glCanvas=root.document.createElement('canvas');gl=glCanvas.getContext('webgl',{premultipliedAlpha:true,antialias:false,alpha:true,preserveDrawingBuffer:true});if(!gl)throw Error('no webgl');
  const sh=(t,s)=>{const o=gl.createShader(t);gl.shaderSource(o,s);gl.compileShader(o);if(!gl.getShaderParameter(o,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(o));return o};
  program=gl.createProgram();gl.attachShader(program,sh(gl.VERTEX_SHADER,VS));gl.attachShader(program,sh(gl.FRAGMENT_SHADER,FS));gl.linkProgram(program);
  if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw Error('link');gl.useProgram(program);
  const buf=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,buf);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1,1,-1,-1,1,1,1]),gl.STATIC_DRAW);
  const loc=gl.getAttribLocation(program,'a');gl.enableVertexAttribArray(loc);gl.vertexAttribPointer(loc,2,gl.FLOAT,false,0,0);
  uniforms={B:gl.getUniformLocation(program,'B'),P:gl.getUniformLocation(program,'P'),R:gl.getUniformLocation(program,'R')};
  gl.uniform1i(gl.getUniformLocation(program,'t0'),0);gl.uniform1i(gl.getUniformLocation(program,'t1'),1);
 }catch(e){gl=null;glFailed=true}return !!gl}
// Upload a baked skin into any WebGL context (used by the 3D scenes too).
function upload(context,name,units=[0,1]){const t=texture(name);if(!t)return null;
 const make=(unit,data)=>{const o=context.createTexture();context.activeTexture(context.TEXTURE0+unit);context.bindTexture(context.TEXTURE_2D,o);
  context.pixelStorei(context.UNPACK_FLIP_Y_WEBGL,false);context.pixelStorei(context.UNPACK_PREMULTIPLY_ALPHA_WEBGL,false);
  context.texImage2D(context.TEXTURE_2D,0,context.RGBA,t.W,t.H,0,context.RGBA,context.UNSIGNED_BYTE,data);
  context.texParameteri(context.TEXTURE_2D,context.TEXTURE_MIN_FILTER,context.LINEAR);context.texParameteri(context.TEXTURE_2D,context.TEXTURE_MAG_FILTER,context.LINEAR);
  // Clamp, not repeat: WebGL 1 samples non-power-of-two textures only when clamped.
  context.texParameteri(context.TEXTURE_2D,context.TEXTURE_WRAP_S,context.CLAMP_TO_EDGE);context.texParameteri(context.TEXTURE_2D,context.TEXTURE_WRAP_T,context.CLAMP_TO_EDGE);return o};
 return {albedo:make(units[0],t.A),normal:make(units[1],t.N),texture:t}}
const sprites=new Map(),SPRITES=40;
function sprite(name,M,px){const q=v=>Math.round(v*48);const key=name+'|'+px+'|'+M.map(v=>v.map(q).join(',')).join(';');
 let s=sprites.get(key);if(s){sprites.delete(key);sprites.set(key,s);return s}
 if(!setup())return null;
 if(!glTextures[name]){const up=upload(gl,name);if(!up)return null;glTextures[name]=up}
 const t=glTextures[name];gl.useProgram(program);gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,t.albedo);gl.activeTexture(gl.TEXTURE1);gl.bindTexture(gl.TEXTURE_2D,t.normal);
 if(glCanvas.width!==px||glCanvas.height!==px){glCanvas.width=glCanvas.height=px}
 gl.viewport(0,0,px,px);gl.clearColor(0,0,0,0);gl.clear(gl.COLOR_BUFFER_BIT);
 gl.uniformMatrix3fv(uniforms.B,false,new Float32Array([...M[0],...M[1],...M[2]]));gl.uniform3f(uniforms.P,t.texture.spec,t.texture.shin,t.texture.env);gl.uniform1f(uniforms.R,px/2-1);
 gl.drawArrays(gl.TRIANGLE_STRIP,0,4);
 s=root.document.createElement('canvas');s.width=s.height=px;const c=s.getContext('2d');if(!c)return null;c.drawImage(glCanvas,0,0);
 sprites.set(key,s);if(sprites.size>SPRITES)sprites.delete(sprites.keys().next().value);return s}
function pixelScale(ctx){const t=ctx.getTransform?.();return t?Math.hypot(t.a,t.b)||1:(root.devicePixelRatio||1)}
// Draw a skin with a full camera-space orientation M=[x,y,z]. Returns false
// when WebGL is unavailable, so callers keep their existing drawing.
function draw(ctx,x,y,r,name,M){if(!ctx||!(r>0)||!root.document?.createElement)return false;
 const px=clamp(Math.round(2*r*pixelScale(ctx)),8,512),s=sprite(name,M,px);if(!s)return false;
 ctx.drawImage(s,x-r,y-r,2*r,2*r);return true}
const poses=new Map();
// Draw from the Ball2 pole (camera space, +y up), as BallZLivingBall.draw takes it.
function drawAxis(ctx,x,y,r,axis,name,key='default'){if(!Array.isArray(axis)||axis.length<3||!axis.every(Number.isFinite))axis=[1,0,0];
 const id=name+'|'+key,M=basisFromAxis(axis,poses.get(id));poses.set(id,M);return draw(ctx,x,y,r,name,M)}
// Draw a ball turned by a screen-plane roll angle and a tumble (turn) about the
// horizontal screen axis, as the Arcade shootout animates its balls.
const REST=(()=>{let M=[[1,0,0],[0,1,0],[0,0,1]];const k=norm([1,0,0]);M=M.map(v=>rotate(v,k,-.42));const j=[0,1,0];return M.map(v=>rotate(v,j,.55))})();
function drawSpin(ctx,x,y,r,angle,name,turn=0){const a=Number(angle)||0,t=Number(turn)||0;return draw(ctx,x,y,r,name,REST.map(v=>rotate(rotate(v,[1,0,0],t),[0,0,1],-a)))}
return {SKINS,texture,sample,upload,basisFromAxis,draw,drawAxis,drawSpin,names:Object.keys(SKINS)};
});

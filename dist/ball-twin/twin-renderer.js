/* Original lightweight WebGL character renderer. Real 3D articulated meshes;
   procedural IK, not camera-based body tracking. No external assets/deps. */
(function(root){
'use strict';
const V=(x,y,z)=>[x,y,z],add=(a,b)=>a.map((n,i)=>n+b[i]),sub=(a,b)=>a.map((n,i)=>n-b[i]),mul=(a,k)=>a.map(n=>n*k),dot=(a,b)=>a.reduce((s,n,i)=>s+n*b[i],0),cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]],norm=a=>Math.hypot(...a),unit=a=>mul(a,1/(norm(a)||1)),clamp=(n,a,b)=>Math.max(a,Math.min(b,n)),mix=(a,b,t)=>a.map((n,i)=>n+(b[i]-n)*t),I=[[1,0,0],[0,1,0],[0,0,1]];
const rgb=h=>[1,3,5].map(i=>parseInt(h.slice(i,i+2),16)/255);
function perspective(fov,aspect,near,far){let f=1/Math.tan(fov/2);return [f/aspect,0,0,0,0,f,0,0,0,0,(far+near)/(near-far),-1,0,0,2*far*near/(near-far),0];}
function view(eye,target){let z=unit(sub(eye,target)),x=unit(cross([0,1,0],z)),y=cross(z,x);return [x[0],y[0],z[0],0,x[1],y[1],z[1],0,x[2],y[2],z[2],0,-dot(x,eye),-dot(y,eye),-dot(z,eye),1];}
function matmul(a,b){return Array.from({length:16},(_,i)=>{let c=i>>2,r=i%4;return a[r]*b[c*4]+a[4+r]*b[c*4+1]+a[8+r]*b[c*4+2]+a[12+r]*b[c*4+3]});}
function axis(y){y=unit(y);let x=unit(cross(y,Math.abs(y[2])>.94?[1,0,0]:[0,0,1]));return [x,y,unit(cross(x,y))];}
function quaternion(q){const [w,x,y,z]=q;return [[1-2*(y*y+z*z),2*(x*y+w*z),2*(x*z-w*y)],[2*(x*y-w*z),1-2*(x*x+z*z),2*(y*z+w*x)],[2*(x*z+w*y),2*(y*z-w*x),1-2*(x*x+y*y)]];}
function ellipsoidMesh(rows,cols){const out=[];function v(i,j){const a=i/rows*Math.PI,b=j/cols*Math.PI*2;return [Math.sin(a)*Math.cos(b),Math.cos(a),Math.sin(a)*Math.sin(b)];}for(let i=0;i<rows;i++)for(let j=0;j<cols;j++){const a=v(i,j),b=v(i+1,j),c=v(i+1,j+1),d=v(i,j+1);for(const n of [a,b,c,a,c,d])out.push(...n,...n);}return out;}
function lathe(rings,cols=32){const out=[];function v(i,j){const [y,r,z]=rings[i],a=j/cols*Math.PI*2;const prev=rings[Math.max(0,i-1)],next=rings[Math.min(rings.length-1,i+1)];const slope=(next[1]-prev[1])/Math.max(.0001,next[0]-prev[0]);let n=unit([Math.cos(a),-slope,Math.sin(a)/(z||1)]);return [Math.cos(a)*r,y,Math.sin(a)*r*z,...n];}for(let i=0;i<rings.length-1;i++)for(let j=0;j<cols;j++){const a=v(i,j),b=v(i+1,j),c=v(i+1,j+1),d=v(i,j+1);out.push(...a,...b,...c,...a,...c,...d);}return out;}
function elbow(a,b,l1,l2,side){let d=sub(b,a),dist=clamp(norm(d),.035,l1+l2-.001),dir=unit(d),proj=(l1*l1-l2*l2+dist*dist)/(2*dist),h=Math.sqrt(Math.max(0,l1*l1-proj*proj));let outward=unit(sub([side,-.6,-.1],mul(dir,dot([side,-.6,-.1],dir))));return add(add(a,mul(dir,proj)),mul(outward,h));}
function renderer(canvas){
const gl=canvas.getContext('webgl',{alpha:true,antialias:true,premultipliedAlpha:false,preserveDrawingBuffer:false});if(!gl)throw Error('WebGL unavailable');
const vert='attribute vec3 pos; attribute vec3 normal; uniform mat4 vp; uniform vec3 center;uniform mat3 basis;uniform vec3 scale; varying vec3 N; varying vec3 W;varying vec3 local; void main(){local=pos;W=center+basis*(pos*scale);N=normalize(basis*(normal/scale));gl_Position=vp*vec4(W,1.);}',
frag=`precision mediump float; varying vec3 N;varying vec3 W;varying vec3 local;uniform vec3 tint;uniform vec3 eye;uniform float type;uniform float alpha;void main(){vec3 n=normalize(N);if(type>2.5){float d=length(local.xz);gl_FragColor=vec4(.035,.055,.065,alpha*(1.-smoothstep(.0,1.,d)));return;}vec3 c=tint;if(type>.5&&type<1.5){float edge=abs(local.y);c=local.y<0.?vec3(229.,65.,85.)/255.:vec3(53.,113.,230.)/255.;c=mix(vec3(173.,240.,55.)/255.,c,smoothstep(.045,.080,edge));float grain=sin(local.x*230.)*sin(local.y*240.)*sin(local.z*210.);c*=.96+.045*grain;}float sun=max(0.,dot(n,normalize(vec3(-.64,.94,.5))));float fill=max(0.,dot(n,normalize(vec3(.6,.3,-.72))));vec3 view=normalize(eye-W);vec3 h=normalize(view+normalize(vec3(-.64,.94,.5)));float spec=pow(max(0.,dot(n,h)),type>.5?28.:44.);float rim=pow(1.-max(0.,dot(n,view)),3.);vec3 lit=c*(.44+.66*sun+.16*fill)+vec3(1.,.92,.76)*spec*(type>.5?.19:.075)+vec3(.45,.63,.86)*rim*.14;gl_FragColor=vec4(lit,alpha);}`;
function shader(type,src){let sh=gl.createShader(type);gl.shaderSource(sh,src);gl.compileShader(sh);if(!gl.getShaderParameter(sh,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(sh));return sh;}
let prog=gl.createProgram();gl.attachShader(prog,shader(gl.VERTEX_SHADER,vert));gl.attachShader(prog,shader(gl.FRAGMENT_SHADER,frag));gl.linkProgram(prog);if(!gl.getProgramParameter(prog,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(prog));gl.useProgram(prog);
let l={};for(let n of ['vp','center','basis','scale','tint','eye','type','alpha'])l[n]=gl.getUniformLocation(prog,n);const ap=gl.getAttribLocation(prog,'pos'),an=gl.getAttribLocation(prog,'normal');
function buffer(arr){let b=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,b);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(arr),gl.STATIC_DRAW);return {b,n:arr.length/6};}
const sphere=buffer(ellipsoidMesh(20,30)),small=buffer(ellipsoidMesh(11,16)),ball=buffer(ellipsoidMesh(32,48)),torso=buffer(lathe([[-1.02,.001,.67],[-1,.42,.67],[-.86,.76,.67],[-.55,.82,.64],[.08,.80,.62],[.46,1,.56],[.75,1,.57],[.92,.61,.6],[1,.37,.69],[1.02,.001,.69]])),pants=buffer(lathe([[-1.02,.001,.80],[-1,.64,.80],[-.72,.90,.72],[.30,1,.73],[.80,.9,.67],[1,.78,.70],[1.02,.001,.70]])),capsule=buffer(lathe([[-1,.001,1],[-.92,.53,1],[-.75,.75,1],[-.40,.94,1],[.05,1,1],[.5,.88,1],[.8,.65,1],[.97,.29,1],[1,.001,1]],20));
gl.enable(gl.DEPTH_TEST);gl.clearColor(0,0,0,0);gl.enable(gl.BLEND);gl.blendFunc(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA);
let bodyRotation=0,currentMesh=null;function shape(p,s,c,rot=I,type=0,mesh=sphere,alpha=1){
 if(bodyRotation){const c=Math.cos(bodyRotation),sn=Math.sin(bodyRotation),rotV=a=>[a[0]*c+a[2]*sn,a[1],-a[0]*sn+a[2]*c];p=rotV(p);rot=rot.map(rotV);}
 if(currentMesh!==mesh){currentMesh=mesh;gl.bindBuffer(gl.ARRAY_BUFFER,mesh.b);gl.enableVertexAttribArray(ap);gl.enableVertexAttribArray(an);gl.vertexAttribPointer(ap,3,gl.FLOAT,false,24,0);gl.vertexAttribPointer(an,3,gl.FLOAT,false,24,12);}
 gl.uniform3fv(l.center,p);gl.uniformMatrix3fv(l.basis,false,rot.flat());gl.uniform3fv(l.scale,s);gl.uniform3fv(l.tint,Array.isArray(c)?c:rgb(c));gl.uniform1f(l.type,type);gl.uniform1f(l.alpha,alpha);gl.drawArrays(gl.TRIANGLES,0,mesh.n);
}
function limb(a,b,w,d,c){let mid=mix(a,b,.5),len=norm(sub(b,a));shape(mid,[w,len*.70,d],c,axis(sub(b,a)),0,capsule);}
const skin='#b78159',skinShadow='#976244',shirt='#243945',shirtEdge='#1b2b34',trouser='#c4b6a0',trouserDark='#a79b87',hair='#302621',sole='#d0d7d4',shoe='#283b48';
let smooth=null,bodySmooth=null,cameraAngle=.16,last=0,yaw=0;
function draw(s,now,side=false){
 const rect=canvas.getBoundingClientRect(),dpr=Math.min(1.5,window.devicePixelRatio||1),w=Math.max(1,Math.floor(rect.width*dpr)),h=Math.max(1,Math.floor(rect.height*dpr));if(canvas.width!==w||canvas.height!==h){canvas.width=w;canvas.height=h;gl.viewport(0,0,w,h);}
 gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);currentMesh=null;
 let dt=last?Math.min(.05,(now-last)/1000):.016;last=now;
 let x=s.position[0],y=Math.max(.095,s.position[1]+.0384),z=s.position[2],desired=(s.orbit||s.orbitPose)?[x,y,z]:[x*.85+.12,y,.32+z*.65];
 if(!smooth||s.snap)smooth=desired;else smooth=mix(smooth,desired,1-Math.exp(-dt*19));
 let bp=smooth;yaw+=( (s.yaw||0)-yaw)*(1-Math.exp(-dt*16));bodyRotation=0;cameraAngle+=( (side?.94:.12)-cameraAngle)*(1-Math.exp(-dt*5));
 let mobile=rect.width<700,targetX=mobile?0:-.45;let target=[targetX,1.12,0],distance=mobile?4.8:4.55,eye=[Math.sin(cameraAngle)*distance+targetX,1.48,Math.cos(cameraAngle)*distance];
 let aspect=w/h,fov=mobile?.70:.64;gl.uniformMatrix4fv(l.vp,false,matmul(perspective(fov,aspect,.1,40),view(eye,target)));gl.uniform3fv(l.eye,eye);
 // Soft contact shadows on the photographic courtyard plane.
 gl.depthMask(false);shape([-.08,.015,0],[.66,.009,.37],'#000000',I,3,sphere,.48);shape([bp[0],.016,bp[2]],[.17+bp[1]*.09,.008,.12+bp[1]*.04],'#000000',I,3,sphere,.40/(1+bp[1]));gl.depthMask(true);
 const worldBall=bp.slice(),c=Math.cos(yaw),sn=Math.sin(yaw);bp=[worldBall[0]*c-worldBall[2]*sn,worldBall[1],worldBall[0]*sn+worldBall[2]*c];bodyRotation=yaw;
 let crouch=clamp((.88-bp[1])/.80,0,1);if(s.state==='flight')crouch*=.3;
 if(bodySmooth==null||s.snap)bodySmooth=crouch;else bodySmooth+=(crouch-bodySmooth)*(1-Math.exp(-dt*13));crouch=bodySmooth;
 const hip=[-.08,.95-.59*crouch,-.12-.16*crouch],sh=[hip[0]+clamp(bp[0]*.10,-.08,.08),hip[1]+.49-.13*crouch,hip[2]+.31*crouch],neck=add(sh,[0,.13,.01]),head=add(neck,[0,.135,.014]);
 // Athletic streetwear figure, originally sculpted, no franchise assets.
 shape(hip,[.24,.19,.24],trouser,I,0,pants); // pelvis
 for(const sign of [-1,1]){
  let foot=[hip[0]+sign*.20,.085,.05+sign*.045],ankle=add(foot,[0,.08,-.045]),hipjoint=add(hip,[sign*.125,-.045,0]),knee=add(mix(hipjoint,ankle,.48),[sign*.055,.025,.20*crouch+.02]);
  limb(hipjoint,knee,.121,.128,trouser);shape(knee,[.085,.092,.092],trouser,I,0,small);limb(knee,ankle,.086,.088,trouser);shape(add(ankle,[0,-.03,0]),[.077,.072,.072],shirtEdge,I,0,small);
  shape(add(foot,[0,-.033,.035]),[.115,.046,.202],sole,I,0,small);shape(add(foot,[0,.016,.025]),[.108,.072,.191],shoe,I,0,small);shape(add(foot,[0,.062,.012]),[.075,.032,.096],'#475764',I,0,small);
  for(let j=0;j<3;j++)shape(add(foot,[0,.064,.045+j*.025]),[.058,.008,.007],'#cad3d5',I,0,small);
 }
 let spine=axis(sub(sh,hip));shape(mix(hip,sh,.50),[.267,.29,.27],shirt,spine,0,torso);
 shape(neck,[.071,.10,.067],skinShadow,I,0,small);
 // Head: jaw, cheek volumes, ears, brows, nose; sculpted hair crown.
 shape(head,[.100,.136,.095],skin,I,0,sphere);
 shape(add(head,[0,-.065,.028]),[.078,.075,.076],skin,I,0,small);
 for(let sign of [-1,1]){
  shape(add(head,[sign*.101,-.006,0]),[.024,.048,.025],skin,I,0,small);
  
  shape(add(head,[sign*.041,.025,.084]),[.020,.009,.006],'#544032',I,0,small);
  shape(add(head,[sign*.041,.025,.091]),[.008,.008,.006],'#292722',I,0,small);
  shape(add(head,[sign*.042,.047,.087]),[.028,.008,.009],hair,I,0,small);
 }
 shape(add(head,[0,-.012,.094]),[.014,.026,.018],skin,I,0,small);
 shape(add(head,[0,-.052,.094]),[.027,.004,.006],'#734c40',I,0,small);
 shape(add(head,[0,.077,-.013]),[.106,.075,.104],hair,I,0,sphere);
 for(let k=0;k<15;k++){let angle=k*2.399,rad=.035+.045*(k%5)/4;shape(add(head,[Math.cos(angle)*rad,.123-.024*(k%4)/3,Math.sin(angle)*rad-.014]),[.036,.027,.035],k%3?'#362b24':'#443629',I,0,small);}
 // The hand targets are inferred, not measured. Follow ball within plausible reach.
 for(const sign of [-1,1]){
  const shoulder=add(sh,[sign*.23,0,.003]),target=add(bp,[sign*.095,0,-.015]);
  if((s.orbit||s.orbitPose)&&Math.sign(bp[0])!==sign){target[0]=shoulder[0]+sign*.06;target[1]=shoulder[1]-.38;target[2]=shoulder[2]+.05;}
  let d=sub(target,shoulder),reach=norm(d),hand=reach>.59?add(shoulder,mul(unit(d),.59)):target;
  if(s.state==='flight'&&reach>.48)hand=mix(hand,add(shoulder,[sign*.15,-.18,.26]),.40);
  let e=elbow(shoulder,hand,.29,.31,sign),upper=mix(shoulder,e,.29);
  shape(shoulder,[.087,.091,.095],shirt,I,0,small);limb(shoulder,upper,.091,.093,shirt);shape(upper,[.083,.067,.086],shirt,I,0,small);
  limb(upper,e,.080,.078,skin);shape(e,[.064,.063,.064],skin,I,0,small);limb(e,hand,.063,.066,skin);
  shape(hand,[.051,.066,.045],skin,I,0,small);
  if(sign===-1)shape(mix(e,hand,.80),[.068,.019,.068],'#243643',axis(sub(hand,e)),0,small);
 }
 // Visible red/blue seam rotates in sensor space, regardless of character pose.
 bodyRotation=0;shape(worldBall,[.095,.095,.095],'#ffffff',quaternion(s.q),1,ball);
 // Small highlight on a second procedural mesh intentionally avoided: actual light follows geometry.
}
return {draw,dispose(){for(const m of [sphere,small,ball,torso,pants,capsule])gl.deleteBuffer(m.b);gl.deleteProgram(prog);},reset(){smooth=null;bodySmooth=null;last=0;yaw=0;}};
}
root.BallZTwinRenderer=renderer;
})(window);

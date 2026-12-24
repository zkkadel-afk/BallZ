/* BallZ Arcade ball physics. One unit is the rim's radius; x right, y up,
   z toward the player, rim center at the origin. Every shot is integrated
   against a solid rim, bracket, backboard, net, lane and side walls. The
   measured toss still decides the result: its spin picks a launch from the
   proven table below, and the ball then really bounces to that result. */
(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.BallZArcadePhysics=api})(globalThis,function(){
'use strict';
const BALL=.44,TUBE=.07,BOARD=-1.55,G=31.5,FLIGHT=.68,START=Object.freeze([0,-1.63,2.4]),LIP=2.75,WALL=2.51,NET=1.56,STEP=1/600,KEEP=5;
const floor=z=>-2.6+(z+1.3)*.142;
const netRadius=y=>.94-.51*Math.pow(Math.min(1,Math.max(0,-y/NET)),.8);
function simulate(tx,tz,spin=1){
 // Aim so the untouched arc crosses the rim plane at (tx,tz) after FLIGHT.
 const p=[...START],v=[(tx-p[0])/FLIGHT,(-p[1]+.5*G*FLIGHT*FLIGHT)/FLIGHT,(tz-p[2])/FLIGHT],w=[-Math.PI*2*spin/FLIGHT,0,0];
 const frames=[],hits=[],quiet={};let made=false,crown=0,entered=null,score=null,end=null,angle=0,n=0;
 function touch(kind,nx,ny,nz,depth,e,mu){
  p[0]+=nx*depth;p[1]+=ny*depth;p[2]+=nz*depth;
  const vn=v[0]*nx+v[1]*ny+v[2]*nz;if(vn>=0)return;
  const j=-vn*(1+(vn<-.9?e:0));
  // Surface speed at the contact includes the ball's own spin.
  const rx=-BALL*nx,ry=-BALL*ny,rz=-BALL*nz;
  let sx=v[0]+w[1]*rz-w[2]*ry,sy=v[1]+w[2]*rx-w[0]*rz,sz=v[2]+w[0]*ry-w[1]*rx;const sn=sx*nx+sy*ny+sz*nz;sx-=sn*nx;sy-=sn*ny;sz-=sn*nz;
  const s=Math.hypot(sx,sy,sz);v[0]+=nx*j;v[1]+=ny*j;v[2]+=nz*j;
  if(s>1e-6){const f=Math.min(mu*j,s*.4)/s,ix=-sx*f,iy=-sy*f,iz=-sz*f;v[0]+=ix;v[1]+=iy;v[2]+=iz;const k=1.5/(BALL*BALL);w[0]+=(ry*iz-rz*iy)*k;w[1]+=(rz*ix-rx*iz)*k;w[2]+=(rx*iy-ry*ix)*k}
  const t=n*STEP;if(vn<-.9&&!(t-quiet[kind]<.045)){hits.push({t,kind,power:Math.min(1,-vn/9),at:[p[0]+rx,p[1]+ry,p[2]+rz]})}quiet[kind]=t;
 }
 for(;n<1800;n++){
  const t=n*STEP;if(n%KEEP===0)frames.push([p[0],p[1],p[2],angle]);
  if(p[2]>LIP+.5||t>2.9){end=t;break}
  const before=p[1];v[1]-=G*STEP;p[0]+=v[0]*STEP;p[1]+=v[1]*STEP;p[2]+=v[2]*STEP;angle+=(Math.abs(w[0])+Math.abs(w[2]))*STEP*(v[2]>0?-1:1);
  const flat=Math.hypot(p[0],p[2]);
  if(before>=0&&p[1]<0&&flat<.93)entered=t;
  if(!made&&entered!==null&&p[1]<-.85&&flat<.7){made=true;score=entered}
  if(!made&&score===null&&t>.5&&p[1]<-.35&&flat>.95)score=t;
  // Rope net: guides the ball inward and slows it, then lets go.
  if(p[1]<-.05&&p[1]>-NET-.1&&flat<1){const squeeze=flat+BALL-netRadius(p[1]);if(squeeze>0&&entered!==null){const nx=flat>1e-6?p[0]/flat:0,nz=flat>1e-6?p[2]/flat:0;v[0]-=(nx*squeeze*160+v[0]*9)*STEP;v[2]-=(nz*squeeze*160+v[2]*9)*STEP;v[1]-=v[1]*5.5*STEP;w[0]*=1-3*STEP;w[2]*=1-3*STEP}}
  if(flat>1e-6&&Math.abs(p[1])<.6){const cx=p[0]/flat,cz=p[2]/flat,dx=p[0]-cx,dz=p[2]-cz,d=Math.hypot(dx,p[1],dz);if(d<BALL+TUBE&&d>1e-6)touch('rim',dx/d,p[1]/d,dz/d,BALL+TUBE-d,.62,.34)}
  {const z=Math.max(BOARD,Math.min(-1.05,p[2])),dy=p[1]+.12,dz=p[2]-z,d=Math.hypot(p[0],dy,dz);if(d<BALL+.13&&d>1e-6)touch('rim',p[0]/d,dy/d,dz/d,BALL+.13-d,.4,.32)}
  if(p[2]<BOARD+BALL&&p[1]<1.53+BALL*.5)touch('board',0,0,1,BOARD+BALL-p[2],.6,.4);
  if(Math.abs(p[0])>WALL-BALL)touch('wall',-Math.sign(p[0]),0,0,Math.abs(p[0])-WALL+BALL,.5,.2);
  if(p[2]<LIP){const gap=p[1]-floor(p[2])-BALL;if(gap<0)touch('floor',0,1,0,-gap,.56,.3);if(gap<.05){
   // The lane is crowned: balls run home down either side, clear of the hand.
   crown||=p[0]<0?-1:1;v[2]=Math.min(4.6,v[2]+9.5*STEP);if(p[0]*crown<1.15)v[0]+=crown*7*STEP;else v[0]*=1-6*STEP}}
 }
 return {frames,hits,made,score:score??1.4,end:end??2.9};
}
// Launch targets proven to reach each result (tests replay every one).
const TABLE=/*TABLE*/{perfect:[[0.042,0.066],[0.042,-0.028],[0.005,-0.097],[0.049,-0.054],[0.007,0.009]],
 'swish-under':[[0.342,0.249],[0.002,0.244],[0.18,0.193],[0.13,0.255],[0.196,0.271],[0.124,0.209],[0.432,0.22],[0.355,0.345],[0.166,0.481],[0.089,0.536],[0.302,0.503],[0.298,0.558]],
 'swish-over':[[0.179,-0.214],[0.043,-0.129],[0.097,-0.162],[0.335,-0.135],[0.184,-0.476],[0.34,-0.233],[0.279,-0.333],[0.087,-0.314],[0.344,-0.409],[0.108,-1.143],[0.17,-0.558],[0.346,-0.567]],
 'bank-under':[[0.627,0.085],[0.421,0.462],[0.443,0.494],[0.518,0.438],[0.543,0.669],[0.472,0.775],[0.611,0.598],[0.586,0.658],[0.592,0.648],[0.471,0.813],[0.509,0.782],[0.401,0.865]],
 'bank-over':[[0.166,-1.132],[0.213,-1.189],[0.653,-0.156],[0.235,-1.209],[0.308,-1.207],[0.26,-0.963],[0.535,-1.221],[0.35,-1.231],[0.699,-0.914],[0.403,-1.23],[0.837,-0.741],[0.787,-0.785]],
 'rim-out-under':[[1.021,0.218],[0.092,1.064],[0.402,0.979],[0.103,1.052],[0.265,0.977],[0.096,1.013],[0.097,1.01],[0.128,1.002],[0.182,0.983],[0.176,0.979],[0.016,0.999],[0.131,0.986]],
 'rim-out-over':[[0.713,-1.302],[0.489,-1.269],[0.403,-1.274],[0.212,-1.26],[0.198,-1.267],[0.758,-1.292],[1.029,-1.155],[1.189,-1.283],[1.043,-0.969],[1.03,-1.012],[0.934,-1.195],[0.887,-1.251]],
 short:[[0.281,1.442],[0.129,1.434],[0.414,1.346],[0.792,1.129],[0.556,1.221],[0.369,1.255],[0.424,1.204],[0.568,1.098],[0.303,1.161],[0.453,1.07],[0.122,1.116],[0.272,1.024]],
 long:[[1.323,-0.957],[1.486,-1.025],[1.191,-1.08],[1.275,-1.109],[1.421,-1.154],[1.499,-1.2],[1.376,-1.273],[1.135,-1.126],[1.079,-1.134],[1.027,-1.165],[1.095,-0.968],[1.151,-1.273]]}/*END*/;
const cache=new Map();
const mirror=(r,side)=>side>0?r:{...r,frames:r.frames.map(([x,y,z,a])=>[-x,y,z,a]),hits:r.hits.map(h=>({...h,at:[-h.at[0],h.at[1],h.at[2]]}))};
function plan({kind,perfect=false,turns=1,side=1,id=1}){
 const name=perfect?'perfect':kind==='bank'||kind==='rim-out'||kind==='swish'?kind+(turns<1?'-under':'-over'):kind,list=TABLE[name],i=(id*7+3)%list.length,key=name+i+side;
 if(!cache.has(key)){const [x,z]=list[i],r=mirror(simulate(x,z),side);if(!r.hits.some(h=>h.kind==='rim'&&h.t<=r.score||h.kind==='board'&&h.t<=r.score)&&r.made)r.score=FLIGHT;cache.set(key,r)}
 return cache.get(key);
}
function pose(flight,age){
 const at=Math.max(0,age)/(STEP*KEEP),i=Math.min(flight.frames.length-1,Math.floor(at)),a=flight.frames[i],b=flight.frames[Math.min(flight.frames.length-1,i+1)],k=Math.min(1,at-i);
 return a.map((v,j)=>v+(b[j]-v)*k);
}
return {simulate,plan,pose,netRadius,floor,TABLE,BALL,TUBE,NET,START,FLIGHT,LIP};
});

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
  if(p[2]<LIP&&t>.4){const gap=p[1]-floor(p[2])-BALL;if(gap<0)touch('floor',0,1,0,-gap,.56,.3);if(gap<.05){
   // The lane is crowned: balls run home down either side, clear of the hand.
   crown||=p[0]<0?-1:1;v[2]=Math.min(4.6,v[2]+9.5*STEP);if(p[0]*crown<1.15)v[0]+=crown*7*STEP;else v[0]*=1-6*STEP}}
 }
 return {frames,hits,made,score:score??1.4,end:end??2.9};
}
// Launch targets proven to reach each result (tests replay every one).
const TABLE=/*TABLE*/{perfect:[[0.042,0.066],[0.042,-0.028],[0.005,-0.097],[0.049,-0.054],[0.007,0.009]],
 'swish-under':[[0.371,0.201],[0.073,0.242],[0.243,0.271],[0.147,0.394],[0.189,0.341],[0.243,0.344],[0.144,0.436],[0.041,0.482],[0.273,0.46],[0.052,0.554],[0.004,0.601],[0.28,0.587]],
 'swish-over':[[0.419,-0.205],[0.388,-0.267],[0.249,-0.206],[0.286,-0.314],[0.157,-0.47],[0.092,-0.383],[0.402,-0.14],[0.382,-0.18],[0.21,-0.484],[0.007,-1.145],[0.17,-0.558],[0.335,-0.567]],
 'bank-under':[[0.651,0.054],[0.628,0.247],[0.419,0.542],[0.435,0.57],[0.612,0.598],[0.598,0.658],[0.618,0.633],[0.47,0.82],[0.618,0.652],[0.549,0.771],[0.495,0.825],[0.438,0.874]],
 'bank-over':[[0.377,-1.141],[0.623,-0.268],[0.218,-1.191],[0.235,-1.191],[0.229,-0.992],[0.535,-1.221],[0.377,-1.211],[0.403,-1.23],[0.747,-0.857],[0.924,-0.158],[0.944,-0.102],[0.866,-0.666]],
 'rim-out-under':[[1.053,0.162],[0.316,1.044],[0.138,1.078],[0.646,0.857],[0.315,0.984],[0.312,0.982],[0.297,0.984],[0.067,1.031],[0.318,0.968],[0.13,1.011],[0.135,1.01],[0.096,1.013]],
 'rim-out-over':[[0.738,-1.293],[0.387,-1.259],[0.106,-1.246],[1.069,-1.15],[1.255,-1.291],[0.518,-1.24],[0.465,-1.25],[1.035,-1.144],[1.029,-1.155],[0.127,-1.234],[0.997,-1.128],[0.945,-1.169]],
 short:[[0.133,1.479],[0.277,1.431],[0.563,1.318],[0.143,1.383],[0.362,1.309],[0.365,1.269],[0.061,1.289],[0.311,1.21],[0.567,1.068],[0.312,1.127],[0.014,1.123],[0.239,1.042]],
 long:[[1.308,-0.952],[1.282,-1.014],[1.259,-1.072],[1.475,-1.119],[1.178,-1.151],[1.268,-1.172],[1.407,-1.249],[1.135,-1.126],[1.079,-1.134],[1.027,-1.165],[1.058,-1.035],[1.043,-0.969]]}/*END*/;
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

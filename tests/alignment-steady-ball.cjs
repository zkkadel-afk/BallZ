// The blue-side-up connect step draws a big live ball before calibration.
// A real hand is never perfectly still: tremor, accelerometer noise, single
// spikes and uncorrected gyro bias. The ball must stay as steady as the
// calibrated lobby ball while held, and still follow a real turn quickly.
const assert=require('node:assert/strict');
const ux=require('../dist/console-controls/connection-ux.js');
const model=require('../dist/console-controls/living-ball.js');
const rad=d=>d*Math.PI/180,deg=r=>r*180/Math.PI;
const rotate=(q,v)=>{const [w,x,y,z]=q,[a,b,c]=v,tx=2*(y*c-z*b),ty=2*(z*a-x*c),tz=2*(x*b-y*a);return [a+w*tx+y*tz-z*ty,b+w*ty+z*tx-x*tz,c+w*tz+x*ty-y*tx];};
const conj=q=>[q[0],-q[1],-q[2],-q[3]];
const angle=(a,b)=>Math.acos(Math.max(-1,Math.min(1,a.reduce((s,v,i)=>s+v*b[i],0))));
let seed=11;const noise=()=>{seed=(seed*16807)%2147483647;return seed/2147483647-.5;};
// Mirror engine.js before calibration: raw gyro (bias not yet known),
// 0.06 rad/s deadband, no gravity correction, 800 Hz, one frame per 1/60 s.
function stream({tiltDeg=0,red=false,seconds=8,spikes=true,turn=null,shaky=false}){
 const hand=shaky?.6:.18,jolt=shaky?[2.5,0,-1.8]:[1.6,0,-1.1];
 const preview=ux.createAlignmentPreview(model),bias=[.02,-.015,.03];
 let truth=[Math.cos(rad(tiltDeg)/2),0,0,Math.sin(rad(tiltDeg)/2)];
 if(red)truth=[0,1,0,0];
 let q=[1,0,0,0],count=0,n=0,sum=[0,0,0],rates=[0,0,0];const frames=[];
 for(let f=0;f<60*seconds;f++){
  let acc,gyr;
  for(let s=0;s<13;s++){
   count++;
   const t=count/800,tremor=Math.sin(t*2*Math.PI*9);
   let w=[0,0,0];
   if(turn&&t>=turn.start&&t<turn.start+turn.seconds)w=turn.axis.map(v=>v*turn.rate);
   // True rotation (body rates) advances the real pose.
   if(w.some(Boolean)){const h=1/1600,[a,b,c,d]=truth,[x,y,z]=w;truth=[a+(-b*x-c*y-d*z)*h,b+(a*x+c*z-d*y)*h,c+(a*y+d*x-b*z)*h,d+(a*z+b*y-c*x)*h];const l=Math.hypot(...truth);truth=truth.map(v=>v/l);}
   gyr=w.map((v,i)=>v+bias[i]+hand*tremor*[1,.3,.7][i]+.04*noise());
   const g=rotate(conj(truth),[0,9.81,0]),spike=spikes&&count%1200<10?jolt:[0,0,0];
   acc=g.map((v,i)=>v+.25*noise()+.35*tremor*(i===2?1:.4)+spike[i]);
   if(w.some(Boolean)){n=0;sum=[0,0,0];rates=[0,0,0];}else{n++;sum=sum.map((v,i)=>v+acc[i]);rates=rates.map((v,i)=>v+gyr[i]);}
   const sp=Math.hypot(...gyr),c=sp>.06?gyr:[0,0,0],[qw,qx,qy,qz]=q,[gx,gy,gz]=c,h=1/1600;
   q=[qw+(-qx*gx-qy*gy-qz*gz)*h,qx+(qw*gx+qy*gz-qz*gy)*h,qy+(qw*gy+qz*gx-qx*gz)*h,qz+(qw*gz+qx*gy-qy*gx)*h];
   const l=Math.hypot(...q);q=q.map(v=>v/l);
  }
  const now=1000+f*1000/60;
  const axis=preview.sample({quaternion:q,acceleration:acc,gyro:gyr,stationary:n?{n,a:sum.slice(),sum:rates.slice()}:null,sampleCount:count,lastSampleAt:now,now});
  frames.push({now,axis,trueUp:rotate(conj(truth),[0,1,0])});
 }
 return frames;
}
// 1. Held still: once settled (half a second), the drawn ball never moves.
for(const tiltDeg of [0,12,25])for(const spikes of [false,true]){
 const frames=stream({tiltDeg,spikes});
 const settled=frames.slice(30);
 for(const f of settled)assert.deepEqual(f.axis,settled[0].axis,`held ball tilted ${tiltDeg}° stays still${spikes?' through spikes':''}`);
}
// A young child's shakier grip: bigger tremor and harder jolts.
for(const tiltDeg of [0,20]){
 const settled=stream({tiltDeg,shaky:true}).slice(30);
 for(const f of settled)assert.deepEqual(f.axis,settled[0].axis,`a shaky grip at ${tiltDeg}° stays still`);
}
{
 const frames=stream({red:true}).slice(30);
 for(const f of frames)assert.deepEqual(f.axis,frames[0].axis,'red side up held still stays still too');
 assert(frames[0].axis[1]<-.99,'red side up shows red on top');
}
// 2. A real turn after a long, wobbly hold still shows quickly and lands
// where the ball really is, measured against true gravity.
{
 const frames=stream({tiltDeg:0,seconds:6,turn:{start:4,seconds:.5,axis:[1,0,0],rate:Math.PI/2}});
 const start=frames.findIndex(f=>angle(f.trueUp,frames[0].trueUp)>1e-6);
 const before=frames[start-1].axis,early=frames.find(f=>f.now>=frames[start].now+170).axis;
 assert(deg(angle(before,early))>5,'the ball starts turning on screen within about 0.17 s');
 const end=frames.at(-1);
 // Display up axis vs. real blue-up axis in the camera: both measured from gravity.
 assert(Math.abs(end.axis[1]-Math.cos(rad(45)))<.06,'after a 45° turn the ball shows about 45° of tilt');
}
{
 // A slow, careful tilt (about 34° per second) is followed too.
 const frames=stream({tiltDeg:0,seconds:6,turn:{start:3,seconds:1,axis:[0,0,1],rate:.6}});
 assert(Math.abs(frames.at(-1).axis[1]-Math.cos(.6))<.06,'a slow tilt lands true');
 const mid=frames.find(f=>angle(f.trueUp,frames[0].trueUp)>rad(20));
 assert(deg(angle(frames[0].axis,frames[frames.indexOf(mid)+6].axis))>10,'and is visible while it happens');
}
// 3. The big ball glides changes like the lobby ball, at any refresh rate.
{
 const at60={shown:null,at:null},at120={shown:null,at:null};
 ux.smoothAlignmentAxis(at60,[0,1,0],0);ux.smoothAlignmentAxis(at120,[0,1,0],0);
 const target=[1,0,0];let a,b;
 for(let t=1;t<=6;t++)a=ux.smoothAlignmentAxis(at60,target,t*1000/60);
 for(let t=1;t<=12;t++)b=ux.smoothAlignmentAxis(at120,target,t*1000/120);
 assert(angle(a,b)<rad(2),'60 Hz and 120 Hz screens glide the same');
 assert(a[0]>.6&&a[0]<.999,'a change glides over about a tenth of a second');
 const gap={shown:[0,1,0],at:0};assert.deepEqual(ux.smoothAlignmentAxis(gap,target,2000),target,'after a gap, show the pose directly');
}
console.log('Alignment steady ball: wobbly hand holds stay still at any tilt and red side up, real turns still show fast and land true, smooth glide passed.');

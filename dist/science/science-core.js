/* Science Lab measurements. Pure functions and small state machines fed by the
   same calibrated Ball2 samples every game receives (accel in m/s², gyro in
   rad/s, 800 Hz sample clock). Nothing here touches Bluetooth, the DOM or
   storage, so the numbers can be checked with plain Node tests.

   What is measured and what is calculated:
   - Drop: the free-fall time is counted on the sample clock while the ball
     reads under 0.35 g. Height (½·g·t²) and landing speed (g·t) are
     calculated from that time. Speed during the fall is integrated from the
     sensor as ∫(g − |a|)dt.
   - Spin: RPM is the gyro's rotation rate. Each axis tops out near 760 RPM.
   - Swing: speed is rotation rate × swing length (v = ω·r), so it needs the
     length from the pivot (shoulder or string top) to the ball's centre.
     Pendulum period is timed from the swing changing direction. */
(function(root,factory){
 const api=factory();
 if(typeof module==='object'&&module.exports)module.exports=api;
 else root.BallZScienceCore=api;
})(typeof globalThis!=='undefined'?globalThis:this,function(){
 'use strict';
 const G=9.81,HZ=800,TAU=Math.PI*2;
 const GYRO_LIMIT=79; // rad/s per axis before the sensor saturates
 const mag=v=>Math.hypot(v[0],v[1],v[2]);
 const rpmOf=w=>mag(w)*60/TAU;
 const finite=v=>Array.isArray(v)&&v.length===3&&v.every(Number.isFinite);
 const round=(x,d=2)=>Math.round(x*10**d)/10**d;
 const mean=list=>list.length?list.reduce((s,x)=>s+x,0)/list.length:0;
 const median=list=>{if(!list.length)return 0;const s=[...list].sort((a,b)=>a-b),m=s.length>>1;return s.length%2?s[m]:(s[m-1]+s[m])/2;};

 // A fixed-length rolling graph series, reduced from 800 Hz to `hz` points.
 // pick: 'mean' averages a bucket; 'extreme' keeps the point farthest from `centre`.
 class Series{
  constructor({seconds=8,hz=100,pick='mean',centre=0}={}){
   this.seconds=seconds;this.hz=hz;this.pick=pick;this.centre=centre;
   this.every=Math.max(1,Math.round(HZ/hz));this.max=Math.ceil(seconds*hz)+1;this.clear();
  }
  clear(){this.t=[];this.v=[];this.n=0;this.sum=0;this.best=null;this.clock=0;}
  push(value,dt=1/HZ){
   this.clock+=dt;this.n++;this.sum+=value;
   if(this.best===null||Math.abs(value-this.centre)>Math.abs(this.best-this.centre))this.best=value;
   if(this.n<this.every)return;
   this.t.push(this.clock);this.v.push(this.pick==='extreme'?this.best:this.sum/this.n);
   this.n=0;this.sum=0;this.best=null;
   if(this.t.length>this.max){this.t.shift();this.v.shift();}
  }
  snapshot(){return {t:[...this.t],v:[...this.v]};}
 }

 // ---------- Drop: free fall ----------
 const FREE_FALL_G=.35,MIN_FALL_S=.06,PRE_S=.45,POST_S=.6,REC_HZ=200;
 function createDrop({onResult=()=>{},hz=HZ}={}){
  const every=Math.round(hz/REC_HZ),pre=[];let low=0,fallSpeed=0,fallG=[],rec=null,bucket=[],count=0,still=0;
  const live={accel:new Series({seconds:6,pick:'extreme',centre:1}),speed:new Series({seconds:6})};
  function reduce(){
   // Keep the sample farthest from 1 g so a short landing spike is not smoothed away.
   let best=bucket[0];for(const p of bucket)if(Math.abs(p.g-1)>Math.abs(best.g-1))best=p;
   const out={g:best.g,v:bucket[bucket.length-1].v,low:bucket.some(p=>p.low)};bucket=[];return out;
  }
  function finish(){
   const r=rec;rec=null;
   const t=r.lowSamples/hz,startIndex=r.preLength;
   const points=r.points,dt=1/REC_HZ;
   const time=points.map((_,i)=>round((i-startIndex)*dt,4));
   const result={
    kind:'drop',fallTime:t,height:.5*G*t*t,landingSpeed:G*t,
    measuredLandingSpeed:r.speedAtImpact,meanFallG:mean(r.fallG),landingPeakG:r.peakG,
    trace:{time,accel:points.map(p=>round(p.g,3)),speed:points.map(p=>round(p.v,3)),fall:points.map(p=>p.low)},
    fallStart:0,fallEnd:t
   };
   onResult(result);
  }
  function push(a,dt=1/hz){
   if(!finite(a))return;
   const gs=mag(a)/G,isLow=gs<FREE_FALL_G;
   still=Math.abs(gs-1)<.12?still+1:0;
   if(isLow){low++;fallSpeed+=(G-mag(a))*dt;fallG.push(gs);}
   // After landing the speed graph drops to zero, even through small bounces.
   const landed=!!rec&&rec.phase==='after',speed=isLow&&!landed?fallSpeed:0;
   const point={g:gs,v:speed,low:isLow&&!landed};
   live.accel.push(gs,dt);live.speed.push(speed,dt);
   if(rec){
    if(rec.phase==='fall'){
     if(isLow){rec.lowSamples=low;}
     else if(low<Math.ceil(MIN_FALL_S*hz)){rec=null;}
     else{rec.phase='after';rec.speedAtImpact=fallSpeed;rec.fallG=fallG;rec.after=Math.ceil(POST_S*hz);}
    }
    if(rec&&rec.phase==='after'){rec.peakG=Math.max(rec.peakG,gs);if(--rec.after<=0){bucket.push(point);rec.points.push(reduce());finish();}}
   }
   if(!isLow&&(!rec||rec.phase!=='after')){low=0;fallSpeed=0;fallG=[];}
   bucket.push(point);
   if(++count>=every){count=0;const p=reduce();if(rec)rec.points.push(p);else{pre.push(p);if(pre.length>PRE_S*REC_HZ)pre.shift();}}
   if(isLow&&!rec&&low===1){rec={phase:'fall',points:[...pre],preLength:pre.length,lowSamples:1,peakG:0,speedAtImpact:0,fallG:[]};}
  }
  return {push,live,reset(){low=0;fallSpeed=0;fallG=[];rec=null;bucket=[];count=0;pre.length=0;live.accel.clear();live.speed.clear();},
   get falling(){return !!rec&&rec.phase==='fall'&&low>=Math.ceil(MIN_FALL_S*hz);},get still(){return still>hz*.3;}};
 }
 // Gravity from a measured drop height: h = ½·g·t² so g = 2h/t².
 const gravityFromDrop=(heightM,fallTime)=>heightM>0&&fallTime>0?2*heightM/(fallTime*fallTime):null;

 // ---------- Spin: RPM over time ----------
 function createSpin({onResult=()=>{},hz=HZ,startRPM=30,stopRPM=12,quietS=.6}={}){
  let session=null,quiet=0;
  const live={rpm:new Series({seconds:10}),turns:new Series({seconds:10})};
  let liveTurns=0;
  function push(w,dt=1/hz){
   if(!finite(w))return;
   const rpm=rpmOf(w),sat=w.some(x=>Math.abs(x)>=GYRO_LIMIT);
   if(rpm>=startRPM)liveTurns+=rpm/60*dt;
   live.rpm.push(rpm,dt);live.turns.push(liveTurns,dt);
   if(!session&&rpm>=startRPM){session={t:0,turns:0,peak:0,sum:0,n:0,sat:false,rpm:new Series({seconds:60,hz:50}),turnsTrace:new Series({seconds:60,hz:50})};quiet=0;}
   if(!session)return;
   session.t+=dt;session.turns+=rpm/60*dt;session.peak=Math.max(session.peak,rpm);session.sat=session.sat||sat;
   if(rpm>=stopRPM){session.sum+=rpm;session.n++;}
   session.rpm.push(rpm,dt);session.turnsTrace.push(session.turns,dt);
   quiet=rpm<stopRPM?quiet+dt:0;
   if(quiet>=quietS)end();
  }
  function end(){
   {const s=session;session=null;if(!s)return;
    if(s.turns<.75)return; // a nudge, not a spin
    const r=s.rpm.snapshot(),tt=s.turnsTrace.snapshot();
    onResult({kind:'spin',peakRPM:s.peak,averageRPM:s.n?s.sum/s.n:0,turns:s.turns,duration:Math.max(0,s.t-quiet),saturated:s.sat,
     trace:{time:r.t.map(x=>round(x,3)),rpm:r.v.map(x=>round(x,1)),turns:tt.v.map(x=>round(x,2))}});
   }
  }
  return {push,live,end,reset(){session=null;quiet=0;liveTurns=0;live.rpm.clear();live.turns.clear();},get spinning(){return !!session;}};
 }

 // ---------- Swing: speed and pendulum period ----------
 function createSwing({onResult=()=>{},hz=HZ,length=.6}={}){
  let L=length,axis=null,sign=0,crossings=[],clock=0,session=null,quiet=0,lastSigned=0;
  const live={accel:new Series({seconds:8,pick:'extreme',centre:1}),speed:new Series({seconds:8})};
  function trackAxis(w){
   // Follow the main rotation axis, folding opposite swings onto one direction.
   const m=mag(w);if(m<.5)return;
   const u=w.map(x=>x/m);
   if(!axis){axis=u;return;}
   const d=u[0]*axis[0]+u[1]*axis[1]+u[2]*axis[2],s=d<0?-1:1,k=.01;
   const next=axis.map((x,i)=>x*(1-k)+s*u[i]*k),n=mag(next)||1;axis=next.map(x=>x/n);
  }
  function push(a,w,dt=1/hz){
   if(!finite(a)||!finite(w))return;
   clock+=dt;trackAxis(w);
   const omega=mag(w),speed=omega*L,gs=mag(a)/G;
   live.accel.push(gs,dt);live.speed.push(speed,dt);
   const signed=axis?w[0]*axis[0]+w[1]*axis[1]+w[2]*axis[2]:0;lastSigned=signed;
   // Direction changes with hysteresis; two changes make one full swing.
   if(signed>.4&&sign<=0){if(sign<0)crossings.push(clock);sign=1;}
   else if(signed<-.4&&sign>=0){if(sign>0)crossings.push(clock);sign=-1;}
   if(!session&&omega>.9){session={t:0,peakSpeed:0,peakG:0,startCross:crossings.length,accel:new Series({seconds:60,hz:50,pick:'extreme',centre:1}),speed:new Series({seconds:60,hz:50}),omega:new Series({seconds:60,hz:50})};quiet=0;}
   if(!session)return;
   session.t+=dt;session.peakSpeed=Math.max(session.peakSpeed,speed);session.peakG=Math.max(session.peakG,gs);
   session.accel.push(gs,dt);session.speed.push(speed,dt);session.omega.push(signed,dt);
   quiet=omega<.35?quiet+dt:0;
   if(quiet>=1.2)end();
  }
  function periods(from=0){
   const c=crossings.slice(from),out=[];
   for(let i=2;i<c.length;i++)out.push(c[i]-c[i-2]);
   return out;
  }
  function end(){
   const s=session;session=null;if(!s)return;
   const p=periods(s.startCross),T=median(p);
   if(s.peakSpeed<.15)return;
   const a=s.accel.snapshot(),v=s.speed.snapshot(),o=s.omega.snapshot();
   onResult({kind:'swing',length:L,peakSpeed:s.peakSpeed,peakG:s.peakG,swings:Math.floor((crossings.length-s.startCross)/2),period:T||null,
    gravity:T>0?gravityFromPendulum(L,T):null,duration:Math.max(0,s.t-quiet),
    trace:{time:a.t.map(x=>round(x,3)),accel:a.v.map(x=>round(x,3)),speed:v.v.map(x=>round(x,3)),omega:o.v.map(x=>round(x,3))}});
   crossings=[];
  }
  return {push,live,end,setLength(m){if(m>0)L=m;},get length(){return L;},get swinging(){return !!session;},get signedRate(){return lastSigned;},
   get currentPeriod(){const p=periods(session?session.startCross:0);return p.length?median(p.slice(-4)):null;},
   get swingCount(){return session?Math.floor((crossings.length-session.startCross)/2):0;},
   reset(){axis=null;sign=0;crossings=[];clock=0;session=null;quiet=0;live.accel.clear();live.speed.clear();}};
 }
 // Small-angle pendulum: T = 2π·√(L/g) so g = 4π²·L/T².
 const gravityFromPendulum=(lengthM,period)=>lengthM>0&&period>0?4*Math.PI*Math.PI*lengthM/(period*period):null;

 // ---------- Bounce: energy kept on every bounce ----------
 // The first free fall gives the drop height (½·g·t²). Each bounce after it is
 // a short flight up and back down; its airtime t gives the bounce height
 // g·t²/8. Comparing heights shows how much energy each hit keeps, and the
 // ratio of speeds is the coefficient of restitution e (bounciness).
 const BOUNCE_MIN_S=.03,BOUNCE_END_S=.9;
 function createBounce({onResult=()=>{},hz=HZ}={}){
  let low=0,clock=0,lowStart=0,session=null,peak=0;
  const pre=[],every=Math.round(hz/REC_HZ);let bucket=[],count=0;
  const live={accel:new Series({seconds:6,pick:'extreme',centre:1})};
  function push(a,dt=1/hz){
   if(!finite(a))return;
   clock+=dt;const gs=mag(a)/G,isLow=gs<FREE_FALL_G;
   live.accel.push(gs,dt);
   bucket.push(gs);
   if(++count>=every){count=0;let best=bucket[0];for(const x of bucket)if(Math.abs(x-1)>Math.abs(best-1))best=x;bucket=[];
    if(session){if(session.points.length<REC_HZ*12)session.points.push(best);}else{pre.push(best);if(pre.length>1.6*REC_HZ)pre.shift();}}
   if(isLow){if(low===0)lowStart=clock-dt;low++;return;}
   if(low){
    const dur=low/hz,start=lowStart;low=0;
    if(!session&&dur>=MIN_FALL_S){session={fall:dur,release:start,flights:[],peaks:[],lastEnd:clock,points:[...pre],preLength:pre.length};peak=0;}
    else if(session&&dur>=BOUNCE_MIN_S){session.peaks.push(peak);peak=0;session.flights.push({start:start-session.release,airtime:dur});session.lastEnd=clock;}
   }
   if(session){peak=Math.max(peak,gs);if(clock-session.lastEnd>BOUNCE_END_S)finish();}
  }
  function finish(){
   const s=session;session=null;if(!s)return;
   s.peaks.push(peak);peak=0;
   const h0=.5*G*s.fall*s.fall;let prev=h0,prevT=null;
   const bounces=s.flights.map((f,i)=>{
    const h=G*f.airtime*f.airtime/8,kept=prev>0?h/prev:0,e=prevT===null?f.airtime/(2*s.fall):f.airtime/prevT;
    const out={n:i+1,start:f.start,airtime:f.airtime,height:h,kept,e,energyLost:1-kept,impactG:s.peaks[i]};prev=h;prevT=f.airtime;return out;
   });
   // Recording starts at the first landing, with the fall kept in the buffer
   // before it, so time 0 (the let-go) sits one fall time before that landing.
   const dt=1/REC_HZ,time=s.points.map((_,i)=>round(s.fall+(i-s.preLength)*dt,4));
   // Height path worked out from the timing: the fall, then a parabola per bounce.
   const height=time.map(t=>{
    if(t<0)return h0;if(t<=s.fall)return Math.max(0,h0-.5*G*t*t);
    for(const b of bounces){if(t>=b.start&&t<=b.start+b.airtime){const u=t-b.start,v0=G*b.airtime/2;return Math.max(0,v0*u-.5*G*u*u);}}
    return 0;
   });
   onResult({kind:'bounce',fallTime:s.fall,dropHeight:h0,bounces,count:bounces.length,
    meanE:bounces.length?mean(bounces.map(b=>b.e)):null,meanKept:bounces.length?mean(bounces.map(b=>b.kept)):null,
    trace:{time,accel:s.points.map(x=>round(x,3)),height:height.map(x=>round(x,4))}});
  }
  return {push,live,end:finish,reset(){low=0;clock=0;session=null;peak=0;pre.length=0;bucket=[];count=0;live.accel.clear();},
   get bouncing(){return !!session;},get count(){return session?session.flights.length:0;}};
 }

 // ---------- Throw: height and launch speed from hangtime ----------
 // A toss that is caught at the height it left the hand rises for half the
 // hangtime and falls for the other half, so height = g·t²/8 and launch
 // speed = g·t/2. Both are calculated from the timed flight.
 const THROW_MIN_S=.1;
 function createThrow({onResult=()=>{},hz=HZ}={}){
  let low=0,lowSpin=0,lowSpinSum=0,clock=0,rec=null,after=0;
  const pre=[],every=Math.round(hz/REC_HZ);let bucket=[],count=0;
  const live={accel:new Series({seconds:6,pick:'extreme',centre:1}),rpm:new Series({seconds:6})};
  function push(a,w,dt=1/hz){
   if(!finite(a))return;
   clock+=dt;const gs=mag(a)/G,rpm=finite(w)?rpmOf(w):0,isLow=gs<FREE_FALL_G;
   live.accel.push(gs,dt);live.rpm.push(rpm,dt);
   bucket.push(gs);
   if(++count>=every){count=0;let best=bucket[0];for(const x of bucket)if(Math.abs(x-1)>Math.abs(best-1))best=x;bucket=[];
    if(rec)rec.points.push(best);else{pre.push(best);if(pre.length>.6*REC_HZ)pre.shift();}}
   if(rec&&rec.after){rec.catchG=Math.max(rec.catchG,gs);if(--rec.after<=0)finish();return;}
   if(isLow){if(low===0&&!rec){rec={points:[...pre],preLength:pre.length,launchG:Math.max(...pre,1),catchG:0,after:0};}low++;lowSpin=Math.max(lowSpin,rpm);lowSpinSum+=rpm;return;}
   if(low){
    const dur=low/hz,peak=lowSpin,avg=lowSpinSum/low;low=0;lowSpin=0;lowSpinSum=0;
    if(dur>=THROW_MIN_S&&rec){rec.hangtime=dur;rec.peakRPM=peak;rec.meanRPM=avg;rec.after=Math.ceil(.5*hz);rec.catchG=gs;}
    else rec=null;
   }
  }
  function finish(){
   const r=rec;rec=null;if(!r||!r.hangtime)return;
   const T=r.hangtime,v0=G*T/2,h=G*T*T/8,dt=1/REC_HZ;
   const time=r.points.map((_,i)=>round((i-r.preLength)*dt,4));
   onResult({kind:'throw',hangtime:T,height:h,launchSpeed:v0,launchG:r.launchG,catchG:r.catchG,peakRPM:r.peakRPM,meanRPM:r.meanRPM,
    trace:{time,accel:r.points.map(x=>round(x,3)),height:time.map(t=>t<0||t>T?0:round(Math.max(0,v0*t-.5*G*t*t),4)),velocity:time.map(t=>t<0||t>T?null:round(v0-G*t,3))}});
  }
  return {push,live,reset(){low=0;lowSpin=0;lowSpinSum=0;clock=0;rec=null;pre.length=0;bucket=[];count=0;live.accel.clear();live.rpm.clear();},
   get flying(){return !!rec&&!rec.after&&low>=Math.ceil(THROW_MIN_S*hz);}};
 }

 // ---------- Trial statistics ----------
 // Mean, sample standard deviation (n−1) and standard error for error bars.
 function summarize(values){
  const v=values.filter(Number.isFinite),n=v.length;
  if(!n)return {n:0,mean:NaN,sd:NaN,se:NaN,min:NaN,max:NaN,spreadPct:NaN};
  const m=mean(v),sd=n>1?Math.sqrt(v.reduce((s,x)=>s+(x-m)**2,0)/(n-1)):0;
  return {n,mean:m,sd,se:sd/Math.sqrt(n),min:Math.min(...v),max:Math.max(...v),spreadPct:m?sd/Math.abs(m)*100:NaN};
 }
 function groupTrials(trials,value,label=t=>t.label||'Trials'){
  const groups=new Map();
  for(const t of trials){const k=String(label(t)).trim()||'Trials';if(!groups.has(k))groups.set(k,[]);groups.get(k).push(t);}
  return [...groups].map(([name,list])=>({name,trials:list,...summarize(list.map(value))}));
 }

 // ---------- Explore: every channel the ball gives ----------
 // Raw axes come straight from the sensor. Orientation is this lab's own
 // gyro integration with gentle gravity correction (no magnetometer, so the
 // heading slowly drifts). Gravity-free motion and up/down speed come from
 // that orientation and are estimates; speed resets whenever the ball rests.
 const DEG=180/Math.PI;
 const CHANNELS=[
  {id:'ax',label:'Accel X',unit:'m/s²',group:'accel',color:'#f45166'},
  {id:'ay',label:'Accel Y',unit:'m/s²',group:'accel',color:'#b9fa66'},
  {id:'az',label:'Accel Z',unit:'m/s²',group:'accel',color:'#67d9ff'},
  {id:'gforce',label:'G-force',unit:'g',group:'gforce',color:'#ffd166'},
  {id:'gx',label:'Rotation X',unit:'°/s',group:'gyro',color:'#f45166'},
  {id:'gy',label:'Rotation Y',unit:'°/s',group:'gyro',color:'#b9fa66'},
  {id:'gz',label:'Rotation Z',unit:'°/s',group:'gyro',color:'#67d9ff'},
  {id:'rpm',label:'Spin',unit:'RPM',group:'rpm',color:'#c792ff'},
  {id:'motion',label:'Motion (no gravity)',unit:'m/s²',group:'motion',color:'#ff9f5a'},
  {id:'vertical',label:'Up/down accel',unit:'m/s²',group:'motion',color:'#67d9ff'},
  {id:'vspeed',label:'Up/down speed',unit:'m/s',group:'vspeed',color:'#5ef2c2'},
  {id:'jerk',label:'Jerk',unit:'g/s',group:'jerk',color:'#ff6fae'},
  {id:'tilt',label:'Tilt',unit:'°',group:'angle',color:'#9ad1ff'},
  {id:'heading',label:'Heading change',unit:'°',group:'angle',color:'#ffd166'},
  {id:'turns',label:'Total turns',unit:'turns',group:'turns',color:'#c792ff'}
 ];
 const qmul=(a,b)=>[a[0]*b[0]-a[1]*b[1]-a[2]*b[2]-a[3]*b[3],a[0]*b[1]+a[1]*b[0]+a[2]*b[3]-a[3]*b[2],a[0]*b[2]-a[1]*b[3]+a[2]*b[0]+a[3]*b[1],a[0]*b[3]+a[1]*b[2]-a[2]*b[1]+a[3]*b[0]];
 const qnorm=q=>{const m=Math.hypot(...q)||1;return q.map(x=>x/m);};
 // Rotate a sensor-frame vector into the room frame (+Y is up).
 const qrot=(q,v)=>{const r=qmul(qmul(q,[0,...v]),[q[0],-q[1],-q[2],-q[3]]);return [r[1],r[2],r[3]];};
 function alignUp(a){
  // Shortest rotation that turns the measured "up" onto room +Y.
  const m=mag(a)||1,u=a.map(x=>x/m),c=u[1],axis=[u[2],0,-u[0]],s=Math.hypot(axis[0],axis[2]);
  if(s<1e-6)return c>0?[1,0,0,0]:[0,1,0,0];
  const ang=Math.atan2(s,c),h=ang/2,k=Math.sin(h)/s;return qnorm([Math.cos(h),axis[0]*k,0,axis[2]*k]);
 }
 function createExplorer({hz=HZ,onEvent=()=>{},seconds=10,recordSeconds=120}={}){
  let q=null,vs=0,still=0,turns=0,heading=0,lastG=null,low=0,lowSpin=0,clock=0,impactCool=0,rec=null;
  const live=Object.fromEntries(CHANNELS.map(c=>[c.id,new Series({seconds,hz:60,pick:c.id==='gforce'||c.id==='jerk'?'extreme':'mean',centre:c.id==='gforce'?1:0})]));
  const latest={};
  function orient(a,w,dt){
   if(!q){q=alignUp(a);return;}
   const half=dt/2,[gx,gy,gz]=w;
   q=qnorm(qmul(q,[1,gx*half,gy*half,gz*half]));
   const am=mag(a);
   if(Math.abs(am-G)<1.2&&mag(w)<3){
    // Nudge tilt toward the measured gravity direction.
    const up=qrot(q,a.map(x=>x/am)),err=[-up[2],0,up[0]],k=.02;
    q=qnorm(qmul([1,err[0]*k/2,0,err[2]*k/2],q));
   }
  }
  function push(a,w,dt=1/hz){
   if(!finite(a)||!finite(w))return null;
   clock+=dt;orient(a,w,dt);
   const gs=mag(a)/G,world=qrot(q,a),lin=[world[0],world[1]-G,world[2]];
   const omega=mag(w),rpm=omega*60/TAU;
   turns+=omega*dt/TAU;
   const yawRate=qrot(q,w)[1];heading+=yawRate*dt*DEG;
   still=Math.abs(gs-1)<.06&&omega<.25?still+dt:0;
   vs=still>.15?0:vs+lin[1]*dt;
   const jerk=lastG===null?0:(gs-lastG)/dt;lastG=gs;
   const up=qrot([q[0],-q[1],-q[2],-q[3]],[0,1,0]);
   const tilt=Math.acos(Math.max(-1,Math.min(1,up[1])))*DEG;
   const v={ax:a[0],ay:a[1],az:a[2],gforce:gs,gx:w[0]*DEG,gy:w[1]*DEG,gz:w[2]*DEG,rpm,motion:mag(lin),vertical:lin[1],vspeed:vs,jerk,tilt,heading,turns};
   for(const c of CHANNELS)live[c.id].push(v[c.id],dt);
   Object.assign(latest,v);
   // Events: free fall (hangtime) and impacts.
   if(gs<FREE_FALL_G){low++;lowSpin=Math.max(lowSpin,rpm);}
   else{
    if(low>=Math.ceil(.08*hz)){const t=low/hz;emit({type:'flight',time:clock,airtime:t,height:G*t*t/8,dropHeight:G*t*t/2,peakRPM:lowSpin});}
    low=0;lowSpin=0;
   }
   impactCool=Math.max(0,impactCool-dt);
   if(gs>3&&impactCool===0){impactCool=.25;emit({type:'impact',time:clock,peakG:gs});}
   else if(impactCool>0&&rec?.events.length){const e=rec.events[rec.events.length-1];if(e.type==='impact'&&gs>e.peakG)e.peakG=gs;}
   if(rec){
    rec.n++;if(rec.n>=rec.every){rec.n=0;rec.rows.push([round(clock-rec.start,4),...CHANNELS.map(c=>round(v[c.id],4))]);if(rec.rows.length>=rec.max)stop();}
   }
   return v;
  }
  function emit(e){onEvent(e);if(rec)rec.events.push({...e,time:round(e.time-rec.start,3)});}
  function start({rate=100}={}){rec={start:clock,every:Math.max(1,Math.round(hz/rate)),rate,n:0,rows:[],events:[],max:Math.ceil(recordSeconds*rate)};}
  function stop(){const r=rec;rec=null;if(!r)return null;return {rate:r.rate,columns:['time',...CHANNELS.map(c=>c.id)],rows:r.rows,events:r.events};}
  return {push,live,latest,start,stop,get recording(){return !!rec;},get recordedSeconds(){return rec?rec.rows.length/rec.rate:0;},
   reset(){q=null;vs=0;still=0;turns=0;heading=0;lastG=null;low=0;rec=null;clock=0;for(const s of Object.values(live))s.clear();}};
 }
 function stats(values){
  if(!values.length)return {min:0,max:0,mean:0};
  let min=Infinity,max=-Infinity,sum=0;for(const x of values){if(x<min)min=x;if(x>max)max=x;sum+=x;}
  return {min,max,mean:sum/values.length};
 }
 function toCSV(columns,rows,labels){
  const head=columns.map(c=>labels?.[c]||c).map(x=>/[",\n]/.test(x)?'"'+x.replace(/"/g,'""')+'"':x).join(',');
  return [head,...rows.map(r=>r.join(','))].join('\n')+'\n';
 }

 // ---------- Sample data (no ball needed) ----------
 // Realistic 800 Hz streams built from the same physics the lab explains.
 function noise(seed){let s=seed>>>0||1;return(amount)=>{s=(s*1664525+1013904223)>>>0;return((s/4294967296)-.5)*2*amount;};}
 // The bounce sample's flights: each hit keeps e² of the height.
 function bouncePlan(height,e){
  const list=[];let v=Math.sqrt(2*G*height),total=0;
  for(let i=0;i<12;i++){v*=e;const air=2*v/G;if(air<.045)break;const contact=.008+.004*i/12,peak=Math.min(30,v*8);list.push({air,contact,peak});total+=air+contact;}
  return {list,total};
 }
 function sampleStream(kind,{height=1,length=.6,seed=7,e=.75}={}){
  const n=noise(seed),dt=1/HZ;let i=0;
  const fall=Math.sqrt(2*height/G);
  const plan={
   drop:{duration:1.2+fall+1.6,at(t){
    const hold=1.2;
    if(t<hold){const wob=Math.sin(t*9)*.15;return {a:[n(.12)+wob,G+n(.15),n(.12)],g:[n(.04),n(.04),n(.04)]};}
    if(t<hold+fall){return {a:[n(.12),.15+n(.12),n(.12)],g:[.6+n(.03),n(.03),.3+n(.03)]};}
    const s=t-hold-fall;
    // Soft cushion landing: a quick spike that settles back to 1 g.
    const bump=s<.25?Math.exp(-s/.035)*(.55+.45*Math.cos(s*55))*5.5*G:0;
    return {a:[n(.2),G+bump+n(.25),n(.2)],g:[s<.25?n(1.2):n(.05),n(.05),n(.05)]};
   }},
   spin:{duration:9.5,at(t){
    const start=.8;
    if(t<start)return {a:[n(.1),G+n(.12),n(.1)],g:[n(.03),n(.03),n(.03)]};
    const s=t-start,peak=24.5,rise=Math.min(1,s/.25),w=peak*rise*Math.exp(-s/3.1);
    const spinW=w>.4?w:0,wob=spinW*.04;
    return {a:[Math.sin(s*w)*wob*.6+n(.15),G+n(.18),Math.cos(s*w)*wob*.6+n(.15)],g:[Math.sin(s*3)*wob+n(.04),spinW+n(.05),Math.cos(s*3)*wob+n(.04)]};
   }},
   swing:{duration:11,at(t){
    const start=.8,T=2*Math.PI*Math.sqrt(length/G),amp=.35;
    if(t<start)return {a:[n(.1),G+n(.12),n(.1)],g:[n(.03),n(.03),n(.03)]};
    const s=t-start,decay=Math.exp(-s/40);
    // Released from rest at amplitude: θ = θ0·cos(2πt/T).
    const th=amp*decay*Math.cos(TAU*s/T),w=-amp*decay*TAU/T*Math.sin(TAU*s/T);
    // A pendulum's accelerometer feels the string's pull: g·cosθ + L·ω².
    return {a:[n(.12),G*Math.cos(th)+length*w*w+n(.14),n(.12)],g:[n(.04),n(.04),w+n(.04)]};
   }},
   bounce:{duration:1.2+Math.sqrt(2*height/G)+bouncePlan(height,e).total+1.4,at(t){
    const hold=1.2,fall=Math.sqrt(2*height/G),plan=bouncePlan(height,e);
    if(t<hold){const wob=Math.sin(t*9)*.12;return {a:[n(.12)+wob,G+n(.15),n(.12)],g:[n(.04),n(.04),n(.04)]};}
    let s=t-hold;if(s<fall)return {a:[n(.12),.12+n(.1),n(.12)],g:[.5+n(.03),n(.03),.2+n(.03)]};
    s-=fall;
    // Each hit is a short sharp spike, then the next flight.
    for(const b of plan.list){
     if(s<b.contact){const k=Math.sin(Math.PI*s/b.contact);return {a:[n(.3),G+k*b.peak*G+n(.3),n(.3)],g:[n(1.5),n(1.5),n(1.5)]};}
     s-=b.contact;if(s<b.air)return {a:[n(.12),.12+n(.1),n(.12)],g:[.5+n(.05),n(.05),.2+n(.05)]};s-=b.air;
    }
    return {a:[n(.12),G+n(.15),n(.12)],g:[n(.03),n(.03),n(.03)]};
   }},
   throw:{duration:1.2+.2+2*Math.sqrt(2*height/G)+1.4,at(t){
    const hold=1.2,push=.2,T=2*Math.sqrt(2*height/G);
    if(t<hold)return {a:[n(.12),G+n(.15),n(.12)],g:[n(.04),n(.04),n(.04)]};
    let s=t-hold;
    // Speeding up in the hand to v0 = g·T/2, then free flight, then the catch.
    if(s<push){const v0=G*T/2,acc=v0/push;return {a:[n(.2),G+acc*1.0*(1.2-.4*Math.cos(TAU*s/push))/1.2+n(.25),n(.2)],g:[n(.3),2+n(.2),n(.3)]};}
    s-=push;if(s<T)return {a:[n(.12),.1+n(.1),n(.12)],g:[2.5+n(.05),1.4+n(.05),n(.05)]};
    s-=T;if(s<.18){const k=Math.sin(Math.PI*s/.18);return {a:[n(.3),G+k*1.6*G+n(.3),n(.3)],g:[n(.4),n(.4),n(.4)]};}
    return {a:[n(.12),G+n(.15),n(.12)],g:[n(.03),n(.03),n(.03)]};
   }},
   explore:{duration:16,at(t){
    // Hold, toss and catch, spin in the hand, then a few shakes.
    if(t<1.5)return {a:[n(.12),G+n(.15),n(.12)],g:[n(.03),n(.03),n(.03)]};
    if(t<2.0){const s=t-1.5,push=Math.sin(Math.PI*s/.5)*1.8*G;return {a:[n(.2),G+push+n(.2),n(.2)],g:[n(.1),1.5+n(.1),n(.1)]};}
    if(t<2.55)return {a:[n(.1),.12+n(.1),n(.1)],g:[3+n(.05),2+n(.05),n(.05)]};
    if(t<2.8){const s=t-2.55;return {a:[n(.3),G+Math.exp(-s/.04)*3.5*G+n(.3),n(.3)],g:[n(.6),n(.6),n(.6)]};}
    if(t<4)return {a:[n(.12),G+n(.15),n(.12)],g:[n(.03),n(.03),n(.03)]};
    if(t<9){const s=t-4,w=14*Math.sin(Math.PI*s/5);return {a:[n(.2),G+n(.2),n(.2)],g:[n(.1),w+n(.1),n(.1)]};}
    if(t<10.5)return {a:[Math.sin((t-9)*2)*2+n(.12),G*Math.cos((t-9)*1.1)+n(.15),Math.sin((t-9)*1.1)*G+n(.12)],g:[1.1+n(.03),n(.03),n(.03)]};
    if(t<13){const s=t-10.5,shake=Math.sin(TAU*4*s)*2.2*G;return {a:[shake+n(.3),G+n(.3),n(.3)],g:[n(.2),n(.2),Math.cos(TAU*4*s)*2+n(.2)]};}
    return {a:[n(.12),G+n(.15),n(.12)],g:[n(.03),n(.03),n(.03)]};
   }}
  }[kind];
  if(!plan)throw new Error('Unknown sample '+kind);
  return {duration:plan.duration,get done(){return i*dt>=plan.duration;},
   next(count){const out=[];for(let k=0;k<count&&i*dt<plan.duration;k++,i++)out.push(plan.at(i*dt));return out;}};
 }

 return {CHANNELS,createExplorer,createBounce,createThrow,summarize,groupTrials,bouncePlan,stats,toCSV,G,HZ,GYRO_LIMIT,mag,rpmOf,mean,median,round,Series,createDrop,createSpin,createSwing,gravityFromDrop,gravityFromPendulum,sampleStream};
});

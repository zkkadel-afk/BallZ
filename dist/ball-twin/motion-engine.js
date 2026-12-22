/* BallZ Motion Engine v1. Sensor-independent, local session-bound inference.
   q is device-to-world quaternion [w,x,y,z], a in m/s², gyro in rad/s.
   Absolute position/yaw/hand pose are not measured. Keep estimates bounded. */
(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.BallZMotionEngine=api;})(typeof globalThis!=='undefined'?globalThis:this,()=>{
 'use strict';
 const G=9.81,R=.0566,clamp=(v,a,b)=>Math.min(b,Math.max(a,v)),norm=v=>Math.hypot(...v),add=(a,b)=>a.map((n,i)=>n+b[i]),sub=(a,b)=>a.map((n,i)=>n-b[i]),mul=(a,k)=>a.map(n=>n*k),dot=(a,b)=>a.reduce((s,n,i)=>s+n*b[i],0),cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
 const unit=v=>mul(v,1/(norm(v)||1));
 function rotate(q,v){const [w,x,y,z]=q,t=mul(cross([x,y,z],v),2);return add(add(v,mul(t,w)),cross([x,y,z],t));}
 function finite(v,n){return Array.isArray(v)&&v.length===n&&v.every(Number.isFinite);}
 const fitPos=p=>[clamp(p[0],-.85,.85),clamp(p[1],R,2.8),clamp(p[2],-.7,.7)];
 class Session{
  constructor(){this.reset();}
  reset(){Object.assign(this,{t:0,ready:false,setupProgress:0,position:[0,R,0],velocity:[0,0,0],q:[0,0,0,1],linear:[0,0,0],residual:[0,0,0],rest:0,low:0,flight:false,flightStart:0,flightOrigin:R,flightPeak:R,lastFlight:null,lastEvent:null,eventSeq:0,events:[],state:'setup',motionTime:0,moving:false,shakeTime:0,shakeEdges:0,shakeAxis:[0,0,0],lastShake:-Infinity,shakeUntil:0,lifted:false,rawPeak:0,peakSpin:0,prevMag:G,lastImpact:-Infinity,redUp:0,captureLabel:'',records:[],recordClock:0,recording:false,trace:[],traceStart:0,traceDropped:0,rawTrace:[],rawDropped:0,orbitPose:false,avatarYaw:0,orbit:0,orbitWarm:0,orbitAngle:0,orbitSide:1,orbitRadius:.58,orbitSign:0});}
  emit(type,detail={}){const e={seq:++this.eventSeq,type,t:+this.t.toFixed(3),...detail};this.lastEvent=e;this.events.push(e);if(this.events.length>200)this.events.shift();return e;}
  startCapture(label='free play'){this.recording=true;this.trace=[];this.rawTrace=[];this.rawDropped=0;this.traceStart=this.t;this.traceDropped=0;this.captureLabel=String(label).slice(0,80);}
  stopCapture(){this.recording=false;return {schema:'ballz-motion-v1',label:this.captureLabel||'free play',units:{acceleration:'m/s²',gyro:'rad/s',time:'s',position:'estimated m'},reference:'red-up floor; bounded local pose estimate',sessionStartSeconds:this.traceStart,duration:+(this.t-this.traceStart).toFixed(3),dropped:this.traceDropped,samples:this.trace.slice(),rawSampleFields:['t','ax','ay','az','gx','gy','gz','qw','qx','qy','qz'],rawSampleRate:'native sample clock; nominal 800Hz',rawSamples:this.rawTrace.slice(),rawDropped:this.rawDropped,events:this.events.filter(e=>e.t>=this.traceStart)};}
  push(a,g,q,dt){
   if(!finite(a,3)||!finite(g,3)||!finite(q,4)||Math.abs(norm(q)-1)>.1||!Number.isFinite(dt)||dt<=0||dt>.05)return false;
   this.t+=dt;this.q=q.slice();if(this.recording){if(this.rawTrace.length<48000)this.rawTrace.push([+(this.t-this.traceStart).toFixed(5),...a.map(n=>+n.toFixed(3)),...g.map(n=>+n.toFixed(3)),...q.map(n=>+n.toFixed(5))]);else this.rawDropped++;}const am=norm(a),spin=norm(g),world=rotate(q,a),raw=sub(world,[0,G,0]),redUp=-a[1]/Math.max(am,.001);
   const steady=Math.abs(am-G)<.6&&spin<.32;
   this.redUp=redUp;
   if(!this.ready){
    if(steady&&redUp>.965){this.setupProgress=clamp(this.setupProgress+dt/.9,0,1);this.residual=add(mul(this.residual,.98),mul(raw,.02));}
    else{this.setupProgress=0;this.residual=[0,0,0];}
    if(this.setupProgress>=1){this.ready=true;this.state='floor';this.emit('reference');}
    this.record(a,g,dt);return true;
   }
   const lin=sub(raw,this.residual),strength=norm(lin);
   this.linear=add(mul(this.linear,Math.exp(-dt*32)),mul(lin,1-Math.exp(-dt*32)));
   const quiet=steady&&norm(this.linear)<.75;
   this.rest=quiet?this.rest+dt:0;
   if(this.rest>.20&&!this.flight&&this.low===0){
    this.residual=add(mul(this.residual,1-dt*.8),mul(raw,dt*.8));
    this.velocity=[0,0,0];this.moving=false;this.motionTime=0;
   }
   const wasLow=this.low, low=am<G*.35;
   if(low){this.low+=dt;this.rawPeak=Math.max(this.rawPeak,am);this.peakSpin=Math.max(this.peakSpin,spin);}
   else this.low=0;
   if(!this.flight&&this.low>=.075){
    this.flight=true;this.flightStart=this.t-this.low;this.flightOrigin=this.position[1];this.flightPeak=this.position[1];
    this.emit('flight_start');
   }
   if(this.flight&&!low){
    this.flight=false;const airtime=this.t-this.flightStart-dt;
    this.lastFlight={airtimeSeconds:airtime,equalHeightEstimateM:G*airtime*airtime/8,estimatedVerticalLaunchMps:G*airtime/2};
    this.emit('flight_end',{...this.lastFlight,postFlightG:am/G});this.rawPeak=0;this.peakSpin=0;
    // Impact is not a known catch or bounce. Stop velocity until movement resumes.
    this.velocity=[0,0,0];this.moving=false;this.motionTime=0;this.rest=0;this.lifted=this.position[1]>R+.08;
   }
   // Bound integration to short movement windows; never integrate at rest or across impacts.
   if(!this.flight&&wasLow>=.075&&!low){/* landing sample is excluded */}
   else if(this.flight||low||(!quiet&&strength>1.0)||this.moving&&this.rest<.20){
    if(!this.moving){this.moving=true;this.motionTime=0;}
    this.motionTime+=dt;
    if(this.motionTime<1.6||this.flight){
     const accel=low?[0,-G,0]:this.linear.map(v=>Math.abs(v)<.38?0:clamp(v,-22,22));
     if(!low&&am>G*3.8){this.velocity=mul(this.velocity,.45);}else{
      this.velocity=add(mul(this.velocity,Math.exp(-dt*(low?0:.45))),mul(accel,dt)).map(n=>clamp(n,-3.2,3.2));
      const next=add(this.position,mul(this.velocity,dt)),fitted=fitPos(next);
      this.velocity=this.velocity.map((v,i)=>next[i]!==fitted[i]?0:v);this.position=fitted;
     }
    }else{this.velocity=mul(this.velocity,Math.exp(-dt*10));}
   }
   if(this.flight){this.flightPeak=Math.max(this.flightPeak,this.position[1]);}
   // IMU-only shake heuristic: repeated sign reversals in dynamic acceleration.
   const d=norm(this.linear);
   if(!this.flight&&!low&&d>4.5&&am<G*3.8){
    const axis=unit(this.linear);
    if(norm(this.shakeAxis)<.1){this.shakeAxis=axis;this.shakeTime=this.t;}
    else if(dot(axis,this.shakeAxis)<-.55){
     this.shakeEdges++;this.shakeAxis=axis;
     if(this.t-this.shakeTime>1){this.shakeTime=this.t;this.shakeEdges=1;}
     if(this.shakeEdges>=2&&this.t-this.lastShake>.45){this.lastShake=this.t;this.shakeUntil=this.t+.35;this.emit('shake');this.shakeEdges=0;}
    }
   }else if(this.t-this.shakeTime>1){this.shakeEdges=0;this.shakeAxis=[0,0,0];}
   if(am>G*2.7&&this.prevMag<G*2.7&&this.t-this.lastImpact>.11){this.lastImpact=this.t;this.emit('impact',{peakG:am/G,nearEstimatedFloor:this.position[1]<R+.18});}
   this.prevMag=am;
   if(!this.lifted&&this.position[1]>R+.10){this.lifted=true;this.emit('lift');}
   if(this.lifted&&this.rest>.3&&this.position[1]<R+.055){this.lifted=false;this.emit('floor_estimate');}
   // Sustained vertical-axis rotation plus lateral centripetal acceleration suggests
   // an extended-arm/body turn, rather than a stationary wrist spin. Ambiguous by design.
   const yawRate=rotate(q,g)[1],horizontal=Math.hypot(this.linear[0],this.linear[2]);
   const rad=horizontal/Math.max(.04,yawRate*yawRate);
   const orbitEvidence=!low&&!this.flight&&this.lifted&&Math.abs(yawRate)>.62&&Math.abs(yawRate)>spin*.68&&horizontal>.18&&rad>.19&&rad<1.6&&Math.abs(this.linear[1])<3.5;
   if(orbitEvidence){
    const sign=Math.sign(yawRate);
    if(sign!==this.orbitSign){this.orbitSign=sign;this.orbitWarm=0;this.orbitAngle=0;}
    this.orbitWarm+=dt;this.orbitAngle+=yawRate*dt;
    if(!this.orbit&&this.orbitWarm>.12){
     this.orbit=1;this.orbitPose=true;this.avatarYaw+=this.orbitAngle;this.orbitSide=this.position[0]<-.08?-1:1;
     this.orbitRadius=clamp(rad,.43,.72);this.emit('turn_start',{inferred:true,radiusEstimateM:rad});
    }else if(this.orbit){this.avatarYaw+=yawRate*dt;this.orbitRadius+=(clamp(rad,.43,.72)-this.orbitRadius)*dt*2;}
   }else if(this.orbit&&Math.abs(yawRate)>.32&&this.orbitSign===Math.sign(yawRate)&&!low&&!this.flight){this.avatarYaw+=yawRate*dt;this.orbitWarm=Math.max(0,this.orbitWarm-dt);if(!this.orbitWarm)this.orbit=0;}
   else{if(this.orbit)this.emit('turn_end',{inferred:true,angleDegrees:this.orbitAngle*180/Math.PI});this.orbit=0;this.orbitWarm=0;this.orbitAngle=0;}
   if(!this.orbit&&this.moving&&strength>3.5)this.orbitPose=false;
   if(this.orbit){
    const r=this.orbitRadius*this.orbitSide,c=Math.cos(this.avatarYaw),sn=Math.sin(this.avatarYaw);
    this.position=[r*c+sn*.08,clamp(this.position[1],.85,1.55),-r*sn+c*.08];this.velocity=[0,0,0];
   }
   this.state=this.orbit?'orbit':this.flight?'flight':this.t<this.shakeUntil?'shake':spin>1.1&&d<4.5?'twist':this.moving&&d>1.3?'moving':this.lifted?'held':'floor';
   this.record(a,g,dt);return true;
  }
  record(a,g,dt){
   this.recordClock+=dt;if(this.recordClock<.02)return;this.recordClock=0;
   const f={t:+this.t.toFixed(3),p:this.position.map(n=>+n.toFixed(4)),q:this.q.map(n=>+n.toFixed(5)),state:this.state,yaw:+this.avatarYaw.toFixed(4),orbit:!!this.orbit,orbitPose:this.orbitPose};
   if(this.ready){this.records.push(f);if(this.records.length>750)this.records.shift();}
   if(this.recording){if(this.trace.length<9000)this.trace.push({...f,a:a.map(n=>+n.toFixed(3)),g:g.map(n=>+n.toFixed(3)),redUp:+(this.redUp||0).toFixed(3)});else this.traceDropped++;}
  }
  snapshot(){return {time:this.t,ready:this.ready,setupProgress:this.setupProgress,redUp:this.redUp||0,position:this.position.slice(),q:this.q.slice(),velocity:this.velocity.slice(),state:this.state,flight:this.flight,flightSeconds:this.flight?this.t-this.flightStart:0,lastFlight:this.lastFlight,lastEvent:this.lastEvent,yaw:this.avatarYaw,orbit:!!this.orbit,orbitPose:this.orbitPose,estimate:true};}
 }
 return Object.freeze({Session,rotate,G,R});
});

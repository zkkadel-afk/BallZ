/* Isolated research estimates. No game input or calibration writes. */
(function(root){
'use strict';
const PLAN=Object.freeze([
 {id:'still',title:'Stand still',instruction:'Stand on the start mark and hold Ball2 steady at chest height.',seconds:5,legs:0,x:0,z:0,control:true},
 {id:'hands',title:'Move ball, not feet',instruction:'Keep your feet planted. Gently move Ball2 left, right and back to its starting position.',seconds:6,legs:0,x:0,z:0,control:true},
 {id:'forward',title:'Walk forward',instruction:'Walk straight to the forward mark. Hold Ball2 steady and keep facing forward.',seconds:5,legs:1,x:0,z:1},
 {id:'right',title:'Step right',instruction:'Side-step right to the mark without turning your body or Ball2.',seconds:5,legs:1,x:1,z:0},
 {id:'back',title:'Step backward',instruction:'Step backward to the clear mark while keeping Ball2 and your body facing forward. Check the space first.',seconds:5,legs:1,x:0,z:-1},
 {id:'corner',title:'Walk around a corner',instruction:'Walk forward to the first mark, turn right 90°, then walk the same distance to the second mark. Stop there.',seconds:8,legs:2,x:1,z:1}
]);
const COLUMNS=['sample','receipt_ms','stage','ax','ay','az','gx','gy','gz','qw','qx','qy','qz','raw_g0','raw_g1','raw_g2','raw_a0','raw_a1','raw_a2'];
const FT=.3048,mag=v=>Math.hypot(...v),mean=xs=>xs.reduce((a,b)=>a+b,0)/xs.length;
function rotate(q,v){
 const [w,x,y,z]=q,[a,b,c]=v,t=[2*(y*c-z*b),2*(z*a-x*c),2*(x*b-y*a)];
 return [a+w*t[0]+y*t[2]-z*t[1],b+w*t[1]+z*t[0]-x*t[2],c+w*t[2]+x*t[1]-y*t[0]];
}
function smooth(xs,r){return xs.map((_,i)=>mean(xs.slice(Math.max(0,i-r),Math.min(xs.length,i+r+1))));}
function detectSteps(rows,hz){
 // Experimental vertical acceleration peak detector; independent of reference.
 // 40 Hz averaged signal suppresses packet noise. A hand motion can look
 // exactly like a footstep to an IMU, so control tests quantify false hits.
 const bin=Math.max(1,Math.round(hz/40)),period=bin/hz,series=[];
 for(let i=0;i+bin<=rows.length;i+=bin)series.push(mean(rows.slice(i,i+bin).map(r=>r.world[1])));
 const filtered=smooth(series,2),trend=smooth(filtered,16),signal=filtered.map((x,i)=>x-trend[i]),peaks=[];
 for(let i=1;i<signal.length-1;i++){
  if(signal[i]<.65||signal[i]<=signal[i-1]||signal[i]<signal[i+1])continue;
  const previous=peaks.at(-1);
  if(previous&&(i-previous.bin)*period<.32){if(signal[i]>previous.height)peaks[peaks.length-1]={bin:i,seconds:i*period,height:signal[i]};}
  else peaks.push({bin:i,seconds:i*period,height:signal[i]});
 }
 return {count:peaks.length,peaks:peaks.map(({seconds,height})=>({seconds,height})),signal:signal.map((y,i)=>[i*period,y])};
}
function reference(test,feet,steps){
 const d=Number(feet)*FT;
 return {steps,feetPerLeg:test.legs?Number(feet):0,distanceM:test.legs*d,xM:test.x*d,zM:test.z*d};
}
function analyze(rows,hz=800,options={}){
 const invalid=reason=>({valid:false,reason,steps:null,displacementM:null,directionDeg:null,path:[],quality:[]});
 if(!(hz>0)||!Array.isArray(rows)||rows.length<hz*2||rows.some(r=>r.length<13||!r.slice(0,13).every(Number.isFinite)))return invalid('Missing or incomplete motion samples');
 const dt=1/hz,points=rows.map(r=>({world:rotate(r.slice(9,13),r.slice(3,6)),gyro:r.slice(6,9),stage:r[2],q:r.slice(9,13)}));
 const start=points.filter(p=>p.stage===0),end=points.filter(p=>p.stage===2),move=points.filter(p=>p.stage===1),quality=[];
 if(start.length<hz*.75||end.length<hz*.75||move.length<hz)return invalid('Need stillness before and after the movement');
 const first=start.slice(-Math.round(hz*.75)),last=end.slice(-Math.round(hz*.75));
 const offset=[0,1,2].map(k=>mean(first.map(p=>p.world[k])));
 const still=seq=>{const center=[0,1,2].map(k=>mean(seq.map(r=>r.world[k])));return seq.filter(p=>mag(p.gyro)<.35&&Math.abs(mag(p.world)-9.81)<.8).length/seq.length>=.9 && Math.sqrt(mean(seq.map(p=>p.world.reduce((s,x,k)=>s+(x-center[k])**2,0))))<.45;};
 // Use the initial red-facing horizontal axis as forward. It is a local
 // reference, not compass north. Reject vertical red-side orientations.
 const red=first.map(p=>rotate(p.q,[0,-1,0])),f=[mean(red.map(v=>v[0])),mean(red.map(v=>v[2]))],fl=mag(f);
 if(fl<.65)return invalid('Point the red side horizontally toward the forward mark');
 const forward=f.map(x=>x/fl),right=[forward[1],-forward[0]];
 if(!still(first)||!still(last))quality.push('Start or end was not still');
 const elapsed=(rows.at(-1)[1]-rows[0][1])/1000,coverage=elapsed>0?rows.length/hz/elapsed:1;
 let gaps=0,missing=0;
 for(let i=1;i<rows.length;i++){if(rows[i][1]-rows[i-1][1]>350)gaps++;if(rows[i][0]-rows[i-1][0]>1)missing+=rows[i][0]-rows[i-1][0]-1;}
 if(options.interrupted||gaps||missing||coverage<.83||coverage>1.2)quality.push('Interrupted or uneven sensor capture');
 const steps=detectSteps(move,hz);
 // Rest-to-rest horizontal inertial integration, unlike stride-calibrated
 // distance. Removing endpoint velocity bias does NOT recover true position.
 const active=[...start.slice(-Math.round(hz*.15)),...move,...end.slice(0,Math.round(hz*.35))];
 let vx=0,vz=0;const velocities=[];
 for(const p of active){
  const a=[p.world[0]-offset[0],p.world[2]-offset[2]];
  vx+=(a[0]*right[0]+a[1]*right[1])*dt;vz+=(a[0]*forward[0]+a[1]*forward[1])*dt;
  velocities.push([vx,vz]);
 }
 const drift=Math.hypot(vx,vz);
 if(drift>.8)quality.push('Large velocity drift; distance/direction may be unreliable');
 let x=0,z=0;const path=[[0,0]],stride=Math.max(1,Math.floor(hz/10));
 for(let i=0;i<velocities.length;i++){
  const frac=(i+1)/velocities.length;
  x+=(velocities[i][0]-vx*frac)*dt;z+=(velocities[i][1]-vz*frac)*dt;
  if(i%stride===0||i===velocities.length-1)path.push([x,z]);
 }
 const displacementM=Math.hypot(x,z);
 return {valid:!quality.length,reason:quality.join('; ')||'Complete capture · still endpoints',quality,steps:steps.count,stepPeaks:steps.peaks,stepSignal:steps.signal,displacementM,xM:x,zM:z,directionDeg:displacementM>=.15?Math.atan2(x,z)*180/Math.PI:null,path,driftMps:drift,gaps,missing,coverage,duration:rows.length/hz,forward};
}
function compare(result,ref){
 if(!ref||result.steps===null)return null;
 const expectedDirection=Math.hypot(ref.xM,ref.zM)>0?Math.atan2(ref.xM,ref.zM)*180/Math.PI:null;
 return {stepError:result.steps-ref.steps,endpointErrorM:Math.hypot(result.xM-ref.xM,result.zM-ref.zM),expectedDisplacementM:Math.hypot(ref.xM,ref.zM),expectedDirectionDeg:expectedDirection,directionErrorDeg:expectedDirection===null||result.directionDeg===null?null:Math.abs(((result.directionDeg-expectedDirection+540)%360)-180)};
}
const api={PLAN,COLUMNS,rotate,analyze,reference,compare,FT};root.BallZSpatialLab=api;if(typeof module!=='undefined')module.exports=api;
})(typeof globalThis!=='undefined'?globalThis:this);

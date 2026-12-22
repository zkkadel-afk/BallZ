/* BallZ Sensor Intelligence. Additive, experimental measurements; V5 is untouched.
   All streams use calibrated units and the decoder's nominal 800 Hz sample clock. */
const I_HZ=800,I_G=9.81;
const IFlight=typeof module!=='undefined'?require('./flight-metrics.js').FlightMetrics:FlightMetrics;
const IShake=typeof module!=='undefined'?require('./motion-events.js').ShakeDetector:ShakeDetector;
const iVec=(x)=>Math.hypot(...x),iMean=(a)=>a.length?a.reduce((s,x)=>s+x,0)/a.length:0;
const iRms=(a)=>Math.sqrt(iMean(a.map(x=>x*x)));
const iMedian=a=>{const b=[...a].sort((x,y)=>x-y);return b.length?(b[(b.length-1)>>1]+b[b.length>>1])/2:NaN};
const iClamp=x=>Math.max(-1,Math.min(1,x));
const iRPM=n=>n*60/(Math.PI*2);
const iCalTests=[
 {id:'quiet',name:'Sensor baseline',group:'Foundation',duration:6,description:'Leave the ball completely still on a stable surface. Establish gravity, motion noise, gyro drift and data coverage.',metric:'gravityG',unit:'g',reference:1,tolerance:.05},
 {id:'redUp',name:'Red pole up',group:'Foundation',duration:4,description:'Hold the red hemisphere facing straight up. Keep the ball still.',metric:'redConfidence',unit:'%',reference:100,tolerance:15},
 {id:'blueUp',name:'Blue pole up',group:'Foundation',duration:4,description:'Hold the blue hemisphere facing straight up. Keep the ball still.',metric:'blueConfidence',unit:'%',reference:100,tolerance:15},
 {id:'xPlus',name:'Gravity +X',group:'Foundation',duration:4,description:'Rotate gently until the mapped X acceleration is positive and near +9.81, with Y/Z near zero. Hold this static orientation.',metric:'accelX',unit:'m/s²',reference:9.81,tolerance:.45,gravityAxis:0,sign:1},
 {id:'xMinus',name:'Gravity −X',group:'Foundation',duration:4,description:'Turn the ball to the opposite orientation so X reads near −9.81, Y/Z near zero. Hold still.',metric:'accelX',unit:'m/s²',reference:-9.81,tolerance:.45,gravityAxis:0,sign:-1},
 {id:'zPlus',name:'Gravity +Z',group:'Foundation',duration:4,description:'Turn gently until mapped Z is near +9.81 and X/Y near zero. Hold still.',metric:'accelZ',unit:'m/s²',reference:9.81,tolerance:.45,gravityAxis:2,sign:1},
 {id:'zMinus',name:'Gravity −Z',group:'Foundation',duration:4,description:'Turn to the opposite Z orientation, near −9.81 with X/Y near zero. Hold still.',metric:'accelZ',unit:'m/s²',reference:-9.81,tolerance:.45,gravityAxis:2,sign:-1},
 {id:'grooveLevel',name:'Groove orientation',group:'Foundation',duration:4,description:'Hold one red/blue pole horizontally, with the green groove vertical. Keep it still.',metric:'tiltDeg',unit:'°',reference:0,tolerance:8},
 {id:'tilt45',name:'Known tilt',group:'Foundation',duration:4,description:'Match the pole axis to an independently measured angle above the horizontal. Hold still. A protractor or phone level can provide the reference.',metric:'tiltDeg',unit:'°',reference:45,tolerance:8},
 {id:'red',name:'Red impact signature',group:'Touch',duration:10,description:'Make five gentle, clearly separated taps on the red hemisphere.',metric:'redTaps',unit:'taps',reference:5,tolerance:0},
 {id:'blue',name:'Blue impact signature',group:'Touch',duration:10,description:'Make five gentle, clearly separated taps on the blue hemisphere.',metric:'blueTaps',unit:'taps',reference:5,tolerance:0},
 {id:'groove',name:'Green groove signature',group:'Touch',duration:10,description:'Tap directly on the green groove five times, with pauses.',metric:'grooveTaps',unit:'taps',reference:5,tolerance:0},
 {id:'lightRed',name:'Gentle red sensitivity',group:'Touch',duration:10,description:'Make five very gentle, separated taps on red. Record any missed detections; do not increase force just to get a response.',metric:'redTaps',unit:'taps',reference:5,tolerance:0},
 {id:'lightBlue',name:'Gentle blue sensitivity',group:'Touch',duration:10,description:'Make five very gentle, separated taps on blue. This tests the low-intensity limit.',metric:'blueTaps',unit:'taps',reference:5,tolerance:0},
 {id:'lightGroove',name:'Gentle groove sensitivity',group:'Touch',duration:10,description:'Make five very gentle taps directly on the groove, allowing a pause between them.',metric:'grooveTaps',unit:'taps',reference:5,tolerance:0},
 {id:'double',name:'Double-tap rhythm',group:'Touch',duration:10,description:'Tap the red side twice quickly, then pause. Repeat for three pairs.',metric:'doubleTaps',unit:'pairs',reference:3,tolerance:0},
 {id:'shake',name:'Shake versus impact',group:'Touch',duration:8,description:'Hold the ball securely and shake it back and forth three times with a pause between each group.',metric:'shakes',unit:'groups',reference:3,tolerance:0},
 {id:'spin',name:'Known rotations',group:'Rotation',duration:10,description:'Keep a secure grip and rotate about one fixed axis through a known number of turns. Start and finish still.',metric:'turns',unit:'turns',reference:3,tolerance:.35},
 {id:'spinX',name:'X-axis gyro scale',group:'Rotation',duration:10,description:'Rotate the ball around its mapped X axis for three known turns. Use the live gyro axes to identify the axis, then rotate smoothly.',metric:'turns',unit:'turns',reference:3,tolerance:.35,gyroAxis:0},
 {id:'spinY',name:'Y-axis gyro scale',group:'Rotation',duration:10,description:'Rotate around the red-to-blue pole axis for three known full turns. Start and finish still.',metric:'turns',unit:'turns',reference:3,tolerance:.35,gyroAxis:1},
 {id:'spinZ',name:'Z-axis gyro scale',group:'Rotation',duration:10,description:'Rotate around the mapped Z axis for three known full turns. Use the live gyro axes to identify the axis.',metric:'turns',unit:'turns',reference:3,tolerance:.35,gyroAxis:2},
 {id:'tumble',name:'Multi-axis tumble',group:'Rotation',duration:8,description:'Rotate the ball slowly in changing directions without releasing it. We will characterize multi-axis motion and orientation drift.',metric:'axisCoherence',unit:'%',optional:true},
 {id:'flight',name:'Airtime & height',group:'Flight',duration:12,description:'Make three small upward tosses, safely catch at the release height, and pause between them. Measure rise independently with a reference marker or slow-motion video.',metric:'riseCm',unit:'cm',optional:true,tolerance:12},
 {id:'airtime',name:'Timing reference',group:'Flight',duration:12,description:'Make three small upward tosses at the same height. Use slow-motion video to measure typical release-to-catch time.',metric:'airtimeS',unit:'s',optional:true,tolerance:.06},
 {id:'catch',name:'Landing & catch signature',group:'Flight',duration:12,description:'Perform three small gentle tosses and catches. No hard throws or drops. We will inspect flight endings and impact acceleration.',metric:'flights',unit:'flights',reference:3,tolerance:0},
 {id:'roll',name:'Groove roll distance',group:'Translation',duration:10,description:'Measure the ball circumference and a short distance on a flat, clear surface. Roll it gently along the green groove along that distance without slipping.',metric:'rollCm',unit:'cm',optional:true,tolerance:15},
 {id:'lift',name:'Controlled vertical translation',group:'Translation',duration:6,description:'Hold still, move the ball upward slowly without rotating to a measured reference, then hold still. Keep a secure grip; do not toss.',metric:'displacementCm',unit:'cm',optional:true,tolerance:15},
 {id:'slide',name:'Rest-to-rest translation',group:'Translation',duration:6,description:'Hold the ball still for at least one second, move it horizontally without rotating to a measured marker, then hold it still until recording ends.',metric:'displacementCm',unit:'cm',optional:true,tolerance:15},
 {id:'discovery',name:'Freeform motion discovery',group:'Discovery',duration:15,description:'Record any safe, distinctive sequence of movements. Note exactly what you did and when; we will use the waveform to investigate signatures not captured by the existing classifiers.',metric:'peakG',unit:'g',optional:true},
];
const I_LABELS={peakG:'Peak acceleration',gravityG:'Mean acceleration',accelX:'Stable mean X acceleration',accelZ:'Stable mean Z acceleration',redConfidence:'Red-up stable samples',blueConfidence:'Blue-up stable samples',tiltDeg:'Pole angle above horizontal',redTaps:'Red taps',blueTaps:'Blue taps',grooveTaps:'Groove taps',doubleTaps:'Double taps',shakes:'Shake episodes',turns:'Angular travel',axisCoherence:'Single-axis consistency',riseCm:'Median estimated rise',airtimeS:'Median airtime',flights:'Flight candidates',rollCm:'Estimated roll distance',displacementCm:'Experimental displacement'};
/* Input rows: body accel[0:3], bias-corrected gyro[3:6], world accel[6:9],
   world pole Y [9], body-up Y [10], body->world quaternion [11:15]. */
function iStill(row){return iVec(row.slice(3,6))<.30&&Math.abs(iVec(row.slice(0,3))/I_G-1)<.12;}
function iDisplacement(rows,hz=I_HZ){
 const quiet=Math.ceil(hz*.5);if(rows.length<quiet*3)return {valid:false,reason:'Capture is too short'};
 const start=rows.slice(0,quiet),end=rows.slice(-quiet);
 if(start.filter(iStill).length/quiet<.9||end.filter(iStill).length/quiet<.9)return {valid:false,reason:'Start and end must be still'};
 const world=(r,k)=>r.length>=21?r[k+18]:r[k+6];
 const offset=[0,1,2].map(k=>iMean(start.map(r=>world(r,k))));const velocities=[];let v=[0,0,0];
 const dt=1/hz;
 for(const row of rows){for(let k=0;k<3;k++)v[k]+=(world(row,k)-offset[k])*dt;velocities.push([...v]);}
 const drift=iVec(v),duration=rows.length*dt;
 const distance=[0,0,0];let maxSpeed=0;
 for(let n=0;n<velocities.length;n++){
  const f=(n+1)/velocities.length,corrected=velocities[n].map((x,k)=>x-v[k]*f);
  maxSpeed=Math.max(maxSpeed,iVec(corrected));
  for(let k=0;k<3;k++)distance[k]+=corrected[k]*dt;
 }
 return {valid:drift<.75&&duration<=10,reason:drift<.75?'Short rest-to-rest estimate, drift corrected':'Excess drift; repeat without rotating',displacementCm:iVec(distance)*100,peakMps:maxSpeed,terminalDriftMps:drift,vectorM:distance};
}
function iSummarize(rows,events,circumferenceCm,hz=I_HZ,elapsedSeconds=null){
 let gs=[],rpm=[],turns=0,roll=0,axis=[0,0,0],up=[0,0,0],stable=0,redUp=0,blueUp=0,tilts=[],low=0,flightStart=0,lastFlight=null,flights=[];
 let previous=null,edgePeak=0;
 for(let n=0;n<rows.length;n++){
  const r=rows[n],a=r.slice(0,3),g=r.slice(3,6),am=iVec(a)/I_G,flightAm=r.length>=21?iVec(r.slice(15,18))/I_G:am,sp=iVec(g);gs.push(am);rpm.push(iRPM(sp));
  if(previous)edgePeak=Math.max(edgePeak,iVec(a.map((x,k)=>x-previous[k]))/I_G);previous=a;
  if(iStill(r)){stable++;const y=r[10];if(y<-.85)redUp++;if(y>.85)blueUp++;tilts.push(Math.asin(Math.abs(iClamp(r[9])))*180/Math.PI);for(let k=0;k<3;k++)up[k]+=a[k];}
  if(sp>1.5){turns+=sp/hz/(2*Math.PI);for(let k=0;k<3;k++)axis[k]+=g[k]/hz;if(Math.abs(g[1])/sp>.8&&Math.abs(r[9])<.35)roll+=sp/hz/(2*Math.PI);}
  if(flightAm<.35){if(!low)flightStart=n;low++;}
  else if(low){if(low>=hz*.10){const t=low/hz;lastFlight={startSample:flightStart,endSample:n,airtimeSeconds:t,riseCm:I_G*t*t/8*100,verticalLaunchMps:I_G*t/2,landingPeakG:flightAm};flights.push(lastFlight);}low=0;}
  if(lastFlight&&n-lastFlight.endSample<hz*.15)lastFlight.landingPeakG=Math.max(lastFlight.landingPeakG,flightAm);
 }
 const stableRows=rows.filter(iStill),aMean=[0,1,2].map(i=>iMean(stableRows.map(r=>r[i]))),gMean=[0,1,2].map(i=>iMean(stableRows.map(r=>r[i+3]))),gNoise=iRms(stableRows.map(r=>iVec(r.slice(3,6).map((v,k)=>v-gMean[k]))));
 const first=rows[0],last=rows.at(-1),driftDeg=first&&last?2*Math.acos(Math.min(1,Math.abs(first.slice(11,15).reduce((s,v,k)=>s+v*last[k+11],0))))*180/Math.PI:NaN;
 const move=iDisplacement(rows,hz),counts=k=>events.filter(e=>e.kind===k).length;
 const gravityMean=iMean(gs);
 const duration=rows.length/hz,spatial=Number(circumferenceCm)>0?roll*Number(circumferenceCm):null;
 const metric={gravityG:gravityMean,accelX:stableRows.length?aMean[0]:null,accelZ:stableRows.length?aMean[2]:null,meanBodyAccelMps2:stableRows.length?aMean:null,meanGyroRps:stableRows.length?gMean:null,integratedGyroRad:axis,noiseG:Math.sqrt(iMean(gs.map(v=>(v-gravityMean)**2))),gyroBiasMagnitude:iVec(gMean),gyroNoiseRps:gNoise,staticFraction:stable/Math.max(1,rows.length),redConfidence:100*redUp/Math.max(1,stable),blueConfidence:100*blueUp/Math.max(1,stable),tiltDeg:tilts.length?iMean(tilts):null,turns,peakRPM:rpm.length?Math.max(...rpm):0,axisCoherence:turns>0?Math.min(100,iVec(axis)/(turns*2*Math.PI)*100):null,rollTurns:roll,rollCm:spatial,redTaps:counts('red'),blueTaps:counts('blue'),grooveTaps:counts('groove'),doubleTaps:counts('double'),shakes:counts('shake'),flights:flights.length,riseCm:flights.length?iMedian(flights.map(f=>f.riseCm)):null,airtimeS:flights.length?iMedian(flights.map(f=>f.airtimeSeconds)):null,verticalLaunchMps:flights.length?iMedian(flights.map(f=>f.verticalLaunchMps)):null,peakG:gs.length?Math.max(...gs):0,edgePeakG:edgePeak,orientationDriftDeg:driftDeg,displacementCm:move.valid?move.displacementCm:null,peakTranslationMps:move.valid?move.peakMps:null,sampleCount:rows.length,nominalDuration:duration,observedRateHz:elapsedSeconds>0?rows.length/elapsedSeconds:null,flightsDetail:flights,translation:move};
 return metric;
}
function iEvaluate(test,summary,ref,complete){
 const v=summary[test.metric],numeric=Number.isFinite(v);
 if(!complete)return {state:'partial',message:'Partial capture. Repeat this test before using the result.'};
 if(!numeric)return {state:'review',message:'The test did not produce a usable measurement.'};
 if(test.group==='Foundation'&&summary.staticFraction<.90)return {state:'review',actual:v,reference:ref,message:'Too much movement during a stationary reference. Hold still and repeat.'};
 if(test.group==='Flight'&&summary.flights!==3)return {state:'review',actual:v,reference:ref,message:'Expected three separate flight candidates. Review the signatures before treating this as a match.'};
 if(test.id.startsWith('spin')&&summary.axisCoherence<80)return {state:'review',actual:v,reference:ref,message:'Rotation did not remain on one consistent axis.'};
 if(Number.isInteger(test.gravityAxis)&&summary.meanBodyAccelMps2){const a=summary.meanBodyAccelMps2;if(Math.sign(a[test.gravityAxis])!==test.sign||Math.hypot(...a.filter((_,k)=>k!==test.gravityAxis))>1.5)return {state:'review',actual:v,reference:ref,message:'Gravity pose is not aligned with the selected mapped axis.'};}
 if(Number.isInteger(test.gyroAxis)){const a=summary.integratedGyroRad;if(!a||iVec(a)===0||Math.abs(a[test.gyroAxis])/iVec(a)<.85)return {state:'review',actual:v,reference:ref,message:'Rotation is not concentrated on the selected axis.'};}
 if(['red','blue','groove','lightRed','lightBlue','lightGroove','double','shake'].includes(test.id)){
  const target=test.id==='double'?'red':test.id.toLowerCase().replace(/^light/,'');
  const extraneous=['red','blue','groove'].filter(k=>k!==target).reduce((n,k)=>n+summary[k+'Taps'],0);
  const bad=summary.flights>0||(test.id==='shake'?(summary.redTaps+summary.blueTaps+summary.grooveTaps>0):(summary.shakes>0||extraneous>0||(test.id==='double'&&ref!=null&&summary.redTaps!==2*ref)));
  if(bad)return {state:'review',actual:v,reference:ref,message:'Overlapping motion candidates or unexpected taps were observed. Review before validation.'};
 }
 if(ref==null||!Number.isFinite(ref))return {state:'captured',message:'Captured; add an independent reference for validation.'};
 const err=v-ref,allowed=test.tolerance??0;
 return {state:Math.abs(err)<=allowed?'reference-match':'review',actual:v,reference:ref,error:err,message:Math.abs(err)<=allowed?'Matches this reference within the test tolerance.':'Outside the provisional tolerance. Review or repeat.'};
}
/* Six-pose gravity fit: proposal only, never written back into V5. */
function iSixPose(records){
 const ids=[['xPlus','xMinus'],['blueUp','redUp'],['zPlus','zMinus']];
 const axes=['X','Y','Z'];return ids.map(([pos,neg],k)=>{
  const p=records[pos],n=records[neg],a=p?.summary?.meanBodyAccelMps2,b=n?.summary?.meanBodyAccelMps2;
  if(!p?.complete||!n?.complete||!a||!b)return {axis:axes[k],state:'Needs both poses'};
  if(p.summary.staticFraction<.90||n.summary.staticFraction<.90||a[k]<7||b[k]>-7||iVec(a.filter((_,i)=>i!==k))>1.5||iVec(b.filter((_,i)=>i!==k))>1.5)return {axis:axes[k],state:'Review pose alignment'};
  const span=(a[k]-b[k])/2,bias=(a[k]+b[k])/2;
  if(span<7||span>12)return {axis:axes[k],state:'Review signal scale'};
  return {axis:axes[k],state:'Proposed, not applied',biasMps2:bias,scaleCorrection:I_G/span,positive:a[k],negative:b[k]};
 });
}
/* Lightweight live feature extraction. No change to V5 transport or classifier thresholds. */
class MotionIntelligence {
 constructor(){this.reset();}
 reset(){this.flight=new IFlight(I_HZ);this.shake=new IShake();this.lastTap=null;this.lastPair=-Infinity;this.eventLog=[];this.scope=[];this.samples=0;this.currentG=0;this.peakG=0;this.rpm=0;this.peakRPM=0;this.turns=0;this.rollTurns=0;this.status='Waiting';this.counts={red:0,blue:0,groove:0,double:0,shake:0,flight:0};}
 emit(kind,sample,detail){const e={kind,sample,detail};this.eventLog.unshift(e);if(this.eventLog.length>80)this.eventLog.pop();if(this.counts[kind]!=null)this.counts[kind]++;return e;}
 tap(color,force,sample){let out=[this.emit(color,sample,force.toFixed(1)+' g peak')],previous=this.lastTap;
  if(previous&&previous.color===color&&sample-previous.sample>=.08*I_HZ&&sample-previous.sample<=.42*I_HZ&&previous.sample>this.lastPair){out.push(this.emit('double',sample,color+' · '+((sample-previous.sample)/I_HZ).toFixed(2)+' s'));this.lastPair=sample;}
  this.lastTap={color,sample};return out;
 }
 push(a,g,poleY,sample){
  this.samples++;const events=[],gLevel=iVec(a)/I_G,sp=iVec(g),rpm=iRPM(sp);this.currentG=gLevel;this.rpm=rpm;this.peakG=Math.max(gLevel,this.peakG);this.peakRPM=Math.max(rpm,this.peakRPM);
  if(sp>1.5){const t=sp/I_HZ/(2*Math.PI);this.turns+=t;if(Math.abs(g[1])/sp>.8&&Math.abs(poleY)<.35)this.rollTurns+=t;}
  const f=this.flight.push(a,g);if(f)events.push(this.emit('flight',sample,(f.airtimeSeconds.toFixed(2)+' s · '+(f.equalHeightEstimateM*100).toFixed(0)+' cm est.')));
  this.shake.push(a);if(this.shake.episodes.length){const x=this.shake.episodes.pop();events.push(this.emit('shake',sample,x.peakRmsG.toFixed(1)+' g RMS candidate'));}
  this.status=this.flight.inFlight?'Free-flight candidate':sp>1.5?'Rotating':Math.abs(gLevel-1)<.12&&sp<.3?'Still':'Moving';
  if(this.samples%20===0){this.scope.push([gLevel,rpm]);if(this.scope.length>160)this.scope.shift();}
  return events;
 }
}
/* Compact motion fingerprints: a cautious nearest-template experiment, not a
   probability, factory classifier or validated ML model. Features are bounded,
   local, and capture the momentary intensity, axis and timing of a gesture. */
function iFingerprint(rows,hz=I_HZ){
 const compress=(v,k=1)=>Math.max(0,v)/(Math.max(0,v)+k);
 if(!rows.length)return {activity:0,vector:[]};
 const ad=rows.map(r=>Math.abs(iVec(r.slice(0,3))/I_G-1)),om=rows.map(r=>iVec(r.slice(3,6)));
 const edge=rows.map((r,i)=>i?iVec(r.slice(0,3).map((v,k)=>v-rows[i-1][k]))/I_G:0);
 const total=om.reduce((n,v)=>n+v*v,0),axis=[0,1,2].map(k=>Math.sqrt(rows.reduce((sum,r)=>sum+r[k+3]**2,0)/(total||1)));
 const activity=Math.max(iRms(ad),iRms(om)/3,iRms(edge)*2);
 const vector=[compress(iMean(ad),.5),compress(iRms(ad),.8),compress(Math.max(...ad),3),compress(iRms(edge),.15),compress(iRms(om),3),compress(Math.max(...om),9),compress(iMean(om)*rows.length/hz,5),rows.filter(r=>iVec(r.slice(0,3))<.35*I_G).length/rows.length,...axis];
 for(let i=0;i<5;i++){const from=Math.floor(i*rows.length/5),to=Math.floor((i+1)*rows.length/5);vector.push(compress(iRms(ad.slice(from,to)),.7),compress(iRms(om.slice(from,to)),3));}
 return {activity,vector};
}
function iDistance(a,b){if(a.length!==b.length||!a.length)return Infinity;return Math.sqrt(iMean(a.map((x,i)=>(x-b[i])**2)));}
function iMatchGesture(fingerprint,models){
 if(fingerprint.activity<.04)return {matched:false,reason:'Not enough movement for a gesture signature.'};
 const ready=models.filter(m=>m.examples.length>=3);
 if(ready.length<2)return {matched:false,reason:'Train at least two different movements, with three examples each.'};
 const ranked=ready.map(m=>{const mean=m.examples[0].map((_,i)=>iMean(m.examples.map(e=>e[i]))),spread=iMean(m.examples.map(e=>iDistance(e,mean))),distance=iDistance(fingerprint.vector,mean);return {label:m.label,distance,spread,threshold:Math.min(.22,Math.max(.075,spread*2.5+.035))};}).sort((a,b)=>a.distance-b.distance);
 const x=ranked[0],gap=ranked[1].distance-x.distance,matched=x.distance<=x.threshold&&gap>=.025;
 return {matched,label:x.label,distance:x.distance,margin:gap,reason:matched?'Closest trained motion is a candidate match.':'Uncertain or unknown movement. No gesture accepted.',ranked};
}
if(typeof module!=='undefined'){module.exports={iCalTests,iSummarize,iEvaluate,iDisplacement,MotionIntelligence,iRPM,iFingerprint,iMatchGesture,iDistance,iSixPose};}

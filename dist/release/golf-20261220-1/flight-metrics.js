/* Sample-clock flight candidates. A contiguous <0.35-g interval of >=100ms.
   Equal-height ballistic estimates are not absolute height or 3D velocity. The
   post-flight peak is sensor acceleration, not force or confirmed catch type. */
class FlightMetrics {
 constructor(sampleRateHz=800){this.hz=sampleRateHz;this.reset();}
 reset(){this.low=0;this.spinMax=0;this.spinSum=0;this.latest=null;this.count=0;this.completed=[];this.landing=null;}
 get inFlight(){return this.low>=Math.ceil(this.hz*.10);}
 push(accel,gyro=null){
  const gs=Math.hypot(...accel)/9.81;
  if(!Number.isFinite(gs)){this.low=0;this.spinMax=0;this.spinSum=0;this.landing=null;return null;}
  if(this.landing){const p=this.landing;p.result.postFlightPeakG=Math.max(p.result.postFlightPeakG,gs);if(--p.remaining<=0){p.result.postFlightWindowComplete=true;this.completed.push({...p.result});if(this.completed.length>50)this.completed.shift();this.landing=null;}}
  if(gs<.35){this.low++;const rpm=gyro&&gyro.every(Number.isFinite)?Math.hypot(...gyro)*60/(2*Math.PI):0;this.spinMax=Math.max(this.spinMax,rpm);this.spinSum+=rpm;return null;}
  const low=this.low,spinMax=this.spinMax,spinSum=this.spinSum;this.low=0;this.spinMax=0;this.spinSum=0;
  if(low<Math.ceil(this.hz*.10))return null;
  const airtimeSeconds=low/this.hz;
  const result={airtimeSeconds,equalHeightEstimateM:9.81*airtimeSeconds**2/8,verticalLaunchEstimateMps:9.81*airtimeSeconds/2,peakFlightRPM:spinMax,meanFlightRPM:spinSum/low,postFlightPeakG:gs,postFlightWindowComplete:false};
  this.latest=result;this.count++;
  // Preserve a prior candidate if rapid consecutive rebounds overlap the window.
  if(this.landing){this.completed.push({...this.landing.result});if(this.completed.length>50)this.completed.shift();}
  this.landing={result,remaining:Math.max(1,Math.ceil(this.hz*.15)-1)};
  return result;
 }
}
if(typeof module!=='undefined')module.exports={FlightMetrics};

/* Read-only telemetry for the V5 motion pipeline. Does not alter gesture classifiers.
   A flight candidate matches TrialAnalysis: at least 100 ms of contiguous <0.35 g.
   Equal-height ballistic estimates are not measured absolute height or 3-D velocity. */
class FlightMetrics {
 constructor(sampleRateHz=800){this.hz=sampleRateHz;this.reset();}
 reset(){this.low=0;this.latest=null;this.count=0;}
 get inFlight(){return this.low>=Math.ceil(this.hz*.10);}
 push(accel){
  const gs=Math.hypot(...accel)/9.81;
  if(!Number.isFinite(gs)){this.low=0;return null;}
  if(gs<.35){this.low++;return null;}
  const low=this.low;this.low=0;
  if(low<Math.ceil(this.hz*.10))return null;
  const airtimeSeconds=low/this.hz;
  const result={airtimeSeconds,equalHeightEstimateM:9.81*airtimeSeconds**2/8,verticalLaunchEstimateMps:9.81*airtimeSeconds/2};
  this.latest=result;this.count++;return result;
 }
}
if(typeof module!=='undefined')module.exports={FlightMetrics};

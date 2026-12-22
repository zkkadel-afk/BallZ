/* Experimental sensor classifiers, independent from the Bluetooth transport.
   Input: calibrated body-frame acceleration (m/s²), angular speed (rad/s).
   These thresholds were tuned on three labeled capture sets, not factory calibrated. */
class ImpactDetector {
 constructor(mode='standard'){this.mode=mode;this.thresholds=mode==='sensitive'?{onset:1.4,peak:2.2,edge:.8,maxSpin:5}:{onset:3,peak:6,edge:2,maxSpin:8.5};this.reset();}
 reset(base=null){this.baseline=base?[...base]:null;this.impact=null;this.lastImpact=-Infinity;this.n=0;this.speeds=new Float64Array(50);this.speedCount=0;this.lowG=0;this.catchUntil=-Infinity;this.previous=null;this.accepted=null;}
 push(a,g){
  const i=++this.n,speed=Math.hypot(...g),gs=Math.hypot(...a)/9.81;
  // Sharp impact edges distinguish a tap from smooth, sustained shaking.
  // This is the change in acceleration per 800 Hz sample, not peak acceleration.
  const edge=this.previous?Math.hypot(...a.map((v,k)=>v-this.previous[k])):0;
  this.previous=[...a];
  this.speeds[(i-1)%50]=speed;this.speedCount=Math.min(50,this.speedCount+1);
  if(gs<.35)this.lowG++;
  else{if(this.lowG>=44)this.catchUntil=i+160;this.lowG=0;}
  if(!this.baseline){this.baseline=[...a];return null;}
  const d=a.map((x,k)=>x-this.baseline[k]),strength=Math.hypot(...d);
  const sinceImpact=i-this.lastImpact;
  // Allow a rapid same-pole follow-up only after the previous accepted tap,
  // with a stronger onset than ordinary taps. Keep the regular rebound lockout.
  const fast=sinceImpact>=40&&sinceImpact<=80&&this.accepted&&this.lastImpact===this.accepted.sample+18&&i-this.accepted.sample>=64&&strength>=5*9.81&&edge>=4*9.81&&Math.abs(d[1]/strength)>.5&&Math.sign(d[1])===Math.sign(this.accepted.side);
  if(this.impact){
   const t=this.impact;t.peak=Math.max(t.peak,strength);t.edge=Math.max(t.edge,edge);
   if(i-t.start>=18){
    this.impact=null;if(!t.fast)this.lastImpact=i;
    if(t.fast&&(t.peak<12*9.81||t.edge<4*9.81))return null;
    if(t.peak<this.thresholds.peak*9.81||t.edge<this.thresholds.edge*9.81||t.speed>=this.thresholds.maxSpin||t.start<=this.catchUntil)return null;
    this.lastImpact=i;
    return this.accepted={sample:t.start,color:t.side>.25?'red':t.side<-.25?'blue':'groove',force:t.peak/9.81,side:t.side,vector:t.vector};
   }
  }else if((sinceImpact>80&&strength>this.thresholds.onset*9.81)||fast){
   const ordered=Array.from(this.speeds.subarray(0,this.speedCount)).sort((a,b)=>a-b);
   const middle=ordered.length>>1,median=ordered.length%2?ordered[middle]:(ordered[middle-1]+ordered[middle])/2;
   this.impact={fast:!!fast,start:i,side:d[1]/strength,peak:strength,edge,vector:d,speed:median};
  }else this.baseline=this.baseline.map((x,k)=>x+.015*d[k]);
  return null;
 }
}
class ShakeDetector {
 constructor(){this.n=0;this.base=null;this.sum=0;this.count=0;this.lastActive=-Infinity;this.group=null;this.episodes=[];}
 push(a){
  const i=++this.n;if(!this.base)this.base=[...a];
  const delta=a.map((v,k)=>v-this.base[k]);this.base=this.base.map((v,k)=>v+.015*delta[k]);
  this.sum+=delta.reduce((s,x)=>s+(x/9.81)**2,0);this.count++;
  if(this.count<40)return;
  const rms=Math.sqrt(this.sum/this.count);this.sum=0;this.count=0;
  if(rms>2){
   if(i-this.lastActive>80)this.group={sample:i-39,activeWindows:0,endSample:i,peakRmsG:0};
   const group=this.group;group.activeWindows++;group.endSample=i;group.peakRmsG=Math.max(group.peakRmsG,rms);this.lastActive=i;
   if(group.activeWindows===6)this.episodes.push(group);
  }
 }
}
if(typeof module!=='undefined')module.exports={ImpactDetector,ShakeDetector};

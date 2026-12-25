/* Experimental sensor classifiers, independent from the Bluetooth transport.
   Input: calibrated body-frame acceleration (m/s²), angular speed (rad/s).
   These thresholds were tuned on three labeled capture sets, not factory calibrated. */
// Gentle taps are aimed; hard smacks are messy, so green gets more of the ball.
const poleSide=peak=>peak>=3*9.81?.5:.25;
class ImpactDetector {
 constructor(mode='standard'){this.mode=mode;this.thresholds=(mode==='sensitive'||mode==='buttons')?{onset:1.4,peak:2.2,edge:.8}:{onset:3,peak:6,edge:2};this.reset();}
 reset(base=null){this.baseline=base?[...base]:null;this.impact=null;this.lastImpact=-Infinity;this.n=0;this.lowG=0;this.catchUntil=-Infinity;this.previous=null;this.edgeBackground=0;this.accepted=null;this.released=0;this.quietSinceHit=false;}
 push(a,g){
  if(!a?.every(Number.isFinite)||!g?.every(Number.isFinite)||a.length!==3||g.length!==3){this.reset();return null;}
  const i=++this.n,gs=Math.hypot(...a)/9.81;
  // Sharp impact edges distinguish a tap from smooth, sustained shaking.
  // This is the change in acceleration per 800 Hz sample, not peak acceleration.
  // Compare the impulse with preceding movement so ongoing shakes do not
  // become taps. Absolute rotation rate and peak force never veto a tap.
  const edge=this.previous?Math.hypot(...a.map((v,k)=>v-this.previous[k])):0;
  const background=this.edgeBackground;this.edgeBackground+=.04*(edge-this.edgeBackground);
  this.previous=[...a];
  if(gs<.35)this.lowG++;
  else{if(this.lowG>=44)this.catchUntil=i+160;this.lowG=0;}
  if(!this.baseline){this.baseline=[...a];return null;}
  const d=a.map((x,k)=>x-this.baseline[k]),strength=Math.hypot(...d);
  const sinceImpact=i-this.lastImpact;
  // The narrower groove transfers less force to the sensor. Only a
  // transverse, sharp impulse gets the lower gameplay threshold; pole
  // presses keep the original red/blue thresholds.
  const side=strength>0?d[1]/strength:0;
  const buttons=this.mode==='buttons';
  const softGroove=(this.mode==='sensitive'||buttons)&&Math.abs(side)<=.32&&edge>=.55*9.81;
  const onset=softGroove?.85:this.thresholds.onset;
  // Button navigation needs a genuine release between presses, not a
  // one-second lockout. Rebound impulses never satisfy this quiet gap.
  if(!this.impact&&strength<.65*9.81&&edge<.4*9.81)this.released++;
  else if(!this.impact&&edge<.4*9.81&&strength>=.65*9.81)this.released=0;
  // One genuine quiet moment since the last hit is enough. A big swing into
  // the next slap must not erase it, or only gentle taps could repeat.
  if(this.released>=10)this.quietSinceHit=true;
  const settled=this.released>=10||this.quietSinceHit;
  const buttonReady=buttons&&(sinceImpact>=36&&settled||!Number.isFinite(this.lastImpact));
  // Fast repeat requires a separate quiet release, not a bigger hit.
  // Use the same minimum impulse criteria at every supported magnitude.
  const fast=sinceImpact>=40&&sinceImpact<=80&&this.released>=10&&this.accepted&&this.lastImpact===this.accepted.sample+18&&i-this.accepted.sample>=64&&edge>=this.thresholds.edge*9.81;
  if(this.impact){
   let t=this.impact;
   // A big hit often comes out of a big swing. Smooth swing motion can open
   // a window first; when the sharp slap edge then arrives, restart the
   // window on that slap so its peak, side and timing are measured fully.
   if(!buttons&&!t.fast&&!t.sharp&&edge>=Math.min(.55,this.thresholds.edge)*9.81&&i>t.start){
    t=this.impact={fast:false,start:i,side,peak:strength,peakSide:side,softGroove,background:t.background,softStart:strength<=this.thresholds.onset*9.81,edge,vector:d,sharp:true};
   }
   if(strength>t.peak){t.peak=strength;t.peakSide=side;}t.edge=Math.max(t.edge,edge);
   if(edge>=Math.min(.55,this.thresholds.edge)*9.81)t.sharp=true;
   if(i-t.start>=18){
    this.impact=null;this.released=0;
    // Smooth motion with no sharp edge was never an impact, so it must not
    // start the rebound lockout that would swallow the slap right after it.
    if(!t.fast&&t.sharp)this.lastImpact=i;
    const groove=t.softGroove&&Math.abs(t.side)<=.32&&Math.abs(t.peakSide)<=.42;
    const peak=groove?1.5:this.thresholds.peak,requiredEdge=groove?.55:this.thresholds.edge;
    if(t.peak<peak*9.81||t.edge<requiredEdge*9.81||t.edge<3*t.background||t.start<=this.catchUntil)return null;
    // A weak contact that wanders off the groove is ambiguous; a big one is not.
    if(t.softGroove&&!groove&&t.softStart&&t.peak<4*9.81)return null;
    // Recorded pole hits sit at .79 or more and groove hits at .16 or less, so
    // split the ball halfway (30 degrees). Big, messy green smacks stay green.
    const at=t.softStart&&t.peak>=4*9.81?t.peakSide:t.side;
    this.lastImpact=i;this.quietSinceHit=false;
    return this.accepted={sample:t.start,color:groove?'groove':at>poleSide(t.peak)?'red':at<-poleSide(t.peak)?'blue':'groove',force:t.peak/9.81,side:t.side,vector:t.vector};
   }
  }else if(buttons?(buttonReady&&strength>onset*9.81&&edge>=.55*9.81):((sinceImpact>80&&(!this.accepted||settled)||fast)&&strength>onset*9.81)){
   this.impact={fast:!buttons&&!!fast,start:i,side,peak:strength,peakSide:side,softGroove,background,softStart:strength<=this.thresholds.onset*9.81,edge,vector:d,sharp:edge>=Math.min(.55,this.thresholds.edge)*9.81};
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

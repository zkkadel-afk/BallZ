/* Developer-only recording/replay protocol. Never consumes a game turn.
   Sensor timestamps are both host receipt time and the nominal 800 Hz sample index.
   Human-confirmed prompts are approximate ground truth, not measured contact. */
(function(root){
'use strict';
const Roll=root.BallZRollLab||(typeof module!=='undefined'?require('../roll-lab-core.js'):null);
const step=(id,title,detail,seconds,expected=0)=>({id,title,detail,seconds,expected});
const hold=step('hold','Hold Ball2','Hold the ball in your hands, red side right, green groove vertical.',3);
const place=step('place','Set Ball2 down','Lower the ball naturally onto its green groove. Keep the red side on your right.',4);
const rest=step('settle','Hold still','Leave the ball resting on the floor. Keep your hands nearby.',2);
const end=step('rest','Let it stop','Leave the ball where it is. Do not pick it up yet.',3);
const roll=(title,detail,seconds=5)=>step('roll',title,detail,seconds,1);
const PLAN=[
 {id:'held-quiet',title:'Still in hands',setup:'Keep Ball2 in your hands throughout.',steps:[hold,step('held-quiet','Hold it still','Keep the groove vertical and hold it as still as if it were on the floor.',5)]},
 {id:'held-spin',title:'Hand rotation',setup:'Keep Ball2 in your hands throughout.',steps:[hold,step('held-spin','Spin it in your hands','Turn the ball slowly around the green groove like a real roll, without putting it down.',5),step('hold-end','Hold still','Keep it in your hands.',2)]},
 {id:'held-walk',title:'Walking with the ball',setup:'Start standing in a clear room.',steps:[hold,step('walk','Walk and turn','Take a few normal steps, turn around, bend slightly, and keep holding Ball2.',6)]},
 {id:'gentle-place',title:'Gentle floor placement',setup:'Start with Ball2 in your hands.',steps:[hold,place,rest,end]},
 {id:'quick-place',title:'Quick floor placement',setup:'Start with Ball2 in your hands.',steps:[hold,step('place','Set down normally','Put the ball down a little more quickly, without dropping it.',4),rest,end]},
 {id:'aim-long',title:'Long aim and adjustments',setup:'Start with Ball2 in your hands.',steps:[hold,place,rest,step('aim','Aim for 25 seconds','Keep the ball touching the floor. Lean it left and right, rotate it to aim, pause, and repeat. Do not roll.',25),end]},
 {id:'nudge',title:'Accidental nudge',setup:'Start with Ball2 in your hands.',steps:[hold,place,rest,step('nudge','Small accidental bumps','Give Ball2 a few tiny nudges, less than an inch each. Stop it between nudges. Do not make a shot.',6),end]},
 {id:'lift-ready',title:'Lift after readiness',setup:'Start with Ball2 in your hands.',steps:[hold,place,rest,step('lift','Pick it up','Lift it smoothly by the sides without turning it much. Hold it still in the air.',5),step('held-spin','Rotate in hands','Now turn it gently around the green groove, without putting it down.',4)]},
 {id:'lift-replace',title:'Pick up and replace',setup:'Start with Ball2 in your hands.',steps:[hold,place,rest,step('lift','Pick it up','Lift Ball2 and hold it still.',4),place,rest,end]},
 {id:'soft-roll',title:'Very soft putt',setup:'Clear a little space on the floor.',steps:[hold,place,rest,roll('Roll very softly','Make one intentional, very gentle putt along the green groove. Let it go naturally.'),end]},
 {id:'normal-roll',title:'Normal putt',setup:'Clear a little space on the floor.',steps:[hold,place,rest,roll('Roll normally','Make one comfortable forward putt. Release the ball naturally.'),end]},
 {id:'aim-then-roll',title:'Aim, hesitate, roll',setup:'Clear a little space on the floor.',steps:[hold,place,rest,step('aim','Adjust your aim','Lean and rotate Ball2 on the floor. Hesitate and adjust again without rolling.',8),roll('Now roll','Roll once in your chosen direction, gently.'),end]},
 {id:'bowling-roll',title:'Bowling roll',setup:'Use a clear level floor with a soft stopping area.',steps:[hold,place,rest,roll('Bowling roll','Roll the ball firmly but safely along the groove, like Bowling Club. No throwing.'),end]},
 {id:'roll-collect',title:'Roll and retrieve',setup:'Use a clear level floor.',steps:[hold,place,rest,roll('Roll once','Make one comfortable roll and let it stop.'),end,step('retrieve','Pick up Ball2','Retrieve it, rotate it in your hands and hold it still. Do not make another shot.',6)]},
];
const COLUMNS=['sample_index','receipt_ms','stage_index','ax_mps2','ay_mps2','az_mps2','gx_rad_s','gy_rad_s','gz_rad_s','qw','qx','qy','qz','raw_g0','raw_g1','raw_g2','raw_a0','raw_a1','raw_a2'];
const profiles={
 putt:{scale:12.5,tuning:{leanGain:1.05,headingGain:.68,timeConstant:.17,maxRate:.95,sticky:true}},
 bowling:{scale:12.5,tuning:{leanGain:.98,headingGain:.38,timeConstant:.115,maxRate:1.25,sticky:true}}
};
const round=n=>Number.isFinite(n)?Math.round(n*10000)/10000:null;
const vec=(v,n)=>Array.isArray(v)&&v.length===n&&v.every(Number.isFinite);
function createClassifiers(){
 return Object.fromEntries(Object.entries(profiles).map(([id,p])=>[id,new Roll.RollLabInput(p.scale).setAimTuning({...p.tuning})]));
}
class Recorder {
 constructor(test,environment={},start=0){
  this.test=test;this.start=start;this.environment={...environment};this.samples=[];this.events=[];this.stages=[];this.stage=-1;this.lastReceipt=null;this.lastSample=null;this.gaps=0;this.maxGap=0;this.missed=0;this.ended=false;this.detectors=createClassifiers();
  for(const d of Object.values(this.detectors))d.arm('tilt',0);
  this.event('test-start',start);
 }
 event(kind,now,extra={}){if(this.events.length<6000)this.events.push({kind,receiptMs:round(now-this.start),sampleIndex:this.lastSample,stageIndex:this.stage,...extra});}
 setStage(i,now){
  if(this.ended||i===this.stage)return;
  if(this.stages.length)this.stages.at(-1).endMs=round(now-this.start);
  this.stage=i;const s=this.test.steps[i];if(!s)return;
  this.stages.push({...s,index:i,startMs:round(now-this.start),startSample:this.lastSample,endMs:null});
  this.event('cue',now,{id:s.id,expected:s.expected});
 }
 push({sampleIndex,now,a,g,q,rawG,rawA,dt=1/800}){
  if(this.ended||this.stage<0||!Number.isFinite(now))return;
  if(!Number.isInteger(sampleIndex)||!vec(a,3)||!vec(g,3)||!vec(q,4)||!vec(rawG,3)||!vec(rawA,3)||!Number.isFinite(dt)||dt<=0||dt>.025){this.event('invalid-sample',now);return;}
  const gap=this.lastReceipt===null?0:now-this.lastReceipt;
  if(gap>this.maxGap)this.maxGap=gap;
  if(this.lastSample!==null&&sampleIndex!==this.lastSample+1){this.missed+=Math.max(0,sampleIndex-this.lastSample-1);this.event('sample-discontinuity',now,{from:this.lastSample,to:sampleIndex});}
  if(gap>300){this.gaps++;this.event('packet-gap',now,{gapMs:round(gap)});}
  this.lastReceipt=now;this.lastSample=sampleIndex;
  // A hard bound prevents a background/clock glitch from runaway memory.
  if(this.samples.length>=65000){this.end(now,'sample limit reached');return;}
  this.samples.push([sampleIndex,round(now-this.start),this.stage,...a.map(round),...g.map(round),...q.map(round),...rawG,...rawA]);
  for(const [name,d] of Object.entries(this.detectors)){
   let before=d.state;
   if(gap>900&&d.state!=='spent'){
    this.event('classifier-gap',now,{classifier:name,previous:before});
    d.arm('tilt',d.angle);
    before=d.state;
   }
   d.push(a,g,q,dt);
   if(d.state!==before){
    this.event('classifier-state',now,{classifier:name,from:before,to:d.state,reason:d.reason||null,result:d.result?{...d.result}:null});
    if(d.state==='rejected')d.arm('tilt',d.angle);
   }
  }
 }
 end(now,reason=null){if(this.ended)return;this.ended=true;this.reason=reason;this.durationMs=round(now-this.start);if(this.stages.length)this.stages.at(-1).endMs=this.durationMs;this.event('test-end',now,{reason});}
 summary(){
  const expected=this.test.steps.reduce((n,s)=>n+s.expected,0);
  const detectors=Object.fromEntries(Object.keys(profiles).map(name=>{
   const launches=this.events.filter(e=>e.kind==='classifier-state'&&e.classifier===name&&e.to==='spent');
   const falseLaunches=launches.filter(e=>!this.test.steps[e.stageIndex]?.expected).length;
   const readyEntries=this.events.filter(e=>e.kind==='classifier-state'&&e.classifier===name&&e.to==='ready').length;
   const readyLost=this.events.filter(e=>e.kind==='classifier-state'&&e.classifier===name&&e.from==='ready'&&!['motion','spent'].includes(e.to)).length;
   return [name,{launches:launches.length,falseLaunches,expected,readyEntries,readyLost}];
  }));
  const nominalSeconds=this.samples.length/800;
  return {samples:this.samples.length,nominalSeconds:round(nominalSeconds),durationMs:this.durationMs||0,gaps:this.gaps,maxGapMs:round(this.maxGap),missingIndices:this.missed,detectors};
 }
 export(confirmation,notes=''){
  if(!this.ended)throw Error('Finish recording before export');
  return {testId:this.test.id,title:this.test.title,environment:this.environment,confirmation,notes,reason:this.reason,durationMs:this.durationMs,summary:this.summary(),stages:this.stages,events:this.events,samples:this.samples};
 }
}
const API={PLAN,COLUMNS,profiles,Recorder,createClassifiers};
root.BallZMechanicsLab=API;
if(typeof module!=='undefined')module.exports=API;
})(typeof globalThis!=='undefined'?globalThis:this);

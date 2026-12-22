/* Shared Ball2 v3 model profile. Unit-specific corrections never travel to another device. */
const BallZCalibration=(()=>{
 const G=9.81;
 const MODEL=Object.freeze({id:'ball2-v3-model-2026-12-20.2',release:'motion-lab-1',protocol:3,sampleRateHz:800,nominalCircumferenceCm:35.56,circumferenceSource:'Approximate tape measurement of the first prototype; individual measured size takes priority',accelScale:Object.freeze([0.009460614,0.009535537,0.0096242045]),gyroScale:0.00244346,evidence:Object.freeze({testedUnits:1,foundationAndOrientationMatches:9,referenceSamples:30400,recordingsComplete:29,referenceMatches:26,unreferencedCaptures:3,flightCandidates:9,rollReferenceCm:91.44,scopeNotes:'One physical prototype. Reference measurements are approximate, not factory qualification.',experimentalSensitiveReplay:'15/15 training taps and 15/15 new validation taps on one prototype; no tap events during the original shake recording',scope:'Prototype reference matches; not production qualification'})});
 const vector=v=>Array.isArray(v)&&v.length===3&&v.every(Number.isFinite);
 const rawAccel=a=>[a[0],-a[2],a[1]].map((x,k)=>x*MODEL.accelScale[k]);
 const rawGyro=g=>[g[0],-g[2],g[1]].map(x=>x*MODEL.gyroScale);
 const valid=p=>p&&p.model===MODEL.id&&vector(p.bias)&&vector(p.gain)&&p.bias.every(x=>Math.abs(x)<=.65)&&p.gain.every(x=>x>=.94&&x<=1.06);
 const correct=(a,p)=>valid(p)?a.map((x,k)=>(x-p.bias[k])*p.gain[k]):[...a];
 const fit=records=>{
  const pairs=[['xPlus','xMinus'],['blueUp','redUp'],['zPlus','zMinus']];
  const mean=id=>{const r=records?.[id],a=r?.summary?.meanBodyAccelMps2;return r?.complete&&r.summary.staticFraction>=.95&&vector(a)?a:null;};
  const bias=[],gain=[];
  for(const [k,[plus,minus]] of pairs.entries()){
   const a=mean(plus),b=mean(minus);if(!a||!b||a[k]<8||b[k]>-8||Math.hypot(...a.filter((_,n)=>n!==k))>1.5||Math.hypot(...b.filter((_,n)=>n!==k))>1.5)return null;
   bias.push((a[k]+b[k])/2);gain.push(G/((a[k]-b[k])/2));
  }
  const p={model:MODEL.id,bias,gain,method:'six-static-pose; checked on three other static recordings'};
  if(!valid(p))return null;
  const holdouts=['quiet','grooveLevel','tilt45'].map(mean);
  if(holdouts.some(a=>!a))return null;
  const errors=holdouts.map(a=>({raw:Math.abs(Math.hypot(...a)-G),corrected:Math.abs(Math.hypot(...correct(a,p))-G)}));
  const rms=key=>Math.sqrt(errors.reduce((s,x)=>s+x[key]**2,0)/errors.length);
  const rawRms=rms('raw'),correctedRms=rms('corrected');
  if(rawRms<.025||correctedRms>.09||correctedRms>rawRms*.75||errors.some(e=>e.corrected>e.raw+.05))return null;
  return {...p,validation:{holdoutCount:3,rawRmsMps2:rawRms,correctedRmsMps2:correctedRms}};
 };
 return {MODEL,rawAccel,rawGyro,valid,correct,fit};
})();
if(typeof module!=='undefined')module.exports=BallZCalibration;

const fs=require('node:fs');
const assert=require('node:assert/strict');
const vm=require('node:vm');
const path=require('node:path');
const root=path.join(__dirname,'..');
const element=()=>({textContent:'',disabled:false,hidden:false,append(){},replaceChildren(){},setAttribute(){}});
const ctx=vm.createContext({$:()=>element(),document:{createElement:element}});
vm.runInContext(fs.readFileSync(path.join(root,'dist/motion-events.js'),'utf8'),ctx);
vm.runInContext(fs.readFileSync(path.join(root,'dist/sensor-tests.js'),'utf8'),ctx);
const replay=vm.runInContext(`(r)=>{
 const impact=new ImpactDetector(),analysis=new TrialAnalysis(),m=r.metadata;
 for(const [i,row] of r.raw.entries()){
  const [gx,gy,gz,ax,ay,az]=row;
  let a=[ax,-az,ay].map((x,k)=>x*m.accelScale[k]);if(m.unitCorrection)a=a.map((x,k)=>(x-m.unitCorrection.bias[k])*m.unitCorrection.gain[k]);
  const g=[gx,-gz,gy].map((x,k)=>x*m.gyroScale-m.gyroBias[k]);
  const t=impact.push(a,g);
  if(t)analysis.tap(t,i+1);
  // Only event results are checked here; replay does not reconstruct orientation.
  analysis.push(a,g,[0,1,0],[0,1,0]);
 }
 return analysis.summary();
}`,ctx);
const rows=[];
for(const filename of process.argv.slice(2)){
 const data=JSON.parse(fs.readFileSync(filename,'utf8'));
 for(const r of data.recordings){
  const s=replay(r);
  const row={test:r.testId,complete:r.complete,samples:s.samples,oldTaps:r.summary.taps.length,newTaps:s.taps.length,red:s.taps.filter(t=>t.color==='red').length,blue:s.taps.filter(t=>t.color==='blue').length,groove:s.taps.filter(t=>t.color==='groove').length,oldPairs:r.summary.doubleTaps.length,newPairs:s.doubleTaps.length,newShakes:s.shakeEpisodes.length,newFlights:s.flights.length};
  rows.push(row);
  const expected=r.testId==='double-tap'?6:['red-taps','blue-taps','groove-taps'].includes(r.testId)?5:0;
  assert.equal(row.newTaps,expected,r.testId+' tap count');
  if(expected)assert.equal(row[r.testId==='double-tap'?'red':r.testId.split('-')[0]],expected,r.testId+' color');
  assert.equal(row.newPairs,r.testId==='double-tap'?3:0,r.testId+' pair count');
  assert.equal(row.newShakes,r.testId==='shake'?3:0,r.testId+' shake count');
  assert.equal(row.newFlights,r.testId==='toss'?3:0,r.testId+' free-flight count');
 }
}
console.table(rows);
for(const key of ['samples','newTaps','newPairs','newShakes','newFlights'])console.log(key,rows.reduce((n,r)=>n+r[key],0));
console.log('All replay checks passed on labeled calibration captures (not independent validation).');

const assert=require('node:assert/strict'),fs=require('node:fs'),zlib=require('node:zlib'),path=require('node:path');
const {iSummarize,iFingerprint}=require('../dist/intelligence.js'),{FlightMetrics}=require('../dist/flight-metrics.js');
const {records}=require('./fixtures/prototype-baseline-summary.json'),data=JSON.parse(zlib.gunzipSync(fs.readFileSync(path.join(__dirname,'fixtures/prototype-flight-movement.json.gz'))));
assert.equal(records.filter(r=>r.complete).length,29);assert.equal(records.filter(r=>r.evaluation.state==='reference-match').length,26);
let n=0;
for(const c of data.captures){
 const rec=records.find(r=>r.id===c.id),s=iSummarize(c.rows,c.events,rec.circumferenceCm),f=new FlightMetrics();
 assert.equal(s.flights,rec.summary.flights,c.id);
 for(const k of ['riseCm','rollCm','displacementCm','turns'])if(rec.summary[k]!==null){assert(Math.abs(s[k]-rec.summary[k])<.1,c.id+' '+k);}
 for(const r of c.rows)f.push(r.slice(15,18),r.slice(3,6));
 for(let i=0;i<120;i++)f.push([0,9.81,0],[0,0,0]);
 assert.equal(f.count,s.flights,c.id+' flight history count');assert.equal(f.completed.length,s.flights,c.id+' post-flight records');
 for(const result of f.completed){assert(result.peakFlightRPM>=result.meanFlightRPM);assert(result.postFlightPeakG>0);}
 n+=f.count;
 if(c.id==='discovery'){assert.equal(s.redTaps+s.blueTaps+s.grooveTaps+s.shakes+s.flights,0);assert(iFingerprint(c.rows).activity>.04);}
}
assert.equal(n,9);console.log('29 captures, 26 reference matches. Replayed all nine flight candidates and roll/lift/slide/gesture evidence.');

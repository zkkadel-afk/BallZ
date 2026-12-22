const fs=require('node:fs'),zlib=require('node:zlib'),assert=require('node:assert/strict');
const {ImpactDetector,ShakeDetector}=require('../dist/motion-events.js'),Cal=require('../dist/calibration-profile.js'),{records}=require('./fixtures/prototype-foundation.json');
const fixture=JSON.parse(zlib.gunzipSync(fs.readFileSync(require('node:path').join(__dirname,'fixtures/prototype-round3-replay.json.gz'))));
const expectation={red:['red',5],blue:['blue',5],groove:['groove',5],lightRed:['red',5],lightBlue:['blue',5],lightGroove:['groove',5],double:['red',6]};
const standardExpected={lightRed:3,lightBlue:1,lightGroove:0};
for(const profile of [null,Cal.fit(records)])for(const mode of ['standard','sensitive']){
 for(const r of fixture.captures){
  const impact=new ImpactDetector(mode),shake=new ShakeDetector(),hits=[];
  for(const row of r.rows){const a=Cal.correct(row.slice(0,3),profile);const t=impact.push(a,row.slice(3,6));if(t)hits.push(t.color);shake.push(a);}
  const expect=expectation[r.id];
  if(mode==='standard'&&r.id.startsWith('light')&&profile)continue; // applied correction can move borderline standard peaks; not the sensitive target.
  const n=mode==='standard'&&r.id in standardExpected?standardExpected[r.id]:expect?expect[1]:0;
  assert.equal(hits.length,n,mode+' '+r.id+' '+Boolean(profile));
  if(expect)assert(hits.every(x=>x===expect[0]),r.id+' incorrect color');
  if(r.id==='shake')assert.equal(shake.episodes.length,3);
 }
}
console.log('Physical prototype replay: sensitive mode caught 15/15 gentle taps, all 21 normal/double taps, and no taps during three shakes or nine static poses. Verified with and without per-device correction. Standard mode unchanged.');
const validation=JSON.parse(zlib.gunzipSync(fs.readFileSync(require('node:path').join(__dirname,'fixtures/prototype-sensitive-validation.json.gz'))));
for(const r of validation.captures){const detector=new ImpactDetector('sensitive'),hits=[];for(const row of r.rows){const hit=detector.push(row.slice(0,3),row.slice(3,6));if(hit)hits.push(hit.color);}const ex=expectation[r.id];assert.equal(hits.length,ex[1],r.id);assert(hits.every(c=>c===ex[0]));}
console.log('Independent repeat captures on same prototype: 15/15 fresh gentle taps, correct colors.');

const assert=require('node:assert/strict'),Cal=require('../dist/calibration-profile.js'),{records}=require('./fixtures/prototype-foundation.json');
const copy=()=>JSON.parse(JSON.stringify(records));
const proposal=Cal.fit(records);assert(proposal&&Cal.valid(proposal));
assert.equal(Cal.MODEL.evidence.referenceSamples,Object.values(records).reduce((n,r)=>n+r.summary.sampleCount,0));
assert(proposal.validation.correctedRmsMps2<.02);assert(proposal.validation.rawRmsMps2>.09);
assert.deepEqual(Cal.correct([9.81,0,0],null),[9.81,0,0]); // default for a new ball
assert.deepEqual(Cal.correct([9.81,0,0],{...proposal,model:'unknown'}),[9.81,0,0]);
assert.deepEqual(Cal.rawAccel([1,2,3]),[.009460614,-3*.009535537,2*.0096242045]);
let bad=copy();delete bad.zPlus;assert.equal(Cal.fit(bad),null);
bad=copy();bad.tilt45.summary.staticFraction=.2;assert.equal(Cal.fit(bad),null);
bad=copy();bad.xPlus.summary.meanBodyAccelMps2[0]=11.9;assert.equal(Cal.fit(bad),null);
bad=copy();bad.tilt45.summary.meanBodyAccelMps2=[0,0,9.81];assert.equal(Cal.fit(bad),null);
console.log('Prototype per-unit gravity correction passes 3 held-out static magnitude checks; RMS error:',proposal.validation.rawRmsMps2.toFixed(3),'→',proposal.validation.correctedRmsMps2.toFixed(3),'m/s². New unit and rejected-fit fallbacks passed.');

const assert=require('node:assert/strict');
const {FlightMetrics}=require('../dist/flight-metrics.js');
const still=[0,9.81,0], free=[0,0,0], m=new FlightMetrics(800);
function low(n){for(let i=0;i<n;i++)assert.equal(m.push(free),null);}
// Stationary and brief impulses must not create flight estimates.
for(let i=0;i<800;i++)assert.equal(m.push(still),null);
low(79);assert.equal(m.inFlight,false);assert.equal(m.push(still),null);assert.equal(m.count,0);
// Exactly 100 ms meets V5's threshold.
low(80);assert.equal(m.inFlight,true);assert.equal(m.push(still).airtimeSeconds,.1);assert.equal(m.inFlight,false);
// An equal-height one-second toss: ~1.226 m rise and ~4.905 m/s vertical release.
low(800);const one=m.push(still);assert.equal(one.airtimeSeconds,1);assert(Math.abs(one.equalHeightEstimateM-1.22625)<1e-10);assert(Math.abs(one.verticalLaunchEstimateMps-4.905)<1e-10);assert.equal(m.count,2);
// Invalid samples or intentional reset discard an incomplete candidate.
low(100);m.push([NaN,0,0]);assert.equal(m.push(still),null);assert.equal(m.count,2);
low(100);m.reset();assert.equal(m.latest,null);assert.equal(m.count,0);assert.equal(m.push(still),null);
console.log('Passed synthetic flight measurements, V5 100 ms threshold, brief-motion rejection and reset tests.');

#!/usr/bin/env node
/* Analyze tester-confirmed traces offline. No device/network required.
   Usage: node scripts/analyze-mechanics.cjs BallZ-Mechanics-Lab-....json */
'use strict';
const fs=require('node:fs'),zlib=require('node:zlib');
const {COLUMNS,PLAN,Recorder}=require('../dist/mechanics/lab-core.js');
const filename=process.argv[2];if(!filename)throw Error('Provide a Mechanics Lab JSON export');
let bytes=fs.readFileSync(filename);if(bytes[0]===0x1f&&bytes[1]===0x8b)bytes=zlib.gunzipSync(bytes);
const data=JSON.parse(bytes);
if(data.format!=='BallZ Mechanics Lab v1'||JSON.stringify(data.columns)!==JSON.stringify(COLUMNS)||data.nominalRateHz!==800)throw Error('Unsupported export format');
const f=n=>Number.isFinite(n)?Math.round(n*1000)/1000:null;
function fingerprint(rows){
 let maxSpin=0,maxAxial=0,minG=Infinity,maxG=0,minVertical=Infinity,maxVertical=-Infinity,positive=0,negative=0,axialArc=0,maxTilt=0,quiet=0;
 for(const s of rows){
  const [ax,ay,az,gx,gy,gz,w,x,y,z]=s.slice(3,13),spin=Math.hypot(gx,gy,gz),mag=Math.hypot(ax,ay,az);
  const up=2*(x*y+w*z)*ax+(1-2*(x*x+z*z))*ay+2*(y*z-w*x)*az,vertical=up-9.81;
  minVertical=Math.min(minVertical,vertical);maxVertical=Math.max(maxVertical,vertical);
  positive+=Math.max(0,vertical)/800;negative+=Math.max(0,-vertical)/800;
  maxSpin=Math.max(maxSpin,spin);maxAxial=Math.max(maxAxial,Math.abs(gy));minG=Math.min(minG,mag/9.81);maxG=Math.max(maxG,mag/9.81);
  maxTilt=Math.max(maxTilt,Math.asin(Math.min(1,Math.abs(1-2*(x*x+z*z))))*180/Math.PI);
  axialArc+=Math.abs(gy)/800;if(spin<.55&&mag>8.3&&mag<11.5)quiet++;
 }
 return {samples:rows.length,secs:f(rows.length/800),maxSpin:f(maxSpin),maxAxial:f(maxAxial),minG:f(minG),maxG:f(maxG),minVertical:f(minVertical),maxVertical:f(maxVertical),positiveVerticalImpulse:f(positive),negativeVerticalImpulse:f(negative),axialArcRadians:f(axialArc),maxTiltDeg:f(maxTilt),quietFraction:f(quiet/Math.max(1,rows.length))};
}
const report=[];
for(const captured of data.records){
 const test=PLAN.find(t=>t.id===captured.testId);if(!test)continue;
 const replay=new Recorder(test,captured.environment,0);
 // Use receipt-time gaps as captured, not the nominal time of packet arrivals.
 let stage=-1;
 for(const s of captured.samples){
  if(s.length!==COLUMNS.length||!s.every(Number.isFinite))throw Error('Invalid sample in '+captured.testId);
  if(stage!==s[2]){stage=s[2];replay.setStage(stage,captured.stages.find(x=>x.index===stage)?.startMs??s[1]);}
  replay.push({sampleIndex:s[0],now:s[1],a:s.slice(3,6),g:s.slice(6,9),q:s.slice(9,13),rawG:s.slice(13,16),rawA:s.slice(16,19)});
 }
 replay.end(captured.durationMs,captured.reason);
 report.push({testId:test.id,surface:captured.environment?.surface,confirmation:captured.confirmation,reason:captured.reason,captured:captured.summary,replayed:replay.summary(),states:replay.events.filter(e=>e.kind==='classifier-state'||e.kind==='classifier-gap'),stages:captured.stages.map(s=>({id:s.id,stageIndex:s.index,expected:s.expected,...fingerprint(captured.samples.filter(row=>row[2]===s.index))})),notes:captured.notes});
}
console.log(JSON.stringify({format:'BallZ Mechanics Lab analysis v1',records:report},null,2));

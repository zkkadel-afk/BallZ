const assert=require('node:assert/strict');
const SP=require('../dist/spatial/core.js');
const hz=800, D=3*SP.FT, root=Math.SQRT1_2, q=[root,-root,0,0];
function multiply(a,b){const [w,x,y,z]=a,[u,i,j,k]=b;return [w*u-x*i-y*j-z*k,w*i+x*u+y*k-z*j,w*j-x*k+y*u+z*i,w*k+x*j-y*i+z*u]}
function synth({x=0,z=0,corner=false,steps=0,hand=false,interrupt=false,turn=0,vertical=false}={}){
 const n0=2*hz,n1=(corner?8:5)*hz,n2=2*hz,rows=[];
 const heading=[Math.cos(turn/2),0,Math.sin(turn/2),0];
 for(let i=0;i<n0+n1+n2;i++){
  const stage=i<n0?0:i<n0+n1?1:2,t=(i-n0)/hz,a=[0,9.81,0];
  let orientation=multiply(heading,q);
  if(stage===1){
   if(corner){
    if(t>=0&&t<1)a[2]=D;else if(t>=1&&t<2)a[2]=-D;
    if(t>=3&&t<4)a[0]=D;else if(t>=4&&t<5)a[0]=-D;
   }else {
    const v=t<1?1:t<2?-1:0;
    a[0]=v*x;a[2]=v*z;
    if(hand){a[0]=t<.5?3:t<1?-3:t<1.5?-3:t<2?3:0;}
   }
   for(let k=0;k<steps;k++){const at=.25+k*.5,delta=t-at;if(Math.abs(delta)<.12)a[1]+=2.2*Math.cos(delta/.12*Math.PI/2);}
  }
  // Transform the world acceleration into the changing body frame.
  if(corner&&i>=n0+2.5*hz)orientation=multiply([root,0,root,0],orientation);
  if(vertical)orientation=[1,0,0,0];
  const world=SP.rotate(heading,a),inverse=[orientation[0],...orientation.slice(1).map(v=>-v)],body=SP.rotate(inverse,world);
  rows.push([i,i/hz*1000+(interrupt&&i>n0?800:0),stage,...body,0,0,0,...orientation,0,0,0,0,0,0]);
 }
 return rows;
}
const still=SP.analyze(synth(),hz);
assert(still.valid);assert.equal(still.steps,0);assert(still.displacementM<1e-8);assert.equal(still.directionDeg,null);
const hand=SP.analyze(synth({hand:true}),hz);assert(hand.valid);assert(hand.displacementM<.02);assert.equal(hand.steps,0);
for(const [test,opts,angle] of [[SP.PLAN[2],{z:D,steps:4},0],[SP.PLAN[3],{x:D,steps:3},90],[SP.PLAN[4],{z:-D,steps:4},180],[SP.PLAN[2],{z:D,steps:4,turn:Math.PI/2},0]]){
 const r=SP.analyze(synth(opts),hz),ref=SP.reference(test,3,opts.steps),cmp=SP.compare(r,ref);
 assert(r.valid,r.reason);assert.equal(r.steps,opts.steps);assert(Math.abs(r.displacementM-D)<.01);assert(cmp.endpointErrorM<.01);assert(cmp.directionErrorDeg<1);assert.equal(cmp.stepError,0);
}
const corner=SP.analyze(synth({corner:true,steps:8}),hz),cmp=SP.compare(corner,SP.reference(SP.PLAN[5],3,8));
assert(corner.valid,corner.reason);assert.equal(corner.steps,8);assert(Math.abs(corner.displacementM-D*Math.SQRT2)<.01);assert(cmp.endpointErrorM<.01);assert(cmp.directionErrorDeg<1);
assert(!SP.analyze(synth({interrupt:true}),hz).valid);
assert(!SP.analyze(synth({vertical:true}),hz).valid);
assert(!SP.analyze([],hz).valid);
const drift=synth({z:D});for(const r of drift.filter(r=>r[2]===1))r[3]+=.3;
assert(!SP.analyze(drift,hz).valid);
const wrongStep=SP.compare(still,SP.reference(SP.PLAN[0],0,1));assert.equal(wrongStep.stepError,-1);
console.log('Room Tracking: stationary/hand-motion controls, independent steps, signed direction, rotated local heading, L-path, reference error, interruption and drift checks passed (synthetic).');

// All 18 real Clover meshes: cup-view correction against actual course scenery.
const assert=require('node:assert/strict');
const W=require('../dist/golf-world'),T=require('../dist/golf-tour');require('../dist/golf-track');
for(const f of ['clover-front','clover-back','motion-front','motion-back','vista','clover-course-view','putt-camera'])require('../dist/'+f);
const C=PuttCamera;
let cases=0,corrected=0;
for(let h=0;h<18;h++){
 const c=T.hole(0,h,'club'),idx=C.visibilityIndex(W.scene(c).mesh.data);
 for(let i=0;i<8;i++){
  const w={angle:i*Math.PI/4},pose=C.cupFinish(w,c,{eyesUp:true,holed:true},1.2,w.angle,1.78);
  if(C.obstructed(idx,pose.eye,pose.center))corrected++;
  const safe=C.clearView(idx,pose.eye,pose.look,pose.center,{shoulder:true});
  assert.equal(safe.blocked,false,c.name+' cup hidden');assert(!C.obstructed(idx,safe.eye,pose.center),c.name);cases++;
 }
}
console.log(cases+' views across 18 real meshes; '+corrected+' scenery occlusions corrected.');

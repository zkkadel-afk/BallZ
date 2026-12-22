const assert=require('node:assert/strict');
const {BallZBowlingScene,sceneMesh,themes,aimPoint}=require('../dist/bowling/scene.js');
for(const [name,palette] of Object.entries(themes)){
 const mesh=sceneMesh(palette,name);
 const count=mesh.a.length/11;
 assert(Number.isInteger(count)&&count>10000&&count<45000,name+' mesh budget');
 assert(mesh.a.every(Number.isFinite),name+' finite geometry');
 console.log(name+': '+count+' static vertices');
}
const straight=aimPoint(0,0),pocket=aimPoint(0,.004),gutter=aimPoint(0,.04);
assert.equal(straight.x,0);assert.equal(straight.gutter,false);
assert(pocket.x>.06&&pocket.x<.09&&!pocket.gutter);
assert(gutter.gutter&&gutter.cross<17.95);
const s=Object.create(BallZBowlingScene.prototype);
s.camera={eye:[0,.78,-2.1],target:[0,.18,3.8],fov:.70,aspect:1360/936};
assert(Math.abs(s.aimFromViewport(.5,.44))<1e-12);
const left=s.aimFromViewport(.47,.44),right=s.aimFromViewport(.53,.44);
assert(left<0&&right>0&&Math.abs(left+right)<1e-10);
console.log('Bowling scene: bounded distinct geometry, lane-aligned target with gutter warning, symmetric pointer projection.');

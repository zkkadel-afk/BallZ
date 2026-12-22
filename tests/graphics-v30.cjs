const assert=require('node:assert/strict'),fs=require('node:fs');
const T=require('../dist/golf-tour.js');require('../dist/golf-track.js');
const W=require('../dist/golf-world.js'), G=require('../dist/golf-game.js');
let volumes=0;for (let world=0;world<5;world++)for(let idx of [0,2,3,7,12,17]){
 const c=T.hole(world,idx,'club'),{mesh}=W.scene(c);
 assert(mesh.data.every(Number.isFinite));assert(mesh.data.length/10<270000);
 assert(mesh.volumes<=9);volumes+=mesh.volumes;
}
assert(volumes>0);for(const shader of [W.shaders.frag,W.shaders.shadowFrag])assert(shader.includes('leafCoverage')&&shader.includes('foliageCoverage'));
assert(!fs.readFileSync('dist/golf-track.js','utf8').includes('m.smoothTri(a,b,c,col,35)'),'stone must not use water foam material');
const c=T.hole(0,0,'club');for(const [extra,passed,expected] of [[1.6,false,'hole'],[4.8,false,'stop'],[1,true,'stop']]){
 const b={x:c.cup.x-c.cupRadius-extra,y:c.cup.y,vx:0,vy:0};G.putt(b,0,4);b.vx=b.vy=0;b._passed=passed;b.lipOut=passed;
 assert.equal(G.tick(b,c,1/180),expected);
}
for(const n of ['golf-world.js','golf-track.js','golf-game.js','golf-ui.js'])assert.equal(fs.readFileSync('dist/'+n,'utf8'),fs.readFileSync('dist/release/worldtour-1/'+n,'utf8'));
for(const page of ['index.html','putt-club.html'])assert(fs.readFileSync('dist/'+page,'utf8').includes('golf-v30.css?v=30'));
console.log('V30:',volumes,'near-course volume trees, 30 scene meshes, matching shader alpha coverage, small lip settle margin and explicit lip-outs passed.');

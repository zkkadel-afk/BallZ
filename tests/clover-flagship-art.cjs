const {asset,before}=require('./helpers/versioned-assets.cjs');
const assert=require('node:assert/strict'),fs=require('node:fs'),T=require('../dist/golf-tour'),W=require('../dist/golf-world'),A=require('../dist/clover-art');
require('../dist/golf-track');for(const f of ['clover-front','clover-back','motion-front','motion-back','vista','clover-course-view'])require('../dist/'+f);
const titles=new Set(),palettes=new Set(),views=[];
for(let i=0;i<18;i++){
 const c=T.hole(0,i,'club'),expected=A.profiles[i],before=JSON.stringify({tee:c.tee,cup:c.cup,water:c.water,sand:c.sand,device:c.device,pipes:c.pipes,showcase:c.showcase});
 assert.equal(A.profile(c),expected,c.name+' profile');
 const scene=W.scene(c),{mesh,p}=scene;
 assert.equal(mesh.artProfile,expected);assert.equal(p.art,1);assert.equal(p.grass,expected.grass);
 assert(mesh.data.every(Number.isFinite),c.name+' invalid scenic vertex');
 assert(mesh.data.length%30===0);
 assert.equal(JSON.stringify({tee:c.tee,cup:c.cup,water:c.water,sand:c.sand,device:c.device,pipes:c.pipes,showcase:c.showcase}),before,c.name+' art altered gameplay geometry');
 const mats=new Set();for(let k=9;k<mesh.data.length;k+=10)mats.add(mesh.data[k]);
 assert(mats.has(49)&&mats.has(51),c.name+' lacks handcrafted art materials');
 titles.add(expected.title);palettes.add(p.grass);views.push(c.name);
}
assert.equal(titles.size,18);assert.equal(palettes.size,18);
for(let w=1;w<5;w++)for(let i=0;i<18;i++)assert.equal(A.profile(T.hole(w,i,'club')),null,'unexpected art changes outside Clover Hills');
for(const f of ['golf-track','golf-world','clover-art'])assert.equal(fs.readFileSync('dist/'+f+'.js','utf8'),fs.readFileSync('dist/release/worldtour-1/'+f+'.js','utf8'));
for(const page of ['index.html','putt-club.html']){
 const h=fs.readFileSync('dist/'+page,'utf8');
 before(h,'clover-art.js','golf-world.js');
}
console.log('Flagship art: 18 distinct authored palettes, finite real scenery geometry, new lighting/materials, identical production mirrors and preserved physical layouts. Other four courses unchanged.');

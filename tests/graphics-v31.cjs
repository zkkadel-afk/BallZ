const {asset,before}=require('./helpers/versioned-assets.cjs');
const assert=require('node:assert/strict'),fs=require('node:fs');
const T=require('../dist/golf-tour.js');require('../dist/golf-track.js');const W=require('../dist/golf-world.js');
for(const f of ['clover-front','clover-back','motion-front','motion-back','vista','clover-course-view'])require('../dist/'+f+'.js');
const source=fs.readFileSync('dist/golf-track.js','utf8'),css=fs.readFileSync('dist/golf-v31.css','utf8'),ui=fs.readFileSync('dist/golf-ui.js','utf8');
const required=[[45,46],[46],[45,46],[47,46],[39,7]];
let max=0;const identities=new Set();
for(let i=0;i<5;i++)for(let n=0;n<18;n++){
 const c=T.hole(i,n,'club'),{mesh,p}=W.scene(c),data=mesh.data;
 const mats=new Set();for(let j=9;j<data.length;j+=10)mats.add(data[j]);
 assert(c.surface?mats.has(30)&&mats.has(29):required[i].every(v=>mats.has(v)),c.name+' missing regional material');
 assert(data.every(Number.isFinite));max=Math.max(max,data.length/10);if(n===0)identities.add(p.grass);
}
assert.equal(identities.size,5);assert(max<270000);
assert(W.shaders.frag.includes('vMat>44.5&&vMat<47.5'));assert(W.shaders.frag.includes('vMat>47.5&&vMat<48.5'));
for(const theme of ['lagoon','desert','sunset','night'])assert(css.includes('data-world='+theme));
assert(ui.includes("['gesturestart','gesturechange','gestureend']"));assert(css.includes('touch-action:none'));assert(css.includes('minmax(0,1fr)'));
for(const page of ['index.html','putt-club.html']){const html=fs.readFileSync('dist/'+page,'utf8');for(const f of ['golf-v31.css','golf-track.js','golf-world.js','golf-ui.js'])asset(html,f);}
console.log('V31: five independent turf palettes, region-specific rail and obstacle materials on all 90 holes, max vertices '+max+', shader, gesture guard and versioned responsive UI verified.');

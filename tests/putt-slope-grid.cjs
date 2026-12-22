// Green-reader retirement: preserve authored terrain and the shot model, never recreate an overlay.
const assert=require('node:assert/strict'),fs=require('node:fs');
const T=require('../dist/golf-tour.js'),G=require('../dist/golf-game.js');
require('../dist/golf-track.js');const W=require('../dist/golf-world.js'),C=require('../dist/putt-camera.js');
for(const f of ['grade','describe','markers','grid','paint','paintMap'])assert.equal(C[f],undefined,f);
assert.equal(W.greenRead,undefined);
for(const file of ['golf-ui.js','golf-world.js','putt-camera.js','clover-course-view.js','putt-experience.js','index.html','putt-club.html']){
 assert(!/golfReading|readGreen|greenRead|read slope|slope view|hide slope/i.test(fs.readFileSync('dist/'+file,'utf8')),file);
}
let varied=0;
for(let w=0;w<5;w++)for(let h=0;h<18;h++){
 const c=T.hole(w,h,'club'),b=G.newBall(c),original=JSON.stringify(b);
 const heights=c.surface?c.surface.rows.flat().map(p=>p.h):Array.from({length:65},(_,i)=>c.height(i*10));
 assert(heights.every(Number.isFinite),c.name);
 if(Math.max(...heights)-Math.min(...heights)>1)varied++;
 assert.deepEqual(C.accents(c,b,{aim:true,readGreen:true}),{lift:0,pull:0});
 assert.equal(JSON.stringify(b),original);
}
assert(varied>10);
console.log('Green-reader entry points removed; all 90 authored courses retain terrain; no read-mode camera lift.');

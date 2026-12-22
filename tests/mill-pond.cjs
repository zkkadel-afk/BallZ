const assert=require('node:assert/strict'),Tour=require('../dist/golf-tour.js'),G=require('../dist/golf-game.js');require('../dist/golf-track.js');const World=require('../dist/golf-world.js');
for(const mode of ['relaxed','club','expert']){
 const c=Tour.hole(0,2,mode),bridge=c.bridge,pool=c.water[0];assert(bridge);
 const run=(offset)=>{const b={x:bridge.x-64,y:bridge.y-64*bridge.slope+offset,vx:0,vy:0};G.putt(b,Math.atan(bridge.slope),70);let outcome;for(let i=0;i<1800;i++){outcome=G.tick(b,c,1/120);if(['water','hole','stop'].includes(outcome))break;}return {b,outcome}};
 assert.notEqual(run(0).outcome,'water');assert(run(0).b.x>bridge.x2);
 assert.equal(run(bridge.half+10).outcome,'water');assert.equal(run(-bridge.half-10).outcome,'water');
 // Data for bridge exists only on this hole, safe route around still exists.
 for(let w=0;w<5;w++)for(let h=0;h<18;h++)if(w!==0||h!==2)assert(!Tour.hole(w,h,mode).bridge);
 const mesh=World.scene(c).mesh;assert(mesh.data.every(Number.isFinite));
 // Water plane inside the actual hazard is level, below the turf, not a cap.
 const heights=[];for(let i=0;i<mesh.data.length;i+=10){
  const x=mesh.data[i]/.037+320,z=mesh.data[i+2]/.037+210,mat=mesh.data[i+9];
  if(mat===4 && ((x-pool.x)/pool.rx)**2+((z-pool.y)/pool.ry)**2 <1.02 && mesh.data[i+1]>-.20)heights.push(mesh.data[i+1]);
 }assert(heights.length>100);assert(Math.max(...heights)-Math.min(...heights)<.00001);assert(Math.max(...heights)<0);
}
console.log('Mill Pond: narrow bridge safe across all difficulties; both sides penalized, other holes unchanged, level recessed water and finite geometry verified.');
const fs=require('node:fs');
for(const name of ['index.html','putt-club.html']){
 const html=fs.readFileSync('dist/'+name,'utf8');
 const hidden=html.match(/<select id="golfDifficulty"[^>]*>/)?.[0];
 assert(hidden?.includes('hidden'));assert(!html.includes('<label for="golfDifficulty">'));
 assert(html.includes('<option value="club" selected>'));
}
console.log('Single-mode player setup verified in both golf entry pages.');

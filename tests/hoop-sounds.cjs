/* Ten distinct rim hits rotate without repeats. */
const assert=require('node:assert/strict'),fs=require('node:fs'),S=require('../dist/court-games/hoop-sounds.js');
assert.equal(S.RIM.length,10);assert.equal(S.BOARD.length,5);assert.equal(new Set([...S.RIM,...S.BOARD].map(h=>JSON.stringify([h.ring,h.knock]))).size,15);
for(const list of [S.RIM,S.BOARD]){const next=S.bag(list);let last=null;for(let round=0;round<200;round++){const seen=new Set();for(let i=0;i<list.length;i++){const hit=next();assert.notEqual(hit,last,'never twice in a row');last=hit;seen.add(hit)}assert.equal(seen.size,list.length,'every sound plays before any returns')}}
const game=fs.readFileSync('dist/court-games/game.js','utf8');assert(game.includes("kind==='rim'?nextRim():nextBoard()"));
for(const f of ['index.html','putt-club.html']){const h=fs.readFileSync('dist/'+f,'utf8');assert(h.indexOf('court-games/hoop-sounds.js')>0&&h.indexOf('court-games/hoop-sounds.js')<h.indexOf('court-games/game.js'))}
console.log('Hoop sounds: 10 rim and 5 backboard hits, shuffled rotation, no back-to-back repeats.');

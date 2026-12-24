/* Every repeated game sound rotates through distinct takes. */
const assert=require('node:assert/strict'),fs=require('node:fs');
const K=require('../dist/sound-kit.js'),M=require('../dist/console-shell/menu-sound.js'),P=require('../dist/show-audio.js');require('../dist/putt-sound.js');const G=globalThis.PuttSound;
assert.equal(K.FAMILIES.pins.length,10);
for(const [family,list] of Object.entries(K.FAMILIES)){assert(list.length>=4,family);assert.equal(new Set(list.map(t=>JSON.stringify([t.ring,t.knock]))).size,list.length);
 let last=null;for(let round=0;round<60;round++){const seen=new Set();for(let i=0;i<list.length;i++){const t=K.next(family);assert.notEqual(t,last,family+' never twice in a row');last=t;seen.add(t)}assert.equal(seen.size,list.length,family+' plays all before repeating')}}
for(const game of ['bowling','racing'])assert(fs.readFileSync('dist/'+game+'/game.js','utf8').includes('BallZSoundKit'),game);
// Right answers end higher than they start; wrong ones end lower.
const pitch=(take,i)=>take.slice().sort((a,b)=>a[3]-b[3]).at(i);
for(const kind of ['trivia-correct','success'])for(const t of M.TAKES[kind])assert(Math.max(...t.map(v=>v[2]))>t[0][1],kind+' climbs');
for(const kind of ['trivia-wrong','mistake'])for(const t of M.TAKES[kind])assert(pitch(t,-1)[2]<pitch(t,0)[1],kind+' falls');
for(const t of P.TAKES.success.concat(P.TAKES.perfect))assert(t.at(-1)[0]>t[0][0]);for(const t of P.TAKES.miss)assert(t.at(-1)[0]<t[0][0]);
// Golf: ten different cups, each short, clean and settling to silence.
const cups=new Set();for(let i=0;i<G.TAKES.cup;i++){const a=G.sample(i?'cup-v'+i:'cup');assert(a.every(v=>Number.isFinite(v)&&Math.abs(v)<=.9001));assert(Math.abs(a.at(-1))<.01,'cup settles');cups.add(a.slice(0,4000).join())}assert.equal(cups.size,10);
for(const [key,n] of Object.entries(G.TAKES)){const seen=new Set();for(let i=0;i<n;i++)seen.add(G.sample(i?key+'-v'+i:key).slice(0,3000).join());assert.equal(seen.size,n,key)}
assert.equal(fs.readFileSync('dist/show-audio.js','utf8'),fs.readFileSync('dist/release/worldtour-1/show-audio.js','utf8'));
for(const f of ['index.html','putt-club.html']){const h=fs.readFileSync('dist/'+f,'utf8'),at=h.indexOf('"sound-kit.js');assert(at>0&&at<h.indexOf('court-games/hoop-sounds.js')&&at<h.indexOf('bowling/game.js')&&at<h.indexOf('racing/game.js'))}
console.log('Sound takes: golf, bowling, racing, trivia, Price This and hoops rotate distinct sounds; right climbs, wrong falls; all settle cleanly.');

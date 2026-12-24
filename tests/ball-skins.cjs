// Ball2 sport skins: bowling, basketball (all modes) and the Putt Club golf ball.
const assert=require('assert'),fs=require('fs'),path=require('path');
const file=p=>fs.readFileSync(path.join(__dirname,'..',p),'utf8');
const Skins=require('../dist/console-controls/ball-skins.js');
const close=(a,b,e=1e-6)=>Math.abs(a-b)<e;

// Every skin keeps the Ball2 identity: red -Y half, blue +Y half, green groove.
for(const name of ['bowl','hoop']){
 const red=Skins.sample(name,[.3,-.8,-.5]),blue=Skins.sample(name,[.3,.8,-.5]),groove=Skins.sample(name,[.5,0,-.86]);
 assert(red[0]>red[2],name+' lower half is red');
 assert(blue[2]>blue[0],name+' upper half is blue');
 assert(groove[1]>.8&&groove[1]>groove[2],name+' equator is the green groove');
}
// Bowling: three dark finger holes facing the local +Z side.
const hole=Skins.sample('bowl',[-.20,.28,.94]);assert(Math.max(...hole)<.05,'finger hole is dark');
// Basketball: dark ribs, and the green groove is edged in black.
assert(Math.max(...Skins.sample('hoop',[0,.5,.866]))<.1,'centre rib is dark');
assert(Math.max(...Skins.sample('hoop',[.5,.069,-.86]))<.1,'groove has a black edge');
// Showtime gold keeps the ribs and groove, without red/blue.
const gold=Skins.sample('hoopGold',[.3,.8,-.5]);assert(gold[0]>gold[2]&&gold[1]>gold[2],'gold leather');

// Baked textures: power-of-two height, RGBA albedo and normal maps.
const t=Skins.texture('bowl');assert.equal(t.W,2*t.H);assert.equal(t.A.length,t.W*t.H*4);assert.equal(t.N.length,t.A.length);
assert.equal(Skins.texture('bowl'),t,'textures are baked once');

// Pose: orthonormal basis, pole on +Y, spin carried by parallel transport.
let M=Skins.basisFromAxis([0,0,1]);
for(const v of M)assert(close(Math.hypot(...v),1,1e-9));
assert(close(M[0][0]*M[1][0]+M[0][1]*M[1][1]+M[0][2]*M[1][2],0,1e-9));
assert.deepEqual(M[1],[0,0,1]);
const N=Skins.basisFromAxis([0,.0998,.995],M);assert(N[0][0]*M[0][0]+N[0][1]*M[0][1]+N[0][2]*M[0][2]>.99,'small tilt keeps the previous spin');
// Without a previous pose the local +Z side (finger holes) faces the viewer.
assert(Skins.basisFromAxis([1,0,0])[2][2]>.9);
// No DOM: drawing reports false so callers keep their existing ball.
assert.equal(Skins.draw(null,0,0,10,'hoop',M),false);

// Wiring: loaded on both entry pages before the lazy game templates.
for(const page of ['dist/index.html','dist/putt-club.html']){
 const html=file(page),at=html.indexOf('console-controls/ball-skins.js');
 assert(at>0&&at<html.indexOf('<template data-bz-game="bowling">'),page+' loads ball skins first');
}
assert.match(file('dist/bowling/scene.js'),/upload\(gl,'bowl',\[6,7\]\)/);
assert.match(file('dist/bowling/scene.js'),/vM>8\.5&&vM<9\.5/);
assert.match(file('dist/basketball/scene.js'),/drawAxis\?\.\(c,x,y,r,axis,'hoop','shootout'\)/);
assert.match(file('dist/court-games/full-court-camera.js'),/drawAxis\?\.\(c,p\.x,p\.y,r,axis,'hoop','full-court'\)/);
assert.match(file('dist/court-games/full-court-scene.js'),/'hoop','full-court-scene'/);
assert.match(file('dist/court-games/arcade-scene.js'),/drawSpin\?\.\(c,x,y,r,roll,gold\?'hoopGold':'hoop',turn\)/);
// Golf: candy-gloss caps, 21 dimple rows, smooth groove rows, clear-coat sheen.
const golf=file('dist/release/worldtour-1/golf-world.js');
assert.match(golf,/3\.14159265\/21\./);assert.match(golf,/if\(abs\(sin\(lat\)\)<\.12\)continue;/);
assert.match(golf,/vec3 cap=side<0\.\?vec3\(\.70,\.15,\.23\):vec3\(\.12,\.29,\.74\);/);
assert.match(golf,/reflect\(-E,dent\)/);
console.log('Ball skins: Ball2 halves and groove on bowling and basketball, finger holes, ribs with edged groove, gold showtime, posing, page wiring and glossy golf passed.');

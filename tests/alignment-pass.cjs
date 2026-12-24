/* Layout contracts that are easy to lose in the shared menu cascade. */
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const dist=path.join(__dirname,'../dist'),read=f=>fs.readFileSync(path.join(dist,f),'utf8');
const index=read('index.html'),putt=read('putt-club.html');
for(const html of [index,putt]){
 const sheets=[...html.matchAll(/rel="stylesheet" href="([^"?]+)/g)].map(m=>m[1]);
 assert.equal(sheets.at(-1),'console-controls/alignment.css','the alignment pass loads last');
}
assert.doesNotMatch(read('console-controls/sports-visual-polish.css'),/bowlOverlay\[data-screen=paused\][^{]*:first-child[^{]*\{[^}]*grid-column:1\/-1/,'Bowling Resume never spans the row and strands Home off-center');
const key=read('console-controls/menu-key.css');
assert.match(key,/\.bz-gesture-mark\{inset:auto!important;top:15px!important;left:9px!important/,'Tap blue marks the blue left half');
assert.match(key,/\[data-gesture=right\] \.bz-gesture-mark\{left:21px!important\}/,'Tap red marks the red right half');
const {parse}=require(path.join(dist,'console-controls/menu-key.js'));
assert.deepEqual(parse('Toss Back'),['toss','Back'],'Back gets the same art as every other control');
assert.match(read('racing/game.js'),/BallZMenuKey\?\.decorate/,'on-demand Racing paints the shared legend');
// Load the live coach the way the page does: the in-game move card draws with it.
const root={document:{querySelector:()=>null}};
new Function('globalThis','module',read('console-controls/live-coach.js'))(root,undefined);
assert.equal(typeof root.BallZLiveCoach.draw,'function','the Shoot card can draw its demonstration');
assert.equal(typeof root.BallZLiveCoach.show,'function');
console.log('Alignment pass contracts passed.');

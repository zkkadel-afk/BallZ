const {asset,before}=require('./helpers/versioned-assets.cjs');
const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
for(const page of ['index.html','putt-club.html']){
 const html=fs.readFileSync('dist/'+page,'utf8');
 for(const id of ['bzPreviewToggle','bzQuickPreview','connectionStatus','connectionDetail','bzBallControl'])assert.equal((html.match(new RegExp('id="'+id+'"','g'))||[]).length,1);
 assert(html.includes('id="bzQuickPreview" class="bz-quick-preview" hidden'));
 assert(!html.includes('.mp4'),'Preview video must not be in initial markup');
 asset(html,'quick-preview.js');assert(/quick-preview\.js\?v=[^"]+" defer/.test(html));
 assert(html.includes('data-state="disconnected"'));
}
const js=fs.readFileSync('dist/console-shell/quick-preview.js','utf8');
assert(js.includes("video.preload='none'")&&js.includes("video.muted=true")&&js.includes("video.removeAttribute('src')"));
assert(js.includes("if(home.hidden)stop()")&&js.includes("if(document.hidden)stop()")&&js.includes("if(panel.open)stop()"));
assert(!/\b(showPage|chooseDevice|onMotion|onTap|localStorage|fetch)\s*\(/.test(js),'Preview must not modify game state, sensor, or storage');
for(const file of ['dist/console-shell/quick-preview.js','dist/console-shell/console.js','dist/console-controls/menu-controls.js'])new vm.Script(fs.readFileSync(file,'utf8'));
const video=fs.statSync('dist/console-shell/art/previews/putt-club.mp4');assert(video.size<400000&&video.size>0);
const G=require('../dist/golf-game.js'),T=require('../dist/golf-tour.js'),c=T.hole(1,0,'club'),b=G.newBall(c);G.putt(b,7*Math.PI/180,83);let result;for(let i=0;i<600;i++){result=G.tick(b,c,1/60);if(['hole','stop','water'].includes(result))break;}assert.equal(result,'hole');
console.log('V40 console: static shell, lazy video and teardown, isolated demonstrations, asset budget, actual preview shot and syntax passed.');

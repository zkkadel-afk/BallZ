const {asset,before}=require('./helpers/versioned-assets.cjs');
const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const files=['dist/index.html','dist/putt-club.html'];
for(const file of files){
 const html=fs.readFileSync(file,'utf8');
 assert(html.indexOf('id="bzConsole"')<html.indexOf('class="bz-console-legacy" hidden inert'));
 assert(html.includes('class="bz-console-legacy" hidden inert'));
 const ids=[...html.matchAll(/\bid="([^"]+)"/g)].map(m=>m[1]);
 assert.equal(new Set(ids).size,ids.length,'Unique element IDs');
 const scripts=[...html.matchAll(/<script src="([^"]+)"([^>]*)>/g)];
 assert(scripts.length>=35);
 // One independent, early asynchronous Bluetooth preflight; all other
 // scripts must defer, never block the parser. Assert dependency and high
 // priority by resource name rather than a fixed script index so additions
 // (menu key, music catalogue, etc.) cannot invalidate an unrelated check.
 const path=s=>s[1].split('?')[0];
 const asyncScripts=scripts.filter(s=>/\basync\b/.test(s[2]));
 assert.deepEqual(asyncScripts.map(path),['console-controls/bluetooth-preflight.js']);
 assert(scripts.filter(s=>s!==asyncScripts[0]).every(s=>/\bdefer\b/.test(s[2])),'Only the preflight may run before parsing completes');
 asset(html,'bluetooth-preflight.js');
 const critical=['release/worldtour-1/decoder.js','release/worldtour-1/motion-events.js','release/worldtour-1/flight-metrics.js','release/worldtour-1/intelligence.js','release/worldtour-1/calibration-profile.js','console-controls/instruction-gate.js','engine.js','release/worldtour-1/sensor-tests.js','release/worldtour-1/studio.js'];
 let prev=scripts.indexOf(asyncScripts[0]);
 assert(/fetchpriority="high"/.test(asyncScripts[0][2]));
 for(const file of critical){const i=scripts.findIndex(s=>path(s)===file);assert(i>prev,file+' must retain early dependency order');assert(/fetchpriority="high"/.test(scripts[i][2]),file+' must load at high priority');prev=i;}
 const dependency=(a,b)=>{const x=scripts.findIndex(s=>path(s)===a),y=scripts.findIndex(s=>path(s)===b);assert(x>=0&&y>x,a+' must load before '+b);};
 dependency('console-controls/menu-key.js','console-controls/menu-controls.js');
 dependency('console-shell/menu-sound.js','console-shell/master-sound.js');
 dependency('console-shell/master-sound.js','console-shell/arcade-music.js');
 dependency('console-shell/music-catalog.js','console-shell/arcade-music.js');
 dependency('console-shell/arcade-music.js','console-shell/console.js');
 for(const file of ['full-court-camera.js','full-court-scene.js','arcade-scene.js'])dependency('court-games/perfect-feedback.js','court-games/'+file);
 const order=(a,b)=>before(html,a,b);
 order('menu-sound.js','console-shell/console.js');
 order('engine.js','studio.js');order('studio.js','price-data.js');order('studio.js','golf-world.js');order('engine.js','app.js');order('golf-ui.js','app.js');order('putt-round-save.js','golf-ui.js');order('clover-art.js','golf-world.js');order('tour-art.js','golf-world.js');order('app.js','menu-controls.js');
 for(const [,code] of html.matchAll(/<script>([\s\S]*?)<\/script>/g))new vm.Script(code);
 for(const gesture of ['left','right','select','back'])assert(html.includes('data-gesture="'+gesture+'"'));
 for(const name of ['putt-club','price-this','color-rush','spin-vault','sky-strike']){
  const base='dist/console-shell/art/';
  const original=fs.statSync(base+name+'.webp').size;
  for(const type of ['thumb','mobile'])assert(fs.statSync(base+type+'/'+name+'.webp').size<original);
 }
}
assert.equal(fs.readFileSync(files[0],'utf8'),fs.readFileSync(files[1],'utf8'));
for(const f of ['golf-ui.js','app.js'])assert.equal(fs.readFileSync('dist/'+f,'utf8'),fs.readFileSync('dist/release/worldtour-1/'+f,'utf8'));
assert.match(fs.readFileSync('dist/golf-ui.js','utf8'),/function golfHomeDraw\(\)\{if\(document\.getElementById\?\.\('bzConsole'\)\)return;/);
assert.match(fs.readFileSync('dist/release/worldtour-1/studio.js','utf8'),/if\(typeof startEarlyRestore==='function'\)startEarlyRestore\(\)/);
assert.match(fs.readFileSync('dist/app.js','utf8'),/function prepareLabSphere\(\)/);
console.log('Static first paint, script order, gesture strip, asset dimensions/weights and mirror consistency passed.');

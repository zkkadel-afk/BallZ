/* Checks the real arcade route functions and asset insertion without BLE. */
const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const read=p=>fs.readFileSync('dist/'+p,'utf8');
const app=read('release/worldtour-1/app.js');
assert.equal(app,read('app.js'),'active and compatibility app source mirror');
const html=read('index.html');assert.equal(html,read('putt-club.html'),'compatibility page mirror');
for(const entry of ['racing/physics.js','racing/controls.js','racing/scene.js','racing/game.js']){
 const index=html.indexOf('src="'+entry+'?');assert(index>=0&&index<html.indexOf('src="release/worldtour-1/app.js?'),entry+' script precedes arcade boot');
}
assert(html.includes('id="racing" class="page"'));assert(html.includes('data-page="racing" data-art="racing" data-kind="Solo play"'));assert(!html.includes('data-bz-roadmap="racing"'));
for(const name of ['racing.webp','mobile/racing.webp','thumb/racing.webp'])assert(fs.statSync('dist/console-shell/art/'+name).size>5000);
const routes=['home','racing','basketball','bowling','trivia','golf'];const elements=routes.map(id=>({id,hidden:id!=='home'}));
const calls=[],basketCalls=[];const doc={body:{classList:{toggle(){}}},documentElement:{dataset:{},removeAttribute(){}},querySelectorAll:sel=>sel==='.page'?elements:[],getElementById:id=>id==='bzConsole'?{}:null};
const window={scrollTo(){},BallZRacing:{setReady:v=>calls.push(['ready',v]),enter:()=>calls.push(['enter']),leave:()=>calls.push(['leave']),sample:(...a)=>calls.push(['sample',...a])},BallZBasketball:{setReady:v=>basketCalls.push(['ready',v]),enter:()=>basketCalls.push(['enter']),leave:()=>basketCalls.push(['leave']),sample:(...a)=>basketCalls.push(['sample',...a])}};
const context=vm.createContext({document:doc,window,history:{replaceState(){}},performance:{now:()=>1000},console,liveFlight:{push(){}},
  page:'home',round:null,phase:'ready',calDone:true,accel:[1,2,3],gyro:[.1,.2,.3],q:[1,0,0,0],arcadeMenuGesture:null,arcadeMenuPause:0,remoteOn:false});
const show=app.slice(app.indexOf('function showPage('),app.indexOf("document.querySelectorAll('[data-page]')"));
const motion=app.slice(app.indexOf('function onMotion('),app.indexOf('function onMotion(')+app.slice(app.indexOf('function onMotion(')).indexOf('\n'));
vm.runInContext(show+'\n'+motion,context);
vm.runInContext("showPage('racing')",context);
assert.deepEqual(calls,[['ready',true],['enter']]);assert.equal(elements.find(e=>e.id==='racing').hidden,false);
vm.runInContext("showPage('racing');onMotion(.2,.02);phase='reconnecting';onMotion(.2,.02);phase='ready';calDone=false;onMotion(.2,.02);showPage('home');onMotion(.2,.02)",context);
assert.equal(calls.filter(e=>e[0]==='enter').length,1);
assert.deepEqual(calls.filter(e=>e[0]==='sample'),[['sample',[1,2,3],[.1,.2,.3],.02,[1,0,0,0]]]);
assert.equal(calls.filter(e=>e[0]==='leave').length,1);assert.equal(elements.find(e=>e.id==='racing').hidden,true);
vm.runInContext("showPage('racing')",context);assert.deepEqual(calls.slice(-2),[['ready',false],['enter']]);
const shell=read('console-shell/console.js');assert(shell.includes('window.BallZRacing?.startDemo()')&&shell.includes('quickRace'));assert(read('console-shell/quick-preview.js').includes('renderer.create(canvas)'));
console.log('Racing route, script order, artwork, one input bridge, clean lifecycle, ready gate, compatibility mirrors and demo/preview integration verified.');

for(const entry of ['basketball/physics.js','basketball/controls.js','basketball/scene.js','basketball/game.js']){
 const index=html.indexOf('src="'+entry+'?');assert(index>=0&&index<html.indexOf('src="release/worldtour-1/app.js?'),entry+' script precedes arcade boot');
}
assert(html.includes('id="basketball" class="page"'));assert(html.includes('data-page="court-games" data-art="basketball" data-kind="Solo &amp; party"'));assert.equal((html.match(/data-art="basketball" data-kind=/g)||[]).length,1,'one basketball launcher card');assert(!html.includes('data-page="basketball" data-art='));assert(!html.includes('data-bz-roadmap="basketball"'));
vm.runInContext("calDone=true;showPage('basketball');showPage('basketball');onMotion(.2,.02);phase='reconnecting';onMotion(.2,.02);phase='ready';calDone=false;onMotion(.2,.02);showPage('home');onMotion(.2,.02)",context);
assert.deepEqual(basketCalls,[['ready',true],['enter'],['sample',[1,2,3],[.1,.2,.3],.02,[1,0,0,0]],['leave']]);
assert.equal(elements.find(e=>e.id==='basketball').hidden,true);
assert(shell.includes("current.id==='court-games'")&&shell.includes('Choose mode'));
const hub=read('court-games/game.js');assert(!hub.includes("option('cgHoop'")&&hub.includes("option('cgArcade','Arcade Basketball'")&&hub.includes("option('cgFull','Full Court'"));assert(read('basketball/game.js').includes("$('bbMoreGames').onclick=()=>showPage('court-games')"));
assert(read('console-shell/quick-preview.js').includes("'court-games':courtGamesDemo"));
console.log('Basketball isolated route, script order, one ready-gated sensor bridge, unified two-mode launcher, return and preview verified.');

/* Deterministic regression for the native short-round pause/return flow. */
const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const app=fs.readFileSync('dist/app.js','utf8');
assert.equal(app,fs.readFileSync('dist/release/worldtour-1/app.js','utf8'));
const actions=app.slice(app.indexOf('let arcadeMenuGesture='),app.indexOf('function finish('));
let now=10000;
const nodes=new Map(),element=()=>({dataset:{},hidden:false,disabled:false,textContent:'',classList:{toggle(){}},focus(){},style:{setProperty(){}},click(){this.onclick?.()}});
const $=id=>{if(!nodes.has(id))nodes.set(id,element());return nodes.get(id)};
let dialog;
const doc={body:{append(){},classList:{toggle(){}}},createElement(){let children={};dialog={...element(),open:false,setAttribute(){},addEventListener(){},showModal(){this.open=true},close(){this.open=false},querySelector(sel){return children[sel]??=element()},querySelectorAll(){return ['[data-continue]','[data-reconnect]','[data-home]','[data-end]'].map(s=>this.querySelector(s))}};return dialog;}};
class Motion{start(){}stop(){}}
const ctx={window:{},document:doc,$,performance:{now:()=>now},round:null,arcadeLastMotion:0,phase:'ready',BallZInternet:{MotionInput:Motion},ImpactDetector:Motion,ShakeDetector:Motion};
vm.createContext(ctx);vm.runInContext(actions,ctx);
const run=s=>vm.runInContext(s,ctx);
run('start("spin");round.score=3.5');now+=4000;run('arcadeRoundMenu()');assert(dialog.open);assert.equal(run('arcadeMenuPause'),now);
now+=20000;run('arcadeParkSpin()');assert.equal(run('round'),null);assert.equal(run('arcadeSavedSpin.remaining'),11000);assert.equal(run('arcadeSavedSpin.score'),3.5);assert(ctx.window.BallZArcadeResume('spin'));assert(!dialog.open);
now+=10000;run('arcadeRestoreSpin()');assert(dialog.open);assert.equal(run('round.score'),3.5);assert(dialog.querySelector('[data-continue]').disabled,'fresh motion required before resuming');
now+=1000;run('phase="disconnected";arcadeNeedsMotion=true;arcadeRoundMenu(true)');assert(!dialog.querySelector('[data-reconnect]').hidden);run('arcadeResumeRound()');assert(dialog.open);
now+=20000;run('phase="ready";arcadeMenuRefresh()');assert(dialog.querySelector('[data-continue]').disabled);run('arcadeNeedsMotion=false;arcadeMenuRefresh()');assert(!dialog.querySelector('[data-continue]').disabled);
run('arcadeResumeRound()');assert(!dialog.open);assert.equal(run('round.end')-now,11000,'no time lost while away, disconnected or paused');assert.equal(run('round.score'),3.5);
assert(app.includes('if(round.type===\'spin\')arcadeParkSpin()'));
assert(app.includes('if(p===\'spin\'&&previousPage!==p&&arcadeSavedSpin)arcadeRestoreSpin()'));
assert(app.includes('arcadeNeedsMotion&&phase===\'ready\''));
for(const file of ['index.html','putt-club.html']){
 const html=fs.readFileSync('dist/'+file,'utf8');assert(html.includes('id="priceMenuArcade"'));assert(html.includes('id="golfMenuArcade"'));assert(html.includes('play-polish.css?'));
}
console.log('Spin Vault pauses and preserves score/time on exit, reconnection and stale motion; waits for fresh motion before continuing. Both games expose Arcade from pause.');

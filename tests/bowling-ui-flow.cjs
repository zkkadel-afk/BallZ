const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const shell=fs.readFileSync('dist/console-shell/console.js','utf8');
const game=fs.readFileSync('dist/bowling/game.js','utf8');
function launch({saved=false,ready=false,restoring=false,skip=false,decision=null,id='bowling',dev=true,supported=true}={}){
 const calls=[];
 const context={calls,current:{id},retiredIds:new Set(),$:id=>id==='connect'?{click:()=>calls.push('connect')}:true,quickPuttAvailable:()=>false,quickPriceAvailable:()=>false,
  window:{BallZDevDemo:dev,BallZBowlingEntry:{hasSaved:saved,resumeSaved:()=>calls.push('resume'),discardSaved:()=>calls.push('discard'),startDemo:()=>calls.push('demo')}},
  go:id=>calls.push(id),tone:()=>{},panel:{open:false},connectionUI:()=>({ready,restoring,supported,action:restoring?'Connecting':'Connect ball'})};
 vm.runInNewContext(shell.slice(shell.indexOf('  function savedGame('),shell.indexOf("  play.addEventListener('click',launch)"))+'\nchooseSavedGame=()=>calls.push("choose");launch({skipQuickDemo:'+skip+',decision:'+JSON.stringify(decision)+'})',context);
 return calls;
}
assert.deepEqual(launch({saved:true,ready:true}),['choose']);
assert.deepEqual(launch({saved:true,ready:true,decision:'continue'}),['bowling','resume']);
assert.deepEqual(launch({saved:true,ready:true,decision:'new'}),['discard','bowling']);
assert.deepEqual(launch({saved:true}),['choose']);
assert.deepEqual(launch(),['bowling','demo']);
assert.deepEqual(launch({ready:true}),['bowling']);
assert.deepEqual(launch({restoring:true}),['bowling']);
assert.deepEqual(launch({saved:true,skip:true}),['choose']);
assert.deepEqual(launch({saved:true,id:'golf'}),['golf']);
assert.deepEqual(launch({dev:false}),['connect']);
assert.deepEqual(launch({dev:false,saved:true}),['connect']);
assert.deepEqual(launch({dev:false,supported:false}),[]);
assert.deepEqual(launch({dev:false,saved:true,ready:true}),['choose']);
let modal,restores=0,starts=0;
const context={init:()=>true,state:'setup',savedRoundValid:()=>true,read:()=>({}),STORE:'s',
 showOverlay:(title,copy,items)=>{modal=items},restore:()=>{restores++},
 write:()=>{starts++},PREF:'p',config:{theme:'club',players:1,frames:3,mode:'demo',space:'compact'},
 setTheme:()=>{},window:{BallZBowlingPhysics:{Match:class {}}},lane:{rack:()=>{}},controls:{configure:()=>{}},
 overlay:{},clearBanner:()=>{},persist:()=>{},beginShot:()=>{},resumePending:false,match:null,history:[],streaks:[]};
vm.runInNewContext(game.slice(game.indexOf('function newMatch('),game.indexOf('function beginShot('))+'\nnewMatch()',context);
assert.equal(starts,0);assert.equal(modal[0].title,'Continue');assert.equal(modal[0].primary,true);
modal[0].click();assert.equal(restores,1);assert.equal(starts,0);
modal[1].click();assert.equal(starts,1);
console.log('Bowling flow: Saved games ask before resuming, select setup remains available, quick demo remains available, new-round confirmation defaults to preserving a save.');

// Tenth-frame fill ball is a fresh rack after a spare, not a second spare.
// A strike followed by a spare still uses the spare notation on ball three.
const format=vm.runInNewContext(game.slice(game.indexOf('function frameText('),game.indexOf('function updateHUD('))+'\nframeText');
for(const [rolls,expected] of [[[7,3,7],'7  /  7'],[[7,3,10],'7  /  X'],[[10,7,3],'X  7  /'],[[10,10,10],'X  X  X'],[[0,10,0],'–  /  –'],[[10,0,10],'X  –  /'],[[7,2],'7  2']])assert.equal(format(rolls),expected);
// The player's aim is the shot: no hidden correction between arrow and ball.
assert(!/shotAngle/.test(game));
const title=d=>vm.runInNewContext(game.slice(game.indexOf('function lineTitle('),game.indexOf('// Overhead view'))+'\nlineTitle()',{lineResult:d===null?null:{degrees:d}});
assert.equal(title(null),'Watch the lane');assert.equal(title(3),'Super straight!');assert.equal(title(-10),'Nice and straight!');assert.equal(title(-25),'Curved left!');assert.equal(title(25),'Curved right!');
// Rounds saved in an older mode continue in the current one with bumpers up.
const modern=vm.runInNewContext(game.slice(game.indexOf('const modern='),game.indexOf('let config='))+'\nmodern');
for(const mode of ['roll','toss','twist'])assert.equal(modern({mode}).mode,'sport');
assert.equal(modern({mode:'demo'}).mode,'demo');assert.equal(modern({}).bumpers,true);assert.equal(modern({bumpers:false}).bumpers,false);
console.log('Bowling fill-ball notation, straightness words and older saved rounds passed.');

const resumeDescription=vm.runInNewContext(game.slice(game.indexOf('function savedRoundDescription('),game.indexOf('function restore('))+'\nsavedRoundDescription',{themes:{club:{name:'The Club'}},window:{BallZBowlingPhysics:require('../dist/bowling/physics.js')}});
assert.equal(resumeDescription({config:{theme:'club',players:1,frames:3},history:[10]}),'The Club · Frame 2 of 3 · 1 player');
assert.equal(resumeDescription({config:{theme:'club',players:2,frames:10},history:[10,10,5]}),'The Club · Frame 2 of 10 · 2 players');
assert.equal(resumeDescription({config:{theme:'club',players:1,frames:3},history:[9,10]}),'The Club · 1 player');

// Run production connection and frame functions with the real state names.
{
 const events=[],calls=[];
 const c={visible:true,state:'rolling',ready:true,match:{},physical:()=>true,controls:{connectionInterrupted:()=>calls.push('clear'),health:()=>null},bowlLog:(...a)=>events.push(a),pauseGame:(m,cause)=>{calls.push(cause);c.state='paused'},$:(id)=>({}),navigator:{bluetooth:{}},resumePending:false,renderSetupKey:()=>{},restore:()=>{}};
 vm.createContext(c);vm.runInContext(game.slice(game.indexOf('function phaseChange('),game.indexOf('function sample(')),c);
 vm.runInContext('phaseChange("disconnected")',c);assert.equal(c.state,'rolling');assert.deepEqual(calls,['clear']);assert.equal(events[0][0],'deferred');
 c.state='result';vm.runInContext('phaseChange("disconnected")',c);assert.equal(c.state,'result');
 c.state='aim';vm.runInContext('phaseChange("disconnected")',c);assert.equal(c.state,'paused');assert.equal(calls.at(-1),'connection');
}
console.log('Bowling game connection interruption preserves released animation and result; aim disconnect still pauses.');

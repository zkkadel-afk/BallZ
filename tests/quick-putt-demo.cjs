const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const {courseImage}=require('../dist/console-controls/guided-setup.js');
const worlds={meadow:'forest',lagoon:'lagoon',desert:'desert',sunset:'sunset',night:'night'};
for(const [world,image] of Object.entries(worlds)){
 const button={dataset:{world}},thumb=courseImage(button),full=courseImage(button,false);
 assert.equal(thumb,'console-shell/art/courses/'+image+'.webp');
 assert.equal(full,'golf-textures/'+image+'.webp');
 assert(fs.statSync('dist/'+thumb).size<100000);
 assert(fs.existsSync('dist/'+full));
}
assert.equal(courseImage({dataset:{world:'unknown'}}),null);
const source=fs.readFileSync('dist/release/worldtour-1/golf-ui.js','utf8');
assert.equal(source,fs.readFileSync('dist/golf-ui.js','utf8'));
const fragment=source.slice(source.indexOf('function golfQuickDemoAvailable()'),source.indexOf('function golfRequestStart('));
function demo(overrides={}){
 let clicks=0,courseClicks=0;
 const fields={golfLength:{value:'18'},golfPractice:{value:'9'},golfDifficulty:{value:'expert'}};
 const ctx={golfState:'lobby',golfConnected:false,page:'golf',Event, ...overrides};
 for(const field of Object.values(fields))field.dispatchEvent=e=>assert.equal(e.type,'change');
 fields.golfStartDemo={hidden:!!overrides.hidden,disabled:!!overrides.disabled,click(){clicks++;assert.equal(fields.golfLength.value,'1');assert.equal(fields.golfPractice.value,'0');assert.equal(fields.golfDifficulty.value,'club');ctx.golfState='aim';}};
 ctx.$=id=>fields[id];ctx.golfCards=[{getAttribute(){return 'false';},click(){courseClicks++;}}];
 ctx.PuttRoundSave={load:()=>overrides.saved||null};vm.createContext(ctx);vm.runInContext(fragment,ctx);
 const available=ctx.BallZQuickPuttDemo.available(),started=ctx.BallZQuickPuttDemo.start();
 return {available,started,clicks,courseClicks};
}
assert.deepEqual(demo(),{available:true,started:true,clicks:1,courseClicks:1});
for(const condition of [{golfConnected:true},{golfState:'aim'},{hidden:true},{disabled:true},{saved:{route:'9'}},{saved:{route:'1',physical:true}}]){
 assert.deepEqual(demo(condition),{available:false,started:false,clicks:0,courseClicks:0});
}
assert.deepEqual(demo({page:'home'}),{available:true,started:false,clicks:0,courseClicks:0});
const shell=fs.readFileSync('dist/console-shell/console.js','utf8');
assert(shell.includes("launch({skipQuickDemo:true})"));assert(shell.includes("if(quick)window.BallZQuickPuttDemo?.start()"));
for(const html of ['index','putt-club'])assert(fs.readFileSync('dist/'+html+'.html','utf8').includes('Your smart ball is your game controller.'));
console.log('Quick Putt: direct native one-hole start; saved/active round, connection, hidden and disabled controls preserved; five optimized course covers verified.');

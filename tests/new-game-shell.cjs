const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
let now=0,adapter,watchdog,saved,painted,tone,menuSamples=0;
const ctx={document:{hidden:false},performance:{now:()=>now},setInterval:fn=>(watchdog=fn,1),clearInterval(){},BallZConsoleTone:k=>tone=k,
 BallZPlatform:{createStore:(_id,{validate})=>({read:()=>saved&&JSON.parse(saved),write:v=>{assert(validate(v));saved=JSON.stringify(v);},has:()=>!!saved,clear:()=>{saved=null}}),register:(_id,a)=>(adapter=a,()=>{}),bindRecovery:b=>b},
 BallZDirectMenu:{register(){},refresh(){},build:b=>b,dispatch:()=>true}};
vm.createContext(ctx);vm.runInContext(fs.readFileSync('templates/ballz-game/game-shell.js','utf8'),ctx);
const shell=ctx.createBallZGameShell({id:'test',fresh:()=>({score:0}),validate:g=>Number.isInteger(g.score),render:v=>painted=v,
 sample:g=>g.score++,menuSample:()=>menuSamples++,actions:()=>[]});
adapter.enter();assert.equal(painted.state,'setup');assert(!shell.start());
adapter.phase(true);assert(shell.start());adapter.sample([],[],0);assert.equal(shell.view().game.score,1);
adapter.phase(false);assert.equal(painted.state,'pause');assert(!shell.resume());assert(!shell.advance(g=>g.score++));
adapter.phase(true);adapter.sample([],[],0);assert.equal(menuSamples,1);assert.equal(painted.state,'pause');assert(shell.resume());
now+=1300;watchdog();assert.equal(painted.state,'pause');assert.equal(shell.view().game.score,1);
adapter.leave();adapter.enter();assert.equal(painted.state,'pause');assert.equal(shell.view().game.score,1);
assert(shell.resume());ctx.document.hidden=true;adapter.suspend();assert(!shell.resume());ctx.document.hidden=false;assert(shell.resume());assert(shell.finish());assert.equal(tone,'success');assert(!saved);
assert(shell.replay());assert.equal(shell.view().game.score,0);assert.equal(painted.state,'play');
console.log('New game starter: save/restore, explicit recovery, stale and hidden-input guard, menu routing and replay passed.');

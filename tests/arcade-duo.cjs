/* 2-Ball Arcade: wiring, route stub, winner rules and two independent rounds. */
const assert=require('node:assert/strict'),fs=require('node:fs');
const M=require('../dist/court-games/model.js'),D=require('../dist/court-games/arcade-duo.js');
for(const f of ['dist/index.html','dist/putt-club.html']){
 const html=fs.readFileSync(f,'utf8');
 assert(html.includes('<section id="arcade-duo" class="page"'),f+' has the 2-Ball Arcade page');
 assert(/data-page="court-games"[^>]*data-multiplayer="true"[^>]*data-multi-page="arcade-duo"/.test(html),f+' lists Arcade in the 2-Ball lobby');
 assert(html.indexOf('court-games/arcade-duo.js')>html.indexOf('court-games/game.js'),f+' loads after Arcade');
 assert(html.includes('court-games/arcade-duo.css'),f+' loads the styles');
 assert(html.includes("'arcade-duo'"),f+' boot list knows arcade-duo');
}
assert(fs.readFileSync('dist/console-shell/game-loader.js','utf8').includes("'arcade-duo':'court-games'"));
{
 const calls=[],adapters=new Map();
 global.window={BallZPlatform:{has:id=>adapters.has(id),register:(id,a)=>adapters.set(id,a)}};
 require('../dist/console-shell/bowling-duo-route.js');
 const a=adapters.get('arcade-duo');assert(a,'stub registered');
 window.BallZArcadeDuo={enter:()=>calls.push('enter'),phase:v=>calls.push('phase:'+v),sample:()=>calls.push('sample'),leave:()=>calls.push('leave')};
 a.phase(true);a.enter('home');a.sample([0,9.8,0],[0,0,0],.01,[1,0,0,0]);a.leave('home');
 assert.deepEqual(calls,['phase:true','phase:true','enter','sample','leave']);
 delete global.window;
}
assert.equal(D.winner([{score:5,makes:4,bestStreak:2},{score:3,makes:3,bestStreak:3}]),0);
assert.equal(D.winner([{score:5,makes:4,bestStreak:2},{score:5,makes:5,bestStreak:1}]),1,'baskets break a points tie');
assert.equal(D.winner([{score:5,makes:4,bestStreak:2},{score:5,makes:4,bestStreak:2}]),-1,'a true tie');
// Two rounds on one clock: each ball's shots score only for its own half.
{
 const rounds=[new M.ArcadeRound({challenge:'classic',theme:0}),new M.ArcadeRound({challenge:'classic',theme:1})];
 for(const r of rounds)r.started=true;
 assert(rounds[0].shoot(1,0));assert(rounds[0].shoot(1,0));assert(rounds[1].shoot(2.2,0));
 for(let t=0;t<31;t+=1/30)for(const r of rounds)r.tick(1/30);
 assert(rounds[0].score>0&&rounds[1].score===0,'only the right half scores');
 assert(rounds.every(r=>r.done),'both clocks run out together');
}
console.log('2-Ball Arcade: page wiring, lobby listing, route stub, winner rules and independent rounds on one clock passed.');

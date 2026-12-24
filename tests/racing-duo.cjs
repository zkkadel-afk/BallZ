/* 2-Ball Racing: route wiring, shared standings and two races on one field. */
const assert=require('node:assert/strict'),fs=require('node:fs');
const P=require('../dist/racing/physics.js'),D=require('../dist/racing/duo.js');
for(const f of ['dist/index.html','dist/putt-club.html']){
 const html=fs.readFileSync(f,'utf8');
 assert(html.includes('<section id="racing-duo" class="page"'),f+' has the 2-Ball Racing page');
 assert(/data-page="racing"[^>]*data-multiplayer="true"[^>]*data-multi-page="racing-duo"/.test(html),f+' lists Racing in the 2-Ball lobby');
 assert(html.indexOf('racing/duo.js')>html.indexOf('racing/game.js'),f+' loads the duo after Racing');
 assert(html.includes('racing/duo.css'),f+' loads the duo styles');
 assert(html.indexOf('console-shell/racing-duo-route.js')>html.indexOf('console-controls/platform.js'),f+' registers the route stub after the platform');
 assert(html.includes("'racing-duo'"),f+' boot route list knows racing-duo');
}
assert(fs.readFileSync('dist/console-shell/game-loader.js','utf8').includes("'racing-duo':'racing'"),'route loads with Racing files');
// Route stub registers and forwards once the game exists.
{
 const calls=[],adapters=new Map();
 global.window={BallZPlatform:{has:id=>adapters.has(id),register:(id,a)=>adapters.set(id,a)}};
 require('../dist/console-shell/racing-duo-route.js');
 const a=adapters.get('racing-duo');assert(a,'stub registered');
 a.enter('home');a.sample([0,9.8,0],[0,0,0],.01,[1,0,0,0]);
 window.BallZRacingDuo={enter:p=>calls.push('enter:'+p),phase:v=>calls.push('phase:'+v),sample:()=>calls.push('sample'),leave:()=>calls.push('leave'),suspend:w=>calls.push('suspend:'+w)};
 a.phase(true);a.enter('home');a.sample([0,9.8,0],[0,0,0],.01,[1,0,0,0]);a.suspend('hidden');a.leave('home');
 assert.deepEqual(calls,['phase:true','phase:true','enter:home','sample','suspend:hidden','leave']);
 delete global.window;
}
// Standings: finished karts by time, then everyone else by distance.
{
 const players=[{progress:900,done:false,time:0},{progress:1470,done:true,time:44}];
 const rivals=[{progress:1470,finished:46},{progress:1000,finished:null}];
 const order=D.standings(players,rivals,1470).map(x=>x.kind+x.i);
 assert.deepEqual(order,['player1','rival0','rival1','player0']);
}
// Two Ball2 races share one field: player 1's race moves the rivals, player 2's has none,
// and both get the same bumps and sharp turns.
{
 const a=new P.Race({course:'metro',mode:'easy',players:2,physical:true,kart:true}),b=new P.Race({course:'metro',mode:'easy',players:2,physical:true,kart:true});
 a.rivals=a.rivals.slice(0,2);b.rivals=[];
 assert.equal(a.brakes.length,b.brakes.length);assert(a.brakes.length>0&&a.turns.length===b.turns.length&&a.turns.length>0);
 for(let i=0;i<600;i++){a.step(1/60,0,1);b.step(1/60,0,i%120<60?-.2:1)}
 assert(a.rivals.every(r=>r.progress>100),'rivals move once');assert.equal(b.rivals.length,0);
 assert(a.progress!==b.progress,'each player drives their own kart');
}
console.log('2-Ball Racing: route stub, page wiring, lobby listing, shared standings and two races on one field passed.');

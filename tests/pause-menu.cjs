// One pause menu across BallZ: the games below all use the shared
// BallZPauseMenu (in console-controls/direct-menu.js), the same layout and
// Ball2 color picking as Putt Club's and Racing's pause menus.
const fs=require('fs'),assert=require('assert');
const read=f=>fs.readFileSync('dist/'+f,'utf8');
const direct=read('console-controls/direct-menu.js');
assert(/root\.BallZPauseMenu=\{create,version:1\}/.test(direct),'the shared pause menu ships with the direct color menu');
assert(direct.includes("Direct?.register?.(id,()=>"),'the pause menu gives Ball2 its colored buttons');
assert(direct.includes("Direct?.dispatch?.(id,a,'ball')"),'ball taps pick a colored button directly');
assert(/body\[data-bz-direct-menu\^="pause-"\] \.bz-pause-key\{display:none!important\}/.test(direct),'the key steps aside while the buttons show their colors, as in Racing');
assert(/\.bz-pause-dialog\{width:min\(890px,94vw\)/.test(direct)&&/\.bz-pause-title\{[^}]*font-size:clamp\(32px,4\.4vw,59px\)/.test(direct),'same panel and title size as the Racing pause dialog');
// Node can still load the direct menu without a page.
const D=require('../dist/console-controls/direct-menu.js');assert.equal(typeof D.dispatch,'function');
// The direct menu loads with the first page, before any game, on both entry pages.
for(const f of ['index.html','putt-club.html']){
 const html=read(f),eager=html.replace(/<template\b[\s\S]*?<\/template>/g,'');
 assert(/console-controls\/direct-menu\.js\?v=[^"]*pause-menu-1/.test(eager),f+' loads the refreshed direct menu up front');
}
const games={
 'music/rhythm-game.js':{owner:'music',ball:"pauseMenu.action(tap.color==='blue'?'left':tap.color==='red'?'right':'select','ball')",keys:'pauseMenu.keydown(e)'},
 'math/math-lab.js':{owner:'math',ball:"pauseMenu.action(action,'ball')",keys:'pauseMenu.keydown(ev)'},
 'eight-ballz/game.js':{owner:'eight-ballz',ball:"pauseMenu.action(action,'ball')",keys:'pauseMenu.keydown(e)'},
 'big-catch/game.js':{owner:'big-catch',ball:"pauseMenu.action(action,'ball')",keys:'pauseMenu.keydown(e)'},
 'candy-olympics/game.js':{owner:'candy-olympics',ball:"pauseMenu.action(e.color==='blue'?'left':e.color==='red'?'right':'select','ball')",keys:'pauseMenu.keydown(ev)'},
 'smash-shop/game.js':{owner:'smash-shop',ball:"pauseMenu.action(action,'ball')",keys:'pauseMenu.keydown(e)'},
 'pet/pet-game.js':{owner:'pet',ball:"pauseMenu.action(action,'ball')",keys:'pauseMenu.keydown(ev)'},
 'bowling/duo.js':{owner:'bowling-duo',ball:"pauseMenu.action(a,source==='ball'?'ball':'keys')",keys:'pauseMenu.keydown(e)'},
 'racing/duo.js':{owner:'racing-duo',ball:"pauseMenu.action(a,'ball')",keys:'pauseMenu.keydown(e)'}
};
for(const [file,g] of Object.entries(games)){
 const src=read(file);
 assert(src.includes("BallZPauseMenu?.create({owner:'"+g.owner+"'"),file+' uses the shared pause menu');
 assert(/\{id:'[a-z]+',label:'[^']+',sub:'[^']+',primary:true,run:/.test(src),file+' keeps its own first choice, focused first');
 assert(src.includes(g.ball),file+' sends Ball2 to the pause menu');
 assert(src.includes(g.keys),file+' sends the keyboard to the pause menu');
 assert(!/<h2>Paused<\/h2>|class="[a-z]+-overlay [a-z]+-pause"|data-ml-pause|data-bp-menu|rr-pause-menu/.test(src),file+' has no old pause box left');
}
console.log('Pause menu: one shared menu in '+Object.keys(games).length+' games, Racing layout, Ball2 color picks and keyboard routing verified.');

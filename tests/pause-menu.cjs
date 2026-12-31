// One pause menu across BallZ: the games below all use the shared
// BallZPauseMenu (in console-controls/direct-menu.js): "Paused", the game's
// name, and the same three Ball2-colored cards in every game (blue Keep
// playing, green Start over, red Leave), with 3, 2, 1 before play starts again.
const fs=require('fs'),assert=require('assert'),vm=require('vm');
const read=f=>fs.readFileSync('dist/'+f,'utf8');
const direct=read('console-controls/direct-menu.js');
assert(/root\.BallZPauseMenu=\{create,plan,version:2\}/.test(direct),'the shared pause menu ships with the direct color menu');
assert(/root\.BallZCountdown=\{run,cancel/.test(direct),'the shared 3, 2, 1 countdown ships with it');
assert(/\.bz-pause-actions\{[^}]*grid-template-columns:repeat\(3,minmax\(0,1fr\)\)/.test(direct),'three cards in one row');
assert(/\.bz-pause\[data-ball=true\] \.bz-pause-key\{display:none\}/.test(direct)&&/\.bz-pause\[data-ball=false\] \.bz-pause-tap\{display:none\}/.test(direct),'the Ball2 tap picture with a ball, the keys without one');
assert(/prefers-reduced-motion:reduce/.test(direct),'reduced motion stops the menu and countdown animations');
const css=read('console-controls/direct-menu.css');
assert(/\[data-bz-pause-tiles\]\{display:grid!important;grid-template-columns:repeat\(3,minmax\(0,1fr\)\)/.test(css),'pause screens a game draws itself line up their cards too');
assert(/::before\{content:"Tap"!important/.test(css)&&/\[data-bz-direct-confirm=true\]::before\{content:"Tap again"!important/.test(css),'those cards show the Ball2 tap picture and tap again');
// Node can still load the direct menu without a page.
const D=require('../dist/console-controls/direct-menu.js');assert.equal(typeof D.dispatch,'function');
// The direct menu loads with the first page, before any game, on both entry pages.
for(const f of ['index.html','putt-club.html']){
 const html=read(f),eager=html.replace(/<template\b[\s\S]*?<\/template>/g,'');
 assert(/console-controls\/direct-menu\.js\?v=[^"]*pause-menu-2/.test(eager),f+' loads the refreshed direct menu up front');
 assert(/console-controls\/direct-menu\.css\?v=[^"]*pause-cards-1/.test(eager),f+' loads the refreshed pause card styles');
}
const games={
 'music/rhythm-game.js':{owner:'music',game:'Rhythm Rescue',ball:"pauseMenu.action(tap.color==='blue'?'left':tap.color==='red'?'right':'select','ball')",keys:'pauseMenu.keydown(e)'},
 'math/math-lab.js':{owner:'math',game:'Math Lab',ball:"pauseMenu.action(action,'ball')",keys:'pauseMenu.keydown(ev)'},
 'eight-ballz/game.js':{owner:'eight-ballz',game:'8 Ballz',ball:"pauseMenu.action(action,'ball')",keys:'pauseMenu.keydown(e)'},
 'big-catch/game.js':{owner:'big-catch',game:'Big Catch',ball:"pauseMenu.action(action,'ball')",keys:'pauseMenu.keydown(e)'},
 'smash-shop/game.js':{owner:'smash-shop',game:'Smash Shop',ball:"pauseMenu.action(action,'ball')",keys:'pauseMenu.keydown(e)'},
 'pet/pet-game.js':{owner:'pet',game:'Ball Pet',ball:"pauseMenu.action(action,'ball')",keys:'pauseMenu.keydown(ev)'},
 'bowling/duo.js':{owner:'bowling-duo',game:'2-Ball Bowling',ball:"pauseMenu.action(a,source==='ball'?'ball':'keys')",keys:'pauseMenu.keydown(e)'},
 'racing/duo.js':{owner:'racing-duo',game:'2-Ball Racing',ball:"pauseMenu.action(a,'ball')",keys:'pauseMenu.keydown(e)'},
 'glow-rally/game.js':{owner:'glow-rally',game:'Glow Rally',ball:"pauseMenu.action(a,source==='ball'?'ball':'keys')",keys:'pauseMenu.keydown(e)'},
 'pass-party/game.js':{owner:'pass-party',game:'Pass Party',ball:"pauseMenu.action(action,'ball')",keys:'pauseMenu.keydown(e)'},
 'spin-sing/game.js':{owner:'spin-sing',game:'Spin & Sing',ball:"pauseMenu.action(action,'ball')",keys:'pauseMenu.keydown(e)'},
 'court-games/arcade-duo.js':{owner:'arcade-duo',game:'2-Ball Arcade',ball:"pauseMenu.action(a,source)",keys:'pauseMenu.keydown(e)'}
};
for(const [file,g] of Object.entries(games)){
 const src=read(file);
 assert(src.includes("BallZPauseMenu?.create({owner:'"+g.owner+"',game:'"+g.game+"'"),file+' uses the shared pause menu with its game name');
 assert(/\{id:'[a-z]+',label:'[^']+',sub:'[^']+',primary:true,(?:countdown:false,)?run:/.test(src),file+' keeps its own first choice, focused first');
 assert(!/pauseMenu\??\.show\(\{title:'[^']*',detail:/.test(src),file+' names the game under Paused, not a song or a slogan');
 assert(src.includes(g.ball),file+' sends Ball2 to the pause menu');
 assert(src.includes(g.keys),file+' sends the keyboard to the pause menu');
 assert(!/<h2>Paused<\/h2>|class="[a-z]+-overlay [a-z]+-pause"|data-ml-pause|data-bp-menu|rr-pause-menu/.test(src),file+' has no old pause box left');
}
// Games with their own start lights or 3, 2, 1 do not count twice.
assert(read('racing/duo.js').includes("primary:true,countdown:false,run:resume"));
// Glow Rally and 2-Ball Arcade count in their own new match, so Start over skips the shared 3, 2, 1.
assert(read('glow-rally/game.js').includes("label:'Start over',sub:'A new match, same score to win',countdown:false,"));
assert(read('court-games/arcade-duo.js').includes("label:'Start over',sub:'A new 30 seconds',countdown:false,"));
assert(read('racing/game.js').includes("kind:state==='results'?'results':confirmExit?'confirm':'pause',countdown:false,"));

// ---- The menu itself, in a small fake page ----
let time=1000,timers=[];
function El(tag){const e={tagName:tag,children:[],dataset:{},style:{},attrs:{},hidden:false,textContent:'',offsetWidth:1,_q:{},_l:{},parentElement:null,
 classList:{s:new Set(),add(c){this.s.add(c)},remove(c){this.s.delete(c)},toggle(c,on){on?this.s.add(c):this.s.delete(c)},contains(c){return this.s.has(c)}},
 append(...c){for(const x of c){x.parentElement=e;e.children.push(x)}},replaceChildren(...c){e.children=[];e.append(...c)},remove(){const p=e.parentElement;if(p)p.children=p.children.filter(x=>x!==e);e.parentElement=null},
 setAttribute(k,v){e.attrs[k]=String(v)},getAttribute(k){return e.attrs[k]??null},querySelector(sel){return e._q[sel]||(e._q[sel]=El('q'))},
 addEventListener(t,f){e._l[t]=f},click(){e._l.click?.()},focus(){},contains(){return false}};
 Object.defineProperty(e,'innerHTML',{get(){return e._html||''},set(v){e._html=v;e._q={}}});return e;}
const head=El('head'),body=El('body');
const doc={head,body,hidden:false,activeElement:null,createElement:El,getElementById:()=>null};
const said=[];
const sandbox={document:doc,performance:{now:()=>time},setTimeout:(f,ms)=>{timers.push({at:time+ms,f});return timers.length},clearTimeout:id=>{if(timers[id-1])timers[id-1].f=null},setInterval(){},
 BallZVoice:{speak:w=>said.push(w)},BallZConsoleTone:()=>{}};
sandbox.globalThis=sandbox;vm.createContext(sandbox);vm.runInContext(direct,sandbox);
const advance=ms=>{const end=time+ms;for(;;){const next=timers.filter(t=>t.f&&t.at<=end).sort((a,b)=>a.at-b.at)[0];if(!next)break;time=next.at;const f=next.f;next.f=null;f();}time=end;};
const P=sandbox.BallZPauseMenu,host=El('div');let ball=true;const ran=[];
const menu=P.create({owner:'music',host,game:'Rhythm Rescue',ready:()=>ball,onBack:()=>ran.push('back')});
const music=()=>[
 {id:'resume',label:'Keep playing',sub:'Back into the song',primary:true,run:()=>{ran.push('resume');menu.hide();}},
 {id:'restart',label:'Start over',sub:'This song from the top',run:()=>{ran.push('restart');menu.hide();}},
 {id:'songs',label:'New song',sub:'Back to the jukebox',run:()=>{ran.push('songs');menu.hide();}},
 {id:'home',label:'Home',sub:'Leave Music Lab',run:()=>{ran.push('home');menu.hide();}}
];
const colors=()=>menu.buttons.map(b=>b.dataset.color+':'+b.querySelector('strong').textContent);
menu.show({title:'Paused',actions:music()});
assert.equal(menu.el.querySelector('.bz-pause-detail').textContent,'Rhythm Rescue','the line under Paused is the game, not the song');
assert.deepEqual(colors(),['blue:Keep playing','green:Start over','red:Leave'],'same three places: blue, green, red');
menu.action('right');assert.equal(menu.page,'main','the tap that opened the menu cannot pick from it');
advance(500);menu.action('right');assert.equal(menu.page,'where');
assert.deepEqual(colors(),['blue:Back','green:New song','red:Home'],'more than one way out: Where to?');
menu.action('left');assert.equal(menu.page,'main','blue goes back');
menu.action('right');menu.action('right');assert.deepEqual(ran,['home'],'a pick on Where to? is the second tap');
// Start over asks for the same tap again, then counts 3, 2, 1.
ran.length=0;menu.show({title:'Paused',actions:music()});advance(500);
menu.action('select');assert.deepEqual(ran,[]);assert.equal(menu.buttons[1].dataset.armed,'true');assert.equal(menu.buttons[1].querySelector('strong').textContent,'Tap again');
menu.action('back');assert.equal(menu.buttons[1].dataset.armed,'false','back takes the second-tap question away');
menu.action('select');menu.action('select');assert.deepEqual(ran,[],'a rebound is not the second tap');
advance(500);menu.action('select');assert(menu.counting,'3, 2, 1 before the song starts over');assert.deepEqual(ran,[]);
menu.action('left');menu.action('right');assert.deepEqual(ran,[],'taps during the count do nothing');
advance(3000);assert.deepEqual(ran,['restart']);assert.deepEqual(said.slice(-4),['Three.','Two.','One.','Go!'],'Ryan counts in');
// Keep playing: one tap, then the countdown.
ran.length=0;menu.show({title:'Paused',actions:music()});advance(500);menu.action('left');assert(menu.counting);advance(3000);assert.deepEqual(ran,['resume']);
// Leaving during the count stops it: nothing runs behind a closed menu.
ran.length=0;menu.show({title:'Paused',actions:music()});advance(500);menu.action('left');menu.hide();advance(3000);assert.deepEqual(ran,[]);
// A ready pause note (a ball to reconnect) shows on its own line.
menu.show({title:'Paused',reason:'Ball 1 needs to reconnect.',actions:music()});
assert.equal(menu.el.querySelector('.bz-pause-reason').textContent,'Ball 1 needs to reconnect.');menu.hide();
// Without a ball: arrows and Enter, mouse picks at once (no second tap).
ball=false;ran.length=0;menu.show({title:'Paused',actions:music()});
assert.equal(menu.el.dataset.ball,'false');menu.action('right','keys');assert.equal(menu.focus,1);
menu.buttons[1].click();assert(menu.counting,'a click on Start over still counts down');advance(3000);assert.deepEqual(ran,['restart']);
// Games that count themselves opt out.
ball=true;ran.length=0;const own=P.create({owner:'duo',host,game:'2-Ball Racing',ready:()=>true});
own.show({actions:[{id:'resume',label:'Keep racing',primary:true,countdown:false,run:()=>ran.push('race')},{id:'quit',label:'Quit race',run:()=>ran.push('quit')},{id:'home',label:'Home',run:()=>ran.push('home')}]});
assert.deepEqual(own.buttons.map(b=>b.dataset.color),['blue','green','red']);advance(500);own.action('left');assert.deepEqual(ran,['race'],'no second countdown');
// Plans for the other games.
const plan=a=>{const r=P.plan(a);return [r.main.blue?.id,r.main.green?.id,r.main.red?.id];};
assert.deepEqual(plan([{id:'resume',label:'Keep playing',primary:true},{id:'games',label:'Pick a game'},{id:'home',label:'Home'}]),['resume','games','home']);
assert.deepEqual(plan([{id:'resume',label:'Keep playing',primary:true},{id:'quit',label:'End this shift'},{id:'home',label:'Home'}]),['resume','quit','home']);
assert.deepEqual(plan([{id:'resume',label:'Resume',primary:true},{id:'restart',label:'Start over'},{id:'home',label:'Home'}]),['resume','restart','home']);
console.log('Pause menu: one shared menu in '+Object.keys(games).length+' games with the game name, three Ball2-colored cards, Where to?, tap again, 3-2-1 with Ryan, keys and mouse, and the same cards on game-drawn pause screens verified.');

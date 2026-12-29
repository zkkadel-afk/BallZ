/* Every on-screen button either has a ball way that the screen shows, or steps
   aside when a ball is connected (its action lives in a ball menu). */
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const dist=path.join(__dirname,'..','dist'),read=f=>fs.readFileSync(path.join(dist,f),'utf8');

// Ball Pet: the toss way Home is shown on the pick screen; in play the top
// buttons step aside and the legend says green holds New pet and Home.
const pet=read('pet/pet-game.js'),petCss=read('pet/pet.css');
assert.match(pet,/bp-ball-hint bp-ball-only bp-pick-only" aria-hidden="true">Toss: Home</);
assert.match(pet,/Tap green for a new pet or Home/);
assert.match(petCss,/\.bp-app\[data-input=ball\]\[data-screen=play\] \.bp-top \.bp-btn\{display:none\}/);
assert.match(pet,/\{id:'pets',label:'Pick a new pet'/,'the green-tap menu still holds New pet');
assert.match(pet,/\{id:'home',label:'Home'/,'and Home');

// 8 Ballz: Home and the answer book live in the green-tap menu.
const eb=read('eight-ballz/game.js'),ebCss=read('eight-ballz/style.css');
assert.match(eb,/eb-dot-green"><\/i>Tap green for the answer book or Home/);
assert.match(ebCss,/\.eb-stage\[data-input=ball\] \.eb-top \.eb-btn\{display:none\}/);

// Big Catch: Home and the fish book live in the toss menu, which also opens while
// the line waits; the catch screen says how to fish again.
const bc=read('big-catch/game.js'),bcCss=read('big-catch/style.css');
assert.match(bcCss,/\.bc-stage\[data-input=ball\] \.bc-home,#big-catch \.bc-stage\[data-input=ball\] \.bc-book-btn\{visibility:hidden\}/);
assert.match(bc,/ready:\['cast','menu'\]/);assert.match(bc,/menu:\['toss','Menu','Toss'/);assert.match(bc,/\{id:'book',label:'Fish book'/,'the toss menu holds the fish book');
assert.match(bc,/phase==='waiting'\)\{\s*if\(action==='left'\)stepBobber\('left'\);else if\(action==='right'\)stepBobber\('right'\);\s*else if\(action==='select'\)stepBobber\('up'\);else if\(action==='back'\)stepBobber\('down'\);/,'while waiting, blue/red/green/toss steer the bobber');
assert.match(bc,/waiting:\['left','right','far','near','hook'\]/,'the Ball2 key names every steering move');
assert.match(bc,/if\(phase==='ready'\)[\s\S]*?else if\(action==='back'\)openOverlay\('pause'\)/,'toss opens the pause menu before fishing; during fishing it moves the bobber down');
assert.match(bc,/caught:ball\?'Flick to fish again'/);

// Smash Shop: header buttons step aside; the bottom line names each toss and smash.
const ss=read('smash-shop/game.js'),ssCss=read('smash-shop/style.css');
assert.match(ssCss,/\.ss-stage\[data-input=ball\] \.ss-home,#smash-shop \.ss-stage\[data-input=ball\] \.ss-pause-btn\{visibility:hidden\}/);
assert.match(ss,/' · Toss to go back'/);assert.match(ss,/'Smash for next · Toss for the menu'/);

// Glow Rally and 2-Ball Bowling: menus say the taps and toss; Menu names Tap blue twice.
for(const [f,cls] of [['glow-rally/game.js','grly-keys'],['bowling/duo.js','bduo-keys']]){
 const g=read(f);
 assert.match(g,new RegExp("function ballKeys\\(back\\)\\{if\\(!\\(ready\\|\\|secondReady\\(\\)\\)\\)return;.*"+cls),f);
 assert.match(g,/menuButton\.textContent=physical\.some\(Boolean\)\?'Ⅱ Menu · Tap blue twice':'Ⅱ Menu · Esc';/,f);
 assert((g.match(/ballKeys\(/g)||[]).length>=3,f+' labels its menus');
}

// 2-Ball Racing lobby names the toss Home.
assert.match(read('racing/duo.js'),/Tap green to race\. Toss to go Home\./);

// 2-Ball Arcade: red and blue move a ring, so Quit is reachable; the menus say how.
const ad=read('court-games/arcade-duo.js');
assert.match(ad,/if\(\(a==='left'\|\|a==='right'\)&&list\.length\)/);
assert.match(ad,/if\(a==='select'\)\{\(list\[k\]\|\|primary\)\?\.click\(\);return\}/);
assert.match(ad,/keys\('keep playing'\)/);assert.match(ad,/keys\('Home'\)/);
assert.match(read('court-games/arcade-duo.css'),/\.aduo-actions button\[data-focus=true\]/);

// Trivia: header Home steps aside in a game (pause and finish hold Home); the lobby key says Toss · Home.
assert.match(read('trivia/trivia.css'),/body\[data-bz-ball-power=live\] #trivia:has\(#triviaLobby\[hidden\]\) \.trivia-home\{visibility:hidden\}/);
assert.match(read('console-controls/quick-key.js'),/guide\(lobby,'Toss · Home'/);

// Bowling: the scorecard is in the pause menu, so its HUD button steps aside with the ball.
assert.match(read('bowling/game.js'),/\{title:'Scorecard',click:\(\)=>openScores\('menu'\)\}/);
assert.match(read('bowling/game.css'),/#bowling \[data-input=ball\] #bowlScoreBtn\{display:none\}/);

// Science Lab: the ring reaches Hear, Replay, replay speed and the Explore lines.
assert.match(read('science/science-lab.js'),/\$\('\[data-sci-hear\]'\),\$\('\[data-sci-replay\]'\),\.\.\.\$\$\('\[data-sci-slow\]'\),\.\.\.\$\$\('\[data-sci-channels\] \[data-sci-channel\]'\)/);

// Music Lab: Pause names the toss when the ball is in use.
assert.match(read('music/rhythm-game.js'),/\$\('\.rr-pause small'\)\.textContent=now\(\)-ballAt<3\?'Toss':'Esc';/);

// Candy Cane Olympics: Home names its shake.
const cco=read('candy-olympics/game.js');
assert.match(cco,/id="ccoHomeHint" hidden aria-hidden="true">Shake</);assert.match(cco,/\$\('ccoHomeHint'\)\.hidden=!ready;/);

console.log('Ball reach: Ball Pet, 8 Ballz, Big Catch, Smash Shop, Glow Rally, 2-Ball Bowling/Racing/Arcade, Trivia, Bowling, Science Lab, Music Lab and Candy Cane Olympics show a ball way for every button or move it into a ball menu.');

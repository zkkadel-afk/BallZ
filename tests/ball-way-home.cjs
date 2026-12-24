/* Every lab and game that owns Ball2 gestures keeps a shake or toss way back
   Home (or to a menu with Home), and the Math Lab dice are real dice. */
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const dist=path.join(__dirname,'..','dist'),read=f=>fs.readFileSync(path.join(dist,f),'utf8');

// Math Lab dice: one SVG die per face, standard pip layouts, no CSS pip grid.
const math=read('math/math-lab.js'),mathCss=read('math/math.css');
assert.match(math,/const DIE_FACES=\{1:\[4\],2:\[2,6\],3:\[2,4,6\],4:\[0,2,6,8\],5:\[0,2,4,6,8\],6:\[0,2,3,5,6,8\]\}/);
assert.match(math,/function dieSVG\(n\)/);assert.match(math,/id="mldf"/);assert.match(math,/id="mldp"/);
assert.doesNotMatch(mathCss,/\.ml-die i\[data-on/,'the old tiny CSS pips are gone');
assert.match(mathCss,/#math \.ml-die\{[^}]*width:clamp\(104px,min\(18vw,23vh\),250px\)/,'dice are sized for a TV');
// Math Lab ways out: shake from its menus goes Home; in play shake/toss open the menu,
// and during a move the gesture that is not the move opens it.
assert.match(math,/else if\(action==='menu'\)goHome\(\);/);
assert.match(math,/if\(action==='menu'\|\|action==='back'\)\{openPause\(\);return;\}/);
assert.match(math,/function escapeMoves\(\)\{return game==='shake'\?\['back'\]:game==='toss'\?\['menu'\]:\['back'\];\}/);
assert.match(math,/ml-home-hint/);

// Music Lab: a toss steps back all the way Home, and the pause menu works by ball.
const music=read('music/rhythm-game.js');
assert.match(music,/function tossBack\(\)/);
assert.match(music,/else if\(action==='back'\)\{shake\.reset\(\);tilt\.reset\(\);tossBack\(\);return;\}/);
assert.match(music,/pauseButtons\(\)\[pauseFocus\]\?\.click\(\)/);
assert.match(music,/data-guide="toss"/);

// Science Lab: the move a station does not measure goes Home (Explore keeps its ringed button).
const sci=read('science/science-lab.js');
assert.match(sci,/if\(screen==='explore'\)return \[\];/);
assert.match(sci,/return screen==='shake'\?\['back'\]:\['menu'\];/);
assert.match(sci,/exitMoves\(\)\.includes\(action\)\)\{ballNav\.start\(\);if\(typeof showPage==='function'\)showPage\('home'\);return;\}/);

// Spin the World: shake from space goes Home.
const world=read('world/world-game.js');
assert.match(world,/if\(a==='menu'&&!zoomed\(\)\)\{sound\('back'\);/);

// Candy Cane Olympics: shake opens the game menu, and from there goes Home.
const candy=read('candy-olympics/game.js');
assert.match(candy,/function shakeOut\(\)/);
assert.match(candy,/if\(e\.type==='shake'\)\{shakeOut\(\);/);

// Ball Pet picker: toss goes Home.
assert.match(read('pet/pet-game.js'),/else if\(action==='back'\)goHome\(\);/);

console.log('Ball way home: Math Lab dice and shake/toss exits in Math, Music, Science, World, Candy Cane Olympics and Ball Pet pass.');

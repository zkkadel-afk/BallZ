/* Price This and Trivia always start a new game: no saved games, no
   "Keep playing / New game" choice, old saves cleared, and leaving Price This
   ends the game. Source checks only; a real Ball2 still needs a human test. */
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const dist=path.join(__dirname,'..','dist'),read=f=>fs.readFileSync(path.join(dist,f),'utf8');
const P=require(path.join(dist,'console-controls/platform.js'));

const price=read('release/worldtour-1/price-ui.js');
assert.equal(read('price-ui.js'),price,'both Price This copies match');
assert(price.includes("createStore('price')?.clear()"),'old Price This save is cleared');
assert(!/priceStore|priceCheckpoint|priceRestoreCheckpoint/.test(price),'Price This keeps no saved game');
assert(/register\('price',\{resumeLabel:\(\)=>null/.test(price),'no Continue game choice for Price This');
assert(!/resumeLabel:priceResumeLabel/.test(price),'quick demo offers no resume label');
const leave=price.slice(price.indexOf("if(old==='price'&&p!=='price')"));
assert(/^if\(old==='price'&&p!=='price'\)\{[^\n]*priceReset\(\)/.test(leave),'leaving Price This ends the game');

const trivia=read('trivia/trivia-ui.js');
assert(trivia.includes("createStore(id)?.clear()")&&trivia.includes("for(const id of ['trivia','trivia-duel'])"),'old solo and 2-Ball Trivia saves are cleared');
assert(trivia.includes('register(id,{resumeLabel:()=>null})'),'no Continue game choice for Trivia');
assert(!/checkpoint|recover\(|\.write\(|Continue game/.test(trivia),'Trivia keeps no saved game');
assert(trivia.includes('BEST_KEY'),'Trivia best score is kept');

// A cleared slot reads as empty even if an old save was there.
const data=new Map([['ballz-platform-save-v1:trivia',JSON.stringify({v:1,value:{mode:'kids'}})]]);
globalThis.localStorage={getItem:k=>data.has(k)?data.get(k):null,setItem:(k,v)=>data.set(k,v),removeItem:k=>data.delete(k)};
const slot=P.createStore('trivia');slot.clear();
assert(!slot.has()&&!data.has('ballz-platform-save-v1:trivia'),'cleared slot is gone from storage');
delete globalThis.localStorage;

for(const page of ['index.html','putt-club.html']){const html=read(page);assert(/price-ui\.js\?v=[^"]*always-new-1/.test(html)&&/trivia-ui\.js\?v=[^"]*always-new-1/.test(html),page+' loads the new files');}
console.log('Always new games: Price This and Trivia keep no saved game, clear old saves, offer no Continue game, and Price This ends when you leave.');

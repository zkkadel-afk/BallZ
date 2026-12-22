const {asset,before}=require('./helpers/versioned-assets.cjs');
const assert=require('node:assert/strict'),fs=require('node:fs');
const {titles,steps,profileKey,createProfiles}=require('../dist/console-controls/game-guides.js');
const map=new Map(),storage={getItem:k=>map.get(k),setItem:(k,v)=>map.set(k,v)};
const a=profileKey('ball_A'),b=profileKey('ball_B'),guest=profileKey(null);
assert.notEqual(a,b);assert.notEqual(a,guest);
let p=createProfiles(storage);
for(const id of Object.keys(titles)){assert(steps[id].length);assert(!p.seen(a,id));p.dismiss(a,id);assert(p.seen(a,id));assert(!p.seen(b,id));assert(!p.seen(guest,id));}
p.played(a,'golf');p.played(a,'spin');p.played(a,'golf');p.played(guest,'price');p.played(b,'color');
p=createProfiles(storage);
assert.deepEqual(p.info(a).played,['golf','spin']);assert.deepEqual(p.info(b).played,['color']);assert.deepEqual(p.info(guest).played,['price']);
assert(p.seen(a,'golf'));assert(!p.seen(b,'golf'));assert(!p.seen(guest,'golf'));
p.dismiss(null,'golf');p.played(null,'spin');p.played(a,'unknown');assert.deepEqual(p.info(null),{seen:{},played:[]});
const broken=createProfiles({getItem(){throw Error()},setItem(){throw Error()}});broken.dismiss(a,'golf');assert(broken.seen(a,'golf'));
const src=fs.readFileSync('dist/console-controls/game-guides.js','utf8'),bridge=fs.readFileSync('dist/console-controls/menu-controls.js','utf8');
for(const id of Object.keys(titles))assert(src.includes(id));
assert(src.includes('profiles.dismiss(oldKey,old)'));assert(src.includes('if(routeNow!==route||p!==key||blocked){close(false)'));assert(src.includes("if(action==='back'){close();return true;}"));
assert(bridge.includes("if(tutorial?.open){tutorial.action(action);return;}"));assert(bridge.includes('tutorial?.observe(route,playingGame()'));assert(bridge.includes('phase===\'ready\'?connectedId():null'));
for(const f of ['index.html','putt-club.html']){const h=fs.readFileSync('dist/'+f,'utf8');before(h,'game-guides.js','menu-controls.js');asset(h,'game-guides.css');}
console.log('Game guides: all five games, per-device skip/completion history, guest isolation, reconnect/reload, most recent games, bad storage fallback, modal routing and mirrored scripts passed.');

// Connected Putt Club entry is a one-screen refresher, not a mandatory
// four-step lesson. The physical Select gesture closes it once per entry.
const {create}=require('../dist/console-controls/game-guides.js');
class GuideNode{
 constructor(){this.dataset={};this.nodes=new Map();this.events={};this.hidden=false;this.open=false;this.isConnected=true;}
 querySelector(s){if(!this.nodes.has(s))this.nodes.set(s,new GuideNode());return this.nodes.get(s);}
 setAttribute(){} removeAttribute(){} append(){} before(){} replaceChildren(){}
 focus(){} getClientRects(){return [1];}
 addEventListener(s,f){this.events[s]=f;} showModal(){this.open=true;} close(){this.open=false;}
}
const dialog=new GuideNode(),doc={body:new GuideNode(),activeElement:new GuideNode(),createElement:t=>t==='dialog'?dialog:new GuideNode()};
let key=a,resetCount=0;const guide=create({document:doc,storage,profile:()=>key,active:()=>true,reset:()=>resetCount++,cue:()=>{}});
guide.observe('golf','',true);assert(!guide.open,'never stack dialogs');
guide.observe('golf','',false);assert(guide.open&&dialog.dataset.overview==='true');
assert(guide.action('right')&&guide.open,'a tap does not skip');
assert(guide.action('select')&&!guide.open,'one green closes the overview');
guide.observe('golf','',false);assert(!guide.open,'no reopening on each frame');
guide.observe('home','',false);guide.observe('golf','',false);assert(guide.open,'every fresh lobby visit');
guide.action('back');assert(!guide.open,'one toss skips the overview');key=guest;guide.observe('golf','',false);assert(!guide.open,'no mandatory physical guide for guest');
key=b;guide.observe('golf','',false);assert(guide.open,'new connected ball gets a refresher');guide.action('select');
assert(resetCount>=6,'modal entry and exit clear pending motion');
console.log('Connected Putt Club refresher opens each visit and new connection; green continues without passing through to the lobby; one toss skips.');

assert(guide.openGuide('price'));const heading=dialog.querySelector('#bzTutorialHeading');assert.equal(heading.textContent,steps.price[0].title);guide.action('select');assert.equal(heading.textContent,steps.price[1].title);
guide.action('left');assert.equal(heading.textContent,steps.price[0].title);guide.action('select');assert.equal(heading.textContent,steps.price[1].title);
const oldSetTimeout=global.setTimeout;let advance;global.setTimeout=fn=>{advance=fn;};guide.action('select');assert.equal(heading.textContent,steps.price[1].title,'brief successful tap cue');advance();global.setTimeout=oldSetTimeout;assert.equal(heading.textContent,steps.price[2].title);
guide.action('menu');assert.equal(heading.textContent,steps.price[1].title,'shake rewinds a both-colors practice step');guide.action('back');assert(!guide.open,'one toss skips the remaining guide');
console.log('Physical Back reviews the preceding game-guide instruction without closing.');

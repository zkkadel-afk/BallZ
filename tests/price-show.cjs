// Price This! show revamp: ladder dial, named result tiers and the stage markup.
const assert=require('node:assert/strict'),fs=require('node:fs');
require('../dist/internet-engine.js');const P=require('../dist/price-game.js'),D=require('../dist/price-data.js');

// Dial: percentage steps land on exact cents, slow for precision, fast for jumps.
assert.equal(P.DIAL_START,2000);
assert.equal(P.dialStep(2000,1),2024);assert.equal(P.dialStep(2000,-1),1976);
assert.equal(P.dialStep(100,1),101,'a slow click under $2 moves a single cent');assert.equal(P.dialStep(100,-1),99);
assert.equal(P.dialStep(2000,-99999),P.GUESS_MIN);assert.equal(P.dialStep(2000,99999,P.STEP_FAST),P.GUESS_MAX);assert.equal(P.dialStep(2000,0),2000);
assert(P.dialPercent(0)===P.STEP_SLOW&&P.dialPercent(10)===P.STEP_FAST,'speed is clamped between slow and fast steps');
// Every catalogue price can be matched within 2% at the slowest step, so a bullseye
// never needs a separate fine mode.
const prices=D.seed.map(p=>p.cents);
for(const c of prices){let v=P.DIAL_START,dir=Math.sign(c-v),best=Math.abs(v-c);for(let k=0;k<400&&best>0;k++){const n=P.dialStep(v,dir);if(Math.abs(n-c)>Math.abs(v-c))break;v=n;best=Math.abs(v-c);}assert(best/c<=.02,'slow dial reaches '+c+' (closest '+v+')');}
// A brisk twist (one turn a second) reaches the priciest product in under two turns.
{let v=P.DIAL_START,clicks=0;const top=Math.max(...prices);while(v<top){v=P.dialStep(v,1,P.dialPercent(1));clicks++;}assert(clicks*P.DIAL_STEP_TURNS<2,'top price in '+clicks+' clicks');}

// Tiers are symmetric by ratio and monotonic in points.
const tier=(g,a)=>P.guessTier(g,a).id;
assert.equal(tier(6999,6999),'bullseye');assert.equal(tier(7300,6999),'bullseye');assert.equal(tier(6700,6999),'bullseye');
assert.equal(tier(8000,6999),'close');assert.equal(tier(6000,6999),'great');assert.equal(tier(4500,6999),'good');assert.equal(tier(3000,6999),'warm');assert.equal(tier(89,6999),'try');
assert.equal(tier(14000,7000),tier(3500,7000),'twice too high scores like half too low');
for(let i=1;i<P.TIERS.length;i++)assert(P.TIERS[i].points<P.TIERS[i-1].points);
assert.equal(P.scoreGuess(0,1000),50);assert(P.PREDICTION_POINTS<=P.TIERS[3].points,'a higher/lower call is worth no more than a good guess');
const dial=P.evaluate({type:'dial',items:[{cents:6999}]},7000);assert.equal(dial.points,1000);assert.equal(dial.tier,'bullseye');
const basket=P.evaluate({type:'basket',items:[{cents:1000},{cents:1000}]},1000);assert.equal(basket.tier,'warm');

// Stage markup: new elements exist, legacy ids are kept, and the show stylesheet loads after every layer but the alignment pass.
const html=fs.readFileSync('dist/index.html','utf8');
for(const id of ['priceTag','priceResultMeter','pricePassWho','pricePassRole','pricePassTime','priceGuess','priceLock','pricePassTitle','pricePassHint','priceAnswer','priceResultLabel','pricePredictionGuess'])assert(html.includes('id="'+id+'"'),'markup keeps #'+id);
assert(html.includes('<section id="price" class="page" hidden data-show="2">'));
const links=[...html.matchAll(/<link rel="stylesheet" href="([^"?]+)/g)].map(m=>m[1]);
assert.equal(links.at(-2),'console-controls/ball2-brand.css','the show stage layer overrides the earlier layers, just before the shared alignment pass');assert.equal(links.at(-1),'console-controls/alignment.css');
const layer=fs.readFileSync('dist/console-controls/ball2-brand.css','utf8'),mark='/* ===== Price This! show stage =====';assert(layer.includes(mark),'the show stage rules live in the last layer');
const css=layer.slice(layer.indexOf(mark));
{const topLevel=t=>{const out=[];let depth=0,cur='';for(const ch of t){if(ch==='(')depth++;if(ch===')')depth--;if(ch===','&&!depth){out.push(cur.trim());cur='';}else cur+=ch;}out.push(cur.trim());return out.filter(Boolean);};
 const flat=css.replace(/\/\*[\s\S]*?\*\//g,'').replace(/@keyframes[^{]+\{(?:[^{}]*\{[^{}]*\})*[^{}]*\}/g,'').replace(/@media[^{]+\{/g,'');
 for(const m of flat.matchAll(/([^{}]+)\{[^{}]*\}/g))for(const sel of topLevel(m[1]))assert(sel===':root'||sel.includes('#price'),'rule scoped to Price This: '+sel);}
const ui=fs.readFileSync('dist/price-ui.js','utf8');
assert(ui.includes('scoreEstimate:PGame.scoreGuess,scorePrediction:PGame.PREDICTION_POINTS'),'party games use the tiered scoring');
assert(!ui.includes('priceDialDelta'),'the old cents-per-twist dial is retired');
assert(!/e\.color==='red'\)\{priceToggleFine/.test(ui),'red no longer toggles fine tune');
console.log('Price show: dial reaches every product within 2%, tiered scoring, stage markup and scoped stylesheet passed.');

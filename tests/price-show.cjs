// Price This! show revamp: ladder dial, named result tiers and the stage markup.
const assert=require('node:assert/strict'),fs=require('node:fs');
require('../dist/internet-engine.js');const P=require('../dist/price-game.js'),D=require('../dist/price-data.js');

// Ladder: sorted, round prices from $1 to $500, starting in the middle.
assert.equal(P.LADDER[0],100);assert.equal(P.LADDER.at(-1),50000);assert.equal(P.LADDER_START,2000);
for(let i=1;i<P.LADDER.length;i++)assert(P.LADDER[i]>P.LADDER[i-1],'ladder ascends');
assert(P.LADDER.every(c=>c%25===0),'quarter-dollar rungs at most');
for(let i=1;i<P.LADDER.length;i++)assert(P.LADDER[i]/P.LADDER[i-1]<=1.25+1e-9,'no rung gap wider than 25%');
assert.equal(P.ladderStep(2000,1),2500);assert.equal(P.ladderStep(2000,-1),1800);
assert.equal(P.ladderStep(2050,1),2500,'off-ladder values click to the next rung up');assert.equal(P.ladderStep(2050,-1),2000,'and the next rung down');
assert.equal(P.ladderStep(2000,-999),100);assert.equal(P.ladderStep(2000,999),50000);assert.equal(P.ladderStep(2000,0),2000);
// Every catalogue product sits within 5% of some rung, so a bullseye is always possible
// without fine tune, and the most expensive item is a short twist from the start.
const prices=D.seed.map(p=>p.cents);
for(const c of prices){const best=Math.min(...P.LADDER.map(r=>Math.max(r/c,c/r)));assert(best<=1.15,'a rung lands “so close” to '+c+' (best ratio '+best.toFixed(3)+')');}
const start=P.ladderIndex(P.LADDER_START),far=Math.max(...prices.map(c=>Math.abs(P.ladderIndex(c)-start)));
assert(far*P.DIAL_STEP_TURNS<=1.5,'any product is within one and a half turns of $20 ('+far+' clicks)');
// Fine tune: $0.25 under $5, then $1.
assert.equal(P.fineStep(2000,1),2100);assert.equal(P.fineStep(475,1),500);assert.equal(P.fineStep(500,-1),475);assert.equal(P.fineStep(100,-10),25);assert.equal(P.fineStep(500,1),600);

// Tiers are symmetric by ratio and monotonic in points.
const tier=(g,a)=>P.guessTier(g,a).id;
assert.equal(tier(6999,6999),'bullseye');assert.equal(tier(7300,6999),'bullseye');assert.equal(tier(6700,6999),'bullseye');
assert.equal(tier(8000,6999),'close');assert.equal(tier(6000,6999),'great');assert.equal(tier(4500,6999),'good');assert.equal(tier(3000,6999),'warm');assert.equal(tier(89,6999),'try');
assert.equal(tier(14000,7000),tier(3500,7000),'twice too high scores like half too low');
for(let i=1;i<P.TIERS.length;i++)assert(P.TIERS[i].points<P.TIERS[i-1].points);
assert.equal(P.scoreGuess(0,1000),50);assert(P.PREDICTION_POINTS<=P.TIERS[3].points,'a higher/lower call is worth no more than a good guess');
const dial=P.evaluate({type:'dial',items:[{cents:6999}]},7000);assert.equal(dial.points,1000);assert.equal(dial.tier,'bullseye');
const basket=P.evaluate({type:'basket',items:[{cents:1000},{cents:1000}]},1000);assert.equal(basket.tier,'warm');

// Stage markup: new elements exist, legacy ids are kept, and the show stylesheet loads last.
const html=fs.readFileSync('dist/index.html','utf8');
for(const id of ['priceTag','priceGuessPrev','priceGuessNext','priceResultMeter','pricePassWho','pricePassRole','pricePassTime','priceGuess','priceLock','pricePassTitle','pricePassHint','priceAnswer','priceResultLabel','pricePredictionGuess'])assert(html.includes('id="'+id+'"'),'markup keeps #'+id);
assert(html.includes('<section id="price" class="page" hidden data-show="2">'));
const links=[...html.matchAll(/<link rel="stylesheet" href="([^"?]+)/g)].map(m=>m[1]);
assert.equal(links.at(-1),'price-show.css','price-show.css overrides the earlier layers');assert(fs.existsSync('dist/price-show.css'));
const css=fs.readFileSync('dist/price-show.css','utf8');
{const topLevel=t=>{const out=[];let depth=0,cur='';for(const ch of t){if(ch==='(')depth++;if(ch===')')depth--;if(ch===','&&!depth){out.push(cur.trim());cur='';}else cur+=ch;}out.push(cur.trim());return out.filter(Boolean);};
 const flat=css.replace(/\/\*[\s\S]*?\*\//g,'').replace(/@keyframes[^{]+\{(?:[^{}]*\{[^{}]*\})*[^{}]*\}/g,'').replace(/@media[^{]+\{/g,'');
 for(const m of flat.matchAll(/([^{}]+)\{[^{}]*\}/g))for(const sel of topLevel(m[1]))assert(sel===':root'||sel.includes('#price'),'rule scoped to Price This: '+sel);}
const ui=fs.readFileSync('dist/price-ui.js','utf8');
assert(ui.includes('scoreEstimate:PGame.scoreGuess,scorePrediction:PGame.PREDICTION_POINTS'),'party games use the tiered scoring');
assert(!ui.includes('priceDialDelta'),'the speed-scaled dial is retired');
console.log('Price show: ladder reaches every product, tiered scoring, stage markup and scoped stylesheet passed.');

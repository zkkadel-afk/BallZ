const assert=require('node:assert/strict'),fs=require('node:fs');
const I=require('../dist/internet-engine.js'),P=require('../dist/price-game.js'),D=require('../dist/price-data.js');
const items=D.registry.snapshot('retail').items;
const gap=r=>Math.abs(r.items[0].cents-r.items[1].cents)/Math.max(...r.items.map(p=>p.cents));
const higher=r=>r.items[0].cents>r.items[1].cents?0:1;
function validate(rr,maxGap=.2){
 assert.equal(rr.length,5);assert.equal(new Set(rr.flatMap(r=>r.items.map(p=>p.id))).size,10);
 for(const r of rr){assert.equal(r.type,'duel');assert.equal(r.items.length,2);assert(gap(r)>0&&gap(r)<=maxGap+Number.EPSILON);assert(Math.abs(r.items[0].cents-r.items[1].cents)>=P.minimumDuelGap(r.items[0].cents,r.items[1].cents));}
 const reds=rr.filter(r=>higher(r)===0).length;assert(reds===2||reds===3);
}
// Actual retail data and the added directory remain dated and immutable while selected.
assert(items.filter(p=>p.speedEligible).length>=100);
assert(items.every(p=>typeof p.speedEligible==='boolean'));
const original=items.map(p=>[p.id,p.cents]);
const ordinary=P.rounds(items,'ordinary',{length:'long'}).flatMap(r=>r.items.map(p=>p.id));
const excluded=new Set(ordinary);const signatures=new Set();
for(let i=0;i<50;i++){
 const rr=P.bonusRounds(items,'seed-'+i,ordinary);validate(rr);assert(rr.flatMap(r=>r.items).every(p=>p.speedEligible));assert(rr.every(r=>r.items[0].category!==r.items[1].category));assert(rr.flatMap(r=>r.items).every(p=>!excluded.has(p.id)));
 signatures.add(JSON.stringify(rr.map(r=>r.items.map(p=>p.id))));assert.deepEqual(rr,P.bonusRounds(items,'seed-'+i,ordinary));
}
assert(signatures.size>20);assert.deepEqual(items.map(p=>[p.id,p.cents]),original);
// Exclusions are relaxed only when the fresh pool cannot provide the five close pairs.
validate(P.bonusRounds(items,'reuse',new Set(items.map(p=>p.id))));
const make=prices=>prices.map((cents,i)=>({id:'p'+i,cents,name:'P'+i}));
// Four price islands: the first has a tempting closer center pair but only a
// complete outer matching supplies the fifth question. The exact fallback handles it.
const islands=make([4000,4100,4400,4500,6000,6500,10000,10800,20000,21500]);
for(let i=0;i<10;i++)validate(P.bonusRounds(islands,'islands-'+i),.1);
validate(P.bonusRounds(make([4000,4000,4400,4400,6000,6500,10000,10800,20000,21500]),'duplicate prices'));
validate(P.bonusRounds(make([1600,1900,3000,3570,9000,10710,27000,32130,81000,96390]),'widened'),.2);
assert.deepEqual(P.bonusRounds(make([100,100,100,100,100,100,100,100,100,100]),'ties'),[]);
assert.deepEqual(P.bonusRounds(make([100,200,400,800,1600,3200,6400,12800,25600,51200]),'too far'),[]);
assert.deepEqual(P.bonusRounds(make([100,105,110,115,120,125,130,135,140]),'too few'),[]);
assert.deepEqual(P.bonusRounds([{id:'bad',cents:NaN},...make([100,104])],'invalid'),[]);
// Exact price boundaries, including transition to the higher price tier.
assert(P.validDuelPair({cents:1000},{cents:1300}));
assert(!P.validDuelPair({cents:1000},{cents:1299}));
assert(P.validDuelPair({cents:4500},{cents:5000}));
assert(!P.validDuelPair({cents:4501},{cents:5000}));
assert(!P.validDuelPair({cents:9999},{cents:10000}));
assert.deepEqual(P.bonusRounds(make([999,1000,1199,1200,1399,1400,1499,1500,1599,1600]),'penny-gaps'),[]);
for(let i=0;i<200;i++){
 const normal=P.rounds(items,'ordinary-floor-'+i,{length:'long'});
 assert(normal.filter(r=>r.type==='duel').every(r=>P.validDuelPair(...r.items)));
 assert.equal(normal.filter(r=>r.type==='duel').length,6);
 assert.equal(new Set(normal.flatMap(r=>r.items.map(p=>p.id))).size,24);
 validate(P.bonusRounds(items,'floor-'+i,normal.flatMap(r=>r.items.map(p=>p.id))));
}
// Bonus session progresses only on one valid answer, preserves correct and selected side,
// cannot be restarted or scored twice.
const rounds=P.bonusRounds(items,'finished');const session=new P.BonusSession(rounds);assert.equal(session.current,rounds[0]);assert.equal(session.state,'ready');assert.equal(session.choose(0),null);assert(session.start());assert.equal(session.start(),false);assert.equal(session.state,'playing');assert.equal(session.choose(2),null);
assert.equal(session.choose(higher(rounds[0])).correct,true);assert.equal(session.choose(1-higher(rounds[1])).correct,false);assert.equal(session.correct,1);assert.equal(session.index,2);assert.equal(session.state,'playing');for(const r of rounds.slice(2))session.choose(higher(r));assert.equal(session.state,'finished');assert.equal(session.current,undefined);assert.equal(session.index,5);assert.equal(session.correct,4);assert.equal(session.answers.length,5);assert.equal(session.choose(0),null);
const perfect=new P.BonusSession(rounds);perfect.start();for(const r of rounds)assert(perfect.choose(higher(r)).correct);assert.equal(perfect.correct,5);assert.equal(perfect.state,'finished');assert.equal(perfect.answers.length,5);assert(perfect.answers.every(a=>a.choice===a.correctIndex));assert.deepEqual(perfect.answers.map(a=>a.round),rounds);
assert.throws(()=>new P.BonusSession([]));assert.throws(()=>new P.BonusSession([rounds[0],rounds[0],...rounds.slice(2)]));
// Untimed turns: the gate opens once, stays open, and nothing ever expires.
const gate=new P.TurnGate();assert.equal(gate.isOpen,false);gate.configure('bonus');gate.open(100);gate.open(900);assert.equal(gate.openedAt,100);assert(gate.isOpen);gate.configure('bonus');assert(gate.isOpen,'rerender keeps the turn open');gate.close();assert.equal(gate.isOpen,false);gate.open(200);gate.configure('next');assert.equal(gate.isOpen,false);assert.equal(gate.key,'next');
assert.equal(P.turnDuration,undefined);assert.equal(P.TurnClock,undefined);
// The bonus round alone keeps one 20-second clock for all five pairs.
assert.equal(P.BONUS_MS,20000);const clock=new P.BonusClock();clock.reset('bonus',P.BONUS_MS);assert.equal(clock.step(100),false);clock.step(2100);assert.equal(clock.remaining,18000);clock.pause(3100);assert.equal(clock.remaining,17000);clock.step(50000);assert.equal(clock.remaining,17000,'paused time is not charged');assert.equal(clock.step(66999),false);assert.equal(clock.step(67000),true);assert.equal(clock.step(70000),false);
const timed=new P.BonusSession(rounds);timed.start();timed.choose(0);assert(timed.expire());assert.equal(timed.state,'finished');assert.equal(timed.answers.filter(a=>a.timeout).length,4);assert.equal(timed.expire(),false);
assert.deepEqual(fs.readFileSync('dist/release/worldtour-1/price-game.js'),fs.readFileSync('dist/price-game.js'));
console.log('Price bonus: sourced, close, non-tied distinct pairs; seeded variety and balanced colors; robust matching; isolated scoring, untimed turn gate and 20-second bonus clock passed.');

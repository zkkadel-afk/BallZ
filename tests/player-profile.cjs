const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const profile=require('../dist/console-controls/player-profile.js');
const data=new Map(),storage={getItem:k=>data.get(k),setItem:(k,v)=>data.set(k,v)};
const a='ball:A',b='ball:B',guest='guest';
let store=profile.createStore(storage);
assert(store.toggleFavorite(a,'golf'));assert(store.toggleFavorite(a,'racing'));assert(!store.toggleFavorite(b,'color'));assert(!store.toggleFavorite(a,'spin'));assert(store.toggleFavorite(b,'trivia'));assert(store.toggleFavorite(guest,'price'));assert(store.toggleFavorite(a,'racing'));
for(const [key,expected] of [[a,['golf']],[b,['trivia']],[guest,['price']]])assert.deepEqual(store.read(key).favorites,expected);
assert(store.mini(a,'color',10));assert(!store.mini(a,'color',8));assert(store.mini(b,'color',2));assert(store.mini(a,'spin',8));assert(!store.mini(a,'spin',8.1));assert(!store.mini(a,'twin',50));assert(store.mini(guest,'color',0));
const base={course:0,route:'9',offset:0,difficulty:'club',strokes:28,par:30};
assert(store.golf(a,base));assert(!store.golf(a,{...base,strokes:31}));assert(store.golf(a,{...base,strokes:26}));assert(store.golf(a,{...base,route:'back',offset:9,strokes:30}));assert(store.golf(a,{...base,difficulty:'expert'}));assert(!store.golf(a,{...base,route:'back',offset:0}));
assert(store.hole(a,0,5,1));assert(!store.hole(a,0,5,1));assert(store.hole(a,0,6,1));assert(!store.hole(a,0,7,2));
const price={mode:'party',provider:'retail',length:'quick',players:1,rounds:6,score:2200};
assert(store.price(a,price));assert(!store.price(a,{...price,score:2000}));assert(store.price(a,{...price,score:2500},true));assert(store.price(a,{...price,players:2,score:1600}));assert(store.price(b,{...price,score:70}));assert(store.price(a,{...price,mode:'daily',score:1000}));assert(store.price(a,{...price,mode:'daily',score:500},true)===false);
store=profile.createStore(storage);const pa=store.read(a);
assert.equal(pa.golf.length,3);assert.equal(pa.price.length,3);assert.equal(pa.aces.length,2);assert.equal(pa.color,10);assert.equal(pa.spin,8);assert.equal(pa.exactPrice,true);
assert.deepEqual(profile.achievements(pa,profile.games.map(g=>g.id)).map(x=>x.earned),Array(8).fill(true));
assert.equal(profile.achievements(store.read(b),['color']).filter(x=>x.earned).length,2);
assert.equal(store.read(a).nickname,'');assert.equal(store.read(b).nickname,'');
assert(store.setNickname(a,'  Rocket   Ball  '));assert(store.setNickname(b,'Comet'));
assert(!store.setNickname(guest,'Guest name'));assert(!store.setNickname(null,'Connecting name'));
assert.equal(store.read(a).nickname,'Rocket Ball');assert.equal(store.read(b).nickname,'Comet');
assert(!store.setNickname(a,'Rocket Ball'));assert.equal(store.read(a).color,10);
assert(store.setNickname(a,'x'.repeat(40)));assert.equal(store.read(a).nickname.length,24);
assert(store.setNickname(a,'Rocket'));store=profile.createStore(storage);
assert.equal(store.read(a).nickname,'Rocket');assert.equal(store.read(b).nickname,'Comet');
assert.deepEqual(store.read(a).favorites,['golf']);assert.equal(store.read(a).aces.length,2);
assert(store.setNickname(a,'  '));assert.equal(store.read(a).nickname,'');assert.equal(store.read(b).nickname,'Comet');
assert.equal(store.read(guest).color,0);assert.equal(store.read(guest).spin,null);assert.equal(store.read(b).golf.length,0);
const t=profile.createAttribution(),token={};t.begin('golf',token,a,true);t.identity(null);assert.equal(t.owner('golf',token,a),a);assert.equal(t.owner('golf',token,b),null);t.identity(b);assert.equal(t.owner('golf',token,a),null);t.begin('golf',token,a,false);t.identity(b);assert.equal(t.owner('golf',token,b),'guest');t.end('golf',token);assert.equal(t.owner('golf',token,b),null);
// Exercise the actual integration adapter with game-shaped original functions.
// It must observe the results even when a browser-wide best is higher.
const ctx=vm.createContext({console,Map,Set,JSON,Promise});
vm.runInContext(fs.readFileSync('dist/console-controls/player-profile.js','utf8'),ctx);
vm.runInContext(`
 let id='ball:A',round=null,golfResults=[],golfState='lobby',golfPhysical=false,golfRegion=0,golfOffset=0,golfHoleIndex=0,golfShots=1,golfPracticeAssisted=false,golfDifficulty='club',golfRoute='1',golfLength=1;
 let priceSession=null,priceToken=0,pricePhysical=false,priceFinishedSaved=false,priceEndedEarly=false,priceMode='party',priceFeed={provider:'retail'},priceLength='quick',globalBest=99,originalCalls=[];
 function start(type){if(round)return;round={type};return 11;}
 function record(k,v){originalCalls.push([k,v]);globalBest=Math.max(v,globalBest);return 22;}
 function finish(v,save=true){const r=round;round=null;if(save)record(r.type,v);}
 function golfStart(physical){golfResults=[];golfPhysical=physical;golfState='aim';golfPracticeAssisted=false;return 33;}
 function golfHoled(){golfResults.push({strokes:golfShots,par:3});golfState='hole';return 44;}
 function golfFinish(){golfState='finished';return 55;}
 async function priceStart(physical){++priceToken;priceSession={state:'answer',history:[],rounds:[{}],players:[{score:500}]};pricePhysical=physical;priceFinishedSaved=false;priceEndedEarly=false;return 66;}
 function priceFinish(){priceFinishedSaved=true;return 77;}
`,ctx);
vm.runInContext(fs.readFileSync('dist/console-controls/profile-records.js','utf8'),ctx);
(async()=>{
const evaluate=code=>vm.runInContext(code,ctx);
evaluate(`const store=BallZPlayerProfile.createStore();const adapter=BallZProfileRecords.attach(store,()=>id);`);
assert.equal(evaluate("start('color')"),11);evaluate('finish(7)');assert.equal(evaluate("store.read(id).color"),7);assert.equal(evaluate('globalBest'),99);assert.equal(evaluate('originalCalls.length'),1);
evaluate("start('color');finish(9,false)");assert.equal(evaluate('store.read(id).color'),7);
evaluate("start('color');id='ball:B';adapter.checkIdentity();id='ball:A';finish(10)");assert.equal(evaluate('store.read(id).color'),7);
assert.equal(evaluate('golfStart(true)'),33);assert.equal(evaluate('golfHoled()'),44);assert.equal(evaluate('golfFinish(false)'),55);assert.equal(evaluate('store.read(id).golf[0].strokes'),1);assert.equal(evaluate('store.read(id).aces.length'),1);
evaluate("golfStart(true);golfHoleIndex=1;golfPracticeAssisted=true;golfHoled();golfFinish(false)");assert.equal(evaluate('store.read(id).aces.length'),1);assert.equal(evaluate('store.read(id).golf.length'),1);
evaluate("golfStart(false);golfHoleIndex=2;golfHoled();golfFinish(true)");assert.equal(evaluate("store.read('guest').aces.length"),1);assert.equal(evaluate("store.read('guest').golf.length"),0);
assert.equal(await evaluate('priceStart(true)'),66);
evaluate("priceSession.state='finished';priceSession.history=[{round:{type:'dial'},answers:[{actual:100,answer:100}]}]");
assert.equal(evaluate('priceFinish()'),77);assert.equal(evaluate('store.read(id).price[0].score'),500);assert.equal(evaluate('store.read(id).exactPrice'),true);
await evaluate('priceStart(true)');evaluate("priceSession.state='finished';priceSession.history=[];priceEndedEarly=true;priceSession.players[0].score=900;priceFinish()");assert.equal(evaluate('store.read(id).price[0].score'),500);
console.log('Profiles: per-ball and guest isolation, reloads, optional nicknames, favorites, comparable personal bests, all eight achievements, actual result adapters, original return values, early/retry exclusion and switched-ball protection passed.');
})().catch(e=>{console.error(e);process.exitCode=1;});

// A personal passport derives only known scores and completions.
// Legacy completed rounds prove coverage without fabricating individual strokes.
const legacy={golf:[{...base,course:0,route:'9',offset:0},{...base,course:1,route:'1',offset:13,strokes:2}],aces:['0:10']};
let progress=profile.golfProgress(legacy,0,'club','9',0);
assert.equal(progress.played,10);assert.equal(progress.total,11);assert.equal(progress.next,9);assert.equal(progress.roundBest,28);
assert.equal(progress.holes[0].best,null);assert.equal(progress.holes[10].aced,true);assert.equal(progress.holes[10].best,null);
assert.equal(profile.golfProgress(legacy,1,'club','1',13).holes[13].best,2);
const passportMap=new Map(),passportStorage={getItem:k=>passportMap.get(k),setItem:(k,v)=>passportMap.set(k,v)};
const personal=profile.createStore(passportStorage);
assert(personal.hole(a,0,0,4,'club'));assert(personal.hole(a,0,0,2,'club'));assert(!personal.hole(a,0,0,3,'club'));
assert(personal.hole(a,0,0,1,'expert'));assert(personal.hole(a,0,1,3,'club'));assert(personal.hole(b,0,0,7,'club'));
assert(personal.hole(guest,4,17,1,'club'));assert(!personal.hole(a,6,0,1,'club'));assert(!personal.hole(a,0,18,1,'club'));assert(!personal.hole(a,0,2,-1,'club'));
const reloaded=profile.createStore(passportStorage);
progress=profile.golfProgress(reloaded.read(a),0,'club','9',0);
assert.equal(progress.played,2);assert.equal(progress.aces,1);assert.equal(progress.total,2);assert.equal(progress.next,2);
assert.equal(progress.holes[0].best,2);assert.equal(profile.golfProgress(reloaded.read(a),0,'expert','9',0).holes[0].best,1);
assert.equal(profile.golfProgress(reloaded.read(b),0,'club','9',0).holes[0].best,7);
assert.equal(profile.golfProgress(reloaded.read(guest),0,'club','9',0).played,0);
assert.equal(profile.golfProgress(reloaded.read(guest),4,'club','9',0).total,1);
assert(personal.golf(a,{...base,route:'18',offset:0,strokes:50,par:54}));progress=profile.golfProgress(personal.read(a),0,'club','18',0);assert.equal(progress.played,18);assert.equal(progress.next,-1);assert.equal(progress.holes[17].best,null);
console.log('Personal passport: legacy proofs, 90-hole coverage, per-difficulty bests and separate ball/guest storage passed.');

const assert=require('node:assert/strict'),fs=require('node:fs'),zlib=require('node:zlib');
const I=require('../dist/internet-engine.js'),D=require('../dist/price-data.js'),P=require('../dist/price-game.js');
const {ImpactDetector,ShakeDetector}=require('../dist/motion-events.js');
(async()=>{
 const snapshot=D.registry.snapshot('retail');assert.equal(snapshot.items.length,500);assert.equal(snapshot.kind,'snapshot');assert.equal(snapshot.asOf,'2026-12-22');assert.equal(snapshot.items.filter(p=>['2026-12-20','2026-12-21','2026-12-22'].includes(p.observed)).length,500);assert(new Set(snapshot.items.map(p=>p.category)).size>=25);
 assert.equal(new Set(snapshot.items.map(p=>p.id)).size,500);
 assert.equal(snapshot.items.filter(p=>p.observed==='2026-12-22').length,300);
 assert.equal(new Set(snapshot.items.map(p=>p.imageUrl)).size,500);
 assert.equal(new Set(snapshot.items.filter(p=>p.observed==='2026-12-22').map(p=>p.sourceUrl)).size,300);
 assert.deepEqual([...D.registry.providers.keys()],['retail'],'only the bundled catalogue is active');
 assert.equal(snapshot.items.filter(p=>p.imageUrl).length,500);
 for(const p of snapshot.items){assert(Number.isInteger(p.cents)&&p.cents>0);assert(/^https:\/\//.test(p.sourceUrl));assert(['2026-12-20','2026-12-21','2026-12-22'].includes(p.observed));assert(p.imageUrl);if(p.imageUrl){assert(p.imageUrl.startsWith('https://'));assert(p.imageSourceUrl.startsWith('https://'));assert(p.imageCredit);}}
 assert.deepEqual(fs.readFileSync('dist/price-data.js'),fs.readFileSync('dist/release/worldtour-1/price-data.js'));
 for(const file of ['dist/index.html','dist/putt-club.html']){const html=fs.readFileSync(file,'utf8');const select=html.match(/<select id="priceEdition">([\s\S]*?)<\/select>/)[1];assert.deepEqual([...select.matchAll(/<option value="([^"]+)"/g)].map(x=>x[1]),['party','family','daily']);assert.deepEqual([...select.matchAll(/<option value="([^"]+)"[^>]*>([^<]+)<\/option>/g)].map(x=>[x[1],x[2]]),[['party','Classic Game'],['family','Family Pace'],['daily','Daily Challenge']]);assert(!html.includes('prices.openfoodfacts.org'));}
 for(const length of ['quick','standard','long'])for(const players of [2,3,4]){
  const rr=P.partyRounds(snapshot.items,'length-test',players,{length});
  assert.equal(rr.length,P.roundCount(players,length));assert.equal(rr.length%players,0);
  assert.equal(new Set(rr.flatMap(r=>r.items.map(p=>p.id))).size,rr.length);
 }
 let seen=[],all=new Set();
 for(let i=0;i<snapshot.items.length;i++){
  const product=P.freshOrder(snapshot.items,'cycle-'+i,seen)[0];
  assert(!all.has(product.id));all.add(product.id);seen=P.markSeen(snapshot.items,seen,[product.id]);
 }
 assert.equal(all.size,500);assert.equal(seen.length,500);
 assert.equal(P.markSeen(snapshot.items,seen,[snapshot.items[0].id]).length,1);
 for(let length of ['quick','standard','long']){
  const rr=P.rounds(snapshot.items,'solo', {length});
  assert.equal(rr.length,P.roundCount(1,length));
  assert.equal(new Set(rr.flatMap(r=>r.items.map(p=>p.id))).size,rr.flatMap(r=>r.items).length);
 }
 const rounds=P.rounds(snapshot.items,'daily');assert.deepEqual(rounds,P.rounds(snapshot.items,'daily'));assert.equal(new Set(rounds.flatMap(r=>r.items.map(p=>p.id))).size,8);
 const solo=new I.ConnectedSession(rounds,['You']);
 for(const r of rounds){const a=r.type==='duel'?(r.items[0].cents>=r.items[1].cents?0:1):r.items.reduce((s,p)=>s+p.cents,0);assert.equal(solo.submit(a,P.evaluate).state,'reveal');solo.next();}
 assert.equal(solo.state,'finished');assert.equal(solo.players[0].score,5000);
 for(const count of [2,3,4]){
  const rr=P.partyRounds(snapshot.items,'party',count),s=new I.PredictionSession(rr,Array.from({length:count},(_,i)=>'P'+i),{answerValue:r=>r.items[0].cents,scorePrediction:600}),roles=Array(count).fill(0);
  for(const [i,r] of rr.entries()){
   assert.equal(s.estimator,i%count);roles[s.estimator]++;const actual=r.items[0].cents,guess=actual+(i%3===0?0:i%3===1?-1:1),before=s.players.map(p=>p.score);
   assert(s.submitEstimate(guess));assert(!s.submitEstimate(10));assert.deepEqual(s.players.map(p=>p.score),before);
   for(let j=1;j<count;j++){assert.equal(s.turn,(i+j)%count);assert(s.predict(i%3===2?'lower':'higher'));if(j<count-1)assert.deepEqual(s.players.map(p=>p.score),before);}
   assert.equal(s.state,'reveal');assert.equal(s.history.at(-1).answers.length,count);assert.equal(s.history.at(-1).answers[1].points,i%3===0?300:600);
   assert(!s.predict('higher'));s.next();
  }
  assert.equal(s.state,'finished');assert(roles.every(n=>n===rr.length/count));
 }
 // Shared engine provider lifecycle remains tested without using a grocery provider.
 const raw={id:'fixture-product',name:'Fixture',cents:229},normalize=x=>x?.id&&Number.isInteger(x.cents)?x:null;
 const store=new Map(),reg=new I.ProviderRegistry({get:k=>store.get(k),set:(k,v)=>store.set(k,v)});reg.register({id:'test',label:'Test',fetch:async()=>[raw,raw],normalize,minItems:1});reg.register({id:'other',label:'Other',fetch:async()=>{throw Error('offline')},normalize,minItems:1});
 assert.equal((await reg.load('test')).kind,'live');assert.equal((await reg.load('test')).kind,'cached');reg.providers.get('test').fetch=async()=>{throw Error('offline')};assert.equal((await reg.load('test',{refresh:true})).kind,'stale');await assert.rejects(reg.load('other'));
 await assert.rejects(D.registry.load('open-prices'));
 const m=new I.MotionInput({Impact:ImpactDetector,Shake:ShakeDetector});
 m.start();for(let i=0;i<800;i++)m.push([0,9.81,0],[0,-2,0]);let d=m.drain();assert(d.twist>1&&d.rawTwist>0);for(let i=0;i<800;i++)m.push([0,9.81,0],[0,2,0]);assert(m.drain().twist<0);
 for(let i=0;i<800;i++)m.push([0,9.81,0],[2,0,0]);assert.equal(m.drain().twist,0);for(let i=0;i<150;i++)m.push([0,0,0],[0,0,0]);assert(m.drain().events.some(e=>e.type==='flight'));assert(!m.enabled);
 const fixture=JSON.parse(zlib.gunzipSync(fs.readFileSync('tests/fixtures/prototype-round3-replay.json.gz')));
 for(const r of fixture.captures.filter(r=>['lightBlue','lightRed','shake'].includes(r.id))){m.start();const baseline=r.rows.slice(0,200).reduce((v,x)=>v.map((s,k)=>s+x[k]/200),[0,0,0]);let events=[];function feed(a,g){m.push(a,g);events.push(...m.drain().events)}for(let i=0;i<1000;i++)feed(baseline,[0,0,0]);for(const row of r.rows)feed(row.slice(0,3),row.slice(3,6));for(let i=0;i<500;i++)feed(baseline,[0,0,0]);const wants=r.id==='shake'?'shake':'tap';assert.equal(events.filter(e=>e.type===wants).length,r.id==='shake'?3:5,r.id+': '+JSON.stringify(events));assert(events.every(e=>e.type===wants&&(wants==='shake'||e.color===r.id.slice(5).toLowerCase())),r.id);}
 console.log('Connected play: 500 sourced items, no-repeat cycles, variable game lengths, solo rounds, balanced 2–4 player roles, secret predictions, 3 source states, signed twist, flight, real gentle taps and shakes passed.');
})().catch(e=>{console.error(e);process.exitCode=1});

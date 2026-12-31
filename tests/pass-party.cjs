/* Pass Party: the ball readers for each challenge (synthetic motion only, not
   live hardware), hearts and turns for one or many players, the Hot Potato
   Bomb round, the route stub and the More Games card. */
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const dist=path.join(__dirname,'..','dist'),read=f=>fs.readFileSync(path.join(dist,f),'utf8');
const C=require(path.join(dist,'pass-party/core.js'));
const G=9.81,dt=1/800,rest=[0,0,G],still=[0,0,0];
const run=(id,samples)=>{const r=C.reader(id);for(const [a,g] of samples)C.push(r,a,g,dt);return r;};
const hold=s=>Array.from({length:Math.round(s/dt)},()=>[rest,still]);
const fall=s=>Array.from({length:Math.round(s/dt)},()=>[[0,0,.1*G],[2,1,0]]);
const land=(peak,n=40)=>Array.from({length:n},(_,i)=>[[0,0,G*(1+(peak-1)*Math.sin(Math.PI*(i+.5)/n))],[1,1,1]]);

// 1. Every challenge has a word, and the next one is never the same.
assert(C.GAMES.length>=8);for(const g of C.GAMES)assert(g.word&&g.voice,g.id);
for(let i=0,prev='spin';i<200;i++){const n=C.pick(prev);assert.notEqual(n,prev);prev=n;}
assert(C.timeFor('spin',0)>C.timeFor('spin',8),'quicker as the streak grows');assert(C.timeFor('spin',99)>=1.8,'never impossible');

// 2. Spin: one full turn of the ball wins, with the exact RPM; holding still does not.
let r=run('spin',[...hold(.2),...Array.from({length:Math.round(.5/dt)},()=>[rest,[0,0,15]])]);
assert(r.ok,'a fast spin wins');assert(Math.round(r.peakRPM)===Math.round(15*60/(2*Math.PI)));
assert.match(C.statOf(r),/^\d+ RPM$/);
assert(!run('spin',hold(2)).done,'resting is not a spin');
assert(!run('spin',Array.from({length:Math.round(2/dt)},(_,i)=>[rest,[0,0,8*Math.sign(Math.sin(2*Math.PI*2*i*dt))]])).done,'waving back and forth is not a spin');

// 3. Toss: real time in the air, then a catch. Soft catch needs a gentle landing.
r=run('toss',[...hold(.2),...fall(.4),...land(2),...hold(.2)]);assert(r.ok,'toss and catch');assert(Math.abs(r.air-.4)<.01,'airtime is exact');
assert.match(C.statOf(r),/^0\.40 s in the air$/);
assert(!run('toss',[...hold(.2),...fall(.06),...land(2),...hold(.2)]).done,'a little wobble is not a toss');
r=run('soft',[...hold(.2),...fall(.35),...land(2),...hold(.3)]);assert(r.ok,'a gentle catch');
r=run('soft',[...hold(.2),...fall(.35),...land(9,12),...hold(.3)]);assert(r.done&&!r.ok&&r.reason==='hard','a slam is too hard');

// 4. Shake: seven shakes counted from the sensor; a slap: one big hit.
const shake=Array.from({length:Math.round(1.5/dt)},(_,i)=>[[3*G*Math.sin(2*Math.PI*5*i*dt),0,G],[3,3,3]]);
r=run('shake',shake);assert(r.ok);assert.equal(r.shakes,C.SHAKES);
r=run('slap',[...hold(.5),...land(6,8),...hold(.2)]);assert(r.ok,'a slap');
assert(!run('slap',[...fall(.3),...land(6,8)]).done,'a catch right after free fall is not a slap');

// 5. Freeze: still wins at the end of the time; moving loses.
r=run('freeze',hold(2.5));assert(!r.done);C.timeout(r);assert(r.ok,'stayed still');
r=run('freeze',[...hold(.9),...Array.from({length:200},()=>[rest,[4,0,0]])]);assert(r.done&&!r.ok&&r.reason==='moved');

// 6. Colours: only the asked colour counts; a wrong one costs nothing.
r=C.reader('red');assert(!C.tap(r,'left'));assert(!r.done,'wrong colour: no penalty');assert(C.tap(r,'right'));assert(r.ok);
r=C.reader('blue');C.timeout(r);assert(r.done&&!r.ok,'time ran out');

// 7. Players: any number, hearts, turn order skips players who are out.
const many=C.makePlayers(Array.from({length:12},(_,i)=>'P'+i));assert.equal(many.length,12,'no player cap');
assert(many.every(p=>p.hearts===C.HEARTS));
const ps=C.makePlayers(['Ann','Bo','Cy']);
for(let i=0;i<C.HEARTS;i++)C.hurt(ps[1]);assert(ps[1].out);assert.equal(C.nextIndex(ps,0),2,'Bo is skipped');
assert(!C.over(ps));for(let i=0;i<C.HEARTS;i++)C.hurt(ps[2]);assert(C.over(ps),'one left wins');assert.equal(C.standings(ps)[0].name,'Ann');
const solo=C.makePlayers(['Me']);assert(!C.over(solo),'solo keeps going');for(let i=0;i<C.HEARTS;i++)C.hurt(solo[0]);assert(C.over(solo));
assert(!C.bombDue(solo,3),'no bomb when playing alone');assert(C.bombDue(C.makePlayers(['a','b']),C.BOMB_EVERY));
assert.deepEqual(C.cleanNames([' Zach ',5,'','x'.repeat(30)]),['Zach','x'.repeat(18)]);

// 8. Hot Potato Bomb: a toss passes it; a colour lock must be tapped first.
const seq=(vals)=>{let i=0;return ()=>vals[i++%vals.length];};
let b=C.bomb(()=>.5);assert(b.fuse>=12&&b.fuse<=26);b.lit=true;
const evs=[];const feed=(a,n)=>{for(let i=0;i<n;i++){const e=C.bombPush(b,a,dt,seq([.1,0]));if(e)evs.push(e);}};
feed(rest,200);feed([0,0,.1*G],300);feed(rest,200);
assert.deepEqual(evs,['release','catch'],'a toss is one release and one catch');assert.equal(b.passes,1);assert.equal(b.lock,'blue','that catch flashed blue');
evs.length=0;feed([0,0,.1*G],300);feed(rest,200);assert.deepEqual(evs,['blocked','land'],'tossing before the colour is not a pass');assert.equal(b.passes,1);
assert(!C.bombTap(b,'right'));assert.equal(b.lock,'blue','a wrong colour changes nothing');assert(C.bombTap(b,'left'));assert.equal(b.lock,null);
assert(C.tickGap({fuse:20,t:0})>C.tickGap({fuse:20,t:19}),'the tick speeds up');
b=C.bomb(()=>0);b.lit=true;let boom=false;for(let i=0;i<30*60&&!boom;i++)boom=C.bombStep(b,1/60);assert(boom&&b.blown,'it always blows');

// 9. Route, page and card.
const stub=read('console-shell/eight-ballz-route.js');let adapter=null;
new Function('window',stub)({BallZPlatform:{has:()=>false,register:(id,a)=>{if(id==='pass-party')adapter=a;}}});
assert(adapter&&typeof adapter.sample==='function'&&adapter.resumeLabel()===null,'lazy route stub');
for(const f of ['index.html','putt-club.html']){const html=read(f);
 assert(html.includes("'pass-party'")&&html.includes("'pass-party':'Pass Party'"),f+': deep link #pass-party');
 assert(html.includes('<section id="pass-party" class="page"'),f+': page');
 assert(/<template data-bz-game="pass-party">[^]*pass-party\/game\.js/.test(html),f+': loads on demand');
 assert(html.includes('data-page="pass-party" data-art="pass-party"'),f+': More Games card');}
for(const d of ['','mobile/','thumb/'])assert(fs.existsSync(path.join(dist,'console-shell/art/'+d+'pass-party.webp')),'cover '+d);
const game=read('pass-party/game.js');
assert(/BallZPauseMenu\?\.create\(\{owner:'pass-party'/.test(game),'shared pause menu');
// Every line Ryan is asked to say has a recording.
const vctx={window:{}};new Function('window',read('console-shell/voice-pack.js'))(vctx.window);
const norm=w=>String(w).trim().replace(/\s+/g,' ').replace(/[.!?]+$/,'').toLowerCase().replace(/[’‘]/g,"'");
const said=[...game.matchAll(/say\((['"])((?:(?!\1).)+)\1/g)].map(m=>m[2]).concat(C.GAMES.map(g=>g.voice),[...game.matchAll(/\[\.\d+,(['"])((?:(?!\1).)+)\1\]/g)].map(m=>m[2]));
assert(said.length>20);for(const c of ['blue','red','green'])assert(vctx.window.BallZVoicePack['tap '+c]);for(const w of said.filter(w=>w!=='Tap '))assert(vctx.window.BallZVoicePack[norm(w)],'Ryan has a recording for: '+w);
console.log('Pass Party: readers, turns, bomb and route ok');

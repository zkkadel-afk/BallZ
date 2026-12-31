/* Pass Party: the ball readers for each challenge (synthetic motion only, not
   live hardware), hearts, the high score board, the route stub and the
   More Games card. */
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

// 7. One player, three hearts; speed comes from the run's score.
const p=C.makePlayer('zk');assert.equal(p.initials,'ZK');assert.equal(p.hearts,C.HEARTS);
C.record(p,{ok:true,air:.5,peakRPM:300});assert.equal(p.score,1);assert.equal(p.bestAir,.5);
for(let i=1;i<C.HEARTS;i++)assert(!C.hurt(p));assert(C.hurt(p)&&p.out,'three misses end the run');

// 8. The high score board: best first, ties keep the earlier score, top ten only.
assert.equal(C.INITIALS,2,'two initials');assert.equal(C.cleanInitials('zak'),'ZA');
const board=[];assert.equal(C.addScore(board,'abc',5,1),1);assert.equal(C.addScore(board,'xyz',9,2),1);assert.equal(C.addScore(board,'qq',5,3),3);
assert.deepEqual(board.map(e=>e.initials),['XY','AB','QQ']);
for(let i=0;i<12;i++)C.addScore(board,'zz',20+i,10+i);assert.equal(board.length,C.BOARD_SIZE);assert.equal(C.addScore(board,'lo',0,99),0,'a low score does not make a full board');
assert.equal(C.top(board),31);assert.equal(C.stepLetter('Z',1),'A');assert.equal(C.stepLetter('A',-1),'Z');
assert.deepEqual(C.cleanBoard([{initials:'a1bc',score:3},{score:-1},null]),[{initials:'AB',score:3,at:0}]);
assert(read('pass-party/game.js').includes('<b data-slot="1">A</b></div>'),'two letter boxes');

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
assert(said.length>12);for(const c of ['blue','red','green'])assert(vctx.window.BallZVoicePack['tap '+c]);for(const w of said.filter(w=>w!=='Tap '))assert(vctx.window.BallZVoicePack[norm(w)],'Ryan has a recording for: '+w);
// every challenge has its own scene, wired into the page
{const S=require(path.join(dist,'pass-party/scenes.js'));
 assert.ok(S&&typeof S.scene==='function','scenes module');
 const ids=['spin','toss','shake','slap','freeze','soft','color'],seen=new Set();
 for(const id of ids){const h=S.scene(id);assert.ok(h.includes('<svg')&&h.includes(`data-scene="${id}"`),'scene '+id);seen.add(h);}
 assert.equal(seen.size,ids.length,'scenes are all different');
 const css=read('pass-party/style.css'),game=read('pass-party/game.js');
 for(const id of ids.filter(i=>i!=='color'))assert.ok(css.includes('pps-')&&S.scene(id).length>300,'scene art '+id);
 assert.ok(/setScene\(/.test(game)&&css.includes('.pp-scene'),'scene shown in play');
 for(const page of ['index.html','putt-club.html'])assert.ok(read(page).includes('pass-party/scenes.js?v='),page+' loads scenes');}
console.log('Pass Party: readers, scenes, hearts, high scores and route ok');

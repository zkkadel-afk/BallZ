/* Smash Shop: the hit reader (slaps, big slaps, bounces), scoring, all seven
   stations, turns and standings, saves, the route and the menu card.
   Synthetic motion only; not live hardware testing. */
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const dist=path.join(__dirname,'..','dist'),read=f=>fs.readFileSync(path.join(dist,f),'utf8');
const C=require(path.join(dist,'smash-shop/core.js'));
const Render=require(path.join(dist,'smash-shop/render.js'));
const {ImpactDetector}=require(path.join(dist,'motion-events.js'));
const G=9.81,dt=1/800,rest=[0,0,G];

// 1. Power: a gentle tap counts a little, a full slap reaches the top.
assert.equal(C.powerOf(0),0);assert.equal(C.powerOf(NaN),0);
assert(C.powerOf(1.5)>0&&C.powerOf(1.5)<.2,'a gentle tap still counts');
for(let f=1.5;f<20;f+=.5)assert(C.powerOf(f+.5)>=C.powerOf(f),'harder is never weaker');
assert.equal(C.powerOf(30),1);assert.equal(C.tierOf(C.powerOf(14)),'monster');assert.equal(C.tierOf(C.powerOf(2)),'tap');
assert(C.windupPower(0)<.2&&C.windupPower(C.WINDUP)===1&&C.windupPower(5)===1,'mouse: hold to wind up');

// 2. The hit reader: slaps through the shared detector, bounces after free fall.
function slaps(count,{axis=2,sign=1,period=.45,swing=3,peak=20,ring=2}={}){
 const out=[],start=Math.round(.5/dt),total=Math.round((.5+count*period+.6)/dt);
 for(let i=0;i<total;i++){const a=[...rest];
  for(let k=0;k<count;k++){const j=i-start-Math.round(k*period/dt);
   if(j>=-40&&j<0)a[axis]-=sign*swing*G*Math.sin(Math.PI*(j+40)/40);
   if(j>=0&&j<6)a[axis]+=sign*peak*G*Math.sin(Math.PI*(j+.5)/6);
   if(j>=6&&j<90)a[axis]-=sign*ring*G*Math.exp(-(j-6)/25)*Math.sin(2*Math.PI*25*(j-6)*dt);}
  out.push([a,[6,3,2]]);}
 return out;
}
const hitsOf=wave=>{const r=new C.SmashReader(ImpactDetector),out=[];for(const [a,g] of wave){const h=r.push(a,g);if(h)out.push(h);}return out;};
let h=hitsOf(slaps(1));assert.equal(h.length,1,'one swing-and-slap is one smash');assert(h[0].power>.8,'an excited slap is a big smash');
h=hitsOf(slaps(1,{peak:40,swing:4}));assert.equal(h.length,1,'a very hard slap still counts');assert.equal(h[0].tier,'monster');
assert.equal(hitsOf(slaps(6,{period:.35})).length,6,'six slaps in a row all count');
h=hitsOf(slaps(3,{swing:0,peak:3,ring:.3}));assert.equal(h.length,3,'gentle taps count too');assert(h.every(x=>x.power<.4),'and they are small');
// a bounce: free fall, then a sharp landing
const bounce=[];for(let i=0;i<400;i++)bounce.push([rest,[0,0,0]]);for(let i=0;i<200;i++)bounce.push([[0,0,.2],[1,1,1]]);
for(let i=0;i<8;i++)bounce.push([[0,0,G*(1+14*Math.sin(Math.PI*(i+.5)/8))],[2,2,2]]);for(let i=0;i<400;i++)bounce.push([rest,[0,0,0]]);
h=hitsOf(bounce);assert.equal(h.length,1,'a bounce on the floor is one smash');assert(h[0].power>.7,'and a hard bounce is big');
// shaking or resting is not a smash
const shake=Array.from({length:2400},(_,i)=>{const s=Math.sin(2*Math.PI*6*i*dt);return [[3*G*s*.3,3*G*s,G],[2,2,2]];});
assert.equal(hitsOf(shake).length,0,'a shake is not a smash');
assert.equal(hitsOf(Array.from({length:3000},()=>[rest,[0,0,0]])).length,0,'a resting ball never smashes');
assert.equal(new C.SmashReader(ImpactDetector).push([NaN,0,0],[0,0,0]),null);

// 3. Grades and points: timing decides the grade, power decides the size.
assert.deepEqual([0,.2,.5,.9,1.2].map(C.gradeOf),['perfect','perfect','great','good','miss']);
assert.equal(C.points('miss',1),0,'a miss never scores');
assert(C.points('perfect',1)>C.points('perfect',.3)&&C.points('perfect',.3)>C.points('good',1)*.8);
for(const g of C.GRADES)for(const p of [0,.5,1])assert(C.points(g,p)>=0,'nothing ever takes points away');

// 4. Seven stations, each a smash, each finishes, none can go negative.
assert.equal(C.STATIONS.length,7);
assert.deepEqual(C.STATION_IDS,['nail','wood','moles','bell','smith','coconut','plates']);
for(const st of C.STATIONS){assert(st.name&&st.line&&st.voice&&st.color,st.id+' has a name, a line, a Ryan line and a colour');assert(/^Smash/.test(st.line),st.id+' instruction starts with the move');}
const S=C.SIMS;
function play(id,{seed=3,every=0,when=null,power=.7,max=90}={}){
 const s=C.create(id,C.rng(seed));let n=0;
 for(let i=0;i<max*60&&!s.done;i++){C.step(s,1/60);if(when?when(s):every&&i%every===0){C.smash(s,power);n++;}}
 return s;
}
for(const id of C.STATION_IDS){
 const s=play(id,{every:17});assert(s.done,id+' turn ends');assert(s.score>=0);
 const idle=play(id);assert(idle.done,id+' ends even if nobody smashes');assert.equal(idle.score,0,id+': no smash, no points');
}
// Nail It: a big perfect smash drives the nail flush in one; the thumb costs nothing.
let s=C.create('nail',C.rng(1));s.thumb=null;s.phase=Math.acos(1-2*(s.nx-.08)/.84)/(2*Math.PI);
let r=C.smash(s,1);assert.equal(r.grade,'perfect');assert.equal(r.event,'flush-one');assert.equal(s.nail,1,'next nail');
s=C.create('nail',C.rng(1));s.thumb={x:.5,w:.05};s.nx=.8;s.phase=.25;assert(Math.abs(S.nail.hammer(s)-.5)<1e-9);
const before=s.score;r=C.smash(s,1);assert.equal(r.event,'thumb');assert.equal(s.score,before,'hitting the thumb takes nothing away');
s=C.create('nail',C.rng(1));s.thumb=null;s.phase=Math.acos(1-2*(s.nx-.08)/.84)/(2*Math.PI);r=C.smash(s,.1);assert.equal(r.event,'nail');assert(s.depth>0&&s.depth<1,'a tap only taps it in a bit');
// Log Chop: a soft smash gets stuck, a hard one splits; knots need more.
s=C.create('wood',C.rng(2));s.lx=.5;s.knot=false;r=C.smash(s,.2);assert.equal(r.event,'stuck');assert(r.points>0);
s=C.create('wood',C.rng(2));s.lx=.5;s.knot=false;r=C.smash(s,.5);assert.equal(r.event,'split');
s=C.create('wood',C.rng(2));s.lx=.5;s.knot=true;assert.equal(C.smash(s,.5).event,'stuck','knots need a bigger smash');
s=C.create('wood',C.rng(2));s.lx=.9;r=C.smash(s,1);assert.equal(r.event,'belt');assert(!s.resolved,'too early: the log keeps riding');
// Mole Mayhem: moles score, golden ones double, the bunny is never a penalty.
s=C.create('moles',C.rng(4));s.phase=0;s.holes[1].who='bunny';s.holes[1].up=1;s.holes[1].until=9;
r=C.smash(s,1);assert.equal(r.event,'bunny');assert.equal(r.points,0);assert.equal(s.score,0);
s=C.create('moles',C.rng(4));s.phase=0;s.holes[1].who='gold';s.holes[1].up=1;s.holes[1].until=9;r=C.smash(s,.7);assert.equal(r.event,'gold');
const goldPts=r.points;s=C.create('moles',C.rng(4));s.phase=0;s.holes[1].who='mole';s.holes[1].up=1;s.holes[1].until=9;assert.equal(C.smash(s,.7).points*2,goldPts);
// Strongman Bell: power rings the bell, the pulse adds a boost.
s=C.create('bell');s.t=S.bell.PULSE/2;r=C.smash(s,1);assert.equal(r.event,'ding');assert.equal(s.rung,1);
s=C.create('bell');s.t=S.bell.PULSE/2;r=C.smash(s,.15);assert.notEqual(r.event,'ding');
s=C.create('bell');s.t=0;const off=C.smash(s,.55).height;s=C.create('bell');s.t=S.bell.PULSE/2;assert(C.smash(s,.55).height>off,'smashing on the pulse goes higher');
s=play('bell',{when:x=>S.bell.ready(x),power:.6});assert.equal(s.swings,3);
// The Forge: smash while it glows; cold metal will not bend.
s=C.create('smith');s.hot=true;s.heat=.6;s.heatNo=1;r=C.smash(s,.8);assert.equal(r.grade,'perfect');assert(s.shape>0);
s=C.create('smith');s.hot=true;s.heat=.2;s.heatNo=1;r=C.smash(s,1);assert.equal(r.event,'cold');assert.equal(s.shape,0);
assert.equal(C.smash(s,1),null,'one strike per heat');
assert.deepEqual([.9,.6,.2].map(S.smith.zone),['white','orange','cold']);
// Coconut Crack: smash when the crack is on top; a monster perfect opens it in one.
s=C.create('coconut');s.angle=0;r=C.smash(s,1);assert.equal(r.event,'open');assert.equal(s.opened,1);
s=C.create('coconut');s.angle=Math.PI;assert.equal(C.smash(s,1).event,'bonk');
// Plate Party: a plate in the ring breaks; streaks add up.
s=C.create('plates');s.plates.push({id:1,x:.5,v:.6,arc:.3,gold:false,spin:0,broken:false,life:0});r=C.smash(s,.7);assert.equal(r.event,'plate');assert.equal(s.broken,1);
s.t=10;s.plates.push({id:2,x:.5,v:.6,arc:.3,gold:false,spin:0,broken:false,life:0});const r2=C.smash(s,.7);assert(r2.points>r.points,'a streak scores more');
// The hammer has to come back up: smashing nonstop is not a strategy.
s=C.create('plates');s.plates.push({id:1,x:.5,v:0,arc:.3,gold:false,spin:0,broken:false,life:0},{id:2,x:.5,v:0,arc:.3,gold:false,spin:0,broken:false,life:0});
assert(C.smash(s,.7));assert.equal(C.smash(s,.7),null,'too soon');for(let i=0;i<4;i++)C.step(s,.1);assert(C.smash(s,.7),'ready again');
// Good timing beats random smashing at every station.
const aligned={nail:x=>Math.abs(S.nail.hammer(x)-x.nx)<x.w*.2&&!(x.thumb&&Math.abs(S.nail.hammer(x)-x.thumb.x)<x.thumb.w),wood:x=>!x.resolved&&Math.abs(x.lx-.5)<x.w*.2,
 moles:x=>{const hx=S.moles.hammer(x);return x.holes.some(o=>o.who&&o.who!=='bunny'&&!o.bonk&&o.up>.45&&Math.abs(o.x-hx)<.02);},bell:x=>S.bell.pulse(x)<.05,
 smith:x=>x.hot&&!x.struck&&Math.abs(x.heat-.6)<.04,coconut:x=>x.wait<=0&&Math.abs(S.coconut.offset(x))<.08,plates:x=>x.plates.some(p=>!p.broken&&Math.abs(p.x-.5)<.015)};
for(const id of C.STATION_IDS){
 let good=0,rand=0;for(let seed=1;seed<=6;seed++){good+=play(id,{seed,when:aligned[id],power:.7}).score;rand+=play(id,{seed,every:13,power:.7}).score;}
 assert(good>rand*1.4,id+': timing wins ('+good+' vs '+rand+')');
 assert(C.stars(id,good/6)>=2,id+': a well timed turn earns stars');
 assert(C.titleFor(id,play(id,{when:aligned[id]}))&&C.statLine(id,play(id,{when:aligned[id]})));
}

// 5. Turns, shifts and standings.
assert.deepEqual(C.makePlayers(0).length,1);assert.equal(C.makePlayers(9).length,C.MAX_PLAYERS);
assert.deepEqual(C.pickShift('full'),C.STATION_IDS);assert.deepEqual(C.pickShift('bell'),['bell']);
const q=C.pickShift('quick',C.rng(9));assert.equal(q.length,3);assert.equal(new Set(q).size,3);
assert.deepEqual(C.shiftOrder(['nail','bell'],C.makePlayers(2)).map(x=>x.station+x.player),['nail0','nail1','bell0','bell1'],'everyone takes a turn at each job');
const P=C.makePlayers(3),res=[{station:'nail',player:0,score:500},{station:'nail',player:1,score:700},{station:'nail',player:2,score:700},{station:'bell',player:0,score:600},{station:'bell',player:1,score:100},{station:'bell',player:2,score:100}];
const st=C.standings(P,res);assert.deepEqual(st.map(x=>[x.name,x.total,x.place,x.wins]),[['Player 1',1100,1,1],['Player 2',800,2,1],['Player 3',800,2,1]],'ties share a place and a win');

// 6. Saves: shop records and the number of players.
assert(C.validSave({records:{nail:900,bell:300},players:3}));
for(const bad of [null,[],{records:{nope:1}},{records:{nail:-1}},{players:9},{records:'x'}])assert(!C.validSave(bad));
assert.deepEqual(C.cleanSave({records:{nope:1}}),{records:{},players:1});

// 7. Drawing: every station draws on a stand-in canvas without throwing.
function fakeCtx(){const noop=()=>{},grad={addColorStop:noop};return new Proxy({},{get:(t,k)=>k in t?t[k]:k==='createLinearGradient'||k==='createRadialGradient'?()=>grad:k==='measureText'?()=>({width:10}):noop,set:(t,k,v)=>{t[k]=v;return true;}});}
const R=Render.create();
for(const id of C.STATION_IDS){const x=C.create(id,C.rng(7));for(let i=0;i<120;i++)C.step(x,1/60);
 const F=R.draw(fakeCtx(),{w:1280,h:720,t:1,id,state:x,view:{hammerX:.5,done:[],lastSmash:.9,last:{event:'split',knot:false}},Sims:C.SIMS});assert(F&&F.W>0&&F.H>0,id+' draws');
 R.fx(F,id,{grade:'perfect',points:120,power:.95,event:'nail',x:.5},x);}
R.update(1/60);assert(R.particles>0,'smashes make chips and sparks');assert.equal(R.draw(fakeCtx(),{w:800,h:600,t:0,front:true}),null,'shop front draws');
for(const k of ['full','quick','hammer','axe','mole','bell','sword','coconut','plate'])Render.icon(fakeCtx(),k,120,120);
assert.equal(Render.heatColor(0),'#3d3b3a');

// 8. Route: a small eager stub registers with the shared lifecycle; the game loads on demand.
const calls=[];let adapter=null;
const win={BallZPlatform:{has:()=>false,register:(id,a)=>{if(id==='smash-shop')adapter=a;}}};
vm.runInNewContext(read('console-shell/eight-ballz-route.js'),{window:win});
assert(adapter&&adapter.resumeLabel()===null);
adapter.phase(true);adapter.enter('home');adapter.sample([0,9.81,0],[0,0,0],dt,[1,0,0,0]);
win.BallZSmashShop={enter:p=>calls.push('enter:'+p),phase:r=>calls.push('phase:'+r),sample:()=>calls.push('sample'),leave:n=>calls.push('leave:'+n)};
adapter.enter('home');adapter.sample([0,9.81,0],[0,0,0],dt,[1,0,0,0]);adapter.leave('home');
assert.deepEqual(calls,['phase:true','enter:home','sample','leave:home']);

// 9. Menu integration in both entry pages.
const html=read('index.html');assert.equal(html,read('putt-club.html'));
assert(html.includes('data-page="smash-shop"')&&html.includes('<h3>Smash Shop</h3>'),'More Games card');
assert(html.includes('<section id="smash-shop" class="page" aria-label="Smash Shop" hidden></section>'));
assert(html.includes("'smash-shop'")&&html.includes("'smash-shop':'Smash Shop'"),'deep link #smash-shop is a known route');
assert(html.indexOf('src="console-shell/eight-ballz-route.js?')>0&&html.indexOf('src="console-shell/eight-ballz-route.js?')<html.indexOf('src="release/worldtour-1/app.js?'),'route stub registered before the router opens a deep link');
const tpl=html.match(/<template data-bz-game="smash-shop">([\s\S]*?)<\/template>/);assert(tpl);
const order=['smash-shop/style.css','smash-shop/core.js','smash-shop/render.js','smash-shop/game.js'];
for(const f of order){assert(tpl[1].includes(f+'?'),f);assert(fs.existsSync(path.join(dist,f)));}
for(let i=1;i<order.length;i++)assert(tpl[1].indexOf(order[i-1])<tpl[1].indexOf(order[i]));
for(const f of ['smash-shop.webp','mobile/smash-shop.webp','thumb/smash-shop.webp'])assert(fs.existsSync(path.join(dist,'console-shell/art',f)),'menu art '+f);
assert(read('console-shell/game-loader.js').includes("'smash-shop':'Smash Shop'"));
assert(read('console-shell/console.js').includes("['smash-shop','candy-olympics','trivia','price']"),'first in More Games');

// 10. Ryan: only recorded phrases; menus use the shared tap reader; the move card shows the smash.
const game=read('smash-shop/game.js'),pack=read('console-shell/voice-pack.js').toLowerCase();
const norm=w=>w.trim().replace(/\s+/g,' ').replace(/[.!?]+$/,'').toLowerCase();
const lines=new Set([...game.matchAll(/say\('((?:[^'\\]|\\.)+)'/g)].map(m=>m[1].replace(/\\'/g,"'")).concat(C.STATIONS.map(s=>s.voice)));
for(const m of game.matchAll(/line='((?:[^'\\]|\\.)+)'/g))lines.add(m[1].replace(/\\'/g,"'"));
lines.add("Shift over! Here's the board.");lines.add('Smash Shop champion!');lines.add("Welcome to the Smash Shop!");
for(const l of lines)assert(pack.includes('"'+norm(l)+'":'),'recorded phrase: '+l);
assert(game.includes('new Menu.ButtonNavigation(')&&game.includes('{tossChoice:true}'));
assert(!/speechSynthesis/.test(game),'no browser speech voice');
const coach=read('console-controls/live-coach.js');assert(coach.includes("'smash']")&&coach.includes("gesture==='smash'"),'move card art for Smash');
console.log('Smash Shop: big slaps, taps and bounces read once each, seven timed smash stations (no penalties), turns and ties, saves, drawing, lazy route, menu card and recorded Ryan lines verified.');

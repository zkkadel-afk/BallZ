/* 8 Ballz: answer decks, shake charge (Ball2, phone, mouse), answer odds,
   save data, the answer die, route registration and menu integration. */
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const dist=path.join(__dirname,'..','dist'),read=f=>fs.readFileSync(path.join(dist,f),'utf8');
const C=require(path.join(dist,'eight-ballz/core.js'));
const Render=require(path.join(dist,'eight-ballz/render.js'));

// 1. Decks: short, kid-readable answers with a mood and rarity.
assert.deepEqual(C.DECK_ORDER,['classic','silly','spooky','dare']);
assert.equal(C.ALL.length,100,'100 answers in all');
assert.deepEqual(C.DECK_ORDER.map(id=>C.DECKS[id].name),['Classic','Funny','Spooky','Dare']);
const ids=new Set();
for(const id of C.DECK_ORDER){
 const d=C.DECKS[id];assert(d.answers.length>=15,id+' has plenty of answers');
 assert(d.answers.some(a=>a.rarity==='legendary')&&d.answers.some(a=>a.rarity==='rare'),id+' has rare and legendary answers');
 for(const a of d.answers){
  assert(!ids.has(a.id));ids.add(a.id);
  assert(a.text.length>0&&a.text.length<=30,'fits the answer face: '+a.text);
  assert(['yes','maybe','no','dare'].includes(a.mood));assert(['common','rare','legendary'].includes(a.rarity));
 }
 if(id!=='dare')for(const mood of ['yes','maybe','no'])assert(d.answers.some(a=>a.mood===mood),id+' answers '+mood);
}
assert(C.DECKS.dare.answers.every(a=>a.mood==='dare'));
assert.equal(new Set(C.ALL.map(a=>a.text.toLowerCase())).size,C.ALL.length,'no duplicate answers');

// 2. Shake charge from real Ball2 units (m/s², rad/s at 800 Hz).
function run(samples){const s=new C.ShakeCharge(),ev=[];for(const [a,g] of samples){const m=Math.hypot(...a)/9.81;ev.push(...s.step(C.ballIntensity(a,g),1/800,m));}return ev;}
const still=n=>Array.from({length:n},()=>[[0,9.81,0],[0,0,0]]);
const shake=(n,amp=22,hz=4)=>Array.from({length:n},(_,i)=>{const s=Math.sin(i/800*2*Math.PI*hz);return [[s*amp,9.81+s*amp*.35,0],[s*9,s*4,0]];});
assert.deepEqual(run(still(4000)),[],'a resting ball never answers');
let ev=run([...still(400),...shake(960),...still(800)]);
assert.equal(ev.filter(e=>e==='reveal').length,1,'one shake, one answer');assert(ev.indexOf('start')<ev.indexOf('reveal'));
ev=run([...still(400),...shake(960,9,3),...still(800)]);
assert.equal(ev.filter(e=>e==='reveal').length,1,'a gentle shake also answers');
ev=run([...still(400),...shake(5000),...still(800)]);
assert(ev.filter(e=>e==='reveal').length>=2,'shaking on and on answers when fully charged, then again');
ev=run([...still(400),...shake(120),...still(800)]);
assert(!ev.includes('reveal')&&ev.includes('fizzle'),'a quick bump is not a question');
const toss=[...still(400),...Array.from({length:100},()=>[[0,22,0],[0,0,0]]),...Array.from({length:280},()=>[[0,.4,0],[0,0,0]]),...Array.from({length:24},()=>[[0,45,0],[0,0,0]]),...still(800)];
ev=run(toss);assert(ev.includes('toss')&&!ev.includes('reveal'),'a toss is never a shake');
const s=new C.ShakeCharge();for(let i=0;i<10;i++)assert.deepEqual(s.step(NaN,1/60),[]);assert.deepEqual(s.step(.9,-1),[]);
// Mouse/finger: dragging the ball quickly back and forth charges the same meter.
assert.equal(C.pointerIntensity(0,200),0);assert(C.pointerIntensity(2000,200)>.9);
const p=new C.ShakeCharge();ev=[];for(let i=0;i<70;i++)ev.push(...p.step(C.pointerIntensity(1600,200),1/60));for(let i=0;i<40;i++)ev.push(...p.step(0,1/60));
assert(ev.includes('reveal'),'mouse shake answers');assert(p.power>.5);

// 3. Answer odds: harder shaking means better odds of something special.
assert(C.rarityOdds(1).legendary>C.rarityOdds(0).legendary*5&&C.rarityOdds(1).rare>C.rarityOdds(0).rare);
assert.equal(C.rollRarity(0,.001),'legendary');assert.equal(C.rollRarity(0,.5),'common');assert.equal(C.rollRarity(1,.2),'rare');
let seed=7;const rnd=()=>(seed=(seed*16807)%2147483647)/2147483647;
for(const deck of C.DECK_ORDER){
 const recent=[];
 for(let i=0;i<300;i++){const a=C.pick(deck,rnd(),{random:rnd,recent});assert.equal(a.deck,deck);if(a.rarity==='common')assert(!recent.slice(-6).includes(a.id),'no repeat soon after');recent.push(a.id);}
}
assert.equal(C.pick('nope',.5,{random:()=>0}).deck,'classic');

// 4. Saved progress.
assert(C.validSave({deck:'silly',found:['classic-0','dare-3'],asked:4}));
for(const bad of [null,{deck:'classic',found:[3],asked:0},{deck:'classic',found:[],asked:-1},{deck:'classic',found:[],asked:0,worlds:'x'}])assert(!C.validSave(bad));
// older saves (the old Cosmic style) keep everything that still exists
assert.deepEqual(C.cleanSave({deck:'cosmic',found:['cosmic-2','classic-0'],asked:3}),{deck:'classic',found:['cosmic-2'].filter(id=>C.byId(id)).concat(['classic-0']),asked:3,worlds:[]});
assert.deepEqual(C.cleanSave({deck:'spooky',found:['spooky-1'],asked:1,worlds:['ocean','moon']}).worlds,['ocean']);
const pr=C.progress(['classic-0','classic-0','silly-1']);assert.equal(pr.found,2);assert.equal(pr.total,C.ALL.length);assert.equal(pr.decks.classic.found,1);

// 4b. Worlds: each style opens its own world; two super rare worlds turn up now and then.
assert.equal(Object.keys(C.WORLDS).length,6);assert.deepEqual(Object.keys(C.WORLDS).filter(w=>C.WORLDS[w].superRare),['rainbow','ocean']);
for(const d of C.DECK_ORDER)assert.equal(C.pickWorld(C.DECKS[d].answers[0],.5,()=>.99),C.WORLD_FOR[d]);
assert.equal(C.pickWorld(C.DECKS.classic.answers[0],0,()=>.001),'rainbow');
assert(C.superRareOdds({rarity:'common'},1)>C.superRareOdds({rarity:'common'},0)&&C.superRareOdds({rarity:'legendary'},0)>.5&&C.superRareOdds({rarity:'common'},1)<.1);
const Scenes=require(path.join(dist,'eight-ballz/scenes.js'));for(const w of ['stage',...Object.keys(C.WORLDS)])assert(Scenes.ids.includes(w),'backdrop '+w);

// 5. The answer die is a true icosahedron with its answer face toward the player, point up.
assert.equal(Render.DIE.verts.length,12);assert.equal(Render.DIE.faces.length,20);
const f0=Render.DIE.faces[0].map(i=>Render.DIE.verts[i]);
const cz=(f0[0][2]+f0[1][2]+f0[2][2])/3;assert(cz>.7&&f0.every(v=>Math.abs(v[2]-cz)<1e-9),'answer face is flat toward the viewer');
assert(f0[0][1]<f0[1][1]&&f0[0][1]<f0[2][1]&&f0[1][0]<f0[2][0],'apex up, then left, then right');
const I=Render.rotation(0,0,0);assert(I.every((x,i)=>Math.abs(x-[1,0,0,0,1,0,0,0,1][i])<1e-12));

// 6. Route: a small eager stub registers with the shared lifecycle; the game loads on demand.
const calls=[];let adapter=null;
const win={BallZPlatform:{has:()=>false,register:(id,a)=>{if(id==='eight-ballz')adapter=a;else assert(['big-catch','smash-shop'].includes(id),'the shared stub file also registers Big Catch and Smash Shop');}}};
vm.runInNewContext(read('console-shell/eight-ballz-route.js'),{window:win});
assert(adapter&&adapter.resumeLabel()===null,'no Keep playing/New game prompt');
adapter.phase(true);adapter.enter('home');adapter.sample([0,9.81,0],[0,0,0],.00125,[1,0,0,0]);
win.BallZEightBallz={enter:p=>calls.push('enter:'+p),phase:r=>calls.push('phase:'+r),sample:()=>calls.push('sample'),leave:n=>calls.push('leave:'+n)};
adapter.enter('home');adapter.sample([0,9.81,0],[0,0,0],.00125,[1,0,0,0]);adapter.leave('home');
assert.deepEqual(calls,['phase:true','enter:home','sample','leave:home'],'forwards once the game is loaded, with the ball state');

// 7. Menu integration in both entry pages.
const html=read('index.html');assert.equal(html,read('putt-club.html'));
assert(html.includes('data-page="eight-ballz"')&&html.includes('<h3>8 Ballz</h3>'),'More Games card');
assert(html.includes('<section id="eight-ballz" class="page" aria-label="8 Ballz" hidden></section>'));
assert(html.indexOf('src="console-shell/eight-ballz-route.js?')>0&&html.indexOf('src="console-shell/eight-ballz-route.js?')<html.indexOf('src="release/worldtour-1/app.js?'),'route registered before the router opens a deep link');
const tpl=html.match(/<template data-bz-game="eight-ballz">([\s\S]*?)<\/template>/);assert(tpl,'game files load on demand');
const order=['eight-ballz/style.css','eight-ballz/core.js','eight-ballz/scenes.js','eight-ballz/render.js','eight-ballz/game.js'];
for(const f of order){assert(tpl[1].includes(f+'?'),f);assert(fs.existsSync(path.join(dist,f)));}
for(let i=1;i<order.length;i++)assert(tpl[1].indexOf(order[i-1])<tpl[1].indexOf(order[i]));
for(const f of ['eight-ballz.webp','mobile/eight-ballz.webp','thumb/eight-ballz.webp'])assert(fs.existsSync(path.join(dist,'console-shell/art',f)),'menu art '+f);
assert(read('console-shell/game-loader.js').includes("'eight-ballz':'8 Ballz'"));

// 8. Ryan only says phrases that are already recorded; Ball2 menu input uses the shared reader.
const game=read('eight-ballz/game.js'),pack=read('console-shell/voice-pack.js');
for(const m of game.matchAll(/speak\('([^']+)'/g))assert(pack.toLowerCase().includes('"'+m[1].toLowerCase()+'":'),'recorded phrase: '+m[1]);
assert(game.includes('new Menu.ButtonNavigation(')&&game.includes('{tossChoice:true}'));
assert(!/speechSynthesis/.test(game),'no browser speech voice');

// 9. The 8 Ball has its own recorded voice (Kokoro-82M, Apache-2.0): one clip per answer, played when the answer lands.
const voiceDir=path.join(dist,'eight-ballz/voice'),manifest=JSON.parse(read('eight-ballz/voice/manifest.json'));
assert.equal(manifest.model,'hexgrad/Kokoro-82M');assert.equal(manifest.license,'Apache-2.0');
assert(read('eight-ballz/voice/NOTICE.txt').includes('Apache License 2.0'),'voice attribution');
assert.deepEqual(manifest.clips.map(c=>c.id).sort(),C.ALL.map(a=>a.id).sort(),'a clip for every answer');
const crypto=require('node:crypto');
for(const c of manifest.clips){
 const b=fs.readFileSync(path.join(voiceDir,c.id+'.mp3'));
 assert(b.length>4000&&b.length<80000,'clip size '+c.id);assert(c.seconds>0.5&&c.seconds<6,'clip length '+c.id);
 assert.equal(crypto.createHash('sha256').update(b).digest('hex'),c.sha256,'clip matches manifest '+c.id);
}
assert(game.includes("voiceBase+a.id+'.mp3'")&&/stopAnswerVoice\(\)/.test(game),'answer voice loads per answer and stops on a new shake');

// 10. Ball2 colour taps change the style. A tap is a jolt that lifts the shake meter,
// so the menu reader must not be switched off by the meter, only by a real shake.
{
 const {ButtonNavigation}=require(path.join(dist,'console-controls/motion-menu-core.js'));
 const {MotionInput}=require(path.join(dist,'release/worldtour-1/internet-engine.js'));
 const {ImpactDetector,ShakeDetector}=require(path.join(dist,'release/worldtour-1/motion-events.js'));
 const G=9.81,dt=1/800,nav=new ButtonNavigation(new MotionInput({Impact:ImpactDetector,Shake:ShakeDetector}),ShakeDetector,{tossChoice:true}),meter=new C.ShakeCharge(),seen=[];let peak=0;
 nav.start();
 const push=(a,n)=>{for(let i=0;i<n;i++){meter.step(C.ballIntensity(a,[0,0,0]),dt,Math.hypot(...a)/G);peak=Math.max(peak,meter.level);nav.push(a,[0,0,0],dt,[0,0,1]);const {action}=nav.frame();if(action)seen.push(action);}};
 push([0,0,G],400);push([0,4*G,G],6);push([0,0,G],600);push([0,-4*G,G],6);push([0,0,G],600);
 assert.deepEqual(seen,['right','left'],'red is next style, blue is previous');
 assert(peak>.08,'a tap lifts the shake meter, so the meter cannot gate the taps');
 const gate=game.slice(game.indexOf('function navSample'),game.indexOf('function navAction'));
 assert(!/charge\.level/.test(gate)&&/shakeCommitted/.test(gate),'only a committed shake silences the colour taps');
 assert(/\(action==='left'\)cycleDeck\(-1\)/.test(game)&&/\(action==='right'\)cycleDeck\(1\)/.test(game));
 assert(game.includes('Tap red or blue to change style')&&game.includes('eb-deck-keys'),'the screen says red and blue change the style');
}
console.log('8 Ballz: '+C.ALL.length+' answers in 4 styles, Ball2/phone/mouse shake charge, toss and bump rejection, rarity odds, saves, answer die, lazy route, menu card and 100 voiced answers verified.');
